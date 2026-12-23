import { fetchYahooChart } from './_market.js';

const RANGE_MAP = {
  '1d': ['1d', '5m'],
  '5d': ['5d', '30m'],
  '1mo': ['1mo', '1d'],
  '3mo': ['3mo', '1d'],
  '6mo': ['6mo', '1d'],
  '1y': ['1y', '1d'],
  '5y': ['5y', '1wk']
};

export default async function handler(req, res) {
  const symbol = String(req.query.symbol || '^KS11').trim();
  const rangeKey = String(req.query.range || '3mo').trim().toLowerCase();
  const [yfRange, interval] = RANGE_MAP[rangeKey] || ['3mo', '1d'];
  res.setHeader('Cache-Control', yfRange === '1d' ? 's-maxage=25, stale-while-revalidate=40' : 's-maxage=90, stale-while-revalidate=180');

  try {
    const isKr = symbol.endsWith('.KS') || symbol.endsWith('.KQ');
    const wantPrePost = (yfRange === '1d' || yfRange === '5d') && !isKr;
    const root = await fetchYahooChart(symbol, yfRange, interval, wantPrePost);
    const first = root?.chart?.result?.[0];
    if (!first) return res.status(200).json({ ok: false, symbol, range: yfRange, points: [] });

    const meta = first.meta || {};
    const ts = first.timestamp || [];
    const q = first.indicators?.quote?.[0] || {};
    const opens = q.open || [];
    const highs = q.high || [];
    const lows = q.low || [];
    const closes = q.close || [];
    const vols = q.volume || [];

    const points = [];
    for (let i = 0; i < Math.min(ts.length, closes.length); i++) {
      const c = Number(closes[i]);
      if (!Number.isFinite(c) || c <= 0) continue;
      const o = Number.isFinite(Number(opens[i])) ? Number(opens[i]) : c;
      const h = Number.isFinite(Number(highs[i])) ? Number(highs[i]) : c;
      const l = Number.isFinite(Number(lows[i])) ? Number(lows[i]) : c;
      const v = Number.isFinite(Number(vols[i])) ? Number(vols[i]) : 0;
      points.push({
        t: Number(ts[i]),
        o: Math.round(o * 10000) / 10000,
        h: Math.round(h * 10000) / 10000,
        l: Math.round(l * 10000) / 10000,
        c: Math.round(c * 10000) / 10000,
        v
      });
    }

    const price = Number.isFinite(Number(meta.regularMarketPrice))
      ? Number(meta.regularMarketPrice)
      : (points.length ? points[points.length - 1].c : 0);
    const prevClose = Number.isFinite(Number(meta.chartPreviousClose))
      ? Number(meta.chartPreviousClose)
      : (points.length ? points[0].c : price);
    const change = price - prevClose;
    const changePercent = prevClose > 0 ? (change / prevClose) * 100 : 0;

    res.status(200).json({
      ok: true,
      symbol,
      name: meta.shortName || symbol,
      currency: meta.currency || (isKr ? 'KRW' : 'USD'),
      price: Math.round(price * 10000) / 10000,
      prevClose: Math.round(prevClose * 10000) / 10000,
      change: Math.round(change * 10000) / 10000,
      changePercent: Math.round(changePercent * 100) / 100,
      range: yfRange,
      points
    });
  } catch (err) {
    res.status(200).json({ ok: false, symbol, range: yfRange, error: err.message, points: [] });
  }
}
