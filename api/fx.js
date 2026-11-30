/**
 * GET /api/fx
 * Dólar MEP y CCL (DolarApi.com) + cierre del día hábil anterior y riesgo país (ArgentinaDatos).
 * Fuentes gratuitas y sin clave. Se cachea 60 s en el CDN de Vercel.
 */
const getJSON = async (url) => {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return r.json();
};

const todayAR = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date()); // YYYY-MM-DD
const normDate = (s) => String(s || '').slice(0, 10).replace(/\//g, '-');

/** Cotización de venta del último día anterior a hoy (para calcular la variación diaria). */
async function prevClose(casa) {
  try {
    const hist = await getJSON(`https://api.argentinadatos.com/v1/cotizaciones/dolares/${casa}`);
    const today = todayAR();
    const past = (Array.isArray(hist) ? hist : [])
      .filter((x) => normDate(x.fecha) < today && typeof x.venta === 'number')
      .sort((a, b) => (normDate(a.fecha) < normDate(b.fecha) ? -1 : 1));
    return past.length ? past[past.length - 1].venta : null;
  } catch (e) {
    return null;
  }
}

const val = (p) => (p.status === 'fulfilled' ? p.value : null);

module.exports = async (req, res) => {
  const [mep, ccl, mepPrev, cclPrev, rp] = await Promise.allSettled([
    getJSON('https://dolarapi.com/v1/dolares/bolsa'),
    getJSON('https://dolarapi.com/v1/dolares/contadoconliqui'),
    prevClose('bolsa'),
    prevClose('contadoconliqui'),
    getJSON('https://api.argentinadatos.com/v1/finanzas/indices/riesgo-pais/ultimo'),
  ]);

  const pack = (cur, prev) =>
    cur && typeof cur.venta === 'number'
      ? { compra: cur.compra, venta: cur.venta, prev: typeof prev === 'number' ? prev : null, updatedAt: cur.fechaActualizacion || null }
      : null;

  const riesgo = val(rp);
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');
  res.status(200).json({
    mep: pack(val(mep), val(mepPrev)),
    ccl: pack(val(ccl), val(cclPrev)),
    riesgoPais: riesgo && typeof riesgo.valor === 'number' ? { valor: riesgo.valor, fecha: riesgo.fecha || null } : null,
    fuentes: ['dolarapi.com', 'argentinadatos.com'],
  });
};
