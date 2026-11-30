import { Ionicons } from '@expo/vector-icons';
import { Pressable, TextInput, View } from 'react-native';
import { colors } from '@/config/theme';

interface Props {
  value: string;
  onChange: (v: string) => void;
}

/** Buscador global: filtra al tipear, sin botón de "buscar". */
export function SearchBar({ value, onChange }: Props) {
  return (
    <View className="mx-4 mt-3 flex-row items-center rounded-xl border border-border bg-surface px-3">
      <Ionicons name="search" size={17} color={colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="Buscar por ticker o empresa (AAPL, GGAL, MELI…)"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="never"
        accessibilityLabel="Buscar activos"
        className="ml-2 flex-1 py-2.5 text-[15px] text-text"
      />
      {value.length > 0 && (
        <Pressable onPress={() => onChange('')} hitSlop={10} accessibilityLabel="Borrar búsqueda">
          <Ionicons name="close-circle" size={18} color={colors.muted} />
        </Pressable>
      )}
    </View>
  );
}
