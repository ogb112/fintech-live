/**
 * GET /api/ar-depth?symbol=GGAL&market=BCBA
 * Libro de órdenes (5 mejores puntas de compra y venta) desde IOL — solo lectura.
 */
const { iolGet, configured } = require('./_iol');

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

module.exports = async (req, res) => {
  const symbol = String((req.query && req.query.symbol) || '').toUpperCase();
  const market = ['BCBA', 'NYSE', 'NASDAQ'].includes(String((req.query && req.query.market) || '').toUpperCase()) ? String(req.query.market).toUpperCase() : 'BCBA';
  if (!configured() || !/^[A-Z0-9.]{1,12}$/.test(symbol)) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ok: false, bids: [], asks: [] });
    return;
  }
  for (const term of ['T1', 'T0']) {
    try {
      const d = await iolGet(`/broker/market-data/${symbol}/depth`, { market, term });
      const side = (arr) =>
        (arr || [])
          .map((l) => ({ price: num(l.price), size: num(l.size) }))
          .filter((l) => l.price && l.size)
          .slice(0, 5);
      const bids = side(d.bids);
      const asks = side(d.asks);
      if (!bids.length && !asks.length) continue; // sin puntas en este plazo: probar el otro
      res.setHeader('Cache-Control', 's-maxage=3, stale-while-revalidate=10');
      res.status(200).json({ ok: true, symbol, market, term, bids, asks, lastUpdated: d.last_updated || null });
      return;
    } catch (e) {
      /* probar el otro plazo */
    }
  }
  res.setHeader('Cache-Control', 's-maxage=10');
  res.status(200).json({ ok: false, bids: [], asks: [] });
};
