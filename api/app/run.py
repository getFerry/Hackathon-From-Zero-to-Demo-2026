"""Een run: de items van een matching plus de beslissingen van de gebruiker. Gedeeld door de mock en de echte run."""

import csv
import io

DECISIONS = ("confirm", "reject", "new", "undo")


class Run:
    status = "done"  # running | done | failed
    progress = 1.0
    error: str | None = None

    def __init__(self, items: list[dict]) -> None:
        self.items = items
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
