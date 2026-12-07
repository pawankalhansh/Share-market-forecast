import { IPO_PAGES, buildIpoData, parseInvestorgainListed, lotFromDetailPage, LISTED_LIMIT } from '../ipo-parser.js';
import { NSE_ALL_INDICES, nseToSpark, GOOGLE_SENSEX_URL, googleSensexToSpark } from '../nse-indices.js';
import { NEWS_FEEDS, parseRss, mergeNews } from '../news-feeds.js';

const YAHOO_SPARK_URL = 'https://query1.finance.yahoo.com/v7/finance/spark';
const YAHOO_SEARCH_URL = 'https://query2.finance.yahoo.com/v1/finance/search';
const GEMINI_MODEL = 'gemini-2.5-flash';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400'
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0'
    }
  });
}

async function fetchJSON(url) {
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      'Accept': 'application/json',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache'
    },
    cf: {
      cacheTtl: 0,
      cacheEverything: false
    }
  });

  if (!response.ok) {
    throw new Error(`Upstream request failed: ${response.status}`);
  }

  return response.json();
}

function sanitizeSymbols(value) {
  return value
    .split(',')
    .map(symbol => symbol.trim())
    .filter(Boolean)
    .filter(symbol => /^[A-Z0-9.^=_-]+$/i.test(symbol))
    .slice(0, 30);
}

async function getQuotes(symbols) {
  const baseUrls = [
    'https://query1.finance.yahoo.com/v7/finance/spark',
    'https://query2.finance.yahoo.com/v7/finance/spark'
  ];
  let lastError = null;

  for (const baseUrl of baseUrls) {
    try {
      const url = new URL(baseUrl);
      url.searchParams.set('symbols', symbols.join(','));
      url.searchParams.set('range', '1d');
      url.searchParams.set('interval', '1m');
      url.searchParams.set('_nocache', String(Date.now()));
      const data = await fetchJSON(url.toString());
      if (data && data.spark && Array.isArray(data.spark.result)) {
        return data.spark.result;
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Failed to retrieve spark quotes from all upstreams');
}

async function searchYahoo(query, count = 5) {
  const url = new URL(YAHOO_SEARCH_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('quotesCount', String(count));
  url.searchParams.set('newsCount', '0');
  return fetchJSON(url.toString());
}

async function getMarketContext(query) {
  const search = await searchYahoo(query, 1);
  const quote = search.quotes?.[0];
  if (!quote?.symbol) return 'No live quote found for this query.';

  const chartUrl = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(quote.symbol)}`);
  chartUrl.searchParams.set('range', '1d');
  chartUrl.searchParams.set('interval', '1d');
  const chart = await fetchJSON(chartUrl.toString());
  const meta = chart.chart?.result?.[0]?.meta;
  if (!meta) return `Symbol found: ${quote.symbol}. Live quote metadata unavailable.`;

  return [
    `Symbol: ${quote.symbol}`,
    `Name: ${quote.shortname || quote.longname || quote.symbol}`,
    `Exchange: ${meta.exchangeName || quote.exchange || 'Unknown'}`,
    `Currency: ${meta.currency || 'Unknown'}`,
    `Live Price: ${meta.regularMarketPrice ?? 'Unavailable'}`,
    `Previous Close: ${meta.chartPreviousClose ?? meta.previousClose ?? 'Unavailable'}`
  ].join('\n');
}

function toGeminiContents(messages) {
  return messages
    .filter(item => item && typeof item.content === 'string' && item.content.trim())
    .slice(-12)
    .map(item => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.content.slice(0, 4000) }]
    }));
}

async function handleChat(request, env) {
  if (!env.GEMINI_API_KEY) {
    return jsonResponse({
      error: 'GEMINI_API_KEY is not configured on the backend.'
    }, 503);
  }

  const body = await request.json().catch(() => ({}));
  const messages = Array.isArray(body.messages) ? body.messages : [];
  const lastUser = [...messages].reverse().find(item => item.role === 'user')?.content || '';
  const marketContext = lastUser ? await getMarketContext(lastUser).catch(() => 'Live quote lookup failed.') : '';

  const lang = body.lang || 'en';
  
  const systemText = [
    'You are Market Oracle AI, a careful Indian stock market assistant.',
    lang === 'hi' ? 'Reply in clear Hinglish.' : 'Reply in professional English.',
    'Do not present educational forecasts as guaranteed returns.',
    'Use the market context when it is relevant, and say when data is unavailable.',
    'Always end with a short educational disclaimer.'
  ].join(' ');

  const contents = toGeminiContents(messages);
  if (marketContext) {
    contents.push({
      role: 'user',
      parts: [{ text: `Live market context for the latest user query:\n${marketContext}` }]
    });
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${env.GEMINI_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemText }] },
        contents,
        generationConfig: {
          maxOutputTokens: 1200,
          temperature: 0.55
        }
      })
    }
  );

  const data = await response.json();
  if (!response.ok || data.error) {
    return jsonResponse({
      error: data.error?.message || `Gemini request failed: ${response.status}`
    }, 502);
  }

  return jsonResponse({
    reply: data.candidates?.[0]?.content?.parts?.[0]?.text || 'Sorry, answer generate nahi ho paya.',
    marketContext
  });
}

// ═══════════════════════════════════════════
// OFFICIAL NSE INDEX VALUES
// Yahoo sometimes serves stale or mismatched values for Indian indices (e.g. INDIA VIX stuck at the previous
// close). NSE's public allIndices feed is the source of truth; results are returned in the same shape as the
// Yahoo spark items so the frontend can overlay them. Edge-cached for 30s to keep load on NSE minimal.
// ═══════════════════════════════════════════
async function handleIndiaIndices() {
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36';
  const [nse, sensex] = await Promise.all([
    fetch(NSE_ALL_INDICES, { headers: { 'User-Agent': UA, 'Accept': 'application/json' }, cf: { cacheTtl: 30, cacheEverything: true } })
      .then(r => r.ok ? r.json() : null).catch(() => null),
    // Official Sensex value (Yahoo can show BSE's VWAP after the close); edge-cached 30s
    fetch(GOOGLE_SENSEX_URL, { headers: { 'User-Agent': UA, 'Accept': 'text/html', 'Accept-Language': 'en' }, cf: { cacheTtl: 30, cacheEverything: true } })
      .then(r => r.ok ? r.text() : '').then(googleSensexToSpark).catch(() => null)
  ]);
  const result = [...(nse ? nseToSpark(nse) : []), ...(sensex ? [sensex] : [])];
  if (!result.length) return jsonResponse({ error: 'NSE and Sensex sources unavailable' }, 502);
  return jsonResponse({ result, source: 'nse+google', timestamp: nse?.timestamp || null });
}

// ═══════════════════════════════════════════
// DAILY HISTORY (for ATR / pivots / moving averages) and REAL NEWS
// ═══════════════════════════════════════════
const YAHOO_CHART_URL = 'https://query1.finance.yahoo.com/v8/finance/chart/';

async function getHistory(symbol, range) {
  const url = new URL(YAHOO_CHART_URL + encodeURIComponent(symbol));
  url.searchParams.set('range', range);
  url.searchParams.set('interval', '1d');
  const response = await fetch(url.toString(), {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36', 'Accept': 'application/json' },
    cf: { cacheTtl: 1800, cacheEverything: true }
  });
  if (!response.ok) throw new Error(`History request failed: ${response.status}`);
  const data = await response.json();
  const result = data.chart?.result?.[0];
  const q = result?.indicators?.quote?.[0];
  if (!result || !q) throw new Error('No history');
  const candles = [];
  (result.timestamp || []).forEach((t, i) => {
    if ([q.open[i], q.high[i], q.low[i], q.close[i]].some(v => v === null || v === undefined)) return;
    candles.push({ t, o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i] });
  });
  return { symbol, candles };
}

async function handleHistory(url) {
  const symbols = sanitizeSymbols(url.searchParams.get('symbols') || '').slice(0, 10);
  if (!symbols.length) return jsonResponse({ error: 'symbols query parameter is required.' }, 400);
  const range = ['3mo', '6mo', '1y'].includes(url.searchParams.get('range')) ? url.searchParams.get('range') : '6mo';
  const result = await Promise.all(symbols.map(s => getHistory(s, range).catch(() => ({ symbol: s, candles: [] }))));
  return jsonResponse({ result, source: 'yahoo-chart' });
}

async function handleNews(url) {
  const query = (url.searchParams.get('q') || 'nifty').trim().slice(0, 80);
  const searchNews = async q => {
    const search = new URL(YAHOO_SEARCH_URL);
    search.searchParams.set('q', q);
    search.searchParams.set('quotesCount', '0');
    search.searchParams.set('newsCount', '12');
    try {
      const data = await fetchJSON(search.toString());
      return (data.news || [])
        .filter(n => n.title && /^https:\/\//.test(n.link || ''))
        .map(n => ({ title: n.title, publisher: n.publisher || '', link: n.link, time: n.providerPublishTime || null }));
    } catch { return []; }
  };
  // Indian market headlines from publishers' RSS feeds (ET, Mint, BusinessLine, CNBC-TV18), edge-cached 5 min
  if (!url.searchParams.get('q')) {
    const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
    const lists = await Promise.all(NEWS_FEEDS.map(f =>
      fetch(f.url, { headers: { 'User-Agent': UA, 'Accept': 'application/rss+xml, application/xml, text/xml' }, cf: { cacheTtl: 300, cacheEverything: true } })
        .then(r => r.ok ? r.text() : '').then(x => parseRss(x, f.name)).catch(() => [])));
    const rss = mergeNews(lists);
    if (rss.length >= 6) return jsonResponse({ news: rss, source: 'rss' });
  }
  // Yahoo's search returns no news for long phrases; fall back to short market queries
  let news = await searchNews(query);
  if (!news.length) {
    const [a, b] = await Promise.all([searchNews('nifty'), searchNews('sensex')]);
    const seen = new Set();
    news = [...a, ...b].filter(n => !seen.has(n.link) && seen.add(n.link)).sort((x, y) => (y.time || 0) - (x.time || 0)).slice(0, 12);
  }
  return jsonResponse({ news, source: 'yahoo-search' });
}

// ═══════════════════════════════════════════
// IPO DASHBOARD — GMP, upcoming, open, latest listings
// Parsing lives in ../ipo-parser.js (shared with the frontend fallback).
// ═══════════════════════════════════════════
const IPO_CACHE_SECONDS = 600;

async function fetchText(url, cacheTtl = IPO_CACHE_SECONDS) {
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
      'Accept': 'text/html'
    },
    cf: { cacheTtl, cacheEverything: true }
  });
  if (!response.ok) throw new Error(`IPO source failed: ${response.status}`);
  return response.text();
}

async function handleIpo(request, ctx) {
  const cache = caches.default;
  const cacheKey = new Request('https://cache.internal/api/ipo/v3');
  const fresh = new URL(request.url).searchParams.get('fresh') === '1';
  if (!fresh) {
    const hit = await cache.match(cacheKey);
    if (hit) {
      const res = new Response(hit.body, hit);
      Object.entries(corsHeaders).forEach(([k, v]) => res.headers.set(k, v));
      return res;
    }
  }

  const entries = await Promise.all(Object.entries(IPO_PAGES).map(async ([key, url]) => {
    try { return [key, await fetchText(url)]; } catch { return [key, '']; }
  }));
  const pages = Object.fromEntries(entries);
  if (!pages.ig && !pages.gmp && !pages.upcoming) return jsonResponse({ error: 'IPO sources unavailable right now.' }, 502);

  // Lot size of recently listed IPOs comes from each IPO's own page; a lot never changes, so cache it for a day
  const listedUrls = parseInvestorgainListed(pages.listed).slice(0, LISTED_LIMIT).map(l => l.url).filter(Boolean);
  const lotEntries = await Promise.all(listedUrls.map(async url => {
    try { return [url, lotFromDetailPage(await fetchText(url, 86400))]; } catch { return [url, null]; }
  }));
  pages.lots = Object.fromEntries(lotEntries.filter(([, lot]) => lot));

  const data = { ...buildIpoData(pages), fetchedAt: new Date().toISOString() };
  const res = new Response(JSON.stringify(data), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${IPO_CACHE_SECONDS}` }
  });
  ctx?.waitUntil?.(cache.put(cacheKey, res.clone()));
  return res;
}

async function handleRequest(request, env, ctx) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '');

  if (path === '/api/health') {
    return jsonResponse({
      ok: true,
      service: 'market-oracle-api',
      time: new Date().toISOString()
    });
  }

  if (path === '/api/quotes') {
    const symbols = sanitizeSymbols(url.searchParams.get('symbols') || '');
    if (!symbols.length) return jsonResponse({ error: 'symbols query parameter is required.' }, 400);
    return jsonResponse({
      result: await getQuotes(symbols),
      source: 'yahoo-spark'
    });
  }

  if (path === '/api/search') {
    const query = (url.searchParams.get('q') || '').trim();
    if (!query) return jsonResponse({ error: 'q query parameter is required.' }, 400);
    return jsonResponse(await searchYahoo(query, 8));
  }

  if (path === '/api/india') {
    return handleIndiaIndices();
  }

  if (path === '/api/history') {
    return handleHistory(url);
  }

  if (path === '/api/news') {
    return handleNews(url);
  }

  if (path === '/api/ipo') {
    return handleIpo(request, ctx);
  }

  if (path === '/api/chat' && request.method === 'POST') {
    return handleChat(request, env);
  }

  return jsonResponse({ error: 'Not found' }, 404);
}

export default {
  async fetch(request, env, ctx) {
    try {
      return await handleRequest(request, env, ctx);
    } catch (error) {
      return jsonResponse({ error: error.message || 'Unexpected backend error.' }, 500);
    }
  }
};
