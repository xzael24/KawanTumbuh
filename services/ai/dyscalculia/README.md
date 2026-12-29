# Layanan AI Diskalkulia (port 8004)

FastAPI, stateless. Layanan ini hanya menandai soal bermasalah dan menghitung metrik waktu.
Nilai tes, nilai akhir, dan label risiko dihitung oleh NestJS.

- `GET /health`
- `POST /analyze/dyscalculia` (contoh di `contracts/`)

`engineVersion`: `dyscalculia-2026-12-25`

## Instal dan jalankan (tanpa Docker, Python 3.12)

Windows (PowerShell):

```powershell
cd services/ai/dyscalculia
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirement-dev.txt
.venv\Scripts\python -m uvicorn main:app --port 8004
```

Linux / macOS:

```bash
cd services/ai/dyscalculia
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirement-dev.txt
.venv/bin/python -m uvicorn main:app --port 8004
```

`requirement.txt` berisi dependensi runtime (dipakai Dockerfile); `requirement-dev.txt` menambah pytest dan httpx.

## Uji

```
python -m pytest
```

Struktur: `main.py` (endpoint, error), `scoring.py` (fungsi murni), `config.py` (ambang, ENGINE_VERSION), `tests/`, `contracts/`.
