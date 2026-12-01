import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { colors } from '@/config/theme';
import { ASSETS, ASSET_BY_ID } from '@/mocks/assets';
import { useMarketStore } from '@/store/useMarketStore';
import type { AssetId, AssetType, Currency } from '@/types/market';
import { formatMoney, formatNumber } from '@/utils/format';
import { searchAssets } from '@/utils/search';
import { AssetLogo } from '../ui/AssetLogo';

/** Acepta "1.000.000,50", "1000000.5" o "1000". */
export function parseNum(s: string): number {
  const t = s.replace(/[^\d.,-]/g, '');
  if (!t) return NaN;
  if (t.includes(',')) return Number(t.replace(/\./g, '').replace(',', '.'));
  const dots = t.split('.').length - 1;
  if (dots > 1 || /^\d{1,3}\.\d{3}$/.test(t)) return Number(t.replace(/\./g, ''));
  return Number(t);
}
export const ok = (n: number) => Number.isFinite(n) && n > 0;

export function Field({ label, value, onChange, placeholder, suffix, hint, text }: { label: string; value: string; onChange: (s: string) => void; placeholder?: string; suffix?: string; hint?: string; text?: boolean }) {
  return (
    <View className="mt-3">
      <Text className="mb-1 text-[12px] text-muted">{label}</Text>
      <View className="flex-row items-center rounded-xl border border-border bg-surface px-3">
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          keyboardType={text ? 'numbers-and-punctuation' : 'decimal-pad'}
          inputMode={text ? 'text' : 'decimal'}
          className="flex-1 py-3 text-[16px] text-text"
          style={{ outlineStyle: 'none' } as object}
        />
        {suffix ? <Text className="ml-2 text-[13px] text-muted">{suffix}</Text> : null}
      </View>
      {hint ? <Text className="mt-1 text-[11px] text-muted">{hint}</Text> : null}
    </View>
  );
}

/** Buscador de activos con sugerencias; muestra el elegido con su precio en vivo. */
export function AssetPicker({ value, onChange, types, label = 'Activo' }: { value: AssetId | null; onChange: (id: AssetId | null) => void; types?: AssetType[]; label?: string }) {
  const [q, setQ] = useState('');
  const version = useMarketStore((s) => s.universeVersion);
  const results = useMemo(() => {
    if (!q.trim()) return [];
    const pool = types ? ASSETS.filter((a) => types.includes(a.type)) : ASSETS;
    return searchAssets(pool, q).slice(0, 5);
  }, [q, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const price = useMarketStore((s) => (value ? s.quotes[value]?.price : undefined));
  const meta = value ? ASSET_BY_ID[value] : null;

  if (meta) {
    return (
      <View className="mt-3">
        <Text className="mb-1 text-[12px] text-muted">{label}</Text>
        <View className="flex-row items-center rounded-xl border border-border bg-surface px-3 py-2.5">
          <AssetLogo id={meta.id} ticker={meta.ticker} size={30} />
          <View className="ml-2.5 flex-1">
            <Text className="text-[14px] font-semibold text-text" numberOfLines={1}>
              {meta.name}
            </Text>
            <Text className="text-[12px] text-muted">
              {meta.ticker} · {price ? formatMoney(price, meta.currency) : 'sin precio'}
            </Text>
          </View>
          <Pressable onPress={() => onChange(null)} hitSlop={8} accessibilityRole="button">
            <Text className="text-[13px] font-semibold text-accent">Cambiar</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  return (
    <View className="mt-3">
      <Text className="mb-1 text-[12px] text-muted">{label}</Text>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Buscá por ticker o empresa (ej. GGAL)"
        placeholderTextColor={colors.muted}
        autoCapitalize="characters"
        className="rounded-xl border border-border bg-surface px-3 py-3 text-[16px] text-text"
        style={{ outlineStyle: 'none' } as object}
      />
      {results.map((a) => (
        <Pressable
          key={a.id}
          onPress={() => {
            onChange(a.id);
            setQ('');
          }}
          className="flex-row items-center border-b border-border px-2 py-2.5 active:bg-surface"
        >
          <AssetLogo id={a.id} ticker={a.ticker} size={26} />
          <Text className="ml-2.5 text-[14px] font-semibold text-text">{a.ticker}</Text>
          <Text className="ml-2 flex-1 text-[12px] text-muted" numberOfLines={1}>
            {a.name}
          </Text>
          <Text className="text-[11px] text-muted">{a.type === 'CEDEAR' ? 'CEDEAR' : a.type === 'AR_STOCK' ? 'Argentina' : 'EE. UU.'}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Caja de resultado: un número grande y filas de detalle. */
export function Result({ title, big, color, rows, note }: { title: string; big: string; color?: string; rows?: [string, string][]; note?: string }) {
  return (
    <View className="mt-5 rounded-2xl bg-surface p-4">
      <Text className="text-[12px] text-muted">{title}</Text>
      <Text className="mt-1 text-[26px] font-bold text-text" style={{ color, fontVariant: ['tabular-nums'] }}>
        {big}
      </Text>
      {rows?.map(([k, v]) => (
        <View key={k} className="mt-2 flex-row justify-between">
          <Text className="text-[13px] text-muted">{k}</Text>
          <Text className="text-[13px] font-semibold text-text" style={{ fontVariant: ['tabular-nums'] }}>
            {v}
          </Text>
        </View>
      ))}
      {note ? <Text className="mt-3 text-[11px] leading-4 text-muted">{note}</Text> : null}
    </View>
  );
}

export const Empty = ({ text }: { text: string }) => <Text className="mt-5 text-center text-[13px] text-muted">{text}</Text>;

export const money = (v: number, c: Currency = 'ARS') => formatMoney(v, c);
export const pctTxt = (v: number) => `${v >= 0 ? '+' : ''}${formatNumber(v)}%`;
export const feeTxt = (f: number) => `${formatNumber(f * 100)}%`;
