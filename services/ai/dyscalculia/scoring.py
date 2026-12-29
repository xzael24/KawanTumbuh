"""Fungsi murni diskalkulia (tanpa I/O).

Layanan ini tidak menghitung nilai tes, nilai akhir, atau label risiko.
"""
import math
from dataclasses import dataclass
from typing import Optional, Sequence

import numpy as np

import config


class ScoringError(Exception):
    """Kesalahan input yang dipetakan ke kode error oleh main.py."""

    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class Trial:
    jumlah_titik: int
    rt_ms: int
    benar: bool
    habis_waktu: bool


def round_half_up(x: float) -> int:
    return int(math.floor(x + 0.5))


def batas_ms(level: int, jumlah_titik: int) -> int:
    extra = max(0, jumlah_titik - config.TITIK_TANPA_TAMBAHAN)
    return config.BATAS_DASAR_MS[level] + extra * config.BATAS_TAMBAHAN_MS[level]


def alasan_bermasalah(level: int, t: Trial) -> Optional[str]:
    """Satu alasan saja, urut prioritas. Perbandingan memakai angka mentah."""
    if t.habis_waktu:
        return "habis_waktu"
    if not t.benar:
        return "salah"
    if t.rt_ms > batas_ms(level, t.jumlah_titik):
        return "lambat"
    return None


def validate(level: int, trials: Sequence[Trial]) -> None:
    if level not in config.LEVELS:
        raise ScoringError("LEVEL_INVALID", "level harus 1, 2, atau 3")
    if len(trials) == 0:
        raise ScoringError("TRIALS_EMPTY", "sesi_tes kosong")
    for i, t in enumerate(trials, start=1):
        if not config.TITIK_MIN <= t.jumlah_titik <= config.TITIK_MAX:
            raise ScoringError(
                "TRIAL_INVALID",
                f"soal {i}: jumlah_titik harus {config.TITIK_MIN} sampai {config.TITIK_MAX}",
            )
        if not config.RT_MIN_MS <= t.rt_ms <= config.RT_MAX_MS:
            raise ScoringError(
                "TRIAL_INVALID",
                f"soal {i}: rt_ms harus {config.RT_MIN_MS} sampai {config.RT_MAX_MS}",
            )
    if len(trials) < config.MIN_TRIAL:
        raise ScoringError(
            "TRIALS_INSUFFICIENT",
            f"minimal {config.MIN_TRIAL} trial, diterima {len(trials)}",
        )


def slope(points: Sequence[int], rts: Sequence[int]) -> Optional[int]:
    """Kemiringan polyfit derajat 1; None bila kurang dari 2 jumlah titik berbeda."""
    if len(set(points)) < 2:
        return None
    m, _ = np.polyfit(np.asarray(points, dtype=float), np.asarray(rts, dtype=float), 1)
    return round_half_up(float(m))


def analyze(level: int, trials: Sequence[Trial]) -> dict:
    validate(level, trials)
    n = len(trials)

    hasil = []
    for i, t in enumerate(trials, start=1):
        alasan = alasan_bermasalah(level, t)
        hasil.append(
            {
                "nomor": i,
                "batasMs": batas_ms(level, t.jumlah_titik),
                "bermasalah": alasan is not None,
                "alasan": alasan,
            }
        )

    # trial habis waktu selalu dihitung tidak benar
    jumlah_benar = sum(1 for t in trials if t.benar and not t.habis_waktu)
    trial_sah = sum(1 for t in trials if not t.habis_waktu)

    # Metrik waktu: hanya trial yang tidak habis waktu dan benar
    waktu = [t for t in trials if not t.habis_waktu and t.benar]
    pts = [t.jumlah_titik for t in waktu]
    rts = [t.rt_ms for t in waktu]
    rata = round_half_up(sum(rts) / len(rts)) if rts else None

    sub = [(p, r) for p, r in zip(pts, rts) if p <= config.SUBITIZING_TITIK_MAX]
    cnt = [(p, r) for p, r in zip(pts, rts) if p >= config.COUNTING_TITIK_MIN]

    # detail: hanya hal yang terjadi
    detail = []
    habis = sum(1 for h, t in zip(hasil, trials) if h["alasan"] == "habis_waktu")
    salah = sum(1 for h in hasil if h["alasan"] == "salah")
    lambat_sub = sum(
        1
        for h, t in zip(hasil, trials)
        if h["alasan"] == "lambat" and t.jumlah_titik <= config.SUBITIZING_TITIK_MAX
    )
    lambat_cnt = sum(
        1
        for h, t in zip(hasil, trials)
        if h["alasan"] == "lambat" and t.jumlah_titik >= config.COUNTING_TITIK_MIN
    )
    if habis:
        detail.append(f"Waktu habis di {habis} dari {n} soal")
    if salah:
        detail.append(f"Salah menjawab {salah} dari {n} soal")
    if lambat_sub:
        detail.append(f"Lambat mengenali 1 sampai 3 titik ({lambat_sub} soal)")
    if lambat_cnt:
        detail.append(f"Lambat menghitung 4 sampai 9 titik ({lambat_cnt} soal)")

    return {
        "level": level,
        "jumlahTrial": n,
        "jumlahBermasalah": sum(1 for h in hasil if h["bermasalah"]),
        "trial": hasil,
        "jumlahBenar": jumlah_benar,
        "trialSah": trial_sah,
        "akurasiPersen": round_half_up(jumlah_benar / n * 100),
        "rataRataRtMs": rata,
        "slopeMs": slope(pts, rts),
        "subitizingSlopeMs": slope([p for p, _ in sub], [r for _, r in sub]),
        "countingSlopeMs": slope([p for p, _ in cnt], [r for _, r in cnt]),
        "detail": detail,
    }
