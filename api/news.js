/**
 * GET /api/news
 * Noticias reales, actualizadas cada 60 s (caché del CDN de Vercel):
 *  - Mercado local (AR): RSS públicos de Ámbito (Finanzas) e Infobae (Economía).
 *  - Wall Street / Global: noticias de mercado de Finnhub (requiere la misma clave gratuita).
 * Solo se muestran titular, fuente, hora, un extracto corto y el link a la nota original.
 */
const FEEDS_AR = [
  { name: 'Ámbito', url: 'https://www.ambito.com/rss/pages/finanzas.xml' },
  { name: 'Infobae', url: 'https://www.infobae.com/arc/outboundfeeds/rss/category/economia/' },
];
const MAX_ITEMS = 40;
const EXCERPT = 220;

// Palabras clave → activos de la app (para los chips tocables).
const KEYWORDS = [
  [/\bgalicia\b|\bggal\b/i, ['BA:GGAL']],
  [/\bypf\b/i, ['BA:YPFD']],
  [/\bpampa\b/i, ['BA:PAMP']],
  [/banco macro|\bbma\b/i, ['BA:BMA']],
  [/\bternium\b|\btxar\b/i, ['BA:TXAR']],
  [/mercado ?libre|\bmeli\b/i, ['US:MELI', 'CEDEAR:MELI']],
  [/\bapple\b|\baapl\b/i, ['US:AAPL', 'CEDEAR:AAPL']],
  [/\bmicrosoft\b|\bmsft\b/i, ['US:MSFT', 'CEDEAR:MSFT']],
  [/\bnvidia\b|\bnvda\b/i, ['US:NVDA', 'CEDEAR:NVDA']],
  [/coca[- ]cola|\bko\b(?=[\s,.)])/i, ['US:KO', 'CEDEAR:KO']],
  [/s&p ?500|\bspy\b|wall street/i, ['US:SPY', 'CEDEAR:SPY']],
  [/\bcedears?\b/i, ['CEDEAR:SPY']],
  [/\bmerval\b|acciones argentinas|panel l[ií]der/i, ['BA:GGAL', 'BA:YPFD']],
];
const tagTickers = (text, extra = []) => {
  const set = new Set(extra);
  for (const [re, ids] of KEYWORDS) if (re.test(text)) ids.forEach((id) => set.add(id));
  return [...set].slice(0, 4);
};

const decode = (s) =>
  String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/\s+/g, ' ')
    .trim();
const cut = (s) => (s.length > EXCERPT ? s.slice(0, EXCERPT).replace(/\s+\S*$/, '') + '…' : s);
const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? m[1] : '';
};
const hash = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36);
};

async function fetchRss(feed) {
  try {
    const r = await fetch(feed.url, { headers: { 'User-Agent': 'FintechLive/1.0 (+https://fintech-live.vercel.app)' } });
    if (!r.ok) return [];
    const xml = await r.text();
    const items = xml.split(/<item[\s>]/i).slice(1, 31);
    return items
      .map((raw) => {
        const headline = decode(tag(raw, 'title'));
        const url = decode(tag(raw, 'link')) || decode(tag(raw, 'guid'));
        const publishedAt = Date.parse(decode(tag(raw, 'pubDate'))) || 0;
        const summary = cut(decode(tag(raw, 'description')));
        if (!headline || !url || !publishedAt) return null;
        return { id: `ar-${hash(url)}`, region: 'AR', headline, url, publishedAt, source: { name: feed.name, url: feed.url }, summary, tickers: tagTickers(`${headline} ${summary}`) };
      })
      .filter(Boolean);
  } catch (e) {
    return [];
  }
}

async function fetchGlobal() {
  const key = (process.env.FINNHUB_KEY || process.env.EXPO_PUBLIC_FINNHUB_KEY || '').trim();
  if (!key) return [];
  try {
    const r = await fetch(`https://finnhub.io/api/v1/news?category=general&token=${encodeURIComponent(key)}`);
    if (!r.ok) return [];
    const list = await r.json();
    return (Array.isArray(list) ? list : [])
      .filter((n) => n && n.headline && n.url && n.datetime)
      .map((n) => {
        const related = String(n.related || '')
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
          .flatMap((s) => [`US:${s}`, `CEDEAR:${s}`]);
        const summary = cut(decode(n.summary));
        return {
          id: `fh-${n.id || hash(n.url)}`,
          region: 'GLOBAL',
          headline: decode(n.headline),
          url: n.url,
          publishedAt: n.datetime * 1000,
          source: { name: n.source || 'Finnhub' },
          summary,
          lang: 'en',
          tickers: tagTickers(`${n.headline} ${summary}`, related),
        };
      });
  } catch (e) {
    return [];
  }
}

module.exports = async (req, res) => {
  const [ar1, ar2, global] = await Promise.all([fetchRss(FEEDS_AR[0]), fetchRss(FEEDS_AR[1]), fetchGlobal()]);
  const byDate = (a, b) => b.publishedAt - a.publishedAt;
  const dedupe = (list) => {
    const seen = new Set();
    return list.filter((n) => (seen.has(n.headline) ? false : (seen.add(n.headline), true)));
  };
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');
  res.status(200).json({
    AR: dedupe([...ar1, ...ar2].sort(byDate)).slice(0, MAX_ITEMS),
    GLOBAL: dedupe(global.sort(byDate)).slice(0, MAX_ITEMS),
    updatedAt: Date.now(),
    globalAvailable: !!(process.env.FINNHUB_KEY || process.env.EXPO_PUBLIC_FINNHUB_KEY),
  });
};
