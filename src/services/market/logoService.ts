import { ASSET_BY_ID } from '@/mocks/assets';
import type { AssetId } from '@/types/market';

/**
 * Logos oficiales de las empresas (imágenes públicas por ticker de EE. UU.).
 * - CEDEAR → logo de su acción subyacente (el CEDEAR de Apple muestra el logo de Apple).
 * - Acción argentina → logo de su ADR en Nueva York cuando existe (YPFD → YPF, PAMP → PAM…).
 * - Si no hay logo, la imagen falla y la app muestra la inicial con color (no se dibujan logos a mano).
 */
const LOGO_BASE = 'https://financialmodelingprep.com/image-stock/';

/** Ticker de BYMA → ticker del ADR en Nueva York (misma empresa). */
const AR_ADR: Record<string, string> = {
  GGAL: 'GGAL', YPFD: 'YPF', PAMP: 'PAM', BMA: 'BMA', BBAR: 'BBAR', SUPV: 'SUPV', CEPU: 'CEPU', EDN: 'EDN',
  LOMA: 'LOMA', TECO2: 'TEO', TGSU2: 'TGS', CRES: 'CRESY', IRSA: 'IRS', VIST: 'VIST', MELI: 'MELI', GLOB: 'GLOB',
  DESP: 'DESP', BIOX: 'BIOX', TEN: 'TS', TS: 'TS', TX: 'TX', ADGO: 'AGRO',
};

const failed = new Set<string>();

export function logoUrl(id: AssetId): string | null {
  const m = ASSET_BY_ID[id];
  if (!m) return null;
  if (m.logoUrl) return m.logoUrl;
  let sym: string | undefined;
  if (m.type === 'AR_STOCK') sym = AR_ADR[m.ticker];
  else if (m.type === 'CEDEAR') sym = (m.underlyingId ?? '').split(':')[1] || m.ticker;
  else sym = m.ticker;
  if (!sym) return null;
  const url = `${LOGO_BASE}${sym.replace(/\./g, '-')}.png`;
  return failed.has(url) ? null : url;
}

/** Se recuerda el fallo para no volver a pedir una imagen que no existe. */
export const markLogoFailed = (url: string) => failed.add(url);
