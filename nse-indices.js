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
  'INDIA VIX': '^INDIAVIX',
  // NSE-only (not requested from Yahoo): the symbol is just a stable key for the page
  'NIFTY NEXT 50': 'NSE:NEXT50',
  'NIFTY 500': 'NSE:N500',
  'NIFTY MIDCAP 100': 'NSE:MIDCAP100',
  'NIFTY SMALLCAP 100': 'NSE:SMLCAP100',
  'NIFTY PSU BANK': 'NSE:PSUBANK',
  'NIFTY PRIVATE BANK': 'NSE:PVTBANK',
  'NIFTY FMCG': 'NSE:FMCG',
  'NIFTY METAL': 'NSE:METAL',
  'NIFTY ENERGY': 'NSE:ENERGY',
  'NIFTY OIL & GAS': 'NSE:OILGAS',
  'NIFTY REALTY': 'NSE:REALTY',
  'NIFTY MEDIA': 'NSE:MEDIA',
  'NIFTY HEALTHCARE INDEX': 'NSE:HEALTHCARE',
  'NIFTY CONSUMER DURABLES': 'NSE:CONSRDURBL',
  'NIFTY INDIA DEFENCE': 'NSE:DEFENCE'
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
          regularMarketTime: time,
          regularMarketDayHigh: x.high,
          regularMarketDayLow: x.low,
          fiftyTwoWeekHigh: x.yearHigh,
          fiftyTwoWeekLow: x.yearLow,
          advances: Number(x.advances),
          declines: Number(x.declines),
          unchanged: Number(x.unchanged)
        }
      }]
    }));
}

// ── BSE Sensex from Google Finance ───────────────────────────────────────
// Yahoo can serve BSE's VWAP instead of the official Sensex close (on every server), and BSE's own API refuses
// automated requests. Google Finance's quote page (allowed by google.com/robots.txt) carries the official value
// in its embedded data:  ["SENSEX","INDEXBOM"],"BSE SENSEX",1,null,[price,change,pct,...],null,prevClose,null,null,null,[time]
export const GOOGLE_SENSEX_URL = 'https://www.google.com/finance/quote/SENSEX:INDEXBOM?hl=en';

export function googleSensexToSpark(html) {
  const m = /\["SENSEX","INDEXBOM"\],"BSE SENSEX",\d+,null,\[(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)[^\]]*\],null,(\d+(?:\.\d+)?),null,null,null,\[(\d+)\]/.exec(html || '');
  if (!m) return null;
  const [price, change, pct, prev, time] = m.slice(1).map(Number);
  // sanity: the three numbers must agree with each other
  if (!(price > 1000) || Math.abs(prev + change - price) > 1 || Math.abs((change / prev) * 100 - pct) > 0.05) return null;
  return {
    symbol: '^BSESN',
    source: 'Google',
    response: [{
      meta: {
        regularMarketPrice: price,
        regularMarketChange: Math.round(change * 100) / 100,
        regularMarketChangePercent: pct,
        chartPreviousClose: prev,
        regularMarketTime: time
      }
    }]
  };
}
