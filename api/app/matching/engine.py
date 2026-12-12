"""De matching zelf: per oud artikel kandidaten zoeken, vergelijken, rangschikken en in een bak leggen."""

from collections.abc import Callable

from app.matching import config
from app.matching.article import Article, assign_brands, find_brands
from app.matching.index import CandidateIndex
from app.matching.scoring import Comparison, compare


def _bucket(best: Comparison | None) -> str:
    if best is None or best.score < config.NEW_BELOW:
        return "new"
    if best.vetoed or best.score < config.EXISTS_MIN_SCORE:
        return "doubt"
    if best.ean_equal:
        return "exists" if best.text >= config.EXISTS_EAN_MIN_TEXT else "doubt"
    if config.TRUNCATED_NEEDS_EAN and best.truncated:
        return "doubt"
    return "exists" if best.text >= config.EXISTS_TEXT_ONLY_MIN else "doubt"


def _explanation(bucket: str, best: Comparison | None) -> str:
    if bucket == "new" or best is None:
        return "Geen geloofwaardige kandidaat in BC."
    if best.vetoed:
        return f"Lijkt op {best.bc.number}, maar: {best.vetoes[0][0].lower()}{best.vetoes[0][1:]}."
    if bucket == "exists":
        return " en ".join(r[0].lower() + r[1:] for r in best.reasons[:2]).capitalize() + "."
    if best.ean_equal:
        return "Zelfde EAN, maar de omschrijving komt te weinig overeen."
    return "Geen sluitend bewijs: score of omschrijving is te zwak voor een automatische koppeling."


def _item(old: Article, ranked: list[Comparison]) -> dict:
    best = ranked[0] if ranked else None
    bucket = _bucket(best)
    candidates = [] if bucket == "new" else [
        {"bc_no": c.bc.number, "description": c.bc.description, "ean": c.bc.ean or c.bc.ean_raw or None,
         "score": c.score, "reasons": c.reasons, "vetoes": c.vetoes} for c in ranked]
    return {"old_key": old.key,
            "old": {"number": old.number, "description": old.description,
                    "ean": old.ean or old.ean_raw or None, "unit": old.unit_raw or None},
            "bucket": bucket, "score": best.score if best else 0.0,
            "explanation": _explanation(bucket, best), "decision": None, "candidates": candidates}


def match_articles(old: list[Article], bc: list[Article],
                   progress: Callable[[float], None] | None = None) -> list[dict]:
    """Items in het formaat van docs/CONTRACT.md. `progress` krijgt een getal van 0 tot 1."""
    brands = find_brands(old, bc)
    assign_brands(old, brands)
    assign_brands(bc, brands)
    index = CandidateIndex(bc)
    items = []
    for n, article in enumerate(old, 1):
        comparisons = [compare(article, bc[i]) for i in index.candidates(article)]
        comparisons.sort(key=lambda c: (c.vetoed, -c.score))
        items.append(_item(article, comparisons[: config.TOP_K]))
        if progress and (n % 100 == 0 or n == len(old)):
            progress(n / len(old))
    return items
