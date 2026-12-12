# KTG-testdata (synthetisch)

Kopie van de artikelbestanden uit de KTG-dataset van Ferry. Alles is synthetisch; geen klantdata.

| Map | Inhoud |
| --- | --- |
| `bronnen/erp_be/artikelen.csv` | ERP-BE: 33.368 artikelen, cp1252, `;`, omschrijving afgekort op 30 tekens, prijs per 1/100/1000 |
| `bronnen/erp_nl/artikelen.txt` | ERP-NL: 10.570 artikelen, UTF-16-LE, tab |
| `bronnen/erp_wallonie/articles.csv` | ERP-Wallonie: 5.434 artikelen, ISO-8859-15, Franse omschrijvingen |
| `bronnen/webshop/products.csv` | Webshop: 5.132 producten, EAN in wetenschappelijke notatie, HTML in omschrijvingen |
| `target_bc/` | Item-categorieen en eenheden van BC |
| `antwoordsleutel/xref_artikelen.csv` | Bronrecord naar golden_id: de waarheid voor de meting |
| `antwoordsleutel/valstrikken_dedup.csv` | Gemene paren (zelfde EAN op twee artikelen, bijna-gelijke varianten) |
| `antwoordsleutel/golden_artikelen.csv` | De 38.432 golden artikelen |
| `antwoordsleutel/waarde_mappings.csv` | Waardemappings (eenheden, categorieen) |

Gebruik voor de demo bijvoorbeeld ERP-NL als "oud ERP" en ERP-BE als "BC". Niet in de repo: `defect_log.csv` (8,7 MB) en de overige bronnen.
