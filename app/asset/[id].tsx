import { useLocalSearchParams } from 'expo-router';
import { AssetDetailScreen } from '@/screens/AssetDetailScreen';

/** Ruta: /asset/CEDEAR:AAPL, /asset/US:MELI, /asset/BA:GGAL */
export default function AssetRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AssetDetailScreen id={decodeURIComponent(id)} />;
}
