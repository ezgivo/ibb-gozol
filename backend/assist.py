"""Fotoğraf + soru -> kısa Türkçe yanıt. Önce Haiku, zor ya da kritikse Sonnet (K4)."""

import base64
import logging
import re
import time
from functools import lru_cache

import anthropic
from pydantic import BaseModel, ValidationError

from config import settings
from prompts import assist_system
from schemas import AssistResponse, Konum, ModelTurn
from sessions import Session, store

log = logging.getLogger("uvicorn.error")

IBB_TEKLIFI = "İBB ekiplerine bağlanmak ister misin?"
TRAFIK_UYARISI = "Trafikte sadece yapay zekâya güvenme."
TRAFIK = re.compile(r"\b(trafik|karşıya|yaya geçidi|kavşak|araç|araba|kırmızı ışık|yeşil ışık)")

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


def _build_messages(
    session: Session, frame: bytes, media_type: str, soru: str, konum: Konum | None = None
) -> list[dict]:
    messages = [{"role": turn["rol"], "content": turn["metin"]} for turn in session.turns]
    image = {
        "type": "image",
        "source": {"type": "base64", "media_type": media_type, "data": base64.b64encode(frame).decode()},
    }
    text = f"{konum_text(konum)}\n{soru}"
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
    started = time.monotonic()
    try:
        response = get_client().messages.parse(
            model=model, max_tokens=max_tokens, system=system, messages=messages, output_format=output
        )
        result = None if response.stop_reason == "refusal" else response.parsed_output
    except ValidationError:
        result = None
    except anthropic.APIConnectionError as error:
        raise AssistError("Yapay zekâya ulaşılamadı. Lütfen tekrar dene.") from error
    except anthropic.RateLimitError as error:
        raise AssistError("Yapay zekâ şu an çok yoğun. Biraz sonra tekrar dene.") from error
    except anthropic.AnthropicError as error:
        log.warning("assist error model=%s %s", model, type(error).__name__)
        raise AssistError("Yapay zekâ yanıt veremedi. Lütfen tekrar dene.") from error
    finally:
        log.info("assist model=%s duration_ms=%d", model, (time.monotonic() - started) * 1000)
    return result


def _ask_models(system: str, messages: list[dict]) -> tuple[ModelTurn, str]:
    model = settings.model_simple
    turn = parse(model, system, messages, ModelTurn)
    kritik = False
    if turn and (turn.zor_mu or turn.kritik_mi):
        kritik = turn.kritik_mi
        model = settings.model_complex
        turn = parse(model, system, messages, ModelTurn)
    turn = turn or FALLBACK
    return turn.model_copy(update={"kritik_mi": kritik or turn.kritik_mi}), model


def _apply_rules(turn: ModelTurn, soru: str) -> ModelTurn:
    """G6 güvenlik kuralları: model unutsa da uygulanır."""
    text = f"{soru} {turn.metin}".replace("I", "ı").replace("İ", "i").lower()
    changes: dict = {}
    if TRAFIK.search(text):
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
) -> AssistResponse:
    started = time.monotonic()
    store.add_frame(session.id, frame)
    mock = settings.ai_mock
    if mock:
        turn, model = MOCK, "mock"
    else:
        messages = _build_messages(session, frame, media_type, soru, konum)
        turn, model = _ask_models(assist_system(profil or []), messages)
    turn = _apply_rules(turn, soru)
    store.add_turn(session.id, "user", soru)
    store.add_turn(session.id, "assistant", f"{turn.metin} {turn.devam_sorusu}")
    return AssistResponse(
        session_id=session.id,
        sure_ms=int((time.monotonic() - started) * 1000),
        model=model,
        mock=mock,
        **turn.model_dump(exclude={"zor_mu"}),
    )
