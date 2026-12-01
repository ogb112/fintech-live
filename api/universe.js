/**
 * GET /api/universe?type=AR|CEDEAR|US
 * Todos los activos de una categoría con su cotización actual, desde el screener de IOL (solo lectura):
 *  - AR:     acciones del panel general de BYMA (~100)
 *  - CEDEAR: todos los CEDEARs (~1.075)
 *  - US:     acciones de NYSE y NASDAQ (~3.100)
 * Formato compacto (filas en lugar de objetos) para que la respuesta pese poco.
 */
const { iolGet, configured, isAuthError } = require('./_iol');

const SRC = {
  AR: { country: 'AR', asset_type: 'acciones', panel: 'argaccionespanelgeneral', term: 'T1', ttl: 8 },
  CEDEAR: { country: 'AR', asset_type: 'cedears', panel: 'argcedearstodos', term: 'T1', ttl: 8 },
  US: { country: 'US', asset_type: 'acciones', panel: 'todos', term: 'T0', ttl: 25 },
};
const COLS = ['symbol', 'name', 'market', 'last', 'prevClose', 'open', 'high', 'low', 'volume', 'bid', 'ask', 'bidSize', 'askSize'];

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const pos = (v) => (num(v) && v > 0 ? v : null);
const r4 = (v) => (v == null ? null : Math.round(v * 10000) / 10000);

module.exports = async (req, res) => {
  const type = String((req.query && req.query.type) || '').toUpperCase();
  const cfg = SRC[type];
  if (!cfg) {
    res.status(400).json({ ok: false, reason: 'bad_type' });
    return;
  }
  if (!configured()) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ok: false, reason: 'not_configured' });
    return;
  }
  try {
    const data = await iolGet('/broker/market-data/screener', { country: cfg.country, asset_type: cfg.asset_type, panel: cfg.panel, term: cfg.term });
    const rows = (Array.isArray(data) ? data : [])
      .map((it) => {
        const ins = it.instrument || {};
        const q = it.quotes || {};
        const b = it.book || {};
        const symbol = String(ins.symbol || '').toUpperCase();
        const last = pos(q.last) || pos(q.close);
        if (!symbol || !last) return null; // sin precio: no se muestra
        const cp = num(q.change_percent);
        // El cierre anterior se deriva de la variación (el campo "close" no es consistente entre mercados).
        const prev = cp != null && cp > -99 ? last / (1 + cp / 100) : pos(q.close) || last;
        return [
          symbol,
          String(ins.name || symbol).trim(),
          String(ins.market || '').toUpperCase(),
          last,
          r4(prev),
          pos(q.open),
          pos(q.high),
          pos(q.low),
          num(q.volume),
          pos(b.bid && b.bid.price),
          pos(b.ask && b.ask.price),
          pos(b.bid && b.bid.size),
          pos(b.ask && b.ask.size),
        ];
      })
      .filter(Boolean);
    res.setHeader('Cache-Control', `s-maxage=${cfg.ttl}, stale-while-revalidate=${cfg.ttl * 3}`);
    res.status(200).json({ ok: true, type, cols: COLS, rows, updatedAt: Date.now() });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ok: false, reason: isAuthError(e) ? 'auth_failed' : 'error', message: e.message });
  }
};
