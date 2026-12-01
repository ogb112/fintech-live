/**
 * Cliente mínimo de la API de IOL Inversiones — SOLO LECTURA.
 * Este módulo expone únicamente el login y GETs de datos de mercado.
 * No existe acá (ni en ningún otro archivo del proyecto) código para crear órdenes,
 * cauciones ni operaciones de FCI: aunque las credenciales lo permitan, la app no puede operar.
 *
 * Credenciales: variables de entorno de Vercel IOL_USERNAME / IOL_PASSWORD (solo servidor).
 * El archivo empieza con "_" para que Vercel no lo publique como endpoint.
 */
const BASE = 'https://api.iolinversiones.com';

// Lista blanca de rutas permitidas (todas GET de datos de mercado).
const ALLOWED = [/^\/broker\/market-data\/[A-Z0-9.]+\/(quote|depth|bars)$/, /^\/broker\/market-data\/screener$/, /^\/broker\/assets\/(types|panels)$/];

// Caché del token en la instancia (las funciones "calientes" de Vercel la reutilizan).
let session = null; // { access, refresh, exp }

class IolError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const creds = () => ({
  username: (process.env.IOL_USERNAME || '').trim(),
  password: process.env.IOL_PASSWORD || '',
});

const configured = () => !!(creds().username && creds().password);

async function auth(body) {
  const r = await fetch(`${BASE}/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  let j = null;
  try {
    j = await r.json();
  } catch (e) {
    /* respuesta no JSON */
  }
  if (!r.ok || !j || !j.data || !j.data.access_token) {
    const msg = (j && j.error && (j.error.message || j.error.code)) || `HTTP ${r.status}`;
    throw new IolError(`Login IOL: ${msg}`, r.status);
  }
  const d = j.data;
  session = { access: d.access_token, refresh: d.refresh_token, exp: Date.now() + Math.max(30, (d.expires_in || 600) - 60) * 1000 };
  return session.access;
}

let pending = null; // login en curso compartido (evita logins duplicados en paralelo)
// Si IOL rechaza las credenciales, no se reintenta por 15 min: evita bloquear la cuenta por intentos fallidos.
const AUTH_COOLDOWN_MS = 15 * 60 * 1000;
let authFailed = null; // { until, message, status }

async function token() {
  if (session && Date.now() < session.exp) return session.access;
  if (authFailed && Date.now() < authFailed.until) throw new IolError(authFailed.message, authFailed.status);
  if (pending) return pending;
  pending = renew().finally(() => {
    pending = null;
  });
  return pending;
}

async function renew() {
  if (session && session.refresh) {
    try {
      return await auth({ grant_type: 'refresh_token', refresh_token: session.refresh });
    } catch (e) {
      session = null; // refresh vencido: login completo
    }
  }
  const { username, password } = creds();
  try {
    return await auth({ grant_type: 'password', username, password });
  } catch (e) {
    if (e.status === 400 || e.status === 401 || e.status === 403) authFailed = { until: Date.now() + AUTH_COOLDOWN_MS, message: e.message, status: e.status };
    throw e;
  }
}

/** GET a un endpoint de datos de mercado (lista blanca). Reintenta 1 vez si el token expiró. */
async function iolGet(path, query = {}) {
  if (!ALLOWED.some((re) => re.test(path))) throw new IolError(`Ruta no permitida: ${path}`, 400);
  const qs = new URLSearchParams(query).toString();
  for (let attempt = 0; attempt < 2; attempt++) {
    const t = await token();
    const r = await fetch(`${BASE}${path}${qs ? `?${qs}` : ''}`, { headers: { Authorization: `Bearer ${t}`, Accept: 'application/json' } });
    if (r.status === 401 && attempt === 0) {
      session = null;
      continue;
    }
    let j = null;
    try {
      j = await r.json();
    } catch (e) {
      /* no JSON */
    }
    if (!r.ok || !j || j.error) {
      const msg = (j && j.error && (j.error.message || j.error.code)) || `HTTP ${r.status}`;
      throw new IolError(msg, r.status);
    }
    return j.data;
  }
  throw new IolError('No autorizado', 401);
}

const isAuthError = (e) => !!e && /^Login IOL/.test(e.message || '');

module.exports = { iolGet, configured, IolError, isAuthError };
