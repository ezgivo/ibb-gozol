"""GözOl backend."""

import threading
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from pathlib import Path
from typing import get_args

from fastapi import APIRouter, Depends, FastAPI, File, Form, HTTPException, Query, Request, Response, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import TypeAdapter
from starlette.formparsers import MultiPartParser

import assist
import calls
import complaints
import iett
import tts
from auth import client_ip, require_desk_pin
from config import settings
from prompts import ILK_SORU
from schemas import (
    CIHAZ_ID,
    Alerts,
    ApproveRequest,
    Arrivals,
    AssistResponse,
    CallCreate,
    CallCreated,
    CallStatus,
    CallToken,
    Complaint,
    ComplaintCreate,
    ComplaintCreated,
    ComplaintDraft,
    ComplaintPatch,
    DeskCall,
    DraftRequest,
    Durak,
    Durum,
    IettPing,
    IettVerisi,
    Konum,
    MyComplaint,
    ProfilId,
    RejectRequest,
    Route,
    TtsRequest,
)
from sessions import Session, store

MAX_IMAGE_BYTES = 6 * 1024 * 1024
MAX_BODY_BYTES = MAX_IMAGE_BYTES + 64 * 1024
MAX_SORU_CHARS = 1000
RATE_LIMIT = 30  # istek / dakika / IP
TTS_RATE_LIMIT = 60  # /tts için ayrı sayaç
IETT_RATE_LIMIT = 30  # /iett/* için ayrı sayaç
TOO_LARGE = "Fotoğraf çok büyük. En fazla 6 MB olabilir."
# Sesli rotalar (G33, G34): açılışta doğrulanır.
ROUTES = TypeAdapter(list[Route]).validate_json((Path(__file__).parent / "data" / "routes.json").read_bytes())

# KVKK: yükleme hiçbir zaman geçici dosyaya taşmasın; büyük gövdeler ayrıştırılmadan önce reddedilir.
MultiPartParser.spool_max_size = MAX_BODY_BYTES


class BodyLimit:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in ("POST", "PATCH"):
            return await self.app(scope, receive, send)
        messages, size = [], 0
        while True:
            message = await receive()
            messages.append(message)
            size += len(message.get("body", b""))
            if size > MAX_BODY_BYTES:
                return await JSONResponse({"mesaj": TOO_LARGE}, status_code=413)(scope, receive, send)
            if message["type"] != "http.request" or not message.get("more_body"):
                break

        async def replay():
            return messages.pop(0) if messages else await receive()

        await self.app(scope, replay, send)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.elevenlabs_api_key:
        # Arka planda: açılış ve /health beklemez.
        threading.Thread(target=tts.prewarm, daemon=True).start()
    threading.Thread(target=iett.prewarm, daemon=True).start()  # Durak listesi
    yield


app = FastAPI(title="GözOl API", lifespan=lifespan)
app.add_middleware(BodyLimit)
if settings.seed_demo_data == "1":
    complaints.store.seed_demo()

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
def http_error(_: Request, error: HTTPException) -> JSONResponse:
    return JSONResponse({"mesaj": error.detail}, status_code=error.status_code)


@app.exception_handler(RequestValidationError)
def invalid_request(_: Request, __: RequestValidationError) -> JSONResponse:
    return JSONResponse({"mesaj": "Eksik ya da geçersiz istek."}, status_code=400)


@app.exception_handler(assist.AssistError)
def assist_error(_: Request, error: assist.AssistError) -> JSONResponse:
    return JSONResponse({"mesaj": str(error)}, status_code=502)


_hits: defaultdict[tuple[str, str], deque[float]] = defaultdict(deque)
_hits_lock = threading.Lock()


def check_rate(request: Request, scope: str, limit: int) -> None:
    key = (scope, client_ip(request))
    now = time.monotonic()
    with _hits_lock:
        hits = _hits[key]
        while hits and hits[0] <= now - 60:
            hits.popleft()
        if len(hits) >= limit:
            raise HTTPException(429, "Çok fazla istek. Biraz bekleyip tekrar dene.")
        hits.append(now)


def rate_limit(request: Request) -> None:
    check_rate(request, "api", RATE_LIMIT)


def tts_rate_limit(request: Request) -> None:
    check_rate(request, "tts", TTS_RATE_LIMIT)


def iett_rate_limit(request: Request) -> None:
    check_rate(request, "iett", IETT_RATE_LIMIT)


def read_image(image: UploadFile) -> tuple[bytes, str]:
    data = image.file.read(MAX_IMAGE_BYTES + 1)
    if not data:
        raise HTTPException(400, "Fotoğraf boş.")
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(413, TOO_LARGE)
    if media_type := assist.media_type_of(data):
        return data, media_type
    raise HTTPException(415, "Yalnızca JPEG, PNG ya da WebP fotoğraf gönderilebilir.")


def require_session(session_id: str) -> Session:
    session = store.get(session_id)
    if not session:
        raise HTTPException(404, "Oturum bulunamadı ya da süresi doldu. Yeniden yardım iste.")
    return session


@app.get("/health")
def health() -> dict[str, bool]:
    return {
        "ok": True,
        "ai_mock": settings.ai_mock,
        "livekit_mock": settings.livekit_mock,
        "desk_enabled": settings.desk_enabled,
    }


@app.get("/routes")
def routes() -> list[Route]:
    return ROUTES


def read_konum(raw: str | None) -> Konum | None:
    """İsteğe bağlı konum (JSON). Bozuksa yok sayılır: yanıt konumsuz da verilir."""
    if not raw:
        return None
    try:
        return Konum.model_validate_json(raw)
    except ValueError:
        return None


def read_profil(raw: str | None) -> list[str]:
    """Virgülle ayrılmış görme durumu; bilinmeyen kimlik yok sayılır. "skip" diğerlerini siler. Loglanmaz."""
    given = {part.strip() for part in (raw or "").split(",")}
    ids = [i for i in get_args(ProfilId) if i in given]
    return ["skip"] if "skip" in ids else ids


def read_iett(raw: str | None) -> IettVerisi | None:
    """Telefonun İETT verisi (JSON). Bozuksa yok sayılır: model saat söyleyemez."""
    if not raw:
        return None
    try:
        return IettVerisi.model_validate_json(raw)
    except ValueError:
        return None


@app.post("/assist/start", dependencies=[Depends(rate_limit)])
def assist_start(
    image: UploadFile = File(), konum: str | None = Form(None), profil: str | None = Form(None)
) -> AssistResponse:
    data, media_type = read_image(image)
    session = store.create()
    try:
        return assist.answer(session, data, media_type, ILK_SORU, read_konum(konum), read_profil(profil))
    except assist.AssistError:
        store.delete(session.id)
        raise


@app.post("/assist/{session_id}/ask", dependencies=[Depends(rate_limit)])
def assist_ask(
    session_id: str,
    image: UploadFile = File(),
    soru: str = Form(),
    konum: str | None = Form(None),
    profil: str | None = Form(None),
    iett_json: str | None = Form(None, alias="iett"),
) -> AssistResponse:
    session = require_session(session_id)
    soru = soru.strip()
    if not soru or len(soru) > MAX_SORU_CHARS:
        raise HTTPException(400, "Soru boş ya da çok uzun.")
    data, media_type = read_image(image)
    veri = read_iett(iett_json)
    return assist.answer(session, data, media_type, soru, read_konum(konum), read_profil(profil), veri)


@app.post("/tts", dependencies=[Depends(tts_rate_limit)])
def text_to_speech(body: TtsRequest) -> Response:
    text = body.metin.strip()
    if not text:
        raise HTTPException(400, "Metin boş.")
    if len(text) > tts.MAX_CHARS:
        raise HTTPException(413, f"Metin çok uzun. En fazla {tts.MAX_CHARS} karakter olabilir.")
    if not settings.elevenlabs_api_key:
        raise HTTPException(503, "Doğal ses şu an kapalı.")
    try:
        audio = tts.synthesize(text, body.kullanim)
    except tts.TtsError as error:
        raise HTTPException(502, str(error)) from error
    return Response(audio, media_type="audio/mpeg", headers={"Cache-Control": "no-store"})


@app.exception_handler(iett.IettError)
def iett_error(_: Request, error: iett.IettError) -> JSONResponse:
    return JSONResponse({"mesaj": str(error)}, status_code=502)


transit = APIRouter(prefix="/iett", dependencies=[Depends(iett_rate_limit)])


@transit.get("/ping")
def iett_ping() -> IettPing:
    return iett.ping()


@transit.get("/nearby")
def iett_nearby(lat: float = Query(ge=-90, le=90), lng: float = Query(ge=-180, le=180)) -> list[Durak]:
    return iett.nearby(lat, lng)


@transit.get("/arrivals")
def iett_arrivals(durak: str = Query(min_length=1, max_length=12)) -> Arrivals:
    result = iett.arrivals(durak.strip())
    if result is None:
        raise HTTPException(404, "Durak bulunamadı.")
    return result


@transit.get("/alerts")
def iett_alerts(hat: str = Query(min_length=1, max_length=12)) -> Alerts:
    return iett.alerts(hat)


app.include_router(transit)


@app.post("/complaints/draft", dependencies=[Depends(rate_limit)])
def complaint_draft(body: DraftRequest) -> ComplaintDraft:
    return complaints.make_draft(require_session(body.session_id))


@app.post("/complaints", dependencies=[Depends(rate_limit)])
def complaint_create(body: ComplaintCreate) -> ComplaintCreated:
    session = require_session(body.session_id)
    first, frames = session.first_frame, list(session.frames)
    item = complaints.store.create(
        baslik=body.baslik,
        kategori=body.kategori,
        ozet=body.ozet,
        aciklama=body.aciklama,
        ekip=body.onerilen_ekip,
        konum=body.konum,
        photos=[frames[i] for i in complaints.pick_frames([n - first for n in body.kare_idleri], len(frames))],
        key=(body.session_id, body.ozet, body.aciklama),
        cihaz_id=body.cihaz_id,
    )
    return ComplaintCreated(id=item.id, mesaj=f"Şikayetiniz alındı, numarası {item.id}.")


@app.get("/complaints/mine", dependencies=[Depends(rate_limit)])
def complaint_mine(cihaz_id: str = Query(pattern=CIHAZ_ID)) -> list[MyComplaint]:
    return [
        MyComplaint(id=c.id, baslik=c.baslik, durum=c.durum, ekip=c.ekip, updated_at=c.history[-1].zaman)
        for c in complaints.store.mine(cihaz_id)
    ]


@app.exception_handler(calls.CallConflict)
def call_conflict(_: Request, error: calls.CallConflict) -> JSONResponse:
    return JSONResponse({"mesaj": str(error)}, status_code=409)


def found_call(call: calls.Call | None) -> calls.Call:
    if not call:
        raise HTTPException(404, "Arama bulunamadı.")
    return call


def call_status(call: calls.Call) -> CallStatus:
    return CallStatus(id=call.id, durum=call.durum, gorevli=call.gorevli)


@app.post("/calls", dependencies=[Depends(rate_limit)])
def call_create(body: CallCreate | None = None) -> CallCreated:
    body = body or CallCreate()
    call = calls.store.create(body.konum, body.session_id)
    info = calls.join_info(f"arayan-{call.id}", "Arayan", call.room)
    return CallCreated(id=call.id, **info.model_dump())


@app.get("/calls/{call_id}")
def call_get(call_id: str) -> CallStatus:
    return call_status(found_call(calls.store.get(call_id)))


@app.post("/calls/{call_id}/location")
def call_location(call_id: str, konum: Konum) -> CallStatus:
    return call_status(found_call(calls.store.set_location(call_id, konum)))


@app.post("/calls/{call_id}/end")
def call_end(call_id: str) -> CallStatus:
    return call_status(found_call(calls.store.end(call_id)))


desk = APIRouter(prefix="/desk", dependencies=[Depends(require_desk_pin)])


def found(item: Complaint | None) -> Complaint:
    if not item:
        raise HTTPException(404, "Şikayet bulunamadı.")
    return item


@app.exception_handler(complaints.NotPending)
def not_pending(_: Request, __: complaints.NotPending) -> JSONResponse:
    return JSONResponse({"mesaj": "Bu şikayet zaten sonuçlandırılmış."}, status_code=409)


@desk.get("/complaints")
def desk_list(durum: Durum | None = None) -> list[Complaint]:
    return complaints.store.list(durum)


@desk.get("/complaints/{complaint_id}")
def desk_detail(complaint_id: int) -> Complaint:
    return found(complaints.store.get(complaint_id))


@desk.patch("/complaints/{complaint_id}")
def desk_edit(complaint_id: int, body: ComplaintPatch) -> Complaint:
    return found(complaints.store.update(complaint_id, body))


@desk.post("/complaints/{complaint_id}/approve")
def desk_approve(complaint_id: int, body: ApproveRequest) -> Complaint:
    return found(complaints.store.approve(complaint_id, body.ekip))


@desk.post("/complaints/{complaint_id}/reject")
def desk_reject(complaint_id: int, body: RejectRequest | None = None) -> Complaint:
    return found(complaints.store.reject(complaint_id, body.neden if body else None))


@desk.get("/complaints/{complaint_id}/photos/{n}")
def desk_photo(complaint_id: int, n: int) -> Response:
    photos = found(complaints.store.get(complaint_id)).photos
    if not 0 <= n < len(photos):
        raise HTTPException(404, "Fotoğraf bulunamadı.")
    return Response(photos[n], media_type=assist.media_type_of(photos[n]), headers={"Cache-Control": "no-store"})


def last_ai_text(session_id: str | None) -> str | None:
    session = store.get(session_id) if session_id else None
    turns = list(session.turns) if session else []
    return next((t["metin"] for t in reversed(turns) if t["rol"] == "assistant"), None)


@desk.get("/calls")
def desk_calls() -> list[DeskCall]:
    return [
        DeskCall(
            **call_status(call).model_dump(),
            room=call.room,
            created_at=call.created_at,
            konum=call.konum,
            session_id=call.session_id,
            son_ai_metni=last_ai_text(call.session_id),
        )
        for call in calls.store.open()
    ]


@desk.post("/calls/{call_id}/accept")
def desk_call_accept(call_id: str) -> CallToken:
    call = found_call(calls.store.accept(call_id, "İBB Görevlisi"))
    return calls.join_info(f"gorevli-{call.id}", call.gorevli, call.room)


@desk.post("/calls/{call_id}/end")
def desk_call_end(call_id: str) -> CallStatus:
    return call_status(found_call(calls.store.end(call_id)))


app.include_router(desk)
