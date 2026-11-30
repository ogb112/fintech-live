import { useEffect, useState } from 'react';
import type { Exchange, MarketStatus } from '@/types/market';
import { getMarketStatus } from '@/utils/marketHours';

/** Re-evalúa el estado del mercado cada 30 s (cambios de sesión pre → abierto → after). */
export function useMarketStatus(exchange: Exchange): MarketStatus {
  const [status, setStatus] = useState(() => getMarketStatus(exchange));
  useEffect(() => {
    setStatus(getMarketStatus(exchange));
    const t = setInterval(() => setStatus(getMarketStatus(exchange)), 30_000);
    return () => clearInterval(t);
  }, [exchange]);
  return status;
}
