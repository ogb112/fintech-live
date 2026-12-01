import type { Asset, AssetInsight, Sentiment } from '@/types/market';
import { formatPct } from '@/utils/format';

/**
 * El celular NUNCA llama directo al LLM (API key, costos, control de contenido).
 * Llama a nuestro backend, que arma el contexto (cotización + noticias + fundamentals),
 * aplica el System Prompt de backend/prompts y valida la salida antes de devolverla.
 */
const API_URL = process.env.EXPO_PUBLIC_API_URL;

export async function fetchAssetInsight(asset: Asset, signal?: AbortSignal): Promise<AssetInsight> {
  if (API_URL) {
    const res = await fetch(`${API_URL}/insights/${encodeURIComponent(asset.id)}`, { signal });
    if (!res.ok) throw new Error(`Insight HTTP ${res.status}`);
    return (await res.json()) as AssetInsight;
  }
  return mockInsight(asset);
}

// ───────────── Mock para desarrollo (texto armado con los datos en vivo) ─────────────
async function mockInsight(asset: Asset): Promise<AssetInsight> {
  await new Promise((r) => setTimeout(r, 900));
  const pct = asset.quote.changePct;
  const dir = pct > 0.15 ? 'sube' : pct < -0.15 ? 'baja' : 'se mantiene estable';
  const label: Sentiment = pct > 0.8 ? 'ALCISTA' : pct < -0.8 ? 'BAJISTA' : 'NEUTRAL';

  let context: string;
  if (asset.type === 'CEDEAR' && asset.derived) {
    const d = asset.derived;
    context = `Al ser un CEDEAR, su precio en pesos combina dos cosas: la acción en Wall Street (${formatPct(d.underlyingChangePct)} hoy) y el dólar CCL (${formatPct(d.cclChangePct)}). ${Number.isFinite(d.premiumPct) ? `El CCL implícito del CEDEAR está ${d.premiumPct >= 0 ? 'con una prima' : 'con un descuento'} de ${Math.abs(d.premiumPct).toFixed(2)}% frente al CCL de mercado.` : ''}`;
  } else if (asset.type === 'AR_STOCK') {
    context = 'Las acciones locales suelen moverse en bloque con el riesgo país y las expectativas sobre tasas y tipo de cambio. El último balance trimestral mostró márgenes estables (dato de ejemplo).';
  } else {
    context = 'La empresa reportó su último balance trimestral en línea con lo esperado por el mercado. Las expectativas sobre la tasa de la Reserva Federal siguen influyendo en las acciones de crecimiento (dato de ejemplo).';
  }

  return {
    assetId: asset.id,
    generatedAt: Date.now(),
    dataAsOf: asset.quote.lastTickAt,
    whyMoving: `${asset.ticker} ${dir} ${formatPct(pct)} en la rueda de hoy. No hay una noticia puntual de la empresa que lo explique; el movimiento acompaña al sector y al índice general (texto de ejemplo generado sin backend).`,
    context,
    sentiment: {
      label,
      rationale:
        label === 'NEUTRAL'
          ? 'Variación acotada y volumen en línea con el promedio: el mercado no muestra una dirección clara.'
          : `Movimiento de ${formatPct(pct)} con volumen sostenido durante la jornada.`,
    },
    sources: [{ id: 'mock-1', title: 'Fuente de ejemplo' }],
    disclaimer: 'Resumen informativo generado por IA. No es una recomendación de compra o venta.',
  };
}
