"""İBB Ara bekleme anonsunu (G39) bir kez üretir: backend/.venv/bin/python backend/scripts/make_announcement.py

Anahtar backend/.env içindeki ELEVENLABS_API_KEY'den okunur. Dosya varsa yeniden üretmez (kredi harcanmaz).
"""

import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))

from config import settings
from tts import TtsError, synthesize

TEXT = "İBB destek aranıyor."
TARGET = BACKEND.parent / "app" / "assets" / "sounds" / "ibb-araniyor.mp3"


def main() -> int:
    if TARGET.exists():
        print(f"Zaten var: {TARGET}")
        return 0
    if not settings.elevenlabs_api_key:
        print("ELEVENLABS_API_KEY yok: backend/.env dosyasına ekle.")
        return 1
    try:
        audio = synthesize(TEXT)
    except TtsError as error:
        print(error)
        return 1
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_bytes(audio)
    print(f"Yazıldı: {TARGET} ({len(audio)} bayt)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
