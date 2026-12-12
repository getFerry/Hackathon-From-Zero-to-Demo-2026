# zero-to-demo

Hackathon, zaterdag 12 dec 2026. Team: Jonas (AI-infra, matching) en Charles (full-stack, UI). Alles wat we bouwen is vandaag geschreven: "van zero tot demo".

Wat we bouwen: artikelmatching. Twee exports uploaden (oud ERP en Business Central), per oud artikel de beste kandidaat vinden met een score, de gebruiker bevestigt of markeert als nieuw, en we exporteren een koppeltabel en een importbestand met de nieuwe artikelen.

Het volledige plan staat in `docs/PLAN.md`. Lees dat eerst.

## Regels
- Geen code uit de Ferry-repo hergebruiken. Skills en documenten mogen.
- Alleen synthetische data (KTG-set of zelfgemaakte demo-data). Geen klantdata.
- Nog geen infra: geen Docker, geen CI, geen deploy, geen Postgres. Lokaal draaien met SQLite.
- Niet committen of pushen zonder dat Jonas of Charles het vraagt. Geen AI-vermelding in commitberichten.
- De LLM schrijft geen rijen en beslist niet alleen; regels en cijfers beslissen, een mens bevestigt.

## Skills (in `.claude/skills`)
- `artikelmatching`: de pipeline en de vetoregels
- `review-ux`: het reviewscherm en de bulkacties
- `meting`: precision, recall en kostenvergelijking
- `clean-code`, `grilling`, `react-best-practices`, `tailwind-best-practices`: algemene werkafspraken, overgenomen uit Ferry

## Frontend (`web/`)
Gebouwd volgens de skills: kleuren alleen als tokens in `src/styles/globals.css` (`@theme`), geen arbitraire waarden; één publiek component per bestand; leaf-componenten krijgen alleen props; alle API-calls en SWR-hooks staan in `src/model.ts`; labels in totale `Record`-maps in `src/labels.ts`; afgeleide state in de render, geen effect.

Schermen: bestanden uploaden (`pages/UploadPage`), kolommen koppelen (`MappingPage`), resultaten met review (`ResultsPage`). Sneltoetsen: J/K, Y, N, X, Z en 1 2 3.
