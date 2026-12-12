"""Fotoğraf + soru -> kısa Türkçe yanıt. Önce Haiku, zor ya da kritikse Sonnet (K4)."""

import base64
import json
import logging
import re
import time
from functools import lru_cache

import anthropic
from pydantic import BaseModel, ValidationError

import iett
from config import settings
from prompts import assist_system
from schemas import AssistResponse, IettVerisi, Konum, ModelTurn
from sessions import Session, store

log = logging.getLogger("uvicorn.error")

IBB_TEKLIFI = "İBB ekiplerine bağlanmak ister misin?"
TRAFIK_UYARISI = "Trafikte sadece yapay zekâya güvenme."
TRAFIK = re.compile(r"\b(trafik|karşıya|yaya geçidi|kavşak|araç|araba|kırmızı ışık|yeşil ışık)")
# İETT yanıtında varış saatinden söz eden cümlede "trafik" ve "araç" tehlike sayılmaz; diğer kelimeler sayılır.
VARIS_CUMLESI = re.compile(r"dakika|ne zaman|kaçta|\bsefer|canlı")
VARIS_SOZU = re.compile(r"\b(trafik|araç)\w*")
# Varış saati iddiaları: telefonun verisinde olmayan hiçbir süre ya da saat okunmaz (G37).
SAAT = re.compile(r"\b(\d{1,2})[.:](\d{2})\b")
SAYI_SOZU = "bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|yirmi|otuz|kırk|elli|altmış|yetmiş|seksen|doksan|yarım"
SAYI = rf"(?:\d+|(?:{SAYI_SOZU})\b)"
AYRAC = r"\s*(?:(?:,|-|–|ve\b|veya\b|ya da\b|ile\b|ila\b)\s*(?:sonra(?:ki)?\b\s*(?:da\b\s*)?)?)?"
# "12, sonra 4 dakika" gibi listelerde her sayı denetlenir. "500T" gibi hat adları harf yüzünden listeye girmez.
DAKIKA = re.compile(rf"(?<![\w.:])({SAYI}(?:{AYRAC}{SAYI})*)\s*(?:dakika|dk\b)")
SAAT_SURESI = re.compile(rf"\b(?:\d+|{SAYI_SOZU})\s*saat\b")
# "saat on beşte", "saat 15'te"; "saat 2 yönünde" bir yöndür.
SAAT_KACTA = re.compile(
    rf"\bsaat\s+(?:(?:\d+(?![\d.:])|(?:{SAYI_SOZU})(?:'?(?:de|da|te|ta|e|a|ye|ya|i|ı|u|ü))?\b)(?:\s*(?:ve|,|-)?\s*))+"
    r"(?P<yon>yön|hiza)?"
)
VARIS_SORUSU = re.compile(r"ne zaman|kaçta|kaç dakika|otobüs|metrobüs|\d")
OTOBUS_YOK = "Şu an yaklaşan otobüs görünmüyor."
BASKA_HAT = "Başka bir hattı sormak ister misin?"
TURN_FORMAT = {"format": {"type": "json_schema", "schema": anthropic.transform_schema(ModelTurn)}}

FALLBACK = ModelTurn(
    metin="Bunu net olarak anlayamadım.",
    devam_sorusu="Telefonu sabit tutup tekrar dener misin?",
    oneri="yok",
    kritik_mi=False,
    guven="dusuk",
    zor_mu=False,
)
MOCK = ModelTurn(
    metin="Önünde bir otobüs durağı var. Saat 2 yönünde kaldırım taşları kırık, dikkatli ol.",
    devam_sorusu="Bozuk kaldırım için şikayet oluşturmamı ister misin?",
    oneri="sikayet",
    kritik_mi=False,
    guven="yuksek",
    zor_mu=False,
)


MAX_TOOL_CALLS = 2  # Bir kullanıcı mesajı başına (G28).


def _tool(name: str, description: str, **properties: str) -> dict:
    schema = {
        "type": "object",
        "properties": {key: {"type": "string", "description": text} for key, text in properties.items()},
        "additionalProperties": False,
    }
    return {"name": name, "description": description, "strict": True, "input_schema": schema}


TOOLS = [
    # Koordinat parametresi yok: konumu sunucu ekler, model koordinat görmez ve uyduramaz.
    _tool(
        "iett_yakin_duraklar",
        "Kullanıcının bulunduğu yere en yakın İETT duraklarını, kodlarını, yönlerini ve geçen hatları verir. "
        "Telefonun konumu kendiliğinden kullanılır.",
    ),
    _tool(
        "iett_gelen_otobusler",
        "Bir durağa gelecek otobüsleri canlı verilerden tahmini dakikayla, iptal ve güzergâh uyarılarıyla verir. "
        "durak_kodu ya da durak_adi gerekir.",
        durak_kodu="İETT durak kodu (iett_yakin_duraklar sonucundan).",
        durak_adi="Durak adı; kod bilinmiyorsa.",
        hat="Yalnızca bu hat sorulduysa hat numarası, örneğin 500T.",
    ),
]


def _fold(text: str) -> str:
    return text.replace("İ", "i").replace("I", "ı").lower().strip()


class TurnTools:
    """Bir mesaj boyunca araç çağrıları. Haiku ve Sonnet aynı sınırı ve sonuçları paylaşır."""

    def __init__(self, konum: Konum | None, enabled: bool = True) -> None:
        self.konum = konum
        self.enabled = enabled  # False: telefon veriyi gönderdi, sunucu İETT'ye gitmez.
        self.results: dict[str, dict] = {}

    def run(self, name: str, args: dict) -> dict:
        """tool_result bloğunun content / is_error alanları."""
        key = f"{name} {json.dumps(args, sort_keys=True)}"
        if key in self.results:
            return self.results[key]
        if len(self.results) >= MAX_TOOL_CALLS:
            return {"content": "Bu mesaj için araç çağrısı sınırı doldu.", "is_error": True}
        try:
            result = {"content": json.dumps(self._call(name, args), ensure_ascii=False)}
        except iett.IettError as error:
            result = {"content": str(error), "is_error": True}
        except (AttributeError, KeyError, TypeError, ValueError) as error:  # Bozuk İETT verisi sohbeti düşürmesin.
            log.warning("assist tool=%s error %s", name, type(error).__name__)
            result = {"content": iett.ULASILAMADI, "is_error": True}
        log.info("assist tool=%s ok=%s", name, not result.get("is_error"))
        self.results[key] = result
        return result

    def _call(self, name: str, args: dict) -> dict:
        if name == "iett_yakin_duraklar":
            if self.konum is None:
                raise iett.IettError("Konum bilinmiyor; yakındaki duraklar bulunamıyor.")
            index = iett.load_index()
            found = iett.nearby(self.konum.lat, self.konum.lng)
            return {"duraklar": [{**d, "hatlar": index.get(d["kod"], [])} for d in found]}
        if name != "iett_gelen_otobusler":
            raise iett.IettError("Bilinmeyen araç.")
        kod = (args.get("durak_kodu") or "").strip()
        if not kod:
            matches = self._stops_named(args.get("durak_adi") or "")
            if not matches:
                raise iett.IettError("Bu adla bir durak bulunamadı.")
            # Konum yoksa aynı adlı duraklardan birini seçemeyiz: model kullanıcıya sorar.
            if len(matches) > 1 and self.konum is None:
                return {"birden_fazla_durak": matches[:5]}
            kod = matches[0]["kod"]
        result = iett.arrivals(kod, args.get("hat"))
        if result is None:
            raise iett.IettError("Bu kodla bir durak bulunamadı.")
        stop = iett.stops().get(kod, {})
        return {"durak_adi": stop.get("ad"), "durak_yonu": stop.get("yon"), **result}

    def _stops_named(self, name: str) -> list[dict]:
        """Adı eşleşen duraklar; konum varsa en yakını başta."""
        wanted = _fold(name)
        if not wanted:
            return []
        index = iett.load_index()
        found = [s for code, s in iett.stops().items() if wanted in _fold(s["ad"]) and (not index or code in index)]
        if self.konum:
            found.sort(key=lambda s: iett.meters(self.konum.lat, self.konum.lng, s["lat"], s["lng"]))
        return [{"kod": s["kod"], "ad": s["ad"], "yon": s["yon"]} for s in found]


class AssistError(Exception):
    """Kullanıcıya gösterilecek Türkçe mesajlı yapay zekâ hatası."""


@lru_cache(maxsize=1)
def get_client() -> anthropic.Anthropic:
    return anthropic.Anthropic(api_key=settings.anthropic_api_key, timeout=30.0, max_retries=1)


def konum_text(konum: Konum | None) -> str:
    """Modele verilen konum satırı. Koordinat verilmez: model adres uydurmasın."""
    if konum is None:
        return "[Konum: bilinmiyor]"
    if not konum.adres:
        return "[Konum: alındı ama adres bulunamadı]"
    dogruluk = f" (yaklaşık {round(konum.dogruluk_m)} m sapma)" if konum.dogruluk_m is not None else ""
    return f"[Konum: {konum.adres}{dogruluk}]"


def iett_text(veri: IettVerisi) -> str:
    return f"[İETT verisi: {veri.model_dump_json(exclude_none=True)}]"


def iett_cumle(veri: IettVerisi) -> str:
    """Model olmadan, yalnızca veriden kurulan yanıt."""
    if veri.hata:
        return veri.hata
    ilk: dict[str, str] = {}  # Sıralı listede bir hattın ilki en yakınıdır.
    for v in veri.varislar:
        ilk.setdefault(v.hat, f"{v.hat} {'yaklaşık ' if v.yaklasik else ''}{v.dakika} dakika")
    first = f"{', '.join(ilk.values())} sonra geliyor." if ilk else OTOBUS_YOK
    return " ".join([first, *veri.uyarilar])


def _invented_time(text: str, veri: IettVerisi) -> bool:
    text = _fold(text)
    source = _fold(" ".join([*veri.uyarilar, veri.hata or ""]))
    minutes = {v.dakika for v in veri.varislar} | _minutes(source)
    clocks = {(int(h), m) for h, m in SAAT.findall(source)}
    return (
        not _minutes(text) <= minutes
        or any((int(h), m) not in clocks for h, m in SAAT.findall(text))
        or any(found not in source for found in SAAT_SURESI.findall(text))
        or any(not found["yon"] for found in SAAT_KACTA.finditer(text))
    )


def _minutes(text: str) -> set[int | str]:
    """"dakika"dan önceki bütün sayılar. Yazıyla söylenen sayı metin olarak kalır, veride eşi olmaz."""
    return {
        int(n) if n.isdigit() else n for found in DAKIKA.findall(text) for n in re.findall(SAYI, found)
    }


def _keep_to_data(turn: ModelTurn, soru: str, veri: IettVerisi) -> ModelTurn:
    """Veride olmayan süre söylenmişse ya da veri alınamadığı halde hata söylenmemişse yanıtı veriden kurar."""
    said = f"{turn.metin} {turn.devam_sorusu}"
    missing_error = veri.hata and veri.hata not in said and VARIS_SORUSU.search(_fold(soru))
    if not missing_error and not _invented_time(said, veri):
        return turn
    return turn.model_copy(update={"metin": iett_cumle(veri), "devam_sorusu": "" if veri.hata else BASKA_HAT})


def _build_messages(
    session: Session,
    frame: bytes,
    media_type: str,
    soru: str,
    konum: Konum | None = None,
    veri: IettVerisi | None = None,
) -> list[dict]:
    messages = [{"role": turn["rol"], "content": turn["metin"]} for turn in session.turns]
    image = {
        "type": "image",
        "source": {"type": "base64", "media_type": media_type, "data": base64.b64encode(frame).decode()},
    }
    text = "\n".join([konum_text(konum), *([iett_text(veri)] if veri else []), soru])
    messages.append({"role": "user", "content": [image, {"type": "text", "text": text}]})
    return messages


def media_type_of(data: bytes) -> str | None:
    """Bildirilen türe değil dosyanın ilk baytlarına güvenilir."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def parse[T: BaseModel](model: str, system: str, messages: list[dict], output: type[T], max_tokens: int = 1500) -> T | None:
    """None: model reddetti ya da geçerli yapılandırılmış çıktı vermedi."""
    response = _request(model, system, messages, max_tokens, output_format=output)
    return None if response is None or response.stop_reason == "refusal" else response.parsed_output


def _request(model: str, system: str, messages: list[dict], max_tokens: int, **extra):
    """Tek messages.parse çağrısı. None: geçerli yapılandırılmış çıktı yok."""
    started = time.monotonic()
    try:
        response = get_client().messages.parse(
            model=model, max_tokens=max_tokens, system=system, messages=messages, **extra
        )
    except ValidationError:
        response = None
    except anthropic.APIConnectionError as error:
        raise AssistError("Yapay zekâya ulaşılamadı. Lütfen tekrar dene.") from error
    except anthropic.RateLimitError as error:
        raise AssistError("Yapay zekâ şu an çok yoğun. Biraz sonra tekrar dene.") from error
    except anthropic.AnthropicError as error:
        log.warning("assist error model=%s %s", model, type(error).__name__)
        raise AssistError("Yapay zekâ yanıt veremedi. Lütfen tekrar dene.") from error
    finally:
        log.info("assist model=%s duration_ms=%d", model, (time.monotonic() - started) * 1000)
    return response


def _turn_of(response) -> ModelTurn | None:
    for block in reversed(response.content):
        if block.type == "text":
            try:
                return ModelTurn.model_validate_json(block.text)
            except ValidationError:
                continue
    return None


def _converse(model: str, system: str, messages: list[dict], tools: TurnTools) -> ModelTurn | None:
    """Araç döngüsü: model araç istedikçe çalıştırır, sonunda yapılandırılmış yanıtı döner."""
    messages = list(messages)
    used = 0
    while True:
        # output_format değil: SDK, tool_use yanındaki düz metni de şemaya göre doğrulamaya çalışıp hata verir.
        extra: dict = {"output_config": TURN_FORMAT}
        if settings.iett_server_tools and tools.enabled:
            extra["tools"] = TOOLS
        if "tools" in extra and used >= MAX_TOOL_CALLS:
            extra["tool_choice"] = {"type": "none"}
        response = _request(model, system, messages, 1500, **extra)
        if response is None or response.stop_reason == "refusal":
            return None
        if response.stop_reason != "tool_use":
            return _turn_of(response)
        calls = [block for block in response.content if block.type == "tool_use"]
        if not calls or used >= MAX_TOOL_CALLS:
            return None
        used += len(calls)
        results = [{"type": "tool_result", "tool_use_id": c.id, **tools.run(c.name, c.input)} for c in calls]
        messages += [{"role": "assistant", "content": response.content}, {"role": "user", "content": results}]


def _ask_models(system: str, messages: list[dict], tools: TurnTools) -> tuple[ModelTurn, str]:
    model = settings.model_simple
    turn = _converse(model, system, messages, tools)
    kritik = False
    if turn and (turn.zor_mu or turn.kritik_mi):
        kritik = turn.kritik_mi
        model = settings.model_complex
        turn = _converse(model, system, messages, tools)
    turn = turn or FALLBACK
    return turn.model_copy(update={"kritik_mi": kritik or turn.kritik_mi}), model


def _is_traffic(texts: list[str], otobus: bool) -> bool:
    for text in texts:
        for sentence in re.split(r"(?<=[.!?])\s+", _fold(text)):
            if otobus and VARIS_CUMLESI.search(sentence):
                sentence = VARIS_SOZU.sub("", sentence)
            if TRAFIK.search(sentence):
                return True
    return False


def _apply_rules(turn: ModelTurn, soru: str, otobus: bool = False) -> ModelTurn:
    """G6 güvenlik kuralları: model unutsa da uygulanır. otobus: bu yanıtta İETT aracı kullanıldı."""
    changes: dict = {}
    if _is_traffic([soru, turn.metin], otobus):
        changes["metin"] = f"{turn.metin} {TRAFIK_UYARISI}"
        changes["kritik_mi"] = True
    if changes.get("kritik_mi", turn.kritik_mi):
        changes["oneri"] = "ibb_ara"
        if "bağlan" not in turn.devam_sorusu.lower():
            changes["devam_sorusu"] = f"{turn.devam_sorusu} {IBB_TEKLIFI}".strip()
    return turn.model_copy(update=changes)


def answer(
    session: Session,
    frame: bytes,
    media_type: str,
    soru: str,
    konum: Konum | None = None,
    profil: list[str] | None = None,
    veri: IettVerisi | None = None,
) -> AssistResponse:
    started = time.monotonic()
    store.add_frame(session.id, frame)
    mock = settings.ai_mock
    server_tools = settings.iett_server_tools and veri is None
    tools = TurnTools(konum, enabled=server_tools)
    if mock:
        turn, model = MOCK, "mock"
    else:
        messages = _build_messages(session, frame, media_type, soru, konum, veri)
        offer = konum is not None and not (server_tools and iett.unreachable())
        system = assist_system(profil or [], durak_teklifi=offer, araclar=server_tools)
        turn, model = _ask_models(system, messages, tools)
    if veri:
        turn = _keep_to_data(turn, soru, veri)
    kod = (turn.durak_kodu or "").strip()
    turn = turn.model_copy(update={"durak_kodu": kod if re.fullmatch(r"\d{1,8}", kod) else None})
    turn = _apply_rules(turn, soru, otobus=veri is not None or bool(tools.results))
    store.add_turn(session.id, "user", soru)
    store.add_turn(session.id, "assistant", f"{turn.metin} {turn.devam_sorusu}")
    sure_ms = int((time.monotonic() - started) * 1000)
    log.info("assist turn model=%s sure_ms=%d", model, sure_ms)
    return AssistResponse(
        session_id=session.id,
        sure_ms=sure_ms,
        model=model,
        mock=mock,
        **turn.model_dump(exclude={"zor_mu"}),
    )
