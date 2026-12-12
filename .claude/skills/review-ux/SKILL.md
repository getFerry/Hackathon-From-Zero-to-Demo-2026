---
name: review-ux
description: Hoe het reviewscherm, de resultatenlijst en de export eruit moeten zien en werken - drie bakken, zij-aan-zij vergelijken, bulkgoedkeuring, sneltoetsen en undo. Gebruik dit bij elk werk aan de frontend.
---

# Review-UX

De gebruiker kent zijn eigen artikelen goed en BC niet. Elke keuze moet snel en duidelijk zijn.

- **Drie tabs**: Bestaat al, Twijfel, Nieuw. Elke tab toont een teller en een scorebalk per rij.
- **Zij-aan-zij**: links het oude artikel, rechts de beste kandidaat uit BC. Verschillen in inhoud, verpakking, variant en EAN zijn gemarkeerd. Top-3 kandidaten zijn klikbaar.
- **Acties**: Bevestigen, Afwijzen, Nieuw artikel. Sneltoetsen J/K voor volgende/vorige, Y/N voor ja/nee, en undo voor de laatste beslissing.
- **Bulk**: "Bevestig alles boven X" met een slider en een voorbeeld van hoeveel artikelen dat raakt. Toon het effect voor het wordt uitgevoerd.
- **Uitleg**: elke koppeling toont een zin waarom (door de LLM of een regel).
- **Niets verandert stilletjes**: elke beslissing wordt opgeslagen met beslisser, tijdstip en reden.
- **Lege en foutstaten** zijn tekst in gewone taal, geen technische meldingen.
- Taal van de interface: Nederlands.
