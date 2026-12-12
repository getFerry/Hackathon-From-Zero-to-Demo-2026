"""De antwoordsleutel van de KTG-set: twee artikelen horen bij elkaar als ze dezelfde golden_id hebben."""

import csv
from functools import cache
from pathlib import Path

XREF = Path(__file__).resolve().parents[3] / "data" / "ktg" / "antwoordsleutel" / "xref_artikelen.csv"
MIN_OVERLAP = 0.9  # zo veel van de nummers in een upload moet in de sleutel staan om de upload te herkennen


@cache
def load_xref(path: Path = XREF) -> dict[str, dict[str, str]]:
    """bestand -> {bronsleutel: golden_id}. Leeg als de sleutel niet bestaat."""
    if not path.exists():
        return {}
    by_file: dict[str, dict[str, str]] = {}
    with path.open(encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            by_file.setdefault(row["bestand"], {})[row["bronsleutel"]] = row["golden_id"]
    return by_file


def _recognize(numbers: list[str], xref: dict[str, dict[str, str]]) -> dict[str, str] | None:
    wanted = set(numbers)
    best = max(xref.values(), key=lambda keys: len(wanted & keys.keys()), default=None)
    if best is None or not wanted or len(wanted & best.keys()) < MIN_OVERLAP * len(wanted):
        return None
    return best


def build_truth(old_numbers: list[str], bc_numbers: list[str],
                xref: dict[str, dict[str, str]] | None = None) -> dict[str, set[str]] | None:
    """old nummer -> verzameling juiste BC-nummers, of None als de uploads niet in de antwoordsleutel staan."""
    xref = load_xref() if xref is None else xref
    old_gold, bc_gold = _recognize(old_numbers, xref), _recognize(bc_numbers, xref)
    if old_gold is None or bc_gold is None or old_gold is bc_gold:
        return None
    bc_by_golden: dict[str, set[str]] = {}
    for number in bc_numbers:
        if number in bc_gold:
            bc_by_golden.setdefault(bc_gold[number], set()).add(number)
    return {n: bc_by_golden.get(old_gold.get(n, ""), set()) for n in old_numbers}
