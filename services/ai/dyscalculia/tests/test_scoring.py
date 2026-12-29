import pytest

import config
from scoring import ScoringError, Trial, alasan_bermasalah, analyze, batas_ms, slope


def H(n, rt, benar=True, habis=False):
    return Trial("hitung", n, rt, benar, habis)


def O(rt, benar=True, habis=False):
    return Trial("operasi", None, rt, benar, habis)


CONTOH = [
    H(1, 1200), H(2, 2300), H(3, 1500, False), H(4, 2600), H(5, 10000, False, True), H(6, 4400),
    O(3000), O(9900), O(4000, False), O(10000, False, True),
]


def dasar(n_hitung=6, n_operasi=4):
    """Sesi sehat: semua benar dan cepat."""
    return [H(1 + i % 9, 500) for i in range(n_hitung)] + [O(500) for _ in range(n_operasi)]


def bermasalah(level, trials=CONTOH):
    r = analyze(level, trials)
    return [t["nomor"] for t in r["trial"] if t["bermasalah"]], r


@pytest.mark.parametrize(
    "level,nomor,jumlah,hitung,operasi",
    [(1, [2, 3, 5, 9, 10], 5, 3, 2),
     (2, [2, 3, 4, 5, 6, 9, 10], 7, 5, 2),
     (3, [2, 3, 4, 5, 6, 9, 10], 7, 5, 2)],
)
def test_contoh_wajib(level, nomor, jumlah, hitung, operasi):
    got, r = bermasalah(level)
    assert got == nomor
    assert (r["jumlahBermasalah"], r["bermasalahHitung"], r["bermasalahOperasi"]) == (jumlah, hitung, operasi)


def test_contoh_wajib_metrik_level1():
    _, r = bermasalah(1)
    assert r["jumlahBenar"] == 6
    assert r["trialSah"] == 8
    assert r["akurasiPersen"] == 60
    assert r["rataRataRtMs"] == 2625
    assert r["slopeMs"] == 575
    assert r["subitizingSlopeMs"] == 1100
    assert r["countingSlopeMs"] == 900
    assert r["jumlahTrial"] == 10
    # soal 6 tepat di batas 4400 ms: tidak bermasalah
    assert r["trial"][5] == {"nomor": 6, "tipe": "hitung", "batasMs": 4400, "bermasalah": False, "alasan": None}


def test_trial_operasi_tanpa_batas():
    _, r = bermasalah(1)
    assert r["trial"][6] == {"nomor": 7, "tipe": "operasi", "batasMs": None, "bermasalah": False, "alasan": None}
    assert r["trial"][8]["alasan"] == "salah"
    assert r["trial"][9]["alasan"] == "habis_waktu"


def test_detail_contoh_wajib_urutan_dan_kalimat():
    _, r = bermasalah(1)
    assert r["detail"] == [
        "Waktu habis di 1 dari 6 soal menghitung benda",
        "Salah menghitung benda di 1 dari 6 soal",
        "Lambat mengenali 1 sampai 3 titik (1 soal)",
        "Waktu habis di 1 dari 4 soal matematika",
        "Salah menjawab 1 dari 4 soal matematika",
    ]


def test_detail_lambat_menghitung_dan_urutan_penuh():
    trials = [H(1, 100, False), H(2, 100, False, True), H(1, 2001), H(4, 2801), H(5, 3601), H(9, 100)]
    trials += [O(100, False), O(100, False), O(100, False, True), O(100)]
    r = analyze(1, trials)
    assert r["detail"] == [
        "Waktu habis di 1 dari 6 soal menghitung benda",
        "Salah menghitung benda di 1 dari 6 soal",
        "Lambat mengenali 1 sampai 3 titik (1 soal)",
        "Lambat menghitung 4 sampai 9 titik (2 soal)",
        "Waktu habis di 1 dari 4 soal matematika",
        "Salah menjawab 2 dari 4 soal matematika",
    ]


def test_detail_kosong_bila_sehat():
    r = analyze(1, dasar())
    assert r["detail"] == []
    assert r["jumlahBermasalah"] == 0
    assert r["akurasiPersen"] == 100


def test_operasi_9999_benar_tidak_bermasalah():
    trials = dasar()[:6] + [O(9999), O(9999), O(9999), O(9999)]
    for level in (1, 2, 3):
        r = analyze(level, trials)
        assert r["bermasalahOperasi"] == 0
        assert all(t["alasan"] is None for t in r["trial"][6:])


def test_operasi_prioritas_alasan():
    assert alasan_bermasalah(1, O(10000, True, True)) == "habis_waktu"
    assert alasan_bermasalah(1, O(10000, False, True)) == "habis_waktu"
    assert alasan_bermasalah(1, O(10000, False)) == "salah"
    assert alasan_bermasalah(1, O(10000, True)) is None


@pytest.mark.parametrize(
    "level,n,expected",
    [(1, 5, 3600), (2, 5, 2950), (3, 5, 2300), (1, 9, 6800), (2, 9, 5550), (3, 9, 4100),
     (1, 1, 2000), (2, 3, 1650), (3, 3, 1400), (1, 4, 2800), (2, 4, 2300), (3, 4, 1850)],
)
def test_batas_waktu_hitung_tidak_berubah(level, n, expected):
    assert batas_ms(level, n) == expected


@pytest.mark.parametrize("level", [1, 2, 3])
@pytest.mark.parametrize("n", [1, 3, 4, 5, 9])
def test_ambang_hitung_tepat_di_batas(level, n):
    b = batas_ms(level, n)
    assert alasan_bermasalah(level, H(n, b)) is None
    assert alasan_bermasalah(level, H(n, b + 1)) == "lambat"


def test_prioritas_alasan_hitung():
    assert alasan_bermasalah(1, H(1, 10000, False, True)) == "habis_waktu"
    assert alasan_bermasalah(1, H(1, 10000, True, True)) == "habis_waktu"
    assert alasan_bermasalah(1, H(1, 9000, False)) == "salah"
    assert alasan_bermasalah(1, H(1, 100, False)) == "salah"
    assert alasan_bermasalah(1, H(1, 9000)) == "lambat"
    assert alasan_bermasalah(1, H(1, 100)) is None


def test_slope_null_bila_satu_jumlah_titik():
    assert slope([3, 3, 3], [1000, 1100, 1200]) is None
    assert slope([], []) is None
    assert slope([2], [1000]) is None


def test_metrik_waktu_hanya_hitung_benar_dan_sah():
    # soal operasi (rt besar, benar) dan hitung salah/habis waktu tidak ikut metrik waktu
    trials = [H(1, 1000), H(2, 1500), H(3, 9999, False), H(4, 10000, True, True), H(5, 9000, False), H(1, 1000)]
    trials += [O(9000), O(9000), O(9000), O(9000)]
    r = analyze(1, trials)
    assert r["rataRataRtMs"] == 1167  # (1000+1500+1000)/3
    assert r["countingSlopeMs"] is None
    assert r["subitizingSlopeMs"] == 500


def test_akurasi_dan_trial_sah_memakai_semua_10_soal():
    trials = [H(1, 500, False)] * 6 + [O(500)] * 4
    r = analyze(1, trials)
    assert r["jumlahBenar"] == 4
    assert r["akurasiPersen"] == 40
    assert r["trialSah"] == 10
    assert r["rataRataRtMs"] is None
    assert r["slopeMs"] is None


def test_habis_waktu_benar_true_dihitung_tidak_benar():
    trials = dasar()
    trials[0] = H(1, 10000, True, True)
    trials[6] = O(10000, True, True)
    r = analyze(1, trials)
    assert r["jumlahBenar"] == 8
    assert r["akurasiPersen"] == 80
    assert r["trialSah"] == 8


def test_akurasi_dibulatkan_half_up():
    trials = [H(1, 500)] * 6 + [O(500, False)] * 4
    assert analyze(1, trials)["akurasiPersen"] == 60


@pytest.mark.parametrize(
    "level,trials,code",
    [
        (4, CONTOH, "LEVEL_INVALID"),
        (0, CONTOH, "LEVEL_INVALID"),
        (1, [], "TRIALS_EMPTY"),
        (1, CONTOH[:9], "TRIALS_INSUFFICIENT"),
        (1, CONTOH[:4], "TRIALS_INSUFFICIENT"),
        # isi soal
        (1, CONTOH[:9] + [H(10, 100)], "TRIAL_INVALID"),
        (1, CONTOH[:9] + [H(0, 100)], "TRIAL_INVALID"),
        (1, CONTOH[:9] + [H(None, 100)], "TRIAL_INVALID"),
        (1, CONTOH[:9] + [H(5, 10001)], "TRIAL_INVALID"),
        (1, CONTOH[:9] + [H(5, -1)], "TRIAL_INVALID"),
        (1, CONTOH[:9] + [Trial("operasi", 3, 100, True, False)], "TRIAL_INVALID"),
        (1, CONTOH[:9] + [O(10001)], "TRIAL_INVALID"),
        # susunan 6 dan 4
        (1, dasar(7, 3), "TRIAL_INVALID"),
        (1, dasar(5, 5), "TRIAL_INVALID"),
        (1, dasar(10, 0), "TRIAL_INVALID"),
        (1, dasar(0, 10), "TRIAL_INVALID"),
        (1, dasar(6, 5), "TRIAL_INVALID"),  # 11 soal
    ],
)
def test_error(level, trials, code):
    with pytest.raises(ScoringError) as e:
        analyze(level, trials)
    assert e.value.code == code


def test_urutan_pemeriksaan():
    # level lebih dulu daripada sesi kosong
    with pytest.raises(ScoringError) as e:
        analyze(9, [])
    assert e.value.code == "LEVEL_INVALID"
    # isi soal tidak valid lebih dulu daripada kurang dari 10
    with pytest.raises(ScoringError) as e:
        analyze(1, [H(1, 100), H(10, 100)])
    assert e.value.code == "TRIAL_INVALID"
    # kurang dari 10 lebih dulu daripada susunan salah
    with pytest.raises(ScoringError) as e:
        analyze(1, dasar(8, 0))
    assert e.value.code == "TRIALS_INSUFFICIENT"
    # 10 soal sah isinya tetapi susunan salah
    with pytest.raises(ScoringError) as e:
        analyze(1, dasar(7, 3))
    assert e.value.code == "TRIAL_INVALID"


def test_batas_nilai_valid_diterima():
    trials = [H(1, 0), H(9, 10000)] + dasar()[2:6] + [O(0), O(10000), O(500), O(500)]
    assert analyze(1, trials)["jumlahTrial"] == 10


def test_konstanta():
    assert (config.N_HITUNG, config.N_OPERASI, config.MIN_TRIAL) == (6, 4, 10)
    assert config.ENGINE_VERSION == "dyscalculia-2026-12-29"
