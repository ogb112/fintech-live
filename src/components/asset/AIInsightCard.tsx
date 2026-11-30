import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { colors } from '@/config/theme';
import { useAssetInsight } from '@/hooks/useAssetInsight';
import type { Asset, Sentiment } from '@/types/market';
import { formatRelative } from '@/utils/format';

const SENTIMENT_STYLE: Record<Sentiment, { color: string; icon: keyof typeof Ionicons.glyphMap }> = {
  ALCISTA: { color: colors.up, icon: 'trending-up' },
  NEUTRAL: { color: colors.muted, icon: 'remove' },
  BAJISTA: { color: colors.down, icon: 'trending-down' },
};

/** Módulo "¿Qué está pasando con esta acción?" */
export function AIInsightCard({ asset }: { asset: Asset }) {
  const { data, loading, error, refresh } = useAssetInsight(asset);

  return (
    <View className="mx-4 mt-6 overflow-hidden rounded-2xl border border-accent/40 bg-surface">
      {/* Encabezado */}
      <View className="flex-row items-center justify-between border-b border-border px-4 py-3">
        <View className="flex-1 flex-row items-center">
          <Ionicons name="sparkles" size={16} color={colors.accent} />
          <Text className="ml-2 text-[15px] font-bold text-text">¿Qué está pasando con esta acción?</Text>
        </View>
        <Pressable onPress={refresh} hitSlop={10} accessibilityLabel="Actualizar resumen" disabled={loading}>
          <Ionicons name="refresh" size={16} color={loading ? colors.border : colors.muted} />
        </Pressable>
      </View>

      <View className="px-4 py-3">
        {loading && !data ? (
          <SkeletonLines />
        ) : error && !data ? (
          <Text className="text-sm text-down">{error}</Text>
        ) : data ? (
          <>
            <Point n={1} title="Por qué se mueve hoy" body={data.whyMoving} />
            <Point n={2} title={asset.type === 'CEDEAR' ? 'Contexto fundamental y cambiario' : 'Contexto fundamental'} body={data.context} />
            <View className="mt-3 flex-row">
              <Num n={3} />
              <View className="ml-3 flex-1">
                <Text className="text-xs font-semibold uppercase tracking-wide text-muted">Sentimiento del mercado</Text>
                <View
                  className="mt-1.5 flex-row items-center self-start rounded-full px-2.5 py-1"
                  style={{ backgroundColor: `${SENTIMENT_STYLE[data.sentiment.label].color}22` }}
                >
                  <Ionicons name={SENTIMENT_STYLE[data.sentiment.label].icon} size={14} color={SENTIMENT_STYLE[data.sentiment.label].color} />
                  <Text style={{ color: SENTIMENT_STYLE[data.sentiment.label].color }} className="ml-1 text-xs font-bold">
                    {data.sentiment.label}
                  </Text>
                </View>
                <Text className="mt-1.5 text-sm leading-5 text-text/90">{data.sentiment.rationale}</Text>
              </View>
            </View>

            <View className="mt-4 flex-row items-center justify-between">
              <Text className="text-[11px] text-muted">
                Generado por IA · {formatRelative(data.generatedAt)}
                {data.sources.length ? ` · ${data.sources.length} fuente${data.sources.length > 1 ? 's' : ''}` : ''}
              </Text>
              {loading && <ActivityIndicator size="small" color={colors.muted} />}
            </View>
            <Text className="mt-1 text-[11px] italic text-muted">{data.disclaimer}</Text>
          </>
        ) : null}
      </View>
    </View>
  );
}

const Num = ({ n }: { n: number }) => (
  <View className="h-6 w-6 items-center justify-center rounded-full bg-accent/20">
    <Text className="text-xs font-bold text-accent">{n}</Text>
  </View>
);

const Point = ({ n, title, body }: { n: number; title: string; body: string }) => (
  <View className="mt-3 flex-row first:mt-0">
    <Num n={n} />
    <View className="ml-3 flex-1">
      <Text className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</Text>
      <Text className="mt-1 text-sm leading-5 text-text/90">{body}</Text>
    </View>
  </View>
);

const SkeletonLines = () => (
  <View accessibilityLabel="Generando resumen">
    {[0.95, 0.8, 0.9, 0.6, 0.85, 0.5].map((w, i) => (
      <View key={i} className="mt-2 h-3 rounded bg-surface2" style={{ width: `${w * 100}%` }} />
    ))}
  </View>
);
