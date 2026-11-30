import '../global.css';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View, type ViewStyle } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '@/config/theme';
import { realtime } from '@/services/realtime/RealtimeManager';
import { startNewsFeed } from '@/services/news/newsService';
import { startWatchlistSync } from '@/services/watchlist/watchlistSync';

export default function RootLayout() {
  useEffect(() => {
    realtime.start();
    startWatchlistSync();
    startNewsFeed();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: Platform.OS === 'web' ? '#05070B' : colors.bg }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <View style={Platform.OS === 'web' ? webFrame : { flex: 1 }}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }} />
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** En pantallas anchas (compu) la app se muestra en una columna de 520 px, como un teléfono. */
const webFrame: ViewStyle = {
  flex: 1,
  width: '100%',
  maxWidth: 520,
  alignSelf: 'center',
  borderLeftWidth: 1,
  borderRightWidth: 1,
  borderColor: colors.border,
  overflow: 'hidden',
};
