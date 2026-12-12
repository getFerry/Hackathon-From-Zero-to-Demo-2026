"""Een ERP-export inlezen: encoding, scheidingsteken en xlsx, alles als tekst."""

import csv
import io
import re
import unicodedata
from dataclasses import dataclass

DELIMITERS = (";", "\t", ",", "|")
SNIFF_ROWS = 50

# Hoe kolomnamen in echte exports heten, op volgorde van voorkeur.
FIELD_HINTS = {
    "ean": ("ean", "gtin", "barcode", "codebarre", "streepjescode"),
    "number": ("artikelnr", "artikelnummer", "artikelcode", "artnr", "itemno", "item no", "no.", "art.nr", "reference", "sku", "code", "nr"),
    "description": ("omschrijving", "omschr1", "description", "designation", "benaming", "titel", "title_nl", "naam", "name", "libelle"),
    "unit": ("eenheid", "uom", "unit", "base unit", "unite"),
    "weight": ("gewicht", "weight", "poids"),
    "category": ("categorie", "category", "groep", "familie"),
    "vendor": ("leverancier", "vendor", "fournisseur"),
}


@dataclass
class Table:
    names: list[str]
    rows: list[list[str]]
    encoding: str
    delimiter: str | None


def decode(raw: bytes, override: str | None = None) -> tuple[str, str]:
    if override:
        return raw.decode(override), override
    if raw.startswith(b"\xef\xbb\xbf"):
        return raw[3:].decode("utf-8", errors="replace"), "utf-8-sig"
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        return raw.decode("utf-16"), "utf-16"
    # UTF-16 zonder BOM: elke tweede byte is bijna overal een nul.
    if len(raw) > 4 and raw[1:200:2].count(0) > 0.4 * len(raw[1:200:2]):
        return raw.decode("utf-16-le"), "utf-16-le"
    try:
        return raw.decode("utf-8"), "utf-8"
    except UnicodeDecodeError:
        pass
    try:
        return raw.decode("cp1252"), "cp1252"
    except UnicodeDecodeError:
        return raw.decode("iso-8859-15"), "iso-8859-15"


def sniff_delimiter(text: str) -> str:
    best, best_score = ";", (-1.0, -1)
    for d in DELIMITERS:
        rows = []
        for i, row in enumerate(csv.reader(io.StringIO(text, newline=""), delimiter=d)):
            if i >= SNIFF_ROWS:
                break
            if any(c.strip() for c in row):
                rows.append(len(row))
        if not rows:
            continue
        width = max(set(rows), key=rows.count)
        score = (rows.count(width) / len(rows), width)
        if width > 1 and score > best_score:
            best, best_score = d, score
    return best


def unique_names(names: list[str]) -> list[str]:
    seen: dict[str, int] = {}
    out = []
    for i, n in enumerate(names):
        n = n.strip() or f"kolom_{i + 1}"
        seen[n] = seen.get(n, 0) + 1
        out.append(n if seen[n] == 1 else f"{n}_{seen[n]}")
    return out


def read_table(raw: bytes, filename: str = "", encoding: str | None = None,
               delimiter: str | None = None) -> Table:
    if not raw:
        raise ValueError("het bestand is leeg")
    if raw.startswith(b"PK\x03\x04"):
        return _read_xlsx(raw)
    text, used = decode(raw, encoding)
    d = delimiter or sniff_delimiter(text)
    records = [r for r in csv.reader(io.StringIO(text, newline=""), delimiter=d)
               if any(c.strip() for c in r)]
    if not records:
        raise ValueError("geen rijen gevonden")
    records = _drop_title_rows(records)
    width = len(records[0])
    rows = [(r + [""] * width)[:width] for r in records[1:]]
    return Table(unique_names(records[0]), rows, used, d)


def _drop_title_rows(records: list[list[str]]) -> list[list[str]]:
    """Sla titelregels boven de kolomnamen over ('Artikellijst - ... - datum'): de header is de
    eerste rij die zo breed is als de meeste rijen."""
    sample = records[:SNIFF_ROWS]
    widths = [len(r) for r in sample]
    modal = max(set(widths), key=widths.count)
    start = next((i for i, r in enumerate(records) if len(r) == modal), 0)
    records = records[start:]
    # Voetregels ("Aantal records: 33368") hebben maar één gevulde cel.
    while len(records) > 2 and sum(1 for c in records[-1] if c.strip()) <= 1:
        records = records[:-1]
    return records


def _read_xlsx(raw: bytes) -> Table:
    from openpyxl import load_workbook

    ws = load_workbook(io.BytesIO(raw), read_only=True, data_only=True).worksheets[0]
    records = [["" if c is None else str(c) for c in row] for row in ws.iter_rows(values_only=True)]
    records = [r for r in records if any(c.strip() for c in r)]
    if not records:
        raise ValueError("geen rijen gevonden")
    records = _drop_title_rows(records)
    width = len(records[0])
    rows = [(r + [""] * width)[:width] for r in records[1:]]
    return Table(unique_names(records[0]), rows, "xlsx", None)


def suggest_field(name: str) -> str | None:
    """Eerst een exacte treffer, daarna een deel van de naam (alleen voor langere hints)."""
    def clean(x: str) -> str:
        x = unicodedata.normalize("NFKD", x.lower())
        return re.sub(r"[\s_\-.]+", "", "".join(c for c in x if not unicodedata.combining(c)))

    n = clean(name)
    for field, hints in FIELD_HINTS.items():
        if n in {clean(h) for h in hints}:
            return field
    for field, hints in FIELD_HINTS.items():
        if any(len(clean(h)) >= 3 and clean(h) in n for h in hints):
            return field
    return None
