from app.ingest import read_table, suggest_field
from app.normalize import normalize_ean, parse_pack


def test_pack_variants_are_equal():
    a = parse_pack("Coca cola zero blikje 6x33cl")
    b = parse_pack("Coca cola zero blik 33clx6")
    c = parse_pack("Coca cola zero 6 x 0,33 L")
    assert a == b == c == {"count": 6, "amount": 330.0, "unit": "ml"}


def test_other_size_differs():
    assert parse_pack("Coca cola zero 25clx6")["amount"] == 250.0


def test_ean():
    assert normalize_ean("5449000000996") == ("5449000000996", "ok")
    assert normalize_ean("5.449E+12")[1] == "wetenschappelijk"
    assert normalize_ean("5449000000997")[1] == "ongeldig"


def test_utf16_tab_and_cp1252_semicolon():
    t = read_table("Artikelnr\tOmschrijving\n1\tCafé\n".encode("utf-16-le"))
    assert t.encoding == "utf-16-le" and t.rows == [["1", "Café"]]
    t = read_table("Artikelnr;Omschrijving\n007;Café\n".encode("cp1252"))
    assert t.delimiter == ";" and t.rows == [["007", "Café"]]


def test_suggest_field():
    assert suggest_field("Artikelnr") == "number"
    assert suggest_field("EAN-code") == "ean"
