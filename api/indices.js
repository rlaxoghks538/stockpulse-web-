import { MARKET_INDICES, fetchSingleQuote, getKstTimestamp } from './_market.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=30');
  const results = await Promise.all(
    MARKET_INDICES.map(async (def) => {
      const q = await fetchSingleQuote(def.symbol);
      return {
        ...q,
        name: def.name,
        displayShort: def.shortName,
        market: def.market,
        category: def.category
      };
    })
  );
  res.status(200).json({
    ok: results.some(r => r.ok),
    updatedAt: getKstTimestamp(),
    indices: results
  });
}
