/** Only same-origin paths; anything else (open redirect) falls back to the home page. */
export function nextPath(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/";
}
