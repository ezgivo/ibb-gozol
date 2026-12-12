from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

import main
import tts
from config import Settings

client = TestClient(main.app)


@pytest.fixture(autouse=True)
def reset():
    main._hits.clear()
    tts._cache.clear()


def configure(monkeypatch, key="x", status=200) -> list[dict]:
    """Ayarları ve sahte ElevenLabs'i kurar; yapılan çağrıların listesini döner."""
    value = Settings(_env_file=None, elevenlabs_api_key=key)
    monkeypatch.setattr(main, "settings", value)
    monkeypatch.setattr(tts, "settings", value)
    calls = []

    def post(url, **kwargs):
        calls.append({"url": url, **kwargs})
        return httpx.Response(status, content=b"mp3", request=httpx.Request("POST", url))

    monkeypatch.setattr(tts.httpx, "post", post)
    return calls


def speak(metin="Merhaba", kullanim=None):
    return client.post("/tts", json={"metin": metin, "kullanim": kullanim})


def test_audio_and_cache_hit_makes_no_second_call(monkeypatch):
    calls = configure(monkeypatch)
    first, second = speak(), speak()
    assert first.status_code == second.status_code == 200
    assert first.headers["content-type"] == "audio/mpeg"
    assert first.content == second.content == b"mp3"
    assert len(calls) == 1
    assert calls[0]["url"].endswith("/text-to-speech/KAGDtM2gzDrjWlUp2KNe")
    assert calls[0]["params"] == {"output_format": "mp3_44100_64"}
    assert calls[0]["headers"] == {"xi-api-key": "x"}
    assert calls[0]["json"] == {"text": "Merhaba", "model_id": "eleven_flash_v2_5"}


def test_speed_per_use_is_sent_and_part_of_the_cache_key(monkeypatch):
    calls = configure(monkeypatch)
    for use in ("sohbet", "sikayet", "tur", "sohbet", "sikayet", None):
        assert speak(kullanim=use).status_code == 200
    # "tur" ve kullanımsız istek aynı hız (1.0), aynı önbellek kaydı.
    assert [c["json"].get("voice_settings") for c in calls] == [{"speed": 1.12}, {"speed": 1.05}, None]


def test_unknown_use_is_400(monkeypatch):
    calls = configure(monkeypatch)
    assert speak(kullanim="hizli").status_code == 400
    assert not calls


def test_no_key_is_503(monkeypatch):
    calls = configure(monkeypatch, key="")
    response = speak()
    assert response.status_code == 503
    assert response.json()["mesaj"]
    assert not calls


def test_too_long_is_413(monkeypatch):
    calls = configure(monkeypatch)
    assert speak("a" * 601).status_code == 413
    assert speak("a" * 600).status_code == 200
    assert len(calls) == 1


def test_upstream_error_is_502_and_not_cached(monkeypatch):
    calls = configure(monkeypatch, status=401)
    assert speak().status_code == 502
    assert speak().status_code == 502
    assert len(calls) == 2


def test_cache_is_lru(monkeypatch):
    calls = configure(monkeypatch)
    monkeypatch.setattr(tts, "CACHE_SIZE", 2)
    for text in ("a", "b", "a", "c", "a", "b"):
        tts.synthesize(text)
    assert [c["json"]["text"] for c in calls] == ["a", "b", "c", "b"]


def test_rate_limit_is_60_per_minute(monkeypatch):
    configure(monkeypatch)
    assert {speak().status_code for _ in range(60)} == {200}
    assert speak().status_code == 429


def test_prewarm_fills_cache(monkeypatch):
    calls = configure(monkeypatch)
    tts.prewarm()
    assert len(calls) == len(tts.PREWARM)
    speak(tts.PREWARM[0], "sohbet")
    assert len(calls) == len(tts.PREWARM)


def test_prewarm_phrases_match_the_app():
    source = Path(__file__).resolve().parents[2] / "app" / "src"
    text = "".join(path.read_text(encoding="utf-8") for path in source.rglob("*.ts*"))
    assert [phrase for phrase in tts.PREWARM if phrase not in text] == []
