import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { colors } from '@/config/theme';
import { useNow } from '@/hooks/useNow';
import { useNewsStore } from '@/store/useNewsStore';
import { useWatchlistStore } from '@/store/useWatchlistStore';
import { isNewsNew } from '@/utils/news';

export default function TabsLayout() {
  const count = useWatchlistStore((s) => s.ids.length);
  const now = useNow(60_000);
  const freshNews = useNewsStore((s) => s.items.filter((n) => isNewsNew(n, now)).length);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Mercados', tabBarIcon: ({ color, size }) => <Ionicons name="stats-chart" size={size - 2} color={color} /> }}
      />
      <Tabs.Screen
        name="news"
        options={{
          title: 'Noticias',
          tabBarBadge: freshNews > 0 ? '' : undefined, // punto si hay noticias de < 15 min
          tabBarBadgeStyle: { backgroundColor: colors.accent, minWidth: 8, maxHeight: 8, borderRadius: 4, marginTop: 4 },
          tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'newspaper' : 'newspaper-outline'} size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="stocken"
        options={{ title: 'Stocken', tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'sparkles' : 'sparkles-outline'} size={size - 2} color={color} /> }}
      />
      <Tabs.Screen
        name="tools"
        options={{ title: 'Herramientas', tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'calculator' : 'calculator-outline'} size={size - 2} color={color} /> }}
      />
      <Tabs.Screen
        name="watchlist"
        options={{
          title: 'Mi lista',
          tabBarBadge: count > 0 ? count : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.accent, fontSize: 10 },
          tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'star' : 'star-outline'} size={size - 2} color={color} />,
        }}
      />
    </Tabs>
  );
}
