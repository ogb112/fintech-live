import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming, cancelAnimation } from 'react-native-reanimated';
import { colors } from '@/config/theme';
import type { MarketSession, MarketStatus } from '@/types/market';

const SESSION_COLOR: Record<MarketSession, string> = {
  OPEN: colors.up,
  PRE_MARKET: colors.warn,
  AFTER_HOURS: colors.accent,
  CLOSED: colors.muted,
};

/** Badge "● EN VIVO" que pulsa mientras el mercado opera. */
export function LiveBadge({ status, compact = false }: { status: MarketStatus; compact?: boolean }) {
  const pulse = useSharedValue(1);
  const color = SESSION_COLOR[status.session];

  useEffect(() => {
    if (status.session === 'CLOSED') {
      cancelAnimation(pulse);
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(withTiming(0.25, { duration: 800 }), -1, true);
  }, [status.session, pulse]);

  const dotStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));
  const text = compact ? status.label : status.session === 'OPEN' ? 'EN VIVO' : status.label;

  return (
    <View
      className="flex-row items-center self-start rounded-full px-2.5 py-1"
      style={{ backgroundColor: `${color}22`, borderWidth: 1, borderColor: `${color}55` }}
    >
      <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: color, marginRight: 6 }, dotStyle]} />
      <Text style={{ color }} className="text-[11px] font-semibold uppercase tracking-wider">
        {text}
      </Text>
    </View>
  );
}
