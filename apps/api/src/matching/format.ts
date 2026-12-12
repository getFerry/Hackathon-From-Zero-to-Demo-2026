// The importfile for Business Central: the new articles of the old ERP, written the way BC writes them.
// EAN is repaired by rules. DeepSeek only proposes a spelling for description and unit, and every proposal is
// checked here: a proposal that changes a number or invents a unit is dropped and the original stays.

import type { Article } from "./article";
import { deepSeekEnabled, requestJson } from "./deepseek";
import { normalizeEan } from "./normalize";
import type { OldArticle } from "./types";

const BATCH_SIZE = 25;
const EXAMPLE_COUNT = 15;

export type NewItemFormat = { description: string; unit: string };
type Proposal = { ref: number; description: unknown; unit: unknown };

const SYSTEM_PROMPT =
  "Je zet artikelgegevens uit een oud ERP om naar de schrijfwijze van Business Central. Je krijgt voorbeelden van BC-omschrijvingen (examples) en de toegestane eenheden (units). Pas alleen de notatie aan: spaties, hoofdletters, volgorde van aantal en inhoud, schrijfwijze van eenheden als cl. Verander nooit getallen, merken of betekenis en verzin niets. Antwoord uitsluitend als JSON-object met rows:[{ref:number,description:string,unit:string}]. unit moet exact een van de toegestane eenheden zijn, of een lege string als er geen past.";

/** The numbers of a text, in any order: "24x25cl" and "25 cl x 24" hold the same, "0.33" and "0,33" too. */
const numbersOf = (text: string) => (text.match(/\d+/g) ?? []).sort().join(",");

/** The proposal when it keeps every number of the original, otherwise the original. */
export function acceptDescription(original: string, proposed: unknown): string {
  if (typeof proposed !== "string") return original;
  const text = proposed.trim();
  return text && numbersOf(text) === numbersOf(original) ? text : original;
}

/** The proposal when BC really uses that unit (spelled the way BC spells it), otherwise the original. */
export function acceptUnit(original: string, proposed: unknown, allowed: ReadonlyMap<string, string>): string {
  return (typeof proposed === "string" && allowed.get(proposed.trim().toLowerCase())) || original;
}

function parseProposals(content: string): Proposal[] {
  const parsed = JSON.parse(content) as { rows?: Proposal[] };
  if (!Array.isArray(parsed.rows)) throw new Error("DeepSeek gaf geen lijst met artikelen terug.");
  return parsed.rows;
}

/** Evenly spread over the BC export, so the examples show the variety of its spelling. */
function exampleDescriptions(bc: Article[]): string[] {
  const step = Math.max(1, Math.floor(bc.length / EXAMPLE_COUNT));
  return bc.filter((_, index) => index % step === 0).slice(0, EXAMPLE_COUNT).map((a) => a.description);
}

/**
 * The BC spelling of each article. An article without a better spelling, a failing batch or a missing API key
 * gives the original values back: the file stays usable, only less tidy.
 */
export async function formatNewItems(articles: OldArticle[], bc: Article[]): Promise<Map<string, NewItemFormat>> {
  const result = new Map(articles.map((a) => [a.number, { description: a.description, unit: a.unit ?? "" }]));
  if (!deepSeekEnabled() || articles.length === 0 || bc.length === 0) return result;
  const allowedUnits = new Map(bc.filter((a) => a.unitRaw).map((a) => [a.unitRaw.toLowerCase(), a.unitRaw]));
  const examples = exampleDescriptions(bc);
  for (let offset = 0; offset < articles.length; offset += BATCH_SIZE) {
    const batch = articles.slice(offset, offset + BATCH_SIZE);
    try {
      const proposals = await requestJson(
        SYSTEM_PROMPT,
        {
          examples,
          units: [...allowedUnits.values()],
          rows: batch.map((a, index) => ({ ref: index, description: a.description, unit: a.unit ?? "" })),
        },
        parseProposals,
      );
      for (const proposal of proposals) {
        const article = batch[proposal.ref];
        if (!article) continue;
        result.set(article.number, {
          description: acceptDescription(article.description, proposal.description),
          unit: acceptUnit(article.unit ?? "", proposal.unit, allowedUnits),
        });
      }
    } catch (error) {
      console.warn("Omzetting naar BC-formaat overgeslagen voor een batch:", error instanceof Error ? error.message : error);
    }
  }
  return result;
}

/** EAN as BC wants it: 13 digits with a valid check digit, otherwise empty (a damaged EAN is worse than none). */
export const importEan = (ean: string | null): string => normalizeEan(ean)[0] ?? "";
