"""Görüntülü arama kuyruğu (bellekte, K5) ve LiveKit token üretimi."""

import threading
import time
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime

from livekit import api

from config import settings
from schemas import CallDurum, CallKonum, CallToken, Konum

WAIT_SECONDS = 10 * 60
MOCK_TOKEN = "mock-token"


class CallConflict(Exception):
    """Arama bu işlem için uygun durumda değil; ileti kullanıcıya gösterilir."""


@dataclass
class Call:
    id: str
    queued_at: float
    created_at: datetime
    durum: CallDurum = "bekliyor"
    konum: CallKonum | None = None
    session_id: str | None = None
    gorevli: str | None = None

    @property
    def room(self) -> str:
        return f"gozol-{self.id}"


def _stamp(konum: Konum) -> CallKonum:
    return CallKonum(lat=konum.lat, lng=konum.lng, dogruluk_m=konum.dogruluk_m, zaman=datetime.now(UTC))


class CallStore:
    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self._clock = clock
        self._calls: dict[str, Call] = {}
        self._lock = threading.RLock()

    def create(self, konum: Konum | None = None, session_id: str | None = None) -> Call:
        with self._lock:
            call = Call(
                id=uuid.uuid4().hex,
                queued_at=self._clock(),
                created_at=datetime.now(UTC),
                konum=_stamp(konum) if konum else None,
                session_id=session_id,
            )
            self._calls[call.id] = call
            return call

    def get(self, call_id: str) -> Call | None:
        with self._lock:
            self._expire()
            return self._calls.get(call_id)

    def open(self) -> list[Call]:
        """Bekleyen ve bağlı aramalar, en eski önce."""
        with self._lock:
            self._expire()
            return [c for c in self._calls.values() if c.durum != "bitti"]

    def accept(self, call_id: str, gorevli: str) -> Call | None:
        with self._lock:
            if call := self.get(call_id):
                if call.durum != "bekliyor":
                    raise CallConflict("Bu arama artık beklemiyor.")
                call.durum = "baglandi"
                call.gorevli = gorevli
            return call

    def set_location(self, call_id: str, konum: Konum) -> Call | None:
        with self._lock:
            if call := self.get(call_id):
                if call.durum == "bitti":
                    raise CallConflict("Arama sona erdi.")
                call.konum = _stamp(konum)
            return call

    def end(self, call_id: str) -> Call | None:
        with self._lock:
            if call := self.get(call_id):
                call.durum = "bitti"
            return call

    def _expire(self) -> None:
        limit = self._clock() - WAIT_SECONDS
        for call in self._calls.values():
            if call.durum == "bekliyor" and call.queued_at <= limit:
                call.durum = "bitti"


def make_token(identity: str, name: str, room: str) -> str:
    if settings.livekit_mock:
        return MOCK_TOKEN
    return (
        api.AccessToken(settings.livekit_api_key, settings.livekit_api_secret)
        .with_identity(identity)
        .with_name(name)
        .with_grants(api.VideoGrants(room_join=True, room=room))
        .to_jwt()
    )


def join_info(identity: str, name: str, room: str) -> CallToken:
    mock = settings.livekit_mock
    return CallToken(
        room=room,
        token=make_token(identity, name, room),
        livekit_url="" if mock else settings.livekit_url,
        mock=mock,
    )


store = CallStore()
