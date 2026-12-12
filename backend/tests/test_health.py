import pytest
from fastapi.testclient import TestClient

import main
from config import Settings

EMPTY = {"anthropic_api_key": "", "livekit_url": "", "livekit_api_key": "", "livekit_api_secret": "", "desk_pin": ""}
FULL = {"anthropic_api_key": "x", "livekit_url": "wss://x", "livekit_api_key": "x", "livekit_api_secret": "x", "desk_pin": "1234"}


@pytest.mark.parametrize(("values", "mock", "desk"), [(EMPTY, True, False), (FULL, False, True)])
def test_health(monkeypatch, values, mock, desk):
    monkeypatch.setattr(main, "settings", Settings(_env_file=None, **values))
    response = TestClient(main.app).get("/health")
    assert response.status_code == 200
    assert response.json() == {"ok": True, "ai_mock": mock, "livekit_mock": mock, "desk_enabled": desk}
