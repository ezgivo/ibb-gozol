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
    assert [r["id"] for r in body] == ["sultanahmet", "kadikoy", "moda-engelsiz"]
    assert [d["ad"] for d in body[0]["duraklar"]] == ["Sultanahmet Meydanı", "Ayasofya", "Yerebatan Sarnıcı", "Sultanahmet Camii"]
    assert [d["ad"] for d in body[1]["duraklar"]] == ["Kadıköy İskele", "Kadıköy Çarşı", "Moda Sahili"]


def test_accessible_route_is_honest():
    route = ROUTES[2]
    assert "rampa ve hissedilebilir yüzey bilgisi openstreetmap'ten" in route.uyari.lower()
    assert "sertifikalı erişilebilir değil" in route.uyari
    assert {step.kaynak for step in route.adimlar} == {"osm", "elle"}


def test_points_are_close_together():
    for route in ROUTES:
        points = route.duraklar if route.tur == "gezi" else [route.baslangic, *route.adimlar]
        for a, b in pairwise(points):
            gap = metres(a, b)
            assert 20 < gap < 1500, (route.id, b)
            # Yol uzunluğu kuş uçuşundan kısa olamaz.
            if route.tur == "engelsiz":
                assert b.mesafe_m >= gap - 5, (route.id, b.tarif)


def test_spoken_texts_fit_tts():
    for route in ROUTES:
        texts = [s.tanitim for s in route.duraklar] if route.tur == "gezi" else [route.uyari, *(s.tarif for s in route.adimlar)]
        assert all(len(text) <= 500 for text in texts)


def test_bad_route_is_rejected():
    with pytest.raises(ValidationError):
        TypeAdapter(list[Route]).validate_python([{"id": "x", "tur": "gezi", "ad": "x", "ozet": "x", "duraklar": []}])
