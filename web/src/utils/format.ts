export function formatPercent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

export function formatCount(n: number): string {
  return n.toLocaleString("nl-BE");
}
