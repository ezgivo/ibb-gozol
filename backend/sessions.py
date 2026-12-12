"""Bellekte yardım oturumları (K5). Kareler yalnızca RAM'de tutulur."""

import threading
import time
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field

MAX_FRAMES = 6
IDLE_SECONDS = 15 * 60


@dataclass
class Session:
    id: str
    last_seen: float
    turns: list[dict[str, str]] = field(default_factory=list)  # {"rol": "user"|"assistant", "metin": ...}
    frames: list[bytes] = field(default_factory=list)
    first_frame: int = 0  # frames[0]'ın oturum içindeki sıra numarası


class SessionStore:
    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self._clock = clock
        self._sessions: dict[str, Session] = {}
        self._lock = threading.RLock()

    def create(self) -> Session:
        with self._lock:
            self._purge()
            session = Session(id=uuid.uuid4().hex, last_seen=self._clock())
            self._sessions[session.id] = session
            return session

    def get(self, session_id: str) -> Session | None:
        with self._lock:
            self._purge()
            session = self._sessions.get(session_id)
            if session:
                session.last_seen = self._clock()
            return session

    def add_turn(self, session_id: str, rol: str, metin: str) -> None:
        with self._lock:
            if session := self.get(session_id):
                session.turns.append({"rol": rol, "metin": metin})

    def add_frame(self, session_id: str, frame: bytes) -> None:
        with self._lock:
            if session := self.get(session_id):
                session.frames.append(frame)
                extra = max(len(session.frames) - MAX_FRAMES, 0)
                del session.frames[:extra]
                session.first_frame += extra

    def delete(self, session_id: str) -> None:
        with self._lock:
            self._sessions.pop(session_id, None)

    def _purge(self) -> None:
        limit = self._clock() - IDLE_SECONDS
        for key in [k for k, s in self._sessions.items() if s.last_seen < limit]:
            del self._sessions[key]


store = SessionStore()
