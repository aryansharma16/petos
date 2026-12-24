/** Only allows paths on this site, so a login link can't send people somewhere else. */
export function safePath(next: string | null | undefined, fallback = "/") {
  if (!next?.startsWith("/")) return fallback;
  const base = "http://petos.invalid";
  try {
    const url = new URL(next, base);
    return url.origin === base ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}
