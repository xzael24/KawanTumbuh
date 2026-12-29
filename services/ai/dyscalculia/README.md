# Layanan AI Diskalkulia (port 8004)

FastAPI, stateless. Layanan ini hanya menandai soal bermasalah dan menghitung metrik waktu.
Nilai tes, nilai akhir, dan label risiko dihitung oleh NestJS.

- `GET /health`
- `POST /analyze/dyscalculia` (contoh di `contracts/`)

`engineVersion`: `dyscalculia-2026-12-29`

## Format sesi: 10 soal

Setiap skrining berisi tepat **6 soal `hitung`** (menghitung benda) dan **4 soal `operasi`** (soal matematika).
Layanan tidak menyimpan bank soal dan tidak menerima teks soal matematika.

Tiap trial wajib punya `tipe` (`"hitung"` atau `"operasi"`), `rt_ms`, `benar`, dan `habis_waktu`.
`jumlah_titik` wajib 1 sampai 9 untuk `hitung`, dan harus kosong atau null untuk `operasi`.

- `hitung`: bermasalah bila `habis_waktu`, salah, atau lambat (RT lebih dari batas per level). `batasMs` berisi batas waktu.
- `operasi`: bermasalah hanya bila `habis_waktu` atau salah. Tidak pernah `lambat`, `batasMs` bernilai null.
- `rataRataRtMs` dan semua slope hanya memakai soal `hitung` yang benar dan tidak habis waktu.
- `jumlahBenar`, `trialSah`, dan `akurasiPersen` memakai semua 10 soal.

Urutan pemeriksaan error: `LEVEL_INVALID`, `TRIALS_EMPTY`, `TRIAL_INVALID` (isi tiap soal), `TRIALS_INSUFFICIENT` (kurang dari 10), lalu `TRIAL_INVALID` (susunan bukan 6 dan 4).
`tipe` yang hilang atau bukan salah satu dari dua nilai di atas, dan `habis_waktu` yang hilang, dibalas 400 `VALIDATION_ERROR`.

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
