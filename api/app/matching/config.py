"""Gewichten en drempels. De logica leest alleen hieruit."""

# Gewogen mix; een onderdeel dat niet te bepalen is (geen EAN, geen verpakking) valt weg en de rest schaalt mee.
WEIGHTS = {"ean": 0.50, "pack": 0.15, "text": 0.35}
TEXT_MIX = {"coverage": 0.6, "fuzzy": 0.4}  # aandeel van tokendekking en rapidfuzz in de tekstscore

# Buckets
EXISTS_MIN_SCORE = 0.90        # onder deze score nooit "exists"
EXISTS_EAN_MIN_TEXT = 0.55     # EAN gelijk, maar de tekst moet er minstens een beetje bij passen
EXISTS_TEXT_ONLY_MIN = 0.93    # zonder EAN-bewijs moet de tekst zelf sterk zijn
NEW_BELOW = 0.45               # beste kandidaat onder deze score: geen geloofwaardige kandidaat
VETO_CAP = 0.89                # een kandidaat met veto komt nooit boven de exists-drempel uit
TRUNCATED_NEEDS_EAN = True     # een afgekorte BC-omschrijving bewijst zonder EAN te weinig

# Kandidaten
TOP_K = 5
PRESELECT = 40                 # aantal kandidaten uit de index dat rapidfuzz nog herordent
ROUTE_KEYS = 6                 # zoveel zeldzaamste sleutels van een oud artikel gebruiken we voor de index
MAX_POSTING = 2500             # sleutels die in meer BC-artikelen voorkomen, helpen niet bij het zoeken

# Afgekorte omschrijvingen: heeft dit aandeel van de artikelen exact de maximumlengte, dan is die lengte een afkapgrens.
TRUNCATION_SHARE = 0.02
# Een woord dat zo vaak als laatste woord voorkomt, is een merk.
BRAND_MIN_FREQ = 15
BRAND_MIN_LEN = 4

VARIANT_WORDS = frozenset({
    "zero", "light", "lite", "max", "diet", "classic", "original", "sugarfree", "decaf", "bio",
    "basic", "pro", "plus", "eco", "premium", "compact", "standaard", "comfort", "ultra",
})

# Verpakkingstypes: synoniem -> vaste naam.
PACKAGING = {
    "blik": "blik", "blikje": "blik", "blikken": "blik", "can": "blik",
    "fles": "fles", "flesje": "fles", "pet": "fles",
    "tray": "tray", "krat": "krat", "doos": "doos", "ds": "doos", "box": "doos",
    "rol": "rol", "zak": "zak", "emmer": "emmer", "set": "set", "pak": "pak",
}

# Woorden en eenheden uniform maken.
SYNONYMS = {"ltr": "l", "liter": "l", "mtr": "m", "meter": "m", "stuks": "stuk", "st": "stuk", "pcs": "stuk",
            "gram": "g", "gr": "g"}
UNITS = {"st": "ST", "stuk": "ST", "stuks": "ST", "pce": "ST", "pc": "ST", "ea": "ST",
         "m": "M", "mtr": "M", "meter": "M", "ds": "DS", "doos": "DS", "set": "SET",
         "kg": "KG", "l": "L", "ltr": "L"}
