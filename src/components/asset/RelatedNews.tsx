import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { colors } from '@/config/theme';
import { useNow } from '@/hooks/useNow';
import { useNewsStore } from '@/store/useNewsStore';
import type { Asset } from '@/types/market';
import { formatRelative } from '@/utils/format';
import { isNewsNew } from '@/utils/news';

/** Noticias que mencionan este activo (o su acción subyacente / su CEDEAR). */
export function RelatedNews({ asset }: { asset: Asset }) {
  const items = useNewsStore((s) => s.items);
  const now = useNow(30_000);
  const keys = useMemo(() => {
    const set = new Set<string>([asset.id]);
    if (asset.type === 'CEDEAR') set.add(asset.underlyingId);
    if (asset.type === 'US_STOCK') set.add(`CEDEAR:${asset.ticker}`);
    return set;
  }, [asset.id, asset.type, asset.ticker]);
  const related = useMemo(() => items.filter((n) => n.tickers.some((t) => keys.has(t))).slice(0, 4), [items, keys]);

  if (!related.length) return null;
  return (
    <View className="mx-4 mt-6">
      <Text className="mb-2 text-base font-bold text-text">Noticias relacionadas</Text>
      <View className="overflow-hidden rounded-2xl border border-border bg-surface">
        {related.map((n, i) => (
          <Pressable
            key={n.id}
            onPress={() => Linking.openURL(n.url)}
            accessibilityRole="link"
            className={`flex-row items-start px-4 py-3 active:opacity-70 ${i ? 'border-t border-border' : ''}`}
          >
            <View className="flex-1 pr-2">
              <Text className="text-[13px] font-semibold leading-5 text-text" numberOfLines={2}>
                {n.headline}
              </Text>
              <Text className="mt-0.5 text-[11px] text-muted">
                {isNewsNew(n, now) ? <Text className="font-bold text-accent">NUEVO · </Text> : null}
                {n.source.name} · {formatRelative(n.publishedAt, now)}
              </Text>
            </View>
            <Ionicons name="open-outline" size={14} color={colors.muted} style={{ marginTop: 3 }} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
