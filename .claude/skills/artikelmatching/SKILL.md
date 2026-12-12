---
name: artikelmatching
description: Hoe we artikelen uit een oud ERP koppelen aan artikelen in Business Central - normalisatie, harde sleutel, attributen, embeddings, vetoregels en de LLM-scheidsrechter. Gebruik dit bij elk werk aan de matching-engine, de scoring of de drempels.
---

# Artikelmatching

Doel: per oud artikel bepalen of het al bestaat in BC (bak `bestaat_al`), twijfelachtig is (`twijfel`) of nieuw is (`nieuw`), met een score en een uitleg. De tool schrijft nooit zelf in BC.

## Volgorde van de pipeline
1. **Inlezen**: alles als tekst (voorloopnullen blijven), encoding en delimiter detecteren (UTF-16, cp1252, ISO-8859-15).
2. **Normaliseren**: EAN (spaties, apostrof, `.0`, wetenschappelijke notatie = onherstelbaar, markeer als ongeldig, checksum controleren), eenheden (ST, STUK, PCE), prijs per 1/100/1000, gewicht in kg of gram.
3. **Attributen** halen uit de omschrijving: merk, variant, aantal, inhoud per eenheid, verpakkingstype. `6x33cl`, `33clx6` en `6 x 0,33 L` geven allemaal 6 x 33 cl.
4. **Kandidaten**: embeddings op de genormaliseerde tekst, top-5 per oud artikel, cosine in numpy. Cache op hash.
5. **Score**: gewogen mix van EAN, attributen, embedding en fuzzy tekst. Gewichten en drempels staan in een configbestand, niet in de code.
6. **Vetoregels**: verschilt inhoud per eenheid, verpakking of variant, dan nooit `bestaat_al`, wat de embeddingscore ook is (25 cl is niet 33 cl; Zero is niet gewone cola).
7. **LLM-scheidsrechter** alleen in de grijze zone: gebatcht, gestructureerde uitvoer `match | geen_match | twijfel` plus een zin uitleg. Cache op paarhash.

## Principes
- De LLM adviseert, regels en cijfers beslissen, een mens bevestigt.
- Nul foute auto-koppelingen is belangrijker dan een hoge recall: twijfel gaat naar review.
- Geen klantdata: alleen synthetische testdata (KTG) en zelfgemaakte demo-data.
- Alle code is vandaag geschreven (hackathonregel); niets uit de Ferry-repo kopieren.
