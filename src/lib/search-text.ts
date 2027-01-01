/** Lower case without accents, so "ghassoul" and "Ghassoûl" match. */
export function toSearchText(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}
