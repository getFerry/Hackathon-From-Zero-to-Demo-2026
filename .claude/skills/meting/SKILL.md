---
name: meting
description: Hoe we de matching meten tegen de antwoordsleutel van de KTG-testdata - precision, recall, foute auto-koppelingen, reviewpercentage, looptijd en tokenkost. Gebruik dit bij het schrijven van het meetscript, het /metrics-endpoint of de metingsslide.
---

# Meting

De cijfers zijn het verschil met andere teams. Meet altijd tegen de antwoordsleutel, nooit op gevoel.

- Antwoordsleutel: `xref_artikelen.csv` (bronrecord naar golden_id) en `valstrikken_dedup.csv` (gemene paren: zelfde EAN op twee artikelen, Zero tegenover gewone cola, enz.).
- Rapporteer: precision van `bestaat_al`, recall, **aantal foute auto-koppelingen (doel: nul)**, aandeel dat naar review gaat, looptijd en tokenkost per 1.000 artikelen.
- Toon ook de kostenvergelijking: LLM per rij tegenover regels plus embeddings plus LLM voor de grijze zone.
- Laat de drempel variëren en toon het verband tussen auto, review en nieuw.
- Houd de lijst met gemiste of foute paren bij: die gaat naar een "valstrikken"-demo.
- Meetscript levert JSON (`/metrics`) voor het scherm en een korte tabel voor de slide.
