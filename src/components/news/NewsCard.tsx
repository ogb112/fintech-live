import { Ionicons } from '@expo/vector-icons';
import { memo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import { colors } from '@/config/theme';
import { loadQuickTake } from '@/services/news/newsService';
import { useNewsStore } from '@/store/useNewsStore';
import type { NewsItem } from '@/types/market';
import { formatRelative } from '@/utils/format';
import { isNewsNew } from '@/utils/news';
import { TickerChip } from './TickerChip';

function NewsCardBase({ item, now }: { item: NewsItem; now: number }) {
  const [open, setOpen] = useState(false);
  const qt = useNewsStore((s) => s.quickTakes[item.id]);
  const isNew = isNewsNew(item, now);

  const toggleQuickTake = () => {
    if (!open) loadQuickTake(item);
    setOpen((o) => !o);
  };

  return (
    <Pressable
      onPress={() => Linking.openURL(item.url)}
      accessibilityRole="link"
      accessibilityHint="Abre la nota completa"
      className="mx-4 mt-3 rounded-2xl border border-border bg-surface p-4 active:opacity-80"
    >
      {/* Meta: NUEVO · fuente · hace X min */}
      <View className="flex-row items-center">
        {isNew && (
          <View className="mr-2 rounded bg-accent px-1.5 py-0.5">
            <Text className="text-[10px] font-bold tracking-wider text-white">NUEVO</Text>
          </View>
        )}
        {item.isBreaking && !isNew && <Ionicons name="flash" size={12} color={colors.warn} style={{ marginRight: 4 }} />}
        <Text className="text-[11px] font-semibold text-muted">{item.source.name}</Text>
        <Text className="text-[11px] text-muted"> · {formatRelative(item.publishedAt, now)}</Text>
      </View>

      <Text className="mt-2 text-[15px] font-semibold leading-5 text-text" numberOfLines={3}>
        {item.headline}
      </Text>

      {item.tickers.length > 0 && (
        <View className="mt-1 flex-row flex-wrap">
          {item.tickers.map((id) => (
            <TickerChip key={id} id={id} />
          ))}
        </View>
      )}

      {/* Resumen rápido (IA, bajo demanda) */}
      <Pressable
        onPress={toggleQuickTake}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="mt-3 flex-row items-center self-start"
      >
        <Ionicons name="sparkles" size={13} color={colors.accent} />
        <Text className="ml-1 text-xs font-semibold text-accent">Resumen rápido</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={13} color={colors.accent} style={{ marginLeft: 2 }} />
      </Pressable>

      {open && (
        <View className="mt-2 rounded-xl bg-accent/10 p-3">
          {qt?.status === 'done' ? (
            <>
              <Text className="text-[13px] leading-5 text-text/90" numberOfLines={3}>
                {qt.text}
              </Text>
              <Text className="mt-1 text-[10px] italic text-muted">Generado por IA · no es una recomendación de inversión</Text>
            </>
          ) : qt?.status === 'error' ? (
            <Pressable onPress={() => loadQuickTakeRetry(item)}>
              <Text className="text-xs text-down">No pudimos generar el resumen. Tocá para reintentar.</Text>
            </Pressable>
          ) : (
            <ActivityIndicator size="small" color={colors.accent} />
          )}
        </View>
      )}
    </Pressable>
  );
}

/** Reintento: limpia el estado de error para que loadQuickTake vuelva a pedirlo. */
function loadQuickTakeRetry(item: NewsItem) {
  const s = useNewsStore.getState();
  const { [item.id]: _, ...rest } = s.quickTakes;
  useNewsStore.setState({ quickTakes: rest });
  loadQuickTake(item);
}

export const NewsCard = memo(NewsCardBase);
