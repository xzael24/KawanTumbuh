import logging
import os
import tempfile
import threading
import time
from contextlib import asynccontextmanager
from typing import List

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as StarletteHTTPException

import asr
import config
import scoring

log = logging.getLogger("dyslexia")

ERROR_STATUS = {
    "LEVEL_INVALID": 400,
    "RECORDINGS_INVALID": 400,
    "TEXT_EMPTY": 400,
    "AUDIO_UNREADABLE": 400,
    "AUDIO_NO_VOICE": 400,
    "MODEL_NOT_READY": 503,
}


def error_response(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"detail": {"code": code, "message": message}})


def coded_error(e) -> JSONResponse:
    return error_response(ERROR_STATUS[e.code], e.code, e.message)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Model dimuat di thread latar: server langsung menerima request (503 sampai siap).
    threading.Thread(target=asr.engine.load, name="load-whisper", daemon=True).start()
    yield


app = FastAPI(title="KAWANTUMBUH - Dyslexia Audio Screener", lifespan=lifespan)


@app.exception_handler(RequestValidationError)
def on_validation_error(request: Request, exc: RequestValidationError):
    # Hanya lokasi field yang dilaporkan, nilai input tidak diulang.
    lokasi = ", ".join(
        ".".join(str(p) for p in e.get("loc", ()) if p != "body") or "body"
        for e in exc.errors()[:5]
    )
    return error_response(400, "VALIDATION_ERROR", f"Input tidak valid: {lokasi}")


@app.exception_handler(StarletteHTTPException)
def on_http_error(request: Request, exc: StarletteHTTPException):
    if isinstance(exc.detail, dict) and "code" in exc.detail:
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
    code = {404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED"}.get(exc.status_code, "HTTP_ERROR")
    return error_response(exc.status_code, code, str(exc.detail))


@app.exception_handler(Exception)
def on_unhandled(request: Request, exc: Exception):
    log.error("error tak terduga: %s", type(exc).__name__)
    return error_response(500, "INTERNAL_ERROR", "Terjadi kesalahan internal")


@app.get("/health")
def health():
    if not asr.engine.ready:
        return error_response(503, "MODEL_NOT_READY", "model belum siap")
    return {"status": "ok", "service": config.SERVICE_NAME, "engineVersion": config.ENGINE_VERSION}


def _save_upload(upload: UploadFile, path_fd: int) -> None:
    """Tulis upload ke file sementara dengan batas ukuran."""
    size = 0
    with os.fdopen(path_fd, "wb") as f:
        while True:
            chunk = upload.file.read(1024 * 1024)
            if not chunk:
                break
            size += len(chunk)
            if size > config.MAX_UPLOAD_BYTES:
                raise asr.AsrError("AUDIO_UNREADABLE", "file audio terlalu besar")
            f.write(chunk)


@app.post("/analyze/audio")
def analyze_audio(audio: UploadFile = File(...), teks_target: str = Form(...)):
    start = time.perf_counter()
    fd, path = tempfile.mkstemp(suffix=".wav")
    try:
        _save_upload(audio, fd)
        hasil = asr.analyze_file(path, teks_target)
    except (asr.AsrError, scoring.ScoringError) as e:
        return coded_error(e)
    finally:
        try:
            os.remove(path)  # wajib dihapus, juga saat error
        except FileNotFoundError:
            pass
    return {
        "service": config.SERVICE_NAME,
        "engineVersion": config.ENGINE_VERSION,
        "latencyMs": int((time.perf_counter() - start) * 1000),
        **hasil,
    }


class RekamanIn(BaseModel):
    kataTarget: int
    kataBenar: int
    kesalahanKata: int
    hurufTarget: int
    kesalahanHuruf: int
    sisipanKata: int
    durasiBacaDetik: float
    diamDetik: float
    hesitationCount: int


class ScoreRequest(BaseModel):
    level: int
    rekaman: List[RekamanIn]


@app.post("/score/dyslexia")
def score_dyslexia(req: ScoreRequest):
    start = time.perf_counter()
    try:
        hasil = scoring.score(req.level, [r.model_dump() for r in req.rekaman])
    except scoring.ScoringError as e:
        return coded_error(e)
    return {
        "service": config.SERVICE_NAME,
        "engineVersion": config.ENGINE_VERSION,
        "latencyMs": int((time.perf_counter() - start) * 1000),
        **hasil,
    }
