"""Eén oud artikel tegenover één BC-artikel: score, redenen en vetoregels."""

from dataclasses import dataclass, field

from rapidfuzz import fuzz

from app.matching import config
from app.matching.article import Article
from app.matching.text import is_number


@dataclass(slots=True)
class Comparison:
    bc: Article
    score: float
    text: float
    ean_equal: bool
    pack_equal: bool
    truncated: bool  # oud of BC is afgekapt: zonder EAN zien we niet alles
    reasons: list[str] = field(default_factory=list)
    vetoes: list[str] = field(default_factory=list)

    @property
    def vetoed(self) -> bool:
        return bool(self.vetoes)


def _amount(pack: dict) -> str:
    amount = pack["amount"]
    if pack["unit"] == "ml" and amount >= 10 and amount % 10 == 0:
        return f"{amount / 10:g} cl"
    return f"{amount:g} {pack['unit']}"


def _matches(stem: str, abbreviated: bool, others: list[tuple[str, bool]]) -> bool:
    return any(o == stem or (abbreviated and o.startswith(stem)) or (o_abbr and stem.startswith(o))
               for o, o_abbr in others)


def _coverage(tokens: list[tuple[str, bool]], others: list[tuple[str, bool]], open_end: bool) -> float:
    """Aandeel van de tekens in `tokens` dat een tegenhanger heeft in `others`. Bij een afgekapt laatste
    woord (`open_end`) telt dat woord als afkorting."""
    total = hit = 0
    for i, (stem, abbreviated) in enumerate(tokens):
        weight = len(stem) + 1
        total += weight
        if _matches(stem, abbreviated or (open_end and i == len(tokens) - 1), others):
            hit += weight
    return hit / total if total else 0.0


def prefix_form(a: Article) -> str:
    """Elk woord op 3 letters: vergelijkbaar tussen "Vloerverwarming" en "Vlo.", voor rapidfuzz."""
    return " ".join(stem if is_number(stem) else stem[:3] for stem, _ in a.tokens)


def text_score(old: Article, bc: Article) -> float:
    bc_cov = _coverage(bc.tokens, old.tokens, bc.truncated)
    if bc.truncated:
        coverage = bc_cov  # de staart van de oude omschrijving staat niet meer in BC
    else:
        coverage = (bc_cov + _coverage(old.tokens, bc.tokens, False)) / 2
    fuzzy = fuzz.token_set_ratio(prefix_form(old), prefix_form(bc)) / 100
    return config.TEXT_MIX["coverage"] * coverage + config.TEXT_MIX["fuzzy"] * fuzzy


def _veto_numbers(old: Article, bc: Article) -> list[str]:
    bc_numbers = list(bc.numbers)
    if bc.truncated and bc.tokens and is_number(bc.tokens[-1][0]):
        bc_numbers = bc_numbers[:-1]  # het laatste getal kan midden in afgekapt zijn
    missing_in_old = [n for n in bc_numbers if n not in old.numbers]
    missing_in_bc = [n for n in old.numbers if n not in bc.numbers] if not bc.truncated else []
    if missing_in_old or missing_in_bc:
        return [f"Getal verschilt: {', '.join(missing_in_old + missing_in_bc)}"]
    return []


def _unmatched_words(a: Article, other: Article) -> list[str]:
    """Woorden van `a` zonder tegenhanger in `other`. Een afgekapt laatste woord telt als afkorting."""
    words = []
    for i, (stem, abbreviated) in enumerate(a.tokens):
        if len(stem) >= 3 and stem.isalpha() and not _matches(stem, abbreviated or (a.truncated and i == len(a.tokens) - 1),
                                                                 other.tokens):
            words.append(stem)
    return words


def compare(old: Article, bc: Article) -> Comparison:
    reasons: list[str] = []
    vetoes: list[str] = []
    components: dict[str, float] = {}

    ean_equal = bool(old.ean and bc.ean and old.ean == bc.ean)
    if old.ean and bc.ean:
        components["ean"] = 1.0 if ean_equal else 0.0
        if ean_equal:
            reasons.append("EAN gelijk")

    pack_equal = False
    op, bp = old.pack, bc.pack
    if op["amount"] is not None and bp["amount"] is not None:
        if op["unit"] != bp["unit"] or op["amount"] != bp["amount"]:
            vetoes.append(f"Inhoud verschilt: {_amount(op)} tegenover {_amount(bp)}")
        elif op["count"] != bp["count"]:
            vetoes.append(f"Aantal verschilt: {op['count']} tegenover {bp['count']}")
        else:
            pack_equal = True
            reasons.append(f"{op['count']} x {_amount(op)} gelijk")
        components["pack"] = 1.0 if pack_equal else 0.0
    if old.packaging and bc.packaging and old.packaging != bc.packaging:
        vetoes.append(f"Verpakking verschilt: {old.packaging} tegenover {bc.packaging}")

    only_old = old.variants - bc.variants if not bc.truncated else frozenset()
    only_bc = bc.variants - old.variants
    if only_old | only_bc:
        vetoes.append(f"Variant verschilt: {', '.join(sorted(only_old | only_bc))}")
    if old.unit and bc.unit and old.unit != bc.unit:
        vetoes.append(f"Eenheid verschilt: {old.unit} tegenover {bc.unit}")
    if old.brand_stem and bc.brand_stem and not (
            old.brand_stem.startswith(bc.brand_stem) or bc.brand_stem.startswith(old.brand_stem)):
        vetoes.append(f"Ander merk: {old.brand_stem} tegenover {bc.brand_stem}")
    vetoes += _veto_numbers(old, bc)
    if not bc.truncated and (words := _unmatched_words(old, bc)):
        vetoes.append(f"Woord ontbreekt in BC: {', '.join(words)}")
    if not old.truncated and (words := _unmatched_words(bc, old)):
        vetoes.append(f"Extra woord in BC: {', '.join(words)}")

    text = text_score(old, bc)
    components["text"] = text
    if text >= 0.9:
        reasons.append("Naam lijkt sterk")
    elif text >= 0.7:
        reasons.append("Naam lijkt op elkaar")
    if old.brand_stem and bc.brand_stem and not any(v.startswith("Ander merk") for v in vetoes):
        reasons.append("Zelfde merk")

    weight = sum(config.WEIGHTS[name] for name in components)
    score = sum(config.WEIGHTS[name] * value for name, value in components.items()) / weight
    if vetoes:
        score = min(score, config.VETO_CAP)
    return Comparison(bc, round(score, 4), text, ean_equal, pack_equal, old.truncated or bc.truncated,
                      reasons, vetoes)
