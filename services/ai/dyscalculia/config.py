"""Semua ambang dan konstanta layanan diskalkulia."""

SERVICE_NAME = "dyscalculia"
ENGINE_VERSION = "dyscalculia-2026-12-29"

LEVELS = (1, 2, 3)

# Batas waktu per soal: batas = dasar + max(0, n - 3) * tambahan
BATAS_DASAR_MS = {1: 2000, 2: 1650, 3: 1400}  # untuk 1 sampai 3 titik
BATAS_TAMBAHAN_MS = {1: 800, 2: 650, 3: 450}  # per titik mulai titik ke-4
TITIK_TANPA_TAMBAHAN = 3

# Rentang input yang sah
TITIK_MIN, TITIK_MAX = 1, 9
RT_MIN_MS, RT_MAX_MS = 0, 10000

# Pembagian metrik slope
SUBITIZING_TITIK_MAX = 3
COUNTING_TITIK_MIN = 4

# Susunan sesi: tepat 6 soal menghitung benda dan 4 soal matematika
TIPE_HITUNG = "hitung"
TIPE_OPERASI = "operasi"
N_HITUNG = 6
N_OPERASI = 4
MIN_TRIAL = N_HITUNG + N_OPERASI
