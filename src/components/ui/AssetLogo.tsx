import { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { fetchLogo, getCachedLogo, onLogo } from '@/services/market/logoService';
import type { AssetId } from '@/types/market';

interface Props {
  id: AssetId;
  ticker: string;
  size?: number;
}

/** Tono estable por ticker para el respaldo con iniciales (mismo criterio que la demo web). */
const hue = (t: string) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 17);

/**
 * Logo de la empresa.
 * 1. Muestra al instante las iniciales con color (nunca queda un hueco vacío).
 * 2. Pide el logo oficial al backend (cacheado y compartido entre todas las filas).
 * 3. Si llega y carga bien, reemplaza a las iniciales; si falla, quedan las iniciales.
 */
export function AssetLogo({ id, ticker, size = 40 }: Props) {
  const [url, setUrl] = useState<string | null | undefined>(() => getCachedLogo(id));
  const [failed, setFailed] = useState(false);
  const radius = Math.round(size * 0.3);

  useEffect(() => {
    setFailed(false);
    const cached = getCachedLogo(id);
    if (cached !== undefined) {
      setUrl(cached);
      return;
    }
    const off = onLogo(id, setUrl);
    fetchLogo(id);
    return off;
  }, [id]);

  if (url && !failed) {
    return (
      <View
        style={{ width: size, height: size, borderRadius: radius, backgroundColor: '#fff', overflow: 'hidden' }}
        className="items-center justify-center"
      >
        <Image
          source={{ uri: url }}
          onError={() => setFailed(true)}
          resizeMode="contain"
          accessibilityLabel={`Logo de ${ticker}`}
          style={{ width: size * 0.78, height: size * 0.78 }}
        />
      </View>
    );
  }

  const h = hue(ticker);
  return (
    <View
      style={{ width: size, height: size, borderRadius: radius, backgroundColor: `hsl(${h}, 50%, 34%)` }}
      className="items-center justify-center"
      accessibilityLabel={ticker}
    >
      <Text style={{ fontSize: size * 0.32 }} className="font-bold text-white">
        {ticker.slice(0, 2)}
      </Text>
    </View>
  );
}
