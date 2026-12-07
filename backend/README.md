# Market Oracle Backend

Cloudflare Worker API for Share Market Forecast. Deployed as `market-oracle-api`
(`https://market-oracle-api.pawankalhansh.workers.dev`).

## Endpoints

| Endpoint | Description |
|---|---|
| `GET /api/health` | Health check |
| `GET /api/quotes?symbols=^NSEI,^BSESN` | Live quotes (Yahoo Spark), up to 30 symbols |
| `GET /api/india` | Official NSE index values (Nifty 50, Bank, Fin Services, IT, Auto, Pharma, Midcap 50, India VIX) from NSE's allIndices feed, in Yahoo-spark shape; edge-cached 30s. The site overlays these on Yahoo quotes |
| `GET /api/history?symbols=^NSEI,^BSESN&range=6mo` | Daily OHLC candles (Yahoo chart), up to 10 symbols; range `3mo`, `6mo` or `1y`; edge-cached 30 min |
| `GET /api/news?q=nifty` | Market headlines (Yahoo search) — title, publisher, link, time |
| `GET /api/ipo` | IPO dashboard data: `gmp`, `upcoming`, `listings`. Parsed from investorgain (GMP/open/upcoming/closed) and IPOWatch (listings, fallback) with `../ipo-parser.js`; cached 10 min (`?fresh=1` bypasses) |
| `GET /api/search?q=reliance` | Symbol search |
| `POST /api/chat` | Gemini assistant (needs `GEMINI_API_KEY`). Only accepts requests from `ALLOWED_ORIGINS`; 6 messages/min (rate-limit binding) and 30/hour per IP; questions up to 800 characters. The page sends what it currently shows (prices, levels, IPO GMP, headlines) as context, and the system prompt forbids buy/sell calls, price targets and invented numbers. |

## Deploy

```bash
npm install -g wrangler
wrangler login
wrangler secret put GEMINI_API_KEY   # chatbot only
wrangler deploy                      # run from this folder
```

`worker.js` imports `../ipo-parser.js` and `../nse-indices.js` from the repo root; Wrangler bundles them automatically.

To point the website at a different Worker, run once in the browser console:

```js
localStorage.setItem('mo-api-base', 'https://your-worker.your-account.workers.dev')
```

## Important

Never put API keys in `index.html`, GitHub Pages, or any browser JavaScript. Keep secrets only in Worker
environment secrets. `.wrangler/` (local Wrangler state) is git-ignored.
