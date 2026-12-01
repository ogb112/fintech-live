/**
 * GET /api/ar-bars?symbol=GGAL&days=365&market=BCBA|NYSE|NASDAQ
 * Historial diario real (OHLCV) desde IOL (BYMA por defecto). Una barra por día hábil.
 * Caché de 1 hora (el historial diario solo cambia al cierre).
 */
const { iolGet, configured } = require('./_iol');

const fmt = (d) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
};

module.exports = async (req, res) => {
  const symbol = String((req.query && req.query.symbol) || '').toUpperCase();
  const days = Math.min(Math.max(parseInt((req.query && req.query.days) || '365', 10) || 365, 5), 365 * 6);
  if (!configured() || !/^[A-Z0-9.]{1,12}$/.test(symbol)) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ok: false, bars: [] });
    return;
  }
  try {
    const to = new Date();
    const from = new Date(to.getTime() - days * 86_400_000);
    const market = ['BCBA', 'NYSE', 'NASDAQ'].includes(String(req.query.market || '').toUpperCase()) ? String(req.query.market).toUpperCase() : 'BCBA';
    const d = await iolGet(`/broker/market-data/${symbol}/bars`, { market, from: fmt(from), to: fmt(to) });
    const bars = (d.bars || [])
      .map((b) => ({ t: (b.timestamp || 0) * 1000 || Date.parse(b.datetime), o: b.open, h: b.high, l: b.low, c: b.close, v: b.volume }))
      .filter((b) => b.t && b.c)
      .sort((a, b) => a.t - b.t);
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=7200');
    res.status(200).json({ ok: true, symbol, bars });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ok: false, error: e.message, bars: [] });
  }
};
