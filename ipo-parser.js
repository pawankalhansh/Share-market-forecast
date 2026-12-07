// Shared IPO parser: used by the Cloudflare Worker (backend/worker.js) and by the
// page itself as a fallback when the Worker can't be reached.
// Source: ipowatch.in public pages (allowed by its robots.txt). GMP is unofficial.

export const IPO_SOURCE = 'https://ipowatch.in';
export const IPO_PAGES = {
  gmp: `${IPO_SOURCE}/ipo-grey-market-premium-latest-ipo-gmp/`,
  upcoming: `${IPO_SOURCE}/upcoming-ipo-list/`,
  sme: `${IPO_SOURCE}/upcoming-sme-ipo-list/`
};

function decodeEntities(text) {
  return text
    .replace(/<!--.*?-->/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function cellText(html) {
  return decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

// Returns [{ headers: [...], rows: [{ cells: [...], href }] }]
function parseHtmlTables(html) {
  const tables = [];
  for (const table of html.match(/<table[\s\S]*?<\/table>/gi) || []) {
    const rows = table.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    if (rows.length < 2) continue;
    const cellsOf = row => (row.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) || []).map(cellText);
    const headers = cellsOf(rows[0]).map(h => h.toLowerCase());
    const body = rows.slice(1).map(row => {
      const href = (row.match(/href="([^"]+)"/i) || [])[1] || '';
      return { cells: cellsOf(row), href: href.startsWith('/') ? IPO_SOURCE + href : href };
    }).filter(r => r.cells.length >= 3 && r.cells[0]);
    tables.push({ headers, rows: body });
  }
  return tables;
}

function num(text) {
  if (!text) return null;
  const m = String(text).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

function signedNum(text) {
  const n = num(text);
  if (n === null) return null;
  return /^\s*-/.test(text) && n > 0 ? -n : n;
}

function priceBand(text) {
  const nums = (String(text || '').replace(/,/g, '').match(/\d+(\.\d+)?/g) || []).map(Number);
  if (!nums.length) return { low: null, high: null };
  return { low: Math.min(...nums), high: Math.max(...nums) };
}

function col(headers, ...names) {
  return headers.findIndex(h => names.some(n => h.includes(n)));
}

function normName(name) {
  return String(name || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\b(ltd|limited|ipo|india)\b/g, '').replace(/[^a-z0-9]/g, '');
}

function segmentOf(type) {
  const t = String(type || '').toLowerCase();
  return /sme|emerge/.test(t) ? 'SME' : 'Mainboard';
}

export function buildIpoData(pages) {
  const gmpTables = parseHtmlTables(pages.gmp || '');
  const upTables = parseHtmlTables(pages.upcoming || '');
  const smeTables = parseHtmlTables(pages.sme || '');

  const gmpTable = gmpTables.find(t => col(t.headers, 'gmp') > -1);
  const listTable = gmpTables.find(t => col(t.headers, 'list price', 'listing price') > -1);

  const gmp = [];
  if (gmpTable) {
    const h = gmpTable.headers;
    const i = {
      name: col(h, 'ipo name', 'company', 'name'), gmp: col(h, 'gmp'), trend: col(h, 'trend'),
      band: col(h, 'price'), pct: col(h, '%', 'change'), date: col(h, 'date'), type: col(h, 'type'),
      status: col(h, 'status'), updated: col(h, 'updated')
    };
    for (const r of gmpTable.rows) {
      const c = r.cells;
      const band = priceBand(c[i.band]);
      const g = signedNum(c[i.gmp]);
      gmp.push({
        name: c[i.name],
        url: r.href,
        gmp: g,
        gmpPct: signedNum(c[i.pct]),
        trend: ({ '↑': 'up', '↓': 'down' })[c[i.trend]] || 'flat',
        priceBand: c[i.band] || 'TBA',
        priceHigh: band.high,
        estListing: band.high !== null && g !== null ? Math.round((band.high + g) * 100) / 100 : null,
        dates: c[i.date] || 'TBA',
        type: c[i.type] || '',
        segment: segmentOf(c[i.type]),
        status: c[i.status] || '',
        updated: c[i.updated] || ''
      });
    }
  }

  const gmpByName = new Map(gmp.map(g => [normName(g.name), g]));
  const smeNames = new Set();
  for (const t of smeTables) for (const r of t.rows) smeNames.add(normName(r.cells[0]));

  const upcoming = [];
  const seen = new Set();
  for (const t of [...upTables, ...smeTables]) {
    const h = t.headers;
    if (col(h, 'lot') < 0) continue;
    const i = { name: col(h, 'company', 'name'), date: col(h, 'date'), band: col(h, 'price'), lot: col(h, 'lot'), sub: col(h, 'subscription'), status: col(h, 'status') };
    for (const r of t.rows) {
      const c = r.cells;
      const key = normName(c[i.name]);
      if (seen.has(key)) continue;
      seen.add(key);
      const band = priceBand(c[i.band]);
      const lot = num(c[i.lot]) || null;
      const g = gmpByName.get(key);
      upcoming.push({
        name: c[i.name],
        url: r.href,
        dates: c[i.date] || 'TBA',
        priceBand: c[i.band] || 'TBA',
        priceHigh: band.high,
        lot,
        // the source's lot column is unreliable for some issues (e.g. "1"), so only trust real share lots
        minInvest: lot >= 10 && band.high ? Math.round(lot * band.high) : null,
        subscription: c[i.sub] && c[i.sub] !== '—' ? c[i.sub] : null,
        status: c[i.status] || 'Upcoming',
        segment: smeNames.has(key) ? 'SME' : 'Mainboard',
        gmp: g ? g.gmp : null,
        gmpPct: g ? g.gmpPct : null
      });
    }
  }

  const listings = [];
  if (listTable) {
    const h = listTable.headers;
    const i = { name: col(h, 'company', 'name'), date: col(h, 'list date', 'date'), issue: col(h, 'issue'), list: col(h, 'list price', 'listing price'), gain: col(h, 'gain'), ret: col(h, 'return', '%') };
    for (const r of listTable.rows) {
      const c = r.cells;
      listings.push({
        name: c[i.name], url: r.href, listDate: c[i.date],
        issuePrice: num(c[i.issue]), listPrice: num(c[i.list]),
        gain: signedNum(c[i.gain]), gainPct: signedNum(c[i.ret])
      });
    }
  }

  return { gmp, upcoming, listings };
}
