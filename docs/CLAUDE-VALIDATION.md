# Validatie: embeddings, pgvector en DeepSeek in de artikelmatching

Gevalideerd op de niet-gecommitte worktree van 12 dec 2026. Geen klantdata (alleen `data/ktg` en `data/Pik&Trik`), niets gecommit. De Perplexity- en DeepSeek-sleutel zijn alleen via de omgeving gebruikt en nergens geprint; er staan geen sleutels in de repo of in `.env.example`.

## Kort

- **De implementatie van Perplexity, pgvector en DeepSeek klopt** met de officiële API-referentie en met een live proef. Dat geldt voor `input_type`, int8-decodering, normalisatie, volgorde, batchgrootte, modelscoping, 1024-dimensiemigratie en HNSW-gebruik.
- **Op KTG verbeteren embeddings niets, en ze kosten iets.** Het juiste artikel zit al in 99,96% van de gevallen in de deterministische kandidatenset; embeddings vinden 0 extra paren. Alle runs met embeddings liggen onder de baseline (recall 0,9696 tegen 0,9755), bij 120 à 140 s tegenover 7 s.
- **Zonder EAN en leveranciersnummer helpen embeddings wel**: recall 0,876 → 0,915 (alleen kandidaten) tot 0,922 (gewicht 0,1), met 0 foute automatische koppelingen.
- **Gevonden en gerepareerd:** een stille terugval die mijn eerste vier runs ongemerkt tot de baseline maakte, een HNSW-zoekopdracht die door oudere uploads van dezelfde gebruiker werd opgevuld, een judge die bij één mislukte batch alle advies verloor, en een metriekbestand zonder herkomst.
- **De laatste code is niet op volledige KTG-schaal gemeten.** Je vroeg me de rest van de metingen over te slaan. Zie "Niet gedaan".

## Wat ik controleerde, en het oordeel

| # | Vraag | Oordeel |
| --- | --- | --- |
| 1 | Perplexity-request en -response | Klopt. Endpoint `/v1/embeddings` accepteert `pplx-embed-v2-context-0.6b`; `input_type` is verplicht voor v2; `base64_int8` is één getekende byte per dimensie; 1024 is de enige dimensie van dit model; maximaal 512 teksten per request (de code gebruikt 500). |
| 1 | Query tegenover document | Klopt: oud = `query`, BC = `document`. Live bevestigd: dezelfde tekst geeft als query↔document cosinus 0,77, dus `input_type` wordt echt toegepast. De cache-hash bevat de kant. |
| 1 | Decodering, normalisatie, volgorde | Klopt: 1024 bytes → `Int8Array` → L2-genormaliseerd (norm 1,0000 live gemeten). Antwoord wordt op `index` gesorteerd; getest met een omgekeerd antwoord. Foute lengte, nulvector, fout aantal vectoren en een 401 (zonder herhaling) falen duidelijk. |
| 2 | Migratie 0005/0006 | Klopt: `vector(1024)`, cache leeggemaakt vóór de typewijziging, HNSW opnieuw aangemaakt, snapshot en journal consistent met `schema.ts`, 7 migraties toegepast. Cache: 32.600 BC + 10.203 oud, allemaal 1024 dimensies. |
| 2 | Modelscoping en eigenaar | Klopt: primaire sleutel `(owner_id, model, content_hash)`, elke query filtert op eigenaar en model, `ON CONFLICT DO NOTHING`. Alle SQL is geparametriseerd. |
| 2 | HNSW-query | `EXPLAIN` toont de partiële index `... WHERE side = 'bc'`, en elke query geeft 30 resultaten, ook als een tweede eigenaar dezelfde index deelt. Dat komt doordat pgvector 1.0.0 standaard `hnsw.iterative_scan = strict_order` gebruikt. **Maar:** zie bevinding 3 (verouderde uploads). |
| 4 | DeepSeek alleen adviserend | Klopt. `judge_advice` wordt alleen in `judge.ts` gezet en alleen getoond in `ReviewPanel`; geen beslislogica leest het. Een `match` op een kandidaat met veto of op een niet-aangeboden `bc_no` wordt `twijfel`. Zonder sleutel gebeurt er niets. `deepseek-flash` is live bevestigd als geldig model (HTTP 200, JSON-modus werkt). |
| 6 | Typechecks | `api`, `web` en `db` zijn schoon. 71 tests slagen (49 bestaande, 22 nieuw). `web` bouwt. |

## Metriekvergelijking

KTG: 10.570 oud tegen 33.368 BC. Precision van `exists` is in **alle** runs 1,0000 met 0 foute automatische koppelingen. Pik&Trik is in alle runs 40/40 bovenaan, 0 fout, 0 vals `exists`, 48,3% review.

**Met alle sleutels (EAN, leveranciersnummer, gewicht, prijs):**

| Run | Recall | Review | exists / doubt / new | Tijd |
| --- | --- | --- | --- | --- |
| Baseline, geen embeddings | **0,9755** | **0,378** | 5646 / 3995 / 929 | 7 s |
| Embeddings, gewicht 0 (alleen kandidaten) | 0,9696 | 0,3845 | 5646 / 4064 / 860 | 140 s |
| Embeddings, gewicht 0,02 (huidige `config.ts`) | 0,9696 | 0,388 | 5637 / 4101 / 832 | 136 s |
| Embeddings, gewicht 0,1 (stond in `last_metrics.json`) | 0,9696 | 0,4063 | 5538 / 4295 / 737 | 120 s |

De door jullie gemelde run (0,9696 / 0,4063) is exact reproduceerbaar. De regressie bestaat al bij gewicht 0: de uitbreiding van de kandidatenset zet 69 echt nieuwe artikelen om van `new` naar `doubt` en verliest 43 paren doordat een semantisch lijkend zusterartikel het juiste artikel verdringt (vooral paren met verschillend EAN).

**Zonder EAN en leveranciersnummer (de situatie waarvoor embeddings bedoeld zijn):**

| Run | Recall | Review | exists |
| --- | --- | --- | --- |
| Baseline | 0,876 | 0,9777 | 233 |
| Embeddings, gewicht 0 | 0,9152 | 0,9777 | 233 |
| Embeddings, gewicht 0,02 | 0,9179 | 0,9777 | 233 |
| Embeddings, gewicht 0,1 | **0,9223** | 0,9788 | 221 |

Het review-aandeel blijft ~98%: zonder EAN mag een afgekapte BC-omschrijving nooit automatisch. Embeddings verbeteren dus de volgorde van kandidaten, niet de automatische afhandeling.

**Kandidaatselectie op KTG (7.274 oude artikelen met een juiste tegenhanger):**

| | Juiste artikel in kandidatenset |
| --- | --- |
| Deterministisch (EAN, leveranciersnummer, tekst) | 99,96% |
| HNSW top-30 | 68,22% |
| Samen | 99,96% (0 paren alleen via embeddings) |

**Cosinus (query↔document):** juiste paren mediaan 0,62 (p10 0,56 / p90 0,68), willekeurige paren mediaan 0,43 (p90 0,49). Ze zijn te scheiden, maar de absolute waarden zijn laag.

## Bevindingen

**1. Embeddings hebben op KTG geen meerwaarde en een kleine kostprijs (middel).** Zie de tabellen. *Aanpassing:* semantische buren worden alleen nog als kandidaat toegevoegd als geen harde sleutel (EAN of leveranciersnummer) al een kandidaat noemt (`candidates.ts`). Dit moet de KTG-regressie grotendeels wegnemen en de winst zonder sleutels intact laten (die artikelen hebben nooit een sleutelhit). **Niet gemeten op volledige schaal**; de unittest dekt de regel.

**2. Stille terugval op de deterministische matching (hoog voor de betrouwbaarheid van metingen).** Bij een fout in de embeddingstap logde `engine.ts` alleen met `console.warn` en ging door. Mijn eerste vier embeddingruns gaven daardoor exact de baseline (de DB-verbinding viel weg), terwijl het rapport "embeddings: true" meldde. De oorzaak was omgeving: `localhost` wordt door Node 24 eerst als `::1` geprobeerd, en het Docker-poortrelais `wslrelay` liet elke verbinding vallen; via `127.0.0.1` werkt alles. *Aanpassing:* `matchArticles` kent `embeddingsRequired` (gebruikt door `measure.ts`: een fout stopt de meting) en `onWarning`; een run bewaart waarschuwingen, `GET /runs/:id` geeft ze terug als `warnings`, de UI toont ze boven de resultaten, en ze staan in `docs/CONTRACT.md`. Ook "embeddings aan maar geen sleutel" geeft nu een waarschuwing.

**3. HNSW-zoekopdracht werd opgevuld door oudere uploads (middel).** De cache bevat alle BC-vectoren die een gebruiker ooit embedde; de query filterde niet op de huidige upload. Gemeten met een tweede, even grote upload: gemiddeld maar **15,1 van de 30** buren hoorde bij de huidige upload (minimaal 6). *Aanpassing:* `nearestBcCandidates` krijgt de hashes van de huidige BC-upload en beperkt zich daartoe, maar alleen als de cache méér BC-vectoren van deze gebruiker bevat dan de upload. Met de aanpassing: 30,0 van 30. Een eerste versie met `IN (subselect)` was onbruikbaar traag (een statement >6 minuten); die is vervangen door `= ANY(string_to_array(...))`, gemeten op 16,8 ms per query op 32.600 hashes. Het snelle pad (één upload in de cache) is ongewijzigd.

**4. DeepSeek: fouten en tijd (middel).** In de worktree stond al dat een DeepSeek-fout de run niet laat falen, met een time-out van 60 s. Eén mislukte batch brak daarbij nog steeds de rest af. *Aanpassing:* elke batch wordt apart geprobeerd, het geslaagde advies blijft staan, en na afloop volgt één foutmelding die als waarschuwing bij de run komt. Test: 7 gevallen. *Open:* het advies loopt sequentieel in batches van 25 vóór de run op `done` gaat. Bij ruim 4.000 twijfelartikelen is dat 160+ aanvragen; de gebruiker ziet intussen 99%.

**5. `last_metrics.json` had geen herkomst (middel).** `config.ts` (gewicht 0,02, gewijzigd 13:51) en het bestand (run met gewicht 0,1, 13:49) spraken elkaar tegen en dat was niet te zien. *Aanpassing:* `measure.ts` schrijft nu een `run`-blok met tijdstip, embeddings aan/uit, model, gewichten en drempels. Schakelaars: `MEASURE_EMBEDDINGS=0`, `MEASURE_EMBEDDING_WEIGHT`, `MEASURE_OUT`, `MEASURE_WITHOUT_KEYS=1`. **Het bestand zelf heb ik niet opnieuw gegenereerd**; het hoort bij de oude code (gewicht 0,1, zonder kandidaatregel). Regenereer het met de nieuwe code (zie aanbevelingen).

**6. De ruwe cosinus is ongekalibreerd (laag).** Een identiek artikel haalt als query↔document maar ±0,75 (juiste paren in KTG mediaan 0,62). Als scorecomponent met gewicht 0,1 drukt dat juiste paren onder de `exists`-drempel van 0,9 (exists 5646 → 5538). De reden "Omschrijving semantisch vergelijkbaar" wacht op cosinus ≥ 0,9 en **kwam in 0 van 7.274 juiste paren voor**: dode code. Niet aangepast; dat is een keuze (herschalen of weglaten).

**7. De bakregel voor leveranciersnummer is niet getest (laag).** `bucketOf` geeft `exists` bij `vendorArticleEqual && !eanConflict`, zonder de `unclear`- en tekstdrempels. Op KTG klopt het leveranciersnummer in 7.263 van 7.265 gevallen en is de uitkomst 0 fout. Maar geen enkele test raakt deze regel, en ERP-BE heeft dubbele nummers (`KAL8920769` bij twee artikelen).

**8. Documentatie loopt achter (laag, ongewijzigd).** `CLAUDE.md` en de ongetrackte `AGENTS.md` zeggen nog "geen Docker, geen Postgres, lokaal met SQLite" en verwijzen naar de oude `web/`; `AGENTS.md` noemt `.Codex/skills`. `docs/PLAN.md` heeft nog SQLite-regels (r. 67, 114) en OpenAI-risico's. `README.md` beschrijft de Python-API met `MOCK=1`. `.env.example` bevat ongebruikte `OPENAI_API_KEY` en `MOCK`. `docs/MATCHING-NOTES.md` sectie 5 hoort bij een oudere stand. Dit zijn instructiebestanden; die laat ik aan jullie.

**9. Pik&Trik is een zwakke maatstaf (laag).** 60 handgemaakte artikelen, 40 paren, zonder README over herkomst; alle 40 staan ook zonder embeddings bovenaan. Het bewijst dus niets over embeddings.

**10. Overig (laag).** Elke run stuurt artikelomschrijvingen naar Perplexity en (met sleutel) DeepSeek, zonder toestemming per project en zonder bovengrens op het aantal te embedden artikelen; nu synthetisch, vóór echte klantdata een beslissing waard. `pgvector/pgvector:pg17` is een zwevende tag en het gedrag van de gefilterde HNSW-zoekopdracht hangt af van de iteratieve-scan-standaard van 1.0.0. Tijdens de HNSW-fase staat de voortgang minutenlang stil op ±32%. `decodeEmbedding` controleert de `index`-waarden niet op uniciteit. `article.ts` gebruikt `toLocaleLowerCase` (taalafhankelijk) voor het leveranciersnummer.

## Uitgevoerde controles

- Lezen: `AGENTS.md`, `docs/PLAN.md`, `CONTRACT.md`, de skills `artikelmatching`, `meting` en `clean-code`, alle diffs, migraties en snapshots.
- Officiële Perplexity-referentie (endpoints, modellen, `input_type`, `encoding_format`, `dimensions`, limieten).
- Live, met synthetische artikelen: Perplexity (echte codepad: dimensies, norm, query↔document) en DeepSeek (modelnaam, JSON-contract).
- Database: pgvector-versie, migraties, cache-inhoud, `EXPLAIN ANALYZE` van de productiequery, aantal resultaten bij twee eigenaren in een tijdelijke tabel, scope-test met een wegwerpeigenaar (opgeruimd, 0 rijen over).
- Metingen: baseline, drie gewichten met embeddings, vier runs zonder harde sleutels, kandidaat-recall en cosinusverdeling.
- `pnpm` typechecks (`api`, `web`, `db`), 71 tests, `web`-build.

## Niet gedaan

- De drie gated-runs (kandidaatregel plus upload-scope) op volledige KTG zijn **afgebroken**: de eerste liep vast op de trage query, en je vroeg daarna de rest over te slaan. De uitkomst van bevinding 1 is dus een verwachting, geen meting.
- De snelheid van het snelle pad na de laatste wijziging is niet op volledige schaal gemeten (wel de scoped variant: 16,8 ms per query).
- `last_metrics.json` en `config.ts` zijn niet gewijzigd. Het gewicht staat op 0,02: bij 0,1 was de regressie het grootst en zonder sleutels is het verschil klein (0,918 tegen 0,922).

## Aanbevelingen

1. **Regenereer en vergelijk** (met `127.0.0.1` in `DATABASE_URL`): `pnpm --filter @app/api measure`, en een keer met `MEASURE_EMBEDDINGS=0`. Verwacht met de kandidatenregel een KTG-recall dichter bij 0,9755; meet het, want dat is niet bewezen. Het bestand bevat nu een `run`-blok.
2. **Zet `DATABASE_URL` op `127.0.0.1`** in `.env` en `.env.example`. Via `localhost` valt de verbinding hier weg, en de API gaf dan een 500 bij het inloggen.
3. **Beslis over embeddings als standaard.** Op data mét sleutels kosten ze tijd en een beetje recall; op data zonder sleutels geven ze +4 punt recall. Overweeg `MATCHING_EMBEDDINGS_ENABLED` alleen aan te zetten als de kolomkoppeling geen EAN en geen leveranciersnummer heeft.
4. **Kalibreer de cosinus** (bijvoorbeeld afbeelden van 0,45 tot 0,70 op 0 tot 1) of verwijder de reden "semantisch vergelijkbaar"; herschaal pas daarna het gewicht.
5. **Draai DeepSeek-advies na `done`** (op de achtergrond, met een eigen voortgangsveld), met een maximum aantal artikelen.
6. **Test de bakregel voor leveranciersnummer**, inclusief twee BC-artikelen met hetzelfde nummer.
7. **Werk `CLAUDE.md`, `AGENTS.md` (of verwijder de kopie), `README.md`, `PLAN.md` en `.env.example` bij** naar Postgres/pgvector, `make dev` en de TS-API. Leg in een README bij `data/Pik&Trik` vast dat de data synthetisch is.
8. **Pin de pgvector-image** en zet `hnsw.iterative_scan` expliciet; begrens het aantal te embedden artikelen per run.

## Gewijzigde bestanden

Nieuw: `apps/api/src/matching/embeddings.test.ts`, `judge.test.ts`, `candidates.test.ts`, `docs/CLAUDE-VALIDATION.md`.

Gewijzigd: `apps/api/src/matching/engine.ts` (`embeddingsRequired`, `onWarning`), `candidates.ts` (semantische kandidaten alleen zonder sleutelhit), `embedding-store.ts` (upload-scope), `embeddings.ts` (geeft BC-hashes door), `judge.ts` (per batch), `run.ts` (waarschuwingen), `routes.ts` (`warnings` in de status), `apps/api/scripts/measure.ts` (schakelaars en `run`-blok), `apps/web/src/matching/queries.ts`, `RunPage.tsx`, `ResultsView.tsx` (waarschuwingen tonen), `docs/CONTRACT.md` (`warnings`).
