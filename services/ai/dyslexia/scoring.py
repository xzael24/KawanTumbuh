"""Fungsi murni disleksia (tanpa I/O).

Layanan tidak menghitung nilai tes, nilai akhir, atau label risiko.
"""
import math
import re
from decimal import ROUND_HALF_UP, Decimal
from typing import List, Optional, Sequence, Tuple

import jiwer

import config


class ScoringError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


def round1(x: float) -> float:
    """Bulatkan 1 desimal, half-up."""
    return float(Decimal(repr(float(x))).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def round2(x: float) -> float:
    return float(Decimal(repr(float(x))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


# ---------------------------------------------------------------- teks

_HYPHENS = re.compile(r"[-‐‑‒–—]")
_NON_WORD = re.compile(r"[^\w\s]|_")
_SPACES = re.compile(r"\s+")


def normalize(text: str) -> str:
    """Huruf kecil, tanda hubung jadi spasi, tanda baca lain dihapus, spasi dirapikan."""
    t = text.lower()
    t = _HYPHENS.sub(" ", t)
    t = _NON_WORD.sub("", t)
    return _SPACES.sub(" ", t).strip()


# ----------------------------------------------------------- penjajaran


def _chunks(target: str, hyp: str):
    out = jiwer.process_words(target, hyp)
    return out, out.alignments[0]


def truncate_target(target: str, hyp: str) -> str:
    """Potong target sampai kata terakhir yang berpasangan (benar atau substitusi)."""
    words = target.split()
    _, chunks = _chunks(target, hyp)
    last = 0
    for c in chunks:
        if c.type in ("equal", "substitute"):
            last = max(last, c.ref_end_idx)
    if last == 0:  # tidak ada pasangan sama sekali: biarkan utuh
        return target
    return " ".join(words[:last])


def align(target: str, hyp: str) -> dict:
    """Jajarkan target dengan teks Whisper (keduanya sudah dinormalisasi)."""
    t_words = target.split()
    h_words = hyp.split()
    out, chunks = _chunks(target, hyp)

    huruf_salah = 0
    for c in chunks:
        if c.type == "delete":
            huruf_salah += sum(len(w) for w in t_words[c.ref_start_idx : c.ref_end_idx])
        elif c.type == "substitute":
            n_ref = c.ref_end_idx - c.ref_start_idx
            n_hyp = c.hyp_end_idx - c.hyp_start_idx
            for k in range(n_ref):
                rw = t_words[c.ref_start_idx + k]
                if k >= n_hyp:  # tidak ada pasangan: dilewati
                    huruf_salah += len(rw)
                    continue
                cw = h_words[c.hyp_start_idx + k]
                co = jiwer.process_characters(rw, cw)
                huruf_salah += min(co.substitutions + co.deletions + co.insertions, len(rw))

    return {
        "kataTarget": len(t_words),
        "kataBenar": out.hits,
        "kesalahanKata": out.substitutions + out.deletions,
        "sisipanKata": out.insertions,
        "hurufTarget": sum(len(w) for w in t_words),
        "kesalahanHuruf": huruf_salah,
    }


# ----------------------------------------------------------------- jeda


def pause_stats(segments: Sequence[Tuple[float, float]]) -> dict:
    """segments: (awal, akhir) detik bagian bersuara. Diam di awal/akhir tidak dihitung."""
    segs = sorted(segments)
    durasi = segs[-1][1] - segs[0][0]
    gaps = [segs[i + 1][0] - segs[i][1] for i in range(len(segs) - 1)]
    gaps = [max(0.0, g) for g in gaps]
    return {
        "durasiBacaDetik": durasi,
        "diamDetik": sum(gaps),
        "hesitationCount": sum(1 for g in gaps if g > config.HESITATION_GAP_SEC),
    }


# ------------------------------------------------------------ 1 rekaman


def analyze_recording(
    teks_target: str,
    teks_asr: str,
    durasi_detik: float,
    segments: Sequence[Tuple[float, float]],
) -> dict:
    """Hasil mentah satu rekaman. Dilempar TEXT_EMPTY bila target kosong setelah normalisasi."""
    target = normalize(teks_target)
    if not target:
        raise ScoringError("TEXT_EMPTY", "teks_target kosong")
    hyp = normalize(teks_asr)

    terpotong = durasi_detik >= config.TRUNCATED_AT_SEC
    if terpotong and hyp:
        target = truncate_target(target, hyp)

    if hyp:
        a = align(target, hyp)
    else:
        a = {"kataTarget": len(target.split()), "kataBenar": 0,
             "kesalahanKata": len(target.split()), "sisipanKata": 0,
             "hurufTarget": sum(len(w) for w in target.split()),
             "kesalahanHuruf": sum(len(w) for w in target.split())}

    p = pause_stats(segments)
    perlu_ulang = (not terpotong) and len(hyp.split()) < config.REPEAT_WORD_RATIO * a["kataTarget"]

    return {
        "teksAsr": teks_asr.strip(),
        "durasiDetik": round2(durasi_detik),
        **a,
        "durasiBacaDetik": round2(p["durasiBacaDetik"]),
        "diamDetik": round2(p["diamDetik"]),
        "hesitationCount": p["hesitationCount"],
        "rekamanTerpotong": terpotong,
        "perluDiulang": perlu_ulang,
    }


# ------------------------------------------------------------- penilaian

_INT_FIELDS = ("kataTarget", "kataBenar", "kesalahanKata", "hurufTarget",
               "kesalahanHuruf", "sisipanKata", "hesitationCount")
_FLOAT_FIELDS = ("durasiBacaDetik", "diamDetik")


def validate_recordings(level: int, rekaman: Sequence[dict]) -> None:
    if level not in config.LEVELS:
        raise ScoringError("LEVEL_INVALID", "level harus 1, 2, atau 3")
    if len(rekaman) != config.N_RECORDINGS:
        raise ScoringError("RECORDINGS_INVALID", f"rekaman harus tepat {config.N_RECORDINGS} objek")
    for i, r in enumerate(rekaman, start=1):
        for f in _INT_FIELDS + _FLOAT_FIELDS:
            v = r[f]
            if not math.isfinite(v) or v < 0:
                raise ScoringError("RECORDINGS_INVALID", f"rekaman {i}: {f} tidak masuk akal")
        if r["kataTarget"] <= 0 or r["hurufTarget"] <= 0 or r["durasiBacaDetik"] <= 0:
            raise ScoringError(
                "RECORDINGS_INVALID",
                f"rekaman {i}: kataTarget, hurufTarget, dan durasiBacaDetik harus lebih dari 0",
            )
        if r["kataBenar"] + r["kesalahanKata"] > r["kataTarget"]:
            raise ScoringError("RECORDINGS_INVALID", f"rekaman {i}: kataBenar + kesalahanKata melebihi kataTarget")
        if r["kesalahanHuruf"] > r["hurufTarget"]:
            raise ScoringError("RECORDINGS_INVALID", f"rekaman {i}: kesalahanHuruf melebihi hurufTarget")
        if r["diamDetik"] > r["durasiBacaDetik"]:
            raise ScoringError("RECORDINGS_INVALID", f"rekaman {i}: diamDetik melebihi durasiBacaDetik")


def score(level: int, rekaman: Sequence[dict]) -> dict:
    validate_recordings(level, rekaman)

    tot = {f: sum(r[f] for r in rekaman) for f in _INT_FIELDS + _FLOAT_FIELDS}
    wer = tot["kesalahanKata"] / tot["kataTarget"] * 100
    cer = tot["kesalahanHuruf"] / tot["hurufTarget"] * 100
    cwpm = tot["kataBenar"] / tot["durasiBacaDetik"] * 60
    pause = tot["diamDetik"] / tot["durasiBacaDetik"] * 100
    hes = int(tot["hesitationCount"])
    dieja = tot["sisipanKata"] >= config.BACA_DIEJA_RATIO * tot["kataTarget"]

    detail: List[str] = []
    if cwpm < config.CWPM_LT[level]:
        detail.append(f"Kecepatan baca benar rendah (CWPM {round1(cwpm)} < {config.CWPM_LT[level]})")
    if wer > config.WER_GT[level]:
        detail.append(f"Kesalahan kata tinggi (WER {round1(wer)}% > {config.WER_GT[level]}%)")
    if cer > config.CER_GT[level]:
        detail.append(f"Kesalahan huruf tinggi (CER {round1(cer)}% > {config.CER_GT[level]}%)")
    pause_dihitung = not (dieja and level in config.PAUSE_IGNORED_WHEN_SPELLING_LEVELS)
    if pause_dihitung and pause > config.PAUSE_GT[level]:
        detail.append(f"Terlalu banyak diam (pause ratio {round1(pause)}% > {config.PAUSE_GT[level]}%)")
    if hes >= config.HESITATION_GTE[level]:
        detail.append(f"Terlalu sering berhenti lama (jeda ragu {hes} kali >= {config.HESITATION_GTE[level]})")

    return {
        "level": level,
        "wer": round1(wer),
        "cer": round1(cer),
        "cwpm": round1(cwpm),
        "pauseRatio": round1(pause),
        "hesitationCount": hes,
        "durasiBacaDetik": round1(tot["durasiBacaDetik"]),
        "bacaDieja": dieja,
        "jumlahIndikator": len(detail),
        "detail": detail,
    }
