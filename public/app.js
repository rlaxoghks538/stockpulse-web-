(() => {
  'use strict';

  const STORAGE_KEY = 'stockpulse_v1_data';
  const PRIVACY_DISMISSED_KEY = 'stockpulse_privacy_ok';
  const PALETTE = ['#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#f43f5e', '#ec4899', '#6366f1', '#14b8a6', '#84cc16'];

  const state = {
    data: {
      settings: { colorScheme: 'kr', displayCurrency: 'KRW', useExtendedPrices: true, refreshIntervalSec: 30 },
      transactions: [],
      watchlist: []
    },
    indices: [],
    quotes: {},
    extendedBoard: { us: [], kr: [] },
    extFilter: 'ALL',
    fxRate: 1400,
    holdings: [],
    realizedPnlKRW: 0,
    indexFilter: 'ALL',
    holdingsFilter: 'ALL',
    holdingsSort: 'value_desc',
    activeTab: 'holdings',
    selectedChart: { symbol: '^KS11', name: '코스피', market: 'KR', currency: 'KRW' },
    chartRange: '3mo',
    chartType: 'area',
    chartData: null,
    chartHoverIdx: -1,
    allocMode: 'stock',
    newsCategory: 'all',
    txModalType: 'BUY',
    txLivePrice: null,
    parsedCsvRows: [],
    refreshTimer: null
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg, type = 'info') {
    const box = $('#toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function formatNumber(n, digits = 0) {
    if (n == null || isNaN(n)) return '--';
    return Number(n).toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  function formatMoney(amount, currency = 'KRW', showSign = false) {
    if (amount == null || isNaN(amount)) return '--';
    const sign = showSign ? (amount > 0 ? '+' : amount < 0 ? '-' : '') : (amount < 0 ? '-' : '');
    const abs = Math.abs(amount);
    if (currency === 'USD') return `${sign}$${formatNumber(abs, 2)}`;
    return `${sign}₩${formatNumber(Math.round(abs), 0)}`;
  }

  function formatPrice(price, currency = 'KRW') {
    if (price == null || isNaN(price) || price === 0) return '--';
    if (currency === 'USD') return `$${formatNumber(price, 2)}`;
    if (currency === 'KRW') return `${formatNumber(Math.round(price), 0)}원`;
    return formatNumber(price, 2);
  }

  function formatPct(pct, showSign = true) {
    if (pct == null || isNaN(pct)) return '--';
    return `${showSign && pct > 0 ? '+' : ''}${pct.toFixed(2)}%`;
  }

  function dirClass(val) { return val > 0.0001 ? 'up' : val < -0.0001 ? 'down' : 'flat'; }
  function toKRW(amount, currency) { return currency === 'USD' ? amount * state.fxRate : amount; }

  function relativeTime(tsSec) {
    if (!tsSec) return '';
    const diff = Math.max(0, Math.floor(Date.now() / 1000) - tsSec);
    if (diff < 60) return '방금 전';
    if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
    return `${Math.floor(diff / 86400)}일 전`;
  }

  function buildSparklineSVG(points, cls) {
    if (!points || points.length < 2) return '<svg class="sparkline-svg" viewBox="0 0 60 22"></svg>';
    const min = Math.min(...points), max = Math.max(...points), span = max - min || 1;
    const coords = points.map((v, i) => `${((i / (points.length - 1)) * 56 + 2).toFixed(1)},${(19 - ((v - min) / span) * 16).toFixed(1)}`).join(' ');
    const strokeVar = cls === 'up' ? 'var(--up)' : cls === 'down' ? 'var(--down)' : 'var(--flat)';
    return `<svg class="sparkline-svg" viewBox="0 0 60 22" preserveAspectRatio="none"><polyline fill="none" stroke="${strokeVar}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${coords}" /></svg>`;
  }

  // ---------- Browser localStorage Persistence (Zero Login, Private Per Device) ----------
  function loadLocalData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          state.data = {
            settings: { colorScheme: 'kr', displayCurrency: 'KRW', useExtendedPrices: true, refreshIntervalSec: 30, ...(parsed.settings || {}) },
            transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
            watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : []
          };
        }
      }
    } catch {}
    if (localStorage.getItem(PRIVACY_DISMISSED_KEY) === '1') {
      $('#privacy-banner').classList.add('hidden');
    }
  }

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    } catch {
      showToast('브라우저 저장 공간이 부족합니다.', 'error');
    }
  }

  // ---------- Market Status Clock ----------
  function updateMarketStatusPills() {
    const now = new Date();
    const kst = new Date(now.getTime() + (now.getTimezoneOffset() + 540) * 60000);
    const krDay = kst.getDay(), krMin = kst.getHours() * 60 + kst.getMinutes();
    const krEl = $('#status-kr');
    if (krDay >= 1 && krDay <= 5 && krMin >= 540 && krMin <= 930) {
      krEl.className = 'status-pill open'; krEl.querySelector('.state').textContent = '정규장';
    } else if (krDay >= 1 && krDay <= 5 && ((krMin >= 480 && krMin < 540) || (krMin > 930 && krMin <= 1200))) {
      krEl.className = 'status-pill extended'; krEl.querySelector('.state').textContent = 'NXT';
    } else {
      krEl.className = 'status-pill'; krEl.querySelector('.state').textContent = '마감';
    }

    let usDay = 0, usMin = 0;
    try {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
      usDay = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.find(p => p.type === 'weekday')?.value || 'Sun');
      usMin = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10) * 60 + parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
    } catch {}
    const usEl = $('#status-us');
    if (usDay >= 1 && usDay <= 5 && usMin >= 570 && usMin < 960) {
      usEl.className = 'status-pill open'; usEl.querySelector('.state').textContent = '정규장';
    } else if (usDay >= 1 && usDay <= 5 && ((usMin >= 240 && usMin < 570) || (usMin >= 960 && usMin < 1200))) {
      usEl.className = 'status-pill extended'; usEl.querySelector('.state').textContent = '프리/애프터';
    } else {
      usEl.className = 'status-pill'; usEl.querySelector('.state').textContent = '마감';
    }
  }

  async function apiGet(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  // ---------- Portfolio Computation ----------
  function computePortfolio() {
    const txs = [...(state.data.transactions || [])].sort((a, b) => a.date !== b.date ? a.date.localeCompare(b.date) : String(a.id).localeCompare(String(b.id)));
    const map = new Map();
    let realizedKRW = 0;

    for (const tx of txs) {
      const sym = String(tx.symbol || '').trim().toUpperCase();
      if (!sym) continue;
      const qty = Number(tx.quantity) || 0, price = Number(tx.price) || 0, fee = Number(tx.fee) || 0;
      const market = tx.market || (sym.endsWith('.KS') || sym.endsWith('.KQ') ? 'KR' : 'US');
      const currency = tx.currency || (market === 'KR' ? 'KRW' : 'USD');

      if (!map.has(sym)) map.set(sym, { symbol: sym, name: tx.name || sym, market, currency, quantity: 0, avgCost: 0, totalCost: 0 });
      const pos = map.get(sym);
      if (tx.name) pos.name = tx.name;

      if (tx.type === 'BUY') {
        pos.totalCost += qty * price + fee;
        pos.quantity += qty;
        pos.avgCost = pos.quantity > 0 ? pos.totalCost / pos.quantity : 0;
      } else if (tx.type === 'SELL') {
        const sellQty = Math.min(qty, pos.quantity);
        realizedKRW += toKRW((qty * price - fee) - sellQty * pos.avgCost, currency);
        pos.quantity = Math.max(0, pos.quantity - qty);
        pos.totalCost = Math.max(0, pos.quantity * pos.avgCost);
        if (pos.quantity < 1e-7) { pos.quantity = 0; pos.totalCost = 0; pos.avgCost = 0; }
      }
    }

    const holdings = [];
    const useExt = state.data.settings.useExtendedPrices !== false;
    for (const pos of map.values()) {
      if (pos.quantity <= 0) continue;
      const q = state.quotes[pos.symbol];
      const hasLive = q && q.ok && q.price > 0;
      const regularPrice = hasLive ? q.price : pos.avgCost;
      const hasExt = Boolean(q && q.extPrice && q.extPrice > 0);
      const currentPrice = (useExt && hasExt) ? q.extPrice : regularPrice;
      const prevClose = hasLive && q.prevClose > 0 ? q.prevClose : regularPrice;
      const dayChange = hasLive ? (currentPrice - prevClose) : 0;
      const dayChangePct = (hasLive && prevClose > 0) ? (dayChange / prevClose * 100) : 0;

      const evalNative = pos.quantity * currentPrice;
      const costNative = pos.totalCost;
      const pnlNative = evalNative - costNative;
      const pnlPct = costNative > 0 ? (pnlNative / costNative) * 100 : 0;

      holdings.push({
        ...pos, hasLive, regularPrice,
        regularChangePct: hasLive ? (q.changePercent || 0) : 0,
        hasExt, extPrice: hasExt ? q.extPrice : null,
        extChangePercent: hasExt ? (q.extChangePercent || 0) : 0,
        extSession: hasExt ? (q.extSession || '') : '',
        extStatus: hasExt ? (q.extStatus || '') : '',
        extMarketName: hasExt ? (q.extMarketName || '') : '',
        currentPrice, dayChange, dayChangePct, evalNative, costNative, pnlNative, pnlPct,
        evalKRW: toKRW(evalNative, pos.currency),
        costKRW: toKRW(costNative, pos.currency),
        pnlKRW: toKRW(pnlNative, pos.currency),
        dailyPnlKRW: toKRW(pos.quantity * dayChange, pos.currency)
      });
    }

    state.holdings = holdings;
    state.realizedPnlKRW = realizedKRW;
  }

  // ---------- Render: Indices ----------
  function renderIndices() {
    const grid = $('#indices-grid');
    const filtered = state.indices.filter(it => state.indexFilter === 'ALL' || it.market === state.indexFilter);
    if (!filtered.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1">증시 데이터를 불러오는 중입니다...</div>';
      return;
    }

    const futuresMap = {
      '^GSPC': state.indices.find(x => x.symbol === 'ES=F'),
      '^IXIC': state.indices.find(x => x.symbol === 'NQ=F'),
      '^DJI': state.indices.find(x => x.symbol === 'YM=F')
    };

    grid.innerHTML = filtered.map(it => {
      const ok = it.ok && it.price > 0;
      const cls = ok ? dirClass(it.change) : 'flat';
      const isSelected = state.selectedChart.symbol === it.symbol;
      const unit = it.category === 'fx' ? '원' : (it.category === 'bond' ? '%' : '');
      const digits = it.category === 'bond' ? 3 : 2;
      const priceText = ok ? formatNumber(it.price, digits) + unit : '연결 대기';
      const chgText = ok ? `${it.change > 0 ? '+' : ''}${formatNumber(it.change, digits)} (${formatPct(it.changePercent)})` : '--';
      const badgeLabel = it.market === 'FUT' ? '선물' : (it.category === 'bond' ? '금리' : it.market);

      const pairedFut = futuresMap[it.symbol];
      let futHtml = '';
      if (pairedFut && pairedFut.ok && pairedFut.price > 0) {
        futHtml = `
          <div class="index-fut-badge tabular" data-fut-symbol="${escHtml(pairedFut.symbol)}" data-fut-name="${escHtml(pairedFut.name)}">
            <span class="index-fut-label"><span class="index-fut-dot"></span>선물 ${formatNumber(pairedFut.price, 2)}</span>
            <span class="${dirClass(pairedFut.change)}">${formatPct(pairedFut.changePercent)}</span>
          </div>
        `;
      }

      return `
        <div class="index-card ${isSelected ? 'selected' : ''}" data-symbol="${escHtml(it.symbol)}" data-name="${escHtml(it.name)}" data-market="${escHtml(it.market)}" data-currency="${escHtml(it.currency || 'USD')}">
          <div class="index-top">
            <span class="index-name">${escHtml(it.name)}</span>
            <span class="market-badge ${escHtml(it.market)}">${escHtml(badgeLabel)}</span>
          </div>
          <div class="index-mid"><span class="index-price tabular">${priceText}</span></div>
          <div class="index-bottom">
            <span class="index-change tabular ${cls}">${chgText}</span>
            ${buildSparklineSVG(it.sparkline, cls)}
          </div>
          ${futHtml}
        </div>
      `;
    }).join('');

    const fxIdx = state.indices.find(i => i.symbol === 'KRW=X');
    if (fxIdx && fxIdx.ok && fxIdx.price > 500) state.fxRate = fxIdx.price;
    $('#header-fx .fx-value').textContent = `${formatNumber(state.fxRate, 2)}원`;
  }

  // ---------- Render: KPIs ----------
  function renderKPIs() {
    let totalEval = 0, totalCost = 0, totalDaily = 0, krEval = 0, usEval = 0;
    for (const h of state.holdings) {
      totalEval += h.evalKRW; totalCost += h.costKRW; totalDaily += h.dailyPnlKRW;
      if (h.market === 'KR') krEval += h.evalKRW; else usEval += h.evalKRW;
    }
    const totalPnl = totalEval - totalCost;
    const totalPnlPct = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;
    const prevEval = totalEval - totalDaily;
    const dailyPct = prevEval > 0 ? (totalDaily / prevEval) * 100 : 0;

    $('#kpi-total-value').textContent = formatMoney(totalEval, 'KRW');
    $('#kpi-market-split').textContent = `국내 ${formatMoney(krEval, 'KRW')} · 미국 ${formatMoney(usEval, 'KRW')}`;
    $('#kpi-total-cost').textContent = formatMoney(totalCost, 'KRW');
    $('#kpi-holdings-count').textContent = `보유 ${state.holdings.length}종목`;

    const pnlCls = dirClass(totalPnl);
    $('#kpi-total-pnl').textContent = formatMoney(totalPnl, 'KRW', true);
    $('#kpi-total-pnl').className = `kpi-value tabular ${pnlCls}`;
    $('#kpi-total-pnl-pct').textContent = formatPct(totalPnlPct);
    $('#kpi-total-pnl-pct').className = `kpi-sub tabular ${pnlCls}`;

    const dayCls = dirClass(totalDaily);
    $('#kpi-daily-pnl').textContent = formatMoney(totalDaily, 'KRW', true);
    $('#kpi-daily-pnl').className = `kpi-value tabular ${dayCls}`;
    $('#kpi-daily-pnl-pct').textContent = `전일 대비 ${formatPct(dailyPct)}`;
    $('#kpi-daily-pnl-pct').className = `kpi-sub tabular ${dayCls}`;

    const realCls = dirClass(state.realizedPnlKRW);
    $('#kpi-realized-pnl').textContent = formatMoney(state.realizedPnlKRW, 'KRW', true);
    $('#kpi-realized-pnl').className = `kpi-value tabular ${realCls}`;
    $('#kpi-tx-count').textContent = `총 거래 ${(state.data.transactions || []).length}건`;
  }

  // ---------- Render: Holdings ----------
  function renderHoldings() {
    $('#count-holdings').textContent = state.holdings.length;
    const tbody = $('#holdings-tbody'), empty = $('#holdings-empty');
    let list = state.holdings.filter(h => state.holdingsFilter === 'ALL' || h.market === state.holdingsFilter);

    const sort = state.holdingsSort;
    list.sort((a, b) => {
      if (sort === 'value_desc') return b.evalKRW - a.evalKRW;
      if (sort === 'pnl_pct_desc') return b.pnlPct - a.pnlPct;
      if (sort === 'pnl_pct_asc') return a.pnlPct - b.pnlPct;
      if (sort === 'pnl_desc') return b.pnlKRW - a.pnlKRW;
      if (sort === 'daily_desc') return b.dayChangePct - a.dayChangePct;
      return a.name.localeCompare(b.name, 'ko');
    });

    if (!list.length) { tbody.innerHTML = ''; empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');

    const unifyKRW = state.data.settings.displayCurrency === 'KRW';
    const totalAll = state.holdings.reduce((s, x) => s + x.evalKRW, 0) || 1;

    tbody.innerHTML = list.map(h => {
      const dayCls = dirClass(h.regularChangePct), pnlCls = dirClass(h.pnlPct);
      const isSelected = state.selectedChart.symbol === h.symbol;
      let extHtml = '';
      if (h.hasExt) {
        const lbl = (h.extMarketName === 'NXT' ? 'NXT ' : '') + (h.extSession === 'PRE' ? '프리' : '애프터');
        extHtml = `<div class="ext-badge ${h.extStatus === 'OPEN' ? 'open' : ''}"><span class="ext-live-dot"></span><span>${lbl} ${formatPrice(h.extPrice, h.currency)}</span> <span class="${dirClass(h.extChangePercent)}">${formatPct(h.extChangePercent)}</span></div>`;
      }
      const evalMain = unifyKRW ? formatMoney(h.evalKRW, 'KRW') : formatMoney(h.evalNative, h.currency);
      const evalSub = (unifyKRW && h.currency === 'USD') ? formatMoney(h.evalNative, 'USD') : `비중 ${((h.evalKRW / totalAll) * 100).toFixed(1)}%`;
      const pnlMain = unifyKRW ? formatMoney(h.pnlKRW, 'KRW', true) : formatMoney(h.pnlNative, h.currency, true);

      return `
        <tr class="clickable ${isSelected ? 'selected-row' : ''}" data-symbol="${escHtml(h.symbol)}" data-name="${escHtml(h.name)}" data-market="${escHtml(h.market)}" data-currency="${escHtml(h.currency)}">
          <td><div class="stock-cell"><div class="stock-name-row"><span class="market-badge ${escHtml(h.market)}">${escHtml(h.market)}</span><span class="stock-name">${escHtml(h.name)}</span></div><span class="stock-symbol">${escHtml(h.symbol)}</span></div></td>
          <td class="num tabular"><div class="cell-main">${formatNumber(h.quantity, Number.isInteger(h.quantity) ? 0 : 4)}주</div><div class="cell-sub">평단 ${formatPrice(h.avgCost, h.currency)}</div></td>
          <td class="num tabular"><div class="cell-main">${formatPrice(h.regularPrice, h.currency)}</div><div class="cell-sub ${dayCls}">${h.hasLive ? '정규 ' + formatPct(h.regularChangePct) : '대기'}</div>${extHtml}</td>
          <td class="num tabular"><div class="cell-main">${evalMain}</div><div class="cell-sub">${evalSub}</div></td>
          <td class="num tabular"><div class="cell-main ${pnlCls}">${pnlMain}</div><span class="pnl-pill ${pnlCls}">${formatPct(h.pnlPct)}</span></td>
          <td class="act"><div class="row-actions"><button class="act-btn buy" data-quick-tx="BUY" data-sym="${escHtml(h.symbol)}">+매수</button><button class="act-btn sell" data-quick-tx="SELL" data-sym="${escHtml(h.symbol)}">-매도</button></div></td>
        </tr>
      `;
    }).join('');
  }

  // ---------- Render: Extended Board ----------
  function renderExtendedBoard() {
    const us = state.extendedBoard.us || [], kr = state.extendedBoard.kr || [];
    const all = [...us, ...kr];
    $('#count-extended').textContent = all.length;
    const list = state.extFilter === 'US' ? us : (state.extFilter === 'KR' ? kr : all);
    const tbody = $('#ext-tbody');
    if (!list.length) { tbody.innerHTML = '<tr><td colspan="6" class="news-empty">프리·애프터마켓 시세를 불러오는 중...</td></tr>'; return; }

    tbody.innerHTML = list.map(it => {
      const ok = it.ok && it.price > 0, cur = it.currency || (it.market === 'KR' ? 'KRW' : 'USD');
      const regCls = ok ? dirClass(it.changePercent) : 'flat';
      const hasExt = Boolean(it.extPrice && it.extPrice > 0);
      const extCls = hasExt ? dirClass(it.extChangePercent) : 'flat';
      let sessionBadge = '<span class="ext-session-tag">대기</span>';
      if (hasExt) {
        const lbl = (it.extMarketName === 'NXT' ? 'NXT ' : 'US ') + (it.extSession === 'PRE' ? '프리' : '애프터') + (it.extStatus === 'OPEN' ? ' ●' : '');
        sessionBadge = `<span class="ext-session-tag ${it.extStatus === 'OPEN' ? 'live' : ''}">${lbl}</span>`;
      }
      return `
        <tr class="clickable ${state.selectedChart.symbol === it.symbol ? 'selected-row' : ''}" data-symbol="${escHtml(it.symbol)}" data-name="${escHtml(it.name)}" data-market="${escHtml(it.market)}" data-currency="${escHtml(cur)}">
          <td><div class="stock-cell"><div class="stock-name-row"><span class="market-badge ${escHtml(it.market)}">${escHtml(it.market)}</span><span class="stock-name">${escHtml(it.name)}</span></div><span class="stock-symbol">${escHtml(it.symbol)}</span></div></td>
          <td class="num tabular"><div class="cell-main">${ok ? formatPrice(it.price, cur) : '--'}</div><div class="cell-sub ${regCls}">정규 ${ok ? formatPct(it.changePercent) : '--'}</div></td>
          <td class="num tabular"><div class="cell-main">${hasExt ? formatPrice(it.extPrice, cur) : '<span style="color:#64748b">정규장</span>'}</div><div style="margin-top:2px;">${sessionBadge}</div></td>
          <td class="num tabular ${extCls}"><strong>${hasExt ? formatPct(it.extChangePercent) : '--'}</strong></td>
          <td class="num hide-mobile">${buildSparklineSVG(it.sparkline, hasExt ? extCls : regCls)}</td>
          <td class="act"><div class="row-actions"><button class="act-btn" data-ext-watch="${escHtml(it.symbol)}" title="관심 추가">★</button><button class="act-btn buy" data-ext-buy="${escHtml(it.symbol)}">+매수</button></div></td>
        </tr>
      `;
    }).join('');
  }

  async function refreshExtendedBoard() {
    try {
      const res = await apiGet('/api/extended');
      state.extendedBoard = { us: res.us || [], kr: res.kr || [] };
      for (const it of [...state.extendedBoard.us, ...state.extendedBoard.kr]) {
        if (it && it.symbol && it.ok) state.quotes[it.symbol] = it;
      }
      renderExtendedBoard();
      updateChartHeader();
    } catch {}
  }

  // ---------- Render: Transactions ----------
  function renderTransactions() {
    const all = state.data.transactions || [];
    $('#count-transactions').textContent = all.length;
    const search = ($('#tx-search').value || '').trim().toLowerCase(), filter = $('#tx-type-filter').value;
    const filtered = all.filter(tx => {
      if (filter === 'BUY' && tx.type !== 'BUY') return false;
      if (filter === 'SELL' && tx.type !== 'SELL') return false;
      if (filter === 'KR' && tx.market !== 'KR') return false;
      if (filter === 'US' && tx.market !== 'US') return false;
      if (search && !`${tx.name} ${tx.symbol} ${tx.memo || ''}`.toLowerCase().includes(search)) return false;
      return true;
    }).sort((a, b) => b.date.localeCompare(a.date));

    const tbody = $('#tx-tbody'), empty = $('#tx-empty');
    if (!filtered.length) { tbody.innerHTML = ''; empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');
    tbody.innerHTML = filtered.map(tx => {
      const total = (Number(tx.quantity) || 0) * (Number(tx.price) || 0);
      const cur = tx.currency || (tx.market === 'KR' ? 'KRW' : 'USD');
      return `
        <tr>
          <td class="tabular">${escHtml(tx.date)}</td>
          <td><span class="tx-type-badge ${escHtml(tx.type)}">${tx.type === 'BUY' ? '매수' : '매도'}</span></td>
          <td><div class="stock-name-row"><span class="market-badge ${escHtml(tx.market)}">${escHtml(tx.market)}</span><strong>${escHtml(tx.name)}</strong></div></td>
          <td class="num tabular">${formatNumber(tx.quantity, Number.isInteger(Number(tx.quantity)) ? 0 : 4)}</td>
          <td class="num tabular">${formatPrice(tx.price, cur)}</td>
          <td class="num tabular"><strong>${formatMoney(total, cur)}</strong></td>
          <td class="memo-cell hide-mobile">${escHtml(tx.memo || '-')}</td>
          <td class="act"><div class="row-actions"><button class="act-btn" data-edit-tx="${escHtml(tx.id)}">수정</button><button class="act-btn del" data-del-tx="${escHtml(tx.id)}">삭제</button></div></td>
        </tr>
      `;
    }).join('');
  }

  // ---------- Render: Watchlist ----------
  function renderWatchlist() {
    const list = state.data.watchlist || [];
    $('#count-watchlist').textContent = list.length;
    const tbody = $('#watch-tbody'), empty = $('#watch-empty');
    if (!list.length) { tbody.innerHTML = ''; empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');

    tbody.innerHTML = list.map(w => {
      const q = state.quotes[w.symbol], ok = q && q.ok && q.price > 0;
      const cls = ok ? dirClass(q.changePercent) : 'flat', cur = w.currency || (w.market === 'KR' ? 'KRW' : 'USD');
      let extHtml = '';
      if (q && q.extPrice && q.extPrice > 0) {
        const lbl = (q.extMarketName === 'NXT' ? 'NXT ' : '') + (q.extSession === 'PRE' ? '프리' : '애프터');
        extHtml = `<div class="ext-badge ${q.extStatus === 'OPEN' ? 'open' : ''}"><span class="ext-live-dot"></span><span>${lbl} ${formatPrice(q.extPrice, cur)}</span> <span class="${dirClass(q.extChangePercent)}">${formatPct(q.extChangePercent)}</span></div>`;
      }
      return `
        <tr class="clickable ${state.selectedChart.symbol === w.symbol ? 'selected-row' : ''}" data-symbol="${escHtml(w.symbol)}" data-name="${escHtml(w.name)}" data-market="${escHtml(w.market)}" data-currency="${escHtml(cur)}">
          <td><div class="stock-cell"><div class="stock-name-row"><span class="market-badge ${escHtml(w.market)}">${escHtml(w.market)}</span><span class="stock-name">${escHtml(w.name)}</span></div><span class="stock-symbol">${escHtml(w.symbol)}</span></div></td>
          <td class="num tabular"><div><strong>${ok ? formatPrice(q.price, cur) : '--'}</strong></div>${extHtml}</td>
          <td class="num tabular ${cls}">${ok ? formatPct(q.changePercent) : '--'}</td>
          <td class="num hide-mobile">${buildSparklineSVG(q && q.sparkline, cls)}</td>
          <td class="act"><div class="row-actions"><button class="act-btn buy" data-watch-buy="${escHtml(w.symbol)}">+매수</button><button class="act-btn del" data-watch-del="${escHtml(w.symbol)}">삭제</button></div></td>
        </tr>
      `;
    }).join('');
  }

  // ---------- Interactive Canvas Price Chart (Mouse + Touch) ----------
  async function loadChart(symbol, name, market, currency, scrollOnMobile = false) {
    if (symbol) state.selectedChart = { symbol, name: name || symbol, market: market || 'US', currency: currency || (market === 'KR' ? 'KRW' : 'USD') };
    const sel = state.selectedChart;
    $('#chart-market-badge').textContent = sel.market === 'FUT' ? '선물' : sel.market;
    $('#chart-market-badge').className = `market-badge ${sel.market}`;
    $('#chart-name').textContent = sel.name;
    $('#chart-symbol').textContent = sel.symbol;
    $('#chart-loading').classList.remove('hidden');

    renderIndices(); renderHoldings(); renderWatchlist(); renderExtendedBoard();
    if (scrollOnMobile && window.innerWidth <= 768) {
      $('#sec-chart').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    try {
      state.chartData = await apiGet(`/api/chart?symbol=${encodeURIComponent(sel.symbol)}&range=${encodeURIComponent(state.chartRange)}`);
      updateChartHeader();
      drawPriceChart();
    } catch {
      state.chartData = null;
      drawPriceChart();
    } finally {
      $('#chart-loading').classList.add('hidden');
    }
  }

  function updateChartHeader() {
    const d = state.chartData, sel = state.selectedChart;
    const held = state.holdings.find(h => h.symbol === sel.symbol);
    const isIdx = sel.symbol.startsWith('^') || sel.symbol.endsWith('=F') || sel.market === 'FX' || sel.market === 'FUT';
    const idxSuffix = sel.symbol === 'KRW=X' ? '원' : (sel.symbol === '^TNX' ? '%' : '');

    if (d && d.ok) {
      const cur = sel.market === 'FX' ? 'FX' : (d.currency || sel.currency);
      $('#chart-price').textContent = isIdx ? formatNumber(d.price, sel.symbol === '^TNX' ? 3 : 2) + idxSuffix : formatPrice(d.price, cur);
      const cls = dirClass(d.change);
      const rMap = { '1d': '오늘', '5d': '5일', '1mo': '1개월', '3mo': '3개월', '6mo': '6개월', '1y': '1년', '5y': '5년' };
      const chgEl = $('#chart-change');
      chgEl.textContent = `${rMap[state.chartRange] || ''} ${d.change > 0 ? '+' : ''}${formatNumber(d.change, cur === 'KRW' && !isIdx ? 0 : 2)} (${formatPct(d.changePercent)})`;
      chgEl.className = `chart-change tabular ${cls}`;
    } else {
      $('#chart-price').textContent = '--';
      $('#chart-change').textContent = '시세 데이터 없음';
      $('#chart-change').className = 'chart-change flat';
    }

    const extPill = $('#chart-ext-pill');
    const liveQ = state.quotes[sel.symbol];
    if (liveQ && liveQ.extPrice && liveQ.extPrice > 0) {
      const lbl = (liveQ.extMarketName === 'NXT' ? 'NXT ' : '') + (liveQ.extSession === 'PRE' ? '프리마켓' : '애프터마켓');
      extPill.innerHTML = `<span>🌙 ${lbl} ${formatPrice(liveQ.extPrice, liveQ.currency || sel.currency)}</span> <strong class="${dirClass(liveQ.extChangePercent)}">${formatPct(liveQ.extChangePercent)}</strong>`;
      extPill.classList.remove('hidden');
    } else {
      extPill.classList.add('hidden');
    }

    const avgPill = $('#chart-avg-pill');
    if (held) {
      const diffPct = held.avgCost > 0 ? ((held.currentPrice - held.avgCost) / held.avgCost) * 100 : 0;
      avgPill.innerHTML = `<span>● 내 평단 ${formatPrice(held.avgCost, held.currency)}</span> · <strong>${formatPct(diffPct)}</strong>`;
      avgPill.classList.remove('hidden');
    } else {
      avgPill.classList.add('hidden');
    }
  }

  function drawPriceChart() {
    const canvas = $('#price-chart-canvas'), wrap = $('#chart-canvas-wrap');
    const dpr = window.devicePixelRatio || 1;
    const W = wrap.clientWidth || 340, H = wrap.clientHeight || 220;
    canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const d = state.chartData, pts = (d && d.points) || [];
    if (pts.length < 2) {
      ctx.fillStyle = '#64748b'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('표시할 차트 데이터가 없습니다.', W / 2, H / 2);
      return;
    }

    const sel = state.selectedChart, held = state.holdings.find(h => h.symbol === sel.symbol);
    const avgPrice = held ? held.avgCost : null;
    const isKRW = d.currency === 'KRW' && !sel.symbol.startsWith('^') && !sel.symbol.endsWith('=F');
    const padL = 8, padR = 72, padT = 14, padB = 24;
    const plotW = W - padL - padR, plotH = H - padT - padB;

    let minP = Infinity, maxP = -Infinity, maxV = 0;
    for (const p of pts) {
      const lo = state.chartType === 'candle' ? p.l : p.c, hi = state.chartType === 'candle' ? p.h : p.c;
      if (lo < minP) minP = lo; if (hi > maxP) maxP = hi; if (p.v > maxV) maxV = p.v;
    }
    if (avgPrice && avgPrice > 0) { minP = Math.min(minP, avgPrice); maxP = Math.max(maxP, avgPrice); }
    const margin = (maxP - minP) * 0.08 || maxP * 0.02 || 1;
    minP -= margin; maxP += margin;
    const span = maxP - minP || 1;
    const xOf = (i) => padL + (i / (pts.length - 1)) * plotW;
    const yOf = (val) => padT + (1 - (val - minP) / span) * plotH;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)'; ctx.lineWidth = 1; ctx.fillStyle = '#64748b'; ctx.font = '10.5px Consolas, monospace'; ctx.textAlign = 'left';
    for (let t = 0; t <= 4; t++) {
      const v = minP + (span * t) / 4, y = Math.round(yOf(v)) + 0.5;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillText(isKRW ? formatNumber(Math.round(v), 0) : formatNumber(v, v > 1000 ? 0 : 2), W - padR + 5, y + 3.5);
    }

    ctx.textAlign = 'center';
    for (let i = 0; i < 4; i++) {
      const idx = Math.floor((i / 3) * (pts.length - 1)), dt = new Date(pts[idx].t * 1000);
      const txt = state.chartRange === '1d' ? `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}` : `${dt.getMonth() + 1}/${dt.getDate()}`;
      ctx.fillText(txt, xOf(idx), H - 6);
    }

    if (maxV > 0) {
      const volH = plotH * 0.18, barW = Math.max(1.5, (plotW / pts.length) * 0.6);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
      for (let i = 0; i < pts.length; i++) { const bh = (pts[i].v / maxV) * volH; ctx.fillRect(xOf(i) - barW / 2, padT + plotH - bh, barW, bh); }
    }

    const cs = getComputedStyle(document.body);
    const upColor = cs.getPropertyValue('--up').trim() || '#f04452', downColor = cs.getPropertyValue('--down').trim() || '#3182f6';
    const isPeriodUp = pts[pts.length - 1].c >= pts[0].c, lineColor = isPeriodUp ? upColor : downColor;

    if (state.chartType === 'area') {
      const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      grad.addColorStop(0, document.body.classList.contains('scheme-us') ? (isPeriodUp ? 'rgba(16,185,129,0.25)' : 'rgba(239,68,68,0.25)') : (isPeriodUp ? 'rgba(240,68,82,0.25)' : 'rgba(49,130,246,0.25)'));
      grad.addColorStop(1, 'rgba(15,23,42,0)');
      ctx.beginPath(); ctx.moveTo(xOf(0), padT + plotH);
      for (let i = 0; i < pts.length; i++) ctx.lineTo(xOf(i), yOf(pts[i].c));
      ctx.lineTo(xOf(pts.length - 1), padT + plotH); ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) i === 0 ? ctx.moveTo(xOf(i), yOf(pts[i].c)) : ctx.lineTo(xOf(i), yOf(pts[i].c));
      ctx.strokeStyle = lineColor; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
    } else {
      const cw = Math.max(2, Math.min(10, (plotW / pts.length) * 0.68));
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], x = xOf(i), cc = p.c >= p.o ? upColor : downColor;
        ctx.strokeStyle = cc; ctx.fillStyle = cc; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, yOf(p.h)); ctx.lineTo(x, yOf(p.l)); ctx.stroke();
        const top = yOf(Math.max(p.o, p.c)), bot = yOf(Math.min(p.o, p.c));
        ctx.fillRect(x - cw / 2, top, cw, Math.max(1.5, bot - top));
      }
    }

    if (avgPrice && avgPrice > 0) {
      const ay = Math.round(yOf(avgPrice)) + 0.5;
      ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(padL, ay); ctx.lineTo(W - padR, ay); ctx.stroke(); ctx.restore();
      const tagY = Math.max(padT + 9, Math.min(padT + plotH - 9, ay));
      ctx.fillStyle = '#f59e0b'; ctx.fillRect(W - padR + 2, tagY - 9, padR - 4, 17);
      ctx.fillStyle = '#0b0f19'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('평단 ' + (isKRW ? formatNumber(Math.round(avgPrice), 0) : formatNumber(avgPrice, 2)), W - padR / 2, tagY + 3.5);
    }

    if (state.chartHoverIdx >= 0 && state.chartHoverIdx < pts.length) {
      const p = pts[state.chartHoverIdx], hx = xOf(state.chartHoverIdx), hy = yOf(p.c);
      ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(226,232,240,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(hx, padT); ctx.lineTo(hx, padT + plotH); ctx.moveTo(padL, hy); ctx.lineTo(W - padR, hy); ctx.stroke(); ctx.restore();
      ctx.beginPath(); ctx.arc(hx, hy, 4.2, 0, Math.PI * 2); ctx.fillStyle = lineColor; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  }

  function setupChartPointer() {
    const canvas = $('#price-chart-canvas'), tip = $('#chart-tooltip');
    function handleX(clientX) {
      const d = state.chartData, pts = (d && d.points) || [];
      if (pts.length < 2) return;
      const rect = canvas.getBoundingClientRect();
      const plotW = rect.width - 80;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left - 8) / plotW));
      const idx = Math.round(ratio * (pts.length - 1));
      state.chartHoverIdx = idx;
      drawPriceChart();

      const p = pts[idx], dt = new Date(p.t * 1000);
      const dateStr = state.chartRange === '1d' || state.chartRange === '5d'
        ? `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
        : `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const sel = state.selectedChart, held = state.holdings.find(h => h.symbol === sel.symbol);
      const isIdx = sel.symbol.startsWith('^') || sel.symbol.endsWith('=F') || sel.market === 'FX' || sel.market === 'FUT';
      const fmtP = (v) => isIdx ? formatNumber(v, sel.symbol === '^TNX' ? 3 : 2) : formatPrice(v, d.currency || sel.currency);
      const extra = (held && held.avgCost > 0) ? `<div class="${dirClass((p.c - held.avgCost) / held.avgCost)}">평단 대비: ${formatPct(((p.c - held.avgCost) / held.avgCost) * 100)}</div>` : '';
      tip.innerHTML = `<div style="color:#94a3b8">${dateStr}</div><div>종가 <strong class="tabular">${fmtP(p.c)}</strong></div>${extra}`;
      tip.classList.remove('hidden');
    }
    const clearHover = () => { state.chartHoverIdx = -1; tip.classList.add('hidden'); drawPriceChart(); };
    canvas.addEventListener('mousemove', (e) => handleX(e.clientX));
    canvas.addEventListener('mouseleave', clearHover);
    canvas.addEventListener('touchstart', (e) => { if (e.touches[0]) handleX(e.touches[0].clientX); }, { passive: true });
    canvas.addEventListener('touchmove', (e) => { if (e.touches[0]) handleX(e.touches[0].clientX); }, { passive: true });
    canvas.addEventListener('touchend', clearHover);
  }

  // ---------- Allocation & News ----------
  function renderAllocation() {
    const mode = state.allocMode, allocBody = $('#alloc-body'), retBars = $('#return-bars');
    if (mode === 'return') {
      allocBody.classList.add('hidden'); retBars.classList.remove('hidden');
      if (!state.holdings.length) { retBars.innerHTML = '<div class="news-empty">보유 종목을 추가하면 수익률 비교가 표시됩니다.</div>'; return; }
      const sorted = [...state.holdings].sort((a, b) => b.pnlPct - a.pnlPct);
      const maxAbs = Math.max(5, ...sorted.map(h => Math.abs(h.pnlPct)));
      retBars.innerHTML = sorted.map(h => {
        const cls = dirClass(h.pnlPct);
        return `<div class="ret-bar-row"><div class="ret-bar-top"><span>${escHtml(h.name)}</span><span class="tabular ${cls}">${formatPct(h.pnlPct)} (${formatMoney(h.pnlKRW, 'KRW', true)})</span></div><div class="ret-bar-track"><div class="ret-bar-fill ${cls}" style="width:${Math.min(100, (Math.abs(h.pnlPct) / maxAbs) * 100).toFixed(1)}%"></div></div></div>`;
      }).join('');
      return;
    }

    allocBody.classList.remove('hidden'); retBars.classList.add('hidden');
    const total = state.holdings.reduce((s, h) => s + h.evalKRW, 0);
    $('#donut-center-val').textContent = total >= 100000000 ? `${(total / 100000000).toFixed(2)}억` : total >= 10000 ? `${formatNumber(Math.round(total / 10000), 0)}만원` : formatMoney(total, 'KRW');

    let slices = [];
    if (mode === 'stock') {
      slices = [...state.holdings].sort((a, b) => b.evalKRW - a.evalKRW).map((h, i) => ({ name: h.name, value: h.evalKRW, color: PALETTE[i % PALETTE.length] }));
    } else {
      const kr = state.holdings.filter(h => h.market === 'KR').reduce((s, h) => s + h.evalKRW, 0);
      const us = state.holdings.filter(h => h.market === 'US').reduce((s, h) => s + h.evalKRW, 0);
      if (kr > 0) slices.push({ name: '국내 주식', value: kr, color: '#3b82f6' });
      if (us > 0) slices.push({ name: '미국 주식', value: us, color: '#a855f7' });
    }

    const canvas = $('#alloc-canvas'), dpr = window.devicePixelRatio || 1, size = 150;
    canvas.width = size * dpr; canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, size, size);
    const cx = 75, cy = 75, r = 58, lw = 17;
    if (total <= 0 || !slices.length) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(148,163,184,0.16)'; ctx.lineWidth = lw; ctx.stroke();
      $('#alloc-legend').innerHTML = '<div class="news-empty">종목을 등록하면 비중이 표시됩니다.</div>';
      return;
    }
    let angle = -Math.PI / 2;
    for (const s of slices) {
      const sweep = (s.value / total) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(cx, cy, r, angle, angle + sweep); ctx.strokeStyle = s.color; ctx.lineWidth = lw; ctx.stroke();
      angle += sweep;
    }
    $('#alloc-legend').innerHTML = slices.map(s => `<div class="legend-item"><div class="legend-left"><span class="legend-dot" style="background:${s.color}"></span><span class="legend-name">${escHtml(s.name)}</span></div><div class="legend-right tabular"><span class="legend-pct">${((s.value / total) * 100).toFixed(1)}%</span><span class="legend-val">${formatMoney(s.value, 'KRW')}</span></div></div>`).join('');
  }

  async function loadNews(category) {
    if (category) state.newsCategory = category;
    const listEl = $('#news-list');
    listEl.innerHTML = '<div class="news-empty">뉴스를 불러오는 중...</div>';
    let url = `/api/news?category=${encodeURIComponent(state.newsCategory)}`;
    if (state.newsCategory === 'holdings') {
      const names = state.holdings.slice(0, 4).map(h => h.name.replace(/\s*\(.*?\)\s*/g, '').trim()).filter(Boolean);
      url += `&q=${encodeURIComponent(names.length ? names.join(' OR ') : '주식 증시')}`;
    }
    try {
      const res = await apiGet(url);
      const arts = res.articles || [];
      if (!arts.length) { listEl.innerHTML = '<div class="news-empty">표시할 뉴스가 없습니다.</div>'; return; }
      listEl.innerHTML = arts.map(a => `<a class="news-item" href="${escHtml(a.link)}" target="_blank" rel="noopener noreferrer"><div class="news-title">${escHtml(a.title)}</div><div class="news-meta"><span class="news-source">${escHtml(a.source || '뉴스')}</span><span>${relativeTime(a.timestamp)}</span></div></a>`).join('');
    } catch { listEl.innerHTML = '<div class="news-empty">뉴스를 불러오지 못했습니다.</div>'; }
  }

  // ---------- Sync Market Data ----------
  async function refreshMarketData() {
    $('#btn-refresh').querySelector('svg').classList.add('spin');
    try {
      const symSet = new Set();
      for (const tx of (state.data.transactions || [])) if (tx.symbol) symSet.add(String(tx.symbol).toUpperCase());
      for (const w of (state.data.watchlist || [])) if (w.symbol) symSet.add(String(w.symbol).toUpperCase());
      const [idxRes, qRes] = await Promise.all([
        apiGet('/api/indices'),
        apiGet(`/api/quotes?symbols=${encodeURIComponent(Array.from(symSet).join(','))}`)
      ]);
      state.indices = idxRes.indices || [];
      state.quotes = { ...state.quotes, ...(qRes.quotes || {}) };
      if (qRes.fxRate && qRes.fxRate > 500) state.fxRate = qRes.fxRate;

      const ok = Boolean(idxRes.ok || qRes.ok);
      $('#sync-badge').classList.toggle('offline', !ok);
      $('#sync-text').textContent = ok ? `실시간 · ${(qRes.updatedAt || '').slice(11, 19)}` : '지연/오프라인';

      computePortfolio(); renderIndices(); renderKPIs(); renderHoldings(); renderWatchlist(); renderAllocation(); updateChartHeader();
    } catch {
      $('#sync-badge').classList.add('offline');
      $('#sync-text').textContent = '연결 재시도 중';
    } finally {
      $('#btn-refresh').querySelector('svg').classList.remove('spin');
    }
  }

  // ---------- Autocomplete & Transaction Modal ----------
  function attachStockAutocomplete(inputEl, dropdownEl, onSelect) {
    let timer = null;
    async function doSearch(q) {
      try {
        const items = (await apiGet(`/api/search?q=${encodeURIComponent(q)}`)).results || [];
        if (!items.length) { dropdownEl.innerHTML = '<div class="ac-item" style="color:#64748b">검색 결과 없음 (티커 직접 입력 가능)</div>'; dropdownEl.classList.remove('hidden'); return; }
        dropdownEl.innerHTML = items.map((it, i) => `<div class="ac-item" data-idx="${i}"><span class="ac-name">${escHtml(it.name)}</span><span class="ac-right"><span class="ac-sym">${escHtml(it.symbol)}</span><span class="market-badge ${escHtml(it.market)}">${escHtml(it.exchange || it.market)}</span></span></div>`).join('');
        dropdownEl.classList.remove('hidden');
        dropdownEl.querySelectorAll('.ac-item[data-idx]').forEach(el => {
          el.addEventListener('mousedown', (ev) => { ev.preventDefault(); dropdownEl.classList.add('hidden'); onSelect(items[parseInt(el.dataset.idx, 10)]); });
        });
      } catch { dropdownEl.classList.add('hidden'); }
    }
    inputEl.addEventListener('focus', () => doSearch(inputEl.value.trim()));
    inputEl.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => doSearch(inputEl.value.trim()), 200); });
    inputEl.addEventListener('blur', () => setTimeout(() => dropdownEl.classList.add('hidden'), 180));
  }

  function openTxModal(opts = {}) {
    const isEdit = Boolean(opts.tx), tx = opts.tx || {};
    $('#modal-tx-title').textContent = isEdit ? '거래 내역 수정' : '매수 / 매도 거래 기록';
    $('#tx-id').value = tx.id || '';
    state.txModalType = opts.type || tx.type || 'BUY';
    $$('#modal-tx .type-btn').forEach(b => b.classList.toggle('active', b.dataset.txtype === state.txModalType));

    const sym = opts.symbol || tx.symbol || '', name = opts.name || tx.name || '';
    const market = opts.market || tx.market || 'KR';
    $('#tx-stock-search').value = name;
    $('#tx-symbol').value = sym;
    $('#tx-market').value = market;
    $('#tx-date').value = tx.date || new Date().toISOString().slice(0, 10);
    $('#tx-qty').value = tx.quantity != null ? tx.quantity : '';
    $('#tx-price').value = tx.price != null ? tx.price : '';
    $('#tx-fee').value = tx.fee != null ? tx.fee : 0;
    $('#tx-memo').value = tx.memo || '';
    state.txLivePrice = null;

    if (sym) fetchLiveHintForModal(sym, name, market);
    else $('#tx-selected-bar').classList.add('hidden');

    updateTxPreview();
    $('#tx-stock-dropdown').classList.add('hidden');
    $('#modal-tx').classList.remove('hidden');
    setTimeout(() => (sym ? $('#tx-qty') : $('#tx-stock-search')).focus(), 60);
  }

  async function fetchLiveHintForModal(symbol, name, market) {
    $('#tx-selected-bar').classList.remove('hidden');
    $('#tx-selected-info').textContent = `${name || symbol} 시세 조회 중...`;
    try {
      const q = (await apiGet(`/api/quotes?symbols=${encodeURIComponent(symbol)}`)).quotes?.[symbol.toUpperCase()];
      if (q && q.ok && q.price > 0) {
        state.txLivePrice = q.extPrice || q.price;
        $('#tx-selected-info').textContent = `현재가 ${formatPrice(q.price, market === 'KR' ? 'KRW' : 'USD')}` + (q.extPrice ? ` (시간외 ${formatPrice(q.extPrice, market === 'KR' ? 'KRW' : 'USD')})` : '');
      } else $('#tx-selected-info').textContent = `${name || symbol} 선택됨`;
    } catch { $('#tx-selected-info').textContent = `${name || symbol} 선택됨`; }
  }

  function updateTxPreview() {
    const qty = Number($('#tx-qty').value) || 0, price = Number($('#tx-price').value) || 0, fee = Number($('#tx-fee').value) || 0;
    const cur = $('#tx-market').value === 'KR' ? 'KRW' : 'USD';
    $('#tx-currency-label').textContent = cur;
    const total = qty * price + (state.txModalType === 'BUY' ? fee : -fee);
    let txt = formatMoney(total, cur) + (cur === 'USD' && total > 0 ? ` (약 ${formatMoney(total * state.fxRate, 'KRW')})` : '');

    const sym = ($('#tx-symbol').value || '').trim().toUpperCase();
    const held = !$('#tx-id').value && sym ? state.holdings.find(h => h.symbol === sym) : null;
    if (held && state.txModalType === 'BUY' && qty > 0 && price > 0) {
      const newQty = held.quantity + qty, newAvg = (held.totalCost + qty * price + fee) / newQty, diff = newAvg - held.avgCost;
      const diffStr = `${diff > 0 ? '+' : ''}${cur === 'KRW' ? formatNumber(Math.round(diff), 0) + '원' : '$' + formatNumber(diff, 2)}`;
      $('#tx-preview-total').innerHTML = `<div>${escHtml(txt)}</div><div style="font-size:11.5px;font-weight:600;color:#fbbf24;margin-top:2px;">매수 후: ${formatNumber(newQty, Number.isInteger(newQty) ? 0 : 4)}주 · 평단 ${escHtml(formatPrice(newAvg, cur))} (${escHtml(diffStr)})</div>`;
    } else $('#tx-preview-total').textContent = txt;
  }

  // ---------- CSV & JSON Backup ----------
  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime }), url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
  }

  function exportCSV() {
    const txs = state.data.transactions || [];
    if (!txs.length) return showToast('내보낼 거래 내역이 없습니다.', 'error');
    const rows = txs.map(t => [t.date, t.type === 'BUY' ? '매수' : '매도', t.symbol, t.name, t.market, t.quantity, t.price, t.currency || (t.market === 'KR' ? 'KRW' : 'USD'), t.fee || 0, `"${String(t.memo || '').replace(/"/g, '""')}"`].join(','));
    downloadFile('\uFEFF날짜,구분,종목코드,종목명,시장,수량,단가,통화,수수료,메모\r\n' + rows.join('\r\n'), `stockpulse_${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
    showToast('CSV 파일로 내보냈습니다.', 'success');
  }

  function parseCsvText(text) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean), parsed = [];
    for (let i = 0; i < lines.length; i++) {
      const cols = lines[i].split(',').map(c => c.trim().replace(/^"|"$/g, ''));
      if (cols.length < 7 || (i === 0 && (cols[0].includes('날짜') || cols[0].toLowerCase().includes('date')))) continue;
      const type = (cols[1].toUpperCase() === 'SELL' || cols[1] === '매도') ? 'SELL' : 'BUY';
      let symbol = cols[2].toUpperCase(), market = (cols[4] || '').toUpperCase();
      if (market !== 'KR' && market !== 'US') market = (symbol.endsWith('.KS') || symbol.endsWith('.KQ') || /^\d{6}$/.test(symbol)) ? 'KR' : 'US';
      if (market === 'KR' && /^\d{6}$/.test(symbol)) symbol += '.KS';
      const quantity = parseFloat(cols[5]), price = parseFloat(cols[6]);
      if (!cols[0] || !symbol || isNaN(quantity) || quantity <= 0 || isNaN(price) || price < 0) continue;
      const fee = parseFloat(cols.length >= 10 ? cols[8] : cols[7]) || 0;
      const memo = (cols.length >= 10 ? cols[9] : cols[8]) || '';
      parsed.push({ id: `tx_csv_${Date.now()}_${i}`, date: cols[0], type, symbol, name: cols[3] || symbol, market, currency: market === 'KR' ? 'KRW' : 'USD', quantity, price, fee, memo });
    }
    state.parsedCsvRows = parsed;
    $('#csv-preview-wrap').classList.toggle('hidden', !parsed.length);
    $('#btn-csv-confirm').disabled = !parsed.length;
    if (parsed.length) {
      $('#csv-preview-header').textContent = `총 ${parsed.length}건 인식됨`;
      $('#csv-preview-tbody').innerHTML = parsed.slice(0, 30).map(r => `<tr><td>${escHtml(r.date)}</td><td><span class="tx-type-badge ${r.type}">${r.type === 'BUY' ? '매수' : '매도'}</span></td><td>${escHtml(r.symbol)}</td><td>${escHtml(r.name)}</td><td>${r.market}</td><td class="num">${r.quantity}</td><td class="num">${formatPrice(r.price, r.currency)}</td></tr>`).join('');
    }
  }

  function applySettingsUI() {
    const scheme = state.data.settings.colorScheme || 'kr';
    document.body.classList.toggle('scheme-us', scheme === 'us');
    document.body.classList.toggle('scheme-kr', scheme !== 'us');
    $('#btn-scheme-toggle').textContent = scheme === 'kr' ? '▲빨강/▼파랑' : '▲초록/▼빨강';
    $('#btn-currency-toggle').textContent = state.data.settings.displayCurrency === 'KRW' ? '₩ 원화통합' : '$ 원통화';
    const useExt = state.data.settings.useExtendedPrices !== false;
    $('#btn-ext-toggle').classList.toggle('active-toggle', useExt);
    $('#btn-ext-toggle').textContent = useExt ? '🌙 프리·애프터 ON' : '🌙 프리·애프터 OFF';
  }

  function switchTab(tabName) {
    $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabName));
    $$('.tab-pane').forEach(p => p.classList.toggle('active', p.id === `pane-${tabName}`));
    state.activeTab = tabName;
  }

  // ---------- Bind Events ----------
  function bindEvents() {
    $('#btn-dismiss-privacy').addEventListener('click', () => {
      localStorage.setItem(PRIVACY_DISMISSED_KEY, '1');
      $('#privacy-banner').classList.add('hidden');
    });

    $('#btn-scheme-toggle').addEventListener('click', () => { state.data.settings.colorScheme = state.data.settings.colorScheme === 'kr' ? 'us' : 'kr'; applySettingsUI(); saveData(); drawPriceChart(); });
    $('#btn-currency-toggle').addEventListener('click', () => { state.data.settings.displayCurrency = state.data.settings.displayCurrency === 'KRW' ? 'NATIVE' : 'KRW'; applySettingsUI(); saveData(); renderHoldings(); });
    $('#btn-ext-toggle').addEventListener('click', () => { state.data.settings.useExtendedPrices = !(state.data.settings.useExtendedPrices !== false); applySettingsUI(); saveData(); computePortfolio(); renderKPIs(); renderHoldings(); renderAllocation(); updateChartHeader(); });
    $('#btn-refresh').addEventListener('click', () => { refreshMarketData(); refreshExtendedBoard(); loadChart(); showToast('최신 시세를 불러오는 중입니다.'); });
    $('#header-fx').addEventListener('click', () => loadChart('KRW=X', '원/달러 환율', 'FX', 'KRW', true));

    // Mobile Bottom Nav
    $('#mobile-bottom-nav').addEventListener('click', (e) => {
      const btn = e.target.closest('.mnav-btn');
      if (!btn) return;
      const act = btn.dataset.mnav;
      if (act === 'add') return openTxModal({ type: 'BUY' });
      $$('.mnav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (act === 'market') $('#sec-market').scrollIntoView({ behavior: 'smooth' });
      else if (act === 'holdings') { switchTab('holdings'); $('#sec-portfolio').scrollIntoView({ behavior: 'smooth' }); }
      else if (act === 'extended') { switchTab('extended'); $('#sec-tabs').scrollIntoView({ behavior: 'smooth' }); }
      else if (act === 'chart') $('#sec-chart').scrollIntoView({ behavior: 'smooth' });
    });

    $('#index-filter-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('.pill'); if (!btn) return;
      $$('#index-filter-pills .pill').forEach(p => p.classList.remove('active')); btn.classList.add('active');
      state.indexFilter = btn.dataset.market; renderIndices();
    });

    $('#indices-grid').addEventListener('click', (e) => {
      const fut = e.target.closest('.index-fut-badge');
      if (fut && fut.dataset.futSymbol) return loadChart(fut.dataset.futSymbol, fut.dataset.futName, 'FUT', 'USD', true);
      const card = e.target.closest('.index-card');
      if (card && card.dataset.symbol) loadChart(card.dataset.symbol, card.dataset.name, card.dataset.market, card.dataset.currency, true);
    });

    $$('.tab').forEach(tab => tab.addEventListener('click', () => switchTab(tab.dataset.tab)));

    $('#holdings-market-filter').addEventListener('click', (e) => {
      const btn = e.target.closest('.pill'); if (!btn) return;
      $$('#holdings-market-filter .pill').forEach(p => p.classList.remove('active')); btn.classList.add('active');
      state.holdingsFilter = btn.dataset.val; renderHoldings();
    });
    $('#holdings-sort').addEventListener('change', (e) => { state.holdingsSort = e.target.value; renderHoldings(); });

    $('#holdings-tbody').addEventListener('click', (e) => {
      const qBtn = e.target.closest('[data-quick-tx]');
      if (qBtn) { const h = state.holdings.find(x => x.symbol === qBtn.dataset.sym); if (h) openTxModal({ type: qBtn.dataset.quickTx, symbol: h.symbol, name: h.name, market: h.market }); return; }
      const tr = e.target.closest('tr[data-symbol]');
      if (tr) loadChart(tr.dataset.symbol, tr.dataset.name, tr.dataset.market, tr.dataset.currency, true);
    });

    $('#ext-market-filter').addEventListener('click', (e) => {
      const btn = e.target.closest('.pill'); if (!btn) return;
      $$('#ext-market-filter .pill').forEach(p => p.classList.remove('active')); btn.classList.add('active');
      state.extFilter = btn.dataset.val; renderExtendedBoard();
    });

    $('#ext-tbody').addEventListener('click', (e) => {
      const allExt = [...(state.extendedBoard.us || []), ...(state.extendedBoard.kr || [])];
      const buyBtn = e.target.closest('[data-ext-buy]');
      if (buyBtn) { const it = allExt.find(x => x.symbol === buyBtn.dataset.extBuy); if (it) openTxModal({ type: 'BUY', symbol: it.symbol, name: it.name, market: it.market }); return; }
      const wBtn = e.target.closest('[data-ext-watch]');
      if (wBtn) {
        const it = allExt.find(x => x.symbol === wBtn.dataset.extWatch);
        if (it && !state.data.watchlist.some(w => w.symbol === it.symbol)) {
          state.data.watchlist.unshift({ symbol: it.symbol, name: it.name, market: it.market, currency: it.currency });
          saveData(); renderWatchlist(); showToast(`${it.name}을(를) 관심 종목에 추가했습니다.`, 'success');
        } else showToast('이미 관심 종목에 등록되어 있습니다.');
        return;
      }
      const tr = e.target.closest('tr[data-symbol]');
      if (tr) loadChart(tr.dataset.symbol, tr.dataset.name, tr.dataset.market, tr.dataset.currency, true);
    });

    $('#tx-search').addEventListener('input', renderTransactions);
    $('#tx-type-filter').addEventListener('change', renderTransactions);
    $('#tx-tbody').addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-edit-tx]');
      if (editBtn) { const tx = state.data.transactions.find(t => t.id === editBtn.dataset.editTx); if (tx) openTxModal({ tx }); return; }
      const delBtn = e.target.closest('[data-del-tx]');
      if (delBtn && confirm('이 거래 내역을 삭제하시겠습니까?')) {
        state.data.transactions = state.data.transactions.filter(t => t.id !== delBtn.dataset.delTx);
        saveData(); computePortfolio(); renderKPIs(); renderHoldings(); renderTransactions(); renderAllocation(); updateChartHeader(); drawPriceChart();
        showToast('삭제되었습니다.');
      }
    });

    attachStockAutocomplete($('#watch-search-input'), $('#watch-dropdown'), (picked) => {
      $('#watch-search-input').value = '';
      if (state.data.watchlist.some(w => w.symbol === picked.symbol)) return showToast('이미 등록된 관심 종목입니다.');
      state.data.watchlist.unshift({ symbol: picked.symbol, name: picked.name, market: picked.market, currency: picked.currency });
      saveData(); refreshMarketData(); showToast(`${picked.name} 관심 종목 추가!`, 'success');
    });

    $('#watch-tbody').addEventListener('click', (e) => {
      const buyBtn = e.target.closest('[data-watch-buy]');
      if (buyBtn) { const w = state.data.watchlist.find(x => x.symbol === buyBtn.dataset.watchBuy); if (w) openTxModal({ type: 'BUY', symbol: w.symbol, name: w.name, market: w.market }); return; }
      const delBtn = e.target.closest('[data-watch-del]');
      if (delBtn) { state.data.watchlist = state.data.watchlist.filter(x => x.symbol !== delBtn.dataset.watchDel); saveData(); renderWatchlist(); return; }
      const tr = e.target.closest('tr[data-symbol]');
      if (tr) loadChart(tr.dataset.symbol, tr.dataset.name, tr.dataset.market, tr.dataset.currency, true);
    });

    $('#chart-ranges').addEventListener('click', (e) => { const btn = e.target.closest('.range-btn'); if (!btn) return; $$('#chart-ranges .range-btn').forEach(b => b.classList.remove('active')); btn.classList.add('active'); state.chartRange = btn.dataset.range; loadChart(); });
    $$('[data-charttype]').forEach(btn => btn.addEventListener('click', () => { $$('[data-charttype]').forEach(b => b.classList.remove('active')); btn.classList.add('active'); state.chartType = btn.dataset.charttype; drawPriceChart(); }));
    $('#alloc-mode-toggle').addEventListener('click', (e) => { const btn = e.target.closest('.mini-btn'); if (!btn) return; $$('#alloc-mode-toggle .mini-btn').forEach(b => b.classList.remove('active')); btn.classList.add('active'); state.allocMode = btn.dataset.mode; renderAllocation(); });
    $('#news-tabs').addEventListener('click', (e) => { const btn = e.target.closest('.mini-btn'); if (!btn) return; $$('#news-tabs .mini-btn').forEach(b => b.classList.remove('active')); btn.classList.add('active'); loadNews(btn.dataset.cat); });

    $('#btn-add-tx').addEventListener('click', () => openTxModal({ type: 'BUY' }));
    $('#btn-empty-add').addEventListener('click', () => openTxModal({ type: 'BUY' }));
    $('#btn-tx-add-inline').addEventListener('click', () => openTxModal({ type: 'BUY' }));
    $('#btn-empty-csv').addEventListener('click', () => $('#btn-csv-import').click());

    $$('[data-close]').forEach(btn => btn.addEventListener('click', () => $(`#${btn.dataset.close}`).classList.add('hidden')));
    $$('.modal-backdrop').forEach(bg => bg.addEventListener('click', (e) => { if (e.target === bg) bg.classList.add('hidden'); }));
    $$('#modal-tx .type-btn').forEach(btn => btn.addEventListener('click', () => { state.txModalType = btn.dataset.txtype; $$('#modal-tx .type-btn').forEach(b => b.classList.toggle('active', b.dataset.txtype === state.txModalType)); updateTxPreview(); }));

    attachStockAutocomplete($('#tx-stock-search'), $('#tx-stock-dropdown'), (picked) => {
      $('#tx-stock-search').value = picked.name; $('#tx-symbol').value = picked.symbol; $('#tx-market').value = picked.market;
      updateTxPreview(); fetchLiveHintForModal(picked.symbol, picked.name, picked.market);
    });

    $('#btn-fill-live-price').addEventListener('click', () => {
      if (state.txLivePrice > 0) { $('#tx-price').value = $('#tx-market').value === 'KR' ? Math.round(state.txLivePrice) : Number(state.txLivePrice).toFixed(2); updateTxPreview(); }
    });
    ['#tx-qty', '#tx-price', '#tx-fee', '#tx-market'].forEach(id => { $(id).addEventListener('input', updateTxPreview); $(id).addEventListener('change', updateTxPreview); });

    $('#tx-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = $('#tx-id').value || `tx_${Date.now()}`;
      let symbol = $('#tx-symbol').value.trim().toUpperCase();
      const name = $('#tx-stock-search').value.trim() || symbol, market = $('#tx-market').value;
      if (market === 'KR' && /^\d{6}$/.test(symbol)) symbol += '.KS';
      const currency = market === 'KR' ? 'KRW' : 'USD', date = $('#tx-date').value;
      const quantity = parseFloat($('#tx-qty').value), price = parseFloat($('#tx-price').value), fee = parseFloat($('#tx-fee').value) || 0, memo = $('#tx-memo').value.trim();
      if (!symbol || isNaN(quantity) || quantity <= 0 || isNaN(price) || price < 0) return showToast('입력 값을 확인해 주세요.', 'error');

      const txObj = { id, date, type: state.txModalType, symbol, name, market, currency, quantity, price, fee, memo };
      const idx = state.data.transactions.findIndex(t => t.id === id);
      if (idx >= 0) state.data.transactions[idx] = txObj; else state.data.transactions.push(txObj);
      saveData(); $('#modal-tx').classList.add('hidden');
      computePortfolio(); renderTransactions(); await refreshMarketData();
      loadChart(symbol, name, market, currency);
      showToast(`${name} 거래가 저장되었습니다.`, 'success');
    });

    // CSV & JSON Backup/Restore
    $('#btn-csv-export').addEventListener('click', exportCSV);
    $('#btn-csv-import').addEventListener('click', () => { $('#csv-file-input').value = ''; $('#csv-textarea').value = ''; $('#csv-preview-wrap').classList.add('hidden'); $('#btn-csv-confirm').disabled = true; state.parsedCsvRows = []; $('#modal-csv').classList.remove('hidden'); });
    $('#btn-download-sample-csv').addEventListener('click', () => downloadFile('\uFEFF날짜,구분,종목코드,종목명,시장,수량,단가,수수료,메모\r\n2026-10-01,매수,005930.KS,삼성전자,KR,10,68000,0,1차 매수\r\n2026-10-15,매수,NVDA,엔비디아,US,5,130.50,0,미국 AI\r\n', 'stockpulse_sample.csv', 'text/csv;charset=utf-8;'));
    $('#csv-file-input').addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { $('#csv-textarea').value = r.result; parseCsvText(r.result); }; r.readAsText(f, 'UTF-8'); });
    $('#csv-textarea').addEventListener('input', (e) => parseCsvText(e.target.value));
    $('#btn-csv-confirm').addEventListener('click', async () => {
      if (!state.parsedCsvRows.length) return;
      const mode = document.querySelector('input[name="csv-mode"]:checked').value;
      state.data.transactions = mode === 'replace' ? [...state.parsedCsvRows] : [...state.data.transactions, ...state.parsedCsvRows];
      saveData(); $('#modal-csv').classList.add('hidden'); computePortfolio(); renderTransactions(); await refreshMarketData();
      showToast(`${state.parsedCsvRows.length}건을 가져왔습니다.`, 'success');
    });

    $('#btn-json-backup').addEventListener('click', () => {
      downloadFile(JSON.stringify(state.data, null, 2), `stockpulse_backup_${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
      showToast('백업 파일(JSON)을 저장했습니다. 다른 기기에서 [복원]으로 불러올 수 있습니다.', 'success');
    });
    $('#btn-json-restore').addEventListener('click', () => $('#json-restore-input').click());
    $('#json-restore-input').addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = async () => {
        try {
          const parsed = JSON.parse(r.result);
          if (!Array.isArray(parsed.transactions)) throw new Error('Invalid');
          state.data = { settings: { ...state.data.settings, ...(parsed.settings || {}) }, transactions: parsed.transactions, watchlist: parsed.watchlist || [] };
          saveData(); applySettingsUI(); computePortfolio(); renderTransactions(); await refreshMarketData();
          showToast('백업 데이터를 복원했습니다!', 'success');
        } catch { showToast('올바른 백업 파일이 아닙니다.', 'error'); }
      };
      r.readAsText(f, 'UTF-8');
      e.target.value = '';
    });

    window.addEventListener('resize', drawPriceChart);
  }

  async function init() {
    loadLocalData();
    updateMarketStatusPills();
    setInterval(updateMarketStatusPills, 60000);
    setupChartPointer();
    bindEvents();
    applySettingsUI();
    computePortfolio();
    renderTransactions();
    renderHoldings();
    renderWatchlist();
    renderKPIs();
    renderAllocation();

    await refreshMarketData();
    refreshExtendedBoard();
    if (state.holdings.length > 0) {
      const top = [...state.holdings].sort((a, b) => b.evalKRW - a.evalKRW)[0];
      loadChart(top.symbol, top.name, top.market, top.currency);
    } else {
      loadChart('^KS11', '코스피', 'KR', 'KRW');
    }
    loadNews('all');

    state.refreshTimer = setInterval(() => { refreshMarketData(); refreshExtendedBoard(); }, 30000);
  }

  init();
})();
