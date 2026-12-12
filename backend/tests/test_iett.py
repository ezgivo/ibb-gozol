"""Gerçek İETT yanıtlarından kaydedilmiş fixture'larla; api.ibb.gov.tr'ye hiç istek gitmez."""

import json
import re
from datetime import datetime
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

import iett
import iett_index
import main

client = TestClient(main.app)

FIXTURES = Path(__file__).parent / "fixtures" / "iett"
DURAK = "206032"  # 500T ve 132M, D yönü (sıra 21 ve 8)
INDEX = {DURAK: ["132M", "500T"], "301341": ["500T"], "302341": ["500T"], "303341": ["500T"], "113334": ["500T"]}
NOW = datetime(2026, 12, 12, 16, 50, 30, tzinfo=iett.TZ)


@pytest.fixture(autouse=True)
def calls(monkeypatch) -> list[str]:
    """Sahte İETT: yapılan çağrıları "Metod parametre" olarak döner."""
    main._hits.clear()
    iett.reset()
    made: list[str] = []

    def post(url, content, headers, timeout):
        method = headers["SOAPAction"].strip('"').rsplit("/", 1)[1]
        match = re.search(rf'<{method} xmlns="[^"]+">(?:<\w+>([^<]*)</\w+>)?', content.decode())
        arg = match[1] or ""
        made.append(f"{method} {arg}".strip())
        name = {
            "GetDurak_json": "ping" if arg else "durak",
            "DurakDetay_GYY": f"detay_{arg}",
            "GetHatOtoKonum_json": f"oto_{arg}",
            "GetDuyurular_json": "duyuru",
        }[method]
        path = FIXTURES / f"{name}.xml"
        status = 200 if path.exists() else 500
        body = path.read_bytes() if path.exists() else b""
        return httpx.Response(status, content=body, request=httpx.Request("POST", url))

    monkeypatch.setattr(iett.httpx, "post", post)
    monkeypatch.setattr(iett, "now", lambda: NOW)
    monkeypatch.setattr(iett, "DAKIKA_PER_DURAK", 1.6)
    monkeypatch.setattr(iett.load_index, "cache", dict(INDEX))
    yield made
    iett.reset()


def arrivals(durak=DURAK):
    return client.get("/iett/arrivals", params={"durak": durak})


def test_arrivals_for_one_line(calls):
    body = iett.arrivals(DURAK, "500t")
    assert {a["hat"] for a in body["varislar"]} == {"500T"}
    assert not any(c.endswith("132M") and c.startswith("GetHatOto") for c in calls)
    assert iett.arrivals(DURAK, "29C")["cumle"] == "29C hattı bu duraktan geçmiyor."


def test_ping(calls):
    body = client.get("/iett/ping").json()
    assert body["ok"] is True and body["ms"] >= 0
    assert calls == ["GetDurak_json 301341"]


def test_ping_failure(monkeypatch):
    def post(*args, **kwargs):
        raise httpx.ConnectTimeout("yok")

    monkeypatch.setattr(iett.httpx, "post", post)
    assert client.get("/iett/ping").json()["ok"] is False


def test_nearby_three_closest_within_500m(calls):
    found = client.get("/iett/nearby", params={"lat": 41.08417, "lng": 29.007309}).json()
    distances = [stop["mesafe_m"] for stop in found]
    assert len(found) == 3
    assert distances == sorted(distances) and max(distances) <= 500
    assert found[0] == {"kod": "301341", "ad": "4.LEVENT METRO", "yon": "PERON 1 (41-41SM-25L", "mesafe_m": 0}
    client.get("/iett/nearby", params={"lat": 41.08417, "lng": 29.007309})
    assert calls == ["GetDurak_json"]  # Durak listesi bir kez iner.


def test_nearby_far_away_and_bad_input():
    assert client.get("/iett/nearby", params={"lat": 40.0, "lng": 27.0}).json() == []
    assert client.get("/iett/nearby", params={"lat": 91, "lng": 29}).status_code == 400


def test_arrivals_order_and_sentence():
    body = arrivals().json()
    assert [(a["hat"], a["dakika"]) for a in body["varislar"]] == [
        ("500T", 8),
        ("132M", 10),
        ("132M", 11),
        ("500T", 18),
        ("500T", 22),
    ]
    assert body["varislar"][0]["yon"] == "ŞİFA SONDURAK"
    assert body["uyarilar"] == ["132M'nin 16.58 ve 18.10 seferleri iptal."]
    assert body["cumle"] == "500T 8 dakika, 132M 10 dakika sonra geliyor. 132M'nin 16.58 ve 18.10 seferleri iptal."
    assert body["eksik"] is False


def test_stale_vehicles_dropped(monkeypatch):
    # 500T'nin en yakın aracı (16.47.53) 3 dakikayı geçince düşer.
    monkeypatch.setattr(iett, "now", lambda: datetime(2026, 12, 12, 16, 50, 54, tzinfo=iett.TZ))
    five_hundred = [a["dakika"] for a in arrivals().json()["varislar"] if a["hat"] == "500T"]
    assert 8 not in five_hundred
    iett.cache.clear()
    monkeypatch.setattr(iett, "now", lambda: datetime(2026, 12, 12, 17, 30, tzinfo=iett.TZ))
    body = arrivals().json()
    assert body["varislar"] == []
    assert body["cumle"].startswith("Şu an yaklaşan otobüs görünmüyor.")


def test_past_cancellations_not_listed(monkeypatch):
    monkeypatch.setattr(iett, "now", lambda: datetime(2026, 12, 12, 17, 45, tzinfo=iett.TZ))
    assert arrivals().json()["uyarilar"] == ["132M'nin 18.10 seferi iptal."]


def test_cache_prevents_second_soap_call(calls, monkeypatch):
    clock = [1000.0]
    monkeypatch.setattr(iett.time, "monotonic", lambda: clock[0])
    arrivals()
    first = list(calls)
    clock[0] += 59
    arrivals()
    assert calls == first
    clock[0] += 2
    arrivals()
    assert sorted(calls[len(first) :]) == ["GetHatOtoKonum_json 132M", "GetHatOtoKonum_json 500T"]


def test_hourly_limit_stops_vehicle_calls(calls):
    iett._filo_calls.extend([iett.time.monotonic()] * iett.FILO_LIMIT)
    response = arrivals()
    assert response.status_code == 502 and "sınır" in response.json()["mesaj"]
    assert not [c for c in calls if c.startswith("GetHatOtoKonum")]


def test_one_failing_line_is_marked_incomplete(monkeypatch):
    monkeypatch.setattr(iett.load_index, "cache", {DURAK: ["500T", "YOK"]})
    body = arrivals().json()
    assert body["eksik"] is True and body["varislar"]


def test_many_lines_are_capped(calls, monkeypatch):
    monkeypatch.setattr(iett, "MAX_NEW_HAT", 1)
    assert arrivals().json()["eksik"] is True
    assert "GetHatOtoKonum_json 500T" not in calls


def test_capped_lines_take_turns_and_stay_listed(calls, monkeypatch):
    clock = [1000.0]
    monkeypatch.setattr(iett.time, "monotonic", lambda: clock[0])
    monkeypatch.setattr(iett, "MAX_NEW_HAT", 1)
    bodies = []
    for _ in range(3):
        bodies.append(arrivals().json())
        clock[0] += 61
    asked = [c.split()[1] for c in calls if c.startswith("GetHatOtoKonum")]
    assert asked == ["132M", "500T", "132M"]
    for body in bodies[1:]:
        assert {a["hat"] for a in body["varislar"]} == {"132M", "500T"}


def test_unknown_stop_is_404():
    assert arrivals("999999").status_code == 404


def test_alerts():
    body = client.get("/iett/alerts", params={"hat": "10b"}).json()
    assert body["hat"] == "10B"
    assert body["uyarilar"] == ["10B hattında güzergâh değişikliği var."]
    assert body["duyurular"][0]["tip"] == "guzergah"
    assert client.get("/iett/alerts", params={"hat": "500T"}).json() == {"hat": "500T", "uyarilar": [], "duyurular": []}


@pytest.mark.parametrize(
    ("hat", "expected"),
    [("29C", "29C'nin"), ("12", "12'nin"), ("3", "3'ün"), ("10", "10'un"), ("40", "40'ın"), ("34A", "34A'nın")],
)
def test_genitive(hat, expected):
    assert iett.tamlayan(hat) == expected


def test_index_build():
    result = iett.soap(iett.DETAY, "DurakDetay_GYY", {"hat_kodu": "500T"})
    index = iett_index.build(result)
    assert index["301341"] == ["500T"]
    assert len(index) > 100


def test_committed_index_is_complete():
    index = json.loads(iett.INDEX_PATH.read_text(encoding="utf-8"))
    assert len(index) > 10_000 and "500T" in index["301341"]
