# 📡 Share Market Forecast
**Sensex & Nifty outlook, key levels, global markets and an IPO GMP dashboard**

![Live](https://img.shields.io/badge/Live-GitHub%20Pages-brightgreen?style=for-the-badge&logo=github)
![Data](https://img.shields.io/badge/Data-Yahoo%20Finance-purple?style=for-the-badge)
![Built with Claude](https://img.shields.io/badge/Built%20with-Claude%20AI-orange?style=for-the-badge)
![PWA](https://img.shields.io/badge/PWA-Installable-teal?style=for-the-badge)

🔗 **[pawankalhansh.github.io/Share-market-forecast](https://pawankalhansh.github.io/Share-market-forecast/)**

---

## 🚀 Features

| Feature | Description |
|---|---|
| 📊 **Live Market Data** | Nifty 50, sector indices and India VIX from **NSE's official feed**; Sensex and global markets from Yahoo Finance. Each price shows its source and time, and stale or delayed quotes are flagged (15s auto-refresh) |
| 📐 **Rule-based Outlook** | Next-session range = price ± ATR(14), with a **60-day hit-rate** showing how often that range actually held |
| 🎯 **Key Levels** | Classic floor pivots (P, R1, R2, S1, S2), 20/50-DMA, RSI(14) from real daily candles |
| 🧭 **Trend Bias** | 5 signals: price vs 20-DMA, 20 vs 50-DMA, RSI, 5-day momentum, today's move |
| 🚀 **IPO Dashboard** | Live GMP (with day range), open / upcoming / closed IPOs, subscription, lot size, investment per lot and GMP-based profit/loss per lot, allotment and listing dates; listed IPOs show the pre-listing GMP vs actual listing price and profit/loss per lot at listing and now — Mainboard & SME |
| 📰 **Market News** | Real headlines (Yahoo Finance), linked to the source |
| 🌐 **Global Markets** | Dow Jones, S&P 500, Nasdaq, Nikkei, Hang Seng, crude, gold, USD/INR |
| 🔍 **Stock Search** | Search any NSE/BSE stock — live price, click to open chart |
| 📈 **TradingView Charts** | Indices, stocks, commodities |
| 📅 **Economic Calendar** | RBI MPC, FOMC, Budget — edit `data/calendar.json`; past events hide automatically |
| 🧮 **SIP Calculator & Portfolio** | SIP projection and a local (browser-only) portfolio tracker with live P&L |
| 🤖 **Chatbot** | Gemini-powered market assistant (English / Hinglish) |
| 🌙 **3 Themes** · 📱 **PWA** | Midnight, Pro Light, Aurora · installable, works offline from cache |

> **How the outlook works:** every number is a standard formula on public data — no AI prediction and no
> random/simulated values. If live data can't be loaded, the page shows the last cached data (clearly labelled)
> or says that data is unavailable.

---

## 📈 Chart Selector — What You Can View

```
📊 INDIAN INDEX
   └── SENSEX

🌍 GLOBAL INDICES
   ├── NASDAQ 100 (US)
   ├── S&P 500 (US)
   ├── DOW JONES (US)
   ├── HANG SENG (HK)
   ├── NIKKEI 225 (JP)
   ├── FTSE 100 (GB)
   └── DAX (GERMANY)

🛢️ GLOBAL COMMODITIES
   ├── GOLD (Spot)
   ├── SILVER (Spot)
   ├── CRUDE OIL (WTI)
   ├── NATURAL GAS
   └── COPPER

🏦 BANKS
   ├── HDFC BANK
   ├── ICICI BANK
   ├── SBI
   ├── AXIS BANK
   └── KOTAK BANK

💻 IT | 🚗 AUTO | 💊 PHARMA | 🍃 FMCG | ⚡ ENERGY | 🚀 NEW AGE TECH
```

---

## 🛠️ Tech Stack

```
Frontend    →  HTML5, CSS3, Vanilla JavaScript (no framework, no build step)
Charts      →  TradingView widgets
Market Data →  NSE (official index values) + Yahoo Finance (Sensex, global, daily candles, news) via Cloudflare Worker
Sensex      →  Google Finance quote page (official close; Yahoo can serve BSE's VWAP) — Yahoo as fallback
IPO Data    →  investorgain (GMP, open/upcoming/closed) + IPOWatch (listings, fallback) — GMP is unofficial
Chatbot     →  Google Gemini 2.5 Flash (via the Worker)
Backend     →  Cloudflare Workers
Hosting     →  GitHub Pages
PWA         →  Service Worker + Web App Manifest
```

---

## 🗂️ Project Structure

```
Share-market-forecast/
├── index.html              ← Page markup
├── css/app.css             ← Styles (3 themes)
├── js/app.js               ← App logic (data fetching, rendering, IPO, SIP, portfolio, chat)
├── js/forecast-engine.js   ← ATR, pivots, SMA, RSI, hit-rate backtest (pure functions)
├── ipo-parser.js           ← IPO page parsers (investorgain + IPOWatch), shared by the Worker and the browser fallback
├── nse-indices.js          ← NSE allIndices → quote converter, shared by the Worker and the browser fallback
├── data/calendar.json      ← Economic calendar events (edit to add new ones)
├── icons/                  ← PWA icons and favicon
├── manifest.json           ← PWA manifest
├── service-worker.js       ← Offline caching (network-first)
└── backend/
    ├── worker.js           ← Cloudflare Worker: quotes, history, news, IPO, chat
    └── wrangler.toml
```

---

## ⚡ Quick Start — Local Preview

```bash
# Clone the repo
git clone https://github.com/pawankalhansh/Share-market-forecast.git
cd Share-market-forecast

# Start local server (Python required)
py -m http.server 4173 --bind 127.0.0.1
```

Open in browser: **`http://127.0.0.1:4173/index.html`**

---

## ☁️ Backend Deployment (Cloudflare Worker)

Without the Worker, the page falls back to public proxies, which are slower and less reliable. The IPO dashboard,
history and news work best through the Worker.

```bash
cd backend
npx wrangler deploy                       # deploys worker.js (bundles ../ipo-parser.js)
npx wrangler secret put GEMINI_API_KEY    # only needed for the chatbot
```

The site uses `https://market-oracle-api.pawankalhansh.workers.dev` by default
(older fallback proxy: `https://market-proxy.pawankalhansh.workers.dev`).
To point the page at a different Worker, run once in the browser console:

```js
localStorage.setItem('mo-api-base', 'https://your-worker.your-account.workers.dev')
```

See [`backend/README.md`](backend/README.md) for the endpoint list.

---

## 🔒 Security

- ✅ No API keys in frontend code — all secrets via Cloudflare Worker
- ✅ No database, no login — stateless and privacy-first
- ✅ CORS handled server-side via dedicated Worker proxy
- ✅ Auto-deploy via GitHub Pages on every push to `main`

---

## ⚠️ Disclaimer

> This tool is for **educational purposes only.**
> Not SEBI-registered. Not financial advice.
> Always consult a certified financial advisor before trading.
> Grey market premium (GMP) is unofficial and does not guarantee listing price.
> Past ranges and levels do not guarantee future results.

---

## 🤖 Built With AI

This project was designed and developed with **AI assistance**, demonstrating what AI-assisted creation looks like for non-developers in 2026.

> *"Not replacing skills. Supercharging them."*

---

Made with ❤️ by [Pawan Kumar Singh](https://github.com/pawankalhansh) — ⭐ Star if useful!
