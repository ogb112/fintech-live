import { Ionicons } from '@expo/vector-icons';
import { useState, type ComponentProps, type ComponentType } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AveragePrice, BreakEven, BuyCalculator, CedearConverter, MepCalculator, RealReturn } from '@/components/tools/Calculators';
import { Field, feeTxt, parseNum } from '@/components/tools/ui';
import { DemoBanner } from '@/components/ui/DemoBanner';
import { colors } from '@/config/theme';
import { useFeeRate, useToolsStore } from '@/store/useToolsStore';

type Tool = { key: string; icon: ComponentProps<typeof Ionicons>['name']; title: string; desc: string; C: ComponentType };
const TOOLS: Tool[] = [
  { key: 'buy', icon: 'cart-outline', title: '¿Cuántas puedo comprar?', desc: 'Con tu plata y las comisiones incluidas', C: BuyCalculator },
  { key: 'be', icon: 'swap-vertical-outline', title: 'Precio para no perder', desc: 'A cuánto vender para salir hecho', C: BreakEven },
  { key: 'avg', icon: 'layers-outline', title: 'Precio promedio', desc: 'Si compraste varias veces el mismo papel', C: AveragePrice },
  { key: 'cedear', icon: 'git-compare-outline', title: 'Conversor CEDEAR', desc: 'CEDEARs ↔ acciones y si está caro o barato', C: CedearConverter },
  { key: 'mep', icon: 'cash-outline', title: 'Dólar MEP con bonos', desc: 'Cuántos dólares obtenés con AL30', C: MepCalculator },
  { key: 'real', icon: 'trending-up-outline', title: '¿Le gané a la inflación?', desc: 'Tu ganancia real y en dólares', C: RealReturn },
];

/** Pestaña Herramientas: calculadoras que usan los precios en vivo y las comisiones del usuario. */
export function ToolsScreen() {
  const [active, setActive] = useState<Tool | null>(null);
  const fee = useFeeRate();

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      <DemoBanner />
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {active ? (
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
            <Pressable onPress={() => setActive(null)} hitSlop={10} className="mb-2 flex-row items-center" accessibilityRole="button" accessibilityLabel="Volver a herramientas">
              <Ionicons name="chevron-back" size={20} color={colors.muted} />
              <Text className="text-[14px] text-muted">Herramientas</Text>
            </Pressable>
            <Text className="text-2xl font-bold text-text">{active.title}</Text>
            <Text className="mt-0.5 text-[13px] text-muted">
              {active.desc} · comisiones {feeTxt(fee)}
            </Text>
            <active.C />
            <Text className="mt-6 text-center text-[10px] leading-4 text-muted">Cálculos aproximados con fines informativos. No es una recomendación de inversión.</Text>
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
            <Text className="text-2xl font-bold text-text">Herramientas</Text>
            <Text className="mt-0.5 text-[13px] text-muted">Calculadoras con precios en vivo</Text>
            <FeeSettings />
            <View className="mt-4 gap-2.5">
              {TOOLS.map((t) => (
                <Pressable key={t.key} onPress={() => setActive(t)} className="flex-row items-center rounded-2xl bg-surface p-4 active:opacity-80" accessibilityRole="button">
                  <View className="h-11 w-11 items-center justify-center rounded-xl bg-accent/20">
                    <Ionicons name={t.icon} size={22} color={colors.text} />
                  </View>
                  <View className="ml-3 flex-1">
                    <Text className="text-[15px] font-semibold text-text">{t.title}</Text>
                    <Text className="mt-0.5 text-[12px] text-muted">{t.desc}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                </Pressable>
              ))}
            </View>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** "Mis comisiones": se cargan una vez y quedan guardadas en el celular. */
function FeeSettings() {
  const { commissionPct, marketFeePct, withVat, set } = useToolsStore();
  const fee = useFeeRate();
  const [open, setOpen] = useState(false);
  const [c, setC] = useState(String(commissionPct).replace('.', ','));
  const [d, setD] = useState(String(marketFeePct).replace('.', ','));
  const save = (k: 'commissionPct' | 'marketFeePct', v: string) => {
    const n = parseNum(v);
    if (Number.isFinite(n) && n >= 0 && n < 10) set({ [k]: n });
  };
  return (
    <View className="mt-4 rounded-2xl border border-border p-4">
      <Pressable onPress={() => setOpen((o) => !o)} className="flex-row items-center" accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <Ionicons name="settings-outline" size={18} color={colors.muted} />
        <View className="ml-2.5 flex-1">
          <Text className="text-[14px] font-semibold text-text">Mis comisiones</Text>
          <Text className="text-[12px] text-muted">{feeTxt(fee)} por operación (compra o venta)</Text>
        </View>
        <Text className="text-[13px] font-semibold text-accent">{open ? 'Listo' : 'Editar'}</Text>
      </Pressable>
      {open && (
        <View>
          <Field label="Comisión del broker" value={c} onChange={(v) => (setC(v), save('commissionPct', v))} suffix="%" />
          <Field label="Derechos de mercado" value={d} onChange={(v) => (setD(v), save('marketFeePct', v))} suffix="%" />
          <View className="mt-3 flex-row items-center justify-between">
            <Text className="text-[13px] text-text">Sumar IVA (21 %) a la comisión</Text>
            <Switch value={withVat} onValueChange={(v) => set({ withVat: v })} trackColor={{ true: colors.accent }} />
          </View>
          <Text className="mt-3 text-[11px] leading-4 text-muted">
            Los valores iniciales son de ejemplo. Buscá los de tu cuenta en el tarifario de tu broker y cargalos acá: quedan guardados en este celular.
          </Text>
        </View>
      )}
    </View>
  );
}
