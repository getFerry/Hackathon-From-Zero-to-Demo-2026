// Reading a messy ERP export: encoding, delimiter, fixed-width print lists, title/page/total lines,
// ragged rows and xlsx. Everything arrives as text, so leading zeros survive.

import readExcelFile from "read-excel-file/node";
import { CP850_HIGH } from "./cp850";

/** A problem with the file itself: the route turns it into a 422. */
export class IngestError extends Error {}

export type Report = Record<string, number | boolean | string | string[]>;
export type Table = {
  names: string[];
  rows: string[][];
  encoding: string;
  delimiter: string | null; // null = xlsx, "fixed" = fixed column widths
  report: Report;
};

const DELIMITERS = [";", "\t", ",", "|"];
const SNIFF_ROWS = 50;
const SNIFF_CHARS = 200_000;

// How columns are called in real exports, in order of preference.
const FIELD_HINTS: Record<string, string[]> = {
  ean: ["ean", "gtin", "barcode", "codebarre", "streepjescode"],
  number: ["artikelnr", "artikelnummer", "artikelcode", "artnr", "itemno", "item no", "no.", "art.nr",
    "reference", "sku", "code", "nr"],
  description: ["omschrijving", "omschr1", "description", "designation", "benaming", "titel", "title_nl",
    "naam", "name", "libelle"],
  unit: ["eenheid", "uom", "unit", "base unit", "unite"],
  weight: ["gewicht", "weight", "poids"],
  category: ["categorie", "category", "groep", "familie"],
  vendor: ["leverancier", "vendor", "fournisseur"],
  vendor_article: ["artikelcode leverancier", "leveranciersartikelnr", "leveranciersartikelnummer", "levartnr", "vendor item no", "vendor article no"],
  price: ["verkoopprijs", "sales price", "selling price", "prix de vente", "prijs", "price", "kostprijs", "cost price", "purchase price"],
  price_unit: ["prijseenheid", "prijsper", "price per", "price unit"],
};

// A print list has a ruler of dashes under the column names, one run per column.
const RULER = /^[-=]+(?: +[-=]+){2,}\s*$/;
const PAGE_LINE = /pagina|page|seite|afgedrukt|imprim|printed|gedruckt/i;
const TOTAL_LINE = /aantal|totaal|total|records|regels|einde|count|anzahl|nombre/i;
// UTF-8 that was read as cp1252: "Ã©" instead of "é".
const MOJIBAKE = /[ÃÂ][\u0080-¿ŒœŠšŸŽž–-›]/;

// --- encoding -------------------------------------------------------------------------------

// Names the frontend shows (Python-style) -> WHATWG labels.
const LABELS: Record<string, string> = {
  "utf-8": "utf-8", utf8: "utf-8", "utf-8-sig": "utf-8", "utf-16": "utf-16le", "utf-16-le": "utf-16le",
  "utf-16-be": "utf-16be", cp1252: "windows-1252", "windows-1252": "windows-1252", "latin-1": "iso-8859-1",
  latin1: "iso-8859-1", "iso-8859-1": "iso-8859-1", "iso-8859-15": "iso-8859-15", latin9: "iso-8859-15",
};

function strictUtf8(raw: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(raw);
  } catch {
    return null;
  }
}

const hasBytes = (raw: Uint8Array, ...bytes: number[]) => raw.some((b) => bytes.includes(b));
// Bytes that cp1252 does not define.
const CP1252_HOLES = [0x81, 0x8d, 0x8f, 0x90, 0x9d];

function decodeCp850(raw: Uint8Array): string {
  return [...raw].map((b) => (b < 128 ? String.fromCharCode(b) : CP850_HIGH[b - 128])).join("");
}

export function decode(raw: Uint8Array, override?: string | null): [string, string] {
  if (override) {
    const label = LABELS[override.toLowerCase().replaceAll("_", "-")];
    if (!label) throw new IngestError(`onbekende encoding: ${override}`);
    return [new TextDecoder(label).decode(raw), override];
  }
  if (raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf) {
    return [new TextDecoder("utf-8").decode(raw.subarray(3)), "utf-8-sig"];
  }
  if (raw[0] === 0xff && raw[1] === 0xfe) return [new TextDecoder("utf-16le").decode(raw), "utf-16"];
  if (raw[0] === 0xfe && raw[1] === 0xff) return [new TextDecoder("utf-16be").decode(raw), "utf-16"];
  // UTF-16 without BOM: every second byte is a zero almost everywhere.
  const probe = Array.from({ length: Math.ceil((Math.min(raw.length, 400) - 1) / 2) }, (_, i) => raw[1 + 2 * i]);
  if (probe.length > 2 && probe.filter((b) => b === 0).length > 0.4 * probe.length) {
    return [new TextDecoder("utf-16le").decode(raw), "utf-16-le"];
  }
  const utf8 = strictUtf8(raw);
  if (utf8 !== null) return [utf8, "utf-8"];
  // Bytes cp1252 does not know are letters in the DOS code page of old print lists.
  if (hasBytes(raw, ...CP1252_HOLES)) return [decodeCp850(raw), "cp850"];
  return [new TextDecoder("windows-1252").decode(raw), "cp1252"];
}

const CP1252_BYTE = new Map<string, number>(
  Array.from({ length: 32 }, (_, i) => [new TextDecoder("windows-1252").decode(Uint8Array.of(0x80 + i)), 0x80 + i]),
);

export function fixDoubleEncoding(text: string): [string, boolean] {
  if (!MOJIBAKE.test(text)) return [text, false];
  const bytes: number[] = [];
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    const byte = code < 0x80 || (code >= 0xa0 && code < 0x100) ? code : CP1252_BYTE.get(ch);
    if (byte === undefined) return [text, false];
    bytes.push(byte);
  }
  const fixed = strictUtf8(Uint8Array.from(bytes));
  return fixed === null ? [text, false] : [fixed, true];
}

// --- delimiter and fixed columns --------------------------------------------------------------

/** Delimited text to records. Quotes only open at the start of a field; a quoted field may hold newlines. */
export function parseDelimited(text: string, delimiter: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  let atStart = true;
  let pending = false; // something was read since the last record end
  const endRecord = () => {
    record.push(field);
    records.push(pending || record.length > 1 ? record : []);
    record = [];
    field = "";
    atStart = true;
    pending = false;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"' && atStart) {
      quoted = true;
      atStart = false;
      pending = true;
    } else if (ch === delimiter) {
      record.push(field);
      field = "";
      atStart = true;
      pending = true;
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      endRecord();
    } else {
      field += ch;
      atStart = false;
      pending = true;
    }
  }
  if (pending || field || record.length) endRecord();
  return records;
}

/** The character that cuts the first rows into the most equal number of fields. */
export function sniffDelimiter(text: string): string {
  const head = text.slice(0, SNIFF_CHARS);
  let best = ";";
  let bestScore: [number, number] = [-1, -1];
  for (const d of DELIMITERS) {
    const widths: number[] = [];
    for (const row of parseDelimited(head, d).slice(0, SNIFF_ROWS)) {
      if (row.some((c) => c.trim())) widths.push(row.length);
    }
    if (!widths.length) continue;
    const tally = new Map<number, number>();
    for (const w of widths) tally.set(w, (tally.get(w) ?? 0) + 1);
    let [width, count] = [0, 0];
    for (const [w, n] of tally) if (n > count) [width, count] = [w, n];
    const score: [number, number] = [count / widths.length, width];
    if (width > 1 && (score[0] > bestScore[0] || (score[0] === bestScore[0] && score[1] > bestScore[1]))) {
      [best, bestScore] = [d, score];
    }
  }
  return best;
}

type Span = [number, number | null];

// Not split on \x85 or \x1c: old code pages use those as characters.
function lines(text: string): string[] {
  const all = text.replaceAll("\r\n", "\n").replaceAll("\r", "\n").split("\n");
  return all.length && all.at(-1) === "" ? all.slice(0, -1) : all;
}

export function sniffFixedWidth(text: string): Span[] | null {
  const all = lines(text);
  for (let i = 1; i < Math.min(all.length, SNIFF_ROWS); i++) {
    if (RULER.test(all[i]) && all[i - 1].trim()) {
      const runs = [...all[i].matchAll(/[-=]+/g)].map((m): Span => [m.index!, m.index! + m[0].length]);
      return [...runs.slice(0, -1), [runs.at(-1)![0], null]];
    }
  }
  return null;
}

/** The fields of a line, or null when the line does not follow the columns (a title, a total). */
function cut(line: string, spans: Span[]): string[] | null {
  for (const [a] of spans.slice(1)) {
    if (a - 1 < line.length && line[a - 1].trim()) return null;
  }
  return spans.map(([a, b]) => line.slice(a, b ?? undefined).trim());
}

export function parseFixed(text: string, spans: Span[]): string[][] {
  return lines(text).map((line) => {
    if (!line.trim() || RULER.test(line)) return [];
    const fields = cut(line, spans);
    return fields && fields.some(Boolean) ? fields : [line.trim()];
  });
}

// --- cleaning --------------------------------------------------------------------------------

const filled = (record: string[]) => record.filter((c) => c.trim()).length;

export function uniqueNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((raw, i) => {
    const name = raw.trim() || `kolom_${i + 1}`;
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    return n === 1 ? name : `${name}_${n}`;
  });
}

function mostCommon(values: number[]): number {
  const tally = new Map<number, number>();
  for (const v of values) tally.set(v, (tally.get(v) ?? 0) + 1);
  let [best, count] = [0, 0];
  for (const [v, n] of tally) if (n > count) [best, count] = [v, n];
  return best;
}

export function clean(records: string[][], hasHeader = true): { names: string[]; rows: string[][]; report: Report } {
  const report = {
    blank_rows: 0, title_rows: 0, page_lines: 0, repeated_headers: 0,
    total_rows: 0, padded_rows: 0, overflow_rows: 0, empty_columns: 0,
  };
  const nonblank = records.filter((r) => filled(r) > 0);
  report.blank_rows = records.length - nonblank.length;
  if (!nonblank.length) throw new IngestError("geen rijen gevonden");
  const modal = mostCommon(nonblank.slice(0, 200).map((r) => r.length));

  let start = 0;
  // Above the column names there is sometimes a title ("Artikellijst - KTG - 24/10/2026").
  if (hasHeader && modal >= 2) start = Math.max(0, nonblank.findIndex((r) => filled(r) > 1));
  report.title_rows = start;
  const header = hasHeader ? nonblank[start] : Array<string>(modal).fill("");
  const body = hasHeader ? nonblank.slice(start + 1) : nonblank;
  const width = header.length;
  const stripped = header.map((h) => h.trim());

  const kept: string[][] = [];
  body.forEach((original, pos) => {
    let rec = original;
    if (hasHeader && rec.length === stripped.length && rec.every((c, i) => c.trim() === stripped[i])) {
      report.repeated_headers++; // the column names again, after a page break
      return;
    }
    if (width >= 3 && filled(rec) <= 2 && PAGE_LINE.test(rec.join(" "))) {
      report.page_lines++; // "Pagina 2"
      return;
    }
    if (width >= 3 && filled(rec) <= 1 && TOTAL_LINE.test(rec.join(" ")) && pos === body.length - 1) {
      report.total_rows++; // "Aantal records: 33368"
      return;
    }
    if (rec.length < width) {
      report.padded_rows++;
      rec = [...rec, ...Array<string>(width - rec.length).fill("")];
    } else if (rec.length > width) {
      const extra = rec.slice(width - 1);
      if (filled(extra.slice(1))) {
        report.overflow_rows++; // a delimiter inside a value: keep everything
        rec = [...rec.slice(0, width - 1), extra.map((c) => c.trim()).filter(Boolean).join(" ")];
      } else rec = rec.slice(0, width);
    }
    kept.push(rec);
  });

  const keep = Array.from({ length: width }, (_, j) => j)
    .filter((j) => stripped[j] || kept.some((r) => r[j].trim()));
  report.empty_columns = width - keep.length;
  return {
    names: uniqueNames(keep.map((j) => stripped[j])),
    rows: kept.map((r) => keep.map((j) => r[j])),
    report,
  };
}

// --- reading ---------------------------------------------------------------------------------

export type ReadOptions = { encoding?: string | null; delimiter?: string | null; hasHeader?: boolean };

export async function readTable(
  raw: Uint8Array,
  options: ReadOptions = {},
): Promise<Table> {
  const { encoding, delimiter, hasHeader = true } = options;
  if (!raw.length) throw new IngestError("het bestand is leeg");
  if (raw[0] === 0x50 && raw[1] === 0x4b && raw[2] === 0x03 && raw[3] === 0x04) return readXlsx(raw, hasHeader);
  if (raw[0] === 0xd0 && raw[1] === 0xcf && raw[2] === 0x11 && raw[3] === 0xe0) {
    throw new IngestError("oude .xls-bestanden worden niet gelezen: sla op als .xlsx of .csv");
  }
  const [decoded, used] = decode(raw, encoding);
  const [text, fixed] = fixDoubleEncoding(decoded);
  const spans = delimiter ? null : sniffFixedWidth(text);
  let records: string[][];
  let usedDelimiter: string;
  if (spans) {
    [records, usedDelimiter] = [parseFixed(text, spans), "fixed"];
  } else {
    usedDelimiter = delimiter || sniffDelimiter(text);
    records = parseDelimited(text, usedDelimiter);
  }
  const { names, rows, report } = clean(records, hasHeader);
  return { names, rows, encoding: used, delimiter: usedDelimiter, report: { ...report, mojibake_fixed: fixed } };
}

const cellText = (v: unknown): string => (v === null || v === undefined ? "" : String(v));

async function readXlsx(raw: Uint8Array, hasHeader: boolean): Promise<Table> {
  let sheets: { sheet: string; data: unknown[][] }[];
  try {
    sheets = (await readExcelFile(Buffer.from(raw))) as typeof sheets;
  } catch (error) {
    throw new IngestError(`kan de werkmap niet lezen: ${error instanceof Error ? error.message : error}`);
  }
  for (const { sheet, data } of sheets) {
    const records = data.map((row) => row.map(cellText));
    if (records.some((r) => filled(r))) {
      const { names, rows, report } = clean(records, hasHeader);
      return { names, rows, encoding: "xlsx", delimiter: null, report: { ...report, sheet, sheets: sheets.map((s) => s.sheet) } };
    }
  }
  throw new IngestError("de werkmap bevat geen rijen");
}

// --- recognising column names ----------------------------------------------------------------

const cleanName = (x: string) =>
  x.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[\s_\-.]+/g, "");

export function suggestField(name: string): string | null {
  const n = cleanName(name);
  for (const [field, hints] of Object.entries(FIELD_HINTS)) {
    if (hints.some((h) => cleanName(h) === n)) return field;
  }
  for (const [field, hints] of Object.entries(FIELD_HINTS)) {
    if (hints.some((h) => cleanName(h).length >= 3 && n.includes(cleanName(h)))) return field;
  }
  return null;
}
