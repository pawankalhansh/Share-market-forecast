// Rule-based forecast engine: standard technical indicators computed from real daily candles.
// No randomness and no machine learning. Every number on the dashboard can be traced to a formula here.
// candles: [{ t, o, h, l, c }] oldest → newest (daily).
(function (root) {
  'use strict';

  function sma(values, n) {
    if (values.length < n) return null;
    let sum = 0;
    for (let i = values.length - n; i < values.length; i++) sum += values[i];
    return sum / n;
  }

  // Wilder's RSI
  function rsi(closes, n = 14) {
    if (closes.length <= n) return null;
    let gain = 0, loss = 0;
    for (let i = 1; i <= n; i++) {
      const d = closes[i] - closes[i - 1];
      if (d >= 0) gain += d; else loss -= d;
    }
    let avgGain = gain / n, avgLoss = loss / n;
    for (let i = n + 1; i < closes.length; i++) {
      const d = closes[i] - closes[i - 1];
      avgGain = (avgGain * (n - 1) + Math.max(d, 0)) / n;
      avgLoss = (avgLoss * (n - 1) + Math.max(-d, 0)) / n;
    }
    if (avgLoss === 0) return 100;
    return 100 - 100 / (1 + avgGain / avgLoss);
  }

  function trueRanges(candles) {
    return candles.map((k, i) => i === 0 ? k.h - k.l
      : Math.max(k.h - k.l, Math.abs(k.h - candles[i - 1].c), Math.abs(k.l - candles[i - 1].c)));
  }

  // Wilder's ATR
  function atr(candles, n = 14) {
    if (candles.length <= n) return null;
    const tr = trueRanges(candles);
    let value = tr.slice(1, n + 1).reduce((a, b) => a + b, 0) / n;
    for (let i = n + 1; i < tr.length; i++) value = (value * (n - 1) + tr[i]) / n;
    return value;
  }

  // Classic floor-trader pivots from one completed session
  function pivots(k) {
    const p = (k.h + k.l + k.c) / 3;
    return { p, r1: 2 * p - k.l, s1: 2 * p - k.h, r2: p + (k.h - k.l), s2: p - (k.h - k.l) };
  }

  // Backtest: how often did the next session stay inside previous close ± ATR(n)?
  function rangeHitRate(candles, n = 14, lookback = 60) {
    const tr = trueRanges(candles);
    let hits = 0, tested = 0;
    for (let i = Math.max(n + 1, candles.length - lookback); i < candles.length; i++) {
      const a = tr.slice(i - n, i).reduce((x, y) => x + y, 0) / n;
      const ref = candles[i - 1].c;
      tested++;
      if (candles[i].h <= ref + a && candles[i].l >= ref - a) hits++;
    }
    return tested ? { pct: Math.round((hits / tested) * 100), tested } : null;
  }

  // NSE cash session in IST: Mon–Fri 09:15–15:30
  function isNseOpen(now = new Date()) {
    const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const day = ist.getDay();
    const mins = ist.getHours() * 60 + ist.getMinutes();
    return day >= 1 && day <= 5 && mins >= 555 && mins <= 930;
  }

  function istDate(tSeconds) {
    return new Date(tSeconds * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  }

  /**
   * analyze(candles, live, opts)
   * live: { price, pct } from the real-time quote (optional — falls back to last close)
   * opts.sessionOpen: if true and the last candle is today's, it is partial and excluded from pivots.
   */
  function analyze(candles, live = {}, opts = {}) {
    if (!candles || candles.length < 30) return null;
    const sessionOpen = opts.sessionOpen ?? isNseOpen();
    const today = istDate(Date.now() / 1000);
    const lastIsToday = istDate(candles[candles.length - 1].t) === today;
    let completed = sessionOpen && lastIsToday ? candles.slice(0, -1) : candles;
    if (completed.length < 30) return null;
    // After the close, trust the live quote over the daily candle's close: Yahoo's daily candle for Indian
    // indices sometimes stores a VWAP instead of the official closing value (seen on ^BSESN).
    // opts.trustLiveClose === false: the live feed itself is suspect after the close (Sensex), keep the candle.
    if (!sessionOpen && lastIsToday && Number.isFinite(live.price) && opts.trustLiveClose !== false) {
      const k = completed[completed.length - 1];
      completed = completed.slice(0, -1).concat({ ...k, c: live.price, h: Math.max(k.h, live.price), l: Math.min(k.l, live.price) });
    }

    const closes = completed.map(k => k.c);
    const last = completed[completed.length - 1];
    const current = Number.isFinite(live.price) ? live.price : last.c;
    const a = atr(completed, 14);
    const piv = pivots(last);
    const s20 = sma(closes, 20);
    const s50 = sma(closes, 50);
    const r = rsi(closes, 14);
    const ref5 = closes[closes.length - 6];
    const mom5 = ref5 ? ((current - ref5) / ref5) * 100 : null;
    const dayPct = Number.isFinite(live.pct) ? live.pct : ((last.c - completed[completed.length - 2].c) / completed[completed.length - 2].c) * 100;

    const signals = [];
    const add = (name, state, detail) => signals.push({ name, state, detail });
    add('Price vs 20-DMA', current > s20 ? 'bull' : 'bear', `${fmt(current)} ${current > s20 ? '>' : '<'} ${fmt(s20)}`);
    if (s50 !== null) add('20-DMA vs 50-DMA', s20 > s50 ? 'bull' : 'bear', `${fmt(s20)} ${s20 > s50 ? '>' : '<'} ${fmt(s50)}`);
    add('RSI(14)', r > 55 ? 'bull' : r < 45 ? 'bear' : 'neutral', r.toFixed(1));
    if (mom5 !== null) add('5-day momentum', mom5 > 0.3 ? 'bull' : mom5 < -0.3 ? 'bear' : 'neutral', `${mom5 >= 0 ? '+' : ''}${mom5.toFixed(2)}%`);
    add('Today\'s move', dayPct > 0.2 ? 'bull' : dayPct < -0.2 ? 'bear' : 'neutral', `${dayPct >= 0 ? '+' : ''}${dayPct.toFixed(2)}%`);

    const bull = signals.filter(s => s.state === 'bull').length;
    const bear = signals.filter(s => s.state === 'bear').length;
    const net = bull - bear;
    const bias = net >= 2 ? 'BULLISH' : net <= -2 ? 'BEARISH' : 'NEUTRAL';

    const recent = completed.slice(-14);
    const spark = recent.map((k, i) => {
      const prev = i === 0 ? completed[completed.length - 15]?.c ?? k.o : recent[i - 1].c;
      return { up: k.c >= prev, mag: Math.abs((k.c - prev) / prev) };
    });

    return {
      current, dayPct, atr: a, atrPct: (a / current) * 100,
      upside: current + a, downside: current - a,
      pivots: piv, sma20: s20, sma50: s50, rsi: r, mom5,
      signals, bull, bear, net, bias,
      hitRate: rangeHitRate(completed, 14, 60),
      levelsFor: sessionOpen && lastIsToday ? 'today' : 'next',
      basedOn: istDate(last.t),
      spark
    };
  }

  function fmt(n) {
    return n === null || n === undefined ? '—' : Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }

  root.ForecastEngine = { sma, rsi, atr, pivots, rangeHitRate, isNseOpen, analyze };
})(typeof window !== 'undefined' ? window : globalThis);
