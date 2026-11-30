import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Pressable, Text, View } from 'react-native';
import { colors } from '@/config/theme';
import { ASSET_BY_ID } from '@/mocks/assets';
import { useWatchlistStore } from '@/store/useWatchlistStore';
import type { AssetId } from '@/types/market';

const TYPE_LABEL = { US_STOCK: 'EE. UU.', AR_STOCK: 'BYMA', CEDEAR: 'CEDEAR' } as const;

interface Props {
  id: AssetId;
  drag: () => void; // lo provee DraggableFlatList
  isActive: boolean; // true mientras se arrastra esta fila
}

/** Fila en modo edición: quitar a la izquierda, manija de arrastre (≡) a la derecha. */
export function EditableRow({ id, drag, isActive }: Props) {
  const meta = ASSET_BY_ID[id];
  const remove = useWatchlistStore((s) => s.remove);
  if (!meta) return null;

  return (
    <View
      className="flex-row items-center px-4 py-3"
      style={{
        backgroundColor: isActive ? colors.surface2 : colors.bg,
        borderRadius: isActive ? 12 : 0,
        shadowColor: '#000',
        shadowOpacity: isActive ? 0.4 : 0,
        shadowRadius: 12,
        elevation: isActive ? 8 : 0,
      }}
    >
      <Pressable
        onPress={() => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          remove(id);
        }}
        hitSlop={8}
        disabled={isActive}
        accessibilityLabel={`Quitar ${meta.ticker} de la lista`}
      >
        <Ionicons name="remove-circle" size={24} color={colors.down} />
      </Pressable>

      <View className="ml-3 flex-1">
        <Text className="text-[15px] font-bold text-text">{meta.ticker}</Text>
        <Text className="text-xs text-muted" numberOfLines={1}>
          {TYPE_LABEL[meta.type]} · {meta.name}
        </Text>
      </View>

      {/* Manija: se arrastra al tocarla (sin esperar long-press) */}
      <Pressable
        onPressIn={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          drag();
        }}
        hitSlop={12}
        accessibilityLabel={`Mover ${meta.ticker}. Mantené y arrastrá para reordenar`}
        className="h-10 w-10 items-center justify-center"
      >
        <Ionicons name="reorder-three" size={26} color={isActive ? colors.text : colors.muted} />
      </Pressable>
    </View>
  );
}
