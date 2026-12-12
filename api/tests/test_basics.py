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


def test_title_row_is_skipped():
    t = read_table("Artikellijst - KTG - 24/10/2026\n\nARTNR;OMSCHR1;EAN\n000001;Buis;4048188857531\n".encode("cp1252"))
    assert t.names == ["ARTNR", "OMSCHR1", "EAN"] and t.rows[0][0] == "000001"


def test_ktg_files():
    from pathlib import Path
    base = Path(__file__).parents[2] / "data" / "ktg" / "bronnen"
    for rel, enc in [("erp_be/artikelen.csv", "cp1252"), ("erp_nl/artikelen.txt", "utf-16-le"),
                     ("erp_wallonie/articles.csv", None), ("webshop/products.csv", None)]:
        f = base / rel
        if not f.exists():
            continue
        t = read_table(f.read_bytes())
        assert len(t.rows) > 1000 and len(t.names) > 3, rel
        if enc:
            assert t.encoding.startswith(enc.split("-")[0]), (rel, t.encoding)


def test_footer_row_is_skipped():
    t = read_table("A;B;C\n1;x;y\n2;z;w\nAantal records: 2;;\n".encode("cp1252"))
    assert len(t.rows) == 2
