import type { Currency } from '@/types/market';

const moneyFmt: Record<Currency, Intl.NumberFormat> = {
  USD: new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  ARS: new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 2, maximumFractionDigits: 2 }),
};
const numFmt = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatMoney = (v: number, c: Currency) => moneyFmt[c].format(v);
export const formatNumber = (v: number) => numFmt.format(v);

export const formatSigned = (v: number, suffix = '') =>
  `${v > 0 ? '+' : v < 0 ? '−' : ''}${numFmt.format(Math.abs(v))}${suffix}`;

export const formatPct = (v: number) => formatSigned(v, '%');

/** Notación compacta manual (Hermes no siempre soporta notation: 'compact'). */
export function formatCompact(v: number): string {
  if (!Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${numFmt.format(v / 1e9)} mil M`;
  if (abs >= 1e6) return `${numFmt.format(v / 1e6)} M`;
  if (abs >= 1e3) return `${numFmt.format(v / 1e3)} K`;
  return numFmt.format(v);
}

/** "14:32:07" en la zona horaria indicada. */
export const formatTime = (ts: number, timeZone = 'America/Argentina/Buenos_Aires') =>
  new Intl.DateTimeFormat('es-AR', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(ts);

export function formatRelative(ts: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return 'hace instantes';
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`;
}
