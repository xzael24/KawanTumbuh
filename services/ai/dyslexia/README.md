# Layanan AI Disleksia (port 8003)

FastAPI, stateless. Layanan ini hanya menghasilkan angka mentah dari rekaman dan menandai indikator.
Nilai tes, nilai akhir, dan label risiko dihitung oleh NestJS.

Setiap skrining punya 2 teks yang direkam terpisah:
1. Tiap rekaman dikirim ke `POST /analyze/audio` (multipart: `audio` WAV mono 16 kHz, `teks_target`).
2. Hasil mentah kedua rekaman dikirim sekali ke `POST /score/dyslexia` (JSON: `level` dan `rekaman` berisi tepat 2 objek).

Endpoint lain: `GET /health` (503 `MODEL_NOT_READY` sampai model Whisper selesai dimuat).
Contoh request dan respons ada di `contracts/`.

`engineVersion`: `dyslexia-2026-12-25+whisper-<model>-<compute>`, misalnya `dyslexia-2026-12-25+whisper-small-int8`.

## Instal dan jalankan (tanpa Docker, Python 3.12)

Windows (PowerShell):

```powershell
cd services/ai/dyslexia
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirement-dev.txt
.venv\Scripts\python -m uvicorn main:app --port 8003
```

Linux / macOS:

```bash
cd services/ai/dyslexia
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirement-dev.txt
.venv/bin/python -m uvicorn main:app --port 8003
```

Saat pertama jalan, model Whisper diunduh sekali (sekitar 500 MB untuk `small`) ke cache bawaan faster-whisper,
jadi `/health` membalas 503 sampai unduhan dan pemuatan selesai. Pantau dengan `curl http://127.0.0.1:8003/health`.
Port 8003 harus bebas (`run_all.bat` menjalankan chatbot di port yang sama).

`requirement.txt` berisi dependensi runtime (dipakai Dockerfile); `requirement-dev.txt` menambah pytest dan httpx.

## Variabel lingkungan

| Env | Default | Arti |
| --- | --- | --- |
| `WHISPER_MODEL` | `small` | ukuran/nama model faster-whisper |
| `WHISPER_COMPUTE` | `int8` | compute type (CPU) |
| `WHISPER_THREADS` | `0` | jumlah thread CPU (0 = bawaan) |
| `WHISPER_MODEL_DIR` | kosong | folder model; kosong = cache bawaan (`/models` di Docker nanti) |

## Uji manual satu rekaman

```
python coba_rekaman.py rekaman.wav "ibu beli buku baru adik suka buku itu"
```

Mencetak teks Whisper, semua angka, dan lama prosesnya. Berguna untuk rekaman orang yang mengeja.

## Struktur

`main.py` (endpoint, error), `scoring.py` (fungsi murni), `asr.py` (Whisper, VAD, baca audio), `config.py` (ambang, env, ENGINE_VERSION), `contracts/`, `coba_rekaman.py`.
