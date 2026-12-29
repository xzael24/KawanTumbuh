import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from main import app

CONTRACTS = Path(__file__).resolve().parent.parent / "contracts"
client = TestClient(app, raise_server_exceptions=False)


def load(name):
    return json.loads((CONTRACTS / name).read_text(encoding="utf-8"))


def trial(n=1, rt=1000, benar=True, habis=False):
    return {"jumlah_titik": n, "rt_ms": rt, "benar": benar, "habis_waktu": habis}


def body(level=1, n=5, **kw):
    return {"level": level, "sesi_tes": [trial(**kw) for _ in range(n)]}


def assert_error(r, status, code):
    assert r.status_code == status
    d = r.json()
    assert set(d) == {"detail"}
    assert set(d["detail"]) == {"code", "message"}
    assert d["detail"]["code"] == code


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "service": "dyscalculia"}


def test_respons_sama_dengan_contract():
    r = client.post("/analyze/dyscalculia", json=load("request.json"))
    assert r.status_code == 200
    got, want = r.json(), load("response.json")
    assert isinstance(got.pop("latencyMs"), int)
    want.pop("latencyMs")
    assert got == want


def test_contract_error():
    r = client.post("/analyze/dyscalculia", json=body(n=4))
    want = load("error.json")
    assert_error(r, 422, "TRIALS_INSUFFICIENT")
    assert r.json() == want


def test_tidak_ada_field_terlarang():
    r = client.post("/analyze/dyscalculia", json=load("request.json")).json()
    for f in ("status", "kelas_sd", "teks_asr"):
        assert f not in r


def test_habis_waktu_wajib_dikirim():
    req = {"level": 1, "sesi_tes": [{"jumlah_titik": 1, "rt_ms": 500, "benar": True}] * 5}
    assert_error(client.post("/analyze/dyscalculia", json=req), 400, "VALIDATION_ERROR")


@pytest.mark.parametrize(
    "req,status,code",
    [
        ({"level": 1, "sesi_tes": []}, 400, "TRIALS_EMPTY"),
        (body(level=0), 400, "LEVEL_INVALID"),
        (body(level=4), 400, "LEVEL_INVALID"),
        (body(n=4), 422, "TRIALS_INSUFFICIENT"),
        (body(n=5, rt=10001), 400, "TRIAL_INVALID"),
        (body(n=5, rt=-1), 400, "TRIAL_INVALID"),
    ],
)
def test_tabel_error(req, status, code):
    r = client.post("/analyze/dyscalculia", json=req)
    if code is None:
        assert r.status_code == status
    else:
        assert_error(r, status, code)


@pytest.mark.parametrize("titik", [0, 10])
def test_titik_di_luar_rentang(titik):
    req = body()
    req["sesi_tes"][2]["jumlah_titik"] = titik
    assert_error(client.post("/analyze/dyscalculia", json=req), 400, "TRIAL_INVALID")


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
    assert_error(client.post("/analyze/dyscalculia", json=req), 400, "VALIDATION_ERROR")


def test_json_rusak():
    r = client.post("/analyze/dyscalculia", content="{bukan json", headers={"content-type": "application/json"})
    assert_error(r, 400, "VALIDATION_ERROR")


def test_validation_error_tidak_mengulang_input():
    r = client.post("/analyze/dyscalculia", json={"level": "RAHASIA-ANAK", "sesi_tes": []})
    assert "RAHASIA-ANAK" not in r.text


def test_404_dan_405_berbentuk_detail():
    assert_error(client.get("/tidak-ada"), 404, "NOT_FOUND")
    assert_error(client.get("/analyze/dyscalculia"), 405, "METHOD_NOT_ALLOWED")


def test_error_tak_terduga_jadi_500(monkeypatch):
    import scoring

    def boom(*a, **k):
        raise RuntimeError("x")

    monkeypatch.setattr(scoring, "analyze", boom)
    r = client.post("/analyze/dyscalculia", json=body())
    assert_error(r, 500, "INTERNAL_ERROR")
