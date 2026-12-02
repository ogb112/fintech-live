/**
 * POST /api/ask — Stocken, la IA de Fintech Live.
 * Body: { question, assets: [{ ticker, name, type, us? }], history: [{ role: 'user'|'assistant', text }] }
 *
 * Cómo evita inventar:
 *  1. Los DATOS (precio, variación del día/semana/mes) los calcula este código, no la IA.
 *  2. Las NOTICIAS se buscan ahora mismo (Finnhub por empresa + Ámbito/Infobae) y se numeran [1], [2]…
 *  3. La IA solo puede usar eso; cada causa debe citar su noticia.
 *  4. Se verifica la respuesta: citas que no existen se borran y los % que no figuran en los datos
 *     obligan a reescribir; si persiste, se avisa al usuario.
 *  5. Nunca recomienda comprar o vender.
 * IA: Gemini (GEMINI_API_KEY) y, si falla o no hay cupo, Groq (GROQ_API_KEY).
 *
 * GET /api/ask?diag=1        → qué IAs están configuradas (sin mostrar claves).
 * GET /api/ask?diag=1&ping=1 → prueba real de cada IA con una pregunta mínima.
 */
const { iolGet, configured: iolConfigured } = require('./_iol');

const GEMINI_KEY = () => (process.env.GEMINI_API_KEY || '').trim();
const GROQ_KEY = () => (process.env.GROQ_API_KEY || '').trim();
const FINNHUB_KEY = () => (process.env.FINNHUB_KEY || process.env.EXPO_PUBLIC_FINNHUB_KEY || '').trim();

// ───────────────────────── utilidades ─────────────────────────
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
const getJSON = async (url, opts = {}) => {
  const r = await withTimeout(fetch(url, opts), 6000);
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json();
};
const nf = (n, d = 2) => new Intl.NumberFormat('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
const pct = (n) => `${n >= 0 ? '+' : ''}${nf(n)}%`;
const todayAR = () => new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
const dateAR = (ms) => new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
const iolDate = (d) => d.toISOString().slice(0, 19).replace('T', ' ');

// Límite simple por IP (por instancia): evita que alguien agote el cupo gratis.
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 10 * 60_000);
  if (arr.length >= 15) return true;
  arr.push(now);
  hits.set(ip, arr);
  return false;
}

/** Acción argentina → su ADR en Nueva York (para buscar noticias en Finnhub). */
const AR_ADR = { GGAL: 'GGAL', YPFD: 'YPF', PAMP: 'PAM', BMA: 'BMA', BBAR: 'BBAR', SUPV: 'SUPV', CEPU: 'CEPU', EDN: 'EDN', LOMA: 'LOMA', TECO2: 'TEO', TGSU2: 'TGS', CRES: 'CRESY', IRSA: 'IRS', TXAR: null };

// ───────────────────────── datos de mercado ─────────────────────────
async function bars(symbol, markets) {
  if (!iolConfigured()) return null;
  const to = new Date();
  const from = new Date(to.getTime() - 45 * 86_400_000);
  for (const market of markets) {
    try {
      const d = await withTimeout(iolGet(`/broker/market-data/${symbol}/bars`, { market, from: iolDate(from), to: iolDate(to) }), 6000);
      const list = (d.bars || []).map((b) => ({ t: (b.timestamp || 0) * 1000 || Date.parse(b.datetime), c: b.close, h: b.high, l: b.low })).filter((b) => b.t && b.c).sort((a, b) => a.t - b.t);
      if (list.length >= 3) return list;
    } catch (e) {
      /* probar el otro mercado */
    }
  }
  return null;
}

async function iolQuote(symbol, market) {
  if (!iolConfigured()) return null;
  for (const term of market === 'BCBA' ? ['T1', 'T0'] : ['T0', 'T1']) {
    try {
      const q = await withTimeout(iolGet(`/broker/market-data/${symbol}/quote`, { market, term }), 5000);
      const p = q.prices || {};
      const price = p.current || p.close;
      if (price) return { price, changePct: q.change && typeof q.change.percent === 'number' ? q.change.percent : null, at: Date.parse(q.last_updated) || Date.now() };
    } catch (e) {
      /* siguiente plazo */
    }
  }
  return null;
}

async function finnhubQuote(sym) {
  const key = FINNHUB_KEY();
  if (!key || !sym) return null;
  try {
    const q = await getJSON(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(sym)}&token=${key}`);
    return q && q.c ? { price: q.c, changePct: q.dp, at: (q.t || 0) * 1000 || Date.now() } : null;
  } catch (e) {
    return null;
  }
}

async function companyNews(sym) {
  const key = FINNHUB_KEY();
  if (!key || !sym) return [];
  const to = new Date();
  const from = new Date(to.getTime() - 10 * 86_400_000);
  try {
    const list = await getJSON(`https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(sym)}&from=${from.toISOString().slice(0, 10)}&to=${to.toISOString().slice(0, 10)}&token=${key}`);
    const seen = new Set();
    return (Array.isArray(list) ? list : [])
      .filter((n) => n.headline && n.url && !seen.has(n.headline) && seen.add(n.headline))
      .sort((a, b) => b.datetime - a.datetime)
      .slice(0, 8)
      .map((n) => ({ title: n.headline, summary: String(n.summary || '').slice(0, 320), source: n.source || 'Finnhub', url: n.url, at: n.datetime * 1000 }));
  } catch (e) {
    return [];
  }
}

async function localNews(origin) {
  try {
    const j = await getJSON(`${origin}/api/news`);
    const map = (n) => ({ title: n.headline, summary: String(n.summary || '').slice(0, 320), source: (n.source && n.source.name) || 'Noticias', url: n.url, at: n.publishedAt });
    return { ar: (j.AR || []).map(map), global: (j.GLOBAL || []).map(map) };
  } catch (e) {
    return { ar: [], global: [] };
  }
}

const GENERIC = new Set(['grupo', 'financiero', 'banco', 'holdings', 'holding', 'corporation', 'company', 'international', 'energia', 'technologies', 'technology', 'global', 'group', 'american', 'capital', 'trust', 'fund', 'shares', 'class', 'incorporated', 'limited', 'industries', 'sociedad', 'anonima', 'argentina']);
function keywordsFor(a) {
  const words = String(a.name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !GENERIC.has(w) && !/^(inc|corp|ltd|plc|s\.a)$/.test(w));
  return [a.ticker.toLowerCase(), ...words.slice(0, 2)];
}
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function changes(list, live) {
  if (!list || list.length < 2) return {};
  const last = live || list[list.length - 1].c;
  const ref = (n) => list[Math.max(0, list.length - 1 - n)].c;
  // Si el precio en vivo es de hoy y la última barra también, la referencia del "día" es la barra anterior.
  const out = { week: (last / ref(5) - 1) * 100, month: (last / list[0].c - 1) * 100 };
  const hi = Math.max(...list.map((b) => b.h || b.c));
  const lo = Math.min(...list.map((b) => b.l || b.c));
  out.hi = hi;
  out.lo = lo;
  out.fromHi = (last / hi - 1) * 100;
  return out;
}

async function assetContext(a, origin, localPool) {
  const type = a.type;
  const cur = type === 'US_STOCK' ? 'US$' : '$';
  const usSym = type === 'US_STOCK' ? a.ticker : type === 'CEDEAR' ? a.us || a.ticker : AR_ADR[a.ticker] || null;

  const [live, hist, news] = await Promise.all([
    type === 'US_STOCK' ? finnhubQuote(a.ticker).then((q) => q || iolQuote(a.ticker, 'NASDAQ').then((x) => x || iolQuote(a.ticker, 'NYSE'))) : iolQuote(a.ticker, 'BCBA'),
    type === 'US_STOCK' ? bars(a.ticker, ['NASDAQ', 'NYSE']) : bars(a.ticker, ['BCBA']),
    companyNews(usSym),
  ]);
  const underlying = type === 'CEDEAR' && usSym ? await finnhubQuote(usSym) : null;

  const kw = keywordsFor(a);
  const local = localPool.filter((n) => {
    const t = ` ${norm(n.title)} ${norm(n.summary)} `;
    return kw.some((k) => new RegExp(`[^a-z0-9]${k}[^a-z0-9]`).test(t));
  });

  const c = changes(hist, live && live.price);
  const lines = [`${a.ticker} — ${a.name} (${type === 'CEDEAR' ? 'CEDEAR en BYMA, en pesos' : type === 'AR_STOCK' ? 'acción argentina en BYMA, en pesos' : 'acción de EE. UU., en dólares'})`];
  if (live) {
    lines.push(`Precio actual: ${cur} ${nf(live.price)} (dato del ${dateAR(live.at)})`);
    if (typeof live.changePct === 'number') lines.push(`Variación de hoy: ${pct(live.changePct)}`);
  }
  if (c.week != null) lines.push(`Variación últimos 5 días hábiles: ${pct(c.week)}`);
  if (c.month != null) lines.push(`Variación último mes y medio (45 días): ${pct(c.month)}`);
  if (c.hi != null) lines.push(`Máximo de esos 45 días: ${cur} ${nf(c.hi)} · Mínimo: ${cur} ${nf(c.lo)} · Distancia al máximo: ${pct(c.fromHi)}`);
  if (underlying) lines.push(`Acción subyacente ${usSym} en Wall Street: US$ ${nf(underlying.price)} (hoy ${pct(underlying.changePct)})`);
  if (!live && !hist) lines.push('No se pudieron obtener precios de este activo en este momento.');

  return { facts: lines.join('\n'), news: [...news, ...local].sort((x, y) => y.at - x.at).slice(0, 8) };
}

// ───────────────────────── IAs ─────────────────────────
async function callGemini(system, messages) {
  const key = GEMINI_KEY();
  if (!key) throw new Error('sin clave');
  const models = process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-flash-lite-latest'];
  let last;
  for (const model of models) {
    let r;
    try {
      r = await withTimeout(
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] })),
          // En 2.5 se apaga el "razonamiento": acá solo resume datos dados, y así responde en pocos segundos.
          generationConfig: { temperature: 0.15, maxOutputTokens: 2048, ...(/^gemini-2\.5/.test(model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
        }),
      }),
      18000,
    );
    } catch (e) {
      last = new Error(`Gemini ${e.message} (${model})`); // demora o corte de red → siguiente modelo
      continue;
    }
    // 404 = modelo inexistente; 5xx = saturado → se prueba el siguiente modelo. 429 = sin cupo.
    if (r.status === 404 || r.status >= 500) {
      last = new Error(`Gemini ${r.status} (${model})`);
      continue;
    }
    if (!r.ok) throw new Error(`Gemini ${r.status}`);
    const j = await r.json();
    const text = ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map((p) => p.text || '').join('').trim();
    if (!text) throw new Error('Gemini sin texto');
    return { text, provider: 'Gemini', model };
  }
  throw last || new Error('Gemini sin modelos');
}

async function callGroq(system, messages) {
  const key = GROQ_KEY();
  if (!key) throw new Error('sin clave');
  const models = process.env.GROQ_MODEL ? [process.env.GROQ_MODEL] : ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b', 'llama-3.1-8b-instant'];
  let last;
  for (const model of models) {
    const r = await withTimeout(
      fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, temperature: 0.15, max_tokens: 900, messages: [{ role: 'system', content: system }, ...messages.map((m) => ({ role: m.role, content: m.text }))] }),
      }),
      25000,
    );
    if (r.status === 404 || r.status === 400 || r.status >= 500) {
      last = new Error(`Groq ${r.status} (${model})`);
      continue;
    }
    if (!r.ok) throw new Error(`Groq ${r.status}`);
    const j = await r.json();
    const text = String((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    if (!text) throw new Error('Groq sin texto');
    return { text, provider: 'Groq', model };
  }
  throw last || new Error('Groq sin modelos');
}

async function llm(system, messages) {
  const errors = [];
  for (const fn of [callGemini, callGroq]) {
    try {
      return await fn(system, messages);
    } catch (e) {
      errors.push(e.message);
    }
  }
  const err = new Error(errors.join(' · '));
  err.all = errors;
  throw err;
}

// ───────────────────────── verificación ─────────────────────────
const numsIn = (s) => (String(s).match(/-?\d+(?:[.,]\d+)*(?:[.,]\d+)?\s?%/g) || []).map((x) => Math.abs(parseFloat(x.replace('%', '').trim().replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'))));
const allNums = (s) => (String(s).match(/\d+(?:[.,]\d+)*/g) || []).map((x) => parseFloat(x.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')));

function verify(answer, allowedText, nSources) {
  // 0. "[2, 3]" → "[2][3]" (cada cita se puede tocar)
  answer = answer.replace(/\[(\d+(?:\s*[,y]\s*\d+)+)\]/g, (m, g) => g.split(/\s*[,y]\s*/).map((n) => `[${n}]`).join(''));
  // 1. citas a fuentes que no existen → se borran
  let text = answer.replace(/\[(\d+)\]/g, (m, n) => (Number(n) >= 1 && Number(n) <= nSources ? m : ''));
  // 2. porcentajes que no aparecen en los datos ni en las noticias
  const allowed = allNums(allowedText);
  const bad = numsIn(text).filter((v) => !allowed.some((a) => Math.abs(a - v) < 0.06));
  // 3. recomendaciones de compra/venta
  const advice = /\b(te (recomiendo|aconsejo|sugiero)|deber[ií]as|conviene|es (un )?buen momento para)\s+(comprar|vender|mantener|entrar|salir)/i.test(text);
  return { text: text.replace(/[ \t]+\n/g, '\n').trim(), bad: [...new Set(bad)], advice };
}

const SYSTEM = (today) => `Sos Stocken, el asistente de mercados de la app Fintech Live. Hoy es ${today}.
Respondés en español rioplatense, claro, directo y breve, para personas que no son expertas.

REGLAS (obligatorias):
1. Usá SOLO la información de DATOS y NOTICIAS del mensaje. No uses lo que sepas de memoria sobre hechos, precios o noticias: puede estar desactualizado.
2. Cifras: copiá los números exactamente como aparecen en DATOS o NOTICIAS. No calcules ni redondees cifras nuevas.
3. Cada vez que expliques una causa, citá la noticia con su número entre corchetes, por ejemplo [2]. No cites números que no existen.
4. Si ninguna noticia explica el movimiento, decilo así: "No encontré una noticia que explique este movimiento." y describí solo lo que muestran los números. No inventes causas. Si algo es una posibilidad y no un hecho, aclaralo ("podría estar relacionado con…").
5. Nunca recomiendes comprar, vender ni mantener, ni des precios objetivo. Si te lo piden, explicá en una frase que no das recomendaciones y ofrecé los datos.
6. Si la pregunta no es sobre mercados, acciones, CEDEARs, dólar o economía, respondé en una frase que solo podés ayudar con eso.
7. Formato: una primera frase que responda directamente; después hasta 4 viñetas que empiecen con "- "; máximo 150 palabras. Sin títulos ni negritas.`;

// ───────────────────────── handler ─────────────────────────
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const out = { gemini: !!GEMINI_KEY(), groq: !!GROQ_KEY(), finnhub: !!FINNHUB_KEY(), iol: iolConfigured() };
    if (req.query && req.query.ping) {
      out.ping = {};
      for (const [name, fn] of [['gemini', callGemini], ['groq', callGroq]]) {
        try {
          const r = await fn('Respondé solo con la palabra OK.', [{ role: 'user', text: 'ping' }]);
          out.ping[name] = { ok: true, model: r.model };
        } catch (e) {
          out.ping[name] = { ok: false, error: e.message };
        }
      }
    }
    res.status(200).json(out);
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false });
    return;
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const question = String(body.question || '').trim().slice(0, 500);
  if (!question) {
    res.status(400).json({ ok: false, error: 'Pregunta vacía' });
    return;
  }
  if (!GEMINI_KEY() && !GROQ_KEY()) {
    res.status(200).json({ ok: false, reason: 'not_configured', error: 'Stocken todavía no está activado (falta la clave de la IA).' });
    return;
  }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'anon';
  if (rateLimited(ip)) {
    res.status(200).json({ ok: false, reason: 'rate_limited', error: 'Hiciste muchas preguntas seguidas. Esperá unos minutos y probá de nuevo.' });
    return;
  }

  const assets = (Array.isArray(body.assets) ? body.assets : []).filter((a) => a && /^[A-Z0-9.]{1,12}$/.test(String(a.ticker || ''))).slice(0, 2);
  const history = (Array.isArray(body.history) ? body.history : []).filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.text).slice(-4).map((m) => ({ role: m.role, text: String(m.text).slice(0, 1200) }));
  const origin = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;

  // Datos y noticias en paralelo
  const pool = await localNews(origin);
  let blocks = [];
  let sources = [];
  if (assets.length) {
    const ctx = await Promise.all(assets.map((a) => assetContext(a, origin, [...pool.ar, ...pool.global])));
    for (const c of ctx) {
      blocks.push(c.facts);
      for (const n of c.news) if (!sources.some((s) => s.url === n.url)) sources.push(n);
    }
  } else {
    // Pregunta general (Merval, dólar, Wall Street…): últimos titulares del mercado
    blocks.push('La pregunta no menciona una acción puntual. Usá los titulares del mercado de NOTICIAS.');
    sources = [...pool.ar.slice(0, 6), ...pool.global.slice(0, 4)];
  }
  sources = sources.slice(0, 10).map((s, i) => ({ ...s, n: i + 1 }));

  const newsText = sources.length ? sources.map((s) => `[${s.n}] ${s.title} — ${s.source}, ${dateAR(s.at)}${s.summary ? `\n    ${s.summary}` : ''}`).join('\n') : '(No se encontraron noticias recientes sobre esto.)';
  const prompt = `PREGUNTA: ${question}\n\nDATOS (calculados por la app, confiables):\n${blocks.join('\n\n')}\n\nNOTICIAS (de los últimos días):\n${newsText}`;
  const allowedText = `${blocks.join('\n')}\n${newsText}`;

  try {
    let r = await llm(SYSTEM(todayAR()), [...history, { role: 'user', text: prompt }]);
    let v = verify(r.text, allowedText, sources.length);
    // Si usó cifras que no están en los datos o recomendó algo, se le pide una corrección (una vez).
    if (v.bad.length || v.advice) {
      const fix = `${v.bad.length ? `Estas cifras no figuran en DATOS ni en NOTICIAS: ${v.bad.map((x) => `${nf(x)}%`).join(', ')}. ` : ''}${v.advice ? 'No des recomendaciones de compra o venta. ' : ''}Reescribí la respuesta cumpliendo todas las reglas y usando solo cifras provistas.`;
      try {
        const r2 = await llm(SYSTEM(todayAR()), [...history, { role: 'user', text: prompt }, { role: 'assistant', text: r.text }, { role: 'user', text: fix }]);
        const v2 = verify(r2.text, allowedText, sources.length);
        if (v2.bad.length <= v.bad.length && !v2.advice) {
          r = r2;
          v = v2;
        }
      } catch (e) {
        /* nos quedamos con la primera */
      }
    }
    let answer = v.text;
    if (v.advice) answer += '\n\nStocken no da recomendaciones de compra o venta.';
    const verified = !v.bad.length && !v.advice;
    res.status(200).json({
      ok: true,
      answer,
      verified,
      warning: verified ? null : 'Algunas cifras no se pudieron verificar contra los datos: revisá las fuentes.',
      sources: sources.map(({ n, title, source, url, at }) => ({ n, title, source, url, at })),
      assets: assets.map((a) => a.ticker),
      provider: r.provider,
    });
  } catch (e) {
    const quota = (e.all || []).some((m) => /429/.test(m));
    res.status(200).json({ ok: false, reason: quota ? 'quota' : 'ai_error', error: quota ? 'Stocken alcanzó el límite gratis de preguntas por ahora. Probá en unos minutos.' : 'Stocken no pudo responder ahora. Probá de nuevo en un rato.', detail: e.message });
  }
};
