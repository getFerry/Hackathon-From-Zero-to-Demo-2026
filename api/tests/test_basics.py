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


def test_print_list_with_ruler_and_page_lines():
    text = (
        "Artikellijst  Pagina 1\n\n"
        "NR     OMSCHRIJVING     EENH\n"
        "------ ---------------- ----\n"
        "000107 Buis 22mm        ST\n"
        "000108 Bocht 22mm       ST\n"
        "Pagina 2\n"
        "NR     OMSCHRIJVING     EENH\n"
        "------ ---------------- ----\n"
        "000109 Kraan            ST\n"
    )
    t = read_table(text.encode("cp850"))
    assert t.delimiter == "fixed"
    assert t.names == ["NR", "OMSCHRIJVING", "EENH"]
    assert [r[0] for r in t.rows] == ["000107", "000108", "000109"]


def test_page_break_repeated_header_and_ragged_rows():
    text = "A;B;C\n1;x;y\nA;B;C\n2;z\n3;a;b;;\n4;c;d;extra\n"
    t = read_table(text.encode("utf-8"))
    assert t.report["repeated_headers"] == 1 and t.report["padded_rows"] == 1
    assert t.rows[1] == ["2", "z", ""] and t.rows[2] == ["3", "a", "b"]
    assert t.report["overflow_rows"] == 1 and t.rows[3][2] == "d extra"


def test_quoted_newline_and_old_mac_line_endings():
    t = read_table('A;B\r1;"regel 1\nregel 2"\r2;x\r'.encode("utf-8"))
    assert t.rows == [["1", "regel 1\nregel 2"], ["2", "x"]]


def test_double_encoded_utf8():
    t = read_table("A;B\n1;Café\n".encode("utf-8").decode("cp1252").encode("utf-8"))
    assert t.rows[0][1] == "Café" and t.report["mojibake_fixed"]
