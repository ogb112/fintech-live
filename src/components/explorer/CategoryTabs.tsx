import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors } from '@/config/theme';
import type { AssetType } from '@/types/market';

export type ExplorerTab = AssetType; // 'CEDEAR' | 'US_STOCK' | 'AR_STOCK'

export const TABS: { key: ExplorerTab; label: string }[] = [
  { key: 'CEDEAR', label: 'CEDEARs' },
  { key: 'US_STOCK', label: 'EE. UU.' },
  { key: 'AR_STOCK', label: 'Argentina' },
];

/** Pestañas con indicador animado (corre en el hilo de UI). */
export function CategoryTabs({ value, onChange }: { value: ExplorerTab; onChange: (t: ExplorerTab) => void }) {
  const [width, setWidth] = useState(0);
  const index = TABS.findIndex((t) => t.key === value);
  const x = useSharedValue(0);
  const tabW = width / TABS.length;

  useEffect(() => {
    x.value = withTiming(index * tabW, { duration: 220 });
  }, [index, tabW, x]);

  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View className="mt-3 border-b border-border" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityRole="tablist">
      <View className="flex-row">
        {TABS.map((t) => {
          const active = t.key === value;
          return (
            <Pressable
              key={t.key}
              onPress={() => onChange(t.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              className="flex-1 items-center py-2.5"
            >
              <Text className={`text-sm font-semibold ${active ? 'text-text' : 'text-muted'}`}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {width > 0 && (
        <Animated.View style={[{ position: 'absolute', bottom: -1, left: 0, width: tabW, alignItems: 'center' }, indicator]}>
          <View style={{ width: tabW * 0.45, height: 2.5, borderRadius: 2, backgroundColor: colors.accent }} />
        </Animated.View>
      )}
    </View>
  );
}
