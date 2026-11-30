/**
 * GET /api/quotes?symbols=AAPL,MSFT
 * Cotización actual de acciones de EE. UU. desde Finnhub (plan gratuito).
 * La clave se lee del entorno de Vercel: FINNHUB_KEY o EXPO_PUBLIC_FINNHUB_KEY.
 * Respuesta: { AAPL: { c, d, dp, h, l, o, pc, t }, ... }
 *   c = precio actual · pc = cierre anterior · o/h/l = apertura/máximo/mínimo · t = epoch (s)
 */
module.exports = async (req, res) => {
  const key = process.env.FINNHUB_KEY || process.env.EXPO_PUBLIC_FINNHUB_KEY;
  if (!key) {
    res.status(503).json({ error: 'Falta la clave de Finnhub en las variables de entorno de Vercel.' });
    return;
  }

  const symbols = String((req.query && req.query.symbols) || '')
    .toUpperCase()
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[A-Z.]{1,10}$/.test(s))
    .slice(0, 25);

  const out = {};
  await Promise.all(
    symbols.map(async (s) => {
      try {
        const r = await fetch(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(s)}&token=${encodeURIComponent(key)}`);
        if (!r.ok) return;
        const q = await r.json();
        if (q && typeof q.c === 'number' && q.c > 0) out[s] = q;
      } catch (e) {
        /* símbolo omitido */
      }
    }),
  );

  // Caché compartida en el CDN de Vercel: todos los visitantes comparten la misma consulta.
  res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=45');
  res.status(200).json(out);
};
