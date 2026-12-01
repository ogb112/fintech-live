import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { colors } from '@/config/theme';
import { useMarketStore } from '@/store/useMarketStore';
import type { AssetId } from '@/types/market';

const BUCKETS = 40;

/** Mini-gráfico intradiario (promediado por tramos para que se lea limpio a tamaño chico). */
function SparklineBase({ id, width = 56, height = 28 }: { id: AssetId; width?: number; height?: number }) {
  const series = useMarketStore((s) => s.intraday[id]);
  const prev = useMarketStore((s) => s.quotes[id]?.prevClose);
  // Con pocos puntos (activo recién cargado o sin operaciones) la línea se vería plana y "rota":
  // se deja el espacio vacío para que las filas queden alineadas.
  const enough = !!series && series.length >= 6 && prev != null && new Set(series.slice(-20).map((p) => p.value)).size > 1;
  if (!enough) return <View style={{ width, height }} />;

  const size = series.length / BUCKETS;
  const pts: number[] = [];
  for (let k = 0; k < Math.min(BUCKETS, series.length); k++) {
    const a = Math.floor(k * size);
    const b = Math.max(a + 1, Math.floor((k + 1) * size));
    const sl = series.slice(a, b);
    pts.push(sl.reduce((acc, p) => acc + p.value, 0) / sl.length);
  }
  pts[pts.length - 1] = series[series.length - 1].value;
  if (pts.length < 2 || prev == null) return <View style={{ width, height }} />;

  const vals = [...pts, prev];
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (hi === lo) hi = lo + 1;
  const X = (i: number) => 1 + (i * (width - 2)) / (pts.length - 1);
  const Y = (v: number) => 2 + (1 - (v - lo) / (hi - lo)) * (height - 4);
  const col = pts[pts.length - 1] >= prev ? colors.up : colors.down;
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');

  return (
    <Svg width={width} height={height} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Line x1={0} x2={width} y1={Y(prev)} y2={Y(prev)} stroke={colors.muted} strokeOpacity={0.45} strokeDasharray="2 3" strokeWidth={1} />
      <Path d={`${d}L${X(pts.length - 1)},${height}L1,${height}Z`} fill={col} fillOpacity={0.12} />
      <Path d={d} stroke={col} strokeWidth={1.5} fill="none" strokeLinejoin="round" />
    </Svg>
  );
}

export const Sparkline = memo(SparklineBase);
