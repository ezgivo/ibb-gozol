from itertools import pairwise
from math import asin, cos, radians, sin, sqrt
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import TypeAdapter, ValidationError

import main
from schemas import Route

client = TestClient(main.app)
ROUTES = TypeAdapter(list[Route]).validate_json((Path(main.__file__).parent / "data" / "routes.json").read_bytes())


def metres(a, b) -> float:
    half = sin(radians(b.lat - a.lat) / 2) ** 2 + cos(radians(a.lat)) * cos(radians(b.lat)) * sin(radians(b.lng - a.lng) / 2) ** 2
    return 2 * 6_371_008.8 * asin(sqrt(half))


def test_routes_endpoint():
    response = client.get("/routes")
    assert response.status_code == 200
    body = response.json()
    assert [r["id"] for r in body][:5] == ["beyazit", "sultanahmet", "galata", "uskudar", "kadikoy"]


def test_five_tours_with_sourced_stops():
    tours = [r for r in ROUTES if r.tur == "gezi"]
    assert [r.ad for r in tours] == ["Beyazıt", "Sultanahmet", "Galata", "Üsküdar", "Kadıköy"]
    for tour in tours:
        assert 3 <= len(tour.duraklar) <= 5
        assert metres(tour.bulusma, tour.duraklar[0]) < 300, tour.id
        for stop in tour.duraklar:
            assert stop.betimleme and stop.bilgi and stop.kaynak, stop.ad


def test_accessible_routes_are_honest():
    accessible = [r for r in ROUTES if r.tur == "engelsiz"]
    assert len(accessible) == 8
    assert "moda-engelsiz" in {r.id for r in accessible}
    assert [r.id for r in accessible if "Kayışdağı" in r.ad] == ["kayisdagi-engelsiz"]
    # Hiçbiri sahada doğrulanmadı: doğrulanmış gibi görünemez, süre verilemez.
    assert not any(r.dogrulandi or r.yuruyus_dk for r in accessible)


def test_walking_time_needs_verification():
    route = {
        "id": "x", "tur": "engelsiz", "ad": "x", "ozet": "x", "yuruyus_dk": 5,
        "baslangic": {"ad": "a", "lat": 41, "lng": 29}, "varis": {"ad": "b", "lat": 41.001, "lng": 29},
    }
    with pytest.raises(ValidationError):
        TypeAdapter(Route).validate_python(route)
    assert TypeAdapter(Route).validate_python({**route, "dogrulandi": True}).yuruyus_dk == 5


def test_points_are_close_together():
    for route in ROUTES:
        points = route.duraklar if route.tur == "gezi" else [route.baslangic, route.varis]
        for a, b in pairwise(points):
            gap = metres(a, b)
            assert 20 < gap < 1500, (route.id, b)


def test_spoken_texts_fit_tts():
    for route in ROUTES:
        texts = [t for s in route.duraklar for t in (f"{s.ad}. {s.betimleme}", s.bilgi)] if route.tur == "gezi" else [route.ozet, *route.notlar]
        assert all(len(text) <= 500 for text in texts)


def test_bad_route_is_rejected():
    with pytest.raises(ValidationError):
        TypeAdapter(list[Route]).validate_python([{"id": "x", "tur": "gezi", "ad": "x", "ozet": "x", "duraklar": []}])
