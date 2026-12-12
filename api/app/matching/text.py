"""Tekst schoonmaken en in tokens knippen. Afgekorte woorden ("Vlo.") blijven herkenbaar als afkorting."""

import re
import unicodedata

from app.matching import config
from app.normalize import strip_pack

_SUPERSCRIPTS = str.maketrans("", "", "²³¹")
_NUMBER_UNIT_GAP = re.compile(r"(\d)\s+(mm|cm|m|v|a|w|kw|wp|l|ml|cl|kg|g|bar|hz)\b")
_TOKEN = re.compile(r"[a-z]+\.?|\d+(?:[.,/]\d+)*[a-z]*\.?")


def fold(text: str) -> str:
    """Kleine letters, zonder accenten."""
    text = (text or "").translate(_SUPERSCRIPTS)
    decomposed = unicodedata.normalize("NFKD", text.lower())
    return "".join(c for c in decomposed if not unicodedata.combining(c))


def tokenize(description: str) -> list[tuple[str, bool]]:
    """(stam, is_afkorting) per token; getallen met eenheid blijven één token ("50mm", "1.5mm", "3/8")."""
    s = _NUMBER_UNIT_GAP.sub(r"\1\2", fold(strip_pack(description)))
    tokens = []
    for raw in _TOKEN.findall(s):
        abbreviated = raw.endswith(".")
        stem = config.SYNONYMS.get(raw.rstrip("."), raw.rstrip(".")).replace(",", ".")
        tokens.append((stem, abbreviated))
    return tokens


def is_number(stem: str) -> bool:
    return stem[:1].isdigit()


def clean(description: str) -> str:
    """Schoongemaakte omschrijving voor weergave en vergelijking."""
    return " ".join(stem for stem, _ in tokenize(description))
