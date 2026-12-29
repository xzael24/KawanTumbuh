"""Semua ambang dan konstanta layanan disleksia."""
import os

SERVICE_NAME = "dyslexia"
ENGINE_BASE = "dyslexia-2026-12-25"

LEVELS = (1, 2, 3)


def _int_env(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


# --- Whisper (faster-whisper, CPU) ---
WHISPER_MODEL = os.environ.get("WHISPER_MODEL") or "small"
WHISPER_COMPUTE = os.environ.get("WHISPER_COMPUTE") or "int8"
WHISPER_THREADS = _int_env("WHISPER_THREADS", 0)  # 0 = bawaan faster-whisper
WHISPER_MODEL_DIR = os.environ.get("WHISPER_MODEL_DIR") or None  # None = cache bawaan

ENGINE_VERSION = f"{ENGINE_BASE}+whisper-{WHISPER_MODEL}-{WHISPER_COMPUTE}"

# Parameter transcribe. Teks target TIDAK boleh dipakai sebagai initial_prompt/hotwords.
WHISPER_PARAMS = dict(
    language="id",
    temperature=0,
    beam_size=5,
    condition_on_previous_text=False,
    vad_filter=True,
)

# --- Audio ---
SAMPLE_RATE = 16000
PEAK_MIN = 0.01  # puncak amplitudo di bawah ini = tidak ada suara
SPEECH_TOTAL_MIN_SEC = 0.5  # total suara di bawah ini = tidak ada suara
MAX_UPLOAD_BYTES = 25 * 1024 * 1024

# Silero VAD (faster_whisper.vad.VadOptions)
VAD_MIN_SILENCE_MS = 300
VAD_SPEECH_PAD_MS = 30
VAD_MIN_SPEECH_MS = 100

HESITATION_GAP_SEC = 1.5  # jarak antar bagian bersuara yang dihitung ragu (lebih dari)
TRUNCATED_AT_SEC = 59.5  # rekaman >= ini dianggap terpotong
REPEAT_WORD_RATIO = 0.5  # kata Whisper < 50% kataTarget = perluDiulang

# --- Penilaian ---
BACA_DIEJA_RATIO = 0.5  # total sisipan >= 0,5 x total kataTarget
N_RECORDINGS = 2

# Ambang per level.
CWPM_LT = {1: 25, 2: 50, 3: 80}  # terpicu bila kurang dari
WER_GT = {1: 20, 2: 15, 3: 15}  # terpicu bila lebih dari (%)
CER_GT = {1: 12, 2: 10, 3: 8}  # terpicu bila lebih dari (%)
PAUSE_GT = {1: 45, 2: 40, 3: 35}  # terpicu bila lebih dari (%)
HESITATION_GTE = {1: 4, 2: 10, 3: 8}  # terpicu bila sama dengan atau lebih dari
PAUSE_IGNORED_WHEN_SPELLING_LEVELS = (1,)  # level yang mengabaikan pause ratio bila bacaDieja
