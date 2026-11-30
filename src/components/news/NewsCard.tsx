import { Ionicons } from '@expo/vector-icons';
import { memo, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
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
  const simulated = useNewsStore((s) => s.source === 'mock');
  const isNew = isNewsNew(item, now);

  const toggle = () => {
    if (!open) loadQuickTake(item);
    setOpen((o) => !o);
  };

  return (
    <Pressable
      onPress={() => Linking.openURL(item.url)}
      accessibilityRole="link"
      accessibilityHint={`Abre la nota completa en ${item.source.name}`}
      className="mx-4 mt-3 rounded-2xl border border-border bg-surface p-4 active:opacity-80"
      style={isNew ? { borderLeftWidth: 3, borderLeftColor: colors.accent } : undefined}
    >
      <View className="flex-row items-center">
        {isNew && (
          <View className="mr-2 rounded bg-accent px-1.5 py-0.5">
            <Text className="text-[10px] font-bold tracking-wider text-white">NUEVO</Text>
          </View>
        )}
        <Text className="text-[11px] font-semibold text-text/80">{item.source.name}</Text>
        <Text className="text-[11px] text-muted"> · {formatRelative(item.publishedAt, now)}</Text>
        {item.lang === 'en' && (
          <View className="ml-2 rounded border border-border px-1">
            <Text className="text-[9px] font-semibold text-muted">EN</Text>
          </View>
        )}
        <View className="flex-1" />
        <Ionicons name="open-outline" size={13} color={colors.muted} />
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

      <Pressable onPress={toggle} hitSlop={6} accessibilityRole="button" accessibilityState={{ expanded: open }} className="mt-3 flex-row items-center self-start">
        <Ionicons name="reader-outline" size={13} color={colors.accent} />
        <Text className="ml-1 text-xs font-semibold text-accent">Resumen rápido</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={13} color={colors.accent} style={{ marginLeft: 2 }} />
      </Pressable>

      {open && (
        <View className="mt-2 rounded-xl bg-accent/10 p-3">
          {qt?.status === 'done' ? (
            <>
              <Text className="text-[13px] leading-5 text-text/90">{qt.text}</Text>
              <Text className="mt-1.5 text-[10px] text-muted">
                {simulated ? 'Noticia de ejemplo.' : `Extracto de ${item.source.name} + variaciones en vivo de la app.`} No es una recomendación de inversión.
              </Text>
            </>
          ) : (
            <Text className="text-xs text-muted">La fuente no incluye un extracto. Tocá la tarjeta para leer la nota completa.</Text>
          )}
        </View>
      )}
    </Pressable>
  );
}

export const NewsCard = memo(NewsCardBase);
