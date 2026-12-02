import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { StockenAvatar } from '@/components/stocken/StockenAvatar';
import { useStockenStore } from '@/store/useStockenStore';
import type { Asset } from '@/types/market';

/** En el Detalle: atajos para preguntarle a Stocken por esta acción. */
export function StockenCard({ asset }: { asset: Asset }) {
  const ask = useStockenStore((s) => s.ask);
  const go = (q: string) => {
    ask(q, asset.id);
    router.push('/stocken');
  };
  const qs = [`¿Por qué se movió ${asset.ticker} hoy?`, `¿Qué noticias hay de ${asset.ticker}?`, `¿Cómo le fue a ${asset.ticker} este mes?`];
  return (
    <View className="mx-4 mt-6 rounded-2xl border border-accent/40 bg-accent/10 p-4">
      <View className="flex-row items-center">
        <StockenAvatar size={28} />
        <View className="ml-2.5">
          <Text className="text-[15px] font-bold text-text">Preguntale a Stocken</Text>
          <Text className="text-[12px] text-muted">IA con noticias y precios reales</Text>
        </View>
      </View>
      <View className="mt-3 gap-2">
        {qs.map((q) => (
          <Pressable key={q} onPress={() => go(q)} className="rounded-xl bg-bg/60 px-3 py-2.5 active:opacity-70" accessibilityRole="button">
            <Text className="text-[14px] text-text">{q}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
