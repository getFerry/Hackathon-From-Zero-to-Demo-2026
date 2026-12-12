import { ApiError } from "../lib/api";
import type { IngestReport } from "./queries";

export const formatPercent = (fraction: number) => `${Math.round(fraction * 100)}%`;
export const formatCount = (n: number) => n.toLocaleString("nl-BE");

/** A message for the screen: what the API said, or plain words when the call itself failed. */
export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.problem.message : "Er ging iets mis. Probeer het opnieuw.";

/** What was cleaned up while reading, in plain words. Only what really happened. */
export function reportLines(r: IngestReport): string[] {
  const lines: string[] = [];
  if (r.title_rows) lines.push(`${r.title_rows} titelregel(s) boven de kolomnamen overgeslagen`);
  if (r.page_lines) lines.push(`${r.page_lines} paginaregel(s) overgeslagen`);
  if (r.repeated_headers) lines.push(`${r.repeated_headers}× herhaalde kolomnamen overgeslagen`);
  if (r.total_rows) lines.push("totaalregel onderaan overgeslagen");
  if (r.blank_rows) lines.push(`${r.blank_rows} lege rij(en) overgeslagen`);
  if (r.empty_columns) lines.push(`${r.empty_columns} lege kolom(men) verwijderd`);
  if (r.padded_rows) lines.push(`${r.padded_rows} te korte rij(en) aangevuld`);
  if (r.overflow_rows) lines.push(`${r.overflow_rows} rij(en) met een extra scheidingsteken: controleer die`);
  if (r.mojibake_fixed) lines.push("verkeerd gelezen accenten hersteld");
  if (r.sheet && (r.sheets?.length ?? 0) > 1) lines.push(`werkblad "${r.sheet}" gelezen`);
  return lines;
}
