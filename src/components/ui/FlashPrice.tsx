import { memo, useEffect, useRef } from 'react';
import Animated, {
  cancelAnimation,
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { colors } from '@/config/theme';
import type { Currency } from '@/types/market';
import { formatMoney } from '@/utils/format';

interface Props {
  value: number;
  currency: Currency;
  fontSize?: number;
  /** 'left' en el encabezado del detalle, 'right' en las filas de listas. */
  align?: 'left' | 'right';
}

/**
 * Precio con destello verde/rojo en cada cambio.
 * - Corre 100 % en el hilo de UI (Reanimated): no bloquea JS aunque lleguen muchos ticks.
 * - tabular-nums evita que los dígitos "bailen" al cambiar.
 * - Respeta la preferencia de "Reducir movimiento" del sistema.
 */
function FlashPriceBase({ value, currency, fontSize = 34, align = 'left' }: Props) {
  const prev = useRef(value);
  const flash = useSharedValue(0);
  const dir = useSharedValue(0); // 1 sube, -1 baja
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (value === prev.current) return;
    dir.value = value > prev.current ? 1 : -1;
    prev.current = value;
    cancelAnimation(flash);
    flash.value = withSequence(
      withTiming(1, { duration: reduceMotion ? 0 : 90 }),
      withTiming(0, { duration: reduceMotion ? 300 : 750, easing: Easing.out(Easing.quad) }),
    );
  }, [value, reduceMotion, dir, flash]);

  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      reduceMotion ? 0 : flash.value,
      [0, 1],
      [colors.transparent, dir.value > 0 ? colors.upBg : colors.downBg],
    ),
  }));

  const textStyle = useAnimatedStyle(() => ({
    color: interpolateColor(flash.value, [0, 1], [colors.text, dir.value > 0 ? colors.up : colors.down]),
  }));

  return (
    <Animated.View
      style={[
        {
          alignSelf: align === 'left' ? 'flex-start' : 'flex-end',
          borderRadius: fontSize > 20 ? 10 : 6,
          paddingHorizontal: fontSize > 20 ? 8 : 5,
          ...(align === 'left' ? { marginLeft: fontSize > 20 ? -8 : -5 } : { marginRight: -5 }),
        },
        boxStyle,
      ]}
    >
      <Animated.Text
        accessibilityRole="text"
        accessibilityLabel={`Precio ${formatMoney(value, currency)}`}
        style={[{ fontSize, fontWeight: fontSize > 20 ? '700' : '600', fontVariant: ['tabular-nums'], letterSpacing: fontSize > 20 ? -0.5 : 0 }, textStyle]}
      >
        {formatMoney(value, currency)}
      </Animated.Text>
    </Animated.View>
  );
}

export const FlashPrice = memo(FlashPriceBase);
