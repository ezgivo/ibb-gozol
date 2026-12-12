"""API ve model çıktı şemaları."""

from typing import Literal

from pydantic import BaseModel

Oneri = Literal["yok", "sikayet", "ibb_ara"]
Guven = Literal["yuksek", "dusuk"]


class ModelTurn(BaseModel):
    metin: str
    devam_sorusu: str
    oneri: Oneri
    kritik_mi: bool
    guven: Guven
    zor_mu: bool


class AssistResponse(BaseModel):
    session_id: str
    metin: str
    devam_sorusu: str
    oneri: Oneri
    kritik_mi: bool
    guven: Guven
    model: str
    sure_ms: int
    mock: bool
