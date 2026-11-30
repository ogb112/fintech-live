import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { colors } from '@/config/theme';
import type { MarketSession, MarketStatus } from '@/types/market';

const COLOR: Record<MarketSession, string> = { OPEN: colors.up, PRE_MARKET: colors.warn, AFTER_HOURS: colors.accent, CLOSED: colors.muted };

/** Chip compacto de una línea: "BYMA · Abierto". */
export function MarketChip({ name, status }: { name: string; status: MarketStatus }) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (status.session === 'OPEN') pulse.value = withRepeat(withTiming(0.25, { duration: 800 }), -1, true);
    else {
      cancelAnimation(pulse);
      pulse.value = 1;
    }
  }, [status.session, pulse]);
  const dot = useAnimatedStyle(() => ({ opacity: pulse.value }));

  const short =
    status.session === 'OPEN'
      ? 'Abierto'
      : status.session === 'CLOSED'
        ? 'Cerrado'
        : status.label; // Pre-Market / Pre-Apertura / After-Hours

  return (
    <View
      className="flex-row items-center rounded-full border border-border bg-surface px-2.5 py-1"
      accessibilityLabel={`${name}: ${status.label}`}
    >
      <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: COLOR[status.session], marginRight: 6 }, dot]} />
      <Text className="text-[11px] font-semibold text-muted">
        {name} · <Text className="text-text">{short}</Text>
      </Text>
    </View>
  );
}
