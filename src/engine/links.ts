export const hdSearchUrl = (q: string) => `https://www.homedepot.com/s/${encodeURIComponent(q)}`;
export const lowesSearchUrl = (q: string) => `https://www.lowes.com/search?searchTerm=${encodeURIComponent(q)}`;

const STORES: Record<string, (q: string) => string> = {
  Costco: (q) => `https://www.costco.com/CatalogSearch?keyword=${encodeURIComponent(q)}`,
  Wayfair: (q) => `https://www.wayfair.com/keyword.php?keyword=${encodeURIComponent(q)}`,
  IKEA: (q) => `https://www.ikea.com/us/en/search/?q=${encodeURIComponent(q)}`,
  Amazon: (q) => `https://www.amazon.com/s?k=${encodeURIComponent(q)}`,
  BestLaminate: (q) => `https://www.google.com/search?q=${encodeURIComponent(`bestlaminate ${q}`)}`,
};
/** Search link for a non-HD/Lowe's store named in parentheses at the end of the material name. */
export function storeLink(name: string, query: string): { store: string; url: string } | null {
  const m = /\((Costco|Wayfair|IKEA|Amazon|BestLaminate)\)\s*$/.exec(name);
  return m ? { store: m[1], url: STORES[m[1]](query) } : null;
}
