"""Fungsi murni diskalkulia (tanpa I/O).

Layanan tidak menyimpan bank soal, tidak menerima teks soal matematika, dan
tidak menghitung nilai tes, nilai akhir, atau label risiko.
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
    tipe: str  # "hitung" (menghitung benda) atau "operasi" (soal matematika)
    jumlah_titik: Optional[int]  # wajib untuk hitung, kosong untuk operasi
    rt_ms: int
    benar: bool
    habis_waktu: bool

    @property
    def hitung(self) -> bool:
        return self.tipe == config.TIPE_HITUNG


def round_half_up(x: float) -> int:
    return int(math.floor(x + 0.5))


def batas_ms(level: int, jumlah_titik: int) -> int:
    extra = max(0, jumlah_titik - config.TITIK_TANPA_TAMBAHAN)
    return config.BATAS_DASAR_MS[level] + extra * config.BATAS_TAMBAHAN_MS[level]


def batas_trial(level: int, t: Trial) -> Optional[int]:
    """Batas waktu soal; None untuk soal operasi (tidak ada batas lambat)."""
    return batas_ms(level, t.jumlah_titik) if t.hitung else None


def alasan_bermasalah(level: int, t: Trial) -> Optional[str]:
    """Satu alasan saja, urut prioritas. Perbandingan memakai angka mentah."""
    if t.habis_waktu:
        return "habis_waktu"
    if not t.benar:
        return "salah"
    if t.hitung and t.rt_ms > batas_ms(level, t.jumlah_titik):
        return "lambat"
    return None


def _invalid(i: int, msg: str) -> ScoringError:
    return ScoringError("TRIAL_INVALID", f"soal {i}: {msg}")


def validate(level: int, trials: Sequence[Trial]) -> None:
    # Urutan: LEVEL_INVALID, TRIALS_EMPTY, TRIAL_INVALID (isi soal),
    # TRIALS_INSUFFICIENT, lalu TRIAL_INVALID (susunan 6 dan 4).
    if level not in config.LEVELS:
        raise ScoringError("LEVEL_INVALID", "level harus 1, 2, atau 3")
    if len(trials) == 0:
        raise ScoringError("TRIALS_EMPTY", "sesi_tes kosong")
    for i, t in enumerate(trials, start=1):
        if t.hitung:
            if t.jumlah_titik is None or not config.TITIK_MIN <= t.jumlah_titik <= config.TITIK_MAX:
                raise _invalid(
                    i, f"jumlah_titik harus {config.TITIK_MIN} sampai {config.TITIK_MAX} untuk soal hitung"
                )
        elif t.jumlah_titik is not None:
            raise _invalid(i, "jumlah_titik harus kosong untuk soal operasi")
        if not config.RT_MIN_MS <= t.rt_ms <= config.RT_MAX_MS:
            raise _invalid(i, f"rt_ms harus {config.RT_MIN_MS} sampai {config.RT_MAX_MS}")
    if len(trials) < config.MIN_TRIAL:
        raise ScoringError(
            "TRIALS_INSUFFICIENT",
            f"minimal {config.MIN_TRIAL} trial, diterima {len(trials)}",
        )
    n_hitung = sum(1 for t in trials if t.hitung)
    n_operasi = len(trials) - n_hitung
    if n_hitung != config.N_HITUNG or n_operasi != config.N_OPERASI:
        raise ScoringError(
            "TRIAL_INVALID",
            f"susunan harus {config.N_HITUNG} hitung dan {config.N_OPERASI} operasi, "
            f"diterima {n_hitung} hitung dan {n_operasi} operasi",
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
                "tipe": t.tipe,
                "batasMs": batas_trial(level, t),
                "bermasalah": alasan is not None,
                "alasan": alasan,
            }
        )

    # jumlahBenar, trialSah, akurasiPersen: semua soal; habis waktu selalu tidak benar
    jumlah_benar = sum(1 for t in trials if t.benar and not t.habis_waktu)
    trial_sah = sum(1 for t in trials if not t.habis_waktu)

    # Metrik waktu: hanya soal hitung yang benar dan tidak habis waktu
    waktu = [t for t in trials if t.hitung and t.benar and not t.habis_waktu]
    pts = [t.jumlah_titik for t in waktu]
    rts = [t.rt_ms for t in waktu]
    rata = round_half_up(sum(rts) / len(rts)) if rts else None

    sub = [(p, r) for p, r in zip(pts, rts) if p <= config.SUBITIZING_TITIK_MAX]
    cnt = [(p, r) for p, r in zip(pts, rts) if p >= config.COUNTING_TITIK_MIN]

    def hitung_alasan(tipe_hitung: bool, alasan: str, titik=None) -> int:
        total = 0
        for h, t in zip(hasil, trials):
            if t.hitung != tipe_hitung or h["alasan"] != alasan:
                continue
            if titik == "sub" and t.jumlah_titik > config.SUBITIZING_TITIK_MAX:
                continue
            if titik == "cnt" and t.jumlah_titik < config.COUNTING_TITIK_MIN:
                continue
            total += 1
        return total

    habis_h = hitung_alasan(True, "habis_waktu")
    salah_h = hitung_alasan(True, "salah")
    lambat_sub = hitung_alasan(True, "lambat", "sub")
    lambat_cnt = hitung_alasan(True, "lambat", "cnt")
    habis_o = hitung_alasan(False, "habis_waktu")
    salah_o = hitung_alasan(False, "salah")

    # detail: hanya hal yang terjadi, urutan tetap
    detail = []
    if habis_h:
        detail.append(f"Waktu habis di {habis_h} dari {config.N_HITUNG} soal menghitung benda")
    if salah_h:
        detail.append(f"Salah menghitung benda di {salah_h} dari {config.N_HITUNG} soal")
    if lambat_sub:
        detail.append(f"Lambat mengenali 1 sampai 3 titik ({lambat_sub} soal)")
    if lambat_cnt:
        detail.append(f"Lambat menghitung 4 sampai 9 titik ({lambat_cnt} soal)")
    if habis_o:
        detail.append(f"Waktu habis di {habis_o} dari {config.N_OPERASI} soal matematika")
    if salah_o:
        detail.append(f"Salah menjawab {salah_o} dari {config.N_OPERASI} soal matematika")

    return {
        "level": level,
        "jumlahTrial": n,
        "jumlahBermasalah": sum(1 for h in hasil if h["bermasalah"]),
        "bermasalahHitung": sum(1 for h, t in zip(hasil, trials) if h["bermasalah"] and t.hitung),
        "bermasalahOperasi": sum(1 for h, t in zip(hasil, trials) if h["bermasalah"] and not t.hitung),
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
