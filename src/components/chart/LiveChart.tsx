import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { CandlestickChart, LineChart } from 'react-native-wagmi-charts';
import { priceSource } from '@/config/dataMode';
import { colors } from '@/config/theme';
import { useIntraday } from '@/hooks/useLiveAsset';
import { aggregateCandles, getHistory } from '@/services/market/historyService';
import type { AssetId, Candle, ChartType, Currency, Timeframe } from '@/types/market';

const TIMEFRAMES: Timeframe[] = ['1D', '1S', '1M', '6M', '1A', '5A'];
const CHART_HEIGHT = 230;

interface Props {
  assetId: AssetId;
  currency: Currency;
  lastPrice: number;
  prevClose: number;
  isLive: boolean;
}

export function LiveChart({ assetId, currency, lastPrice, prevClose, isLive }: Props) {
  const { width } = useWindowDimensions();
  const chartWidth = width - 32;
  const [tf, setTf] = useState<Timeframe>('1D');
  const [type, setType] = useState<ChartType>('line');
  const [history, setHistory] = useState<Candle[] | null>(null);

  // 1D → datos en vivo del store (se agrega un punto por tick).
  const intraday = useIntraday(assetId) ?? [];

  // Otras temporalidades → historial (solo al cambiar de tf, no en cada tick).
  useEffect(() => {
    if (tf === '1D') return;
    let alive = true;
    setHistory(null);
    getHistory(lastPrice, tf).then((c) => alive && setHistory(c));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tf, assetId]);

  const lineData = useMemo(
    () => (tf === '1D' ? intraday : (history ?? []).map((c) => ({ timestamp: c.timestamp, value: c.close }))),
    [tf, intraday, history],
  );
  const candleData = useMemo(
    () => (tf === '1D' ? aggregateCandles(intraday, 5 * 60_000) : history ?? []),
    [tf, intraday, history],
  );

  const first = lineData[0]?.value ?? prevClose;
  const reference = tf === '1D' ? prevClose : first;
  const isUp = (lineData.at(-1)?.value ?? lastPrice) >= reference;
  const lineColor = isUp ? colors.up : colors.down;

  const priceFmt = ({ value }: { value: string }) => {
    'worklet';
    if (value === '') return '';
    const n = Number(value);
    return `${currency === 'USD' ? 'US$' : '$'} ${n.toFixed(2)}`;
  };

  // Con datos reales gratuitos no hay velas históricas (Finnhub las cobra): no se muestran inventadas.
  const realData = priceSource(assetId) !== 'sim';
  const noHistory = realData && tf !== '1D';
  const loading = tf !== '1D' && !history && !noHistory;
  const enoughData = (type === 'line' ? lineData.length : candleData.length) >= 2;

  return (
    <View className="mt-4">
      {/* Toggle línea / velas */}
      <View className="mb-2 flex-row justify-end px-4">
        {(['line', 'candle'] as ChartType[]).map((t) => (
          <Pressable
            key={t}
            onPress={() => setType(t)}
            className={`ml-2 rounded-md px-2.5 py-1 ${type === t ? 'bg-surface2' : ''}`}
            accessibilityRole="button"
            accessibilityState={{ selected: type === t }}
          >
            <Text className={`text-xs ${type === t ? 'text-text' : 'text-muted'}`}>{t === 'line' ? 'Línea' : 'Velas'}</Text>
          </Pressable>
        ))}
      </View>

      <View style={{ height: CHART_HEIGHT + 40 }} className="justify-center px-4">
        {noHistory ? (
          <Text className="px-6 text-center text-sm text-muted">
            El historial de {tf} no está disponible con las fuentes gratuitas.{'\n'}Usá 1D para ver el precio real en vivo.
          </Text>
        ) : loading || !enoughData ? (
          <ActivityIndicator color={colors.muted} />
        ) : type === 'line' ? (
          <LineChart.Provider data={lineData}>
            <LineChart width={chartWidth} height={CHART_HEIGHT}>
              <LineChart.Path color={lineColor} width={2}>
                <LineChart.Gradient color={lineColor} />
                {tf === '1D' && (
                  <LineChart.HorizontalLine at={{ value: prevClose }} color={colors.muted} lineProps={{ strokeDasharray: '4 4', strokeWidth: 1 }} />
                )}
                {/* Punto pulsante en el último tick cuando el mercado está en vivo */}
                {tf === '1D' && isLive && <LineChart.Dot at={lineData.length - 1} color={lineColor} hasPulse />}
              </LineChart.Path>
              <LineChart.CursorCrosshair color={colors.text}>
                <LineChart.Tooltip textStyle={tooltipText} style={tooltipBox} />
              </LineChart.CursorCrosshair>
            </LineChart>
            {/* Al deslizar: precio y hora exacta */}
            <View className="mt-1 flex-row justify-between">
              <LineChart.PriceText format={priceFmt} style={scrubText} />
              <LineChart.DatetimeText
                locale="es-AR"
                options={tf === '1D' || tf === '1S' ? { hour: '2-digit', minute: '2-digit', second: '2-digit' } : { day: '2-digit', month: 'short', year: 'numeric' }}
                style={scrubMuted}
              />
            </View>
          </LineChart.Provider>
        ) : (
          <CandlestickChart.Provider data={candleData}>
            <CandlestickChart width={chartWidth} height={CHART_HEIGHT}>
              <CandlestickChart.Candles positiveColor={colors.up} negativeColor={colors.down} />
              <CandlestickChart.Crosshair color={colors.text}>
                <CandlestickChart.Tooltip textStyle={tooltipText} style={tooltipBox} />
              </CandlestickChart.Crosshair>
            </CandlestickChart>
            <View className="mt-1 flex-row justify-between">
              <CandlestickChart.PriceText type="close" format={priceFmt} style={scrubText} />
              <CandlestickChart.DatetimeText locale="es-AR" style={scrubMuted} />
            </View>
          </CandlestickChart.Provider>
        )}
      </View>

      {realData && tf === '1D' && (
        <Text className="mt-1 px-4 text-[10px] text-muted">Línea en vivo desde que abriste la app (el intradiario completo requiere un plan pago).</Text>
      )}

      {/* Selector de temporalidad */}
      <View className="mt-3 flex-row justify-between px-4">
        {TIMEFRAMES.map((t) => {
          const active = t === tf;
          return (
            <Pressable
              key={t}
              onPress={() => setTf(t)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              className={`min-w-[48px] items-center rounded-lg py-1.5 ${active ? 'bg-surface2' : ''}`}
            >
              <Text className={`text-xs font-semibold ${active ? 'text-text' : 'text-muted'}`}>
                {t}
                {t === '1D' && active && isLive ? ' ●' : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const tooltipText = { color: colors.text, fontSize: 12, fontWeight: '600' as const };
const tooltipBox = { backgroundColor: colors.surface2, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3 };
const scrubText = { color: colors.text, fontSize: 13, fontWeight: '600' as const, fontVariant: ['tabular-nums' as const] };
const scrubMuted = { color: colors.muted, fontSize: 12 };
