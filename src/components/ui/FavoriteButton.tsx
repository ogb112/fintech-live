import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { colors } from '@/config/theme';
import { useIsFavorite, useWatchlistStore } from '@/store/useWatchlistStore';
import type { AssetId } from '@/types/market';

/** Estrella de favorito con rebote al agregar. */
export function FavoriteButton({ id, ticker }: { id: AssetId; ticker: string }) {
  const fav = useIsFavorite(id);
  const toggle = useWatchlistStore((s) => s.toggle);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (fav) scale.value = withSequence(withTiming(1.35, { duration: 120 }), withSpring(1));
  }, [fav, scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      onPress={() => {
        const added = toggle(id);
        Haptics.impactAsync(added ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
      }}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityState={{ selected: fav }}
      accessibilityLabel={fav ? `Quitar ${ticker} de Mi lista` : `Agregar ${ticker} a Mi lista`}
    >
      <Animated.View style={style}>
        <Ionicons name={fav ? 'star' : 'star-outline'} size={22} color={fav ? colors.warn : colors.text} />
      </Animated.View>
    </Pressable>
  );
}
