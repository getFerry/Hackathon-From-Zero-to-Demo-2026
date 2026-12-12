"""Een ERP-export inlezen, ook als die rommelig is: encoding, scheidingsteken, vaste kolombreedtes
(afdruklijsten), titel-, pagina- en totaalregels, te korte of te lange rijen en xlsx.
Alles komt binnen als tekst, zodat voorloopnullen blijven."""

import csv
import io
import re
import unicodedata
from collections import Counter
from dataclasses import dataclass, field

DELIMITERS = (";", "\t", ",", "|")
SNIFF_ROWS = 50

# Hoe kolomnamen in echte exports heten, op volgorde van voorkeur.
FIELD_HINTS = {
    "ean": ("ean", "gtin", "barcode", "codebarre", "streepjescode"),
    "number": ("artikelnr", "artikelnummer", "artikelcode", "artnr", "itemno", "item no", "no.",
               "art.nr", "reference", "sku", "code", "nr"),
    "description": ("omschrijving", "omschr1", "description", "designation", "benaming", "titel",
                    "title_nl", "naam", "name", "libelle"),
    "unit": ("eenheid", "uom", "unit", "base unit", "unite"),
    "weight": ("gewicht", "weight", "poids"),
    "category": ("categorie", "category", "groep", "familie"),
    "vendor": ("leverancier", "vendor", "fournisseur"),
}

# Een afdruklijst heeft onder de kolomnamen een lijn van streepjes, per kolom één reeks.
RULER = re.compile(r"[-=]+(?: +[-=]+){2,}\s*")
PAGE_LINE = re.compile(r"pagina|page|seite|afgedrukt|imprim|printed|gedruckt", re.I)
TOTAL_LINE = re.compile(r"aantal|totaal|total|records|regels|einde|count|anzahl|nombre", re.I)
# UTF-8 die als cp1252 gelezen werd: "Ã©" in plaats van "é".
MOJIBAKE = re.compile("[ÃÂ][\u0080-¿ŒœŠšŸŽž–-›]")


@dataclass
class Table:
    names: list[str]
    rows: list[list[str]]
    encoding: str
    delimiter: str | None  # None = xlsx, "fixed" = vaste kolombreedtes
    report: dict = field(default_factory=dict)


# --- encoding -----------------------------------------------------------------------------

def decode(raw: bytes, override: str | None = None) -> tuple[str, str]:
    if override:
        return raw.decode(override), override
    if raw.startswith(b"\xef\xbb\xbf"):
        return raw[3:].decode("utf-8", errors="replace"), "utf-8-sig"
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        return raw.decode("utf-16"), "utf-16"
    # UTF-16 zonder BOM: elke tweede byte is bijna overal een nul.
    probe = raw[1:400:2]
    if len(probe) > 2 and probe.count(0) > 0.4 * len(probe):
        return raw.decode("utf-16-le"), "utf-16-le"
    try:
        return raw.decode("utf-8"), "utf-8"
    except UnicodeDecodeError:
        pass
    try:
        return raw.decode("cp1252"), "cp1252"
    except UnicodeDecodeError:
        # Bytes die cp1252 niet kent zijn letters in de DOS-codepagina van oude afdruklijsten.
        return raw.decode("cp850"), "cp850"


def fix_double_encoding(text: str) -> tuple[str, bool]:
    if not MOJIBAKE.search(text):
        return text, False
    try:
        return text.encode("cp1252").decode("utf-8"), True
    except (UnicodeEncodeError, UnicodeDecodeError):
        return text, False


# --- scheidingsteken en vaste kolommen --------------------------------------------------------

def sniff_delimiter(text: str) -> str:
    """Het teken dat de eerste rijen in het meest gelijke aantal velden knipt."""
    best, best_score = ";", (-1.0, -1)
    for d in DELIMITERS:
        widths = []
        try:
            for i, row in enumerate(csv.reader(io.StringIO(text, newline=""), delimiter=d)):
                if i >= SNIFF_ROWS:
                    break
                if any(c.strip() for c in row):
                    widths.append(len(row))
        except csv.Error:
            continue
        if not widths:
            continue
        width, count = Counter(widths).most_common(1)[0]
        score = (count / len(widths), width)
        if width > 1 and score > best_score:
            best, best_score = d, score
    return best


def _lines(text: str) -> list[str]:
    # Niet str.splitlines(): dat splitst ook op tekens (\x85, \x1c) die oude codepagina's gebruiken.
    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    return lines[:-1] if lines and lines[-1] == "" else lines


def sniff_fixed_width(text: str) -> list[tuple[int, int | None]] | None:
    lines = _lines(text)
    for i in range(1, min(len(lines), SNIFF_ROWS)):
        if RULER.fullmatch(lines[i]) and lines[i - 1].strip():
            runs = [m.span() for m in re.finditer(r"[-=]+", lines[i])]
            return [*runs[:-1], (runs[-1][0], None)]
    return None


def _cut(line: str, spans: list[tuple[int, int | None]]) -> list[str] | None:
    """De velden van een regel, of None als de regel de kolommen niet volgt (een titel, een totaal):
    tussen twee kolommen moet dan een spatie staan."""
    for a, _ in spans[1:]:
        if a - 1 < len(line) and line[a - 1].strip():
            return None
    return [line[a:b].strip() for a, b in spans]


def parse_fixed(text: str, spans: list[tuple[int, int | None]]) -> list[list[str]]:
    records = []
    for line in _lines(text):
        if not line.strip() or RULER.fullmatch(line):
            records.append([])
        else:
            records.append(_cut(line, spans) or [line.strip()])
    return records


# --- opschonen -----------------------------------------------------------------------------

def _filled(record: list[str]) -> int:
    return sum(1 for c in record if c.strip())


def unique_names(names: list[str]) -> list[str]:
    seen: Counter[str] = Counter()
    out = []
    for i, n in enumerate(names):
        n = n.strip() or f"kolom_{i + 1}"
        seen[n] += 1
        out.append(n if seen[n] == 1 else f"{n}_{seen[n]}")
    return out


def clean(records: list[list[str]], has_header: bool = True) -> tuple[list[str], list[list[str]], dict]:
    rep = {"blank_rows": 0, "title_rows": 0, "page_lines": 0, "repeated_headers": 0,
           "total_rows": 0, "padded_rows": 0, "overflow_rows": 0, "empty_columns": 0}
    nonblank = [r for r in records if _filled(r) > 0]
    rep["blank_rows"] = len(records) - len(nonblank)
    if not nonblank:
        raise ValueError("geen rijen gevonden")
    modal = Counter(len(r) for r in nonblank[:200]).most_common(1)[0][0]

    start = 0
    if has_header and modal >= 2:
        # Boven de kolomnamen staat soms een titel ("Artikellijst - KTG - 24/10/2026").
        start = next((i for i, r in enumerate(nonblank) if _filled(r) > 1), 0)
    rep["title_rows"] = start
    if has_header:
        header, body = nonblank[start], nonblank[start + 1:]
    else:
        header, body = [""] * modal, nonblank
    width = len(header)
    stripped = [h.strip() for h in header]

    kept: list[list[str]] = []
    for pos, rec in enumerate(body):
        if has_header and [c.strip() for c in rec] == stripped:
            rep["repeated_headers"] += 1  # de kolomnamen opnieuw, na een paginawissel
            continue
        if width >= 3 and _filled(rec) <= 2 and PAGE_LINE.search(" ".join(rec)):
            rep["page_lines"] += 1  # "Pagina 2"
            continue
        if width >= 3 and _filled(rec) <= 1:
            text = " ".join(rec)
            is_last = pos == len(body) - 1
            if TOTAL_LINE.search(text) and is_last:
                rep["total_rows"] += 1  # "Aantal records: 33368"
                continue
        if len(rec) < width:
            rep["padded_rows"] += 1
            rec = rec + [""] * (width - len(rec))
        elif len(rec) > width:
            extra = rec[width - 1:]
            if _filled(extra[1:]):
                rep["overflow_rows"] += 1  # een scheidingsteken in een waarde: bewaar alles
                rec = rec[:width - 1] + [" ".join(c.strip() for c in extra if c.strip())]
            else:
                rec = rec[:width]
        kept.append(rec)

    keep = [j for j in range(width) if stripped[j] or any(r[j].strip() for r in kept)]
    rep["empty_columns"] = width - len(keep)
    names = unique_names([stripped[j] for j in keep])
    rows = [[r[j] for j in keep] for r in kept]
    return names, rows, rep


# --- inlezen ------------------------------------------------------------------------------

def read_table(raw: bytes, filename: str = "", encoding: str | None = None,
               delimiter: str | None = None, has_header: bool = True) -> Table:
    if not raw:
        raise ValueError("het bestand is leeg")
    if raw.startswith(b"PK\x03\x04"):
        return _read_xlsx(raw, has_header)
    if raw.startswith(b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"):
        raise ValueError("oude .xls-bestanden worden niet gelezen: sla op als .xlsx of .csv")
    text, used = decode(raw, encoding)
    text, fixed = fix_double_encoding(text)
    spans = None if delimiter else sniff_fixed_width(text)
    if spans:
        records, used_delim = parse_fixed(text, spans), "fixed"
    else:
        used_delim = delimiter or sniff_delimiter(text)
        try:
            records = list(csv.reader(io.StringIO(text, newline=""), delimiter=used_delim))
        except csv.Error as exc:
            raise ValueError(f"kan het bestand niet lezen: {exc}") from exc
    names, rows, rep = clean(records, has_header)
    rep["mojibake_fixed"] = fixed
    return Table(names, rows, used, used_delim, rep)


def _read_xlsx(raw: bytes, has_header: bool) -> Table:
    from openpyxl import load_workbook

    try:
        wb = load_workbook(io.BytesIO(raw), read_only=True, data_only=True)
    except Exception as exc:  # corrupt of met wachtwoord
        raise ValueError(f"kan de werkmap niet lezen: {exc}") from exc

    def text(v) -> str:
        if v is None:
            return ""
        if isinstance(v, float) and v.is_integer():
            return str(int(v))
        return str(v)

    for ws in wb.worksheets:
        records = [[text(c) for c in row] for row in ws.iter_rows(values_only=True)]
        if any(_filled(r) for r in records):
            names, rows, rep = clean(records, has_header)
            rep["sheet"] = ws.title
            rep["sheets"] = wb.sheetnames
            return Table(names, rows, "xlsx", None, rep)
    raise ValueError("de werkmap bevat geen rijen")


# --- kolomnamen herkennen -------------------------------------------------------------------

def suggest_field(name: str) -> str | None:
    """Eerst een exacte treffer, daarna een deel van de naam."""
    def clean_name(x: str) -> str:
        x = unicodedata.normalize("NFKD", x.lower())
        return re.sub(r"[\s_\-.]+", "", "".join(c for c in x if not unicodedata.combining(c)))

    n = clean_name(name)
    for field_name, hints in FIELD_HINTS.items():
        if n in {clean_name(h) for h in hints}:
            return field_name
    for field_name, hints in FIELD_HINTS.items():
        if any(len(clean_name(h)) >= 3 and clean_name(h) in n for h in hints):
            return field_name
    return None
