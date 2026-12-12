// Cleaning text and cutting it into tokens. An abbreviated word ("Vlo.") stays recognisable as an abbreviation.

import * as config from "./config";
import { stripPack } from "./normalize";

export type Token = { stem: string; abbr: boolean };

const SUPERSCRIPTS = /[²³¹]/g;
const NUMBER_UNIT_GAP = /(\d)\s+(mm|cm|m|v|a|w|kw|wp|l|ml|cl|kg|g|bar|hz)\b/g;
const TOKEN = /[a-z]+\.?|\d+(?:[.,/]\d+)*[a-z]*\.?/g;

/** Lower case, no accents. */
export function fold(text: string): string {
  return (text ?? "").replace(SUPERSCRIPTS, "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
}

/** Numbers with a unit stay one token ("50mm", "1.5mm", "3/8"); the pack size is left out. */
export function tokenize(description: string): Token[] {
  const s = fold(stripPack(description)).replace(NUMBER_UNIT_GAP, "$1$2");
  return (s.match(TOKEN) ?? []).map((raw) => {
    const bare = raw.replace(/\.$/, "");
    const word = config.SYNONYMS[bare] ?? config.PACKAGING[bare] ?? bare; // "blikje" and "blik" are one word
    return { stem: word.replace(",", "."), abbr: raw.endsWith(".") };
  });
}

export const isNumber = (stem: string) => /^\d/.test(stem);
