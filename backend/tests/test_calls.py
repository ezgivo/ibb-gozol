import jwt
import pytest
from fastapi.testclient import TestClient

import assist
import auth
import calls
import main
from config import Settings

JPEG = b"\xff\xd8\xff" + b"frame"
PIN = {"X-Desk-Pin": "4321"}
KONUM = {"lat": 41.01, "lng": 28.97, "dogruluk_m": 8}
SECRET = "test-secret-that-is-at-least-32-bytes-long"
client = TestClient(main.app)


def use_livekit(monkeypatch, **values):
    monkeypatch.setattr(calls, "settings", Settings(_env_file=None, **values))


@pytest.fixture(autouse=True)
def reset(monkeypatch):
    monkeypatch.setattr(assist, "settings", Settings(_env_file=None, anthropic_api_key=""))
    monkeypatch.setattr(auth, "settings", Settings(_env_file=None, desk_pin="4321"))
    use_livekit(monkeypatch, livekit_url="", livekit_api_key="", livekit_api_secret="")
    monkeypatch.setattr(calls, "store", calls.CallStore())
    main._hits.clear()


@pytest.fixture
def livekit(monkeypatch):
    use_livekit(monkeypatch, livekit_url="wss://x.livekit.cloud", livekit_api_key="key", livekit_api_secret=SECRET)


def start(**body) -> dict:
    response = client.post("/calls", json=body)
    assert response.status_code == 200, response.text
    return response.json()


def desk_calls() -> list[dict]:
    return client.get("/desk/calls", headers=PIN).json()


def accept(call_id: str):
    return client.post(f"/desk/calls/{call_id}/accept", headers=PIN)


def assert_grants(token: str, room: str, identity: str):
    claims = jwt.decode(token, SECRET, algorithms=["HS256"])
    assert claims["video"]["room"] == room
    assert claims["video"]["roomJoin"] is True
    assert claims["sub"] == identity


def test_tokens_grant_room_join(livekit):
    call = start()
    assert call["room"] == f"gozol-{call['id']}"
    assert call["mock"] is False and call["livekit_url"] == "wss://x.livekit.cloud"
    assert_grants(call["token"], call["room"], f"arayan-{call['id']}")

    desk = accept(call["id"]).json()
    assert desk["room"] == call["room"]
    assert_grants(desk["token"], call["room"], f"gorevli-{call['id']}")


def test_mock_mode():
    call = start()
    assert (call["token"], call["mock"], call["livekit_url"]) == ("mock-token", True, "")
    assert accept(call["id"]).json()["token"] == "mock-token"


def test_accept_twice_conflicts():
    call_id = start()["id"]
    assert accept(call_id).status_code == 200
    second = accept(call_id)
    assert second.status_code == 409 and second.json()["mesaj"]
    status = client.get(f"/calls/{call_id}").json()
    assert status == {"id": call_id, "durum": "baglandi", "gorevli": "İBB Görevlisi"}


def test_location_and_ai_text_show_on_desk():
    session_id = client.post("/assist/start", files={"image": ("a.jpg", JPEG)}).json()["session_id"]
    call_id = start(session_id=session_id)["id"]
    [row] = desk_calls()
    assert row["konum"] is None and row["son_ai_metni"]

    assert client.post(f"/calls/{call_id}/location", json=KONUM).status_code == 200
    konum = desk_calls()[0]["konum"]
    assert {k: konum[k] for k in KONUM} == KONUM and konum["zaman"]


@pytest.mark.parametrize("end", ["caller", "desk"])
def test_end_removes_from_queue(end):
    call_id = start(konum=KONUM)["id"]
    if end == "caller":
        response = client.post(f"/calls/{call_id}/end")
    else:
        response = client.post(f"/desk/calls/{call_id}/end", headers=PIN)
    assert response.json()["durum"] == "bitti"
    assert desk_calls() == []
    assert accept(call_id).status_code == 409
    assert client.post(f"/calls/{call_id}/location", json=KONUM).status_code == 409


def test_waiting_call_expires_after_600_seconds(monkeypatch):
    now = [1000.0]
    monkeypatch.setattr(calls, "store", calls.CallStore(clock=lambda: now[0]))
    waiting, active = start()["id"], start()["id"]
    accept(active)

    now[0] += 599
    assert client.get(f"/calls/{waiting}").json()["durum"] == "bekliyor"
    now[0] += 1
    assert client.get(f"/calls/{waiting}").json()["durum"] == "bitti"
    assert [c["id"] for c in desk_calls()] == [active]
    assert accept(waiting).status_code == 409


def test_unknown_call_and_missing_pin():
    assert client.get("/calls/yok").status_code == 404
    assert accept("yok").status_code == 404
    assert client.post("/calls/yok/end").status_code == 404
    assert client.get("/desk/calls").status_code == 401
    assert client.post("/calls/yok/location", json={"lat": 100, "lng": 0}).status_code == 400
