"""API: upload en matching zijn echt; met MOCK=1 antwoorden de run-endpoints uit mock.json."""

import json
import os
import uuid
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from app.ingest import read_table, suggest_field
from app.matching.run import MatchRun
from app.mock import MockRun
from app.run import DECISIONS, Run

MOCK = os.getenv("MOCK", "1") == "1"
MOCK_DATA = json.loads((Path(__file__).parent / "mock.json").read_text(encoding="utf-8"))

app = FastAPI(title="zero-to-demo")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

UPLOADS: dict[str, dict] = {}  # upload_id -> {side, filename, raw, table}


def _describe(upload_id: str) -> dict:
    up = UPLOADS[upload_id]
    table = up["table"]
    columns = [
        {"name": n, "samples": [r[i] for r in table.rows[:3]], "suggested_field": suggest_field(n)}
        for i, n in enumerate(table.names)
    ]
    return {"upload_id": upload_id, "filename": up["filename"], "encoding": table.encoding,
            "delimiter": table.delimiter, "rows": len(table.rows), "columns": columns,
            "report": table.report}


def _get(upload_id: str) -> dict:
    if upload_id not in UPLOADS:
        raise HTTPException(404, "upload niet gevonden")
    return UPLOADS[upload_id]


@app.post("/api/upload")
async def upload(side: str, file: UploadFile = File(...)):
    if side not in ("old", "bc"):
        raise HTTPException(400, "side moet 'old' of 'bc' zijn")
    raw = await file.read()
    try:
        table = read_table(raw, file.filename or "")
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    upload_id = uuid.uuid4().hex[:12]
    UPLOADS[upload_id] = {"side": side, "filename": file.filename, "raw": raw, "table": table}
    return _describe(upload_id)


@app.post("/api/uploads/{upload_id}/reparse")
def reparse(upload_id: str, body: dict):
    """Opnieuw inlezen met eigen keuzes als de detectie ernaast zit: encoding, delimiter, has_header."""
    up = _get(upload_id)
    try:
        up["table"] = read_table(up["raw"], up["filename"] or "", body.get("encoding") or None,
                                 body.get("delimiter") or None, body.get("has_header", True))
    except (ValueError, LookupError, UnicodeDecodeError) as exc:
        raise HTTPException(422, str(exc)) from exc
    return _describe(upload_id)


@app.get("/api/uploads/{upload_id}/preview")
def preview(upload_id: str, limit: int = 10):
    table = _get(upload_id)["table"]
    return {"names": table.names, "rows": table.rows[: max(1, min(limit, 100))]}


RUNS: dict[str, Run] = {}


def _run(run_id: str) -> Run:
    if run_id not in RUNS:
        raise HTTPException(404, "run niet gevonden")
    return RUNS[run_id]


@app.post("/api/runs")
def start_run(body: dict):
    uploads = [_get(body.get(key, "")) for key in ("old_upload_id", "bc_upload_id")]
    if MOCK:
        run: Run = MockRun()
    else:
        try:
            run = MatchRun(uploads[0]["table"], uploads[1]["table"], body.get("column_map") or {})
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
    run_id = uuid.uuid4().hex[:12]
    RUNS[run_id] = run
    return {"run_id": run_id}


@app.get("/api/runs/{run_id}")
def run_status(run_id: str):
    run = _run(run_id)
    body = {"status": run.status, "progress": round(run.progress, 3), "counts": run.counts()}
    return {**body, "error": run.error} if run.error else body


@app.get("/api/runs/{run_id}/results")
def results(run_id: str, bucket: str | None = None, offset: int = 0, limit: int = 50):
    items = _run(run_id).view(bucket)
    return {"total": len(items), "items": items[offset : offset + limit]}


@app.post("/api/runs/{run_id}/decide")
def decide(run_id: str, body: dict):
    if body.get("decision") not in DECISIONS:
        raise HTTPException(422, "decision moet confirm, reject, new of undo zijn")
    if not _run(run_id).decide(body.get("old_key", ""), body["decision"], body.get("bc_no")):
        raise HTTPException(404, "artikel niet gevonden")
    return {"ok": True}


@app.post("/api/runs/{run_id}/bulk")
def bulk(run_id: str, body: dict):
    return {"affected": _run(run_id).bulk_confirm(body.get("bucket", "exists"), float(body.get("min_score", 1)))}


@app.get("/api/runs/{run_id}/export")
def export(run_id: str, kind: str = "crosswalk"):
    if kind not in ("crosswalk", "new_items"):
        raise HTTPException(422, "kind moet crosswalk of new_items zijn")
    name = "koppeltabel.csv" if kind == "crosswalk" else "nieuwe_artikelen.csv"
    return Response(_run(run_id).export(kind), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="{name}"'})


@app.get("/api/runs/{run_id}/metrics")
def metrics(run_id: str):
    run = _run(run_id)
    return run.metrics() if isinstance(run, MatchRun) else MOCK_DATA["metrics"]
