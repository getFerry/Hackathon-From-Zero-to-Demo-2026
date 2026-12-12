"""API-skelet. Upload werkt echt; de rest antwoordt uit mock.json tot de matching klaar is."""

import json
import os
import uuid
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.ingest import read_table, suggest_field

MOCK = os.getenv("MOCK", "1") == "1"
MOCK_DATA = json.loads((Path(__file__).parent / "mock.json").read_text(encoding="utf-8"))

app = FastAPI(title="zero-to-demo")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

UPLOADS: dict[str, dict] = {}  # upload_id -> {side, filename, table}


@app.post("/api/upload")
async def upload(side: str, file: UploadFile = File(...)):
    if side not in ("old", "bc"):
        raise HTTPException(400, "side moet 'old' of 'bc' zijn")
    try:
        table = read_table(await file.read(), file.filename or "")
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    upload_id = uuid.uuid4().hex[:12]
    UPLOADS[upload_id] = {"side": side, "filename": file.filename, "table": table}
    columns = [
        {"name": n, "samples": [r[i] for r in table.rows[:3]], "suggested_field": suggest_field(n)}
        for i, n in enumerate(table.names)
    ]
    return {"upload_id": upload_id, "filename": file.filename, "encoding": table.encoding,
            "delimiter": table.delimiter, "rows": len(table.rows), "columns": columns}


@app.post("/api/runs")
def start_run(body: dict):
    if not MOCK:
        raise HTTPException(501, "matching nog niet gebouwd")
    return {"run_id": "mock-run"}


@app.get("/api/runs/{run_id}")
def run_status(run_id: str):
    return MOCK_DATA["run"]


@app.get("/api/runs/{run_id}/results")
def results(run_id: str, bucket: str | None = None, offset: int = 0, limit: int = 50):
    items = [i for i in MOCK_DATA["items"] if bucket in (None, i["bucket"])]
    return {"total": len(items), "items": items[offset : offset + limit]}


@app.post("/api/runs/{run_id}/decide")
def decide(run_id: str, body: dict):
    return {"ok": True}


@app.post("/api/runs/{run_id}/bulk")
def bulk(run_id: str, body: dict):
    return {"affected": 0}


@app.get("/api/runs/{run_id}/metrics")
def metrics(run_id: str):
    return MOCK_DATA["metrics"]
