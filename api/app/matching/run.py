"""Een echte run: de matching draait in een achtergrondthread, de voortgang is uit te lezen."""

import threading
import time

from app.ingest import Table
from app.matching.article import build_articles
from app.matching.engine import match_articles
from app.matching.metrics import compute_metrics
from app.matching.truth import build_truth
from app.run import Run


class MatchRun(Run):
    def __init__(self, old: Table, bc: Table, column_map: dict[str, dict[str, str]]) -> None:
        super().__init__([])
        self.status = "running"
        self.progress = 0.0
        self.seconds = 0.0
        self.truth: dict[str, set[str]] | None = None
        # De artikelen bouwen we hier, zodat een kapotte kolomkoppeling meteen een fout geeft.
        self._old = build_articles(old, column_map.get("old", {}))
        self._bc = build_articles(bc, column_map.get("bc", {}))
        threading.Thread(target=self._work, daemon=True).start()

    def _work(self) -> None:
        start = time.perf_counter()
        try:
            items = match_articles(self._old, self._bc, self._set_progress)
            self.truth = build_truth([a.number for a in self._old], [a.number for a in self._bc])
            self.seconds = time.perf_counter() - start
            self.items = items
            self.progress, self.status = 1.0, "done"
        except Exception as exc:  # de thread moet de fout bewaren, anders blijft de status eeuwig "running"
            self.error, self.status = str(exc), "failed"

    def _set_progress(self, value: float) -> None:
        self.progress = min(value, 0.99)

    def metrics(self) -> dict:
        return compute_metrics(self.items, self.truth, self.seconds)
