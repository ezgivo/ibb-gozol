"""API ve model çıktı şemaları."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, computed_field, model_validator

Oneri = Literal["yok", "sikayet", "ibb_ara"]
Guven = Literal["yuksek", "dusuk"]
Durum = Literal["bekliyor", "onaylandi", "reddedildi"]
CallDurum = Literal["bekliyor", "baglandi", "bitti"]
# Uygulamanın ürettiği rastgele kimlik (G31); kişisel veri değil, konumla birlikte loglanmaz.
CIHAZ_ID = r"^[A-Za-z0-9-]{16,64}$"
# Görme durumu (G25); app/src/lib/profile.ts ile aynı kimlikler.
ProfilId = Literal[
    "total", "severe", "moderate", "mild", "central", "tunnel", "blurry", "colour", "light", "age", "skip"
]
Kategori = Literal[
    "Yol ve kaldırım", "Aydınlatma", "Engelli erişimi", "Temizlik", "Park ve yeşil alan", "Toplu taşıma", "Diğer"
]
Ekip = Literal["Yol Bakım", "Park ve Bahçeler", "Aydınlatma", "Zabıta", "Temizlik", "İETT", "Engelli Hizmetleri"]


class ModelTurn(BaseModel):
    metin: str
    devam_sorusu: str
    oneri: Oneri
    kritik_mi: bool
    guven: Guven
    zor_mu: bool
    durak_kodu: str | None = None  # Görüntüdeki durak tabelasından okunan kod.


class IettDurak(BaseModel):
    kod: str = Field(max_length=12)
    ad: str = Field(max_length=100)
    yon: str = Field(max_length=100)
    mesafe_m: int | None = None  # Tabeladan okunan durakta yok.


class IettVaris(BaseModel):
    hat: str = Field(max_length=12)
    dakika: int = Field(ge=0, le=600)
    yaklasik: bool = True
    yon: str = Field(default="", max_length=100)


class IettVerisi(BaseModel):
    """Telefonun İETT'den aldığı veri (G37); sunucu İETT'ye gitmez."""

    durak: IettDurak | None = None
    varislar: list[IettVaris] = Field(default_factory=list, max_length=10)
    uyarilar: list[Annotated[str, Field(max_length=300)]] = Field(default_factory=list, max_length=10)
    hata: str | None = Field(default=None, max_length=200)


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
    durak_kodu: str | None = None  # Uygulama durak indeksiyle doğrulamadan kullanmaz.


class ComplaintDraft(BaseModel):
    baslik: str
    kategori: Kategori
    ozet: str
    aciklama: str
    onerilen_ekip: Ekip
    kare_idleri: list[int]


class Konum(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    dogruluk_m: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    adres: str | None = Field(default=None, max_length=300)


class TtsRequest(BaseModel):
    metin: str
    kullanim: Literal["sohbet", "sikayet", "tur"] | None = None


class DraftRequest(BaseModel):
    session_id: str


class ComplaintCreate(ComplaintDraft):
    session_id: str
    baslik: str = Field(min_length=1, max_length=200)
    ozet: str = Field(min_length=1, max_length=1000)
    aciklama: str = Field(min_length=1, max_length=4000)
    konum: Konum | None = None
    cihaz_id: str | None = Field(default=None, pattern=CIHAZ_ID)


class ComplaintCreated(BaseModel):
    id: int
    mesaj: str


class MyComplaint(BaseModel):
    id: int
    baslik: str
    durum: Durum
    ekip: Ekip
    updated_at: datetime


class ComplaintPatch(BaseModel):
    baslik: str | None = Field(default=None, min_length=1, max_length=200)
    aciklama: str | None = Field(default=None, min_length=1, max_length=4000)
    kategori: Kategori | None = None
    ekip: Ekip | None = None


class ApproveRequest(BaseModel):
    ekip: Ekip


class RejectRequest(BaseModel):
    neden: str | None = Field(default=None, max_length=500)


class HistoryEntry(BaseModel):
    durum: Durum
    zaman: datetime
    ekip: Ekip | None = None
    neden: str | None = None


class Complaint(BaseModel):
    id: int
    created_at: datetime
    durum: Durum
    baslik: str
    kategori: Kategori
    ozet: str
    aciklama: str
    ekip: Ekip
    konum: Konum | None
    ornek: bool
    history: list[HistoryEntry]
    photos: list[bytes] = Field(default_factory=list, exclude=True, repr=False)
    cihaz_id: str | None = Field(default=None, exclude=True, repr=False)

    @computed_field
    @property
    def foto_sayisi(self) -> int:
        return len(self.photos)


class CallKonum(BaseModel):
    lat: float
    lng: float
    dogruluk_m: float | None
    zaman: datetime


class CallCreate(BaseModel):
    konum: Konum | None = None
    session_id: str | None = Field(default=None, max_length=64)


class CallToken(BaseModel):
    room: str
    token: str
    livekit_url: str
    mock: bool


class CallCreated(CallToken):
    id: str


class CallStatus(BaseModel):
    id: str
    durum: CallDurum
    gorevli: str | None


class DeskCall(CallStatus):
    room: str
    created_at: datetime
    konum: CallKonum | None
    session_id: str | None
    son_ai_metni: str | None


class IettPing(BaseModel):
    ok: bool
    ms: int


class Durak(BaseModel):
    kod: str
    ad: str
    yon: str
    mesafe_m: int


class Varis(BaseModel):
    hat: str
    dakika: int
    yon: str


class Arrivals(BaseModel):
    durak: str
    varislar: list[Varis]
    uyarilar: list[str]
    cumle: str
    eksik: bool  # Bazı hatlar sorulamadı ya da yanıt vermedi.


class Duyuru(BaseModel):
    tip: Literal["iptal", "guzergah"]
    mesaj: str


class Alerts(BaseModel):
    hat: str
    uyarilar: list[str]
    duyurular: list[Duyuru]


class RoutePlace(BaseModel):
    ad: str = Field(min_length=1)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class RouteStop(BaseModel):
    ad: str = Field(min_length=1)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    betimleme: str = Field(min_length=1)  # çevre ve yapı
    bilgi: str = Field(min_length=1)  # kısa tarih bilgisi
    kaynak: str = Field(min_length=1)  # inceleme için; uygulama göstermez, okumaz


class TourRoute(BaseModel):
    id: str
    tur: Literal["gezi"]
    ad: str
    ozet: str
    bulusma: RoutePlace  # "Google Maps ile Git" hedefi
    duraklar: list[RouteStop] = Field(min_length=3, max_length=5)


class AccessibleRoute(BaseModel):
    """Engelsiz rota: iki nokta. Yolu Google Maps çizer; saha bilgisini İBB doğrulayacak."""

    id: str
    tur: Literal["engelsiz"]
    ad: str
    ozet: str
    baslangic: RoutePlace
    varis: RoutePlace
    dogrulandi: bool = False  # sahada doğrulandı mı; değilse uygulama notlar'ı okumaz
    yuruyus_dk: int | None = Field(default=None, gt=0)
    notlar: list[str] = []

    @model_validator(mode="after")
    def walking_time_needs_verification(self):
        if self.yuruyus_dk is not None and not self.dogrulandi:
            raise ValueError("yuruyus_dk yalnızca dogrulandi=true iken verilebilir")
        return self


Route = Annotated[TourRoute | AccessibleRoute, Field(discriminator="tur")]
