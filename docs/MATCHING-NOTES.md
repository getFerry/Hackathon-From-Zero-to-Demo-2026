# Matching: notities en keuzes

Matching v1 (EAN, verpakking, tekst, vetoregels en embeddings) staat in `apps/api/src/matching/`, in TypeScript. Perplexity `pplx-embed-v2-context-0.6b` levert 1024-dimensionale vectors (query voor oud, document voor BC); PostgreSQL/pgvector cachet ze per eigenaar en haalt met HNSW semantische kandidaten op. DeepSeek is optioneel en geeft alleen advies bij twijfel; het verandert geen score, bak of beslissing. De oudere Python-versie blijft als referentie staan.

## 1. Wat er al was in apps/api (voor ik begon)

| Route | Wat |
| --- | --- |
| `GET/POST /api/auth/*` | better-auth (e-mail + wachtwoord, OTP), sessies in Postgres |
| `GET/POST/DELETE /api/projects`, `/api/projects/:id` | projecten, per gebruiker afgeschermd (404 voor andermans project) |
| `GET /health` | status |

Er was geen upload-, run- of matching-route en geen testframework. Het prompt noemt `packages/db`; dat staat in dit repo op `apps/shared/db` (schema: user, session, account, verification, projects, documents). Daar zit geen tabel voor uploads of runs.

Toegevoegd, achter dezelfde sessiecontrole als de projecten (`src/require-user.ts`): `POST /api/upload`, `POST /api/uploads/:id/reparse`, `GET /api/uploads/:id/preview`, `POST /api/runs`, `GET /api/runs/:id`, `GET /api/runs/:id/results`, `POST /api/runs/:id/decide`, `POST /api/runs/:id/bulk`, `GET /api/runs/:id/export`, `GET /api/runs/:id/metrics`. Formaat exact zoals `docs/CONTRACT.md`; er is niets aan het contract veranderd.

## 2. Keuzes

- **Runs en uploads in het geheugen, niet in de database.** Het schema laat het niet toe zonder `apps/shared/db` te wijzigen (dat mocht niet), en voor de demo volstaat het. Gevolg: na een herstart van de API zijn uploads en runs weg. Beslissingen horen later in een tabel (zie Charles' beslissingen/audit uit het plan).
- **Eigenaar per upload en run.** Net als bij projecten is andermans upload of run een 404.
- **Foutbody is `{ message }`** (zoals `ProblemDto` en de projectroutes), niet FastAPI's `detail`. Statuscodes zijn gelijk aan Python: 400 foute `side` of geen bestand, 404 onbekend, 422 onleesbaar bestand, foute kolomkoppeling, foute `decision`, `bucket` of `kind`.
- **Geen mock in de TS-API.** `MOCK=1` uit `.env.example` doet in `apps/api` niets; de mock leeft nog in `api/app/mock.py`.
- **Achtergrondrun zonder worker-thread.** Node heeft één event loop; de matching geeft elke 50 artikelen de loop terug (`setImmediate`), zodat `GET /runs/:id` blijft antwoorden. De volle KTG-run (10.570 tegen 33.368) duurt ongeveer 8 seconden.
- **Inlezen overgezet uit `ingest.py`.** Eigen delimited-parser (aanhalingstekens, regeleinden binnen een veld, oude Mac-regeleinden), geen CSV-dependency. `.xlsx` via `read-excel-file` (de enige nieuwe dependency; geen versie van iets anders veranderd). `cp850` (DOS-afdruklijsten) heeft `TextDecoder` niet; de tabel staat in `cp850.ts`.
- **Fuzzy score = Dice op bigrammen** van het voorvoegselvormige woordenset (elk woord op 3 letters, zodat "Vlo." en "Vloerverwarming" gelijk zijn). Geen bibliotheek in het project; rapidfuzz uit de Python-versie is niet nodig.
- **Tests met `node:test` via `tsx --test`** (`pnpm --filter @app/api test`). Ik installeerde eerst vitest, maar dat gaf pnpm een andere peer-set voor better-auth en haalde een tweede drizzle-orm binnen. Daarom weer verwijderd.
- **Antwoordsleutel herkend op overlap.** `buildTruth` kiest de bestanden in `xref_artikelen.csv` waarvan de bronsleutels voor minstens 90% overlappen met de nummers in de upload. Zo geeft `GET /runs/:id/metrics` precision, recall en wrong_auto voor de KTG-bestanden, en voor andere uploads `null` (met `review_share`, `seconds`, `tokens: 0`).
- **Een nummer kan bij twee artikelen horen.** ERP-BE heeft twee rijen met `ARTNR = KAL8920769` (twee verschillende artikelen). De sleutel bewaart daarom een lijst golden_ids per nummer. Zonder dat telde een juiste koppeling als fout.

## 3. Hoe het werkt

1. **Artikel:** EAN (`normalizeEan`, checksum), verpakking (`parsePack`), tokens (kleine letters, geen accenten, afkortingen met punt blijven herkenbaar als afkorting, eenheden en verpakkingswoorden uniform: "blikje" = "blik"), getallen met eenheid als één token, merk, variantwoorden, afgekapt ja/nee.
2. **Afkapgrens detecteren:** hebben minstens 20 artikelen (en 2%) exact de maximale lengte, en veel meer dan lengte+1, dan is dat een afkapgrens (BE: 30 tekens, NL: 60). Artikelen op die lengte zijn "afgekapt".
3. **Merk:** woorden die vaak (≥15) als laatste woord van een omschrijving staan, zonder variant-, verpakkings- en eenheidswoorden. Een afgekort merk ("Dur.") past soms op meer dan één merk: dan is het merk "onduidelijk".
4. **Kandidaten:** alle exacte EAN-treffers, plus via een index op woordvoorvoegsels (en verpakking) de 40 beste, herordend op de fuzzy score. Top 5 blijft over.
5. **Score (0 tot 1):** gewogen mix van EAN (0,5), verpakking (0,15) en tekst (0,35). Een onderdeel dat niet te bepalen is valt weg en de rest schaalt mee. Alle gewichten en drempels staan in `config.ts`.
6. **Vetoregels** (nooit "exists", score gedeckt op 0,89): inhoud per eenheid, aantal, verpakkingstype, variantwoord (light/zero/pro/plus...), eenheid, ander merk, ander getal, een woord dat aan één kant ontbreekt of extra is (ook korte woorden: "type A" tegen "type AC").
7. **Buckets:** `exists` bij score ≥ 0,90 zonder veto, en (EAN gelijk met tekst ≥ 0,55) of (tekst ≥ 0,93 én niet afgekapt/onduidelijk). `new` bij beste score < 0,45. Rest is `doubt`. Afgekapte of onduidelijke artikelen halen zonder gelijk EAN nooit `exists`.

## 4. Metingen (apps/api, `pnpm --filter @app/api measure`)

KTG: ERP-NL (10.570) als oud tegen ERP-BE (33.368) als BC. Alleen de eerste ronde in TS bestaat uit een volledige afstemming; de Python-rondes staan erbij omdat de lessen daaruit in de TS-versie zitten.

| Ronde | Wat | Precision exists | Foute auto | Recall | Naar review | Bakken (exists / doubt / new) | Tijd |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Py 1 | vetoregels op een eerste versie | 0,9994 | 1 | 0,9006 | 79,6% | 1656 / 8411 / 503 | 32 s |
| Py 2 | afkapgrens en afkortingen goed, merkenlijst zonder "plus" en "doos" | 0,9741 | 143 | 0,8786 | 37,9% | 5520 / 4011 / 1039 | 31 s |
| Py 3 | veto voor ontbrekende of extra woorden, afgekapt oud of BC zonder EAN nooit auto | 0,9975 | 12 | 0,8896 | 47,4% | 4800 / 5005 / 765 | 56 s |
| **TS 1** | overzetting, korte woorden streng vergelijken, onduidelijk merk, antwoordsleutel met meerdere golden_ids | **1,0000** | **0** | **0,9067** | **49,8%** | **4664 / 5267 / 639** | **8 s** |
| TS 2 (teruggedraaid) | afwijkend maar geldig EAN telt zwakker (0,4 in plaats van 0) | 1,0000 | 0 | 0,9089 | 55,9% | 4664 / 5903 / 3 | 8 s |

TS 2 geeft +0,2 punt recall maar leegt de bak "new" (3 van 3.296 echt nieuwe artikelen blijven over). Dat is de verkeerde ruil, dus teruggedraaid. De stopvoorwaarde (0 foute auto-koppelingen, precision > 99%) was na TS 1 gehaald; er is dus geen verdere ronde gedaan.

**Ground-truth optimalisatie (huidige versie):** de KTG-run gebruikt het leveranciersartikelnummer (`Artikelcode leverancier` ↔ `LEVARTNR`) als kandidaatsleutel, en gewicht en prijs als aanvullende zachte signalen. Gewicht wordt naar kg genormaliseerd; prijs wordt per eenheid vergeleken, met herkenning van factoren 100 en 1.000 als de export geen prijsfactor bevat. Op 10.570 tegen 33.368 artikelen: precision **1,0000**, **0** foute auto-koppelingen, recall **0,9755**, review **37,8%**, 5.646 / 3.995 / 929 in exists / doubt / new, in 8 s. Van 29 oude artikelen met een EAN dat alleen bij een ander BC-artikel voorkomt, zijn er 4 correct automatisch gematcht op basis van aanvullende gegevens; de ground truth bevestigt dat de gekozen BC-nummers juist zijn.

De aparte Pik&Trik-ground-truth bevat 40 bestaande koppelingen en 20 nieuwe artikelen. Alle **40/40 juiste kandidaten staan bovenaan**, precision is **1,0000**, er zijn **0** foute automatische koppelingen en **0** nieuwe artikelen worden automatisch als bestaand gemarkeerd. Deze kleine set is een gerichte regression benchmark voor dubbele EAN's, verpakkingsnotatie, prijsnotatie, eenheden en missende of vervormde EAN's. Beide metingen staan in `apps/api/scripts/last_metrics.json`.

Valstrikken: `valstrikken_dedup.csv` bevat alleen klanten en leveranciers (`C…`/`V…`-id's), geen enkele artikelrij. Daarom meet `measure.ts` twee artikelvalstrikken uit de antwoordsleutel zelf:

- 29 oude artikelen waarvan het EAN in BC voorkomt bij een ander artikel (zelfde EAN, andere golden_id): 4 in `exists`, alle 4 met een juiste gekozen tegenhanger volgens de antwoordsleutel; 0 foutief automatisch.
- 3.296 oude artikelen zonder enige juiste tegenhanger in BC: 0 in `exists`.

De Python-cijfers van ronde 3 (12 fout) tellen nog het duplicaat-ARTNR mee als fout; vergelijk de rondes dus niet een-op-een.

## 5. Waar zitten de gemiste paren (recall 90,7%, ongeveer 680 van 7.363)

Gegroepeerd op de toestand van het EAN aan beide kanten (volledige lijst en 10 voorbeelden per groep in `apps/api/scripts/last_metrics.json`):

| Aantal | Groep | Wat er aan de hand is |
| --- | --- | --- |
| 236 | geen EAN aan beide kanten, `doubt` | zusterartikelen met dezelfde zichtbare tekst; het verschil zit in de afgekapte staart (aantal, merk, uitvoering) |
| 114 | EAN geldig aan beide kanten maar verschillend, `new` | juiste tegenhanger heeft een ander EAN; score blijft onder 0,45 |
| 87 + 69 + 38 + 31 | één EAN onleesbaar (wetenschappelijk of ongeldig), `doubt` | alleen tekst; afgekapt dus nooit automatisch |
| 67 | beide EAN's geldig, `doubt` | verschillend EAN of zuster met dezelfde tekst bovenaan |

Voorbeelden uit de grootste groep (oud, juiste BC, wat bovenaan kwam):

1. `10308 Buisklem met rubber Ø15mm M8/10 doos 100 Plus Plasttherm` | juist `000958 BUI. MET RUB. Ø15MM M8/10 DOOS` | top `000952 Bui. met rub. Ø15mm M8/10 doos`
2. `10811 Metaalboor HSS Ø6mm HSS-Co set 10 Compact Ohmfix` | juist `002499 Met. HSS Ø6mm HSS. set 10 Com.` | top `000275 MET. HSS Ø6MM HSS. SET 10 COM.`
3. `11284 Montagerail zonnepanelen lengte 4,2m RVS versterkt Basic Opt` | juist `004080 MON. ZON. LEN. 4,2M RVS VER. B` | top `003252 Mon. zon. len. 4,2m RVS ver. B`
4. `11287 Nylon plug Ø10mm zonder kraag doos 250 Plus Opticore` | juist `004084 NYL. PLUG Ø10MM ZON. KRA. DOOS` | top `000887 Nyl. plug Ø10mm zon. kra. doos`
5. `11402 LED-paneel 30x120cm 24W 3000K opbouw Eco Calcore` | juist `004457 LED. 30X120CM 24W 3000K OPB. E` | top `005559 LED. 30X120CM 24W 3000K OPB. P`
6. `11416 Dompelpomp vuil water 900W zonder vlotter 230V Compact Lumfi` | juist `004497 DOM. VUIL WAT. 900W ZON. VLO.` | top `001056 DOM. VUIL WAT. 900W VRI. 230V`
7. `11417 Dompelpomp vuil water 900W zonder vlotter 230V Compact Lumfi` | juist `004497 DOM. VUIL WAT. 900W ZON. VLO.` | top `001056 DOM. VUIL WAT. 900W VRI. 230V`
8. `11977 Gascondensatieketel 24kW combi + boiler 100L ERP A+ Kalmax` | juist `006204 GAS. 24KW COM. + BOI. 100L ERP` | top `000253 GAS. 24KW COM. + BOI. 100L ERP`
9. `12097 Indirecte boiler 500L liggend emaille Premium Rainwat` | juist `006614 IND. BOI. 500L LIG. EMA. PRE.` | top `007010 Ind. boi. 500L lig. ema. Rai.`
10. `12132 Montagerail zonnepanelen lengte 2,1m RVS standaard Plus Sola` | juist `006730 MON. ZON. LEN. 2,1M RVS STA. P` | top `002527 Mon. zon. len. 2,1m RVS sta. P`

Bij 1, 3, 4, 8, 10 is de tekst in beide BC-artikelen identiek of bijna: de omschrijving bevat het verschil niet meer. Dat lost een embedding op diezelfde tekst ook niet op.

## 6. Volgende stappen

1. **Leveranciersartikelnummer als kandidaatsleutel en bewijs is geïmplementeerd.** `vendor_article` is toegevoegd aan de kolomkoppeling en wordt automatisch herkend voor de KTG-exports. Een gelijke waarde brengt kandidaten naar voren; tegenstrijdige inhoud of eenheid blijft een veto. Een verschillend leveranciersartikelnummer veto't ook een gelijke EAN. De gemeten KTG-recall steeg van 90,7% naar 97,5%, met 0 foutieve automatische koppelingen.
2. **Gewicht en prijs als aanvullend bewijs zijn geïmplementeerd.** Gewicht wordt van gram of kilogram naar kg gebracht. Prijzen worden met de prijsfactor omgerekend, of met factoren 100/1.000 vergeleken als de export die factor niet bevat. Beide signalen beïnvloeden de score licht en geven geen veto.
3. **Perplexity embeddings en pgvector zijn geïmplementeerd.** `pplx-embed-v2-context-0.6b` embedt merk, genormaliseerde omschrijving en attributen in 1024 dimensies; oude artikelen gaan als query en BC-artikelen als document. Perplexity stuurt int8-vectors, die genormaliseerd in pgvector worden opgeslagen. De cache is per eigenaar en model; een HNSW-index zoekt per oud artikel 30 semantische BC-kandidaten. Ze vullen de deterministische kandidaatsset aan en cosine is een licht extra signaal. De API batcht requests en hergebruikt de cache; embeddings beslissen nooit alleen en veto's blijven leidend.
4. **DeepSeek is optioneel als scheidsrechter voor twijfel.** Wanneer `DEEPSEEK_API_KEY` is ingesteld, geeft het model advies bij `doubt`-artikelen. Dit advies wordt aan de review getoond, maar verandert geen score, bak of beslissing; de gebruiker beslist. Zonder sleutel draait de pipeline gewoon door.
5. **Beslissingen in de database** zodra er een tabel voor runs en beslissingen is; `Run` in `run.ts` heeft er al een duidelijke grens voor.

## 7. Gezien tijdens het werk

- `apps/api/package.json` stond eerst op `drizzle-orm ^0.36.4` en later op `^0.45.2`, terwijl `apps/shared/db` op `^0.36.0` staat. Met twee kopieën geeft `tsc` 12 fouten in `src/projects.ts` en `src/seed.ts`. Dat komt niet van de matching (die bestanden zijn niet van mij); op één versie zetten lost het op.
- De routetests draaien met een vervangende sessiecontrole. De echte aanmeldflow is later doorlopen in de browser (zie sectie 8): de routes geven zonder sessie 401 en met een sessie werkt alles.

## 8. Frontend (apps/web/src/matching/)

De matchingschermen uit de oude `web/` zijn overgezet naar `apps/web`, onder een project: `/projects/:id/matching` (bestanden en kolommen) en `/projects/:id/matching/:runId` (voortgang, drie bakken, review, bulk, export). De ingang is een sectie "Artikelmatching" op de projectpagina.

- **Design system.** Alleen `@app/ui`-componenten en tokens (`Button`, `Card`, `Chip`, `Tabs`, `Table`, `Select`, `Alert`, `EmptyFallback`, `Spinner`, `useToast`), geen eigen kleuren. Tekstmaten volgen die van het design system zelf (`text-[13px]`, `text-[12px]`); dat zijn dezelfde arbitraire waarden die `@app/ui` gebruikt.
- **Structuur volgens de skills.** Eén publiek component per bestand, leaf-componenten krijgen alleen props, alle API-calls en hooks staan in `queries.ts`, labels in totale `Record`-maps in `labels.ts`, afgeleide waarden in de render. Het enige effect-gebruik is data ophalen, sneltoetsen en een rij in beeld scrollen.
- **Geen SWR.** De oude `web/` gebruikte SWR; `apps/web` heeft het niet en volgt het patroon van `projects/queries.ts`. `useQuery` in `queries.ts` ververst na een beslissing (`version`) zonder de lijst te laten knipperen, en pollt de voortgang zolang de run loopt.
- **Taal.** De matchingschermen zijn Nederlands (skill `review-ux`, en de redenen en vetoes uit de API zijn Nederlands); de rest van de app is nu Engels.
- **Aangepast in bestaande bestanden:** `lib/api.ts` stuurt een `FormData`-body ongewijzigd door (voor de upload), `App.tsx` heeft twee routes, `ProjectPage.tsx` heeft de sectie met de startknop.
- **Sneltoetsen:** J/K (of pijltjes), Y bevestigen, N afwijzen, X nieuw artikel, Z ongedaan maken, 1 2 3 kandidaat.
- **Bulkvoorbeeld.** De lijst haalt de eerste 1000 per bak op. Bij "Bestaat al" (4.664) toont de balk daarom "Bevestig minstens N artikel(en)" met een uitleg; de server bevestigt wel alles boven de drempel. Een exact aantal vraagt een extra veld in het contract (aantal boven drempel) en is niet gedaan.
- **Runs verdwijnen bij een herstart** (zie sectie 2); de runpagina zegt dat dan in gewone taal.

Gecontroleerd in de browser tegen de echte stack (Postgres, API, Vite) met de KTG-bestanden: beide uploads worden goed ingelezen (inclusief opschoonrapport), de kolommen worden herkend, de run toont voortgang en daarna precision 100%, recall 91%, 0 foute auto-koppelingen, 50% review, 9 s (gelijk aan `measure.ts`), en Y, K en Z werken. Niet in de browser geprobeerd: de bulkbevestiging zelf, de downloads, en `reparse` met een andere tekenset (beide hebben API-tests).

## 9. Embeddings en DeepSeek: validatie

De validatie van de Perplexity-embeddings, de pgvector-cache en het DeepSeek-advies staat in [`CLAUDE-VALIDATION.md`](CLAUDE-VALIDATION.md), met de vergelijking tegen de baseline zonder embeddings. Kort: op KTG met alle sleutels zijn embeddings iets slechter dan de baseline (recall 0,9696 tegen 0,9755), zonder EAN en leveranciersnummer zijn ze beter (0,915 tot 0,922 tegen 0,876). Sectie 5 hierboven beschrijft de stand van ronde TS 1 en is verouderd.
