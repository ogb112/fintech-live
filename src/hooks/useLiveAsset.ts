import { useEffect, useMemo } from 'react';
import { ASSET_BY_ID } from '@/mocks/assets';
import { realtime } from '@/services/realtime/RealtimeManager';
import { useMarketStore } from '@/store/useMarketStore';
import type { Asset, AssetId } from '@/types/market';
import { computeCedearDerived } from '@/utils/cedear';

/**
 * Hook central de la pantalla de detalle: suscribe el activo al stream y
 * devuelve meta + cotización en vivo (+ cálculos de CEDEAR recalculados en cada tick).
 */
export function useLiveAsset(id: AssetId): Asset | undefined {
  useMarketStore((s) => s.universeVersion); // re-evaluar cuando se suman activos (links directos a un activo nuevo)
  const meta = ASSET_BY_ID[id];
  const underlyingId = meta?.type === 'CEDEAR' ? meta.underlyingId : undefined;

  const quote = useMarketStore((s) => s.quotes[id]);
  const underlyingQuote = useMarketStore((s) => (underlyingId ? s.quotes[underlyingId] : undefined));
  const ccl = useMarketStore((s) => s.fx.CCL);

  useEffect(() => realtime.subscribe([id]), [id]);

  return useMemo<Asset | undefined>(() => {
    if (!meta || !quote) return undefined;
    if (meta.type !== 'CEDEAR') return { ...meta, quote } as Asset;
    const derived =
      underlyingQuote && ccl
        ? computeCedearDerived(quote, underlyingQuote, meta.ratio, { value: ccl.sell, changePct: ccl.changePct })
        : undefined;
    return { ...meta, quote, underlyingQuote, derived };
  }, [meta, quote, underlyingQuote, ccl]);
}

export const useIntraday = (id: AssetId) => useMarketStore((s) => s.intraday[id]);
export const useConnection = () => useMarketStore((s) => s.connection);
