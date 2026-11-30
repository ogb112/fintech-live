/**
 * Validación de la salida del LLM ANTES de enviarla a la app.
 * El prompt reduce el riesgo, pero no lo elimina: este filtro es la red de seguridad.
 *
 * Uso en el endpoint GET /insights/:id
 *   1. Armar contexto (cotización, CEDEAR, noticias) → JSON del System Prompt §3.
 *   2. Llamar al LLM con salida estructurada.
 *   3. validateInsight(raw, ctxNewsIds) → si falla, reintentar 1 vez con el error; si vuelve a fallar, 503.
 *   4. Cachear 5-10 min por activo (o invalidar ante noticia nueva / movimiento > 2 %).
 */
type Sentiment = 'ALCISTA' | 'NEUTRAL' | 'BAJISTA';

export interface RawInsight {
  status: 'ok' | 'insufficient_data';
  whyMoving: string;
  context: string;
  sentiment: { label: Sentiment; rationale: string };
  sources: string[];
}

/** Frases que implican recomendación. Se evalúan sin tildes y en minúsculas. */
// Se evita bloquear verbos sueltos ("Apple vende más iPhones" es un hecho válido);
// se apunta a construcciones de consejo o pronóstico.
const FORBIDDEN = [
  /\b(conviene|convendria|deberias|deberia considerar|te sugiero|sugerimos|recomiendo|recomendamos)\b/,
  /\b(buen|mal) momento (para|de)\b/,
  /\boportunidad de (compra|venta|entrada|salida)\b/,
  /\b(comprar|vender|entrar|salir|cargar|desarmar)\s+(ahora|ya|hoy mismo)\b/,
  /\b(aprovecha|aprovechar) (la|esta|el)\b/,
  /\bva a (subir|bajar|seguir (subiendo|bajando))\b/,
];

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

export function validateInsight(raw: unknown, allowedNewsIds: string[]): { ok: true; value: RawInsight } | { ok: false; reason: string } {
  const r = raw as RawInsight;
  if (!r || typeof r !== 'object') return { ok: false, reason: 'JSON inválido' };
  if (r.status === 'insufficient_data') return { ok: true, value: r };
  if (!['ALCISTA', 'NEUTRAL', 'BAJISTA'].includes(r.sentiment?.label)) return { ok: false, reason: 'Sentimiento inválido' };
  if (!r.whyMoving || r.whyMoving.length > 360) return { ok: false, reason: 'whyMoving vacío o demasiado largo' };
  if (!r.context || r.context.length > 360) return { ok: false, reason: 'context vacío o demasiado largo' };

  const text = normalize([r.whyMoving, r.context, r.sentiment.rationale].join(' '));
  const hit = FORBIDDEN.find((re) => re.test(text));
  if (hit) return { ok: false, reason: `Posible recomendación detectada (${hit.source})` };

  const unknown = (r.sources ?? []).filter((id) => !allowedNewsIds.includes(id));
  if (unknown.length) return { ok: false, reason: `Fuentes inexistentes: ${unknown.join(', ')}` };

  return { ok: true, value: r };
}
