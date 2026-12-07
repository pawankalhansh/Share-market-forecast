// Shared market-news reader: used by the Cloudflare Worker (/api/news) and by the page as a fallback.
// Indian market headlines from publishers' public RSS feeds. RSS exists so headlines can be shown elsewhere;
// we only show the headline, publisher and time, and link to the publisher's own article.
// (Angel One and Groww publish no RSS feed; Moneycontrol's market feed has not been updated since 2024;
// Business Standard's feed refuses automated requests.)

export const NEWS_FEEDS = [
  { name: 'Economic Times', url: 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms' },
  { name: 'Livemint', url: 'https://www.livemint.com/rss/markets' },
  { name: 'BusinessLine', url: 'https://www.thehindubusinessline.com/markets/feeder/default.rss' },
  { name: 'CNBC-TV18', url: 'https://www.cnbctv18.com/commonfeeds/v1/cne/rss/market.xml' }
];

function decode(text) {
  return String(text || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function tag(block, name) {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(block);
  return m ? decode(m[1]) : '';
}

// RSS 2.0 → [{ title, publisher, link, time }]  (time = unix seconds or null)
export function parseRss(xml, publisher) {
  const out = [];
  for (const block of String(xml || '').match(/<item[\s>][\s\S]*?<\/item>/gi) || []) {
    const title = tag(block, 'title');
    let link = tag(block, 'link') || tag(block, 'guid');
    if (!title || !/^https:\/\//.test(link)) continue;
    const when = Date.parse(tag(block, 'pubDate') || tag(block, 'dc:date') || '');
    out.push({ title, publisher, link, time: Number.isFinite(when) ? Math.round(when / 1000) : null });
  }
  return out;
}

// Merge several feeds: newest first, drop near-duplicate headlines and anything older than maxAgeHours
export function mergeNews(lists, { limit = 18, maxAgeHours = 48 } = {}) {
  const now = Date.now() / 1000;
  const seen = new Set();
  const key = t => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(w => w.length > 3).slice(0, 6).join(' ');
  return lists.flat()
    .filter(n => !n.time || now - n.time < maxAgeHours * 3600)
    .sort((a, b) => (b.time || 0) - (a.time || 0))
    .filter(n => { const k = key(n.title); if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, limit);
}
