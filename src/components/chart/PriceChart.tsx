import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, View, type LayoutChangeEvent } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { colors } from '@/config/theme';

export interface LinePt {
  t: number;
  v: number;
}
export interface CandlePt {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
}
export type ScrubPoint = { t: number; v: number; o?: number; h?: number; l?: number } | null;

interface Props {
  mode: 'line' | 'candle';
  points: LinePt[];
  candles: CandlePt[];
  /** Línea punteada de referencia (cierre anterior en 1D). */
  reference?: number;
  /** Punto pulsante en el último valor (mercado en vivo). */
  live?: boolean;
  height?: number;
  onScrub?: (p: ScrubPoint) => void;
}

const PAD_X = 6;
const PAD_Y = 8;

/**
 * Gráfico de precios propio en SVG (react-native-svg): se ve igual en iOS, Android y web.
 * - Línea con degradé, línea punteada del cierre anterior y punto pulsante en el último tick.
 * - Velas japonesas.
 * - Deslizar el dedo (o arrastrar con el mouse) muestra precio y hora del punto.
 */
export function PriceChart({ mode, points, candles, reference, live, height = 230, onScrub }: Props) {
  const [w, setW] = useState(0);
  const [idx, setIdx] = useState<number | null>(null);
  const n = mode === 'line' ? points.length : candles.length;

  const geo = useMemo(() => {
    if (!w || n < 2) return null;
    const vals = mode === 'line' ? points.map((p) => p.v) : candles.flatMap((c) => [c.h, c.l]);
    if (reference != null) vals.push(reference);
    let lo = Math.min(...vals);
    let hi = Math.max(...vals);
    const pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.002 || 1;
    lo -= pad;
    hi += pad;
    const X = (i: number) => PAD_X + (i * (w - PAD_X * 2)) / (n - 1);
    const Y = (v: number) => PAD_Y + (1 - (v - lo) / (hi - lo)) * (height - PAD_Y * 2);
    return { X, Y };
  }, [w, n, mode, points, candles, reference, height]);

  // Estado actual en un ref para el PanResponder (que se crea una sola vez).
  const live$ = useRef({ w, n, mode, points, candles, onScrub });
  live$.current = { w, n, mode, points, candles, onScrub };

  const pick = (x: number) => {
    const { w: W, n: N, mode: M, points: P, candles: C, onScrub: cb } = live$.current;
    if (N < 2 || !W) return;
    const i = Math.max(0, Math.min(N - 1, Math.round(((x - PAD_X) / (W - PAD_X * 2)) * (N - 1))));
    setIdx(i);
    if (M === 'line') cb?.({ t: P[i].t, v: P[i].v });
    else cb?.({ t: C[i].t, v: C[i].c, o: C[i].o, h: C[i].h, l: C[i].l });
  };
  const clear = () => {
    setIdx(null);
    live$.current.onScrub?.(null);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => pick(e.nativeEvent.locationX),
      onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
      onPanResponderRelease: clear,
      onPanResponderTerminate: clear,
    }),
  ).current;

  // Si cambian los datos (nuevo tick / otra temporalidad) mientras se desliza, se suelta el punto.
  useEffect(() => {
    if (idx != null && idx >= n) clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  const last = mode === 'line' ? points[n - 1]?.v : candles[n - 1]?.c;
  const first = mode === 'line' ? points[0]?.v : candles[0]?.o;
  const base = reference ?? first ?? 0;
  const up = (last ?? 0) >= base;
  const col = up ? colors.up : colors.down;

  let body = null;
  if (geo) {
    const { X, Y } = geo;
    if (mode === 'line') {
      const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.v).toFixed(1)}`).join('');
      body = (
        <>
          <Defs>
            <LinearGradient id="pc-fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={col} stopOpacity={0.28} />
              <Stop offset="1" stopColor={col} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={`${d}L${X(n - 1)},${height}L${X(0)},${height}Z`} fill="url(#pc-fill)" />
          <Path d={d} stroke={col} strokeWidth={2} fill="none" strokeLinejoin="round" />
        </>
      );
    } else {
      const bw = Math.max(1.5, ((w - PAD_X * 2) / n) * 0.62);
      body = (
        <>
          {candles.map((c, i) => {
            const cc = c.c >= c.o ? colors.up : colors.down;
            const top = Y(Math.max(c.o, c.c));
            const hgt = Math.max(1, Math.abs(Y(c.o) - Y(c.c)));
            return [
              <Line key={`w${i}`} x1={X(i)} x2={X(i)} y1={Y(c.h)} y2={Y(c.l)} stroke={cc} strokeWidth={1} />,
              <Rect key={`b${i}`} x={X(i) - bw / 2} y={top} width={bw} height={hgt} fill={cc} rx={1} />,
            ];
          })}
        </>
      );
    }
  }

  const refY = geo && reference != null ? geo.Y(reference) : null;
  const sel = geo && idx != null && idx < n ? { x: geo.X(idx), y: geo.Y(mode === 'line' ? points[idx].v : candles[idx].c) } : null;
  const lastPos = geo && live && mode === 'line' && idx == null && last != null ? { x: geo.X(n - 1), y: geo.Y(last) } : null;

  return (
    <View
      style={{ height, width: '100%' }}
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      {...pan.panHandlers}
      accessibilityLabel="Gráfico de precio. Deslizá para ver el precio y la hora de cada punto."
    >
      {w > 0 && (
        <Svg width={w} height={height}>
          {refY != null && (
            <>
              <Line x1={0} x2={w} y1={refY} y2={refY} stroke={colors.muted} strokeOpacity={0.7} strokeDasharray="4 4" strokeWidth={1} />
              <SvgText x={w - 4} y={refY - 5} fill={colors.muted} fontSize={10} textAnchor="end">
                Cierre ant.
              </SvgText>
            </>
          )}
          {body}
          {sel && (
            <>
              <Line x1={sel.x} x2={sel.x} y1={0} y2={height} stroke={colors.text} strokeOpacity={0.45} strokeWidth={1} />
            </>
          )}
        </Svg>
      )}
      {sel && <Dot x={sel.x} y={sel.y} color={col} ring />}
      {lastPos && <PulseDot x={lastPos.x} y={lastPos.y} color={col} />}
    </View>
  );
}

function Dot({ x, y, color, ring }: { x: number; y: number; color: string; ring?: boolean }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x - 5,
        top: y - 5,
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: ring ? colors.text : color,
        borderWidth: ring ? 2 : 0,
        borderColor: color,
      }}
    />
  );
}

/** Punto del último precio con un halo que late (se apaga con "Reducir movimiento"). */
function PulseDot({ x, y, color }: { x: number; y: number; color: string }) {
  const p = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    p.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1, false);
    return () => cancelAnimation(p);
  }, [p, reduce]);
  const halo = useAnimatedStyle(() => ({ opacity: 0.6 * (1 - p.value), transform: [{ scale: 1 + p.value * 2.2 }] }));
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', left: x - 5, top: y - 5, width: 10, height: 10, borderRadius: 5, backgroundColor: color }, halo]}
      />
      <Dot x={x} y={y} color={color} />
    </>
  );
}
