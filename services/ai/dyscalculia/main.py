import time
from typing import List, Literal, Optional

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as StarletteHTTPException

import config
import scoring

app = FastAPI(title="KAWANTUMBUH - Dyscalculia RT Screener")

ERROR_STATUS = {
    "TRIALS_EMPTY": 400,
    "LEVEL_INVALID": 400,
    "TRIAL_INVALID": 400,
    "TRIALS_INSUFFICIENT": 422,
}


def error_response(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status, content={"detail": {"code": code, "message": message}}
    )


class TrialIn(BaseModel):
    tipe: Literal["hitung", "operasi"]
    jumlah_titik: Optional[int] = None
    rt_ms: int
    benar: bool
    habis_waktu: bool


class DyscalculiaRequest(BaseModel):
    level: int
    sesi_tes: List[TrialIn]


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
    return error_response(500, "INTERNAL_ERROR", "Terjadi kesalahan internal")


@app.get("/health")
def health():
    return {"status": "ok", "service": config.SERVICE_NAME}


@app.post("/analyze/dyscalculia")
def analyze_dyscalculia(req: DyscalculiaRequest):
    start = time.perf_counter()
    trials = [
        scoring.Trial(t.tipe, t.jumlah_titik, t.rt_ms, t.benar, t.habis_waktu)
        for t in req.sesi_tes
    ]
    try:
        hasil = scoring.analyze(req.level, trials)
    except scoring.ScoringError as e:
        return error_response(ERROR_STATUS[e.code], e.code, e.message)
    return {
        "service": config.SERVICE_NAME,
        "engineVersion": config.ENGINE_VERSION,
        "latencyMs": int((time.perf_counter() - start) * 1000),
        **hasil,
    }
