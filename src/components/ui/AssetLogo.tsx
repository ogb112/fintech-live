import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { logoUrl, markLogoFailed } from '@/services/market/logoService';
import type { AssetId } from '@/types/market';

interface Props {
  id: AssetId;
  ticker: string;
  size?: number;
}

/** Tono estable por ticker para el respaldo con la inicial. */
const hue = (t: string) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 17);

/** Logo real de la empresa en un círculo blanco; si no hay logo, la inicial sobre un color propio del ticker. */
export function AssetLogo({ id, ticker, size = 40 }: Props) {
  const url = logoUrl(id);
  const [broken, setBroken] = useState<string | null>(null);

  if (url && broken !== url) {
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#fff', overflow: 'hidden' }} className="items-center justify-center">
        <Image
          source={{ uri: url }}
          onError={() => {
            markLogoFailed(url);
            setBroken(url);
          }}
          resizeMode="contain"
          accessibilityLabel={`Logo de ${ticker}`}
          style={{ width: size * 0.66, height: size * 0.66 }}
        />
      </View>
    );
  }

  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: `hsl(${hue(ticker)}, 45%, 32%)` }} className="items-center justify-center" accessibilityLabel={ticker}>
      <Text style={{ fontSize: size * 0.42 }} className="font-bold text-white">
        {ticker.charAt(0)}
      </Text>
    </View>
  );
}
