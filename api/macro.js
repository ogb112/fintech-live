/**
 * GET /api/macro?from=YYYY-MM-DD
 * Inflación acumulada (INDEC, vía ArgentinaDatos) desde el mes de `from` hasta el último dato publicado,
 * y dólar MEP de esa fecha y de hoy. Fuentes gratuitas y sin clave.
 */
const getJSON = async (url) => {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return r.json();
};
const d10 = (s) => String(s || '').slice(0, 10).replace(/\//g, '-');

module.exports = async (req, res) => {
  const from = d10(req.query && req.query.from);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) {
    res.status(400).json({ ok: false, error: 'Fecha inválida (usar AAAA-MM-DD)' });
    return;
  }
  const [inf, mepHist, mepNow] = await Promise.allSettled([
    getJSON('https://api.argentinadatos.com/v1/finanzas/indices/inflacion'),
    getJSON('https://api.argentinadatos.com/v1/cotizaciones/dolares/bolsa'),
    getJSON('https://dolarapi.com/v1/dolares/bolsa'),
  ]);

  let inflacion = null;
  if (inf.status === 'fulfilled' && Array.isArray(inf.value)) {
    const fromMonth = from.slice(0, 7);
    // Se cuenta el mes de inicio completo (el INDEC publica datos mensuales).
    const months = inf.value
      .filter((x) => typeof x.valor === 'number' && d10(x.fecha).slice(0, 7) >= fromMonth)
      .sort((a, b) => (d10(a.fecha) < d10(b.fecha) ? -1 : 1));
    if (months.length) {
      const acc = months.reduce((f, x) => f * (1 + x.valor / 100), 1) - 1;
      inflacion = { pct: acc * 100, desde: d10(months[0].fecha).slice(0, 7), hasta: d10(months[months.length - 1].fecha).slice(0, 7), meses: months.length };
    } else {
      inflacion = { pct: 0, desde: fromMonth, hasta: null, meses: 0 };
    }
  }

  let mepDesde = null;
  if (mepHist.status === 'fulfilled' && Array.isArray(mepHist.value)) {
    const rows = mepHist.value.filter((x) => typeof x.venta === 'number').sort((a, b) => (d10(a.fecha) < d10(b.fecha) ? -1 : 1));
    // Último valor publicado en o antes de la fecha; si la fecha es anterior al primer dato, el primero.
    let pick = null;
    for (const r of rows) {
      if (d10(r.fecha) <= from) pick = r;
      else break;
    }
    pick = pick || rows[0] || null;
    if (pick) mepDesde = { valor: pick.venta, fecha: d10(pick.fecha) };
  }
  const mepHoy = mepNow.status === 'fulfilled' && typeof mepNow.value.venta === 'number' ? mepNow.value.venta : null;

  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
  res.status(200).json({ ok: true, from, inflacion, mepDesde, mepHoy });
};
