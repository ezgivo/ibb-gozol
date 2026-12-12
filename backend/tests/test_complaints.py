import base64
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

import assist
import auth
import complaints
import main
from config import Settings
from schemas import ComplaintDraft

JPEG = b"\xff\xd8\xff" + b"frame"
PIN = {"X-Desk-Pin": "4321"}
client = TestClient(main.app)


@pytest.fixture(autouse=True)
def reset(monkeypatch):
    monkeypatch.setattr(assist, "settings", Settings(_env_file=None, anthropic_api_key=""))
    monkeypatch.setattr(auth, "settings", Settings(_env_file=None, desk_pin="4321"))
    monkeypatch.setattr(complaints, "store", complaints.ComplaintStore())
    complaints.store.seed_demo()
    main._hits.clear()
    auth._failures.clear()


def session(*frames: bytes) -> str:
    frames = frames or (JPEG,)
    session_id = client.post("/assist/start", files={"image": ("a.jpg", frames[0])}).json()["session_id"]
    for frame in frames[1:]:
        client.post(f"/assist/{session_id}/ask", files={"image": ("a.jpg", frame)}, data={"soru": "Başka?"})
    return session_id


def create(session_id: str, **extra) -> dict:
    draft = client.post("/complaints/draft", json={"session_id": session_id}).json()
    response = client.post("/complaints", json={**draft, "session_id": session_id, **extra})
    assert response.status_code == 200, response.text
    return response.json()


def test_draft_create_list():
    session_id = session()
    draft = client.post("/complaints/draft", json={"session_id": session_id}).json()
    assert draft["kare_idleri"] == [0]
    assert draft == client.post("/complaints/draft", json={"session_id": session_id}).json()
    assert len(client.get("/desk/complaints", headers=PIN).json()) == 6  # taslak saklanmaz

    body = create(session_id, konum={"lat": 41.0, "lng": 29.0, "dogruluk_m": 8})
    assert body == {"id": 1046, "mesaj": "Şikayetiniz alındı, numarası 1046."}
    first = client.get("/desk/complaints", headers=PIN).json()[0]
    assert (first["id"], first["durum"], first["ornek"], first["foto_sayisi"]) == (1046, "bekliyor", False, 1)
    assert first["konum"]["lat"] == 41.0
    assert "photos" not in first
    assert client.get("/desk/complaints/1046", headers=PIN).json() == first


def test_photo_returns_selected_frames():
    frames = [JPEG + bytes([i]) for i in range(5)]
    create(session(*frames), kare_idleri=[2, 0, 2, 99, 3, 4])
    for n, index in enumerate((2, 0, 3)):
        response = client.get(f"/desk/complaints/1046/photos/{n}", headers=PIN)
        assert response.content == frames[index]
        assert response.headers["content-type"] == "image/jpeg"
    assert client.get("/desk/complaints/1046/photos/3", headers=PIN).status_code == 404


def test_patch():
    changes = {"baslik": "Yeni başlık", "aciklama": "Yeni.", "kategori": "Diğer", "ekip": "Zabıta"}
    response = client.patch("/desk/complaints/1041", json=changes, headers=PIN)
    assert response.status_code == 200
    saved = client.get("/desk/complaints/1041", headers=PIN).json()
    assert {key: saved[key] for key in changes} == changes
    assert client.patch("/desk/complaints/1041", json={"ekip": "Yok"}, headers=PIN).status_code == 400
    assert client.patch("/desk/complaints/9999", json={}, headers=PIN).status_code == 404


def test_approve_and_reject():
    url = "/desk/complaints/1041"
    body = client.post(f"{url}/approve", json={"ekip": "İETT"}, headers=PIN).json()
    assert (body["durum"], body["ekip"]) == ("onaylandi", "İETT")
    assert [h["durum"] for h in body["history"]] == ["bekliyor", "onaylandi"]
    again = client.post(f"{url}/approve", json={"ekip": "İETT"}, headers=PIN)
    assert again.status_code == 409 and again.json()["mesaj"]
    assert client.post(f"{url}/reject", headers=PIN).status_code == 409

    body = client.post("/desk/complaints/1042/reject", json={"neden": "Mükerrer"}, headers=PIN).json()
    assert (body["durum"], body["history"][-1]["neden"]) == ("reddedildi", "Mükerrer")
    assert client.post("/desk/complaints/1044/reject", headers=PIN).status_code == 200
    rejected = client.get("/desk/complaints?durum=reddedildi", headers=PIN).json()
    assert [c["id"] for c in rejected] == [1044, 1043, 1042]


@pytest.mark.parametrize("headers", [{}, {"X-Desk-Pin": "0000"}], ids=["missing", "wrong"])
def test_bad_pin(headers):
    for method, path in [("GET", ""), ("GET", "/1040"), ("PATCH", "/1040"), ("POST", "/1041/approve"),
                         ("POST", "/1041/reject"), ("GET", "/1040/photos/0")]:  # fmt: skip
        response = client.request(method, f"/desk/complaints{path}", headers=headers)
        assert response.status_code == 401 and response.json()["mesaj"]


def test_empty_pin_disables_desk(monkeypatch):
    monkeypatch.setattr(auth, "settings", Settings(_env_file=None, desk_pin=""))
    response = client.get("/desk/complaints", headers=PIN)
    assert response.status_code == 503 and response.json()["mesaj"]


def test_seed():
    items = client.get("/desk/complaints", headers=PIN).json()
    assert len(items) == 6
    assert all(c["ornek"] and c["konum"] and c["foto_sayisi"] == 0 for c in items)
    assert sorted(c["durum"] for c in items) == ["bekliyor"] * 4 + ["onaylandi", "reddedildi"]


def test_unknown_session():
    assert client.post("/complaints/draft", json={"session_id": "yok"}).status_code == 404


def test_ai_draft(monkeypatch):
    calls = []
    reply = ComplaintDraft(baslik="B", kategori="Temizlik", ozet="Bir. İki. Üç.", aciklama="A",
                           onerilen_ekip="Temizlik", kare_idleri=[1, 7])  # fmt: skip

    def parse(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(stop_reason="end_turn", parsed_output=reply)

    frames = [JPEG + b"0", JPEG + b"1"]
    session_id = session(*frames)
    monkeypatch.setattr(assist, "settings", Settings(_env_file=None, anthropic_api_key="x"))
    monkeypatch.setattr(assist, "get_client", lambda: SimpleNamespace(messages=SimpleNamespace(parse=parse)))
    draft = client.post("/complaints/draft", json={"session_id": session_id}).json()
    assert (draft["ozet"], draft["kare_idleri"]) == ("Bir. İki.", [1])
    assert calls[0]["model"] == "claude-sonnet-5-5"
    assert calls[0]["output_format"] is ComplaintDraft
    images = [c for c in calls[0]["messages"][0]["content"] if c["type"] == "image"]
    assert [base64.b64decode(c["source"]["data"]) for c in images] == frames


def test_retry_does_not_file_twice():
    session_id = session()
    assert create(session_id) == create(session_id)
    assert len(client.get("/desk/complaints", headers=PIN).json()) == 7


def test_frame_ids_survive_new_frames():
    frames = [JPEG + bytes([i]) for i in range(6)]
    session_id = session(*frames)
    draft = client.post("/complaints/draft", json={"session_id": session_id}).json()
    client.post(f"/assist/{session_id}/ask", files={"image": ("a.jpg", JPEG + b"new")}, data={"soru": "Başka?"})
    client.post("/complaints", json={**draft, "session_id": session_id})
    photo = client.get("/desk/complaints/1046/photos/0", headers=PIN)
    assert photo.content == frames[draft["kare_idleri"][0]]


def test_pin_brute_force_is_limited():
    wrong = {"X-Desk-Pin": "0000"}
    for _ in range(auth.PIN_FAILURES):
        assert client.get("/desk/complaints", headers=wrong).status_code == 401
    assert client.get("/desk/complaints", headers=PIN).status_code == 429
    other = {**PIN, "CF-Connecting-IP": "203.0.113.9"}
    assert client.get("/desk/complaints", headers=other).status_code == 200


def test_rate_limit_ignores_forwarded_for():
    for i in range(main.RATE_LIMIT):
        client.post("/complaints/draft", json={"session_id": "yok"}, headers={"X-Forwarded-For": f"10.0.0.{i}"})
    response = client.post("/complaints/draft", json={"session_id": "yok"}, headers={"X-Forwarded-For": "10.9.9.9"})
    assert response.status_code == 429


def test_mine_returns_only_that_devices_complaints():
    first, second = "a" * 32, "b" * 32
    create(session(), cihaz_id=first)  # 1046
    create(session(), cihaz_id=second)  # 1047
    create(session())  # 1048, kimliksiz
    create(session(), cihaz_id=first)  # 1049

    def mine(cihaz_id: str) -> list[dict]:
        return client.get("/complaints/mine", params={"cihaz_id": cihaz_id}).json()

    assert [c["id"] for c in mine(first)] == [1049, 1046]
    assert [c["id"] for c in mine(second)] == [1047]
    assert mine("c" * 32) == []

    client.post("/desk/complaints/1046/approve", json={"ekip": "Yol Bakım"}, headers=PIN)
    latest = mine(first)[0]
    assert set(latest) == {"id", "baslik", "durum", "ekip", "updated_at"}
    assert (latest["id"], latest["durum"], latest["ekip"]) == (1046, "onaylandi", "Yol Bakım")
    assert "cihaz_id" not in client.get("/desk/complaints/1046", headers=PIN).json()


def test_mine_needs_a_device_id():
    assert client.get("/complaints/mine").status_code == 400
    assert client.get("/complaints/mine", params={"cihaz_id": "kisa"}).status_code == 400
