"""GözOl backend."""

import threading
import time
from collections import defaultdict, deque

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.formparsers import MultiPartParser

import assist
from config import settings
from prompts import ILK_SORU
from schemas import AssistResponse
from sessions import store

MAX_IMAGE_BYTES = 6 * 1024 * 1024
MAX_BODY_BYTES = MAX_IMAGE_BYTES + 64 * 1024
MAX_SORU_CHARS = 1000
RATE_LIMIT = 30  # istek / dakika / IP
TOO_LARGE = "Fotoğraf çok büyük. En fazla 6 MB olabilir."

# KVKK: yükleme hiçbir zaman geçici dosyaya taşmasın; büyük gövdeler ayrıştırılmadan önce reddedilir.
MultiPartParser.spool_max_size = MAX_BODY_BYTES


class BodyLimit:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST":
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


app = FastAPI(title="GözOl API")
app.add_middleware(BodyLimit)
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


_hits: defaultdict[str, deque[float]] = defaultdict(deque)
_hits_lock = threading.Lock()


def rate_limit(request: Request) -> None:
    # Render bir vekil sunucunun arkasında: gerçek IP X-Forwarded-For'un ilk değeri.
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    ip = forwarded or (request.client.host if request.client else "?")
    now = time.monotonic()
    with _hits_lock:
        hits = _hits[ip]
        while hits and hits[0] <= now - 60:
            hits.popleft()
        if len(hits) >= RATE_LIMIT:
            raise HTTPException(429, "Çok fazla istek. Biraz bekleyip tekrar dene.")
        hits.append(now)


def read_image(image: UploadFile) -> tuple[bytes, str]:
    data = image.file.read(MAX_IMAGE_BYTES + 1)
    if not data:
        raise HTTPException(400, "Fotoğraf boş.")
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(413, TOO_LARGE)
    # Bildirilen türe değil dosyanın ilk baytlarına güvenilir.
    if data.startswith(b"\xff\xd8\xff"):
        return data, "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return data, "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return data, "image/webp"
    raise HTTPException(415, "Yalnızca JPEG, PNG ya da WebP fotoğraf gönderilebilir.")


@app.get("/health")
def health() -> dict[str, bool]:
    return {
        "ok": True,
        "ai_mock": settings.ai_mock,
        "livekit_mock": settings.livekit_mock,
        "desk_enabled": settings.desk_enabled,
    }


@app.post("/assist/start", dependencies=[Depends(rate_limit)])
def assist_start(image: UploadFile = File()) -> AssistResponse:
    data, media_type = read_image(image)
    session = store.create()
    try:
        return assist.answer(session, data, media_type, ILK_SORU)
    except assist.AssistError:
        store.delete(session.id)
        raise


@app.post("/assist/{session_id}/ask", dependencies=[Depends(rate_limit)])
def assist_ask(session_id: str, image: UploadFile = File(), soru: str = Form()) -> AssistResponse:
    session = store.get(session_id)
    if not session:
        raise HTTPException(404, "Oturum bulunamadı ya da süresi doldu. Yeniden yardım iste.")
    soru = soru.strip()
    if not soru or len(soru) > MAX_SORU_CHARS:
        raise HTTPException(400, "Soru boş ya da çok uzun.")
    data, media_type = read_image(image)
    return assist.answer(session, data, media_type, soru)
