// Shared NSE index conversion: used by the Cloudflare Worker (/api/india) and by the page as a fallback.
// Turns NSE's public allIndices feed into the same shape as Yahoo spark items, so it can overlay Yahoo quotes.

export const NSE_ALL_INDICES = 'https://www.nseindia.com/api/allIndices';
export const NSE_TO_SYMBOL = {
  'NIFTY 50': '^NSEI',
  'NIFTY BANK': '^NSEBANK',
  'NIFTY FINANCIAL SERVICES': 'NIFTY_FIN_SERVICE.NS',
  'NIFTY IT': '^CNXIT',
  'NIFTY AUTO': '^CNXAUTO',
  'NIFTY PHARMA': '^CNXPHARMA',
  'NIFTY MIDCAP 50': '^NSEMDCP50',
  'INDIA VIX': '^INDIAVIX'
};
const MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };

// "07-Dec-2026 15:40" (IST) → unix seconds
export function parseNseTime(text) {
  const m = /^(\d{2})-([A-Za-z]{3})-(\d{4}) (\d{2}):(\d{2})/.exec(text || '');
  if (!m || MONTHS[m[2]] === undefined) return null;
  return Math.floor((Date.UTC(+m[3], MONTHS[m[2]], +m[1], +m[4], +m[5]) - 330 * 60 * 1000) / 1000);
}

export function nseToSpark(data) {
  const time = parseNseTime(data && data.timestamp);
  return ((data && data.data) || [])
    .filter(x => NSE_TO_SYMBOL[x.index] && Number.isFinite(x.last))
    .map(x => ({
      symbol: NSE_TO_SYMBOL[x.index],
      source: 'NSE',
      response: [{
        meta: {
          regularMarketPrice: x.last,
          regularMarketChange: x.variation,
          regularMarketChangePercent: x.percentChange,
          chartPreviousClose: x.previousClose,
          regularMarketTime: time
        }
      }]
    }));
}
