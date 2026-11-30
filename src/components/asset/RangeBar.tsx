import { Text, View } from 'react-native';
import { colors } from '@/config/theme';
import type { Currency, Quote } from '@/types/market';
import { formatMoney } from '@/utils/format';

/** Rango del día: mínimo — máximo, con un marcador en el precio actual. */
export function RangeBar({ quote, currency }: { quote: Quote; currency: Currency }) {
  const { low, high, price } = quote;
  const pos = high === low ? 50 : Math.max(0, Math.min(100, ((price - low) / (high - low)) * 100));
  return (
    <View className="mt-4" accessibilityLabel={`Rango del día de ${formatMoney(low, currency)} a ${formatMoney(high, currency)}`}>
      <View className="flex-row justify-between">
        <Text className="text-[11px] text-muted" style={{ fontVariant: ['tabular-nums'] }}>
          Mín. {formatMoney(low, currency)}
        </Text>
        <Text className="text-[11px] text-muted">Rango del día</Text>
        <Text className="text-[11px] text-muted" style={{ fontVariant: ['tabular-nums'] }}>
          Máx. {formatMoney(high, currency)}
        </Text>
      </View>
      <View className="mt-2 h-1.5 flex-row overflow-hidden rounded-full">
        <View style={{ flex: 1, backgroundColor: `${colors.down}66` }} />
        <View style={{ flex: 1, backgroundColor: `${colors.muted}44` }} />
        <View style={{ flex: 1, backgroundColor: `${colors.up}66` }} />
      </View>
      <View
        style={{
          position: 'absolute',
          left: `${pos}%`,
          bottom: -3,
          width: 12,
          height: 12,
          marginLeft: -6,
          borderRadius: 6,
          backgroundColor: colors.text,
          borderWidth: 2,
          borderColor: colors.bg,
        }}
      />
    </View>
  );
}
