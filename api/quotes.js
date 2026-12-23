import { fetchSingleQuote, getKstTimestamp } from './_market.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=12, stale-while-revalidate=25');
  const raw = String(req.query.symbols || '');
  const list = Array.from(
    new Set(
      raw
        .split(',')
        .map(s => s.trim().toUpperCase())
        .filter(Boolean)
    )
  ).slice(0, 40);
  if (!list.includes('KRW=X')) list.push('KRW=X');

  const settled = await Promise.all(list.map(sym => fetchSingleQuote(sym)));
  const quotes = {};
  let fxRate = 1400;
  let anyOk = false;

  for (const q of settled) {
    quotes[q.symbol] = q;
    if (q.ok) {
      anyOk = true;
      if (q.symbol === 'KRW=X' && q.price > 500) fxRate = Math.round(q.price * 100) / 100;
    }
  }

  res.status(200).json({
    ok: anyOk,
    fxRate,
    updatedAt: getKstTimestamp(),
    quotes
  });
}
