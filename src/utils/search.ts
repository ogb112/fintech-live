import type { AssetMeta } from '@/types/market';

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();

/**
 * Búsqueda instantánea local por ticker o nombre (sin tildes, sin mayúsculas).
 * Orden de relevancia: ticker exacto > ticker empieza con > palabra del nombre empieza con > nombre contiene.
 * Con miles de activos conviene precalcular los campos normalizados o mover la búsqueda al backend.
 */
export function searchAssets<T extends AssetMeta>(assets: T[], query: string): T[] {
  const q = norm(query);
  if (!q) return assets;

  const scored: { a: T; s: number }[] = [];
  for (const a of assets) {
    const t = norm(a.ticker);
    const n = norm(a.name);
    let s = -1;
    if (t === q) s = 0;
    else if (t.startsWith(q)) s = 1;
    else if (n.split(/[\s.,()-]+/).some((w) => w.startsWith(q))) s = 2;
    else if (n.includes(q)) s = 3;
    if (s >= 0) scored.push({ a, s });
  }
  return scored.sort((x, y) => x.s - y.s || x.a.ticker.localeCompare(y.a.ticker)).map((x) => x.a);
}
