"""Cijfers uit de items van een run, gemeten tegen de antwoordsleutel als die er is."""


def _top(item: dict) -> str | None:
    return item["candidates"][0]["bc_no"] if item["candidates"] else None


def compute_metrics(items: list[dict], truth: dict[str, set[str]] | None, seconds: float) -> dict:
    """De velden uit docs/CONTRACT.md. Zonder antwoordsleutel zijn precision, recall en wrong_auto None."""
    total = len(items) or 1
    metrics = {"precision": None, "recall": None, "wrong_auto": None,
               "review_share": round(sum(i["bucket"] == "doubt" for i in items) / total, 4),
               "seconds": round(seconds, 1), "tokens": 0}
    if truth is None:
        return metrics
    exists = [i for i in items if i["bucket"] == "exists"]
    right = sum(_top(i) in truth.get(i["old"]["number"], set()) for i in exists)
    paired = [i for i in items if truth.get(i["old"]["number"])]
    found = sum(i["bucket"] in ("exists", "doubt") and _top(i) in truth[i["old"]["number"]] for i in paired)
    metrics.update(precision=round(right / len(exists), 4) if exists else None,
                   recall=round(found / len(paired), 4) if paired else None,
                   wrong_auto=len(exists) - right)
    return metrics
