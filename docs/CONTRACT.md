# API-contract (Jonas en Charles)

Basis: `http://localhost:8000/api`. Met `MOCK=1` antwoordt de API uit `api/app/mock.json`, zodat Charles kan bouwen voordat de matching klaar is. Velden hieronder zijn het afgesproken formaat; wijzigen alleen samen.

| Endpoint | Doel | Antwoord |
| --- | --- | --- |
| `POST /upload?side=old\|bc` (multipart `file`) | Bestand inlezen | `{upload_id, filename, encoding, delimiter (";", "\t", ",", "|", "fixed" of null voor xlsx), rows, columns:[{name, samples:[3 strings], suggested_field}], report:{title_rows, page_lines, repeated_headers, total_rows, blank_rows, empty_columns, padded_rows, overflow_rows, mojibake_fixed}}` |
| `POST /uploads/{id}/reparse` `{encoding?, delimiter?, has_header?}` | Opnieuw inlezen als de detectie ernaast zit | zelfde als `/upload` |
| `GET /uploads/{id}/preview?limit=10` | Eerste rijen na het opschonen | `{names:[...], rows:[[...]]}` |
| `POST /runs` `{old_upload_id, bc_upload_id, column_map:{old:{veld:kolom}, bc:{veld:kolom}}}` | Matching starten | `{run_id}` |
| `GET /runs/{id}` | Voortgang | `{status:"running\|done\|failed", progress:0..1, counts:{exists, doubt, new}}` |
| `GET /runs/{id}/results?bucket=exists\|doubt\|new&offset&limit` | Resultaten | `{total, items:[Item]}` |
| `POST /runs/{id}/decide` `{old_key, decision:"confirm\|reject\|new\|undo", bc_no?}` | Beslissing opslaan of ongedaan maken. `confirm` zonder `bc_no` neemt de beste kandidaat. `reject` en `new` eindigen allebei in het bestand met nieuwe artikelen; `reject` onthoudt dat het paar fout is | `{ok:true}` |
| `POST /runs/{id}/bulk` `{bucket, min_score}` | Bulk bevestigen | `{affected}` |
| `GET /runs/{id}/export?kind=crosswalk\|new_items` | CSV-download | bestand |
| `GET /runs/{id}/metrics` | Meting | `{precision, recall, wrong_auto, review_share, seconds, tokens}` |

**Item**: `{old_key, old:{number, description, ean, unit}, bucket, score, explanation, decision|null, decision_bc_no|null, candidates:[{bc_no, description, ean, score, reasons:[string], vetoes:[string]}]}`

Standaardvelden voor de kolomkoppeling: `number`, `description`, `ean`, `unit`, `weight`, `category`, `vendor`.

**Exportbestanden** (CSV, `;`): `koppeltabel.csv` met `oud_nummer;bc_nummer;score` voor bevestigde paren; `nieuwe_artikelen.csv` met `oud_nummer;omschrijving;ean;eenheid` voor artikelen in de bak Nieuw of met beslissing `reject`/`new`.

**Mock:** met `MOCK=1` geeft `POST /runs` een run met 60 nepartikelen (24 bestaat al, 24 twijfel, 12 nieuw). Beslissingen blijven in het geheugen bewaard tot de server herstart.
