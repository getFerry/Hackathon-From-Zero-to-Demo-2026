"""Matching versie 1: EAN, verpakking en tekst, met vetoregels. Geen embeddings, geen LLM."""

from app.matching.engine import match_articles
from app.matching.article import build_articles

__all__ = ["build_articles", "match_articles"]
