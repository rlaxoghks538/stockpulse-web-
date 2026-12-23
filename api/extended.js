import { EXTENDED_US_BOARD, EXTENDED_KR_BOARD, fetchSingleQuote, getKstTimestamp } from './_market.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=30');
  const [us, kr] = await Promise.all([
    Promise.all(
      EXTENDED_US_BOARD.map(async ([symbol, name]) => ({
        ...(await fetchSingleQuote(symbol)),
        name,
        market: 'US',
        currency: 'USD'
      }))
    ),
    Promise.all(
      EXTENDED_KR_BOARD.map(async ([symbol, name]) => ({
        ...(await fetchSingleQuote(symbol)),
        name,
        market: 'KR',
        currency: 'KRW'
      }))
    )
  ]);

  res.status(200).json({
    ok: [...us, ...kr].some(x => x.ok),
    updatedAt: getKstTimestamp(),
    us,
    kr
  });
}
