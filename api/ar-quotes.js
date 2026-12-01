/**
 * GET /api/ar-quotes?symbols=GGAL,YPFD,AAPL&term=T1
 * Cotizaciones de BYMA (acciones locales y CEDEARs) desde IOL, con mejor compra/venta.
 * Caché de 4 s en el CDN de Vercel: todos los visitantes comparten la misma consulta a IOL.
 */
const { iolGet, configured, isAuthError } = require('./_iol');

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

async function quoteFor(symbol, term) {
  const terms = term === 'T0' ? ['T0', 'T1'] : ['T1', 'T0'];
  let lastErr = null;
  for (const t of terms) {
    try {
      const q = await iolGet(`/broker/market-data/${symbol}/quote`, { market: 'BCBA', term: t });
      const p = q.prices || {};
      const current = num(p.current) || num(p.close);
      if (!current) continue; // sin operaciones en este plazo: probar el otro
      let book = null;
      try {
        const d = await iolGet(`/broker/market-data/${symbol}/depth`, { market: 'BCBA', term: t });
        const bid = (d.bids || [])[0];
        const ask = (d.asks || [])[0];
        book = { bid: bid ? num(bid.price) : null, bidSize: bid ? num(bid.size) : null, ask: ask ? num(ask.price) : null, askSize: ask ? num(ask.size) : null };
      } catch (e) {
        /* sin puntas: seguimos con la cotización */
      }
      return {
        symbol,
        term: t,
        price: current,
        open: num(p.open),
        high: num(p.high),
        low: num(p.low),
        prevClose: num(p.previous_close),
        changePct: q.change ? num(q.change.percent) : null,
        volume: q.volume ? num(q.volume.shares) : null,
        lastUpdated: q.last_updated || null,
        ...(book || {}),
      };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('sin datos');
}

module.exports = async (req, res) => {
  if (!configured()) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ok: false, reason: 'not_configured', quotes: {} });
    return;
  }
  const symbols = String((req.query && req.query.symbols) || '')
    .toUpperCase()
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[A-Z0-9.]{1,12}$/.test(s))
    .slice(0, 30);
  const term = String((req.query && req.query.term) || process.env.IOL_TERM || 'T1').toUpperCase();

  // Una sola prueba de login antes de consultar todo: si falla, se corta acá.
  try {
    await iolGet('/broker/assets/types', { country: 'AR' });
  } catch (e) {
    if (isAuthError(e)) {
      res.setHeader('Cache-Control', 's-maxage=60');
      res.status(200).json({ ok: false, reason: 'auth_failed', message: e.message, quotes: {} });
      return;
    }
  }

  const quotes = {};
  const errors = {};
  await Promise.all(
    symbols.map(async (s) => {
      try {
        quotes[s] = await quoteFor(s, term);
      } catch (e) {
        errors[s] = e.message;
      }
    }),
  );

  const ok = Object.keys(quotes).length > 0;
  res.setHeader('Cache-Control', ok ? 's-maxage=4, stale-while-revalidate=10' : 'no-store');
  res.status(200).json({ ok, quotes, ...(Object.keys(errors).length ? { errors } : {}), updatedAt: Date.now() });
};
