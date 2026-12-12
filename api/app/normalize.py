"""Normaliseren: EAN, verpakking en inhoud uit een omschrijving."""

import re

_UNIT_TO_BASE = {"ml": ("ml", 1), "cl": ("ml", 10), "dl": ("ml", 100), "l": ("ml", 1000),
                 "g": ("g", 1), "gr": ("g", 1), "kg": ("g", 1000)}
_NUM = r"(\d+(?:[.,]\d+)?)"
_UNIT = r"(ml|cl|dl|l|gr|g|kg)"
_COUNT_FIRST = re.compile(rf"(\d+)\s*[x×]\s*{_NUM}\s*{_UNIT}\b", re.I)
_SIZE_FIRST = re.compile(rf"{_NUM}\s*{_UNIT}\s*[x×]\s*(\d+)\b", re.I)
_SIZE_ONLY = re.compile(rf"{_NUM}\s*{_UNIT}\b", re.I)


def ean_checksum_ok(digits: str) -> bool:
    if len(digits) not in (8, 12, 13, 14) or not digits.isdigit():
        return False
    body, check = digits[:-1], int(digits[-1])
    total = sum(int(d) * (3 if i % 2 == 0 else 1) for i, d in enumerate(reversed(body)))
    return (10 - total % 10) % 10 == check


def normalize_ean(value: str) -> tuple[str | None, str]:
    """Geeft (ean, status): ok, ongeldig, wetenschappelijk (onherstelbaar) of leeg."""
    v = (value or "").strip().strip("'").replace(" ", "")
    if not v:
        return None, "leeg"
    if re.search(r"\d[eE][+-]?\d", v):
        return None, "wetenschappelijk"
    if v.endswith(".0"):
        v = v[:-2]
    if not v.isdigit():
        return None, "ongeldig"
    if len(v) < 13 and len(v) not in (8, 12):
        v = v.zfill(13)
    return (v, "ok") if ean_checksum_ok(v) else (None, "ongeldig")


def parse_pack(description: str) -> dict:
    """'6x33cl', '33clx6' en '6 x 0,33 L' geven allemaal count=6, amount=330, unit='ml'."""
    s = description or ""
    count = amount = unit = None
    if m := _COUNT_FIRST.search(s):
        count, num, u = int(m[1]), m[2], m[3]
    elif m := _SIZE_FIRST.search(s):
        num, u, count = m[1], m[2], int(m[3])
    elif m := _SIZE_ONLY.search(s):
        num, u, count = m[1], m[2], 1
    else:
        return {"count": None, "amount": None, "unit": None}
    base, factor = _UNIT_TO_BASE[u.lower()]
    amount = round(float(num.replace(",", ".")) * factor, 3)
    return {"count": count, "amount": amount, "unit": base}


def strip_pack(description: str) -> str:
    """De omschrijving zonder het stuk dat parse_pack gebruikt, zodat het niet dubbel meetelt."""
    s = description or ""
    for pattern in (_COUNT_FIRST, _SIZE_FIRST, _SIZE_ONLY):
        if pattern.search(s):
            return pattern.sub(" ", s, count=1)
    return s
