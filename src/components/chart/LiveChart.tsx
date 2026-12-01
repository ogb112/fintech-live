import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { priceSource } from '@/config/dataMode';
import { colors } from '@/config/theme';
import { useIntraday } from '@/hooks/useLiveAsset';
import { aggregateCandles, getHistory, getRealHistory } from '@/services/market/historyService';
import { ASSET_BY_ID } from '@/mocks/assets';
import type { AssetId, Candle, ChartType, Currency, Timeframe } from '@/types/market';
import { formatMoney, formatNumber } from '@/utils/format';
import { PriceChart, type ScrubPoint } from './PriceChart';

const TIMEFRAMES: Timeframe[] = ['1D', '1S', '1M', '6M', '1A', '5A'];
const CHART_HEIGHT = 230;

interface Props {
  assetId: AssetId;
  currency: Currency;
  lastPrice: number;
  prevClose: number;
  isLive: boolean;
}

const fmtWhen = (t: number, tf: Timeframe) =>
  new Intl.DateTimeFormat(
    'es-AR',
    tf === '1D'
      ? { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }
      : tf === '1S'
        ? { weekday: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }
        : { day: '2-digit', month: 'short', year: 'numeric' },
  ).format(t);

export function LiveChart({ assetId, currency, lastPrice, prevClose, isLive }: Props) {
  const [tf, setTf] = useState<Timeframe>('1D');
  const [type, setType] = useState<ChartType>('line');
  const [history, setHistory] = useState<Candle[] | null>(null);
  const [scrub, setScrub] = useState<ScrubPoint>(null);
  const intraday = useIntraday(assetId) ?? [];

  // Con datos reales gratuitos no hay velas históricas (son pagas): no se muestran inventadas.
  const src = priceSource(assetId);
  const realData = src !== 'sim';
  const [realHistMissing, setRealHistMissing] = useState(false);
  // IOL tiene historial diario real; Finnhub gratis no: en ese caso se avisa en lugar de inventar.
  const noHistory = tf !== '1D' && ((realData && src !== 'iol') || (src === 'iol' && realHistMissing));

  useEffect(() => {
    setScrub(null);
    setRealHistMissing(false);
    if (tf === '1D' || (realData && src !== 'iol')) return;
    let alive = true;
    setHistory(null);
    if (src === 'iol') {
      const m = ASSET_BY_ID[assetId];
      getRealHistory(m?.ticker ?? '', tf, m?.exchange === 'BYMA' || !m ? 'BCBA' : m.exchange).then((c) => {
        if (!alive) return;
        if (c) setHistory(c);
        else setRealHistMissing(true);
      });
    } else {
      getHistory(lastPrice, tf).then((c) => alive && setHistory(c));
    }
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tf, assetId]);

  const points = useMemo(
    () => (tf === '1D' ? intraday.map((p) => ({ t: p.timestamp, v: p.value })) : (history ?? []).map((c) => ({ t: c.timestamp, v: c.close }))),
    [tf, intraday, history],
  );
  const candles = useMemo(
    () => (tf === '1D' ? aggregateCandles(intraday, 5 * 60_000) : history ?? []).map((c) => ({ t: c.timestamp, o: c.open, h: c.high, l: c.low, c: c.close })),
    [tf, intraday, history],
  );

  const loading = tf !== '1D' && !history && !noHistory;
  const enough = (type === 'line' ? points.length : candles.length) >= 2;
  const shown = scrub ?? (points.length ? { t: points[points.length - 1].t, v: points[points.length - 1].v } : null);

  return (
    <View className="mt-5">
      {/* Lectura: precio del punto seleccionado (o el último) + hora */}
      <View className="flex-row items-end justify-between px-4">
        <View>
          <Text className="text-[13px] font-semibold text-text" style={{ fontVariant: ['tabular-nums'] }}>
            {shown ? formatMoney(shown.v, currency) : ' '}
          </Text>
          {scrub?.o != null && (
            <Text className="text-[10px] text-muted" style={{ fontVariant: ['tabular-nums'] }}>
              A {formatNumber(scrub.o)} · M {formatNumber(scrub.h!)} · m {formatNumber(scrub.l!)}
            </Text>
          )}
        </View>
        <View className="flex-row items-center">
          {shown && (
            <Text className="mr-3 text-[11px] text-muted" style={{ fontVariant: ['tabular-nums'] }}>
              {scrub ? fmtWhen(shown.t, tf) : tf === '1D' ? `Ahora · ${fmtWhen(shown.t, tf)}` : fmtWhen(shown.t, tf)}
            </Text>
          )}
          <View className="flex-row rounded-lg bg-surface p-0.5">
            {(['line', 'candle'] as ChartType[]).map((t) => (
              <Pressable
                key={t}
                onPress={() => setType(t)}
                className={`rounded-md px-2.5 py-1 ${type === t ? 'bg-surface2' : ''}`}
                accessibilityRole="button"
                accessibilityState={{ selected: type === t }}
              >
                <Text className={`text-[11px] font-semibold ${type === t ? 'text-text' : 'text-muted'}`}>{t === 'line' ? 'Línea' : 'Velas'}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      <View style={{ height: CHART_HEIGHT }} className="mt-2 justify-center px-4">
        {noHistory ? (
          <Text className="px-6 text-center text-sm text-muted">
            El historial de {tf} no está disponible para este activo.{'\n'}Usá 1D para ver el precio real en vivo.
          </Text>
        ) : loading || !enough ? (
          <ActivityIndicator color={colors.muted} />
        ) : (
          <PriceChart
            mode={type}
            points={points}
            candles={candles}
            reference={tf === '1D' ? prevClose : undefined}
            live={tf === '1D' && isLive}
            height={CHART_HEIGHT}
            onScrub={setScrub}
          />
        )}
      </View>

      {src === 'iol' && tf !== '1D' && history && <Text className="mt-1 px-4 text-[10px] text-muted">Historial diario real (IOL).</Text>}
      {realData && tf === '1D' && (
        <Text className="mt-1 px-4 text-[10px] text-muted">Línea en vivo desde que abriste la app (el intradiario completo requiere un plan pago).</Text>
      )}

      {/* Selector de temporalidad (segmentado) */}
      <View className="mx-4 mt-3 flex-row rounded-xl border border-border bg-surface p-1">
        {TIMEFRAMES.map((t) => {
          const active = t === tf;
          return (
            <Pressable
              key={t}
              onPress={() => setTf(t)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              className={`flex-1 items-center rounded-lg py-2 ${active ? 'bg-surface2' : ''}`}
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
