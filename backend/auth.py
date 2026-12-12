"""Masa girişi: X-Desk-Pin başlığı (K6)."""

import secrets
import threading
import time
from collections import defaultdict, deque

from fastapi import Header, HTTPException, Request

from config import settings

PIN_FAILURES = 10  # yanlış deneme / IP
PIN_WINDOW = 5 * 60

_failures: defaultdict[str, deque[float]] = defaultdict(deque)
_failures_lock = threading.Lock()


def client_ip(request: Request) -> str:
    # Render'da istekler Cloudflare'den geçer ve CF-Connecting-IP'yi o yazar.
    # X-Forwarded-For'a güvenilmez: istemcinin gönderdiği değerler listede kalır.
    return request.headers.get("cf-connecting-ip") or (request.client.host if request.client else "?")


def require_desk_pin(request: Request, x_desk_pin: str = Header(default="")) -> None:
    if not settings.desk_enabled:
        raise HTTPException(503, "Masa kapalı: sunucuda DESK_PIN ayarlanmamış.")
    now = time.monotonic()
    with _failures_lock:
        failures = _failures[client_ip(request)]
        while failures and failures[0] <= now - PIN_WINDOW:
            failures.popleft()
        if len(failures) >= PIN_FAILURES:
            raise HTTPException(429, "Çok fazla yanlış PIN denemesi. 5 dakika sonra tekrar deneyin.")
        if not secrets.compare_digest(x_desk_pin.encode(), settings.desk_pin.encode()):
            failures.append(now)
            raise HTTPException(401, "PIN yanlış ya da eksik.")
