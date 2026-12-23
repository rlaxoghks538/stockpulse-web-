const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

export const MARKET_INDICES = [
  { symbol: '^KS11', name: '코스피', shortName: 'KOSPI', market: 'KR', category: 'index' },
  { symbol: '^KQ11', name: '코스닥', shortName: 'KOSDAQ', market: 'KR', category: 'index' },
  { symbol: '^GSPC', name: 'S&P 500', shortName: 'S&P 500', market: 'US', category: 'index' },
  { symbol: '^IXIC', name: '나스닥', shortName: 'NASDAQ', market: 'US', category: 'index' },
  { symbol: '^DJI', name: '다우존스', shortName: 'DOW', market: 'US', category: 'index' },
  { symbol: '^SOX', name: '필라델피아 반도체', shortName: 'SOX', market: 'US', category: 'index' },
  { symbol: 'ES=F', name: 'S&P 500 선물', shortName: 'S&P FUT', market: 'FUT', category: 'futures' },
  { symbol: 'NQ=F', name: '나스닥 100 선물', shortName: 'NQ FUT', market: 'FUT', category: 'futures' },
  { symbol: 'YM=F', name: '다우 선물', shortName: 'DOW FUT', market: 'FUT', category: 'futures' },
  { symbol: '^VIX', name: 'VIX 공포지수', shortName: 'VIX', market: 'FUT', category: 'volatility' },
  { symbol: 'KRW=X', name: '원/달러 환율', shortName: 'USD/KRW', market: 'FX', category: 'fx' },
  { symbol: '^TNX', name: '미국 10년물 금리', shortName: 'US 10Y', market: 'FX', category: 'bond' }
];

export const EXTENDED_US_BOARD = [
  ['NVDA', '엔비디아 (NVIDIA)'],
  ['AAPL', '애플 (Apple)'],
  ['GOOGL', '알파벳 A (구글)'],
  ['TSLA', '테슬라 (Tesla)'],
  ['MSFT', '마이크로소프트'],
  ['AMZN', '아마존 (Amazon)'],
  ['META', '메타 (Meta)'],
  ['AVGO', '브로드컴 (Broadcom)'],
  ['AMD', 'AMD'],
  ['PLTR', '팔란티어 (Palantir)'],
  ['SPY', 'SPY (S&P 500 ETF)'],
  ['QQQ', 'QQQ (나스닥 100 ETF)']
];

export const EXTENDED_KR_BOARD = [
  ['005930.KS', '삼성전자'],
  ['000660.KS', 'SK하이닉스'],
  ['005380.KS', '현대차'],
  ['000270.KS', '기아'],
  ['035420.KS', 'NAVER'],
  ['035720.KS', '카카오'],
  ['012450.KS', '한화에어로스페이스'],
  ['034020.KS', '두산에너빌리티'],
  ['373220.KS', 'LG에너지솔루션'],
  ['068270.KS', '셀트리온'],
  ['105560.KS', 'KB금융'],
  ['196170.KQ', '알테오젠']
];

export const POPULAR_STOCKS = [
  ['005930.KS', '삼성전자', 'Samsung Electronics', 'KR', 'KRX', 'KRW'],
  ['000660.KS', 'SK하이닉스', 'SK Hynix', 'KR', 'KRX', 'KRW'],
  ['373220.KS', 'LG에너지솔루션', 'LG Energy Solution', 'KR', 'KRX', 'KRW'],
  ['207940.KS', '삼성바이오로직스', 'Samsung Biologics', 'KR', 'KRX', 'KRW'],
  ['005380.KS', '현대차', 'Hyundai Motor', 'KR', 'KRX', 'KRW'],
  ['000270.KS', '기아', 'Kia', 'KR', 'KRX', 'KRW'],
  ['068270.KS', '셀트리온', 'Celltrion', 'KR', 'KRX', 'KRW'],
  ['035420.KS', 'NAVER', '네이버', 'KR', 'KRX', 'KRW'],
  ['035720.KS', '카카오', 'Kakao', 'KR', 'KRX', 'KRW'],
  ['105560.KS', 'KB금융', 'KB Financial', 'KR', 'KRX', 'KRW'],
  ['055550.KS', '신한지주', 'Shinhan Financial', 'KR', 'KRX', 'KRW'],
  ['005490.KS', 'POSCO홀딩스', '포스코홀딩스', 'KR', 'KRX', 'KRW'],
  ['012450.KS', '한화에어로스페이스', 'Hanwha Aerospace', 'KR', 'KRX', 'KRW'],
  ['329180.KS', 'HD현대중공업', 'HD Hyundai Heavy', 'KR', 'KRX', 'KRW'],
  ['034020.KS', '두산에너빌리티', 'Doosan Enerbility', 'KR', 'KRX', 'KRW'],
  ['247540.KQ', '에코프로비엠', 'EcoPro BM', 'KR', 'KOSDAQ', 'KRW'],
  ['086520.KQ', '에코프로', 'EcoPro', 'KR', 'KOSDAQ', 'KRW'],
  ['196170.KQ', '알테오젠', 'Alteogen', 'KR', 'KOSDAQ', 'KRW'],
  ['069500.KS', 'KODEX 200', '코덱스 200 ETF', 'KR', 'KRX', 'KRW'],
  ['360750.KS', 'TIGER 미국S&P500', '타이거 미국S&P500 ETF', 'KR', 'KRX', 'KRW'],
  ['133690.KS', 'TIGER 미국나스닥100', '타이거 미국나스닥100 ETF', 'KR', 'KRX', 'KRW'],
  ['379800.KS', 'KODEX 미국S&P500', '코덱스 미국S&P500 ETF', 'KR', 'KRX', 'KRW'],
  ['379810.KS', 'KODEX 미국나스닥100', '코덱스 미국나스닥100 ETF', 'KR', 'KRX', 'KRW'],
  ['458730.KS', 'TIGER 미국배당다우존스', '타이거 미국배당다우존스 ETF', 'KR', 'KRX', 'KRW'],
  ['NVDA', '엔비디아 (NVIDIA)', 'NVIDIA Corp', 'US', 'NASDAQ', 'USD'],
  ['AAPL', '애플 (Apple)', 'Apple Inc', 'US', 'NASDAQ', 'USD'],
  ['MSFT', '마이크로소프트 (Microsoft)', 'Microsoft Corp', 'US', 'NASDAQ', 'USD'],
  ['TSLA', '테슬라 (Tesla)', 'Tesla Inc', 'US', 'NASDAQ', 'USD'],
  ['AMZN', '아마존 (Amazon)', 'Amazon.com Inc', 'US', 'NASDAQ', 'USD'],
  ['GOOGL', '알파벳 A (구글)', 'Alphabet Google', 'US', 'NASDAQ', 'USD'],
  ['META', '메타 (Meta)', 'Meta Platforms', 'US', 'NASDAQ', 'USD'],
  ['AVGO', '브로드컴 (Broadcom)', 'Broadcom Inc', 'US', 'NASDAQ', 'USD'],
  ['AMD', 'AMD', 'Advanced Micro Devices', 'US', 'NASDAQ', 'USD'],
  ['TSM', 'TSMC', 'Taiwan Semiconductor', 'US', 'NYSE', 'USD'],
  ['PLTR', '팔란티어 (Palantir)', 'Palantir Technologies', 'US', 'NASDAQ', 'USD'],
  ['NFLX', '넷플릭스 (Netflix)', 'Netflix Inc', 'US', 'NASDAQ', 'USD'],
  ['IONQ', '아이온큐 (IonQ)', 'IonQ Inc', 'US', 'NYSE', 'USD'],
  ['SPY', 'SPY (S&P 500 ETF)', 'SPDR S&P 500 ETF', 'US', 'NYSE', 'USD'],
  ['VOO', 'VOO (Vanguard S&P 500)', 'Vanguard S&P 500 ETF', 'US', 'NYSE', 'USD'],
  ['QQQ', 'QQQ (나스닥 100 ETF)', 'Invesco QQQ Trust', 'US', 'NASDAQ', 'USD'],
  ['SCHD', 'SCHD (미국 배당주 ETF)', 'Schwab US Dividend Equity', 'US', 'NYSE', 'USD'],
  ['SOXL', 'SOXL (반도체 3배 레버리지)', 'Direxion Semiconductor Bull 3X', 'US', 'NYSE', 'USD'],
  ['TQQQ', 'TQQQ (나스닥 3배 레버리지)', 'ProShares UltraPro QQQ', 'US', 'NASDAQ', 'USD'],
  ['JEPI', 'JEPI (월배당 커버드콜)', 'JPMorgan Equity Premium Income', 'US', 'NYSE', 'USD'],
  ['JEPQ', 'JEPQ (나스닥 월배당)', 'JPMorgan Nasdaq Equity Premium', 'US', 'NASDAQ', 'USD']
];

export async function fetchWithTimeout(url, timeoutMs = 6500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json, text/xml, */*' },
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchYahooChart(symbol, range, interval, includePrePost = false) {
  const enc = encodeURIComponent(symbol);
  const pp = includePrePost ? 'true' : 'false';
  const url1 = `https://query1.finance.yahoo.com/v8/finance/chart/${enc}?range=${range}&interval=${interval}&includePrePost=${pp}`;
  try {
    return JSON.parse(await fetchWithTimeout(url1, 6500));
  } catch {
    const url2 = `https://query2.finance.yahoo.com/v8/finance/chart/${enc}?range=${range}&interval=${interval}&includePrePost=${pp}`;
    return JSON.parse(await fetchWithTimeout(url2, 6500));
  }
}

function parseKrNum(val) {
  if (val == null) return NaN;
  const n = parseFloat(String(val).replace(/[,%]/g, '').trim());
  return Number.isFinite(n) ? n : NaN;
}

function round(n, digits = 4) {
  const f = Math.pow(10, digits);
  return Math.round(n * f) / f;
}

async function enrichKoreanFromNaver(symbol, result) {
  try {
    if (symbol === '^KS11' || symbol === '^KQ11') {
      const idx = symbol === '^KS11' ? 'KOSPI' : 'KOSDAQ';
      const data = JSON.parse(await fetchWithTimeout(`https://m.stock.naver.com/api/index/${idx}/basic`, 4000));
      const price = parseKrNum(data.closePrice);
      const chg = parseKrNum(data.compareToPreviousClosePrice);
      const pct = parseKrNum(data.fluctuationsRatio);
      if (Number.isFinite(price) && price > 0) {
        result.ok = true;
        result.price = round(price, 2);
        if (Number.isFinite(chg)) {
          result.change = round(chg, 2);
          result.prevClose = round(price - chg, 2);
        }
        if (Number.isFinite(pct)) result.changePercent = round(pct, 2);
        result.realtimeSource = 'naver';
      }
      return;
    }

    if (!symbol.endsWith('.KS') && !symbol.endsWith('.KQ')) return;
    const code = symbol.split('.')[0];
    if (code.length !== 6) return;

    const data = JSON.parse(await fetchWithTimeout(`https://m.stock.naver.com/api/stock/${code}/basic`, 4000));
    let nPrice = parseKrNum(data.closePrice);
    let nChg = parseKrNum(data.compareToPreviousClosePrice);
    let nPct = parseKrNum(data.fluctuationsRatio);
    const cCode = String(data.compareToPreviousPrice?.code || '');
    if (cCode === '4' || cCode === '5') {
      if (nChg > 0) nChg = -nChg;
      if (nPct > 0) nPct = -nPct;
    }

    const isOverSession = data.marketSessionType === 'afterMarket' || data.marketSessionType === 'preMarket';
    if (Number.isFinite(nPrice) && nPrice > 0 && (!isOverSession || !result.ok)) {
      result.ok = true;
      result.price = round(nPrice, 2);
      if (Number.isFinite(nChg)) {
        result.change = round(nChg, 2);
        result.prevClose = round(nPrice - nChg, 2);
      }
      if (Number.isFinite(nPct)) result.changePercent = round(nPct, 2);
      result.realtimeSource = 'naver';
    }

    const over = data.overMarketPriceInfo;
    if (over) {
      const extPrice = parseKrNum(over.overPrice);
      let extChg = parseKrNum(over.compareToPreviousClosePrice);
      let extPct = parseKrNum(over.fluctuationsRatio);
      const oCode = String(over.compareToPreviousPrice?.code || '');
      if (oCode === '4' || oCode === '5') {
        if (extChg > 0) extChg = -extChg;
        if (extPct > 0) extPct = -extPct;
      }
      if (Number.isFinite(extPrice) && extPrice > 0) {
        result.extPrice = round(extPrice, 2);
        result.extChange = Number.isFinite(extChg) ? round(extChg, 2) : 0;
        result.extChangePercent = Number.isFinite(extPct) ? round(extPct, 2) : 0;
        result.extSession = over.tradingSessionType === 'PRE_MARKET' ? 'PRE' : 'POST';
        result.extStatus = over.overMarketStatus || '';
        result.extMarketName = 'NXT';
        result.extTradedAt = over.localTradedAt || '';
        result.realtimeSource = 'naver-nxt';
      }
    }
  } catch {
    // Keep Yahoo fallback
  }
}

export async function fetchSingleQuote(symbol) {
  const result = { symbol, ok: false };
  const isKorean = symbol.endsWith('.KS') || symbol.endsWith('.KQ') || symbol === '^KS11' || symbol === '^KQ11';

  try {
    const root = await fetchYahooChart(symbol, '1d', '5m', !isKorean);
    const first = root?.chart?.result?.[0];
    const meta = first?.meta;

    if (meta) {
      let price = Number(meta.regularMarketPrice);
      let prevClose = Number(meta.previousClose);
      if (!Number.isFinite(prevClose) || prevClose <= 0) prevClose = Number(meta.chartPreviousClose);

      const timestamps = first.timestamp || [];
      const closes = first.indicators?.quote?.[0]?.close || [];
      let sparkline = [];
      let lastValidTs = 0;
      let lastValidClose = NaN;

      for (let i = 0; i < closes.length; i++) {
        const v = Number(closes[i]);
        if (Number.isFinite(v) && v > 0) {
          sparkline.push(round(v, 4));
          lastValidClose = v;
          if (i < timestamps.length) lastValidTs = Number(timestamps[i]) || 0;
        }
      }

      if (sparkline.length < 4) {
        try {
          const r5 = await fetchYahooChart(symbol, '5d', '1h', false);
          const cl5 = r5?.chart?.result?.[0]?.indicators?.quote?.[0]?.close || [];
          const sp5 = cl5.filter(v => Number.isFinite(Number(v)) && Number(v) > 0).map(v => round(Number(v), 4));
          if (sp5.length >= 2) sparkline = sp5;
        } catch {}
      }

      if (!Number.isFinite(price) && sparkline.length) price = sparkline[sparkline.length - 1];
      if ((!Number.isFinite(prevClose) || prevClose <= 0) && sparkline.length) prevClose = sparkline[0];

      const change = Number.isFinite(price) && Number.isFinite(prevClose) ? price - prevClose : 0;
      const changePct = Number.isFinite(prevClose) && prevClose > 0 ? (change / prevClose) * 100 : 0;

      if (sparkline.length > 24) {
        const sampled = [];
        const step = (sparkline.length - 1) / 23;
        for (let i = 0; i < 24; i++) sampled.push(sparkline[Math.min(sparkline.length - 1, Math.round(i * step))]);
        sparkline = sampled;
      }

      result.ok = Number.isFinite(price);
      result.price = Number.isFinite(price) ? round(price, 4) : 0;
      result.prevClose = Number.isFinite(prevClose) ? round(prevClose, 4) : 0;
      result.change = round(change, 4);
      result.changePercent = round(changePct, 2);
      result.currency = meta.currency || (isKorean ? 'KRW' : 'USD');
      result.shortName = meta.shortName || meta.longName || symbol;
      result.exchangeName = meta.exchangeName || '';
      result.sparkline = sparkline;

      // US Pre / Post market extraction
      if (!isKorean && !symbol.startsWith('^') && !symbol.endsWith('=F') && !symbol.endsWith('=X') && meta.hasPrePostMarketData) {
        const nowEpoch = Math.floor(Date.now() / 1000);
        const ctp = meta.currentTradingPeriod || {};
        const preStart = Number(ctp.pre?.start || 0);
        const regStart = Number(ctp.regular?.start || 0);
        const regEnd = Number(ctp.regular?.end || 0);
        const postEnd = Number(ctp.post?.end || 0);

        let extPrice = Number(meta.fulldayPrice);
        let extSession = '';
        let extStatus = 'CLOSE';

        if (nowEpoch >= preStart && nowEpoch < regStart) {
          extSession = 'PRE';
          extStatus = 'OPEN';
        } else if (nowEpoch >= regEnd && nowEpoch <= postEnd) {
          extSession = 'POST';
          extStatus = 'OPEN';
        } else if (lastValidTs > 0 && lastValidTs >= preStart && lastValidTs < regStart) {
          extSession = 'PRE';
          extStatus = 'CLOSE';
        } else if (lastValidTs > 0 && lastValidTs >= regEnd) {
          extSession = 'POST';
          extStatus = 'CLOSE';
        }

        if (!Number.isFinite(extPrice) && extSession && Number.isFinite(lastValidClose)) {
          extPrice = lastValidClose;
        }

        if (extSession && Number.isFinite(extPrice) && extPrice > 0 && Number.isFinite(price) && price > 0) {
          const extChg = extPrice - price;
          result.extPrice = round(extPrice, 4);
          result.extChange = round(extChg, 4);
          result.extChangePercent = round((extChg / price) * 100, 2);
          result.extSession = extSession;
          result.extStatus = extStatus;
          result.extMarketName = 'US';
        }
      }
    }
  } catch (err) {
    result.error = err.message;
  }

  if (isKorean) {
    await enrichKoreanFromNaver(symbol, result);
  }
  return result;
}

export function getKstTimestamp() {
  return new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' });
}
