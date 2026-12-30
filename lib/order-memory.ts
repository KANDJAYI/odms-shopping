/** Garde le contact de la dernière commande, le temps de la visite, pour afficher sa confirmation sans compte. */
const KEY = "odms-last-order";

export function rememberOrder(number: string, contact: string) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ number, contact })); } catch { /* stockage bloqué */ }
}

export function recallContact(number: string): string | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return saved?.number === number ? saved.contact : undefined;
  } catch { return undefined; }
}
