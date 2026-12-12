"""Şikayet taslağı ve bellekte şikayet deposu (K5). Fotoğraflar yalnızca RAM'de tutulur (G13)."""

import base64
import builtins
import re
import threading
from datetime import UTC, datetime, timedelta

import assist
from prompts import COMPLAINT_SYSTEM
from schemas import Complaint, ComplaintDraft, ComplaintPatch, Durum, Ekip, HistoryEntry, Kategori, Konum
from sessions import Session

FIRST_ID = 1040
MAX_PHOTOS = 3


class NotPending(Exception):
    """Onaylanmış ya da reddedilmiş şikayet yeniden karara bağlanamaz."""


def pick_frames(ids: list[int], count: int) -> list[int]:
    """Geçerli ve tekrarsız en fazla 3 kare; hiç yoksa en yeni kare."""
    chosen = [i for i in dict.fromkeys(ids) if 0 <= i < count][:MAX_PHOTOS]
    return chosen or ([count - 1] if count else [])


def _first_sentences(text: str, limit: int = 2) -> str:
    return " ".join(re.split(r"(?<=[.!?])\s+", text.strip())[:limit])


def _fallback_draft(session: Session) -> ComplaintDraft:
    """Yapay zekâsız, oturumun son konuşmalarından belirlenimci taslak."""
    last = {turn["rol"]: turn["metin"] for turn in session.turns}
    seen = last.get("assistant", "Kullanıcı bir sorun bildirdi.")
    asked = last.get("user", "")
    return ComplaintDraft(
        baslik="Kaldırımda sorun bildirimi",
        kategori="Yol ve kaldırım",
        ozet=_first_sentences(seen),
        aciklama=f"Kullanıcının sorusu: {asked}\nYapay zekânın gördüğü: {seen}",
        onerilen_ekip="Yol Bakım",
        kare_idleri=[],
    )


def _ai_draft(session: Session, frames: list[bytes]) -> ComplaintDraft | None:
    talk = "\n".join(f"{'Kullanıcı' if t['rol'] == 'user' else 'GözOl'}: {t['metin']}" for t in session.turns)
    content: list[dict] = [{"type": "text", "text": f"Konuşma:\n{talk}"}]
    for index, frame in enumerate(frames):
        source = {"type": "base64", "media_type": assist.media_type_of(frame), "data": base64.b64encode(frame).decode()}
        content.append({"type": "text", "text": f"Kare {index}:"})
        content.append({"type": "image", "source": source})
    messages = [{"role": "user", "content": content}]
    return assist.parse(assist.settings.model_complex, COMPLAINT_SYSTEM, messages, ComplaintDraft, max_tokens=4000)


def make_draft(session: Session) -> ComplaintDraft:
    first, frames = session.first_frame, list(session.frames)
    draft = None if assist.settings.ai_mock else _ai_draft(session, frames)
    draft = draft or _fallback_draft(session)
    # Dönen numaralar kalıcıdır: araya yeni kare girse de aynı fotoğrafı gösterir.
    ids = [first + i for i in pick_frames(draft.kare_idleri, len(frames))]
    return draft.model_copy(update={"ozet": _first_sentences(draft.ozet), "kare_idleri": ids})


# (kaç saat önce, başlık, kategori, ekip, açıklama, lat, lng, adres, durum)
DEMO: list[tuple[int, str, Kategori, Ekip, str, float, float, str, Durum]] = [
    (50, "Kırık kaldırım taşları", "Yol ve kaldırım", "Yol Bakım",
     "Rıhtım Caddesi'ndeki kaldırımda birkaç taş kırık ve yerinden oynamış. Takılıp düşme riski var.",
     40.9907, 29.0230, "Rıhtım Caddesi, Kadıköy", "onaylandi"),
    (41, "Sokak lambası yanmıyor", "Aydınlatma", "Aydınlatma",
     "Alt geçit girişindeki iki lamba yanmıyor. Akşamları geçiş çok karanlık oluyor.",
     41.0422, 29.0083, "Barbaros Bulvarı, Beşiktaş", "bekliyor"),
    (30, "Hissedilebilir yüzey kapatılmış", "Engelli erişimi", "Zabıta",
     "Görme engelliler için sarı yürüme yolunun üzerine tezgah konmuş, yol kesiliyor.",
     41.0340, 28.9778, "İstiklal Caddesi, Beyoğlu", "bekliyor"),
    (22, "Taşan çöp konteyneri", "Temizlik", "Temizlik",
     "Konteyner dolup taşmış, çöpler kaldırıma yayılmış.",
     41.0602, 28.9877, "Halaskargazi Caddesi, Şişli", "reddedildi"),
    (9, "Parkta kırık bank", "Park ve yeşil alan", "Park ve Bahçeler",
     "Sahil parkındaki bankın oturma tahtaları kırık, sivri parçalar açıkta.",
     40.9646, 28.7975, "Sahil Parkı, Avcılar", "bekliyor"),
    (3, "Durakta sesli anons çalışmıyor", "Toplu taşıma", "İETT",
     "Otobüs durağındaki sesli bilgilendirme çalışmıyor, gelen hattı öğrenmek mümkün olmuyor.",
     41.0257, 29.0150, "Üsküdar Meydanı, Üsküdar", "bekliyor"),
]  # fmt: skip


class ComplaintStore:
    def __init__(self) -> None:
        self._items: dict[int, Complaint] = {}
        self._next_id = FIRST_ID
        self._keys: dict[tuple[str, ...], int] = {}
        self._lock = threading.RLock()

    def create(
        self,
        *,
        baslik: str,
        kategori: Kategori,
        ozet: str,
        aciklama: str,
        ekip: Ekip,
        konum: Konum | None = None,
        photos: list[bytes] | None = None,
        ornek: bool = False,
        created_at: datetime | None = None,
        key: tuple[str, ...] | None = None,
        cihaz_id: str | None = None,
    ) -> Complaint:
        """Aynı key ile yinelenen istek (zaman aşımı sonrası tekrar) ilk kaydı döner."""
        with self._lock:
            if key in self._keys:
                return self._items[self._keys[key]]
            created_at = created_at or datetime.now(UTC)
            item = Complaint(
                id=self._next_id,
                created_at=created_at,
                durum="bekliyor",
                baslik=baslik,
                kategori=kategori,
                ozet=ozet,
                aciklama=aciklama,
                ekip=ekip,
                konum=konum,
                photos=(photos or [])[:MAX_PHOTOS],
                ornek=ornek,
                cihaz_id=cihaz_id,
                history=[HistoryEntry(durum="bekliyor", zaman=created_at)],
            )
            self._items[item.id] = item
            if key:
                self._keys[key] = item.id
            self._next_id += 1
            return item

    def list(self, durum: Durum | None = None) -> list[Complaint]:
        """En yeni önce."""
        with self._lock:
            return [c for c in reversed(self._items.values()) if durum is None or c.durum == durum]

    def mine(self, cihaz_id: str) -> builtins.list[Complaint]:
        """Bu cihazın şikayetleri, son değişen önce."""
        with self._lock:
            own = [c for c in reversed(self._items.values()) if c.cihaz_id == cihaz_id]
        return sorted(own, key=lambda c: c.history[-1].zaman, reverse=True)

    def get(self, complaint_id: int) -> Complaint | None:
        with self._lock:
            return self._items.get(complaint_id)

    def update(self, complaint_id: int, patch: ComplaintPatch) -> Complaint | None:
        with self._lock:
            if item := self._items.get(complaint_id):
                for name, value in patch.model_dump(exclude_none=True).items():
                    setattr(item, name, value)
            return item

    def approve(self, complaint_id: int, ekip: Ekip) -> Complaint | None:
        with self._lock:
            if item := self._decide(complaint_id, "onaylandi"):
                item.ekip = ekip
                item.history[-1].ekip = ekip
            return item

    def reject(self, complaint_id: int, neden: str | None = None) -> Complaint | None:
        with self._lock:
            if item := self._decide(complaint_id, "reddedildi"):
                item.history[-1].neden = neden
            return item

    def _decide(self, complaint_id: int, durum: Durum) -> Complaint | None:
        item = self._items.get(complaint_id)
        if item:
            if item.durum != "bekliyor":
                raise NotPending
            item.durum = durum
            item.history.append(HistoryEntry(durum=durum, zaman=datetime.now(UTC)))
        return item

    def seed_demo(self) -> None:
        now = datetime.now(UTC)
        for hours, baslik, kategori, ekip, aciklama, lat, lng, adres, durum in DEMO:
            item = self.create(
                baslik=baslik,
                kategori=kategori,
                ozet=_first_sentences(aciklama),
                aciklama=aciklama,
                ekip=ekip,
                konum=Konum(lat=lat, lng=lng, dogruluk_m=10, adres=adres),
                ornek=True,
                created_at=now - timedelta(hours=hours),
            )
            if durum == "onaylandi":
                self.approve(item.id, ekip)
            elif durum == "reddedildi":
                self.reject(item.id, "Aynı konum için daha önce kayıt açılmış.")


store = ComplaintStore()
