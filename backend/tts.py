"""Metin -> doğal Türkçe ses (ElevenLabs, G27). Anahtar sadece burada; anahtar yoksa uygulama iOS sesine düşer."""

import logging
import threading
from collections import OrderedDict

import httpx

from config import settings

log = logging.getLogger("uvicorn.error")

URL = "https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
OUTPUT_FORMAT = "mp3_44100_64"
MAX_CHARS = 600
CACHE_SIZE = 200
# Okuma hızı, kullanıma göre (G38). ElevenLabs 0.7-1.2 aralığını kabul eder; 1.0 varsayılan.
SPEEDS = {"sohbet": 1.12, "sikayet": 1.05, "tur": 1.0}
# Uygulamadaki sabit cümlelerle birebir aynı olmalı (tests/test_tts.py denetler).
# Liste bilerek kısa: sunucu her açılışta bunları yeniden üretir ve kredi harcar.
# Yalnızca VoiceOver açıkken söylenen cümleler ("Dinliyorum…") buraya girmez: onları VoiceOver okur.
PREWARM = (
    "Bakıyorum.",
    "Sunucuya ulaşamadım. İnternet bağlantını kontrol edip tekrar dene.",
    "Bir şeyler ters gitti. Lütfen tekrar dene.",
    "Fotoğraf çekemedim. Konuş'a dokunup tekrar dene.",
    "Kamera izni kapalı. Gördüğünü anlatabilmem için ayarlardan kamera iznini aç.",
)

_cache: OrderedDict[tuple[str, str, float, str], bytes] = OrderedDict()
_lock = threading.Lock()


class TtsError(Exception):
    """ElevenLabs yanıt vermedi."""


def synthesize(text: str, use: str | None = None) -> bytes:
    speed = SPEEDS.get(use, 1.0)
    key = (settings.elevenlabs_voice_id, settings.elevenlabs_model, speed, text)
    with _lock:
        if key in _cache:
            _cache.move_to_end(key)
            return _cache[key]
    body: dict = {"text": text, "model_id": settings.elevenlabs_model}
    if speed != 1.0:
        body["voice_settings"] = {"speed": speed}
    try:
        response = httpx.post(
            URL.format(voice_id=settings.elevenlabs_voice_id),
            params={"output_format": OUTPUT_FORMAT},
            headers={"xi-api-key": settings.elevenlabs_api_key},
            json=body,
            timeout=10.0,
        )
        response.raise_for_status()
    except httpx.HTTPError as error:
        # Metin ve anahtar loglanmaz.
        status = error.response.status_code if isinstance(error, httpx.HTTPStatusError) else type(error).__name__
        log.warning("ElevenLabs isteği başarısız: %s", status)
        raise TtsError("Ses üretilemedi.") from error
    with _lock:
        _cache[key] = response.content
        _cache.move_to_end(key)
        while len(_cache) > CACHE_SIZE:
            _cache.popitem(last=False)
    return response.content


def prewarm() -> None:
    for text in PREWARM:
        try:
            synthesize(text, "sohbet")  # Sabit cümleler sohbet hızında.
        except TtsError:
            return  # Anahtar ya da servis sorunlu: kalan cümleleri deneme.
