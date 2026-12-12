"""Masa girişi: X-Desk-Pin başlığı (K6)."""

import secrets

from fastapi import Header, HTTPException

from config import settings


def require_desk_pin(x_desk_pin: str = Header(default="")) -> None:
    if not settings.desk_enabled:
        raise HTTPException(503, "Masa kapalı: sunucuda DESK_PIN ayarlanmamış.")
    if not secrets.compare_digest(x_desk_pin.encode(), settings.desk_pin.encode()):
        raise HTTPException(401, "PIN yanlış ya da eksik.")
