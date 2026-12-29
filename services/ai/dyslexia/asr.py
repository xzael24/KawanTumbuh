"""Speech-to-text (faster-whisper, CPU) dan pemrosesan satu rekaman. Berisi I/O."""
import logging
import threading
from typing import List, Optional, Tuple

import numpy as np

import config
import scoring

log = logging.getLogger("dyslexia.asr")


class AsrError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


class Engine:
    """Model dimuat sekali. Hanya 1 pemrosesan pada satu waktu."""

    def __init__(self):
        self._model = None
        self._lock = threading.Lock()
        self.load_error: Optional[str] = None

    @property
    def ready(self) -> bool:
        return self._model is not None

    def load(self) -> None:
        try:
            from faster_whisper import WhisperModel

            self._model = WhisperModel(
                config.WHISPER_MODEL,
                device="cpu",
                compute_type=config.WHISPER_COMPUTE,
                cpu_threads=config.WHISPER_THREADS,
                download_root=config.WHISPER_MODEL_DIR,
            )
            self.load_error = None
            log.info("model whisper siap: %s", config.ENGINE_VERSION)
        except Exception as e:  # tetap 503 MODEL_NOT_READY; hanya tipe error yang dicatat
            self.load_error = type(e).__name__
            log.error("gagal memuat model whisper: %s", self.load_error)

    def _speech_segments(self, y: np.ndarray) -> List[Tuple[float, float]]:
        from faster_whisper.vad import VadOptions, get_speech_timestamps

        opts = VadOptions(
            min_silence_duration_ms=config.VAD_MIN_SILENCE_MS,
            speech_pad_ms=config.VAD_SPEECH_PAD_MS,
            min_speech_duration_ms=config.VAD_MIN_SPEECH_MS,
        )
        ts = get_speech_timestamps(y, opts, sampling_rate=config.SAMPLE_RATE)
        return [(t["start"] / config.SAMPLE_RATE, t["end"] / config.SAMPLE_RATE) for t in ts]

    def _transcribe(self, y: np.ndarray) -> str:
        segs, _ = self._model.transcribe(y, **config.WHISPER_PARAMS)
        return " ".join(s.text.strip() for s in segs).strip()

    def process(self, y: np.ndarray) -> Tuple[List[Tuple[float, float]], str]:
        """VAD lalu transkripsi, di bawah lock. Mengembalikan (bagian bersuara, teks Whisper)."""
        if not self.ready:
            raise AsrError("MODEL_NOT_READY", "model belum siap")
        with self._lock:
            segments = self._speech_segments(y)
            if sum(e - s for s, e in segments) < config.SPEECH_TOTAL_MIN_SEC:
                raise AsrError("AUDIO_NO_VOICE", "tidak ada suara")
            text = self._transcribe(y)
        if not scoring.normalize(text):
            raise AsrError("AUDIO_NO_VOICE", "tidak ada suara")
        return segments, text


engine = Engine()


def load_audio(path: str) -> np.ndarray:
    import librosa

    try:
        y, _ = librosa.load(path, sr=config.SAMPLE_RATE, mono=True)
    except Exception:
        raise AsrError("AUDIO_UNREADABLE", "audio tidak bisa dibaca") from None
    if y.size == 0:
        raise AsrError("AUDIO_UNREADABLE", "audio kosong")
    return y


def analyze_file(path: str, teks_target: str) -> dict:
    """Seluruh langkah /analyze/audio untuk satu file WAV. Tidak menyimpan apa pun."""
    if not engine.ready:
        raise AsrError("MODEL_NOT_READY", "model belum siap")
    if not scoring.normalize(teks_target):
        raise AsrError("TEXT_EMPTY", "teks_target kosong")
    y = load_audio(path)
    if float(np.max(np.abs(y))) < config.PEAK_MIN:
        raise AsrError("AUDIO_NO_VOICE", "tidak ada suara")
    segments, text = engine.process(y)
    return scoring.analyze_recording(teks_target, text, len(y) / config.SAMPLE_RATE, segments)
