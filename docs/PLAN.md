# Hackathonplan Ferry: artikelmatching (Jonas en Charles)

Dec 12, 2026 · @Jonas Slenders

## Pitch en doel

Ferry koppelt artikelen uit een overgenomen vestiging automatisch aan het hoofd-ERP, met een zekerheidsscore per koppeling, zodat een consultant geen duizenden artikelnummers meer met de hand opzoekt.

Vandaag leveren we op:

- een werkende demo: twee artikelexports uploaden (bv. ERP-NL tegenover ERP-BE uit de KTG-dataset), kandidaten met score zien, bevestigen of als nieuw markeren, en een koppeltabel exporteren
- een meting tegen de antwoordsleutel: precision, recall en het aantal foute auto-koppelingen (doel: nul)
- een pitch van 3 minuten met het WILG- en Spuntini-verhaal als aanleiding

## Wat in #hackathon en #product staat

De harde randvoorwaarde: de code moet tijdens het event geschreven worden, dus Ferry's codebase is niet bruikbaar en alles wordt standalone opnieuw gebouwd.

**Event en regels (Slack, 9 en 11 dec)**

- Hun slogan is "van zero tot demo". Charles: bij hackathons moet al je code tijdens het event geschreven zijn. Jonas: het is een vibe-code-hackathon, dus Claude herbouwt de uploadflow.
- Deuren om 9:00 met ontbijt, spelregels om 9:30.
- Sponsors: exhibilty.ai en OpenAI, met ook Lovable-credits. De prijzenpot ging van €50.000 naar 75k. Iedereen krijgt minstens €400 aan waarde (OpenAI- en Lovable-credits, bonnen) en de beste teams delen €500 cash.
- Het event zit vol. Jonas heeft een ticket waar Charles' mailadres bij staat; Charles denkt dat aanmelden aan de deur kan. Check bij aankomst of jullie allebei geregistreerd zijn.
- Jurycriteria, deadline en pitchformaat staan nergens in Slack. Dat moet uit de spelregels van 9:30 komen (zie de open vragen onderaan het plan).

**Het idee in #hackathon (11 dec)**

- Idee: een migratietool om een legacy ERP aan te sluiten op een bestaand, vernieuwd ERP. Charles: "gewoon volledige migratie en al de rest is extra", "Ferry voor al bestaande ERP's".
- Features-thread: similarity-controle voor bestaande of niet-bestaande items, vendors en customers; een vaste structuur of format afdwingen voor alle items; manuele checks (accepteren, declinen, aanpassen); een "magische connector" (Charles).
- Flow volgens Jonas (9 dec): 1) export oude items uploaden, 2) export BC uploaden, 3) records embedden, 4) similarity berekenen, 5) dezelfde items niet meenemen, 6) onzekere laten bevestigen of afwijzen, 7) een importbestand maken met de nieuwe items.
- De aanleiding is Spuntini: een overgenomen vestiging draaide op een ander ERP met eigen artikelnummers, en per artikel moest je zoeken of het al bestond. Voorbeeld: A0001 "Coca cola zero blikje 6x33cl" (hoofd-ERP) is hetzelfde als P0131 "Coca cola zero blik 33clx6", maar "Coca cola zero 25clx6" bestaat nog niet.

**Waar jullie het over eens zijn en waar nog niet**

- Eens: eerst de kernflow met review, de rest zijn extra's. Charles: "we bouwen gewoon geheel Ferry na" met review en desnoods CI voor nieuwe files.
- Twijfel van Jonas: "is dit niet wat te gemakkelijk voor die hackathon, dit hebben we gevibed in 2 uur". Het antwoord in dit plan: de kernflow in 2 uur is de basis, de rest van de dag gaat naar meetbaarheid, rommelige data, review-UX en het connector-verhaal.
- Charles wil de adapters bouwen (Linkspan, "Generated-API-adapter en SQL-adapter", met sandbox en credentials, "magic anchor" of "fishhook") en Jonas de similarity-scoring. Dat is de takenverdeling in dit plan.
- Charles had ook zin in de mapping-UI uitbreiden met een merge-interface.

## Concept: artikelmatching met zekerheidsscore

De gebruiker uploadt de export van het oude of overgenomen ERP en de export van het doel-ERP (BC). Per oud artikel zoekt de tool de beste kandidaten in BC, geeft elke koppeling een score en sorteert het artikel in een van drie bakken. Een mens beslist; de tool schrijft nooit zelf iets in BC.

| Bak | Betekenis | Wat de gebruiker doet |
| --- | --- | --- |
| Bestaat al | Zelfde artikel gevonden met hoge zekerheid | Bulk bevestigen; het artikel wordt niet opnieuw aangemaakt |
| Twijfel | Kandidaten met middelmatige score of een veto | Zij-aan-zij vergelijken, kandidaat kiezen of afwijzen |
| Nieuw | Geen geloofwaardige kandidaat | Gaat mee in het importbestand voor BC |

**Uitvoer:** een koppeltabel (oud nummer naar BC-nummer, met score en beslisser) en een importbestand met alleen de nieuwe artikelen in BC-vorm.

**Hoe de score tot stand komt (geen embeddings alleen)**

1. Harde sleutel: EAN, genormaliseerd (voorloopnullen, spaties, apostrof, `.0`) en gecontroleerd op checksum. Een geldige EAN-match is bijna zeker.
2. Attributen uit de omschrijving: merk, variant, verpakking en inhoud per eenheid. "6x33cl" en "33clx6" worden allebei 6 × 33 cl.
3. Embeddings op de genormaliseerde tekst, meertalig (NL/FR/EN), voor de top-k kandidaten.
4. Fuzzy tekstscore als tegencontrole.
5. LLM-scheidsrechter, enkel in de grijze zone, met de attributen naast elkaar en een vaste uitkomst: match, geen match of twijfel, plus één zin uitleg.

**Vetoregels maken het veilig.** Verschilt de inhoud per eenheid (25 cl tegenover 33 cl), de verpakking (blik tegenover tray) of de variant (Zero tegenover gewone cola), dan is de koppeling nooit "bestaat al", hoe hoog de embeddingscore ook is. Dat is waarom "0 foute auto-koppelingen" haalbaar is en waarom het meer is dan een similarity-zoekopdracht.

**Wat het niet doet:** niet zelf in BC schrijven, geen koppelingen zonder dat een mens de bulkgoedkeuring geeft, en geen aannames over artikelen zonder kandidaat.

## Architectuur, stack en data

Een standalone repo, vandaag van nul gebouwd: een React-frontend, een kleine Python-API voor de matching en een SQLite-bestand voor beslissingen. Geen Ferry-code, geen Postgres nodig voor deze schaal.

| Laag | Keuze | Waarom |
| --- | --- | --- |
| Frontend | Vite + React + Tailwind, tabel met kolomfilters | Charles' sterkste stack, snel te bouwen |
| API en matching | Python (FastAPI), Polars voor inlezen, numpy voor cosine | Jonas' stack; 10 tot 30 duizend artikelen past in geheugen |
| Embeddings | Perplexity `pplx-embed-v2-context-0.6b`, 1024 dimensies, met pgvector-cache/HNSW | Batch-API; vectors per eigenaar en model opgeslagen |
| LLM-scheidsrechter | DeepSeek met gestructureerde uitvoer (aanbeveling + uitleg) | Alleen advies bij twijfel; verandert geen score, bak of beslissing |
| Opslag | PostgreSQL + pgvector voor embedding-cache; SQLite blijft het oorspronkelijke lokale plan | Vector-cache per eigenaar/model |
| Voortgang | Server-Sent Events of simpele polling | Live voortgangsbalk tijdens het matchen |
| Draaien | Lokaal op een laptop; reservevideo van de demo | Geen deploy-risico op het event |

**Contract tussen de sporen (eerste 30 minuten):** vijf JSON-endpoints (upload, run, results, decide, export). Charles bouwt tegen een mockbestand met het afgesproken formaat, Jonas vult het in.

**Data**

- KTG-dataset voor meting: `erp_nl/artikelen.txt` (UTF-16, tab, 10.570 artikelen) tegenover `erp_be/artikelen.csv` (cp1252, `;`, 33.368 artikelen, omschrijving afgekort op 30 tekens, prijs per 1/100/1000). Antwoordsleutel: `xref_artikelen.csv` (bronrecord naar golden\_id) en `valstrikken_dedup.csv`.
- Extra: `erp_wallonie/articles.csv` (ISO-8859-15, Franse omschrijvingen) als meertalige test.
- Voor de live demo: een kleine handgemaakte set in Spuntini-stijl (cola-varianten, 6x33cl tegenover 33clx6, 25 cl dat nog niet bestaat). Die genereer je tijdens het event, dan is er geen discussie over eerder werk.
- **Open punt:** mag de KTG-set mee, gezien "van zero tot demo"? Het is testdata en geen code, maar vraag het bij de spelregels. Zo niet, dan genereert Claude vandaag een kleinere set met een eigen antwoordsleutel.

**Meting (de slide die anderen niet hebben):** precision van "bestaat al", recall, aantal foute auto-koppelingen (doel nul), aandeel dat naar review gaat, looptijd en tokenkost per 1.000 artikelen. Een drempelslider toont het verband live.

## Jonas: AI-infra en matching

Volgorde = volgorde van bouwen. Elke stap eindigt met iets dat Charles al kan tonen.

- [ ] Contract en skeleton (30 min): de vijf endpoints met voorbeeldantwoorden in een `mock.json`, FastAPI-skelet, testdata klaarzetten. Charles heeft hiermee zijn eerste uur gedekt.
- [ ] Inlezen (30 min): CSV, TSV en XLSX met encodingdetectie (UTF-16, cp1252, ISO-8859-15), delimiterdetectie, titelregels en footers overslaan, alles als tekst lezen zodat voorloopnullen blijven.
- [ ] Kolomherkenning (30 min): per bestand de kolommen koppelen aan vaste velden (nummer, omschrijving, EAN, eenheid, gewicht, categorie, leverancier). Eerst op kolomnaam, daarna een LLM-call met een enum van velden plus `geen_match` voor wat overblijft.
- [ ] Normalisatie en attributen (45 min): EAN-normalizer met checksum, eenheden (ST, STUK, PCE), een regexparser voor verpakking en inhoud ("6x33cl", "33clx6", "6 x 0,33 L"), en een gebatchte LLM-extractie voor merk, variant, aantal, inhoud en verpakkingstype met gestructureerde uitvoer.
- [ ] Embeddings en kandidaten (30 min): tekst opbouwen uit de genormaliseerde attributen, in batches embedden, cachen op hash, top-5 per oud artikel met cosine in numpy.
- [ ] Score, vetoregels en bakken (30 min): gewogen score (EAN, attributen, embedding, fuzzy), vetoregels op inhoud, verpakking en variant, drempels in een configbestand.
- [ ] LLM-scheidsrechter (30 min): alleen de grijze zone, gebatcht en parallel, uitkomst `match | geen_match | twijfel` plus één zin uitleg, cache op paarhash.
- [ ] Meting (30 min): script dat tegen `xref_artikelen.csv` en `valstrikken_dedup.csv` precision, recall, foute auto-koppelingen, reviewpercentage, looptijd en tokenkost uitrekent, en een `/metrics`-endpoint voor Charles' slide.
- [ ] Export (20 min): koppeltabel (oud nummer, BC-nummer, score, beslisser) en importbestand met alleen de nieuwe artikelen in BC-velden (No., Description, Base Unit of Measure, GTIN).
- [ ] Tunen (rest van de tijd): drempels afstellen op KTG, de lijst met gemiste of foute paren naar een "false friends"-lijst voor de demo.

## Charles: full-stack en demo-ervaring

Charles bouwt alles wat de jury ziet. Hij werkt de eerste uren tegen `mock.json` en schakelt over zodra Jonas' endpoints live staan.

- [ ] Repo en skelet (30 min): Vite + React + Tailwind, routing, API-client met de vijf endpoints, mockmodus aan een vlag.
- [ ] Uploadscherm (45 min): twee dropzones ("oud ERP" en "BC"), bestandsvoorbeeld van de eerste rijen, kolomkoppeling die Jonas voorstelt en de gebruiker kan aanpassen, voortgangsbalk tijdens het matchen.
- [ ] Resultatenscherm (60 min): tabel met drie tabs (Bestaat al, Twijfel, Nieuw), score als gekleurde balk, sorteren en filteren op score, zoeken, teller per bak.
- [ ] Reviewscherm (60 min): twee kolommen naast elkaar met verschillen gemarkeerd (inhoud, verpakking, EAN), top-3 kandidaten klikbaar, knoppen Bevestigen, Afwijzen, Nieuw artikel, sneltoetsen (J/K, Y/N) en undo.
- [ ] Bulkactie (20 min): "Bevestig alles boven X" met een drempelslider en een voorbeeld van hoeveel artikelen dat raakt.
- [ ] Beslissingen opslaan (20 min): SQLite-tabel met beslisser, tijdstip en reden, zodat de export klopt en er een audit is.
- [ ] Exportscherm (30 min): download koppeltabel en BC-importbestand, voorbeeld van de eerste rijen, samenvatting (aantal bestaand, nieuw, handmatig beslist).
- [ ] Metingscherm (30 min): de cijfers van `/metrics` in een eenvoudig kaartenoverzicht, plus de drempelslider die live verandert wat auto, review en nieuw wordt.
- [ ] Polish (rest): lege toestanden, foutmeldingen bij kapotte bestanden, nette typografie, logo en kleur.

**Gedeeld:** de demo-data, het pitchverhaal en de reservevideo. Wie eerst klaar is, neemt het volgende uit de extra's.

## Tijdsplan en checkpoints

De uren hieronder gaan uit van bouwen van 10:00 tot 16:00. Pas ze aan zodra de spelregels van 9:30 de echte deadline noemen.

(Tijdsplan: zie het schema in de tabel "Checkpoints" hieronder; het diagram staat in de Claude-doc.)

**Checkpoints, met wat er dan moet werken**

- Check 1 (11:30): Charles toont upload en resultaten op `mock.json`, Jonas toont echte inlees- en normalisatiecijfers. Faalt dit, dan wordt het contract aangepast voordat er meer bovenop komt.
- Check 2 (13:30): de hele flow draait met echte data van upload tot export. Dit is het moment waarop je weet of de demo er komt.
- Freeze (14:30): geen nieuwe features meer, alleen bugs, drempels en de demo-data.
- Pitch (15:30): minstens twee keer volledig oefenen met de timer, met de reservevideo klaar.

**Regel:** loopt een spoor een uur achter, dan valt een extra weg, niet een checkpoint.

## Extra features: must, nice, wow

De jury ziet in drie minuten maar één of twee dingen echt. Kies dus weinig extra's en maak ze af, liever dan veel half.

**Must (zonder deze is het geen demo)**

| Feature | Wie | Waarom |
| --- | --- | --- |
| Upload van twee bestanden met encoding- en delimiterdetectie | Jonas, Charles | Echte ERP-exports zijn rommelig; dit moet vlekkeloos werken |
| Drie bakken met score en uitleg per koppeling | Jonas, Charles | Het hart van de demo |
| Reviewscherm zij-aan-zij met verschillen gemarkeerd | Charles | Hier voelt de jury dat een mens de baas blijft |
| Koppeltabel en BC-importbestand | Jonas | Het bewijs dat het resultaat bruikbaar is |
| Meting tegen de antwoordsleutel | Jonas | Het enige dat concurrenten niet hebben: cijfers |

**Nice (als de must op schema ligt, na Check 2)**

| Feature | Wie | Waarom |
| --- | --- | --- |
| Drempelslider met live effect op auto, review en nieuw | Charles | Maakt de afweging tussen snelheid en veiligheid tastbaar |
| "Bevestig alles boven X" met voorbeeld van het effect | Charles | Laat zien hoe 10.000 artikelen in minuten gaan |
| Sneltoetsen en undo in review | Charles | Reviewen voelt als Tinder voor artikelen |
| Waarom-zin per koppeling door de LLM | Jonas | Vertrouwen: elke beslissing is uitlegbaar |
| Leren van beslissingen: een afgewezen paar komt niet meer terug | Jonas | Toont dat de tool slimmer wordt tijdens het werk |
| Meertalig (NL/FR) met de Waalse set | Jonas | Past bij de Belgische praktijk |
| Mergeweergave: bij een bestaand artikel de velden naast elkaar en kiezen welke waarde wint (Charles' idee) | Charles | Verbindt matching met opschonen |

**Wow (kies er maximaal één voor de pitch)**

| Feature | Wie | Waarom het opvalt |
| --- | --- | --- |
| Kostenvergelijking: LLM per rij tegenover regels plus embeddings plus LLM voor de grijze zone, met tokens en euro's | Jonas | Beantwoordt de vraag die elke jury stelt: schaalt dit? |
| Drie bronnen tegelijk (ERP, webshop, Excel) naar één golden record | Beiden | Het datahub-verhaal, maar zwaar; alleen als alles anders klaar is |
| Klanten en leveranciers met dezelfde engine (de uitbreiding uit Slack) | Beiden | Laat zien dat het geen artikelspecifiek trucje is |
| Magische connector: een AI genereert een adapter voor een willekeurige bron, met sandbox en een goedkeurstap (de Linkspan-gedachte) | Charles | Visueel sterk, maar moeilijk te testen zonder echte bron; alleen als stretch, zoals Slack al zei |
| Valstrikken-modus: de tool toont zelf waarom "Zero" en "gewone" cola niet dezelfde zijn | Jonas | Een goed demo-moment met een duidelijke verhaallijn |

**Mijn advies:** neem van wow de kostenvergelijking en de valstrikken-modus. Ze kosten weinig, passen bij de meting en laten het verschil zien met een algemeen datahubplatform.

## Demo-script en pitch van 3 minuten

De pitch vertelt één verhaal: een echt probleem, een live oplossing en een cijfer dat het bewijst. De sprekers wisselen: Jonas voor het probleem en de meting, Charles voor de demo.

| Tijd | Wie | Wat |
| --- | --- | --- |
| 0:00 tot 0:30 | Jonas | Het probleem. Een groothandel neemt een bedrijf over dat op een ander ERP draait. Dezelfde cola staat er als "6x33cl" en als "33clx6". Wie dat met de hand uitzoekt, doet weken. Wie het blind kopieert, krijgt dubbele artikelen in BC. |
| 0:30 tot 1:45 | Charles | Live demo. Twee bestanden uploaden, de bakken verschijnen, "Coca cola zero 25cl" blijkt nieuw en de zero tegenover gewone cola wordt geweigerd. In het reviewscherm de verschillen laten zien, één bulkgoedkeuring, export. |
| 1:45 tot 2:30 | Jonas | De meting op een rommelige testset van tienduizenden artikelen: precision, recall en hoeveel foute auto-koppelingen. Daarna de kostenvergelijking: de LLM kijkt alleen naar de grijze zone. |
| 2:30 tot 3:00 | Beiden | Waarom dit werkt: regels en cijfers beslissen, de LLM adviseert, een mens bevestigt. Slotzin: dit is de eerste stap van Ferry, de migratie van elk ERP naar Business Central. |

**Zorg voor een reserve:** een opgenomen versie van de demo (twee minuten) op de laptop, voor als wifi of de API het laat afweten.

**Concurrentie: noem Peliqan zelf, voordat de jury het doet**

Peliqan is een algemeen dataplatform met veel connectoren en een mappinghulpmiddel. Het is een geloofwaardig alternatief voor dezelfde koper, maar de documentatie toont voor ERP-migratie alleen handmatig mappen, zonder artikelmatching, zekerheidsscore of beoordelingsstap. Dat is een lezing van marketingpagina's en documentatie, geen test.

- Zeg: "Dataplatformen zoals Peliqan verplaatsen data. Wij beslissen of een artikel al bestaat, met een bewijsbare foutmarge."
- Zeg niet: "er is geen concurrentie." De echte concurrent is de consultant met Excel en SQL.
- Als er ruimte is in de nice-fase: probeer de gratis proefperiode van Peliqan met een KTG-bestand en toon het verschil in één dia.

**Jurytaal, vraag het bij 9:30 na:** welke criteria wegen mee (technisch, impact, originaliteit, bruikbaarheid)? Pas de nadruk van de pitch daarop aan; de volgorde hierboven werkt voor elk van die vier.

## Risico's, fallback en open vragen

| Risico | Kans op schade | Voorkomen of opvangen |
| --- | --- | --- |
| Wifi of API valt uit tijdens de demo | Hoog | Lokaal draaien, embeddings en LLM-antwoorden cachen, reservevideo van twee minuten |
| Credits of ratelimiet van OpenAI raken op | Middel | Cache op hash, batchen, lokaal embeddingmodel als reserve |
| KTG-set blijkt niet toegestaan | Middel | Claude genereert vandaag een kleinere set met een eigen antwoordsleutel, in het eerste uur |
| Embeddings koppelen "Zero" en gewone cola | Hoog | Vetoregels op inhoud, verpakking en variant; valstrikkenset als test |
| De scoring is klaar maar de UI niet (of omgekeerd) | Middel | Contract in het eerste half uur en Check 1 om 11:30; Charles werkt op `mock.json` |
| Te veel ambitie (Linkspan, drie bronnen) | Hoog | Wow-features pas na Check 2 en maximaal één tegelijk |
| De jury vindt het te gewoon (Jonas' zorg uit Slack) | Middel | De meting en de kostenvergelijking maken er geen similarity-zoekopdracht van; vertel het verhaal van Spuntini en WILG |
| Slapeloosheid en reistijd (Leuven, vroeg weg) | Laag | Eten, pauzes, en om 15:30 stoppen met bouwen |

**Als het misloopt, in deze volgorde:** 1) review en export zonder LLM-arbiter, 2) alleen EAN plus attributen plus embeddings, 3) een vaste demo-set met opgeslagen resultaten. Een kleine flow die werkt wint van een grote die half werkt.

**Open vragen voor 9:30**

- Wat is de echte deadline en wat is het pitchformaat (tijd, live of opname, slides)?
- Welke jurycriteria tellen mee en hoe zwaar?
- Mag testdata uit een eerder project mee, of moet ook die vandaag gemaakt worden?
- Welke OpenAI-modellen en hoeveel credits krijgen jullie en wanneer?
- Mag Claude Code of Lovable gebruikt worden, en telt het aandeel eigen code mee?
- Zijn jullie allebei geregistreerd aan de deur?
- Wat mogen jullie niet tonen: klantnamen als WILG en Spuntini in de pitch? Gebruik alleen de verhalen zonder gevoelige details.
