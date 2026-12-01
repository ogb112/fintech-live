/**
 * GET /api/iol-check — diagnóstico de la conexión con IOL (no muestra credenciales ni tokens).
 * Indica si el login funciona, qué tipos de activo y paneles existen, y una cotización de prueba.
 */
const { iolGet, configured } = require('./_iol');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!configured()) {
    res.status(200).json({ configured: false, login: 'sin credenciales (IOL_USERNAME / IOL_PASSWORD)' });
    return;
  }
  const out = { configured: true };
  try {
    out.assetTypesAR = await iolGet('/broker/assets/types', { country: 'AR' });
    out.login = 'ok';
  } catch (e) {
    out.login = 'error';
    out.status = e.status || null;
    out.message = e.message;
    res.status(200).json(out);
    return;
  }
  for (const term of ['T1', 'T0']) {
    try {
      const q = await iolGet('/broker/market-data/GGAL/quote', { market: 'BCBA', term });
      out[`sampleGGAL_${term}`] = { current: q.prices && q.prices.current, previous_close: q.prices && q.prices.previous_close, last_updated: q.last_updated };
    } catch (e) {
      out[`sampleGGAL_${term}`] = { error: e.message, status: e.status || null };
    }
  }
  try {
    out.panelsAcciones = await iolGet('/broker/assets/panels', { country: 'AR', asset_type: 'acciones' });
  } catch (e) {
    out.panelsAcciones = { error: e.message };
  }
  res.status(200).json(out);
};
