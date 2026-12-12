# zero-to-demo

Artikelmatching tussen een oud ERP en Business Central, gebouwd tijdens een AI-hackathon.

- Plan: [docs/PLAN.md](docs/PLAN.md)
- Werkafspraken en skills: [CLAUDE.md](CLAUDE.md)



## Starten (lokaal, zonder infra)

```
cd api && python -m venv .venv && .venv/Scripts/activate && pip install -r requirements.txt
MOCK=1 uvicorn app.main:app --reload --port 8000
pytest

cd web && npm install && npm run dev   # http://localhost:5173
```

Het formaat tussen frontend en API staat in [docs/CONTRACT.md](docs/CONTRACT.md).
