import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { colors } from '@/config/theme';

/** Ícono de Stocken: destello sobre círculo violeta. */
export function StockenAvatar({ size = 30 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accent }} className="items-center justify-center">
      <Ionicons name="sparkles" size={size * 0.55} color="#fff" />
    </View>
  );
}
