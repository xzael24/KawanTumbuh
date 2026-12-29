import pytest

import config
from scoring import ScoringError, Trial, alasan_bermasalah, analyze, batas_ms, slope

CONTOH = [
    Trial(1, 1200, True, False),
    Trial(2, 2300, True, False),
    Trial(3, 1500, False, False),
    Trial(4, 2600, True, False),
    Trial(5, 10000, False, True),
]


def bermasalah(level, trials=CONTOH):
    r = analyze(level, trials)
    return [t["nomor"] for t in r["trial"] if t["bermasalah"]], r["jumlahBermasalah"]


@pytest.mark.parametrize(
    "level,nomor,jumlah",
    [(1, [2, 3, 5], 3), (2, [2, 3, 4, 5], 4), (3, [2, 3, 4, 5], 4)],
)
def test_contoh_wajib(level, nomor, jumlah):
    assert bermasalah(level) == (nomor, jumlah)


def test_respons_level1_lengkap():
    r = analyze(1, CONTOH)
    assert r == {
        "level": 1,
        "jumlahTrial": 5,
        "jumlahBermasalah": 3,
        "trial": [
            {"nomor": 1, "batasMs": 2000, "bermasalah": False, "alasan": None},
            {"nomor": 2, "batasMs": 2000, "bermasalah": True, "alasan": "lambat"},
            {"nomor": 3, "batasMs": 2000, "bermasalah": True, "alasan": "salah"},
            {"nomor": 4, "batasMs": 2800, "bermasalah": False, "alasan": None},
            {"nomor": 5, "batasMs": 3600, "bermasalah": True, "alasan": "habis_waktu"},
        ],
        "jumlahBenar": 3,
        "trialSah": 4,
        "akurasiPersen": 60,
        "rataRataRtMs": 2033,
        "slopeMs": 421,
        "subitizingSlopeMs": 1100,
        "countingSlopeMs": None,
        "detail": [
            "Waktu habis di 1 dari 5 soal",
            "Salah menjawab 1 dari 5 soal",
            "Lambat mengenali 1 sampai 3 titik (1 soal)",
        ],
    }


@pytest.mark.parametrize(
    "level,n,expected",
    [(1, 5, 3600), (2, 5, 2950), (3, 5, 2300), (1, 9, 6800), (2, 9, 5550), (3, 9, 4100),
     (1, 1, 2000), (2, 3, 1650), (3, 3, 1400), (1, 4, 2800), (2, 4, 2300), (3, 4, 1850)],
)
def test_batas_waktu(level, n, expected):
    assert batas_ms(level, n) == expected


@pytest.mark.parametrize("level", [1, 2, 3])
@pytest.mark.parametrize("n", [1, 3, 4, 5, 9])
def test_ambang_tepat_di_batas(level, n):
    b = batas_ms(level, n)
    assert alasan_bermasalah(level, Trial(n, b, True, False)) is None
    assert alasan_bermasalah(level, Trial(n, b + 1, True, False)) == "lambat"


def test_prioritas_alasan():
    # habis_waktu mengalahkan salah dan lambat
    assert alasan_bermasalah(1, Trial(1, 10000, False, True)) == "habis_waktu"
    assert alasan_bermasalah(1, Trial(1, 10000, True, True)) == "habis_waktu"
    # salah mengalahkan lambat
    assert alasan_bermasalah(1, Trial(1, 9000, False, False)) == "salah"
    assert alasan_bermasalah(1, Trial(1, 100, False, False)) == "salah"
    assert alasan_bermasalah(1, Trial(1, 9000, True, False)) == "lambat"
    assert alasan_bermasalah(1, Trial(1, 100, True, False)) is None


def test_slope_null_bila_satu_jumlah_titik():
    assert slope([3, 3, 3], [1000, 1100, 1200]) is None
    assert slope([], []) is None
    assert slope([2], [1000]) is None


def test_slope_dan_rata_rata_hanya_trial_benar_dan_sah():
    # salah dan habis waktu tidak ikut metrik waktu
    trials = [Trial(1, 1000, True, False), Trial(2, 1500, True, False),
              Trial(3, 9999, False, False), Trial(4, 10000, True, True),
              Trial(5, 9000, False, False)]
    r = analyze(1, trials)
    assert r["rataRataRtMs"] == 1250
    assert r["slopeMs"] == 500
    assert r["countingSlopeMs"] is None


def test_counting_dan_subitizing_slope():
    trials = [Trial(1, 1000, True, False), Trial(2, 1200, True, False),
              Trial(4, 2000, True, False), Trial(6, 3000, True, False),
              Trial(9, 4500, True, False)]
    r = analyze(1, trials)
    assert r["subitizingSlopeMs"] == 200
    assert r["countingSlopeMs"] == 500


def test_tanpa_trial_benar():
    trials = [Trial(i, 500, False, False) for i in range(1, 6)]
    r = analyze(1, trials)
    assert r["rataRataRtMs"] is None
    assert r["slopeMs"] is None
    assert r["akurasiPersen"] == 0
    assert r["jumlahBenar"] == 0
    assert r["jumlahBermasalah"] == 5
    assert r["detail"] == ["Salah menjawab 5 dari 5 soal"]


def test_detail_kosong_bila_tidak_ada_masalah():
    trials = [Trial(i, 500, True, False) for i in range(1, 6)]
    r = analyze(1, trials)
    assert r["detail"] == []
    assert r["jumlahBermasalah"] == 0
    assert r["akurasiPersen"] == 100


def test_detail_lambat_menghitung():
    trials = [Trial(1, 500, True, False)] * 3 + [Trial(4, 2801, True, False), Trial(5, 3601, True, False)]
    r = analyze(1, trials)
    assert r["detail"] == ["Lambat menghitung 4 sampai 9 titik (2 soal)"]


def test_urutan_detail():
    trials = [Trial(1, 2500, True, False), Trial(5, 9000, True, False),
              Trial(2, 100, False, False), Trial(3, 10000, False, True), Trial(1, 100, True, False)]
    r = analyze(1, trials)
    assert r["detail"] == [
        "Waktu habis di 1 dari 5 soal",
        "Salah menjawab 1 dari 5 soal",
        "Lambat mengenali 1 sampai 3 titik (1 soal)",
        "Lambat menghitung 4 sampai 9 titik (1 soal)",
    ]


def test_akurasi_dibulatkan():
    trials = [Trial(1, 100, True, False)] * 2 + [Trial(1, 100, False, False)] * 3
    assert analyze(1, trials)["akurasiPersen"] == 40
    trials = [Trial(1, 100, True, False)] * 4 + [Trial(1, 100, False, False)] * 3
    assert analyze(1, trials)["akurasiPersen"] == 57  # 57,14


@pytest.mark.parametrize(
    "level,trials,code",
    [
        (4, CONTOH, "LEVEL_INVALID"),
        (0, CONTOH, "LEVEL_INVALID"),
        (1, [], "TRIALS_EMPTY"),
        (1, CONTOH[:4], "TRIALS_INSUFFICIENT"),
        (1, CONTOH[:3] + [Trial(5, 10000, False, True)], "TRIALS_INSUFFICIENT"),
        (1, CONTOH[:4] + [Trial(10, 100, True, False)], "TRIAL_INVALID"),
        (1, CONTOH[:4] + [Trial(0, 100, True, False)], "TRIAL_INVALID"),
        (1, CONTOH[:4] + [Trial(5, 10001, True, False)], "TRIAL_INVALID"),
        (1, CONTOH[:4] + [Trial(5, -1, True, False)], "TRIAL_INVALID"),
    ],
)
def test_error(level, trials, code):
    with pytest.raises(ScoringError) as e:
        analyze(level, trials)
    assert e.value.code == code


def test_batas_nilai_valid_diterima():
    trials = [Trial(1, 0, True, False), Trial(9, 10000, True, False)] + CONTOH[:3]
    assert analyze(1, trials)["jumlahTrial"] == 5


def test_trial_habis_waktu_dihitung_untuk_minimum():
    trials = [Trial(5, 10000, False, True)] * 5
    assert analyze(1, trials)["jumlahTrial"] == 5
    assert config.MIN_TRIAL == 5


def test_habis_waktu_benar_true_dihitung_tidak_benar():
    trials = [Trial(1, 500, True, False)] * 3 + [Trial(2, 10000, True, True)] * 2
    r = analyze(1, trials)
    assert r["jumlahBenar"] == 3
    assert r["akurasiPersen"] == 60
    assert r["trialSah"] == 3
    assert r["jumlahBermasalah"] == 2
