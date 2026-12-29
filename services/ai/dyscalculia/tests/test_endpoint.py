import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from main import app

CONTRACTS = Path(__file__).resolve().parent.parent / "contracts"
URL = "/analyze/dyscalculia"
client = TestClient(app, raise_server_exceptions=False)


def load(name):
    return json.loads((CONTRACTS / name).read_text(encoding="utf-8"))


def hitung(n=1, rt=1000, benar=True, habis=False):
    return {"tipe": "hitung", "jumlah_titik": n, "rt_ms": rt, "benar": benar, "habis_waktu": habis}


def operasi(rt=1000, benar=True, habis=False):
    return {"tipe": "operasi", "rt_ms": rt, "benar": benar, "habis_waktu": habis}


def body(level=1, n_hitung=6, n_operasi=4):
    return {"level": level, "sesi_tes": [hitung() for _ in range(n_hitung)] + [operasi() for _ in range(n_operasi)]}


def assert_error(r, status, code):
    assert r.status_code == status
    d = r.json()
    assert set(d) == {"detail"}
    assert set(d["detail"]) == {"code", "message"}
    assert d["detail"]["code"] == code


def post(req):
    return client.post(URL, json=req)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "service": "dyscalculia"}


def test_respons_sama_dengan_contract():
    r = post(load("request.json"))
    assert r.status_code == 200
    got, want = r.json(), load("response.json")
    assert isinstance(got.pop("latencyMs"), int)
    want.pop("latencyMs")
    assert got == want
    assert got["engineVersion"] == "dyscalculia-2026-12-29"


def test_contract_error():
    req = load("request.json")
    req["sesi_tes"] = req["sesi_tes"][:9]
    r = post(req)
    assert_error(r, 422, "TRIALS_INSUFFICIENT")
    assert r.json() == load("error.json")


def test_contoh_wajib_semua_level():
    want = {1: [2, 3, 5, 9, 10], 2: [2, 3, 4, 5, 6, 9, 10], 3: [2, 3, 4, 5, 6, 9, 10]}
    for level, nomor in want.items():
        req = load("request.json")
        req["level"] = level
        r = post(req).json()
        assert [t["nomor"] for t in r["trial"] if t["bermasalah"]] == nomor
        assert r["jumlahBermasalah"] == len(nomor)
        assert r["bermasalahHitung"] + r["bermasalahOperasi"] == len(nomor)


def test_tidak_ada_field_terlarang():
    r = post(load("request.json")).json()
    for f in ("status", "kelas_sd", "teks_asr"):
        assert f not in r


def test_operasi_9999_benar_tidak_bermasalah():
    req = body()
    req["sesi_tes"][6:] = [operasi(rt=9999) for _ in range(4)]
    r = post(req).json()
    assert r["bermasalahOperasi"] == 0
    assert r["trial"][6]["batasMs"] is None


@pytest.mark.parametrize(
    "req,status,code",
    [
        ({"level": 1, "sesi_tes": []}, 400, "TRIALS_EMPTY"),
        (body(level=0), 400, "LEVEL_INVALID"),
        (body(level=4), 400, "LEVEL_INVALID"),
        (body(n_hitung=5, n_operasi=4), 422, "TRIALS_INSUFFICIENT"),
        (body(n_hitung=3, n_operasi=1), 422, "TRIALS_INSUFFICIENT"),
        (body(n_hitung=7, n_operasi=3), 400, "TRIAL_INVALID"),
        (body(n_hitung=5, n_operasi=5), 400, "TRIAL_INVALID"),
        (body(n_hitung=10, n_operasi=0), 400, "TRIAL_INVALID"),
        (body(n_hitung=6, n_operasi=5), 400, "TRIAL_INVALID"),
    ],
)
def test_tabel_error(req, status, code):
    assert_error(post(req), status, code)


def _ubah(idx, **kv):
    req = body()
    req["sesi_tes"][idx].update(kv)
    return req


@pytest.mark.parametrize(
    "req",
    [
        _ubah(2, jumlah_titik=0),
        _ubah(2, jumlah_titik=10),
        _ubah(2, jumlah_titik=None),  # hitung tanpa jumlah_titik
        _ubah(7, jumlah_titik=3),  # operasi dengan jumlah_titik
        _ubah(2, rt_ms=10001),
        _ubah(2, rt_ms=-1),
        _ubah(8, rt_ms=10001),
    ],
)
def test_trial_invalid(req):
    assert_error(post(req), 400, "TRIAL_INVALID")


def test_hitung_tanpa_field_jumlah_titik():
    req = body()
    del req["sesi_tes"][0]["jumlah_titik"]
    assert_error(post(req), 400, "TRIAL_INVALID")


def test_operasi_jumlah_titik_null_atau_tanpa_field_diterima():
    req = body()
    req["sesi_tes"][6]["jumlah_titik"] = None
    assert post(req).status_code == 200
    assert "jumlah_titik" not in req["sesi_tes"][7]
    assert post(req).status_code == 200


def test_urutan_pemeriksaan_endpoint():
    # isi soal tidak valid (rt) walau jumlah soal kurang dari 10
    req = {"level": 1, "sesi_tes": [hitung(rt=10001)]}
    assert_error(post(req), 400, "TRIAL_INVALID")
    # level lebih dulu
    assert_error(post({"level": 7, "sesi_tes": []}), 400, "LEVEL_INVALID")


@pytest.mark.parametrize("tipe", ["lain", "", "HITUNG", None, 1])
def test_tipe_tidak_valid(tipe):
    req = body()
    req["sesi_tes"][0]["tipe"] = tipe
    assert_error(post(req), 400, "VALIDATION_ERROR")


def test_tipe_hilang():
    req = body()
    del req["sesi_tes"][3]["tipe"]
    assert_error(post(req), 400, "VALIDATION_ERROR")


def test_habis_waktu_wajib_dikirim():
    req = body()
    del req["sesi_tes"][0]["habis_waktu"]
    assert_error(post(req), 400, "VALIDATION_ERROR")


@pytest.mark.parametrize(
    "req",
    [
        {},
        {"level": 1},
        {"sesi_tes": []},
        {"level": "abc", "sesi_tes": []},
        {"level": 1, "sesi_tes": [{"jumlah_titik": 1}]},
        {"level": 1, "sesi_tes": "x"},
    ],
)
def test_validasi_bawaan_jadi_validation_error(req):
    assert_error(post(req), 400, "VALIDATION_ERROR")


def test_json_rusak():
    r = client.post(URL, content="{bukan json", headers={"content-type": "application/json"})
    assert_error(r, 400, "VALIDATION_ERROR")


def test_validation_error_tidak_mengulang_input():
    r = post({"level": "RAHASIA-ANAK", "sesi_tes": []})
    assert "RAHASIA-ANAK" not in r.text


def test_404_dan_405_berbentuk_detail():
    assert_error(client.get("/tidak-ada"), 404, "NOT_FOUND")
    assert_error(client.get(URL), 405, "METHOD_NOT_ALLOWED")


def test_error_tak_terduga_jadi_500(monkeypatch):
    import scoring

    def boom(*a, **k):
        raise RuntimeError("x")

    monkeypatch.setattr(scoring, "analyze", boom)
    assert_error(post(body()), 500, "INTERNAL_ERROR")
