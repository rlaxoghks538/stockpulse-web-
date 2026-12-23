import { fetchWithTimeout } from './_market.js';

function decodeXml(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  const category = String(req.query.category || 'all').toLowerCase();
  const customQ = String(req.query.q || '').trim();

  let query = '증시 OR 코스피 OR 나스닥 OR 주식시장';
  if (category === 'kr') query = '코스피 OR 코스닥 OR 한국증시 OR 국내주식';
  else if (category === 'us') query = '뉴욕증시 OR 나스닥 OR S&P500 OR 미국주식';
  else if (category === 'holdings' && customQ) query = customQ;

  const articles = [];
  try {
    const xml = await fetchWithTimeout(
      `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=ko&gl=KR&ceid=KR:ko`,
      6000
    );
    const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    for (const block of itemMatches.slice(0, 18)) {
      let title = decodeXml((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
      const link = decodeXml((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1]);
      const pubDate = decodeXml((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1]);
      const source = decodeXml((block.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1]);
      if (source && title.endsWith(` - ${source}`)) {
        title = title.slice(0, -source.length - 3).trim();
      }
      const ts = pubDate ? Math.floor(Date.parse(pubDate) / 1000) || 0 : 0;
      if (title && link) articles.push({ title, link, source, pubDate, timestamp: ts });
    }
    articles.sort((a, b) => b.timestamp - a.timestamp);
  } catch {}

  res.status(200).json({ ok: articles.length > 0, category, articles });
}
