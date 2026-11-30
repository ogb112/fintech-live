import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchAssetInsight } from '@/services/ai/insightService';
import type { Asset, AssetInsight } from '@/types/market';

/**
 * Carga el resumen IA una vez por activo (no en cada tick: el backend lo cachea ~5-10 min).
 * Se usa una ref al asset para leer el precio más reciente al refrescar sin re-disparar el efecto.
 */
export function useAssetInsight(asset: Asset | undefined) {
  const [data, setData] = useState<AssetInsight | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const assetRef = useRef(asset);
  assetRef.current = asset;
  const id = asset?.id;

  const load = useCallback(async (signal?: AbortSignal) => {
    const a = assetRef.current;
    if (!a) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAssetInsight(a, signal);
      if (!signal?.aborted) setData(res);
    } catch (e) {
      if (!signal?.aborted) setError('No pudimos generar el resumen. Probá de nuevo.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!id) return;
    const ctrl = new AbortController();
    load(ctrl.signal);
    return () => ctrl.abort();
  }, [id, load]);

  return { data, loading, error, refresh: () => load() };
}
