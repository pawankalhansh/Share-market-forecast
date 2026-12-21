// Shared IPO parser: used by the Cloudflare Worker (backend/worker.js) and by the
// page itself as a fallback when the Worker can't be reached.
// Sources: investorgain.com and ipowatch.in public pages (both allowed by their robots.txt). GMP is unofficial.

export const IPO_SOURCE = 'https://ipowatch.in';
export const IG_SOURCE = 'https://www.investorgain.com';
export const IPO_PAGES = {
  // investorgain: primary for GMP / open / upcoming / closed (correct lot sizes, subscription, allotment & listing dates)
  ig: `${IG_SOURCE}/report/ipo-gmp-live/331/`, // moved from /report/live-ipo-gmp/331/ in Dec 2026
  // investorgain GMP performance tracker: listed IPOs with last GMP vs actual listing price
  listed: `${IG_SOURCE}/report/ipo-gmp-performance-tracker/377/`,
  // IPOWatch: latest listings, and full fallback if investorgain is unavailable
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
function parseHtmlTables(html, base = IPO_SOURCE) {
  const tables = [];
  for (const table of html.match(/<table[\s\S]*?<\/table>/gi) || []) {
    const rows = table.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    if (rows.length < 2) continue;
    const rawOf = row => row.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) || [];
    const cellsOf = row => rawOf(row).map(cellText);
    const headers = cellsOf(rows[0]).map(h => h.toLowerCase());
    const body = rows.slice(1).map(row => {
      const href = (row.match(/href="([^"]+)"/i) || [])[1] || '';
      return { cells: cellsOf(row), raw: rawOf(row), href: href.startsWith('/') ? base + href : href };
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

// ── investorgain live GMP report ──────────────────────────────────────────
// Name cell: <a>Company</a> + badges like "IPO"/"NSE SME"/"BSE SME" and status "U" | "O" | "CT" | "C" | "ALLOTTED".
// GMP cell: "₹8.5 (4.75%) 8.50 ↓ / 8.50 ↑" (current, %, day low / high) or "₹-- (-%)" when not quoted.
// Since SEBI's GMP advisories (23 Nov and 16 Dec 2026) investorgain dropped the GMP column; it is optional here.
// Listed rows show "L@<price> (<gain>%)", with the price hidden behind Cloudflare's email obfuscation.
function igStatus(badges) {
  if (badges.includes('ALLOTTED')) return 'Allotted';
  if (badges.includes('LISTED')) return 'Listed';
  if (badges.includes('CT')) return 'Open';
  if (badges.includes('O')) return 'Open';
  if (badges.includes('C')) return 'Closed';
  if (badges.includes('U')) return 'Upcoming';
  return '';
}

export function parseInvestorgain(html) {
  const table = parseHtmlTables(html || '', IG_SOURCE).find(t => col(t.headers, 'name') > -1 && col(t.headers, 'lot') > -1 && col(t.headers, 'listing') > -1);
  if (!table) return [];
  const h = table.headers;
  const i = {
    name: col(h, 'name'), gmp: col(h, 'gmp'), sub: col(h, 'sub'), price: col(h, 'price'), size: col(h, 'ipo size', 'size'),
    lot: col(h, 'lot'), rating: col(h, 'rating'), open: col(h, 'open'), close: col(h, 'close'), boa: col(h, 'boa'), listing: col(h, 'listing'), updated: col(h, 'updated')
  };
  const firstDate = text => (String(text || '').match(/\d{1,2}-[A-Za-z]{3}/) || [''])[0];
  const out = [];
  for (const r of table.rows) {
    const raw = r.raw[i.name] || '';
    const badges = (raw.match(/<span[^>]*class="[^"]*badge[^"]*"[^>]*>[\s\S]*?<\/span>/gi) || []).map(b => cellText(b).toUpperCase());
    if (/data-cfemail|L@/.test(raw)) badges.push('LISTED');
    // Company name is the link text; if there is no link, drop the badge words from the cell text
    const linkText = cellText((raw.match(/<a[^>]*>([\s\S]*?)<\/a>/i) || [])[1] || '');
    const name = linkText || badges.reduce((t, b) => t.split(b).join(' '), cellText(raw)).replace(/\s+/g, ' ').trim();
    const status = igStatus(badges);
    if (!name || !status) continue; // skips repeated header rows inside the table
    const gmpText = i.gmp > -1 ? (r.cells[i.gmp] || '') : '';
    const quoted = gmpText !== '' && !/₹\s*--/.test(gmpText);
    const g = quoted ? signedNum((gmpText.match(/₹\s*(-?[\d.,]+)/) || [])[1]) : null;
    const pctM = gmpText.match(/\((-?[\d.]+)%\)/);
    const range = gmpText.match(/([\d.]+)\s*↓\s*\/\s*([\d.]+)\s*↑/);
    const price = num(r.cells[i.price]);
    const lot = num(r.cells[i.lot]);
    const sme = badges.some(b => /SME/i.test(b));
    const sub = r.cells[i.sub];
    out.push({
      name,
      url: r.href,
      gmp: g,
      gmpPct: quoted && pctM ? Number(pctM[1]) : null,
      gmpLow: range ? Number(range[1]) : null,
      gmpHigh: range ? Number(range[2]) : null,
      trend: 'flat',
      priceBand: price ? `₹${price}` : 'TBA',
      priceHigh: price,
      estListing: price && g !== null ? Math.round((price + g) * 100) / 100 : null,
      lot: lot || null,
      minInvest: lot && price ? Math.round(lot * price) : null,
      subscription: sub && sub !== '-' ? sub : null,
      issueSize: r.cells[i.size] || null,
      openDate: firstDate(r.cells[i.open]),
      closeDate: firstDate(r.cells[i.close]),
      dates: [firstDate(r.cells[i.open]), firstDate(r.cells[i.close])].filter(Boolean).join(' – ') || 'TBA',
      allotmentDate: firstDate(r.cells[i.boa]),
      listingDate: firstDate(r.cells[i.listing]),
      type: sme ? (badges.find(b => /SME/i.test(b)) || 'SME') : 'Mainboard',
      segment: sme ? 'SME' : 'Mainboard',
      status,
      rating: i.rating > -1 ? ((r.raw[i.rating] || '').match(/🔥|&#128293;|&#x1F525;/gi) || []).length : 0,
      closingToday: badges.includes('CT'),
      updated: r.cells[i.updated] || ''
    });
  }
  return out;
}

// ── investorgain GMP performance tracker (listed IPOs) ────────────────────
// Columns: IPO | SYMBOL | LISTING DT | SIZE | SUB | GMP | PRICE | EST PRICE | LISTING PRICE | LISTING DAY CLOSE | CLOSING PRICE (LTP)
// Price cells look like "₹192.00 (0.52%)".
export function parseInvestorgainListed(html) {
  const table = parseHtmlTables(html || '', IG_SOURCE).find(t => col(t.headers, 'listing price') > -1 && col(t.headers, 'ipo') > -1);
  if (!table) return [];
  const h = table.headers;
  const i = {
    name: col(h, 'ipo'), date: col(h, 'listing dt', 'listing date'), sub: col(h, 'sub'), gmp: col(h, 'gmp'),
    price: h.findIndex(x => x.startsWith('price')), est: col(h, 'est'), list: col(h, 'listing price'),
    close: col(h, 'listing day close'), ltp: col(h, 'ltp', 'closing price')
  };
  const pair = text => {
    const m = String(text || '').replace(/,/g, '').match(/₹\s*(-?[\d.]+)(?:\s*\((-?[\d.]+)%\))?/);
    return m ? { price: Number(m[1]), pct: m[2] !== undefined ? Number(m[2]) : null } : { price: null, pct: null };
  };
  const out = [];
  for (const r of table.rows) {
    const raw = r.raw[i.name] || '';
    const fullName = cellText((raw.match(/<a[^>]*>([\s\S]*?)<\/a>/i) || [])[1] || '');
    const name = fullName.replace(/\s+(NSE\s+|BSE\s+)?SME$/i, '').trim(); // segment is shown as a badge
    const issue = num(r.cells[i.price]);
    const listed = pair(r.cells[i.list]);
    if (!name || !issue || listed.price === null) continue;
    const g = i.gmp < 0 || /₹\s*--/.test(r.cells[i.gmp] || '') ? null : signedNum((String(r.cells[i.gmp] || '').match(/-?[\d.,]+/) || [])[0]);
    const dayClose = pair(r.cells[i.close]);
    const ltp = pair(r.cells[i.ltp]);
    const sme = /\bSME\b/i.test(fullName + ' ' + cellText(raw));
    const round2 = n => Math.round(n * 100) / 100;
    out.push({
      name,
      url: r.href,
      listDate: r.cells[i.date] || '',
      subscription: r.cells[i.sub] && r.cells[i.sub] !== '-' ? r.cells[i.sub] : null,
      segment: sme ? 'SME' : 'Mainboard',
      issuePrice: issue,
      gmp: g,                                   // last GMP before listing
      gmpPct: g !== null ? round2((g / issue) * 100) : null,
      estListing: g !== null ? round2(issue + g) : num(r.cells[i.est]),
      listPrice: listed.price,
      gain: round2(listed.price - issue),
      gainPct: listed.pct !== null ? listed.pct : round2(((listed.price - issue) / issue) * 100),
      gmpError: g !== null ? round2(listed.price - (issue + g)) : null, // actual listing − GMP estimate
      dayClose: dayClose.price, dayClosePct: dayClose.pct,
      ltp: ltp.price, ltpPct: ltp.pct,
      lot: null
    });
  }
  return out;
}

// IPO detail page (/gmp/<name>/<id>/): its GMP history table has "Est. Profit*" = GMP × market lot.
// Recover the lot from the row with the largest GMP (most precise division).
export function lotFromDetailPage(html) {
  const table = parseHtmlTables(html || '', IG_SOURCE).find(t => col(t.headers, 'est. profit', 'est profit') > -1 && col(t.headers, 'gmp') > -1);
  if (!table) return null;
  const gi = table.headers.findIndex(x => x.trim() === 'gmp'); // not "gmp date"
  if (gi < 0) return null;
  const pi = col(table.headers, 'est. profit', 'est profit');
  let best = null;
  for (const r of table.rows) {
    const g = num((String(r.cells[gi] || '').match(/₹\s*(-?[\d.,]+)/) || [])[1]);
    const p = num(r.cells[pi]);
    if (g && p && g > 0 && p > 0 && (!best || g > best.g)) best = { g, p };
  }
  if (!best) return null;
  const lot = Math.round(best.p / best.g);
  return lot >= 1 ? lot : null;
}

// How many listed IPOs to show (and to look up lot sizes for)
export const LISTED_LIMIT = 15;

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

  const ig = parseInvestorgain(pages.ig);

  // Listed IPOs: investorgain tracker (has pre-listing GMP) preferred over IPOWatch
  let listed = parseInvestorgainListed(pages.listed).slice(0, LISTED_LIMIT);
  let listedSource = 'investorgain';
  if (listed.length) {
    const lotByName = new Map(ig.filter(x => x.lot).map(x => [normName(x.name), x.lot]));
    const lots = pages.lots || {};
    listed = listed.map(l => {
      const lot = lots[l.url] || lotByName.get(normName(l.name)) || null;
      return {
        ...l,
        lot,
        investment: lot ? Math.round(lot * l.issuePrice) : null,
        plPerLot: lot ? Math.round(lot * l.gain) : null,
        gmpPlPerLot: lot && l.gmp !== null ? Math.round(lot * l.gmp) : null,
        nowPlPerLot: lot && l.ltp !== null ? Math.round(lot * (l.ltp - l.issuePrice)) : null
      };
    });
  } else {
    listed = listings;
    listedSource = listings.length ? 'ipowatch' : null;
  }

  if (ig.length) {
    const live = ig.filter(x => x.status !== 'Listed');
    return {
      gmp: live,
      gmpAvailable: live.some(x => x.gmp !== null),
      upcoming: live.filter(x => x.status === 'Upcoming'),
      listings: listed,
      sources: { gmp: 'investorgain', listings: listedSource }
    };
  }
  return { gmp, upcoming, listings: listed, sources: { gmp: gmp.length ? 'ipowatch' : null, listings: listedSource } };
}
