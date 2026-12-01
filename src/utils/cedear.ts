import type { CedearDerived, CedearRatio, Quote } from '@/types/market';

/** Acciones subyacentes que representa 1 CEDEAR. Ratio 20:1 → 0.05 */
export const sharesPerCedear = (r?: CedearRatio) => (r ? r.shares / r.cedears : NaN);

export const formatRatio = (r?: CedearRatio) => (r ? `${r.cedears}:${r.shares}` : '—');

/**
 * Fórmulas clave:
 *   CCL implícito       = precioCEDEAR_ARS / (precioAcción_USD × acciones por CEDEAR)
 *   Precio teórico ARS  = precioAcción_USD × CCL_ref × acciones por CEDEAR
 *   Prima / descuento   = CCL implícito / CCL_ref − 1
 *   Var. explicada      = (1 + Δacción)(1 + ΔCCL) − 1
 */
export function computeCedearDerived(
  cedearQuote: Quote,
  underlying: Quote,
  ratio: CedearRatio | undefined,
  ccl: { value: number; changePct: number },
): CedearDerived {
  const spc = sharesPerCedear(ratio);
  const impliedCCL = cedearQuote.price / (underlying.price * spc);
  const theoreticalPriceARS = underlying.price * ccl.value * spc;
  const explained = ((1 + underlying.changePct / 100) * (1 + ccl.changePct / 100) - 1) * 100;

  return {
    referenceCCL: ccl.value,
    impliedCCL,
    premiumPct: (impliedCCL / ccl.value - 1) * 100,
    priceUSD: cedearQuote.price / ccl.value,
    theoreticalPriceARS,
    underlyingPriceUSD: underlying.price,
    underlyingChangePct: underlying.changePct,
    cclChangePct: ccl.changePct,
    explainedChangePct: explained,
  };
}
