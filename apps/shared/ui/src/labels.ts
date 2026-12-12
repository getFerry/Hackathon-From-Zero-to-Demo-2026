/** Up to two initials for an avatar: "Jonas Slenders" gives "JS", "jonas@x.be" gives "J". */
export function initials(nameOrEmail: string): string {
  const words = nameOrEmail.split("@")[0]?.trim().split(/\s+/).filter(Boolean) ?? [];
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

export function hashIndex(seed: string, count: number): number {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(hash) % count;
}

/** First word of a name, for a greeting. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}
