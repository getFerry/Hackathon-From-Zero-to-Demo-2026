"""Draait de matching op de KTG-bestanden (ERP-NL tegen ERP-BE) zonder server en meet tegen de antwoordsleutel.

Gebruik, vanuit api/:  python scripts/measure.py
"""

import csv
import json
import re
import sys
import time
from collections import Counter
from pathlib import Path

API = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(API))

from app.ingest import read_table  # noqa: E402
from app.matching import build_articles, match_articles  # noqa: E402
from app.matching.metrics import compute_metrics  # noqa: E402
from app.matching.truth import build_truth  # noqa: E402
from app.normalize import normalize_ean  # noqa: E402

KTG = API.parent / "data" / "ktg"
OLD_FILE = KTG / "bronnen" / "erp_nl" / "artikelen.txt"
BC_FILE = KTG / "bronnen" / "erp_be" / "artikelen.csv"
OLD_MAP = {"number": "Artikelcode", "description": "Omschrijving", "ean": "Barcode", "unit": "Eenheid"}
BC_MAP = {"number": "ARTNR", "description": "OMSCHR1", "ean": "EAN", "unit": "EENHEID"}
OUT = Path(__file__).with_name("last_metrics.json")
ARTICLE_ID = re.compile(r"^I\d{6}$")  # golden_id van een artikel


def _read(path: Path, column_map: dict[str, str]):
    return build_articles(read_table(path.read_bytes(), path.name), column_map)


def _top(item: dict) -> str | None:
    return item["candidates"][0]["bc_no"] if item["candidates"] else None


def _ean_state(ean_raw: str) -> str:
    return normalize_ean(ean_raw)[1]


def trap_report(items: list[dict], truth: dict[str, set[str]], old, bc) -> dict:
    """Artikelvalstrikken uit de antwoordsleutel. valstrikken_dedup.csv bevat alleen klanten en leveranciers."""
    with (KTG / "antwoordsleutel" / "valstrikken_dedup.csv").open(encoding="utf-8", newline="") as f:
        article_rows = sum(bool(ARTICLE_ID.match(r["id1"]) or ARTICLE_ID.match(r["id2"])) for r in csv.DictReader(f))
    bc_by_ean: dict[str, set[str]] = {}
    for a in bc:
        if a.ean:
            bc_by_ean.setdefault(a.ean, set()).add(a.number)
    old_by_number = {a.number: a for a in old}
    ean_collision = {i["old_key"] for i in items
                     if (a := old_by_number.get(i["old"]["number"])) and a.ean in bc_by_ean
                     and not (bc_by_ean[a.ean] & truth[a.number])}
    unpaired = {i["old_key"] for i in items if not truth[i["old"]["number"]]}
    in_exists = lambda keys: sum(i["bucket"] == "exists" and i["old_key"] in keys for i in items)  # noqa: E731
    return {"valstrikken_dedup_article_rows": article_rows,
            "ean_collision_items": len(ean_collision), "ean_collision_in_exists": in_exists(ean_collision),
            "unpaired_items": len(unpaired), "unpaired_in_exists": in_exists(unpaired)}


def miss_report(items: list[dict], truth: dict[str, set[str]], old, bc) -> dict:
    """Waar zitten de gemiste paren? Gegroepeerd op de toestand van de EAN's aan beide kanten."""
    old_by_number = {a.number: a for a in old}
    bc_by_number = {a.number: a for a in bc}
    groups: Counter = Counter()
    examples: dict[str, list[dict]] = {}
    for item in items:
        correct = truth[item["old"]["number"]]
        if not correct or (item["bucket"] in ("exists", "doubt") and _top(item) in correct):
            continue
        a = old_by_number[item["old"]["number"]]
        b = bc_by_number[sorted(correct)[0]]
        group = f"oud EAN {_ean_state(a.ean_raw)}, BC EAN {_ean_state(b.ean_raw)}, bak {item['bucket']}"
        groups[group] += 1
        examples.setdefault(group, []).append({
            "oud": f"{a.number} {a.description}", "bc_juist": f"{b.number} {b.description}",
            "bc_top": (f"{_top(item)} {item['candidates'][0]['description']}" if item["candidates"] else None)})
    return {"groepen": dict(groups.most_common()),
            "voorbeelden": {g: examples[g][:10] for g, _ in groups.most_common(3)}}


def main() -> None:
    old, bc = _read(OLD_FILE, OLD_MAP), _read(BC_FILE, BC_MAP)
    start = time.perf_counter()
    items = match_articles(old, bc)
    seconds = time.perf_counter() - start
    truth = build_truth([a.number for a in old], [a.number for a in bc])
    if truth is None:
        sys.exit("De antwoordsleutel herkent deze bestanden niet.")
    metrics = compute_metrics(items, truth, seconds)
    counts = Counter(i["bucket"] for i in items)
    report = {**metrics, "old_articles": len(old), "bc_articles": len(bc), "counts": dict(counts),
              "traps": trap_report(items, truth, old, bc), "misses": miss_report(items, truth, old, bc),
              "wrong_auto_examples": [
                  {"oud": f"{i['old']['number']} {i['old']['description']}",
                   "bc": f"{_top(i)} {i['candidates'][0]['description']}", "score": i["score"]}
                  for i in items if i["bucket"] == "exists" and _top(i) not in truth[i["old"]["number"]]][:20]}
    OUT.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    print(f"{len(old)} oud tegen {len(bc)} BC in {seconds:.0f}s")
    print(f"  precision exists     {metrics['precision']}")
    print(f"  foute auto-koppeling {metrics['wrong_auto']}")
    print(f"  recall               {metrics['recall']}")
    print(f"  naar review (doubt)  {metrics['review_share']}")
    print(f"  bakken               {dict(counts)}")
    print(f"  valstrikken          {report['traps']}")
    print("  gemist, top 5 groepen:")
    for group, n in list(report["misses"]["groepen"].items())[:5]:
        print(f"    {n:5d}  {group}")


if __name__ == "__main__":
    main()
