"""Nepresultaten zodat de frontend kan bouwen voordat de echte matching klaar is.
Eén run met 60 artikelen: bestaat al, twijfel en nieuw, in Spuntini-stijl."""

from app.run import Run

PRODUCTS = [("Coca cola zero", 33, 6), ("Coca cola", 33, 6), ("Fanta orange", 33, 6),
            ("Sprite", 33, 6), ("Spa blauw", 50, 6), ("Spa rood", 50, 6),
            ("Chaudfontaine", 100, 6), ("Duvel", 33, 4), ("Jupiler", 25, 24),
            ("Leffe blond", 33, 6), ("Pepsi max", 33, 6), ("Lipton ice tea", 33, 6)]
VARIANTS = 5


def _bc_description(name: str, cl: int, count: int) -> str:
    return f"{name} blikje {count}x{cl}cl"


def _candidate(idx: int, v: int, score: float, reasons: list[str], vetoes: list[str]) -> dict:
    name, cl, count = PRODUCTS[idx]
    return {"bc_no": f"A{idx * VARIANTS:04d}", "description": _bc_description(name, cl, count),
            "ean": f"54{idx:03d}0000000000"[:13], "score": score, "reasons": reasons, "vetoes": vetoes}


def build_items() -> list[dict]:
    items = []
    for idx, (name, cl, count) in enumerate(PRODUCTS):
        bc_ean = f"54{idx:03d}0000000000"[:13]
        for v in range(VARIANTS):
            number = idx * VARIANTS + v
            old = {"number": f"P{number:04d}", "unit": "ST", "ean": bc_ean}
            best = _candidate(idx, v, 0.0, [], [])
            if v == 0:
                old["description"] = f"{name} blik {cl}clx{count}"
                best.update(score=0.97, reasons=["EAN gelijk", f"{count} x {cl} cl gelijk"])
                bucket, explanation = "exists", f"Zelfde EAN en zelfde verpakking: {count} x {cl} cl."
            elif v == 1:
                old.update(description=f"{name} bik {count}x{cl}cl", ean=None)
                best.update(score=0.91, reasons=["Naam lijkt sterk", "Verpakking gelijk"])
                bucket, explanation = "exists", "Geen EAN, maar naam en verpakking komen overeen."
            elif v == 2:
                old.update(description=f"{name} blik {count}x{cl - 8}cl", ean=f"54{idx:03d}2000000000"[:13])
                best.update(score=0.76, reasons=["Zelfde merk en variant"],
                            vetoes=[f"Inhoud verschilt: {(cl - 8) * 10} ml tegenover {cl * 10} ml"])
                bucket, explanation = "doubt", "Zelfde merk, maar een andere inhoud per eenheid."
            elif v == 3:
                old.update(description=f"{name} light blik {count}x{cl}cl", ean=None)
                best.update(score=0.68, reasons=["Zelfde merk en verpakking"], vetoes=["Variant verschilt: light"])
                bucket, explanation = "doubt", "Zelfde merk en verpakking, maar een andere variant."
            else:
                old.update(description=f"{name} fles {count}x{cl * 3}cl", ean=None)
                bucket, explanation = "new", "Geen geloofwaardige kandidaat in BC."
            candidates = []
            if bucket != "new":
                candidates = [best]
                if bucket == "doubt":
                    other = (idx + 1) % len(PRODUCTS)
                    candidates.append(_candidate(other, 0, round(best["score"] - 0.2, 2),
                                                 ["Zelfde verpakking"], ["Ander merk"]))
            score = best["score"] if candidates else 0.18
            items.append({"old_key": old["number"], "old": old, "bucket": bucket, "score": score,
                          "explanation": explanation, "decision": None, "candidates": candidates})
    return items


class MockRun(Run):
    def __init__(self) -> None:
        super().__init__(build_items())
