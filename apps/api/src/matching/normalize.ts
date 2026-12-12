// Normalising: EAN, pack size and content out of a description.

export type EanStatus = "ok" | "ongeldig" | "wetenschappelijk" | "leeg";
export type Pack = { count: number | null; amount: number | null; unit: string | null };

const UNIT_TO_BASE: Record<string, [string, number]> = {
  ml: ["ml", 1],
  cl: ["ml", 10],
  dl: ["ml", 100],
  l: ["ml", 1000],
  g: ["g", 1],
  gr: ["g", 1],
  kg: ["g", 1000],
};
const NUM = String.raw`(\d+(?:[.,]\d+)?)`;
const UNIT = String.raw`(ml|cl|dl|l|gr|g|kg)`;
const COUNT_FIRST = new RegExp(String.raw`(\d+)\s*[x×]\s*${NUM}\s*${UNIT}\b`, "i");
const SIZE_FIRST = new RegExp(String.raw`${NUM}\s*${UNIT}\s*[x×]\s*(\d+)\b`, "i");
const SIZE_ONLY = new RegExp(String.raw`${NUM}\s*${UNIT}\b`, "i");

export function eanChecksumOk(digits: string): boolean {
  if (![8, 12, 13, 14].includes(digits.length) || !/^\d+$/.test(digits)) return false;
  const body = digits.slice(0, -1);
  const check = Number(digits.at(-1));
  let total = 0;
  [...body].reverse().forEach((d, i) => {
    total += Number(d) * (i % 2 === 0 ? 3 : 1);
  });
  return (10 - (total % 10)) % 10 === check;
}

/** Returns [ean, status]: ok, ongeldig, wetenschappelijk (unrecoverable) or leeg. */
export function normalizeEan(value: string | null | undefined): [string | null, EanStatus] {
  let v = (value ?? "").trim().replace(/^'+|'+$/g, "").replaceAll(" ", "");
  if (!v) return [null, "leeg"];
  if (/\d[eE][+-]?\d/.test(v)) return [null, "wetenschappelijk"];
  if (v.endsWith(".0")) v = v.slice(0, -2);
  if (!/^\d+$/.test(v)) return [null, "ongeldig"];
  if (v.length < 13 && v.length !== 8 && v.length !== 12) v = v.padStart(13, "0");
  return eanChecksumOk(v) ? [v, "ok"] : [null, "ongeldig"];
}

/** '6x33cl', '33clx6' and '6 x 0,33 L' all give count 6, amount 330, unit 'ml'. */
export function parsePack(description: string): Pack {
  const s = description ?? "";
  let count: number;
  let num: string;
  let unit: string;
  let m: RegExpExecArray | null;
  if ((m = COUNT_FIRST.exec(s))) [count, num, unit] = [Number(m[1]), m[2], m[3]];
  else if ((m = SIZE_FIRST.exec(s))) [num, unit, count] = [m[1], m[2], Number(m[3])];
  else if ((m = SIZE_ONLY.exec(s))) [num, unit, count] = [m[1], m[2], 1];
  else return { count: null, amount: null, unit: null };
  const [base, factor] = UNIT_TO_BASE[unit.toLowerCase()];
  const amount = Math.round(Number(num.replace(",", ".")) * factor * 1000) / 1000;
  return { count, amount, unit: base };
}

/** The description without the part parsePack used, so it does not count twice. */
export function stripPack(description: string): string {
  const s = description ?? "";
  for (const pattern of [COUNT_FIRST, SIZE_FIRST, SIZE_ONLY]) {
    if (pattern.test(s)) return s.replace(pattern, " ");
  }
  return s;
}
