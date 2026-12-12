from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
CSV = "Artikellijst - test\n\nARTNR;OMSCHR1;EAN\n000001;Buis;4048188857531\n000002;Bocht;4048188857548\nAantal records: 2;;\n"


def _upload(data: bytes = CSV.encode("cp1252")):
    return client.post("/api/upload?side=old", files={"file": ("a.csv", data)})


def test_upload_returns_columns_and_report():
    body = _upload().json()
    assert body["rows"] == 2 and body["delimiter"] == ";"
    assert [c["suggested_field"] for c in body["columns"]] == ["number", "description", "ean"]
    assert body["report"]["title_rows"] == 1 and body["report"]["total_rows"] == 1


def test_preview_and_reparse():
    body = _upload().json()
    uid = body["upload_id"]
    assert client.get(f"/api/uploads/{uid}/preview?limit=1").json()["rows"] == [["000001", "Buis", "4048188857531"]]
    again = client.post(f"/api/uploads/{uid}/reparse", json={"encoding": "latin-1", "delimiter": ";"}).json()
    assert again["encoding"] == "latin-1" and again["rows"] == 2


def test_bad_inputs():
    assert client.post("/api/upload?side=x", files={"file": ("a.csv", b"a")}).status_code == 400
    assert _upload(b"").status_code == 422
    assert client.get("/api/uploads/nope/preview").status_code == 404
    uid = _upload().json()["upload_id"]
    assert client.post(f"/api/uploads/{uid}/reparse", json={"encoding": "bestaat-niet"}).status_code == 422


def _run():
    a, b = _upload().json()["upload_id"], _upload().json()["upload_id"]
    return client.post("/api/runs", json={"old_upload_id": a, "bc_upload_id": b}).json()["run_id"]


def test_run_results_decide_bulk_export():
    run = _run()
    assert client.get(f"/api/runs/{run}").json()["counts"] == {"exists": 24, "doubt": 24, "new": 12}
    doubt = client.get(f"/api/runs/{run}/results?bucket=doubt").json()
    assert doubt["total"] == 24 and len(doubt["items"][0]["candidates"]) == 2
    key = doubt["items"][0]["old_key"]
    assert client.post(f"/api/runs/{run}/decide", json={"old_key": key, "decision": "confirm"}).json() == {"ok": True}
    first = client.get(f"/api/runs/{run}/results?bucket=doubt").json()["items"][0]
    assert first["decision"] == "confirm"
    client.post(f"/api/runs/{run}/decide", json={"old_key": key, "decision": "undo"})
    assert client.get(f"/api/runs/{run}/results?bucket=doubt").json()["items"][0]["decision"] is None
    affected = client.post(f"/api/runs/{run}/bulk", json={"bucket": "exists", "min_score": 0.95}).json()["affected"]
    assert affected == 12
    crosswalk = client.get(f"/api/runs/{run}/export?kind=crosswalk").text.strip().splitlines()
    assert len(crosswalk) == 13 and crosswalk[0] == "oud_nummer;bc_nummer;score"
    new_items = client.get(f"/api/runs/{run}/export?kind=new_items").text.strip().splitlines()
    assert len(new_items) == 13


def test_run_errors():
    assert client.get("/api/runs/nope").status_code == 404
    run = _run()
    assert client.post(f"/api/runs/{run}/decide", json={"old_key": "P0001", "decision": "kapot"}).status_code == 422
    assert client.post(f"/api/runs/{run}/decide", json={"old_key": "XX", "decision": "confirm"}).status_code == 404
    assert client.post("/api/runs", json={"old_upload_id": "x", "bc_upload_id": "y"}).status_code == 404
