import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { API_BASE } from '@/config/api';
import { colors } from '@/config/theme';
import type { Asset } from '@/types/market';
import { formatCompact, formatNumber } from '@/utils/format';

type Level = { price: number; size: number };
type Book = { bids: Level[]; asks: Level[]; term?: string };

/**
 * Libro de órdenes (5 niveles) desde IOL, actualizado cada 5 s mientras la pantalla está abierta.
 * Las barras muestran el tamaño de cada punta en proporción al nivel más grande.
 */
export function OrderBook({ asset }: { asset: Asset }) {
  const [book, setBook] = useState<Book | null>(null);
  const [missing, setMissing] = useState(false);
  const market = asset.exchange === 'BYMA' ? 'BCBA' : asset.exchange;

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch(`${API_BASE}/api/ar-depth?symbol=${encodeURIComponent(asset.ticker)}&market=${market}`);
        const j = (await r.json()) as Book & { ok: boolean };
        if (!alive) return;
        if (j.ok) {
          setBook(j);
          setMissing(false);
        } else setMissing(true);
      } catch {
        if (alive) setMissing(true);
      }
    };
    load();
    const t = setInterval(load, 5_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [asset.ticker, market]);

  if (missing && !book) return null; // sin puntas (mercado sin ofertas o activo sin libro): no se muestra
  if (!book) return null;

  const max = Math.max(1, ...book.bids.map((l) => l.size), ...book.asks.map((l) => l.size));
  const bestBid = book.bids[0]?.price;
  const bestAsk = book.asks[0]?.price;
  const spread = bestBid && bestAsk ? bestAsk - bestBid : null;
  const rows = Math.max(book.bids.length, book.asks.length);

  return (
    <View className="mx-4 mt-6">
      <View className="mb-2 flex-row items-baseline justify-between">
        <Text className="text-base font-bold text-text">Libro de órdenes</Text>
        <Text className="text-[11px] text-muted">
          {spread != null ? `Spread ${formatNumber(spread)} (${formatNumber((spread / bestAsk!) * 100)}%)` : ''}
          {book.term ? ` · ${book.term === 'T0' ? 'CI' : '24 hs'}` : ''}
        </Text>
      </View>
      <View className="overflow-hidden rounded-2xl border border-border bg-surface">
        <View className="flex-row border-b border-border px-3 py-2">
          <Text className="flex-1 text-[11px] font-semibold text-muted">Cant.</Text>
          <Text className="flex-1 text-right text-[11px] font-semibold" style={{ color: colors.up }}>
            Compra
          </Text>
          <View className="w-3" />
          <Text className="flex-1 text-[11px] font-semibold" style={{ color: colors.down }}>
            Venta
          </Text>
          <Text className="flex-1 text-right text-[11px] font-semibold text-muted">Cant.</Text>
        </View>
        {Array.from({ length: rows }).map((_, i) => {
          const b = book.bids[i];
          const a = book.asks[i];
          return (
            <View key={i} className="flex-row items-center px-3 py-1.5">
              {/* Compra: barra crece hacia la izquierda desde el centro */}
              <View className="flex-[2] flex-row items-center justify-between">
                <View style={{ position: 'absolute', right: 0, top: -3, bottom: -3, width: b ? `${(b.size / max) * 100}%` : 0, backgroundColor: `${colors.up}22`, borderRadius: 4 }} />
                <Text className="text-[12px] text-muted" style={{ fontVariant: ['tabular-nums'] }}>
                  {b ? formatCompact(b.size) : ''}
                </Text>
                <Text className="text-[13px] font-semibold" style={{ color: colors.up, fontVariant: ['tabular-nums'] }}>
                  {b ? formatNumber(b.price) : '—'}
                </Text>
              </View>
              <View className="w-3" />
              {/* Venta: barra crece hacia la derecha */}
              <View className="flex-[2] flex-row items-center justify-between">
                <View style={{ position: 'absolute', left: 0, top: -3, bottom: -3, width: a ? `${(a.size / max) * 100}%` : 0, backgroundColor: `${colors.down}22`, borderRadius: 4 }} />
                <Text className="text-[13px] font-semibold" style={{ color: colors.down, fontVariant: ['tabular-nums'] }}>
                  {a ? formatNumber(a.price) : '—'}
                </Text>
                <Text className="text-[12px] text-muted" style={{ fontVariant: ['tabular-nums'] }}>
                  {a ? formatCompact(a.size) : ''}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
      <Text className="mt-1 text-[10px] text-muted">Puntas reales de IOL, se actualizan cada 5 s.</Text>
    </View>
  );
}
