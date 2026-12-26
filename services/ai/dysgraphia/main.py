"""
FastAPI wrapper untuk layanan disgrafia.

Service ini membungkus pipeline yang sudah ada di app.py
(preprocess_image -> extract_features -> DysgraphiaClassifier)
agar bisa dipanggil oleh backend NestJS lewat HTTP.

Jalankan lokal:
    uvicorn main:app --host 0.0.0.0 --port 8002 --reload

Catatan: app.py tetap dipertahankan sebagai CLI/GUI untuk demo.
"""

import os
import base64
import tempfile
import time
from contextlib import asynccontextmanager
from pathlib import Path

import cv2
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse

from app import DysgraphiaClassifier, preprocess_image

MAX_UPLOAD_BYTES = 12 * 1024 * 1024  # 12 MB
ALLOWED_CONTENT_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/bmp": ".bmp",
}

classifier: DysgraphiaClassifier | None = None


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Muat model sekali saat startup, bukan per request."""
    global classifier
    classifier = DysgraphiaClassifier()
    yield
    classifier = None


app = FastAPI(
    title="KAWANTUMBUH - Dysgraphia Service",
    version="1.0.0",
    lifespan=lifespan,
)


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "service": "dysgraphia",
        "modelLoaded": classifier is not None,
    }


@app.get("/version")
def version() -> dict:
    if classifier is None:
        raise HTTPException(status_code=503, detail="Model belum siap")
    return {
        "service": "dysgraphia",
        "modelVersion": classifier.model_name,
        "featureCount": len(classifier.feature_names),
        "decisionThreshold": classifier.threshold,
    }


@app.post("/analyze/dysgraphia")
async def analyze_dysgraphia(
    image: UploadFile = File(...),
    mode: str = Form("auto"),
) -> JSONResponse:
    if classifier is None:
        raise HTTPException(status_code=503, detail="Model belum siap")

    if mode not in {"auto", "strip", "page"}:
        raise HTTPException(
            status_code=400,
            detail="Mode harus 'auto', 'strip', atau 'page'.",
        )

    suffix = ALLOWED_CONTENT_TYPES.get(image.content_type or "")
    if suffix is None:
        raise HTTPException(
            status_code=415,
            detail="Format gambar tidak didukung. Gunakan JPEG, PNG, WEBP, atau BMP.",
        )

    content = await image.read()
    if not content:
        raise HTTPException(status_code=400, detail="File gambar kosong")
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Ukuran gambar melebihi 12 MB")

    tmp_path: str | None = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(content)
            tmp_path = tmp.name

        started = time.perf_counter()
        result = classifier.predict(tmp_path, mode)
        latency_ms = round((time.perf_counter() - started) * 1000, 1)

        # Buat gambar hasil olahan (binary + grayscale side by side) sebagai base64
        processed_image_b64 = None
        try:
            _, cropped_gray, cropped_binary, _, _ = preprocess_image(tmp_path)
            # Konversi binary ke BGR agar bisa digabung
            binary_bgr = cv2.cvtColor(
                (cropped_binary * 255).astype(np.uint8)
                if cropped_binary.max() <= 1
                else cropped_binary,
                cv2.COLOR_GRAY2BGR
            )
            gray_bgr = cv2.cvtColor(
                (cropped_gray * 255).astype(np.uint8)
                if cropped_gray.max() <= 1.01
                else cropped_gray.astype(np.uint8),
                cv2.COLOR_GRAY2BGR
            )
            # Resize ke tinggi yang sama
            h = max(binary_bgr.shape[0], gray_bgr.shape[0])
            binary_bgr = cv2.resize(binary_bgr, (int(binary_bgr.shape[1] * h / binary_bgr.shape[0]), h))
            gray_bgr   = cv2.resize(gray_bgr,   (int(gray_bgr.shape[1]   * h / gray_bgr.shape[0]),   h))
            combined = np.hstack([gray_bgr, binary_bgr])
            _, buf = cv2.imencode('.jpg', combined, [cv2.IMWRITE_JPEG_QUALITY, 80])
            processed_image_b64 = base64.b64encode(buf.tobytes()).decode('utf-8')
        except Exception:
            pass  # gambar olahan opsional, jangan crash kalau gagal

        return JSONResponse(
            content={
                "service": "dysgraphia",
                "modelVersion": result["model_name"],
                "mode": mode,
                "label": result["predicted_label"],
                "predictedClass": result["predicted_class"],
                "confidence": result["confidence_score"],
                "decisionThreshold": result["decision_threshold"],
                "lineCount": result["line_count"],
                "skewDegrees": result["skew_degrees"],
                "probabilities": {
                    "low": result["prob_low_potential"],
                    "potential": result["prob_potential"],
                },
                "features": result["features"],
                "preprocessingMode": result["mode_desc"],
                "latencyMs": latency_ms,
                "processedImageBase64": processed_image_b64,
            }
        )
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001 - boundary service, kembalikan 422
        raise HTTPException(
            status_code=422,
            detail=f"Gagal menganalisis gambar: {exc}",
        ) from exc
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8002, reload=True)
