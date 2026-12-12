"""Canlı İETT verisi (G28, K18): yakın duraklar, hesaplanan varışlar, iptal ve güzergâh duyuruları.

İETT'nin anahtarsız SOAP 1.1 servisleri kullanılır. Varış süresi servisi yok: süre, aracın en yakın durağı ile
hedef durak arasındaki durak sayısından hesaplanır. İlk durakta bekleyen araç da sayılır (kalkışı bilinmez).
"""

import json
import logging
import math
import re
import threading
import time
from collections import deque
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
from xml.etree import ElementTree
from xml.sax.saxutils import escape

import httpx

log = logging.getLogger("uvicorn.error")

BASE_URL = "https://api.ibb.gov.tr/iett/"
NS = "http://tempuri.org/"
DURAK = "UlasimAnaVeri/HatDurakGuzergah.asmx"
DETAY = "ibb/ibb.asmx"
FILO = "FiloDurum/SeferGerceklesme.asmx"
DUYURU = "UlasimDinamikVeri/Duyurular.asmx"
INDEX_PATH = Path(__file__).parent / "data" / "durak_hat.json"  # durak kodu -> hatlar (iett_index.py üretir)
PING_DURAK = "301341"

TZ = timezone(timedelta(hours=3))  # Türkiye'de yaz saati yok.
# Gözlem (12 Aralık 2026, 16.48-16.58, 500T, akşam trafiği): 10 dakikada ilerleyen 24 araçta durak başına ortanca
# 2,2 dk; ilk duraklarda bekleyen 3 araç hariç toplamda ~1,9 dk. Tek hat, tek gün: kaba bir tahmindir.
DAKIKA_PER_DURAK = 1.9
MAX_KONUM_YASI = timedelta(minutes=3)
NEARBY_M = 500
MAX_DURAK = 3
MAX_PER_HAT = 3
MAX_VARIS = 5
MAX_UYARI = 5
IPTAL_GECMIS = timedelta(minutes=30)  # Bundan eski iptal saatleri söylenmez.
# Canlı araç servisi saatte 100 istek verir; pay bırakılır.
FILO_LIMIT, FILO_WINDOW = 80, 3600
MAX_NEW_HAT = 15  # Tek istek en fazla bu kadar yeni hat sorar (büyük duraklarda 70 hat var); sırayla döner.
DETAY_TTL, FILO_TTL, DUYURU_TTL = 24 * 3600, 60, 300
RETRY_AFTER = 30  # Başarısız çağrı bu süre tekrarlanmaz.


class IettError(Exception):
    """İETT yanıt vermedi ya da istek hakkı doldu; mesaj kullanıcıya gösterilir."""


ULASILAMADI = "Canlı otobüs bilgisine şu an ulaşılamıyor. Biraz sonra tekrar dene."


def now() -> datetime:
    return datetime.now(TZ)


def soap(path: str, method: str, params: dict[str, str] | None = None, timeout: float = 8.0) -> ElementTree.Element:
    """Bir SOAP çağrısı yapar, `<method>Result` öğesini döner."""
    body = "".join(f"<{k}>{escape(v)}</{k}>" for k, v in (params or {}).items())
    envelope = (
        '<?xml version="1.0" encoding="utf-8"?>'
        '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>'
        f'<{method} xmlns="{NS}">{body}</{method}></soap:Body></soap:Envelope>'
    )
    try:
        response = httpx.post(
            BASE_URL + path,
            content=envelope.encode(),
            headers={"Content-Type": "text/xml; charset=utf-8", "SOAPAction": f'"{NS}{method}"'},
            timeout=timeout,
        )
        response.raise_for_status()
        result = ElementTree.fromstring(response.content).find(f".//{{{NS}}}{method}Result")
        if result is None:
            raise ValueError("sonuç yok")
    except (httpx.HTTPError, ElementTree.ParseError, ValueError) as error:
        log.warning("İETT %s başarısız: %s", method, type(error).__name__)
        raise IettError(ULASILAMADI) from error
    return result


def soap_json(path: str, method: str, params: dict[str, str] | None = None, timeout: float = 8.0) -> list[dict]:
    text = soap(path, method, params, timeout).text
    try:
        return json.loads(text or "[]")
    except ValueError as error:
        log.warning("İETT %s: bozuk JSON", method)
        raise IettError(ULASILAMADI) from error


class Cache:
    """Anahtar başına süreli önbellek. Aynı anahtar için eşzamanlı tek çağrı yapılır."""

    def __init__(self) -> None:
        self.clear()

    def clear(self) -> None:
        self._items: dict[str, tuple[float, object]] = {}
        self._locks: dict[str, threading.Lock] = {}

    def fresh(self, key: str) -> bool:
        item = self._items.get(key)
        return item is not None and item[0] > time.monotonic()

    def failed(self, key: str) -> bool:
        return self.fresh(key) and isinstance(self._items[key][1], IettError)

    def get(self, key: str, ttl: float, load: Callable[[], object]):
        with self._locks.setdefault(key, threading.Lock()):
            if not self.fresh(key):
                try:
                    self._items[key] = (time.monotonic() + ttl, load())
                except IettError as error:
                    self._items[key] = (time.monotonic() + RETRY_AFTER, error)
            value = self._items[key][1]
        if isinstance(value, IettError):
            raise IettError(str(value))
        return value


cache = Cache()
_filo_calls: deque[float] = deque()
_filo_lock = threading.Lock()
_asked: dict[str, float] = {}  # hat -> en son sorulduğu an (sıra için)
_known: dict[str, tuple[float, list[dict]]] = {}  # hat -> son başarılı yanıt


def reset() -> None:
    cache.clear()
    _filo_calls.clear()
    _asked.clear()
    _known.clear()
    load_index.cache = None


def meters(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lng2 - lng1) / 2) ** 2
    return 2 * 6_371_000 * math.asin(math.sqrt(a))


def _fetch_stops() -> dict[str, dict]:
    stops = {}
    for row in soap_json(DURAK, "GetDurak_json", {"DurakKodu": ""}, timeout=30.0):
        point = re.match(r"POINT \((\S+) (\S+)\)", row.get("KOORDINAT") or "")
        if point:
            code = str(row["SDURAKKODU"])
            stops[code] = {
                "kod": code,
                "ad": (row.get("SDURAKADI") or "").strip(),
                "yon": (row.get("SYON") or "").strip(),
                "lat": float(point[2]),
                "lng": float(point[1]),
            }
    if not stops:
        raise IettError(ULASILAMADI)
    return stops


def stops() -> dict[str, dict]:
    """Bütün duraklar; süreç boyunca bir kez indirilir."""
    return cache.get("duraklar", math.inf, _fetch_stops)


def prewarm() -> None:
    try:
        stops()
    except IettError:
        pass  # İlk istekte yeniden denenir.


def load_index() -> dict[str, list[str]]:
    if load_index.cache is None:
        try:
            load_index.cache = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            log.warning("Durak-hat dizini okunamadı; python iett_index.py çalıştır.")
            return {}
    return load_index.cache


load_index.cache = None


def nearby(lat: float, lng: float) -> list[dict]:
    """500 m içindeki, hattı olan en yakın 3 durak."""
    index = load_index()
    found = []
    for code, stop in stops().items():
        if index and code not in index:
            continue
        distance = meters(lat, lng, stop["lat"], stop["lng"])
        if distance <= NEARBY_M:
            found.append((distance, code, stop))
    return [
        {"kod": code, "ad": stop["ad"], "yon": stop["yon"], "mesafe_m": round(distance)}
        for distance, code, stop in sorted(found, key=lambda f: f[:2])[:MAX_DURAK]
    ]


def line_stops(hat: str) -> dict[str, list[tuple[int, str]]]:
    """Hattın yön (G/D) başına (sıra no, durak kodu) listesi."""

    def fetch():
        directions: dict[str, list[tuple[int, str]]] = {}
        for row in soap(DETAY, "DurakDetay_GYY", {"hat_kodu": hat}).iter("Table"):
            entry = (int(row.findtext("SIRANO")), row.findtext("DURAKKODU"))
            directions.setdefault(row.findtext("YON"), []).append(entry)
        return directions

    return cache.get(f"detay:{hat}", DETAY_TTL, fetch)


def vehicles(hat: str) -> list[dict]:
    def fetch():
        with _filo_lock:
            while _filo_calls and _filo_calls[0] <= time.monotonic() - FILO_WINDOW:
                _filo_calls.popleft()
            if len(_filo_calls) >= FILO_LIMIT:
                raise IettError("Canlı otobüs bilgisinin saatlik sınırı doldu. Biraz sonra tekrar dene.")
            _filo_calls.append(time.monotonic())
        found = soap_json(FILO, "GetHatOtoKonum_json", {"HatKodu": hat})
        _known[hat] = (time.monotonic(), found)
        return found

    return cache.get(f"filo:{hat}", FILO_TTL, fetch)


def stops_away(vehicle: dict, directions: dict[str, list[tuple[int, str]]], durak: str) -> int | None:
    """Araç hedef durağın gerisindeyse aradaki durak sayısı, değilse None."""
    try:
        sequence = directions[vehicle["guzergahkodu"].split("_")[1]]  # "500T_D_D0" -> "D"
    except (KeyError, IndexError, AttributeError):
        return None
    near = vehicle.get("yakinDurakKodu")
    gaps = [t - v for t, target in sequence if target == durak for v, code in sequence if code == near and v < t]
    return min(gaps, default=None)


def is_stale(vehicle: dict) -> bool:
    try:
        seen = datetime.fromisoformat(vehicle["son_konum_zamani"]).replace(tzinfo=TZ)
    except (KeyError, TypeError, ValueError):
        return True
    return now() - seen > MAX_KONUM_YASI


def line_arrivals(hat: str, durak: str, ask: bool = True) -> list[dict]:
    """ask=False: yeni istek harcamadan son bilinen konumlardan; geçen süre dakikadan düşülür."""
    if not ask and hat not in _known:
        return []
    directions = line_stops(hat)
    if not any(code == durak for sequence in directions.values() for _, code in sequence):
        return []
    found = []
    seen, known = (time.monotonic(), vehicles(hat)) if ask else _known[hat]
    elapsed = (time.monotonic() - seen) / 60 if not ask else 0
    for vehicle in known:
        gap = None if is_stale(vehicle) else stops_away(vehicle, directions, durak)
        if gap is not None and gap * DAKIKA_PER_DURAK > elapsed:
            minutes = max(1, round(gap * DAKIKA_PER_DURAK - elapsed))
            found.append({"hat": hat, "dakika": minutes, "yon": (vehicle.get("yon") or "").strip()})
    return sorted(found, key=lambda a: a["dakika"])[:MAX_PER_HAT]


def announcements() -> list[dict]:
    return cache.get("duyurular", DUYURU_TTL, lambda: soap_json(DUYURU, "GetDuyurular_json"))


# Okunuşa göre tamlayan eki: "29C'nin", "12'nin", "3'ün".
_BIRLER = {"1": "in", "2": "nin", "3": "ün", "4": "ün", "5": "in", "6": "nın", "7": "nin", "8": "in", "9": "un"}
_ONLAR = {"1": "un", "2": "nin", "3": "un", "4": "ın", "5": "nin", "6": "ın", "7": "in", "8": "in", "9": "ın"}
_HARFLER = {"A": "nın", "O": "nun", "U": "nun", "Ö": "nün", "Ü": "nün"}


def tamlayan(hat: str) -> str:
    last = hat[-1]
    if not last.isdigit():
        return f"{hat}'{_HARFLER.get(last, 'nin')}"
    if last != "0":
        return f"{hat}'{_BIRLER[last]}"
    tens = hat[-2:-1]
    return f"{hat}'{_ONLAR.get(tens, 'ün')}"  # 00: "yüz'ün"


def cancelled_times(messages: list[str]) -> list[str]:
    """İptal duyurularındaki, henüz geçmemiş (ya da yeni geçmiş) kalkış saatleri."""
    current, times = now(), set()
    for message in messages:
        match = re.search(r"Saat (\d{1,2}):(\d{2})", message)
        if not match:
            continue
        when = current.replace(hour=int(match[1]) % 24, minute=int(match[2]) % 60, second=0, microsecond=0)
        if when - current < -timedelta(hours=12):
            when += timedelta(days=1)  # Gece yarısından sonraki sefer.
        if when >= current - IPTAL_GECMIS:
            times.add(when)
    return [f"{t:%H.%M}" for t in sorted(times)]


def line_alerts(hat: str, items: list[dict]) -> list[str]:
    """Bir hattın duyurularından kısa Türkçe cümleler."""
    mine = [a for a in items if (a.get("HATKODU") or "").strip() == hat]
    sentences = []
    times = cancelled_times([a.get("MESAJ") or "" for a in mine if a.get("TIP") == "Sefer"])
    if times:
        listed = times[:3]
        joined = listed[0] if len(listed) == 1 else f"{', '.join(listed[:-1])} ve {listed[-1]}"
        noun = "seferi" if len(listed) == 1 else "seferleri"
        sentences.append(f"{tamlayan(hat)} {joined} {noun} iptal.")
    daily = [(a.get("MESAJ") or "") for a in mine if a.get("TIP") == "Günlük"]
    if daily:
        detour = any("KAPALI" in m or "GÜZERGAH DI" in m for m in daily)
        sentences.append(f"{hat} hattında {'güzergâh değişikliği' if detour else 'günlük duyuru'} var.")
    return sentences


def arrivals_sentence(varislar: list[dict], uyarilar: list[str]) -> str:
    """"500T 4 dakika, 29C 9 dakika sonra geliyor. 29C'nin 15.20 seferi iptal." """
    soonest: dict[str, int] = {}
    for arrival in varislar:
        soonest.setdefault(arrival["hat"], arrival["dakika"])
    if soonest:
        first = ", ".join(f"{hat} {minutes} dakika" for hat, minutes in soonest.items()) + " sonra geliyor."
    else:
        first = "Şu an yaklaşan otobüs görünmüyor."
    return " ".join([first, *uyarilar])


def hat_kodu(hat: str) -> str:
    return hat.strip().replace("i", "İ").upper()


def unreachable() -> bool:
    """Son durak listesi çağrısı başarısız oldu; yeni istek yapmaz."""
    return cache.failed("duraklar")


def arrivals(durak: str, hat: str | None = None) -> dict | None:
    """Durağa gelen otobüsler ve o hatların duyuruları. Durak bilinmiyorsa None. hat: yalnızca o hat."""
    hatlar = load_index().get(durak)
    if hatlar is None:
        return {"durak": durak, **_empty()} if durak in stops() else None
    if hat:
        hat = hat_kodu(hat)
        if hat not in hatlar:
            return {"durak": durak, **_empty(), "cumle": f"{hat} hattı bu duraktan geçmiyor."}
        hatlar = [hat]

    cached = [h for h in hatlar if cache.fresh(f"filo:{h}")]
    # En uzun süredir sorulmayan hatlar önce: sonraki istekler kalanlara sıra verir.
    new = sorted((h for h in hatlar if h not in cached), key=lambda h: _asked.get(h, -math.inf))
    asked = cached + new[:MAX_NEW_HAT]
    _asked.update(dict.fromkeys(new[:MAX_NEW_HAT], time.monotonic()))

    def safe(hat: str, ask: bool = True) -> list[dict] | IettError:
        try:
            return line_arrivals(hat, durak, ask)
        except IettError as error:
            return error

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(safe, asked))
    errors = [r for r in results if isinstance(r, IettError)]
    results += [safe(h, ask=False) for h in new[MAX_NEW_HAT:]]
    if errors and len(errors) == len(asked) and not any(isinstance(r, list) and r for r in results):
        raise errors[0]
    varislar = sorted(
        (a for r in results if not isinstance(r, IettError) for a in r), key=lambda a: (a["dakika"], a["hat"])
    )[:MAX_VARIS]

    try:
        items = announcements()
    except IettError:
        items, errors = [], [*errors, IettError(ULASILAMADI)]
    arriving = list(dict.fromkeys(a["hat"] for a in varislar))
    ordered = arriving + [h for h in hatlar if h not in arriving]
    uyarilar = [s for hat in ordered for s in line_alerts(hat, items)][:MAX_UYARI]
    return {
        "durak": durak,
        "varislar": varislar,
        "uyarilar": uyarilar,
        "cumle": arrivals_sentence(varislar, uyarilar),
        "eksik": bool(errors) or len(new) > MAX_NEW_HAT,
    }


def _empty() -> dict:
    return {"varislar": [], "uyarilar": [], "cumle": arrivals_sentence([], []), "eksik": False}


def alerts(hat: str) -> dict:
    hat = hat_kodu(hat)
    items = announcements()
    return {
        "hat": hat,
        "uyarilar": line_alerts(hat, items),
        "duyurular": [
            {"tip": "iptal" if a.get("TIP") == "Sefer" else "guzergah", "mesaj": " ".join((a.get("MESAJ") or "").split())}
            for a in items
            if (a.get("HATKODU") or "").strip() == hat
        ],
    }


def ping() -> dict:
    """Tek küçük GetDurak_json çağrısı: sunucu İETT'ye erişebiliyor mu?"""
    started = time.monotonic()
    try:
        ok = bool(soap_json(DURAK, "GetDurak_json", {"DurakKodu": PING_DURAK}))
    except IettError:
        ok = False
    return {"ok": ok, "ms": round((time.monotonic() - started) * 1000)}
