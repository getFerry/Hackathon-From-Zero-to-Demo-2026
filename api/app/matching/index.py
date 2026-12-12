"""Kandidaten zoeken zonder volledige kruistabel: een EAN-index en een index op woordvoorvoegsels."""

import heapq
import math
from collections import defaultdict

from rapidfuzz import fuzz

from app.matching import config
from app.matching.article import Article
from app.matching.scoring import prefix_form
from app.matching.text import is_number


def _keys(a: Article) -> set[str]:
    keys = {stem if is_number(stem) else stem[:3] for stem, _ in a.tokens if len(stem) >= 2}
    if a.pack["amount"] is not None:
        keys.add(f"pack:{a.pack['count']}x{a.pack['amount']:g}{a.pack['unit']}")
    return keys


class CandidateIndex:
    def __init__(self, bc: list[Article]) -> None:
        self.bc = bc
        self.by_ean: dict[str, list[int]] = defaultdict(list)
        self.postings: dict[str, list[int]] = defaultdict(list)
        for i, a in enumerate(bc):
            if a.ean:
                self.by_ean[a.ean].append(i)
            for key in _keys(a):
                self.postings[key].append(i)
        self.forms = [prefix_form(a) for a in bc]

    def candidates(self, old: Article) -> list[int]:
        """Index-posities van BC-artikelen: alle EAN-treffers plus de beste tekstkandidaten."""
        found = list(self.by_ean.get(old.ean, ())) if old.ean else []
        keys = [k for k in _keys(old) if 0 < len(self.postings.get(k, ())) <= config.MAX_POSTING]
        keys.sort(key=lambda k: len(self.postings[k]))
        votes: dict[int, float] = defaultdict(float)
        for key in keys[: config.ROUTE_KEYS]:
            posting = self.postings[key]
            weight = math.log(len(self.bc) / len(posting))
            for i in posting:
                votes[i] += weight
        shortlist = heapq.nlargest(config.PRESELECT, votes, key=votes.__getitem__)
        form = prefix_form(old)
        ranked = sorted(shortlist, key=lambda i: fuzz.token_set_ratio(form, self.forms[i]), reverse=True)
        found_set = set(found)
        found += [i for i in ranked if i not in found_set]
        return found
