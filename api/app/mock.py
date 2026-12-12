"""Nepresultaten zodat de frontend kan bouwen voordat de echte matching klaar is.
Eén run met 60 artikelen: bestaat al, twijfel en nieuw, in Spuntini-stijl."""

import csv
import io

PRODUCTS = [("Coca cola zero", 33, 6), ("Coca cola", 33, 6), ("Fanta orange", 33, 6),
            ("Sprite", 33, 6), ("Spa blauw", 50, 6), ("Spa rood", 50, 6),
            ("Chaudfontaine", 100, 6), ("Duvel", 33, 4), ("Jupiler", 25, 24),
            ("Leffe blond", 33, 6), ("Pepsi max", 33, 6), ("Lipton ice tea", 33, 6)]
VARIANTS = 5
DECISIONS = ("confirm", "reject", "new", "undo")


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


class MockRun:
    def __init__(self) -> None:
        self.items = build_items()
        self.decisions: dict[str, dict] = {}

    def view(self, bucket: str | None = None) -> list[dict]:
        out = []
        for item in self.items:
            if bucket not in (None, item["bucket"]):
                continue
            decision = self.decisions.get(item["old_key"])
            out.append({**item, "decision": decision["decision"] if decision else None,
                        "decision_bc_no": decision.get("bc_no") if decision else None})
        return out

    def counts(self) -> dict[str, int]:
        counts = {"exists": 0, "doubt": 0, "new": 0}
        for item in self.items:
            counts[item["bucket"]] += 1
        return counts

    def decide(self, old_key: str, decision: str, bc_no: str | None) -> bool:
        item = next((i for i in self.items if i["old_key"] == old_key), None)
        if item is None:
            return False
        if decision == "undo":
            self.decisions.pop(old_key, None)
        else:
            if decision == "confirm" and bc_no is None and item["candidates"]:
                bc_no = item["candidates"][0]["bc_no"]
            self.decisions[old_key] = {"decision": decision, "bc_no": bc_no}
        return True

    def bulk_confirm(self, bucket: str, min_score: float) -> int:
        affected = 0
        for item in self.items:
            if item["bucket"] == bucket and item["score"] >= min_score and item["candidates"] \
                    and item["old_key"] not in self.decisions:
                self.decisions[item["old_key"]] = {"decision": "confirm", "bc_no": item["candidates"][0]["bc_no"]}
                affected += 1
        return affected

    def export(self, kind: str) -> str:
        buf = io.StringIO()
        out = csv.writer(buf, delimiter=";")
        if kind == "crosswalk":
            out.writerow(["oud_nummer", "bc_nummer", "score"])
            for item in self.items:
                d = self.decisions.get(item["old_key"])
                if d and d["decision"] == "confirm":
                    best = next((c for c in item["candidates"] if c["bc_no"] == d["bc_no"]), None)
                    out.writerow([item["old_key"], d["bc_no"], best["score"] if best else ""])
        else:
            out.writerow(["oud_nummer", "omschrijving", "ean", "eenheid"])
            for item in self.items:
                d = self.decisions.get(item["old_key"])
                is_new = (d["decision"] in ("reject", "new")) if d else item["bucket"] == "new"
                if is_new:
                    o = item["old"]
                    out.writerow([o["number"], o["description"], o["ean"] or "", o["unit"] or ""])
        return buf.getvalue()
