/** N'accepte qu'un chemin interne : « //site », « @site » ou « https://… » retombent sur `fallback`. */
export function safeRedirect(path: string | null | undefined, fallback = "/compte"): string {
  if (!path || !path.startsWith("/")) return fallback;
  try {
    const url = new URL(path, "http://interne.local");
    return url.origin === "http://interne.local" ? url.pathname + url.search + url.hash : fallback;
  } catch {
    return fallback;
  }
}
