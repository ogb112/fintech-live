import type { AssetId, Quote } from '@/types/market';

export type WatchlistSort = 'custom' | 'gainers' | 'losers' | 'az';

/**
 * Ordena la lista con una FOTO de las cotizaciones tomada al tocar el botón.
 * Si se reordenara con cada tick, las filas saltarían de lugar mientras el usuario las mira o toca.
 * Activos agregados después de la foto van al final.
 */
export function sortWatchlist(
  ids: AssetId[],
  mode: WatchlistSort,
  snapshot: Record<AssetId, Pick<Quote, 'changePct'>>,
  tickerOf: (id: AssetId) => string,
): AssetId[] {
  if (mode === 'custom') return ids;
  const known = ids.filter((id) => snapshot[id]);
  const added = ids.filter((id) => !snapshot[id]);
  const pct = (id: AssetId) => snapshot[id].changePct;

  const sorted = [...known].sort((a, b) => {
    if (mode === 'gainers') return pct(b) - pct(a);
    if (mode === 'losers') return pct(a) - pct(b);
    return tickerOf(a).localeCompare(tickerOf(b)) || a.localeCompare(b);
  });
  return [...sorted, ...added];
}
