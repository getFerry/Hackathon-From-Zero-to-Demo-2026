"""Een artikel uit een export, met alle genormaliseerde velden die de matching nodig heeft."""

from collections import Counter
from dataclasses import dataclass

from app.ingest import Table
from app.matching import config
from app.matching.text import clean, is_number, tokenize
from app.normalize import normalize_ean, parse_pack

REQUIRED_FIELDS = ("number", "description")


@dataclass(slots=True)
class Article:
    key: str
    number: str
    description: str
    ean_raw: str
    unit_raw: str
    ean: str | None
    unit: str | None
    tokens: list[tuple[str, bool]]
    numbers: list[str]
    pack: dict
    packaging: str | None
    variants: frozenset[str]
    truncated: bool
    brand: str | None = None       # volledig merk, als het laatste woord een bekend merk is
    brand_stem: str | None = None  # zichtbaar stuk van het merk (ook als het is afgekort)

    @property
    def clean(self) -> str:
        return " ".join(stem for stem, _ in self.tokens)


def _column(table: Table, column_map: dict[str, str], field: str) -> int | None:
    name = column_map.get(field)
    return table.names.index(name) if name in table.names else None


def _cell(row: list[str], idx: int | None) -> str:
    return row[idx].strip() if idx is not None and idx < len(row) else ""


def detect_cap(descriptions: list[str]) -> int | None:
    """Zijn de omschrijvingen op een vaste lengte afgekapt? Dan heeft een hoog aandeel precies die lengte."""
    lengths = Counter(len(d) for d in descriptions)
    frequent = [n for n, count in lengths.items() if count >= config.TRUNCATION_SHARE * len(descriptions)]
    return max(frequent) if frequent and max(frequent) >= max(lengths) * 0.5 and _is_peak(lengths, max(frequent)) else None


def _is_peak(lengths: Counter, n: int) -> bool:
    """Een afkapgrens is een piek: veel meer artikelen op die lengte dan op de lengte erboven."""
    return lengths[n] > 3 * lengths.get(n + 1, 0)


def _canonical_unit(raw: str) -> str | None:
    return config.UNITS.get(raw.strip().lower().rstrip("."))


def build_articles(table: Table, column_map: dict[str, str]) -> list[Article]:
    """Artikelen uit een ingelezen tabel. `column_map` is veld -> kolomnaam, zoals de frontend die stuurt."""
    for field in REQUIRED_FIELDS:
        if _column(table, column_map, field) is None:
            raise ValueError(f"kolom voor '{field}' ontbreekt in de kolomkoppeling")
    idx = {f: _column(table, column_map, f) for f in ("number", "description", "ean", "unit")}
    raws = [(_cell(r, idx["number"]), _cell(r, idx["description"]), _cell(r, idx["ean"]), _cell(r, idx["unit"]))
            for r in table.rows]
    raws = [r for r in raws if r[0] and r[1]]
    cap = detect_cap([r[1] for r in raws])
    seen: Counter = Counter()
    articles = []
    for number, description, ean_raw, unit_raw in raws:
        seen[number] += 1
        key = number if seen[number] == 1 else f"{number}#{seen[number]}"
        tokens = tokenize(description)
        packaging = next((config.PACKAGING[s] for s, _ in tokens if s in config.PACKAGING), None)
        articles.append(Article(
            key=key, number=number, description=description, ean_raw=ean_raw, unit_raw=unit_raw,
            ean=normalize_ean(ean_raw)[0], unit=_canonical_unit(unit_raw), tokens=tokens,
            numbers=[s for s, _ in tokens if is_number(s)], pack=parse_pack(description), packaging=packaging,
            variants=frozenset(), truncated=cap is not None and len(description) >= cap))
        articles[-1].variants = _variants(articles[-1])
    return articles


def _variants(a: Article) -> frozenset[str]:
    """Variantwoorden; een afgekort woord ("Pre.") telt mee als er maar één variantwoord bij past."""
    found = set()
    for i, (stem, abbreviated) in enumerate(a.tokens):
        if stem in config.VARIANT_WORDS:
            found.add(stem)
        elif (abbreviated or (a.truncated and i == len(a.tokens) - 1)) and len(stem) >= 3:
            fits = [v for v in config.VARIANT_WORDS if v.startswith(stem)]
            if len(fits) == 1:
                found.add(fits[0])
    return frozenset(found)


def find_brands(*groups: list[Article]) -> set[str]:
    """Merken zijn woorden die vaak als laatste woord van een omschrijving staan."""
    last_words: Counter = Counter()
    for articles in groups:
        for a in articles:
            if a.tokens and not a.tokens[-1][1] and not a.truncated:
                stem = a.tokens[-1][0]
                if stem.isalpha() and len(stem) >= config.BRAND_MIN_LEN:
                    last_words[stem] += 1
    not_brands = config.VARIANT_WORDS | config.PACKAGING.keys() | config.SYNONYMS.keys() | config.UNITS.keys()
    return {w for w, n in last_words.items() if n >= config.BRAND_MIN_FREQ and w not in not_brands}


def assign_brands(articles: list[Article], brands: set[str] | None = None) -> None:
    brands = find_brands(articles) if brands is None else brands
    prefixes = {b[:n] for b in brands for n in range(3, len(b) + 1)}
    for a in articles:
        if not a.tokens:
            continue
        stem = a.tokens[-1][0]
        if stem in brands:
            a.brand = a.brand_stem = stem
        elif stem in prefixes and (a.tokens[-1][1] or a.truncated):
            a.brand_stem = stem
