const DEFAULT_API_BASE = 'https://market-oracle-api.pawankalhansh.workers.dev';
const API_BASE = (window.MARKET_ORACLE_API_BASE || localStorage.getItem('mo-api-base') || DEFAULT_API_BASE).replace(/\/$/, '');
const LEGACY_PROXY = 'https://market-proxy.pawankalhansh.workers.dev';

async function apiJSON(path, options = {}) {
  if (!API_BASE) throw new Error('Backend API URL is not configured.');
  const response = await fetch(`${API_BASE}${path}`, {
    cache: 'no-store',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Backend error: ${response.status}`);
  return data;
}

// ═══════════════════════════════════════════
// THEME SWITCHER
// ═══════════════════════════════════════════
const THEMES = [
  { key: 'dark', label: 'Midnight' },
  { key: 'light', label: 'Pro Light' },
  { key: 'aurora', label: 'Aurora' }
];

function getThemeByKey(key) {
  if (key === 'matrix') return THEMES.find(t => t.key === 'aurora');
  return THEMES.find(t => t.key === key) || THEMES[0];
}

function paintTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme.key);
  localStorage.setItem('mo-theme', theme.key);
  const btn = document.getElementById('theme-btn');
  if (btn) btn.textContent = `Theme: ${theme.label}`;
}

function toggleTheme() {
  const current = getThemeByKey(document.documentElement.getAttribute('data-theme') || 'dark');
  const idx = THEMES.findIndex(t => t.key === current.key);
  const next = THEMES[(idx + 1) % THEMES.length];
  paintTheme(next);
}
(function () {
  const saved = getThemeByKey(localStorage.getItem('mo-theme') || 'dark');
  document.documentElement.setAttribute('data-theme', saved.key);
  document.addEventListener('DOMContentLoaded', () => paintTheme(saved));
})();

// ═══════════════════════════════════════════
// CLOCK
// ═══════════════════════════════════════════
function updateClock() {
  const now = new Date();
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const h = String(ist.getHours()).padStart(2, '0');
  const m = String(ist.getMinutes()).padStart(2, '0');
  const s = String(ist.getSeconds()).padStart(2, '0');
  const clock = document.getElementById('clock');
  if (clock) clock.textContent = `${h}:${m}:${s} IST`;
}
setInterval(updateClock, 1000);
updateClock();

// ═══════════════════════════════════════════
// TICKER DATA
// ═══════════════════════════════════════════
let tickerData = [
  { name: 'SENSEX', val: 'Loading...', chg: '--', up: true },
  { name: 'NIFTY 50', val: 'Loading...', chg: '--', up: true },
  { name: 'DOW JONES', val: 'Loading...', chg: '--', up: true },
  { name: 'S&P 500', val: 'Loading...', chg: '--', up: true },
  { name: 'NASDAQ', val: 'Loading...', chg: '--', up: true },
  { name: 'NIKKEI 225', val: 'Loading...', chg: '--', up: false },
  { name: 'HANG SENG', val: 'Loading...', chg: '--', up: true },
  { name: 'CRUDE OIL', val: 'Loading...', chg: '--', up: false },
  { name: 'GOLD', val: 'Loading...', chg: '--', up: true },
  { name: 'USD/INR', val: 'Loading...', chg: '--', up: true },
];

function buildTicker() {
  const items = [...tickerData, ...tickerData];
  const html = items.map(d =>
    `<span class="ticker-item">
  <span class="name">${d.name}</span>
  <span>${d.val}</span>
  <span class="${d.up ? 'up' : 'dn'}">${d.up ? '▲' : '▼'} ${d.chg}</span>
</span>`
  ).join('');
  document.getElementById('ticker').innerHTML = html;
}
buildTicker();

// ═══════════════════════════════════════════
// TAB SWITCHER & GAUGES
// ═══════════════════════════════════════════
function switchTab(tab, el) {
  document.querySelectorAll('.ai-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  document.getElementById('tab-' + tab).classList.add('active');
}

function setGauge(score) {
  const angle = (score / 100) * 180 - 90;
  const rad = (angle * Math.PI) / 180;
  const cx = 90, cy = 90, len = 62;
  const x2 = cx + Math.sin(rad) * -len;
  const y2 = cy - Math.cos(rad) * len;
  document.getElementById('needle').setAttribute('x2', x2.toFixed(1));
  document.getElementById('needle').setAttribute('y2', y2.toFixed(1));

  let label, color;
  let explain;
  if (score >= 70) { label = 'BULLISH'; color = 'var(--green)'; explain = 'Trend, today\'s move and global markets mostly point up.'; }
  else if (score >= 55) { label = 'MILD BULL'; color = 'var(--green)'; explain = 'More signals point up than down, but not strongly.'; }
  else if (score >= 45) { label = 'NEUTRAL'; color = 'var(--text-dim)'; explain = 'Signals are mixed; no clear direction.'; }
  else if (score >= 30) { label = 'MILD BEAR'; color = 'var(--red)'; explain = 'More signals point down than up, but not strongly.'; }
  else { label = 'BEARISH'; color = 'var(--red)'; explain = 'Trend, today\'s move and global markets mostly point down.'; }
  const ex = document.getElementById('sent-explain');
  if (ex) ex.textContent = explain;

  document.getElementById('sent-label').textContent = label;
  document.getElementById('sent-label').style.color = color;
  document.getElementById('sent-score').textContent = `Score: ${score}/100`;

  const tag = document.getElementById('sent-tag');
  tag.textContent = score >= 55 ? 'BULLISH' : score >= 45 ? 'NEUTRAL' : 'BEARISH';
  tag.className = 'tag ' + (score >= 55 ? 'bull' : score >= 45 ? '' : 'bear');
}

// ═══════════════════════════════════════════
// PARSE SPARK ITEM HELPER
// ═══════════════════════════════════════════
const optNum = v => v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v);

function parseSparkItem(item) {
  if (!item) return null;
  const sym = item.symbol;
  const meta = item?.response?.[0]?.meta || item?.meta || item;
  if (!meta || meta.regularMarketPrice == null) return null;

  const price = Number(meta.regularMarketPrice);
  const pct = (meta.regularMarketChangePercent != null)
    ? Number(meta.regularMarketChangePercent)
    : ((meta.fulldayChangePercent != null) ? Number(meta.fulldayChangePercent) : null);
  const pts = (meta.regularMarketChange != null)
    ? Number(meta.regularMarketChange)
    : ((meta.fulldayChange != null) ? Number(meta.fulldayChange) : (pct != null ? price * (pct / (100 + pct)) : 0));
  const prev = price - pts;
  const finalPct = pct != null ? pct : (prev > 0 ? (pts / prev) * 100 : 0);

  return {
    sym,
    price,
    pts,
    pct: finalPct,
    prev,
    time: meta.regularMarketTime,
    source: item.source || 'Yahoo',
    high: optNum(meta.regularMarketDayHigh), low: optNum(meta.regularMarketDayLow),
    yearHigh: optNum(meta.fiftyTwoWeekHigh), yearLow: optNum(meta.fiftyTwoWeekLow),
    adv: optNum(meta.advances), dec: optNum(meta.declines), unch: optNum(meta.unchanged)
  };
}

// ═══════════════════════════════════════════
// QUOTE FRESHNESS — Yahoo sometimes serves delayed or stuck values for Indian indices
// (e.g. INDIA VIX not updating for a day). Flag them instead of showing them as live.
// ═══════════════════════════════════════════
const INDIAN_SYMBOLS = new Set(['^NSEI', '^BSESN', '^NSEBANK', 'NIFTY_FIN_SERVICE.NS', '^CNXIT', '^CNXAUTO', '^NSEMDCP50', '^CNXPHARMA', '^INDIAVIX']);
const isIndianSym = s => INDIAN_SYMBOLS.has(s) || String(s).startsWith('NSE:');
const DELAY_LIMIT_MIN = 20;
const istDay = t => new Date(t * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

// Yahoo's servers sometimes disagree after the close: the same symbol + timestamp comes back with two prices
// (seen on ^BSESN: official close 84,478.13 vs BSE's VWAP 84,199.85). Count each value per timestamp across
// refreshes and use the one seen most often, instead of flipping between them.
const quoteVotes = new Map(); // `${sym}|${time}` → { counts: Map(price → { count, quote }), shown: price }
function settleConflictingQuote(q) {
  if (q.source === 'NSE' || !q.time) return q;
  const key = `${q.sym}|${q.time}`;
  if (!quoteVotes.has(key)) quoteVotes.set(key, { counts: new Map(), shown: q.price });
  const v = quoteVotes.get(key);
  const entry = v.counts.get(q.price) || { count: 0, quote: q };
  entry.count++;
  entry.quote = q;
  v.counts.set(q.price, entry);
  if (v.counts.size === 1) return q;
  // Switch only when another value is seen strictly more often than the one on screen (no flip-flopping on ties)
  const shownCount = v.counts.get(v.shown)?.count || 0;
  const best = [...v.counts.entries()].sort((a, b) => b[1].count - a[1].count)[0];
  if (best[1].count > shownCount) v.shown = best[0];
  return { ...v.counts.get(v.shown).quote, conflicting: true };
}

function parseAllQuotes(items) {
  const list = (items || []).map(parseSparkItem).filter(Boolean).map(settleConflictingQuote);
  const now = Date.now() / 1000;
  const today = istDay(now);
  const nifty = list.find(q => q.sym === '^NSEI');
  // Did the Indian market actually trade today? (Nifty printed today and moved)
  const tradedToday = !!(nifty && nifty.time && istDay(nifty.time) === today && Math.abs(nifty.pct) > 1e-9);
  const open = ForecastEngine.isNseOpen();
  list.forEach(q => {
    q.ageMin = q.time ? Math.round((now - q.time) / 60) : null;
    q.asOf = q.time ? new Date(q.time * 1000).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }) : null;
    if (!isIndianSym(q.sym)) return;
    q.delayed = open && q.ageMin !== null && q.ageMin > DELAY_LIMIT_MIN;
    q.stale = q.sym !== '^NSEI' && tradedToday &&
      ((q.time && istDay(q.time) !== today) || Math.abs(q.pct) < 1e-9);
  });
  return list;
}

function withSensexConflict(q) {
  if (!q || q.sym !== '^BSESN' || q.source === 'Google' || !sensexCandleToday || ForecastEngine.isNseOpen()) return q;
  return Math.abs(q.price - sensexCandleToday) / sensexCandleToday > 0.0005 ? { ...q, conflict: { candle: sensexCandleToday } } : q;
}

function freshnessNote(q) {
  if (!q) return '';
  if (q.stale) return `<span style="color:var(--amber);font-size:12px" title="Yahoo has not updated this index today — value may be the previous close">⚠ STALE</span>`;
  if (q.delayed) return `<span style="color:var(--amber);font-size:12px" title="Last update ${q.ageMin} min ago">⏱ DELAYED ${q.ageMin}m</span>`;
  if (q.conflict) {
    const alt = Number(q.conflict.candle).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `<span style="color:var(--amber);font-size:12px" title="After the close Yahoo's live quote and its daily candle disagree. One of them is BSE's VWAP, not the official close. Check bseindia.com for the official value.">⚠ UNVERIFIED · other feed: ${alt}</span>`;
  }
  if (!q.asOf) return '';
  const caveat = q.sym === '^BSESN' && q.source !== 'Google' ? ' title="Yahoo feed — after market close it can show BSE VWAP instead of the official closing value"' : '';
  return `<span style="color:var(--text-muted);font-size:12px"${caveat}>${q.source || 'Yahoo'} · ${q.asOf}${caveat ? ' ⓘ' : ''}</span>`;
}

let lastKnownSensexPrice = null;
const latestQuotes = {};
let lastForecastData = null; // last full analysis, shared with the chat as context // sym → parsed quote (latest seen), for the snapshot and the indices table
let sensexCandleToday = null; // today's ^BSESN daily close from history, to flag a disagreeing live quote
let lastKnownNiftyPrice = null;
let autoRefreshTimer = null;
let isLiveUpdating = false;

// ═══════════════════════════════════════════
// GLOBAL MARKETS LIST
// ═══════════════════════════════════════════
const globalsList = [
  { name: 'DOW JONES', sym: '^DJI', prefix: '', country: 'USA' },
  { name: 'S&P 500', sym: '^GSPC', prefix: '', country: 'USA' },
  { name: 'NASDAQ', sym: '^IXIC', prefix: '', country: 'USA' },
  { name: 'NIKKEI 225', sym: '^N225', prefix: '¥', country: 'JAPAN' },
  { name: 'HANG SENG', sym: '^HSI', prefix: 'HK$', country: 'HONG KONG' },
  { name: 'CRUDE OIL', sym: 'CL=F', prefix: '$', country: 'GLOBAL' },
  { name: 'GOLD', sym: 'GC=F', prefix: '$', country: 'GLOBAL' },
  { name: 'USD/INR', sym: 'INR=X', prefix: '₹', country: 'INDIA' },
  { name: 'NIFTY BANK', sym: '^NSEBANK', prefix: '', country: 'SECTOR', group: 'sector' },
  // Yahoo's ^CNXFIN is "NIFTY FINSRV25 50" (a different index, ~6% off); this is Nifty Financial Services
  { name: 'NIFTY FIN SRV', sym: 'NIFTY_FIN_SERVICE.NS', prefix: '', country: 'SECTOR', group: 'sector' },
  { name: 'NIFTY IT', sym: '^CNXIT', prefix: '', country: 'SECTOR', group: 'sector' },
  { name: 'NIFTY AUTO', sym: '^CNXAUTO', prefix: '', country: 'SECTOR', group: 'sector' },
  { name: 'NIFTY MIDCAP 50', sym: '^NSEMDCP50', prefix: '', country: 'SECTOR', group: 'broad' },
  { name: 'NIFTY PHARMA', sym: '^CNXPHARMA', prefix: '', country: 'SECTOR', group: 'sector' },
  { name: 'INDIA VIX', sym: '^INDIAVIX', prefix: '', country: 'SECTOR', group: 'broad' },
  // From NSE's feed only (see nse-indices.js)
  { name: 'NIFTY 500', sym: 'NSE:N500', prefix: '', country: 'SECTOR', group: 'broad' },
  { name: 'NIFTY NEXT 50', sym: 'NSE:NEXT50', prefix: '', country: 'SECTOR', group: 'broad' },
  { name: 'NIFTY MIDCAP 100', sym: 'NSE:MIDCAP100', prefix: '', country: 'SECTOR', group: 'broad' },
  { name: 'NIFTY SMALLCAP 100', sym: 'NSE:SMLCAP100', prefix: '', country: 'SECTOR', group: 'broad' },
  { name: 'NIFTY PSU BANK', sym: 'NSE:PSUBANK', prefix: '', country: 'SECTOR', group: 'sector' },
  { name: 'NIFTY PVT BANK', sym: 'NSE:PVTBANK', prefix: '', country: 'SECTOR', group: 'sector' },
  { name: 'NIFTY FMCG', sym: 'NSE:FMCG', prefix: '', country: 'SECTOR', group: 'sector' },
  { name: 'NIFTY METAL', sym: 'NSE:METAL', prefix: '', country: 'SECTOR', group: 'sector' },
  { name: 'NIFTY ENERGY', sym: 'NSE:ENERGY', prefix: '', country: 'SECTOR', group: 'theme' },
  { name: 'NIFTY OIL & GAS', sym: 'NSE:OILGAS', prefix: '', country: 'SECTOR', group: 'sector' },
  { name: 'NIFTY REALTY', sym: 'NSE:REALTY', prefix: '', country: 'SECTOR', group: 'sector' },
  { name: 'NIFTY MEDIA', sym: 'NSE:MEDIA', prefix: '', country: 'SECTOR', group: 'sector' },
  { name: 'NIFTY HEALTHCARE', sym: 'NSE:HEALTHCARE', prefix: '', country: 'SECTOR', group: 'sector' },
  { name: 'NIFTY CONSR DURABLES', sym: 'NSE:CONSRDURBL', prefix: '', country: 'SECTOR', group: 'sector' },
  { name: 'NIFTY INDIA DEFENCE', sym: 'NSE:DEFENCE', prefix: '', country: 'SECTOR', group: 'theme' }
];

// ═══════════════════════════════════════════
// SINGLE FAST FETCH VIA PERSONAL PROXY (Spark API)
// ═══════════════════════════════════════════
async function fetchSparkViaProxies(symbols) {
  const timestamp = Date.now();
  const yahooUrl = `https://query1.finance.yahoo.com/v7/finance/spark?symbols=${symbols.join(',')}&range=1d&interval=1m&_nocache=${timestamp}`;
  for (const proxy of [`${LEGACY_PROXY}/?url=${encodeURIComponent(yahooUrl)}&_t=${timestamp}`, `https://api.allorigins.win/raw?url=${encodeURIComponent(yahooUrl)}&_t=${timestamp}`]) {
    try {
      const res = await fetch(proxy, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data && data.spark && data.spark.result) return data.spark.result;
      }
    } catch (e) {
      console.warn('Proxy failed:', proxy);
    }
  }
  return null;
}

async function fetchYahooQuotes() {
  const symbols = ['^NSEI', '^BSESN', '^DJI', '^GSPC', '^IXIC', '^N225', '^HSI', 'CL=F', 'GC=F', 'INR=X', '^NSEBANK', 'NIFTY_FIN_SERVICE.NS', '^CNXIT', '^CNXAUTO', '^NSEMDCP50', '^CNXPHARMA', '^INDIAVIX'];

  if (API_BASE) {
    try {
      const data = await apiJSON(`/api/quotes?symbols=${encodeURIComponent(symbols.join(','))}&_t=${Date.now()}`);
      if (data.result && data.result.length) {
        // An older Worker may drop some symbols (e.g. ones containing "_"); fetch those through the proxy
        const got = new Set(data.result.map(r => r.symbol));
        const missing = symbols.filter(sym => !got.has(sym));
        if (missing.length) {
          const extra = await fetchSparkViaProxies(missing);
          if (extra) return data.result.concat(extra);
        }
        return data.result;
      }
    } catch (e) {
      console.warn('Backend quote API failed, trying fallback proxy:', e.message);
    }
  }
  return fetchSparkViaProxies(symbols);
}

// Official NSE values: Worker first, then NSE's feed through the proxy (same converter, nse-indices.js)
async function fetchNseIndices() {
  try {
    const d = await apiJSON('/api/india');
    if (Array.isArray(d.result) && d.result.length) return d.result;
  } catch (e) {
    console.warn('NSE via Worker unavailable, trying proxy:', e.message);
  }
  try {
    const nse = await import(new URL('nse-indices.js', document.baseURI).href);
    const [res, gs] = await Promise.all([
      fetch(`${LEGACY_PROXY}/?url=${encodeURIComponent(nse.NSE_ALL_INDICES)}`, { cache: 'no-store' }).catch(() => null),
      fetch(`${LEGACY_PROXY}/?url=${encodeURIComponent(nse.GOOGLE_SENSEX_URL)}`, { cache: 'no-store' })
        .then(r => r.ok ? r.text() : '').then(nse.googleSensexToSpark).catch(() => null)
    ]);
    const out = res && res.ok ? nse.nseToSpark(await res.json()) : [];
    if (gs) out.push(gs);
    if (out.length) return out;
  } catch (e) {
    console.warn('NSE feed unavailable, using Yahoo only:', e.message);
  }
  return [];
}

// Yahoo for everything, then overlay official values: NSE indices from NSE, Sensex from Google Finance.
async function fetchAllMarketData() {
  const [yahoo, nse] = await Promise.all([
    fetchYahooQuotes(),
    fetchNseIndices()
  ]);
  if (!yahoo && !nse.length) return null;
  const merged = new Map((yahoo || []).map(item => [item.symbol, item]));
  nse.forEach(item => merged.set(item.symbol, item));
  return [...merged.values()];
}

// ═══════════════════════════════════════════
// DATA: DAILY HISTORY + REAL NEWS
// ═══════════════════════════════════════════
const HISTORY_SYMBOLS = ['^NSEI', '^BSESN', 'GC=F', 'CL=F', 'INR=X'];
const HISTORY_CACHE_MS = 30 * 60 * 1000;

async function fetchYahooViaProxies(yahooUrl) {
  const t = Date.now();
  for (const proxy of [`${LEGACY_PROXY}/?url=${encodeURIComponent(yahooUrl)}&_t=${t}`, `https://api.allorigins.win/raw?url=${encodeURIComponent(yahooUrl)}`]) {
    try {
      const res = await fetch(proxy, { cache: 'no-store' });
      if (res.ok) return await res.json();
    } catch { /* try next proxy */ }
  }
  return null;
}

function candlesFromChart(json) {
  const result = json?.chart?.result?.[0];
  const q = result?.indicators?.quote?.[0];
  if (!result || !q) return [];
  const out = [];
  (result.timestamp || []).forEach((t, i) => {
    if ([q.open[i], q.high[i], q.low[i], q.close[i]].some(v => v == null)) return;
    out.push({ t, o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i] });
  });
  return out;
}

async function fetchHistory(symbols) {
  const cached = JSON.parse(localStorage.getItem('mo-history') || 'null');
  if (cached && Date.now() - cached.at < HISTORY_CACHE_MS && symbols.every(s => cached.data[s]?.length)) return cached.data;

  const data = {};
  try {
    const res = await apiJSON(`/api/history?symbols=${encodeURIComponent(symbols.join(','))}&range=6mo`);
    (res.result || []).forEach(r => { if (r.candles?.length) data[r.symbol] = r.candles; });
  } catch (e) {
    console.warn('History API failed, trying proxies:', e.message);
  }
  await Promise.all(symbols.filter(s => !data[s]).map(async s => {
    const json = await fetchYahooViaProxies(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=6mo&interval=1d`);
    const candles = candlesFromChart(json);
    if (candles.length) data[s] = candles;
  }));

  if (Object.keys(data).length) {
    localStorage.setItem('mo-history', JSON.stringify({ at: Date.now(), data }));
    return data;
  }
  return cached ? cached.data : {};
}

async function fetchNews() {
  try {
    const res = await apiJSON('/api/news');
    if (Array.isArray(res.news) && res.news.length) return res.news;
  } catch (e) {
    console.warn('News API failed, trying proxies:', e.message);
  }
  try {
    const nf = await import(new URL('news-feeds.js', document.baseURI).href);
    const lists = await Promise.all(nf.NEWS_FEEDS.map(f =>
      fetch(`${LEGACY_PROXY}/?url=${encodeURIComponent(f.url)}`).then(r => r.ok ? r.text() : '').then(x => nf.parseRss(x, f.name)).catch(() => [])));
    const rss = nf.mergeNews(lists);
    if (rss.length) return rss;
  } catch (e) {
    console.warn('RSS news unavailable, using Yahoo:', e.message);
  }
  const json = await fetchYahooViaProxies('https://query2.finance.yahoo.com/v1/finance/search?q=nifty&quotesCount=0&newsCount=12');
  return (json?.news || [])
    .filter(n => n.title && /^https:\/\//.test(n.link || ''))
    .map(n => ({ title: n.title, publisher: n.publisher || '', link: n.link, time: n.providerPublishTime || null }));
}

// ═══════════════════════════════════════════
// FORECAST (rule-based, see js/forecast-engine.js)
// ═══════════════════════════════════════════
const fmtINR = (n, d = 2) => n == null || isNaN(n) ? '--' : Number(n).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPct = n => n == null || isNaN(n) ? '--' : `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;

async function getForecastData(useLive) {
  document.getElementById('think-status').textContent = 'Fetching live quotes, daily history and news...';
  const [liveArr, history, news] = await Promise.all([
    useLive ? fetchAllMarketData() : Promise.resolve(null),
    fetchHistory(HISTORY_SYMBOLS),
    fetchNews().catch(() => [])
  ]);

  const live = {};
  parseAllQuotes(liveArr).forEach(p => { live[p.sym] = p; });

  // Sensex after the close: Yahoo sometimes serves BSE's VWAP instead of the official close, on every server.
  // There is no permitted official BSE feed, so compare the live quote with today's daily candle and, if they
  // disagree, show both values with a warning instead of silently picking one.
  const sx = live['^BSESN'];
  const sxCandles = history['^BSESN'] || [];
  const sxLast = sxCandles[sxCandles.length - 1];
  const istDayOf = d => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  sensexCandleToday = sxLast && istDayOf(new Date(sxLast.t * 1000)) === istDayOf(new Date()) ? sxLast.c : null;
  if (sx) live['^BSESN'] = withSensexConflict(sx);

  const analyzeSym = sym => {
    const a = ForecastEngine.analyze(history[sym], live[sym] ? { price: live[sym].price, pct: live[sym].pct } : {},
      { trustLiveClose: sym !== '^BSESN' || live[sym]?.source === 'Google' });
    if (!a) return null;
    a.pts = live[sym] ? live[sym].pts : null;
    a.isLiveQuote = !!live[sym];
    a.quote = live[sym] || null;
    return a;
  };

  const nifty = analyzeSym('^NSEI');
  const sensex = analyzeSym('^BSESN');
  if (!nifty || !sensex) {
    throw new Error('Market data is unavailable right now (live quotes and daily history could not be loaded).');
  }

  const global_markets = globalsList.filter(g => live[g.sym]).map(g => {
    const p = live[g.sym];
    return {
      name: g.name, country: g.country, sym: g.sym,
      val: g.prefix + (p.price > 1000 ? fmtINR(p.price) : p.price.toFixed(2)),
      change: p.pct, changePts: p.pts,
      stale: !!p.stale, delayed: !!p.delayed, ageMin: p.ageMin, asOf: p.asOf, source: p.source, group: g.group,
      impact: p.stale ? 'STALE' : p.pct >= 0.2 ? 'BULLISH' : p.pct <= -0.2 ? 'BEARISH' : 'NEUTRAL'
    };
  });

  const extra = (sym, name) => {
    const a = analyzeSym(sym);
    const g = globalsList.find(x => x.sym === sym);
    if (!a) return null;
    return { ...a, name, prefix: g ? g.prefix : '' };
  };

  // Sentiment: trend signals on Nifty + today's move + major global indices. No news component
  // (headlines are shown, but not scored).
  Object.assign(latestQuotes, live);
  // No live quotes (offline / all feeds down): reuse the last saved ones instead of showing nothing,
  // and do not overwrite the saved copy with an empty set
  let quotesToSave = live;
  let quotesFromCache = false;
  if (!Object.keys(live).length) {
    const prev = JSON.parse(localStorage.getItem('mo-last-forecast') || 'null');
    if (prev && prev.quotes && Object.keys(prev.quotes).length) {
      Object.assign(latestQuotes, prev.quotes);
      quotesToSave = prev.quotes;
      quotesFromCache = true;
    }
  }

  const majors = global_markets.filter(g => ['^DJI', '^GSPC', '^IXIC', '^N225', '^HSI'].includes(g.sym));
  const avgGlobal = majors.length ? majors.reduce((s, g) => s + g.change, 0) / majors.length : 0;
  const trendImpact = Math.max(-25, Math.min(25, nifty.net * 5));
  const dayImpact = Math.max(-15, Math.min(15, nifty.dayPct * 10));
  const globalImpact = Math.max(-10, Math.min(10, avgGlobal * 8));
  const sentimentScore = Math.round(Math.min(100, Math.max(0, 50 + trendImpact + dayImpact + globalImpact)));
  const sgn = n => (n >= 0 ? '+' : '') + n.toFixed(0);
  const reasonHtml = `<div class="mf-row"><span>Nifty trend (${nifty.bull}▲ / ${nifty.bear}▼)</span><b>${sgn(trendImpact)}</b></div>
    <div class="mf-row"><span>Today's move</span><b>${sgn(dayImpact)}</b></div>
    <div class="mf-row"><span>Global indices${majors.length ? '' : ' (no data)'}</span><b>${sgn(globalImpact)}</b></div>`;

  const data = {
    isLive: !!(live['^NSEI'] && live['^BSESN']),
    fetchedAt: new Date().toISOString(),
    nifty, sensex,
    gold: extra('GC=F', 'GOLD'), crude: extra('CL=F', 'CRUDE OIL'), usdinr: extra('INR=X', 'USD/INR'),
    global_markets,
    majorsUp: majors.filter(g => g.change > 0).length, majorsTotal: majors.length,
    news,
    sentiment_score: sentimentScore,
    sentiment_reason: reasonHtml
  };
  // keep the quotes too, so the snapshot and indices table can be shown offline
  if (quotesFromCache) data.quotesFromCache = true;
  localStorage.setItem('mo-last-forecast', JSON.stringify({ ...data, quotes: quotesToSave }));
  return data;
}

function buildAnalysisText(d, lang) {
  const n = d.nifty, s = d.sensex;
  const when = n.levelsFor === 'today' ? (lang === 'hi' ? 'aaj ke session' : "today's session") : (lang === 'hi' ? 'agle session' : 'the next session');
  const header = d.isLive ? '🟢 LIVE QUOTES' : `🟡 ${lang === 'hi' ? 'LAST CLOSE (live quote nahi mila)' : 'LAST CLOSE (live quote unavailable)'}`;
  const sigLines = n.signals.map(x => `  ${x.state === 'bull' ? '▲' : x.state === 'bear' ? '▼' : '•'} ${x.name.padEnd(18)} ${x.detail}`).join('\n');
  const hit = n.hitRate ? `${n.hitRate.pct}% (${n.hitRate.tested} sessions)` : '--';
  if (lang === 'hi') {
    return `${header} · Rule-based analysis (daily candles, ${n.basedOn} tak)\n\n` +
      `NIFTY 50 ${fmtINR(n.current)} (${fmtPct(n.dayPct)}) · SENSEX ${fmtINR(s.current)} (${fmtPct(s.dayPct)})\n` +
      `Nifty bias: ${n.bias} — ${n.bull} bullish aur ${n.bear} bearish signals.\n\n` +
      `NIFTY SIGNALS:\n${sigLines}\n\n` +
      `${when} ka expected range (±1 ATR): ${fmtINR(n.downside, 0)} – ${fmtINR(n.upside, 0)}  (ATR ${fmtINR(n.atr, 0)} = ${n.atrPct.toFixed(2)}%)\n` +
      `Pichhle 60 sessions mein ye range ${hit} baar hold hua.\n\n` +
      `Note: Ye formulas par based hai (ATR, pivots, moving averages, RSI) — koi AI prediction nahi.`;
  }
  return `${header} · Rule-based analysis (daily candles up to ${n.basedOn})\n\n` +
    `NIFTY 50 ${fmtINR(n.current)} (${fmtPct(n.dayPct)}) · SENSEX ${fmtINR(s.current)} (${fmtPct(s.dayPct)})\n` +
    `Nifty bias: ${n.bias} — ${n.bull} bullish vs ${n.bear} bearish signals.\n\n` +
    `NIFTY SIGNALS:\n${sigLines}\n\n` +
    `Expected range for ${when} (±1 ATR): ${fmtINR(n.downside, 0)} – ${fmtINR(n.upside, 0)}  (ATR ${fmtINR(n.atr, 0)} = ${n.atrPct.toFixed(2)}%)\n` +
    `Over the last 60 sessions this range held ${hit}.\n\n` +
    `Note: computed from standard formulas (ATR, pivots, moving averages, RSI) — not an AI prediction.`;
}

function generateStrategyText(d, risk, lang) {
  const n = d.nifty, p = n.pivots, a = n.atr;
  const r0 = v => Math.round(v);
  let lines;
  if (risk === 'intraday') {
    lines = {
      long: `Above pivot ${r0(p.p)} → target R1 ${r0(p.r1)}, stop ${r0(p.p - 0.3 * a)}`,
      short: `Below pivot ${r0(p.p)} → target S1 ${r0(p.s1)}, stop ${r0(p.p + 0.3 * a)}`
    };
  } else if (risk === 'beginner') {
    lines = {
      long: `Wait for a daily close above R1 ${r0(p.r1)} before buying; stop below pivot ${r0(p.p)}`,
      short: `A daily close below S1 ${r0(p.s1)} = stay out / reduce risk`
    };
  } else {
    lines = {
      long: `Above R1 ${r0(p.r1)} → target R2 ${r0(p.r2)}, stop ${r0(p.r1 - a)} (1 ATR)`,
      short: `Below S1 ${r0(p.s1)} → target S2 ${r0(p.s2)}, stop ${r0(p.s1 + a)} (1 ATR)`
    };
  }
  const head = `📊 LEVEL-BASED PLAN (${risk.toUpperCase()}) · NIFTY 50 CMP ${fmtINR(n.current, 1)}\n` +
    `Pivot ${r0(p.p)} · R1 ${r0(p.r1)} · R2 ${r0(p.r2)} · S1 ${r0(p.s1)} · S2 ${r0(p.s2)} · ATR ${r0(a)}\n\n`;
  if (lang === 'hi') {
    return head + `🟢 LONG: ${lines.long}\n🔴 SHORT: ${lines.short}\n\n⚠️ Ye levels formula se bane hain, signal nahi. News par market reverse ho sakta hai — SL zaroor lagayein.`;
  }
  return head + `🟢 LONG: ${lines.long}\n🔴 SHORT: ${lines.short}\n\n⚠️ These are formula-derived levels, not trade signals. Markets can reverse on news — always use a stop loss.`;
}

// ═══════════════════════════════════════════
// POPULATE UI
// ═══════════════════════════════════════════
function renderSpark(id, spark) {
  const el = document.getElementById(id);
  if (!el) return;
  if (!spark || !spark.length) { el.innerHTML = ''; return; }
  const max = Math.max(...spark.map(s => s.mag)) || 1;
  el.innerHTML = spark.map(s => `<div class="bar ${s.up ? 'up' : 'dn'}" style="height:${(6 + (s.mag / max) * 24).toFixed(0)}px" title="${s.up ? '+' : '-'}${(s.mag * 100).toFixed(2)}%"></div>`).join('');
  el.title = 'Last 14 daily moves (bar height = size of move)';
}

function changeHtml(pts, pct) {
  if (pct == null || isNaN(pct)) return '';
  const up = pct >= 0;
  const ptsStr = pts != null && !isNaN(pts) ? `${up ? '▲ +' : '▼ -'}${Math.abs(pts).toFixed(2)} ` : (up ? '▲ ' : '▼ ');
  return `<span style="font-size:13px; font-weight:600; margin-left:8px; color:var(--${up ? 'green' : 'red'})">${ptsStr}(${up ? '+' : ''}${pct.toFixed(2)}%)</span>`;
}

function fillCard(prefix, a, opts = {}) {
  const money = opts.money || (v => fmtINR(v, 0)); // indices are points, not rupees
  const set = (id, v) => { const el = document.getElementById(prefix + id); if (el) el.textContent = v; };
  const cur = document.getElementById(opts.currentId || `${prefix}-current`);
  if (!a) {
    if (cur) cur.textContent = 'Current: data unavailable';
    return;
  }
  if (cur) cur.innerHTML = opts.compact
    ? compactPriceHtml(opts.currentText || fmtINR(a.current), a.pts, a.dayPct)
    : `${a.isLiveQuote ? 'Current' : 'Last close'}: ${opts.currentText || fmtINR(a.current)} ${changeHtml(a.pts, a.dayPct)} ${freshnessNote(a.quote)}`;
  set(opts.up || '-up', money(a.upside));
  set(opts.dn || '-dn', money(a.downside));
  set(opts.upPct || '-up-pct', `+${a.atrPct.toFixed(2)}%`);
  set(opts.dnPct || '-dn-pct', `-${a.atrPct.toFixed(2)}%`);
  set(opts.res || '-res', money(a.pivots.r1));
  set(opts.sup || '-sup', money(a.pivots.s1));
  const hit = a.hitRate ? a.hitRate.pct : 0;
  set(opts.conf || '-conf', a.hitRate ? `${hit}%` : '--');
  const bar = document.getElementById(prefix + (opts.confBar || '-conf-bar'));
  if (bar) bar.style.width = hit + '%';
  const tag = document.getElementById(opts.tagId || `${prefix}-tag`);
  if (tag) {
    tag.textContent = a.bias;
    tag.className = 'tag ' + (a.bias === 'BULLISH' ? 'bull' : a.bias === 'BEARISH' ? 'bear' : '');
    tag.title = `${a.bull} bullish / ${a.bear} bearish signals`;
  }
  renderSpark(opts.chartId || `${prefix}-chart`, a.spark);
}

function populateForecast(data) {
  lastForecastData = data;
  const n = data.nifty, s = data.sensex;
  // Sensex & Nifty cards use short ids (s-up, n-up, ...)
  fillCard('s', s, { currentId: 'sensex-current', tagId: 'sensex-tag', chartId: 's-chart' });
  fillCard('n', n, { currentId: 'nifty-current', tagId: 'nifty-tag', chartId: 'n-chart' });
  lastKnownSensexPrice = s.current;
  lastKnownNiftyPrice = n.current;

  [['gold', data.gold], ['crude', data.crude], ['usdinr', data.usdinr]].forEach(([id, a]) => {
    const money = v => (a?.prefix || '') + fmtINR(v, 2);
    fillCard(id, a, { money, currentText: a ? money(a.current) : '', compact: true });
  });

  // Ticker
  tickerData[0] = { name: 'SENSEX', val: fmtINR(s.current), chg: fmtPct(s.dayPct), up: s.dayPct >= 0 };
  tickerData[1] = { name: 'NIFTY 50', val: fmtINR(n.current), chg: fmtPct(n.dayPct), up: n.dayPct >= 0 };
  data.global_markets.forEach(fg => {
    const t = tickerData.find(x => x.name === fg.name);
    if (t) { t.val = fg.val; t.chg = fmtPct(fg.change); t.up = fg.change >= 0; }
  });
  buildTicker();

  setGauge(data.sentiment_score);
  document.getElementById('sent-reason').innerHTML = data.sentiment_reason;

  document.getElementById('stat-bull').textContent = `${n.bull + s.bull}/${n.signals.length + s.signals.length}`;
  document.getElementById('stat-bear').textContent = `${n.bear + s.bear}/${n.signals.length + s.signals.length}`;
  document.getElementById('stat-global').textContent = data.majorsTotal ? `${data.majorsUp}/${data.majorsTotal}` : '--';
  document.getElementById('stat-news').textContent = String(data.news.length);

  renderIndices();
  renderSnapshot();

  const globals = data.global_markets.filter(g => g.country !== 'SECTOR');
  document.getElementById('markets-body').innerHTML = globals.length ? globals.map(m => `
    <tr>
      <td><div class="market-name">${m.name}</div><div class="market-country">${m.country}</div></td>
      <td class="market-price">${m.val}</td>
      <td class="${m.change >= 0 ? 'val-up' : 'val-dn'}">${m.change >= 0 ? '▲' : '▼'} ${Math.abs(m.change).toFixed(2)}%</td>
    </tr>`).join('') : '<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">Live global quotes unavailable.</td></tr>';

  // Key levels (pivots + indicators) — replaces the old invented F&O numbers
  const levelBlock = (title, a) => {
    const p = a.pivots, r0 = v => fmtINR(v, 0);
    return `
    <div class="fno-section">
      <div class="fno-title">${title} — PIVOTS (from ${a.basedOn})</div>
      <div class="level-row"><span class="level-type">R2</span><span class="level-val level-call">${r0(p.r2)}</span></div>
      <div class="level-row"><span class="level-type">R1</span><span class="level-val level-call">${r0(p.r1)}</span></div>
      <div class="level-row"><span class="level-type">Pivot</span><span class="level-val level-target">${r0(p.p)}</span></div>
      <div class="level-row"><span class="level-type">S1</span><span class="level-val level-put">${r0(p.s1)}</span></div>
      <div class="level-row"><span class="level-type">S2</span><span class="level-val level-put">${r0(p.s2)}</span></div>
      <div class="level-row"><span class="level-type">ATR(14)</span><span class="level-val level-sl">${r0(a.atr)} (${a.atrPct.toFixed(2)}%)</span></div>
      <div class="level-row"><span class="level-type">20-DMA / 50-DMA</span><span class="level-val">${r0(a.sma20)} / ${r0(a.sma50)}</span></div>
      <div class="level-row"><span class="level-type">RSI(14)</span><span class="level-val">${a.rsi.toFixed(1)}</span></div>
    </div>`;
  };
  document.getElementById('fno-content').innerHTML = levelBlock('NIFTY 50', n) + levelBlock('SENSEX', s) +
    `<div style="grid-column:1/-1;font-family:var(--mono);font-size:11px;color:var(--text-muted);text-align:center">Classic floor pivots: P=(H+L+C)/3, R1=2P−L, S1=2P−H, R2=P+(H−L), S2=P−(H−L). Option-chain data (max pain, OI) is not included.</div>`;

  // Real headlines (not scored)
  const ago = t => {
    if (!t) return '';
    const m = Math.round((Date.now() / 1000 - t) / 60);
    return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
  };
  document.getElementById('news-grid').innerHTML = data.news.length ? data.news.slice(0, 12).map(item => `
    <a class="news-item" href="${escapeHTML(item.link)}" target="_blank" rel="noopener">
      <span class="news-meta">${escapeHTML(item.publisher || 'News')}${item.time ? ' · ' + ago(item.time) : ''}</span>
      <span class="news-title">${escapeHTML(item.title)}</span>
    </a>`).join('') :
    '<div class="empty-note">Headlines unavailable right now.</div>';

  const stamp = new Date(data.fetchedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' });
  document.getElementById('last-updated').textContent = `Last Updated: ${stamp} IST${data.fromCache || data.quotesFromCache ? ' (saved data — live prices unavailable)' : ''}`;
  if (data.fromCache || data.quotesFromCache) showConnectivity(true);
}

// ═══════════════════════════════════════════
// LIVE AUTO-REFRESH & FLASH ENGINE
// ═══════════════════════════════════════════
async function updateLiveQuotesOnly() {
  if (isLiveUpdating) return;
  const liveToggle = document.getElementById('liveToggle');
  if (liveToggle && !liveToggle.checked) return;

  isLiveUpdating = true;
  const syncBadge = document.getElementById('sync-status');
  if (syncBadge) syncBadge.textContent = 'SYNCING...';

  try {
    const liveDataArray = await fetchAllMarketData();
    if (liveDataArray && liveDataArray.length > 0) {
      applyLiveQuotesUpdate(liveDataArray);
      const timeStr = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' });
      const lastUp = document.getElementById('last-updated');
      if (lastUp) lastUp.textContent = 'Last Updated: ' + timeStr + ' IST';
      if (syncBadge) syncBadge.textContent = 'LIVE SYNC (' + timeStr.split(' ')[0] + ')';
    }
    if (portfolio && portfolio.length > 0) {
      loadPortfolio(true);
    }
  } catch (err) {
    console.warn('Background quote sync error:', err.message);
    if (syncBadge) syncBadge.textContent = navigator.onLine ? 'SYNC RETRYING' : 'OFFLINE · SAVED DATA';
  } finally {
    isLiveUpdating = false;
  }
}

function applyLiveQuotesUpdate(liveDataArray) {
  parseAllQuotes(liveDataArray).forEach(item => {
    let parsed = item;
    const sym = parsed.sym;
    latestQuotes[sym] = sym === '^BSESN' ? withSensexConflict(parsed) : parsed;

    if (sym === '^BSESN') {
      parsed = withSensexConflict(parsed);
      const sc = parsed.price;
      const sPts = parsed.pts;
      const sPct = parsed.pct;
      const sIsUp = sPts >= 0;
      const sEl = document.getElementById('sensex-current');
      if (sEl) {
        const sFormatted = sc.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const sSign = sIsUp ? '▲ +' : '▼ -';
        sEl.innerHTML = `Current: ${sFormatted} <span style="font-size:13px; font-weight:600; margin-left:8px; color:var(--${sIsUp ? 'green' : 'red'})">${sSign}${Math.abs(sPts).toFixed(2)} (${sIsUp ? '+' : ''}${sPct.toFixed(2)}%)</span> ${freshnessNote(parsed)}`;
        if (lastKnownSensexPrice !== null && lastKnownSensexPrice !== sc) {
          sEl.classList.remove('price-flash-up', 'price-flash-dn');
          void sEl.offsetWidth; // Force reflow
          sEl.classList.add(sc > lastKnownSensexPrice ? 'price-flash-up' : 'price-flash-dn');
        }
      }
      lastKnownSensexPrice = sc;
      tickerData[0] = {
        name: 'SENSEX',
        val: sc.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        chg: (sPct >= 0 ? '+' : '') + sPct.toFixed(2) + '%',
        up: sPct >= 0
      };
    } else if (sym === '^NSEI') {
      const nc = parsed.price;
      const nPts = parsed.pts;
      const nPct = parsed.pct;
      const nIsUp = nPts >= 0;
      const nEl = document.getElementById('nifty-current');
      if (nEl) {
        const nFormatted = nc.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const nSign = nIsUp ? '▲ +' : '▼ -';
        nEl.innerHTML = `Current: ${nFormatted} <span style="font-size:13px; font-weight:600; margin-left:8px; color:var(--${nIsUp ? 'green' : 'red'})">${nSign}${Math.abs(nPts).toFixed(2)} (${nIsUp ? '+' : ''}${nPct.toFixed(2)}%)</span> ${freshnessNote(parsed)}`;
        if (lastKnownNiftyPrice !== null && lastKnownNiftyPrice !== nc) {
          nEl.classList.remove('price-flash-up', 'price-flash-dn');
          void nEl.offsetWidth; // Force reflow
          nEl.classList.add(nc > lastKnownNiftyPrice ? 'price-flash-up' : 'price-flash-dn');
        }
      }
      lastKnownNiftyPrice = nc;
      tickerData[1] = {
        name: 'NIFTY 50',
        val: nc.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        chg: (nPct >= 0 ? '+' : '') + nPct.toFixed(2) + '%',
        up: nPct >= 0
      };
    } else {
      const match = globalsList.find(g => g.sym === sym);
      if (match) {
        const tIdx = tickerData.findIndex(t => t.name === match.name);
        const valStr = match.prefix + (parsed.price > 1000 ? parsed.price.toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) : parsed.price.toFixed(2));
        if (tIdx > -1) {
          tickerData[tIdx].val = valStr;
          tickerData[tIdx].chg = parsed.stale ? 'STALE' : (parsed.pct >= 0 ? '+' : '') + parsed.pct.toFixed(2) + '%';
          tickerData[tIdx].up = parsed.pct >= 0;
        }
        if (match.name === 'GOLD') popExtraCardLive('gold', valStr, parsed.pct, parsed.pts);
        if (match.name === 'CRUDE OIL') popExtraCardLive('crude', valStr, parsed.pct, parsed.pts);
        if (match.name === 'USD/INR') popExtraCardLive('usdinr', valStr, parsed.pct, parsed.pts);
      }
    }
  });
  buildTicker();
  renderIndices();
  renderSnapshot();
}

function popExtraCardLive(id, valStr, pct, pts) {
  const el = document.getElementById(`${id}-current`);
  if (el) el.innerHTML = compactPriceHtml(valStr, pts, pct);
}

function compactPriceHtml(valStr, pts, pct) {
  if (pct == null || isNaN(pct)) return `<span class="cm-price">${valStr}</span>`;
  const up = pct >= 0;
  return `<span class="cm-price">${valStr}</span><span class="cm-chg ${up ? 'up' : 'dn'}">${up ? '+' : ''}${pct.toFixed(2)}%</span>`;
}

// ═══════════════════════════════════════════
// SNAPSHOT (top of page) + INDIAN INDICES SECTION
// ═══════════════════════════════════════════
const SNAPSHOT = [
  { sym: '^NSEI', name: 'NIFTY 50' }, { sym: '^BSESN', name: 'SENSEX' }, { sym: '^NSEBANK', name: 'BANK NIFTY' },
  { sym: '^INDIAVIX', name: 'INDIA VIX' }, { sym: 'GC=F', name: 'GOLD', prefix: '$' },
  { sym: 'CL=F', name: 'CRUDE OIL', prefix: '$' }, { sym: 'INR=X', name: 'USD/INR', prefix: '₹' }
];
const fmtNum = n => Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function rangeBar(q) {
  if (!(q && q.high > q.low && q.price >= q.low && q.price <= q.high)) return '';
  const pos = ((q.price - q.low) / (q.high - q.low)) * 100;
  return `<div class="rng" title="Day range ${fmtNum(q.low)} – ${fmtNum(q.high)}"><span class="rng-lo">${fmtNum(q.low)}</span><span class="rng-track"><span class="rng-dot" style="left:${pos.toFixed(1)}%"></span></span><span class="rng-hi">${fmtNum(q.high)}</span></div>`;
}

function renderSnapshot() {
  const box = document.getElementById('snap-chips');
  if (!box) return;
  const chips = SNAPSHOT.filter(c => latestQuotes[c.sym]).map(c => {
    const q = latestQuotes[c.sym];
    const up = q.pct >= 0;
    const note = q.stale ? '<span class="snap-flag">stale</span>' : q.conflict ? '<span class="snap-flag" title="Live quote and daily candle disagree">unverified</span>' : '';
    return `<div class="snap-chip">
      <div class="snap-name">${c.name}${note}</div>
      <div class="snap-val">${c.prefix || ''}${fmtNum(q.price)}</div>
      <div class="snap-chg ${up ? 'up' : 'dn'}">${up ? '▲' : '▼'} ${Math.abs(q.pts).toFixed(2)} (${up ? '+' : ''}${q.pct.toFixed(2)}%)</div>
      ${rangeBar(q)}
    </div>`;
  });
  if (chips.length) box.innerHTML = chips.join('');

  const b = latestQuotes['NSE:N500'];
  const el = document.getElementById('breadth');
  if (el && b && b.adv != null && b.dec != null) {
    const tot = b.adv + b.dec + (b.unch || 0);
    if (tot > 0) {
      const a = (b.adv / tot) * 100, d = (b.dec / tot) * 100;
      el.hidden = false;
      el.innerHTML = `<div class="breadth-head"><span>Market breadth · Nifty 500 stocks</span><span><b class="up">${b.adv} advancing</b> · <b class="dn">${b.dec} declining</b>${b.unch ? ` · ${b.unch} unchanged` : ''}</span></div>
        <div class="breadth-bar" role="img" aria-label="${b.adv} advancing, ${b.dec} declining"><span class="up" style="width:${a.toFixed(1)}%"></span><span class="flat" style="width:${(100 - a - d).toFixed(1)}%"></span><span class="dn" style="width:${d.toFixed(1)}%"></span></div>`;
    }
  }
}

let idxGroup = 'broad';
let idxView = 'table';
function setIdxGroup(g) {
  idxGroup = g;
  document.querySelectorAll('.idx-tab').forEach(b => b.classList.toggle('active', b.dataset.group === g));
  renderIndices();
}
function setIdxView(v) {
  idxView = v;
  document.querySelectorAll('.idx-view button').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  renderIndices();
}

function renderIndices() {
  const body = document.getElementById('sector-body');
  if (!body) return;
  const rows = globalsList.filter(g => g.country === 'SECTOR' && g.group === idxGroup && latestQuotes[g.sym]).map(g => ({ g, q: latestQuotes[g.sym] }));
  if (!rows.length) { body.innerHTML = '<div class="empty-note">Live index quotes unavailable.</div>'; return; }
  const first = rows.find(r => r.q.asOf);
  const asof = document.getElementById('idx-asof');
  if (asof && first) asof.textContent = `${first.q.source || 'NSE'} · as of ${first.q.asOf}`;
  if (idxView === 'heat') {
    body.innerHTML = `<div class="heat-grid">${rows.slice().sort((a, b) => b.q.pct - a.q.pct).map(({ g, q }) => {
      const k = Math.min(1, Math.abs(q.pct) / 2.5);
      const bg = q.pct >= 0 ? `rgba(45, 212, 191, ${(0.12 + k * 0.5).toFixed(2)})` : `rgba(251, 113, 133, ${(0.12 + k * 0.5).toFixed(2)})`;
      return `<div class="heat-tile" style="background:${bg}" title="${g.name}: ${fmtNum(q.price)}"><span class="heat-name">${g.name.replace(/^NIFTY /, '')}</span><span class="heat-pct">${q.pct >= 0 ? '+' : ''}${q.pct.toFixed(2)}%</span></div>`;
    }).join('')}</div>`;
    return;
  }
  body.innerHTML = `<table class="idx-table"><thead><tr><th>Index</th><th class="num">Last</th><th class="num">Change</th><th class="num">% Chg</th><th class="rng-col">Day range</th><th class="num hide-sm">52-week high</th></tr></thead><tbody>${rows.map(({ g, q }) => {
    const up = q.pct >= 0;
    const flag = q.stale ? ' <span class="snap-flag">stale</span>' : q.delayed ? ` <span class="snap-flag">${q.ageMin}m old</span>` : '';
    return `<tr><td class="idx-name">${g.name}${flag}</td><td class="num">${fmtNum(q.price)}</td><td class="num ${up ? 'val-up' : 'val-dn'}">${up ? '+' : '−'}${Math.abs(q.pts).toFixed(2)}</td><td class="num ${up ? 'val-up' : 'val-dn'}">${up ? '+' : ''}${q.pct.toFixed(2)}%</td><td class="rng-col">${rangeBar(q) || '<span class="muted">—</span>'}</td><td class="num hide-sm">${q.yearHigh ? fmtNum(q.yearHigh) : '—'}</td></tr>`;
  }).join('')}</tbody></table>`;
}

// ═══════════════════════════════════════════
// SECTION NAV (sticky on desktop, bottom bar on phones) + mobile search
// ═══════════════════════════════════════════
// Logo click: back to the top of the page (the "home" view) without a reload.
// Ctrl/Cmd/middle-click still open the site in a new tab via the link's href.
function goHome(e) {
  if (e && (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1)) return true;
  document.querySelector('header')?.classList.remove('show-search');
  document.getElementById('chat-window')?.classList.remove('show');
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  return false;
}

function toggleMobileSearch() {
  const h = document.querySelector('header');
  h.classList.toggle('show-search');
  if (h.classList.contains('show-search')) document.getElementById('stock-search').focus();
}

document.addEventListener('DOMContentLoaded', () => {
  const header = document.querySelector('header');
  const setH = () => document.documentElement.style.setProperty('--header-h', `${header.offsetHeight}px`);
  setH();
  window.addEventListener('resize', setH);
  const links = [...document.querySelectorAll('#section-nav a')];
  const secs = links.map(a => document.getElementById(a.dataset.sec)).filter(Boolean);
  if (!('IntersectionObserver' in window)) return;
  const visible = new Map();
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0));
    let best = null, bestR = 0;
    secs.forEach(sec => { const r = visible.get(sec.id) || 0; if (r > bestR) { bestR = r; best = sec.id; } });
    if (best) links.forEach(a => a.classList.toggle('active', a.dataset.sec === best));
  }, { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1], rootMargin: '-80px 0px -35% 0px' });
  secs.forEach(sec => io.observe(sec));
});

async function triggerManualRefresh() {
  const spinHeader = document.getElementById('quick-refresh-icon');
  const spinMain = document.getElementById('main-refresh-icon');
  if (spinHeader) spinHeader.classList.add('spinning');
  if (spinMain) spinMain.classList.add('spinning');

  try {
    await updateLiveQuotesOnly();
  } finally {
    setTimeout(() => {
      if (spinHeader) spinHeader.classList.remove('spinning');
      if (spinMain) spinMain.classList.remove('spinning');
    }, 600);
  }
}

function handleLiveToggleChange() {
  const liveToggle = document.getElementById('liveToggle');
  const syncBadge = document.getElementById('sync-status');
  if (liveToggle && liveToggle.checked) {
    if (!autoRefreshTimer) {
      autoRefreshTimer = setInterval(updateLiveQuotesOnly, 15000);
    }
    if (syncBadge) syncBadge.textContent = 'LIVE SYNC (15s)';
    updateLiveQuotesOnly();
  } else {
    if (autoRefreshTimer) {
      clearInterval(autoRefreshTimer);
      autoRefreshTimer = null;
    }
    if (syncBadge) syncBadge.textContent = 'PAUSED';
  }
}

// ═══════════════════════════════════════════
// MAIN RUN FUNCTION
// ═══════════════════════════════════════════
function renderTextOutputs(data) {
  const lang = document.getElementById('lang-toggle')?.value || 'en';
  const risk = document.getElementById('risk-mode')?.value || 'swing';
  const pre = txt => `<pre style="font-family:var(--mono);font-size:13px;line-height:1.9;color:var(--text-dim);white-space:pre-wrap">${escapeHTML(txt)}</pre>`;
  const cacheNote = data.fromCache ? `⚠️ Showing cached data from ${new Date(data.fetchedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST — live data could not be loaded.\n\n` : '';
  document.getElementById('analysis-output').innerHTML = pre(cacheNote + buildAnalysisText(data, lang));
  document.getElementById('strategy-output').innerHTML = pre(generateStrategyText(data, risk, lang));
}

async function runAnalysis() {
  const btn = document.getElementById('analyzeBtn');
  const thinking = document.getElementById('thinking');
  const output = document.getElementById('analysis-output');
  const useLive = document.getElementById('liveToggle') && document.getElementById('liveToggle').checked;

  btn.disabled = true;
  btn.innerHTML = '<span class="btn-icon">⏳</span> FETCHING DATA...';
  thinking.classList.add('show');

  try {
    let data;
    try {
      data = await getForecastData(useLive);
    } catch (err) {
      const cached = JSON.parse(localStorage.getItem('mo-last-forecast') || 'null');
      if (!cached || !cached.nifty) throw err;
      data = { ...cached, fromCache: true };
      if (cached.quotes) Object.assign(latestQuotes, cached.quotes);
      showConnectivity();
    }
    window.lastForecastData = data;
    populateForecast(data);
    renderTextOutputs(data);
  } catch (err) {
    output.innerHTML = `<span style="color:var(--red);font-family:var(--mono);font-size:13px">${escapeHTML(err.message)}<br><br>Nothing is simulated — the dashboard only shows real data. Try 🔄 again in a minute.</span>`;
  }

  thinking.classList.remove('show');
  btn.disabled = false;
  btn.innerHTML = '<span class="btn-icon">🔮</span> RUN ANALYSIS — MARKET OUTLOOK';
}

function onConfigChange() {
  if (!window.lastForecastData) {
    runAnalysis();
    return;
  }
  renderTextOutputs(window.lastForecastData);
}

// Init visuals
setGauge(50);

// ═══════════════════════════════════════════
// ⏰ MARKET HOURS STATUS & COUNTDOWN
// ═══════════════════════════════════════════
function updateMarketStatus() {
  if (!document.getElementById('mkt-status') || !document.getElementById('stat-countdown')) return;
  const now = new Date();
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const h = ist.getHours(), m = ist.getMinutes(), day = ist.getDay();
  const mins = h * 60 + m;
  const el = document.getElementById('mkt-status');
  const cdEl = document.getElementById('stat-countdown');
  const cdLabel = document.getElementById('stat-countdown-label');

  const isWeekday = day >= 1 && day <= 5;
  const preStart = 540, mktOpen = 555, mktClose = 930; // 9:00, 9:15, 15:30

  if (!isWeekday) {
    el.className = 'mkt-status closed';
    el.innerHTML = '🔴 WEEKEND';
    cdEl.textContent = 'MON 9:15';
    cdLabel.textContent = 'Next session opens';
    return;
  }

  if (mins < preStart) {
    el.className = 'mkt-status closed';
    el.innerHTML = '🔴 CLOSED';
    const diff = preStart - mins;
    cdEl.textContent = `${Math.floor(diff / 60)}h ${diff % 60}m`;
    cdLabel.textContent = 'Pre-Market In';
  } else if (mins >= preStart && mins < mktOpen) {
    el.className = 'mkt-status pre';
    el.innerHTML = '🟡 PRE-MARKET';
    const diff = mktOpen - mins;
    cdEl.textContent = `${diff}m`;
    cdLabel.textContent = 'Opens In';
  } else if (mins >= mktOpen && mins < mktClose) {
    el.className = 'mkt-status open';
    el.innerHTML = '🟢 MARKET OPEN';
    const diff = mktClose - mins;
    cdEl.textContent = `${Math.floor(diff / 60)}h ${diff % 60}m`;
    cdLabel.textContent = 'Closes In';
  } else {
    el.className = 'mkt-status closed';
    el.innerHTML = '🔴 CLOSED';
    const next = day === 5 ? 'MON' : ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][day + 1];
    cdEl.textContent = `${next} 9:15`;
    cdLabel.textContent = 'Next session opens';
  }
}
setInterval(updateMarketStatus, 10000);
updateMarketStatus();

// ═══════════════════════════════════════════
// 📊 TRADINGVIEW CHART WIDGET
// ═══════════════════════════════════════════
function initTVChart(sym) {
  const symbol = sym || document.getElementById('chart-symbol')?.value || 'BSE:SENSEX';
  const container = document.getElementById('tv-chart');
  if (!container) return;

  const selectEl = document.getElementById('chart-symbol');
  if (selectEl && sym) {
    let opt = Array.from(selectEl.options).find(o => o.value === symbol);
    if (!opt) {
      opt = document.createElement('option');
      opt.value = symbol;
      opt.textContent = symbol.replace('BSE:', '').replace('NSE:', '') + ' (Active)';
      selectEl.appendChild(opt);
    }
    selectEl.value = symbol;
  }

  const theme = document.documentElement.getAttribute('data-theme') || 'dark';
  const isDark = theme !== 'light';
  container.innerHTML = '';
  const script = document.createElement('script');
  script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
  script.async = true;
  let bgColor, gridColor;
  if (theme === 'light') {
    bgColor = 'rgba(246,248,251,1)';
    gridColor = 'rgba(214,222,232,0.4)';
  } else if (theme === 'aurora' || theme === 'matrix') {
    bgColor = 'rgba(9,17,31,1)';
    gridColor = 'rgba(42,58,82,0.4)';
  } else {
    bgColor = 'rgba(8,10,18,1)';
    gridColor = 'rgba(38,50,71,0.3)';
  }
  script.innerHTML = JSON.stringify({
    "autosize": true,
    "symbol": symbol,
    "interval": "D",
    "range": "12M",
    "timezone": "Asia/Kolkata",
    "theme": isDark ? "dark" : "light",
    "style": "1",
    "locale": "en",
    "backgroundColor": bgColor,
    "gridColor": gridColor,
    "hide_top_toolbar": false,
    "hide_legend": false,
    "allow_symbol_change": false,
    "save_image": false,
    "calendar": false,
    "support_host": "https://www.tradingview.com",
    "width": "100%",
    "height": "420"
  });
  const wrapper = document.createElement('div');
  wrapper.className = 'tradingview-widget-container';
  wrapper.style.height = '420px';
  wrapper.style.width = '100%';
  const inner = document.createElement('div');
  inner.className = 'tradingview-widget-container__widget';
  inner.style.height = '100%';
  inner.style.width = '100%';
  wrapper.appendChild(inner);
  wrapper.appendChild(script);
  container.appendChild(wrapper);
}
// Re-init chart on theme change
const origToggle = toggleTheme;
toggleTheme = function () {
  origToggle();
  setTimeout(initTVChart, 300);
};
document.addEventListener('DOMContentLoaded', () => setTimeout(initTVChart, 500));

// ═══════════════════════════════════════════
// 🔍 STOCK SEARCH
// ═══════════════════════════════════════════
const STOCK_MAP = {
  'RELIANCE': 'RELIANCE.NS', 'TCS': 'TCS.NS', 'INFY': 'INFY.NS', 'HDFCBANK': 'HDFCBANK.NS',
  'ICICIBANK': 'ICICIBANK.NS', 'SBIN': 'SBIN.NS', 'BHARTIARTL': 'BHARTIARTL.NS', 'ITC': 'ITC.NS',
  'KOTAKBANK': 'KOTAKBANK.NS', 'LT': 'LT.NS', 'HINDUNILVR': 'HINDUNILVR.NS', 'AXISBANK': 'AXISBANK.NS',
  'BAJFINANCE': 'BAJFINANCE.NS', 'MARUTI': 'MARUTI.NS', 'TITAN': 'TITAN.NS', 'SUNPHARMA': 'SUNPHARMA.NS',
  'ULTRACEMCO': 'ULTRACEMCO.NS', 'NTPC': 'NTPC.NS', 'WIPRO': 'WIPRO.NS', 'ADANIENT': 'ADANIENT.NS',
  'TATAMOTORS': 'TATAMOTORS.NS', 'ONGC': 'ONGC.NS', 'TATASTEEL': 'TATASTEEL.NS', 'POWERGRID': 'POWERGRID.NS',
  'HCLTECH': 'HCLTECH.NS', 'ASIANPAINT': 'ASIANPAINT.NS', 'NESTLEIND': 'NESTLEIND.NS', 'JSWSTEEL': 'JSWSTEEL.NS',
  'TECHM': 'TECHM.NS', 'CIPLA': 'CIPLA.NS', 'BAJAJFINSV': 'BAJAJFINSV.NS', 'DRREDDY': 'DRREDDY.NS',
  'TATACONSUM': 'TATACONSUM.NS', 'HEROMOTOCO': 'HEROMOTOCO.NS', 'INDUSINDBK': 'INDUSINDBK.NS',
  'COALINDIA': 'COALINDIA.NS', 'EICHERMOT': 'EICHERMOT.NS', 'DIVISLAB': 'DIVISLAB.NS',
  'HDFC': 'HDFC.NS', 'GRASIM': 'GRASIM.NS', 'APOLLOHOSP': 'APOLLOHOSP.NS', 'BPCL': 'BPCL.NS',
  'BAJAJ-AUTO': 'BAJAJ-AUTO.NS', 'BRITANNIA': 'BRITANNIA.NS', 'SHRIRAMFIN': 'SHRIRAMFIN.NS',
  'TRENT': 'TRENT.NS', 'ZOMATO': 'ZOMATO.NS', 'PAYTM': 'PAYTM.NS', 'IRCTC': 'IRCTC.NS',
  'NIFTY 50': '^NSEI', 'SENSEX': '^BSESN'
};
function mapToTVSymbol(sym) {
  if (!sym) return 'BSE:SENSEX';
  if (sym === '^NSEI' || sym === 'NIFTY' || sym === 'NIFTY 50') return 'NSE:NIFTY';
  if (sym === '^BSESN' || sym === 'SENSEX') return 'BSE:SENSEX';
  if (sym === '^NSEBANK' || sym === 'BANKNIFTY') return 'NSE:BANKNIFTY';
  if (sym.endsWith('.NS')) return 'NSE:' + sym.replace('.NS', '');
  if (sym.endsWith('.BO')) return 'BSE:' + sym.replace('.BO', '');
  if (sym.includes(':')) return sym;
  return sym.replace(/[^A-Za-z0-9._-]/g, '');
}

let searchDebounce = null;
function onSearchInput() {
  clearTimeout(searchDebounce);
  const val = document.getElementById('stock-search').value.trim();
  if (!val) {
    document.getElementById('search-results').classList.remove('show');
    return;
  }
  searchDebounce = setTimeout(() => {
    searchStock();
  }, 350);
}

async function searchStock() {
  const q = document.getElementById('stock-search').value.trim();
  const results = document.getElementById('search-results');
  if (!q) { results.classList.remove('show'); return; }

  results.innerHTML = '<div class="search-result-item"><span class="sr-detail">Searching...</span></div>';
  results.classList.add('show');

  try {
    let matches = [];
    const timestamp = Date.now();
    if (API_BASE) {
      try {
        const searchData = await apiJSON(`/api/search?q=${encodeURIComponent(q)}&_t=${timestamp}`);
        if (searchData.quotes && searchData.quotes.length > 0) {
          const indian = x => /\.(NS|BO)$/.test(x.symbol || '') || ['^NSEI', '^BSESN', '^NSEBANK'].includes(x.symbol);
          matches = searchData.quotes.filter(q => q.quoteType === 'EQUITY' || q.quoteType === 'INDEX')
            .sort((a, b) => indian(b) - indian(a)).slice(0, 5);
        }
      } catch (apiErr) {
        console.warn('Backend search API failed, falling back to local map:', apiErr);
      }
    }

    if (matches.length === 0) {
      const localMatches = Object.keys(STOCK_MAP).filter(k => k.includes(q.toUpperCase())).slice(0, 5);
      matches = localMatches.map(k => ({ shortname: k, symbol: STOCK_MAP[k] }));
    }

    if (matches.length === 0) {
      results.innerHTML = '<div class="search-result-item"><span class="sr-name">No results found</span></div>';
      return;
    }

    const symbols = matches.map(m => m.symbol).join(',');
    let quoteList = [];
    try {
      if (API_BASE) {
        const data = await apiJSON(`/api/quotes?symbols=${encodeURIComponent(symbols)}&_t=${timestamp}`);
        quoteList = data.result || [];
      } else {
        const res = await fetch(`${LEGACY_PROXY}/?url=${encodeURIComponent(`https://query1.finance.yahoo.com/v7/finance/spark?symbols=${symbols}&range=1d&interval=1m&_nocache=${timestamp}`)}&_t=${timestamp}`).then(r => r.json());
        quoteList = res.spark?.result || [];
      }
    } catch (qErr) {
      console.warn('Could not fetch quote spark for search matches:', qErr);
    }

    let html = '';
    matches.forEach(match => {
      const sym = match.symbol;
      const name = match.shortname || match.longname || match.symbol;
      const spark = quoteList.find(r => r.symbol === sym);
      const parsed = parseSparkItem(spark);
      const tvSymbol = mapToTVSymbol(sym);

      if (parsed && parsed.price) {
        const cur = spark?.response?.[0]?.meta?.currency || (/\.(NS|BO)$/.test(sym) ? 'INR' : '');
        const curSym = { INR: '₹', USD: '$', EUR: '€', GBP: '£', JPY: '¥', HKD: 'HK$' }[cur] ?? (cur ? cur + ' ' : '');
        const price = curSym + parsed.price.toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const change = parsed.pct.toFixed(2);
        const isUp = parsed.pct >= 0;
        html += `<div class="search-result-item" style="cursor:pointer" onclick="document.getElementById('stock-search').value=''; document.getElementById('search-results').classList.remove('show'); initTVChart('${tvSymbol}'); window.scrollTo({top: document.getElementById('tv-chart').offsetTop - 100, behavior: 'smooth'});">
          <div class="sr-name">${escapeHTML(name)} <span style="font-size:12px;color:var(--text-muted)">(${escapeHTML(sym)})</span></div>
          <div class="sr-row">
            <span class="sr-price">${escapeHTML(price)}</span>
            <span class="sr-change" style="color:var(--${isUp ? 'green' : 'red'})">${isUp ? '▲ +' : '▼ -'}${Math.abs(change)}%</span>
          </div>
          <div class="sr-detail">Click to view TradingView chart</div>
        </div>`;
      } else {
        html += `<div class="search-result-item" style="cursor:pointer" onclick="document.getElementById('stock-search').value=''; document.getElementById('search-results').classList.remove('show'); initTVChart('${tvSymbol}'); window.scrollTo({top: document.getElementById('tv-chart').offsetTop - 100, behavior: 'smooth'});">
          <div class="sr-name">${escapeHTML(name)} <span style="font-size:12px;color:var(--text-muted)">(${escapeHTML(sym)})</span></div>
          <div class="sr-detail">Click to view TradingView chart</div>
        </div>`;
      }
    });
    results.innerHTML = html || '<div class="search-result-item"><span class="sr-detail">No data available</span></div>';
  } catch (e) {
    results.innerHTML = '<div class="search-result-item"><span class="sr-detail" style="color:var(--red)">Fetch error</span></div>';
  }
}
// Close search on click outside
document.addEventListener('click', (e) => {
  if (!e.target.closest('.search-wrap')) {
    document.getElementById('search-results').classList.remove('show');
  }
});

// ═══════════════════════════════════════════
// 🤖 AI CHATBOT (GEMINI API)
// ═══════════════════════════════════════════
let chatHistory = [];

function escapeHTML(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function usePrompt(text) {
  document.getElementById('chat-input').value = text;
  sendChat();
}

function toggleChat() {
  const w = document.getElementById('chat-window');
  w.classList.toggle('show');
}

async function sendChat() {
  const input = document.getElementById('chat-input');
  const msg = input.value.trim();
  if (!msg) return;

  const msgs = document.getElementById('chat-messages');
  msgs.innerHTML += `<div class="chat-msg user">${escapeHTML(msg)}</div>`;
  input.value = '';
  msgs.scrollTop = msgs.scrollHeight;

  const typingId = 'typing-' + Date.now();
  msgs.innerHTML += `<div class="chat-typing" id="${typingId}">AI is thinking...</div>`;
  msgs.scrollTop = msgs.scrollHeight;

  chatHistory.push({ role: 'user', content: msg });

  try {
    if (!API_BASE) {
      throw new Error('Backend API URL is not set. Please deploy the Cloudflare Worker and set mo-api-base first.');
    }

    const currentLang = document.getElementById('lang-toggle')?.value || 'en';
    const data = await apiJSON('/api/chat', {
      method: 'POST',
      body: JSON.stringify({
        messages: chatHistory.slice(-8),
        lang: currentLang,
        context: buildChatContext()
      })
    });

    document.getElementById(typingId)?.remove();

    let reply = data.reply || 'Sorry, I could not generate an answer. Please try again.';
    chatHistory.push({ role: 'assistant', content: reply });
    reply = renderChatMarkdown(reply);

    msgs.innerHTML += `<div class="chat-msg bot">${reply}</div>`;
  } catch (e) {
    document.getElementById(typingId)?.remove();
    chatHistory.pop();
    msgs.innerHTML += `<div class="chat-msg bot chat-error">${escapeHTML(e.message)}</div>`;
  }
  msgs.scrollTop = msgs.scrollHeight;
}

// PWA: register the service worker (network-first for the site's files, offline fallback from cache)
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch(err => console.warn('Service worker not registered:', err.message));
  });
}

// Offline / back online
function showConnectivity(force = false) {
  const badge = document.getElementById('sync-status');
  if (badge && (force || !navigator.onLine)) badge.textContent = navigator.onLine ? 'SAVED DATA' : 'OFFLINE · SAVED DATA';
}
window.addEventListener('offline', showConnectivity);
window.addEventListener('online', () => { runAnalysis(); loadIpoData(); });

function buildExtraCard(id, title) {
  return `
    <tr id="${id}-panel">
      <td class="cm-name">${title}</td>
      <td class="num" id="${id}-current">—</td>
      <td class="num" id="${id}-dn">--</td>
      <td class="num" id="${id}-up">--</td>
      <td class="num" id="${id}-sup">--</td>
      <td class="num" id="${id}-res">--</td>
      <td><span class="tag" id="${id}-tag">…</span></td>
    </tr>`;
}

document.getElementById('extra-cards').innerHTML =
  buildExtraCard('gold', 'GOLD') + buildExtraCard('crude', 'CRUDE OIL') + buildExtraCard('usdinr', 'USD/INR');

// Automatically fetch live market data on page load and start 15s live auto-update loop
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    console.log("🚀 Automatically fetching live market data on page load...");
    runAnalysis();
    // Start 15s background auto-update ticker loop
    if (!autoRefreshTimer) {
      autoRefreshTimer = setInterval(updateLiveQuotesOnly, 15000);
    }
  }, 1000);
});

// Refresh immediately when returning to tab
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    updateLiveQuotesOnly();
  }
});

// ═══════════════════════════════════════════
// ECONOMIC CALENDAR (data/calendar.json — past events hidden automatically)
// ═══════════════════════════════════════════
async function loadEconomicCalendar() {
  const box = document.getElementById('eco-calendar');
  try {
    const res = await fetch('data/calendar.json', { cache: 'no-cache' });
    const { events = [] } = await res.json();
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const upcoming = events.filter(e => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
    if (!upcoming.length) {
      box.innerHTML = '<div class="cal-item"><span class="cal-event" style="color:var(--text-muted)">No upcoming events listed — add them to data/calendar.json</span></div>';
      return;
    }
    box.innerHTML = upcoming.map(e => {
      const d = new Date(e.date + 'T00:00:00+05:30');
      const days = Math.round((d - new Date(today + 'T00:00:00+05:30')) / 86400000);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });
      const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days}d`;
      const impact = ['high', 'med', 'low'].includes(e.impact) ? e.impact : 'med';
      return `<div class="cal-item"><span class="cal-date">${label}</span><span class="cal-event">${escapeHTML(e.event)} <span style="color:var(--text-muted);font-size:12px">· ${when}</span></span><span class="cal-impact ${impact}">${impact.toUpperCase()}</span></div>`;
    }).join('');
  } catch (err) {
    box.innerHTML = '<div class="cal-item"><span class="cal-event" style="color:var(--text-muted)">Calendar unavailable.</span></div>';
  }
}
document.addEventListener('DOMContentLoaded', loadEconomicCalendar);

// ═══════════════════════════════════════════
// IPO DASHBOARD
// ═══════════════════════════════════════════
const ipoState = { data: null, tab: 'open', segment: 'all', loading: false };

async function fetchIpoDirect() {
  // Fallback when the Worker's /api/ipo is unavailable: fetch the source pages through a proxy
  // and parse them with the same shared parser the Worker uses.
  const parser = await import(new URL('ipo-parser.js', document.baseURI).href);
  const fetchPage = async url => {
    for (const proxy of [`${LEGACY_PROXY}/?url=${encodeURIComponent(url)}`, `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`]) {
      try {
        const res = await fetch(proxy, { cache: 'no-store' });
        if (res.ok) {
          const text = await res.text();
          if (text.includes('<table')) return text;
        }
      } catch { /* try next proxy */ }
    }
    return '';
  };
  const entries = await Promise.all(Object.entries(parser.IPO_PAGES).map(async ([key, url]) => [key, await fetchPage(url)]));
  const pages = Object.fromEntries(entries);
  if (!pages.ig && !pages.gmp && !pages.upcoming) throw new Error('IPO sources unreachable');
  return { ...parser.buildIpoData(pages), source: parser.IPO_SOURCE, fetchedAt: new Date().toISOString(), viaProxy: true, gmpMissing: !pages.ig && !pages.gmp };
}

async function loadIpoData(fresh = false) {
  if (ipoState.loading) return;
  ipoState.loading = true;
  const tag = document.getElementById('ipo-status-tag');
  tag.textContent = 'UPDATING';
  tag.className = 'tag';
  try {
    let data = null;
    try {
      data = await apiJSON('/api/ipo' + (fresh ? '?fresh=1' : ''));
      if (!data || data.error || !Array.isArray(data.gmp)) throw new Error(data?.error || 'bad response');
    } catch (err) {
      console.warn('IPO API failed, using direct fallback:', err.message);
      data = await fetchIpoDirect();
    }
    // An older Worker build that cannot read the current source returns no live IPOs: try the direct route too
    if (!data.viaProxy && !data.gmp.length) {
      try {
        const direct = await fetchIpoDirect();
        if (direct.gmp.length) data = direct;
      } catch (err) { console.warn('IPO direct fallback failed:', err.message); }
    }
    ipoState.data = data;
    localStorage.setItem('ipo-cache', JSON.stringify(data));
    const partial = data.gmpMissing || (!data.gmp.length && !data.listings.length);
    tag.textContent = partial ? 'PARTIAL' : 'LIVE';
    tag.className = partial ? 'tag' : 'tag bull';
  } catch (err) {
    console.warn('IPO data unavailable:', err.message);
    const cached = JSON.parse(localStorage.getItem('ipo-cache') || 'null');
    if (cached && !ipoState.data) ipoState.data = cached;
    tag.textContent = ipoState.data ? 'CACHED' : 'OFFLINE';
    tag.className = 'tag bear';
  } finally {
    ipoState.loading = false;
    renderIpo();
  }
}

function setIpoTab(tab) {
  ipoState.tab = tab;
  document.querySelectorAll('.ipo-tab').forEach(b => b.classList.toggle('active', b.dataset.ipoTab === tab));
  renderIpo();
}

function setIpoSegment(seg) {
  ipoState.segment = seg;
  document.querySelectorAll('#ipo-seg button').forEach(b => b.classList.toggle('active', b.dataset.seg === seg));
  renderIpo();
}

function ipoRupee(n, digits = 0) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: digits });
}

function ipoSigned(n, suffix = '', prefix = '') {
  if (n === null || n === undefined || isNaN(n)) return '<span class="ipo-flat">—</span>';
  const cls = n > 0 ? 'ipo-pos' : n < 0 ? 'ipo-neg' : 'ipo-flat';
  const sign = n > 0 ? '+' : n < 0 ? '−' : '';
  return `<span class="${cls}">${sign}${prefix}${Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}${suffix}</span>`;
}

function ipoNameCell(item) {
  const badge = (item.segment ? `<span class="ipo-badge ${item.segment === 'SME' ? 'sme' : ''}">${item.segment === 'SME' ? 'SME' : 'MAIN'}</span>` : '') +
    (item.closingToday ? '<span class="ipo-badge" style="background:rgba(251,191,36,.15);color:var(--amber)">CLOSES TODAY</span>' : '');
  const safeUrl = /^https:\/\//.test(item.url || '') ? escapeHTML(item.url) : '';
  const name = escapeHTML(item.name || '');
  return safeUrl
    ? `<a class="ipo-name" href="${safeUrl}" target="_blank" rel="noopener">${name}</a>${badge}`
    : `<span class="ipo-name">${name}</span>${badge}`;
}

// "10.2x" → 10.2; missing subscription sorts last
function ipoSubX(i) { const m = String(i.subscription || '').match(/[\d.]+/); return m ? Number(m[0]) : -1; }

function ipoGroups(data) {
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const afterBidClose = ist.getHours() >= 17;
  const gmp = (data?.gmp || []).map(g => g.closingToday && afterBidClose ? { ...g, closingToday: false, status: 'Closed' } : g);
  const gmpNames = new Set(gmp.map(g => (g.name || '').toLowerCase()));
  return {
    open: gmp.filter(g => /open/i.test(g.status)),
    closed: gmp.filter(g => /close|allot/i.test(g.status)),
    upcoming: [
      ...gmp.filter(g => /upcoming/i.test(g.status)),
      ...(data?.upcoming || []).filter(u => !/open|close/i.test(u.status) && !gmpNames.has((u.name || '').toLowerCase()))
    ],
    listed: data?.listings || []
  };
}

function renderIpo() {
  const body = document.getElementById('ipo-body');
  const data = ipoState.data;
  if (!data) {
    body.innerHTML = '<div class="ipo-empty">IPO data could not be loaded. Check your connection and press 🔄.</div>';
    return;
  }
  const groups = ipoGroups(data);
  const bySeg = list => ipoState.segment === 'all' ? list : list.filter(i => !i.segment || i.segment === ipoState.segment);

  Object.entries(groups).forEach(([k, list]) => {
    const el = document.getElementById('ipo-count-' + k);
    if (el) el.textContent = `(${bySeg(list).length})`;
  });

  // Summary stats
  const open = groups.open;
  document.getElementById('ipo-stat-open').textContent = open.length;
  document.getElementById('ipo-stat-open-sub').textContent = `${open.filter(i => i.segment === 'Mainboard').length} mainboard · ${open.filter(i => i.segment === 'SME').length} SME`;
  document.getElementById('ipo-stat-up').textContent = groups.upcoming.length;
  const nextUp = groups.upcoming.find(u => u.dates && u.dates !== 'TBA');
  document.getElementById('ipo-stat-up-sub').textContent = nextUp ? `Next: ${nextUp.name}` : ' ';
  const hasGmp = [...groups.open, ...groups.closed, ...groups.upcoming].some(g => g.gmp !== null && g.gmp !== undefined);
  const topLabel = document.getElementById('ipo-stat-top-label');
  if (hasGmp) {
    const top = [...open].sort((a, b) => (b.gmpPct ?? -1e9) - (a.gmpPct ?? -1e9))[0];
    if (topLabel) topLabel.textContent = 'Top GMP (open)';
    document.getElementById('ipo-stat-top').innerHTML = top && top.gmpPct !== null ? ipoSigned(top.gmpPct, '%') : '—';
    document.getElementById('ipo-stat-top-sub').textContent = top ? `${top.name} · GMP ${ipoRupee(top.gmp)}` : ' ';
  } else {
    // GMP is no longer published (SEBI advisories, Nov/Dec 2026): show the most subscribed open issue instead
    const top = [...open].sort((a, b) => ipoSubX(b) - ipoSubX(a))[0];
    if (topLabel) topLabel.textContent = 'Most subscribed (open)';
    document.getElementById('ipo-stat-top').textContent = top && top.subscription ? top.subscription : '—';
    document.getElementById('ipo-stat-top-sub').textContent = top ? `${top.name} · ${top.segment}` : ' ';
  }
  const recent = groups.listed.filter(l => l.gainPct !== null);
  const avg = recent.length ? recent.reduce((s, l) => s + l.gainPct, 0) / recent.length : null;
  const gainN = recent.filter(l => l.gainPct > 0).length, lossN = recent.filter(l => l.gainPct < 0).length;
  document.getElementById('ipo-stat-gl').innerHTML = recent.length ? `<span class="ipo-pos">${gainN}</span> / <span class="ipo-neg">${lossN}</span>` : '—';
  document.getElementById('ipo-stat-gl-sub').textContent = recent.length ? `Of the last ${recent.length} listings` : ' ';
  document.getElementById('ipo-stat-avg').innerHTML = avg !== null ? ipoSigned(Math.round(avg * 100) / 100, '%') : '—';
  document.getElementById('ipo-stat-avg-sub').textContent = recent.length ? `Last ${recent.length} listings · ${recent.filter(l => l.gainPct > 0).length} positive` : ' ';

  const fetched = data.fetchedAt ? new Date(data.fetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
  const srcLinks = { investorgain: '<a href="https://www.investorgain.com/report/ipo-gmp-live/331/" target="_blank" rel="noopener">investorgain</a>', ipowatch: '<a href="https://ipowatch.in" target="_blank" rel="noopener">IPOWatch</a>' };
  const src = data.sources || { gmp: 'ipowatch', listings: 'ipowatch' };
  const srcText = !src.gmp || !src.listings || src.gmp === src.listings
    ? `Source: ${srcLinks[src.gmp || src.listings] || srcLinks.ipowatch}`
    : `IPOs: ${srcLinks[src.gmp] || src.gmp} · Listings: ${srcLinks[src.listings] || src.listings}`;
  const foot = document.getElementById('ipo-foot-note');
  if (foot) foot.textContent = hasGmp
    ? 'GMP is an unofficial grey-market indicator, not a guarantee of listing price. Not investment advice.'
    : 'Grey market premium (GMP) is no longer published after SEBI\'s advisories (Nov–Dec 2026), so it is not shown. Not investment advice.';
  document.getElementById('ipo-source').innerHTML = `${srcText}${fetched ? ' · fetched ' + fetched : ''}${data.viaProxy ? ' · direct' : ''}`;

  const list = bySeg(groups[ipoState.tab] || []);
  if (!list.length && (data.gmpMissing || (!data.gmp?.length && !data.listings?.length)) && ipoState.tab !== 'upcoming') {
    body.innerHTML = '<div class="ipo-empty">GMP &amp; listing data could not be loaded right now — press 🔄 to retry. (Upcoming IPOs are still shown in the Upcoming tab.)</div>';
    return;
  }
  if (!list.length) {
    const msg = { open: 'No IPOs are open for subscription right now.', upcoming: 'No upcoming IPOs announced yet.', closed: 'No closed IPOs awaiting listing.', listed: 'No recent listings found.' }[ipoState.tab];
    body.innerHTML = `<div class="ipo-empty">${msg}</div>`;
    return;
  }

  let head, rows;
  // Profit / loss for one lot if it lists at (issue price + GMP)
  const lotPL = i => (i.lot && i.gmp !== null && i.gmp !== undefined) ? Math.round(i.lot * i.gmp) : null;
  const lotCell = i => i.lot ? `<span>${Number(i.lot).toLocaleString('en-IN')} <span class="ipo-flat">sh</span></span>` : '—';
  const plCell = (pl, invest) => pl === null || pl === undefined ? '<span class="ipo-flat">—</span>'
    : `${ipoSigned(pl, '', '₹')}${pl < 0 ? ' <span class="ipo-neg" style="font-size:.85em">loss</span>' : ''}`;

  if (ipoState.tab === 'listed') {
    const listedGmp = list.some(l => l.gmp !== null && l.gmp !== undefined);
    const hasLots = list.some(l => l.lot);
    if (listedGmp) {
      head = '<th>Company</th><th>Listed</th><th class="num">Issue price</th><th class="num" title="Last grey market premium before listing">GMP (before listing)</th><th class="num" title="Issue price + GMP">Expected listing</th><th class="num">Actual listing</th><th class="num" title="Actual listing price − GMP-expected price">GMP vs actual</th><th class="num">1 lot</th><th class="num">Investment (1 lot)</th><th class="num" title="Profit/loss on one lot if sold at the listing price">P/L at listing (1 lot)</th><th class="num" title="Latest price vs issue price, one lot">P/L now (1 lot)</th>';
      rows = list.map(l => {
        const gmpVs = l.gmpError === null ? '<span class="ipo-flat">—</span>'
          : Math.abs(l.gmpError) < 0.01 ? '<span class="ipo-flat">Exact</span>'
          : `${ipoSigned(l.gmpError, '', '₹')} <span class="ipo-flat" style="font-size:.85em">${l.gmpError > 0 ? 'better' : 'worse'}</span>`;
        const now = l.ltp !== null ? `${ipoRupee(l.ltp, 2)} <span style="font-size:.85em">${ipoSigned(l.ltpPct, '%')}</span>` : '—';
        return `<tr><td>${ipoNameCell(l)}</td><td>${escapeHTML(l.listDate || '—')}</td><td class="num">${ipoRupee(l.issuePrice, 2)}</td>` +
          `<td class="num">${ipoSigned(l.gmp, '', '₹')}${l.gmpPct !== null ? ` <span class="ipo-flat" style="font-size:.85em">(${l.gmpPct}%)</span>` : ''}</td>` +
          `<td class="num">${ipoRupee(l.estListing, 2)}</td>` +
          `<td class="num">${ipoRupee(l.listPrice, 2)} <span style="font-size:.85em">${ipoSigned(l.gainPct, '%')}</span></td>` +
          `<td class="num">${gmpVs}</td><td class="num">${lotCell(l)}</td><td class="num">${ipoRupee(l.investment)}</td>` +
          `<td class="num">${plCell(l.plPerLot)}</td><td class="num" title="Current price ${l.ltp ?? '—'}">${l.nowPlPerLot !== null && l.nowPlPerLot !== undefined ? plCell(l.nowPlPerLot) : now}</td></tr>`;
      });
    } else if (hasLots) {
      head = '<th>Company</th><th>Listed</th><th class="num">Subscribed</th><th class="num">Issue price</th><th class="num">Listing price</th><th class="num">Listing gain</th><th class="num">1 lot</th><th class="num">Investment (1 lot)</th><th class="num" title="Profit/loss on one lot if sold at the listing price">P/L at listing (1 lot)</th><th class="num">Price now</th><th class="num" title="Latest price vs issue price, one lot">P/L now (1 lot)</th>';
      rows = list.map(l => `<tr><td>${ipoNameCell(l)}</td><td>${escapeHTML(l.listDate || '—')}</td><td class="num">${escapeHTML(l.subscription || '—')}</td>` +
        `<td class="num">${ipoRupee(l.issuePrice, 2)}</td><td class="num">${ipoRupee(l.listPrice, 2)}</td><td class="num">${ipoSigned(l.gainPct, '%')}</td>` +
        `<td class="num">${lotCell(l)}</td><td class="num">${ipoRupee(l.investment)}</td><td class="num">${plCell(l.plPerLot)}</td>` +
        `<td class="num">${l.ltp !== null && l.ltp !== undefined ? `${ipoRupee(l.ltp, 2)} <span style="font-size:.85em">${ipoSigned(l.ltpPct, '%')}</span>` : '—'}</td>` +
        `<td class="num">${plCell(l.nowPlPerLot)}</td></tr>`);
    } else {
      head = '<th>Company</th><th>Listing date</th><th class="num">Issue price</th><th class="num">Listing price</th><th class="num">Gain</th><th class="num">Gain %</th>';
      rows = list.map(l => `<tr><td>${ipoNameCell(l)}</td><td>${escapeHTML(l.listDate || '—')}</td><td class="num">${ipoRupee(l.issuePrice, 2)}</td><td class="num">${ipoRupee(l.listPrice, 2)}</td><td class="num">${ipoSigned(l.gain, '', '₹')}</td><td class="num">${ipoSigned(l.gainPct, '%')}</td></tr>`);
    }
  } else if (!hasGmp) {
    const rating = i => i.rating ? `<span title="investorgain rating ${i.rating}/5">${'🔥'.repeat(i.rating)}</span>` : '<span class="ipo-flat">—</span>';
    const sorted = ipoState.tab === 'upcoming' ? list : [...list].sort((a, b) => ipoSubX(b) - ipoSubX(a));
    head = '<th>Company</th><th>Dates</th><th>Price</th><th class="num">1 lot</th><th class="num">Investment (1 lot)</th><th class="num">Issue size</th><th class="num">Subscribed</th><th>Rating</th><th>Allotment</th><th>Listing</th>';
    rows = sorted.map(g => `<tr><td>${ipoNameCell(g)}</td><td>${escapeHTML(g.dates || 'TBA')}</td><td>${escapeHTML(g.priceBand || 'TBA')}</td><td class="num">${lotCell(g)}</td><td class="num">${ipoRupee(g.minInvest)}</td><td class="num">${escapeHTML(g.issueSize || '—')}</td><td class="num">${escapeHTML(g.subscription || '—')}</td><td>${rating(g)}</td><td>${escapeHTML(g.allotmentDate || '—')}</td><td>${escapeHTML(g.listingDate || '—')}</td></tr>`);
  } else if (ipoState.tab === 'upcoming') {
    head = '<th>Company</th><th>Dates</th><th>Price band</th><th class="num">1 lot</th><th class="num">Investment (1 lot)</th><th class="num">GMP</th><th class="num" title="GMP × lot">Est. P/L (1 lot)</th><th>Listing</th>';
    rows = list.map(u => `<tr><td>${ipoNameCell(u)}</td><td>${escapeHTML(u.dates || 'TBA')}</td><td>${escapeHTML(u.priceBand || 'TBA')}</td><td class="num">${lotCell(u)}</td><td class="num">${ipoRupee(u.minInvest)}</td><td class="num">${u.gmp !== null && u.gmp !== undefined ? ipoSigned(u.gmp, '', '₹') + (u.gmpPct !== null ? ` <span class="ipo-flat">(${u.gmpPct}%)</span>` : '') : '<span class="ipo-flat">Not yet</span>'}</td><td class="num">${plCell(lotPL(u))}</td><td>${escapeHTML(u.listingDate || '—')}</td></tr>`);
  } else {
    const trendIcon = t => t === 'up' ? '<span class="ipo-pos">▲</span>' : t === 'down' ? '<span class="ipo-neg">▼</span>' : '<span class="ipo-flat">▬</span>';
    const rangeCell = g => g.gmpLow != null && g.gmpHigh != null
      ? `<span class="ipo-flat" title="GMP day low / high">₹${g.gmpLow}–${g.gmpHigh}</span>`
      : trendIcon(g.trend);
    head = '<th>Company</th><th>Dates</th><th>Price</th><th class="num">1 lot</th><th class="num">Investment (1 lot)</th><th class="num">GMP</th><th class="num">GMP %</th><th>Range</th><th class="num">Est. listing</th><th class="num" title="GMP × lot: expected profit/loss on one lot at listing">Est. P/L (1 lot)</th><th class="num">Subscribed</th><th>Allotment</th><th>Listing</th>';
    rows = [...list].sort((a, b) => (b.gmpPct ?? -1e9) - (a.gmpPct ?? -1e9)).map(g => `<tr><td>${ipoNameCell(g)}</td><td>${escapeHTML(g.dates || 'TBA')}</td><td>${escapeHTML(g.priceBand || 'TBA')}</td><td class="num">${lotCell(g)}</td><td class="num">${ipoRupee(g.minInvest)}</td><td class="num">${ipoSigned(g.gmp, '', '₹')}</td><td class="num">${ipoSigned(g.gmpPct, '%')}</td><td>${rangeCell(g)}</td><td class="num">${ipoRupee(g.estListing, 2)}</td><td class="num">${plCell(lotPL(g))}</td><td class="num">${escapeHTML(g.subscription || '—')}</td><td>${escapeHTML(g.allotmentDate || '—')}</td><td>${escapeHTML(g.listingDate || '—')}</td></tr>`);
  }
  body.innerHTML = `<table class="ipo-table"><thead><tr>${head}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  const labels = [...body.querySelectorAll('thead th')].map(th => th.textContent.trim());
  body.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { td.dataset.label = labels[i] || ''; }));
}

document.addEventListener('DOMContentLoaded', () => {
  const cached = JSON.parse(localStorage.getItem('ipo-cache') || 'null');
  if (cached) { ipoState.data = cached; renderIpo(); }
  loadIpoData();
  // GMP moves a few times a day; refresh every 10 min while the tab is visible
  setInterval(() => { if (!document.hidden) loadIpoData(); }, 10 * 60 * 1000);
});

// ═══════════════════════════════════════════
// SIP CALCULATOR
// ═══════════════════════════════════════════
function calcSIP() {
  const p = parseFloat(document.getElementById('sip-amt').value) || 0;
  const r = parseFloat(document.getElementById('sip-ret').value) || 0;
  const y = parseFloat(document.getElementById('sip-yr').value) || 0;

  document.getElementById('sip-amt-val').innerText = '₹' + p.toLocaleString('en-IN');
  document.getElementById('sip-ret-val').innerText = r + '%';
  document.getElementById('sip-yr-val').innerText = y + ' Yrs';

  const n = y * 12;
  let fv = 0;
  const invested = p * n;

  if (r === 0) {
    fv = invested;
  } else {
    const i = (r / 100) / 12;
    // Future Value = P × ({[1 + i]^n - 1} / i) × (1 + i)
    fv = p * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
  }
  const gains = fv - invested;

  document.getElementById('sip-total').innerText = '₹' + Math.round(fv).toLocaleString('en-IN');
  document.getElementById('sip-invested').innerText = '₹' + Math.round(invested).toLocaleString('en-IN');
  document.getElementById('sip-gains').innerText = '₹' + Math.round(gains).toLocaleString('en-IN');
}

// ═══════════════════════════════════════════
// PORTFOLIO TRACKER
// ═══════════════════════════════════════════
let portfolio = JSON.parse(localStorage.getItem('market-portfolio')) || [];

function savePortfolio() {
  localStorage.setItem('market-portfolio', JSON.stringify(portfolio));
}

function addPfItem() {
  let sym = document.getElementById('pf-sym').value.toUpperCase().trim();
  const qty = parseFloat(document.getElementById('pf-qty').value);
  const price = parseFloat(document.getElementById('pf-price').value);

  if (!sym || !qty || isNaN(qty) || !price || isNaN(price)) {
    alert('Please fill all fields with valid numbers (Symbol, Qty, Price)');
    return;
  }

  // Automatically append .NS (NSE) if user didn't specify an exchange suffix
  if (!sym.includes('.') && !sym.startsWith('^')) {
    sym += '.NS';
  }

  portfolio.push({ symbol: sym, qty: qty, price: price });
  savePortfolio();
  
  document.getElementById('pf-sym').value = '';
  document.getElementById('pf-qty').value = '';
  document.getElementById('pf-price').value = '';
  
  loadPortfolio();
}

function deletePfItem(index) {
  portfolio.splice(index, 1);
  savePortfolio();
  loadPortfolio();
}

async function loadPortfolio(silent = false) {
  const tbody = document.getElementById('pf-tbody');
  if (!tbody) return;
  if (portfolio.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">Add stocks to track portfolio</td></tr>';
    return;
  }

  if (!silent) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--cyan)">Fetching live prices...</td></tr>';
  }

  try {
    const symbols = [...new Set(portfolio.map(p => p.symbol))];
    const quoteData = await apiJSON('/api/quotes?symbols=' + encodeURIComponent(symbols.join(',')));
    const quotes = {};
    
    if (quoteData && quoteData.result) {
      quoteData.result.forEach(q => {
        const parsed = parseSparkItem(q);
        if (parsed && parsed.price) {
          quotes[parsed.sym || q.symbol] = parsed.price;
        } else if (q.regularMarketPrice != null) {
          quotes[q.symbol] = q.regularMarketPrice;
        }
      });
    }

    let html = '';
    let totalInvested = 0;
    let totalCurrent = 0;

    portfolio.forEach((item, i) => {
      const ltp = quotes[item.symbol] || item.price;
      const invested = item.qty * item.price;
      const current = item.qty * ltp;
      const pnl = current - invested;
      const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;
      
      totalInvested += invested;
      totalCurrent += current;

      const pnlColor = pnl >= 0 ? 'var(--green)' : 'var(--red)';
      const sign = pnl >= 0 ? '+' : '';

      html += `
        <tr>
          <td style="font-weight:bold;color:var(--text)">${escapeHTML(item.symbol)}</td>
          <td>${item.qty}</td>
          <td>₹${item.price.toFixed(2)}</td>
          <td>₹${ltp.toFixed(2)}</td>
          <td style="color:${pnlColor}">
            ${sign}₹${Math.round(pnl).toLocaleString('en-IN')}<br>
            <span style="font-size:11px">(${sign}${pnlPct.toFixed(2)}%)</span>
          </td>
          <td class="pf-del" onclick="deletePfItem(${i})" title="Delete">✕</td>
        </tr>
      `;
    });

    const totalPnl = totalCurrent - totalInvested;
    const totalPct = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;
    const tColor = totalPnl >= 0 ? 'var(--green)' : 'var(--red)';
    const tSign = totalPnl >= 0 ? '+' : '';

    html += `
      <tr style="background:rgba(255,255,255,0.05)">
        <td colspan="4" style="font-weight:bold;color:var(--cyan)">TOTAL P&L</td>
        <td colspan="2" style="font-weight:bold;color:${tColor}">${tSign}₹${Math.round(totalPnl).toLocaleString('en-IN')} (${tSign}${totalPct.toFixed(2)}%)</td>
      </tr>
    `;

    tbody.innerHTML = html;
  } catch (e) {
    if (!silent) {
      tbody.innerHTML = `<tr><td colspan="6" style="color:var(--red)">Failed to fetch live prices. Please check symbols.</td></tr>`;
    }
  }
}

// Safe Markdown subset for chat replies: escape first, then headings, lists, bold/italic, paragraphs
function renderChatMarkdown(text) {
  const inline = t => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
  const lines = escapeHTML(String(text)).split(/\r?\n/);
  let html = '', list = null;
  const close = () => { if (list) { html += `</${list}>`; list = null; } };
  lines.forEach(raw => {
    const line = raw.trim();
    let m;
    if (!line) { close(); return; }
    if ((m = /^#{1,6}\s+(.*)$/.exec(line))) { close(); html += `<div class="cm-h">${inline(m[1])}</div>`; return; }
    if ((m = /^[-*•]\s+(.*)$/.exec(line))) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += `<li>${inline(m[1])}</li>`; return; }
    if ((m = /^\d+[.)]\s+(.*)$/.exec(line))) { if (list !== 'ol') { close(); html += '<ol>'; list = 'ol'; } html += `<li>${inline(m[1])}</li>`; return; }
    close();
    html += `<p>${inline(line)}</p>`;
  });
  close();
  return html;
}

// What the page currently shows, so the chat answers with the same numbers (sent as data, not instructions)
function buildChatContext() {
  const r = (n, d = 2) => n == null || isNaN(n) ? null : Math.round(n * 10 ** d) / 10 ** d;
  const ctx = {
    asOfIST: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    marketStatus: document.getElementById('mkt-status')?.textContent.trim() || null
  };
  ctx.prices = {};
  SNAPSHOT.forEach(c => {
    const q = latestQuotes[c.sym];
    if (q) ctx.prices[c.name] = { price: r(q.price), changePct: r(q.pct), dayLow: r(q.low), dayHigh: r(q.high), source: q.source, unverified: !!q.conflict || undefined };
  });
  const b = latestQuotes['NSE:N500'];
  if (b && b.adv != null) ctx.nifty500Breadth = { advancing: b.adv, declining: b.dec, unchanged: b.unch };
  const idx = globalsList.filter(g => g.country === 'SECTOR' && latestQuotes[g.sym]).map(g => [g.name, r(latestQuotes[g.sym].pct)]);
  if (idx.length) ctx.indicesChangePct = Object.fromEntries(idx);
  const lv = a => a && {
    current: r(a.current), dayPct: r(a.dayPct), bias: a.bias, bullSignals: a.bull, bearSignals: a.bear,
    rsi14: r(a.rsi, 1), atr14: r(a.atr), rangeLow: r(a.downside, 0), rangeHigh: r(a.upside, 0),
    pivot: r(a.pivots.p, 0), r1: r(a.pivots.r1, 0), r2: r(a.pivots.r2, 0), s1: r(a.pivots.s1, 0), s2: r(a.pivots.s2, 0),
    sma20: r(a.sma20, 0), sma50: r(a.sma50, 0), rangeHeldPct60d: a.hitRate?.pct, levelsFor: a.levelsFor === 'today' ? 'today' : 'next session', basedOnCandle: a.basedOn
  };
  const d = lastForecastData;
  if (d) {
    ctx.levels = { 'NIFTY 50': lv(d.nifty), SENSEX: lv(d.sensex), GOLD: lv(d.gold), 'CRUDE OIL': lv(d.crude), 'USD/INR': lv(d.usdinr) };
    ctx.sentimentScore = d.sentiment_score;
    ctx.headlines = (d.news || []).slice(0, 8).map(n => `${n.publisher}: ${n.title}`);
  }
  if (ipoState.data) {
    const g = ipoGroups(ipoState.data);
    ctx.ipoOpen = g.open.slice(0, 10).map(i => ({ name: i.name, segment: i.segment, price: i.priceHigh, gmp: i.gmp, gmpPct: i.gmpPct, closes: i.closeDate, subscribedX: i.subscription }));
    ctx.ipoRecentListings = g.listed.slice(0, 8).map(l => ({ name: l.name, listed: l.listDate, issuePrice: l.issuePrice, gmpPct: l.gmpPct, listingGainPct: l.gainPct }));
  }
  if (portfolioSummary) ctx.portfolioSummary = portfolioSummary;
  return ctx;
}

// ═══════════════════════════════════════════
// PORTFOLIO SUMMARY — calculated in the browser; no recommendations
// ═══════════════════════════════════════════
let portfolioSummary = null;
const sectorCache = JSON.parse(localStorage.getItem('mo-sector-cache') || '{}');

async function sectorOf(sym) {
  if (sectorCache[sym] !== undefined) return sectorCache[sym];
  try {
    const res = await apiJSON(`/api/search?q=${encodeURIComponent(sym)}`);
    const q = (res.quotes || []).find(x => x.symbol === sym) || (res.quotes || [])[0];
    sectorCache[sym] = q?.sectorDisp || q?.sector || (q?.quoteType === 'ETF' ? 'ETF' : null);
  } catch { return null; }
  localStorage.setItem('mo-sector-cache', JSON.stringify(sectorCache));
  return sectorCache[sym];
}

async function analyzePortfolio() {
  const box = document.getElementById('pf-summary');
  if (!portfolio.length) {
    box.innerHTML = '<div class="pf-note">Add at least one holding to see a summary.</div>';
    return;
  }
  box.innerHTML = '<div class="pf-note">Calculating…</div>';
  let ltp = {};
  try {
    const syms = [...new Set(portfolio.map(p => p.symbol))];
    const qd = await apiJSON('/api/quotes?symbols=' + encodeURIComponent(syms.join(',')));
    (qd.result || []).forEach(q => { const x = parseSparkItem(q); if (x && x.price) ltp[x.sym || q.symbol] = x.price; });
  } catch { /* fall back to buy prices */ }

  // merge duplicate symbols
  const bySym = {};
  portfolio.forEach(p => {
    const h = bySym[p.symbol] || (bySym[p.symbol] = { symbol: p.symbol, qty: 0, cost: 0 });
    h.qty += p.qty; h.cost += p.qty * p.price;
  });
  const rows = Object.values(bySym).map(h => {
    const price = ltp[h.symbol];
    const value = h.qty * (price || h.cost / h.qty);
    return { ...h, live: !!price, value, pnl: value - h.cost, pnlPct: h.cost ? ((value - h.cost) / h.cost) * 100 : 0 };
  });
  const sectors = await Promise.all(rows.map(x => sectorOf(x.symbol)));
  rows.forEach((x, i) => { x.sector = sectors[i] || 'Unknown'; });

  const total = rows.reduce((a, x) => a + x.value, 0);
  const cost = rows.reduce((a, x) => a + x.cost, 0);
  rows.forEach(x => { x.weight = total ? (x.value / total) * 100 : 0; });
  rows.sort((a, b) => b.weight - a.weight);
  const secW = {};
  rows.forEach(x => { secW[x.sector] = (secW[x.sector] || 0) + x.weight; });
  const secList = Object.entries(secW).sort((a, b) => b[1] - a[1]);
  const top = rows[0];
  const top3 = rows.slice(0, 3).reduce((a, x) => a + x.weight, 0);

  const facts = [];
  if (top.weight >= 40) facts.push(`One holding (${top.symbol}) is ${top.weight.toFixed(0)}% of the portfolio.`);
  if (secList[0] && secList[0][1] >= 50 && secList[0][0] !== 'Unknown') facts.push(`${secList[0][0]} is ${secList[0][1].toFixed(0)}% of the portfolio.`);
  if (rows.length < 5) facts.push(`The portfolio has ${rows.length} stock${rows.length > 1 ? 's' : ''}.`);
  if (rows.some(x => !x.live)) facts.push('Some prices could not be loaded; their buy price is used.');

  portfolioSummary = {
    holdings: rows.length, investedINR: Math.round(cost), valueINR: Math.round(total), pnlPct: cost ? +(((total - cost) / cost) * 100).toFixed(2) : 0,
    largestHolding: { symbol: top.symbol, weightPct: +top.weight.toFixed(1) }, top3WeightPct: +top3.toFixed(1),
    sectorWeightsPct: Object.fromEntries(secList.map(([k, v]) => [k, +v.toFixed(1)]))
  };

  const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const pnl = total - cost;
  box.innerHTML = `
    <div class="pf-sum-grid">
      <div><span>Invested</span><b>${inr(cost)}</b></div>
      <div><span>Current value</span><b>${inr(total)}</b></div>
      <div><span>P&amp;L</span><b class="${pnl >= 0 ? 'val-up' : 'val-dn'}">${pnl >= 0 ? '+' : '−'}${inr(Math.abs(pnl))} (${portfolioSummary.pnlPct >= 0 ? '+' : ''}${portfolioSummary.pnlPct}%)</b></div>
      <div><span>Largest / top 3</span><b>${top.weight.toFixed(0)}% / ${top3.toFixed(0)}%</b></div>
    </div>
    <div class="pf-sum-label">Weight by stock</div>
    ${rows.map(x => `<div class="pf-bar"><span class="pf-bar-name">${escapeHTML(x.symbol.replace(/\.(NS|BO)$/, ''))}</span><span class="pf-bar-track"><span style="width:${x.weight.toFixed(1)}%"></span></span><span class="pf-bar-val">${x.weight.toFixed(1)}%</span></div>`).join('')}
    <div class="pf-sum-label">Weight by sector</div>
    ${secList.map(([k, v]) => `<div class="pf-bar"><span class="pf-bar-name">${escapeHTML(k)}</span><span class="pf-bar-track"><span style="width:${v.toFixed(1)}%"></span></span><span class="pf-bar-val">${v.toFixed(1)}%</span></div>`).join('')}
    ${facts.length ? `<div class="pf-facts">${facts.map(f => `<div>• ${escapeHTML(f)}</div>`).join('')}</div>` : ''}
    <button class="pf-explain-btn" onclick="explainPortfolio()">Ask the assistant what these numbers mean</button>
    <div class="pf-note">Calculated in your browser from your entries. Educational only, not investment advice.</div>`;
}

function explainPortfolio() {
  const w = document.getElementById('chat-window');
  if (!w.classList.contains('show')) toggleChat();
  usePrompt('Explain what my portfolio summary numbers mean (weights, concentration, sector mix) in general terms.');
}

function generateChatChips() {
  const tips = [
    'What do the Nifty R1 and S1 levels mean?',
    'Explain RSI',
    'What is ATR and how is the range calculated?',
    'What is IPO GMP?',
    'How do IPO lot sizes work?',
    'Explain market breadth',
    'What does India VIX measure?',
    'Why are global markets affecting Nifty today?',
    'What is a moving average crossover?',
    'Explain the sentiment score'
  ];

  const shuffled = tips.sort(() => 0.5 - Math.random());
  const selected = shuffled.slice(0, 4);

  const container = document.getElementById('chat-prompt-chips');
  if (container) {
    container.innerHTML = selected.map(text =>
      `<button class="chat-chip" data-q="${escapeHTML(text)}" onclick="usePrompt(this.dataset.q)">${escapeHTML(text)}</button>`
    ).join('');
  }
}

// Initialize widgets on load
window.addEventListener('DOMContentLoaded', () => {
  calcSIP();
  loadPortfolio();
  generateChatChips();
});
