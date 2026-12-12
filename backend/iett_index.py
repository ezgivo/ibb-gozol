"""data/durak_hat.json üretir (durak kodu -> geçen hatlar). Mac'te çalıştır: .venv/bin/python iett_index.py

DurakDetay_GYY boş hat koduyla bütün hatları tek yanıtta döner (~30 MB), o yüzden tek istek yeter.
"""

import json
from xml.etree import ElementTree

import iett

MIN_HAT = 500  # Daha azı yarım veri demektir; eski dosya korunur.


def build(result: ElementTree.Element) -> dict[str, list[str]]:
    index: dict[str, set[str]] = {}
    for row in result.iter("Table"):
        index.setdefault(row.findtext("DURAKKODU"), set()).add(row.findtext("HATKODU"))
    return {code: sorted(lines) for code, lines in sorted(index.items())}


def main() -> None:
    index = build(iett.soap(iett.DETAY, "DurakDetay_GYY", {"hat_kodu": ""}, timeout=180.0))
    lines = {line for found in index.values() for line in found}
    if len(lines) < MIN_HAT:
        raise SystemExit(f"Yalnızca {len(lines)} hat geldi; dosya yazılmadı.")
    iett.INDEX_PATH.parent.mkdir(exist_ok=True)
    iett.INDEX_PATH.write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(index)} durak, {len(lines)} hat -> {iett.INDEX_PATH}")


if __name__ == "__main__":
    main()
