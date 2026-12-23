import { POPULAR_STOCKS, fetchWithTimeout } from './_market.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
  const q = String(req.query.q || '').trim();
  const qLower = q.toLowerCase();

  const results = [];
  const seen = new Set();

  for (const row of POPULAR_STOCKS) {
    const match = !qLower || row[0].toLowerCase().includes(qLower) || row[1].toLowerCase().includes(qLower) || row[2].toLowerCase().includes(qLower);
    if (match && !seen.has(row[0])) {
      seen.add(row[0]);
      results.push({ symbol: row[0], name: row[1], market: row[3], exchange: row[4], currency: row[5] });
      if (!qLower && results.length >= 12) break;
    }
  }

  if (!qLower) return res.status(200).json({ results });

  const [naverRes, yfRes] = await Promise.allSettled([
    fetchWithTimeout(`https://ac.stock.naver.com/ac?q=${encodeURIComponent(q)}&target=stock`, 3500).then(JSON.parse),
    fetchWithTimeout(`https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=10&newsCount=0`, 3500).then(JSON.parse)
  ]);

  if (naverRes.status === 'fulfilled' && Array.isArray(naverRes.value?.items)) {
    for (const it of naverRes.value.items) {
      const code = String(it.code || '');
      if (!code) continue;
      const typeCode = String(it.typeCode || '').toUpperCase();
      const nation = String(it.nationCode || '').toUpperCase();
      let symbol = code, market = 'US', currency = 'USD', exchange = typeCode;
      if (nation === 'KOR' || typeCode === 'KOSPI' || typeCode === 'KOSDAQ') {
        market = 'KR';
        currency = 'KRW';
        symbol = typeCode === 'KOSDAQ' ? `${code}.KQ` : `${code}.KS`;
        exchange = typeCode === 'KOSDAQ' ? 'KOSDAQ' : 'KRX';
      } else if (nation === 'USA') {
        symbol = code.replace(/\.(O|N|K)$/, '');
      } else continue;

      if (!seen.has(symbol)) {
        seen.add(symbol);
        results.push({ symbol, name: it.name || symbol, market, exchange, currency });
      }
    }
  }

  if (yfRes.status === 'fulfilled' && Array.isArray(yfRes.value?.quotes)) {
    for (const qt of yfRes.value.quotes) {
      const sym = String(qt.symbol || '');
      if (!sym || seen.has(sym)) continue;
      if (!['EQUITY', 'ETF', 'INDEX'].includes(qt.quoteType)) continue;
      const isKr = sym.endsWith('.KS') || sym.endsWith('.KQ');
      seen.add(sym);
      results.push({
        symbol: sym,
        name: qt.shortname || qt.longname || sym,
        market: isKr ? 'KR' : 'US',
        exchange: qt.exchDisp || qt.exchange || '',
        currency: isKr ? 'KRW' : 'USD'
      });
    }
  }

  res.status(200).json({ results: results.slice(0, 15) });
}
