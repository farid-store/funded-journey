
(function(){
  const $ = id => document.getElementById(id);
  const mQ = sel => $('trpDayModal')?.querySelector(sel) || null;
  const canvas = $('trpCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  // ===== KONFIGURASI AUTO-SCAN FOLDER /theme (theme1.png, theme2.jpg, dst.) =====
  const THEME_CFG = {
    folder: './trading-tools/theme',
    prefix: 'theme',
    exts: ['png', 'jpg', 'jpeg', 'webp'],
    maxScan: 100,
    stopAfterMiss: 5
  };

  const LS_MANUAL_KEY = 'gb_trp_manual_trades_v2';

  const now = new Date();
  if ($('trpMonth')) {
    $('trpMonth').value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  let customBgImg = null;
  let dayMap = {};
  let importedTrades = [];
  let importedDeposit = 0;
  let availableThemes = [];
  let currentThemeIdx = -1;
  let activeModalDay = null;
  let activeResMode = 'tp';
  let renderSeq = 0;

  function loadManualStore(){
    try { return JSON.parse(localStorage.getItem(LS_MANUAL_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function saveManualStore(){
    try { localStorage.setItem(LS_MANUAL_KEY, JSON.stringify(manualStore)); } catch (e) {}
  }
  let manualStore = loadManualStore();

  const manualState = {
    pct: $('trpPct')?.value || '0.00',
    pair: $('trpPair')?.value || 'XAU/USD',
    title: $('trpTitle')?.value || 'MONTHLY PNL RECAP'
  };

  function getEngineRecapTheme(){
    if (window.GBC_CERT_ENGINE && typeof window.GBC_CERT_ENGINE.getTheme === 'function') {
      return window.GBC_CERT_ENGINE.getTheme('RECAP');
    }
    return {
      brand: { monogram: 'GB', name: 'GOLDEN BREAK CAPITAL' },
      plateText: 'RECAP',
      palette: {
        bgTop: '#161A1E', bgMid: '#101214', bgBottom: '#0C0E10',
        surface: '#1C2024', surfaceAlt: '#14171B',
        border: 'rgba(197,164,109,0.26)', borderSoft: 'rgba(242,239,232,0.10)',
        goldLight: '#EFE2BC', goldMid: '#C5A46D', goldDark: '#8C6B32',
        textMain: '#F2EFE8', textMuted: '#A5A7A8', textFaint: '#74787D',
        positive: '#34D399', negative: '#EF6270', glowColor: 'rgba(197,164,109,0.10)'
      },
      fonts: {
        headline: '"Playfair Display", Georgia, serif',
        body: '"DM Sans", "Inter", system-ui, sans-serif',
        display: '"DM Sans", "Inter", sans-serif',
        mono: '"JetBrains Mono", ui-monospace, monospace',
        signature: '"Great Vibes", "Playfair Display", cursive'
      }
    };
  }

  function buildEditorialRecapPalette(){
    const cfg = getEngineRecapTheme();
    const P = cfg.palette;
    return {
      bg1: P.bgTop, bg2: P.bgBottom,
      glass: 'rgba(20, 23, 27, 0.80)',
      cell: 'rgba(28, 32, 36, 0.78)',
      line: P.border,
      lineSoft: P.borderSoft,
      text: P.textMain,
      muted: P.textMuted,
      gold: P.goldMid,
      goldLight: P.goldLight,
      gold2: P.goldDark,
      green: P.positive,
      greenBg: 'rgba(52, 211, 153, 0.16)',
      red: P.negative,
      redBg: 'rgba(239, 98, 112, 0.16)',
      qrBg: 'rgba(16, 18, 20, 0.94)',
      qrFg: P.goldLight,
      fonts: cfg.fonts,
      brand: cfg.brand,
      plateText: cfg.plateText || 'RECAP'
    };
  }

  const PRESET_THEMES = {
    citadel:  { bg1:'#121d3d', bg2:'#050916', glass:'rgba(13,22,48,.78)', cell:'rgba(18,29,61,.75)', line:'rgba(255,201,74,.28)',  lineSoft:'rgba(130,165,255,.16)', text:'#eef3ff', muted:'#9eb0dc', gold:'#ffc94a', goldLight:'#fff2bd', gold2:'#d9971e', green:'#2df5a3', greenBg:'rgba(45,245,163,.16)', red:'#ff4b6e', redBg:'rgba(255,75,110,.18)', qrBg:'rgba(6,10,24,.92)',  qrFg:'#ffc94a' },
    emerald:  { bg1:'#0d2426', bg2:'#040c0d', glass:'rgba(10,27,29,.78)', cell:'rgba(15,37,40,.75)', line:'rgba(46,230,196,.28)',  lineSoft:'rgba(140,255,235,.14)', text:'#eef8f7', muted:'#8eb2af', gold:'#2ee6c4', goldLight:'#b9fff1', gold2:'#149e8a', green:'#34d399', greenBg:'rgba(52,211,153,.18)', red:'#fb5a6e', redBg:'rgba(251,90,110,.18)', qrBg:'rgba(4,12,13,.92)',  qrFg:'#2ee6c4' },
    soft:     { bg1:'#f5f7fb', bg2:'#e5ebf5', glass:'rgba(255,255,255,.86)', cell:'rgba(255,255,255,.80)', line:'rgba(47,100,232,.25)', lineSoft:'rgba(24,33,58,.12)', text:'#18213a', muted:'#5c6985', gold:'#2f64e8', goldLight:'#6c94ff', gold2:'#1d48b8', green:'#12905c', greenBg:'rgba(18,144,92,.14)', red:'#d02f4b', redBg:'rgba(208,47,75,.14)', qrBg:'#ffffff', qrFg:'#18213a' }
  };

  function getActiveTheme(){
    const base = buildEditorialRecapPalette();
    const pick = $('trpTheme')?.value || 'auto';
    const docTheme = document.documentElement.dataset.theme || 'graphite';
    const target = pick === 'auto' ? docTheme : pick;
    if (target !== 'graphite' && PRESET_THEMES[target]) {
      return Object.assign({}, base, PRESET_THEMES[target]);
    }
    return base;
  }

  function parseNum(v){
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    const s = String(v || '').replace(/\u2212/g, '-').replace(/\s+/g, '').replace(/[^0-9.\-+]/g, '');
    const n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }

  function fmtUsdShort(v){
    const sign = v >= 0 ? '+' : '-';
    const abs = Math.abs(v);
    if (abs >= 10000) return `${sign}$${(abs / 1000).toFixed(1)}k`;
    if (abs >= 1000)  return `${sign}$${(abs / 1000).toFixed(2)}k`;
    return `${sign}$${abs.toFixed(0)}`;
  }

  function detectPipSize(sym, refPrice){
    const pref = $('trpPipSize')?.value || 'auto';
    if (pref !== 'auto') return parseFloat(pref) || 0.1;

    const u = String(sym || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (/XAU|GOLD/.test(u)) return 0.1;
    if (/NAS|USTEC|US100|NDX|NQ100|^NQ|TECH100|US30|DJ30|WS30|DOW|US500|SPX|SP500|GER|DE30|DE40|DAX|UK100|FTSE|JP225|NI225|HK50|HSI|AUS200|BTC|ETH|SOL|BNB/.test(u)) {
      return 1.0;
    }
    if (/XAG|SILVER|USOIL|UKOIL|WTI|BRENT|XTI|XBR|JPY/.test(u)) return 0.01;

    const px = Math.abs(Number(refPrice || 0));
    if (px >= 6000) return 1.0;
    if (px >= 1000) return 0.1;
    if (px >= 20)   return 0.01;
    return 0.0001;
  }

  function estimateUsdFromPips(sym, pips, lot, entry, exit, isSell){
    const u = String(sym || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const l = Math.max(0.01, Number(lot || 0.1));
    if (/XAU|GOLD/.test(u)) {
      return (isSell ? (entry - exit) : (exit - entry)) * l * 100;
    }
    if (/NAS|USTEC|US100|NDX|NQ100|^NQ|TECH100|US30|DJ30|WS30|US500|SPX|GER|DE40|DAX|BTC|ETH|SOL|BNB/.test(u)) {
      return (isSell ? (entry - exit) : (exit - entry)) * l;
    }
    return pips * l * 10;
  }

  function rrect(c, x, y, w, h, r){
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
  }

  function parseDateFlexible(str){
    if (!str) return null;
    if (str instanceof Date && !isNaN(str.getTime())) return str;
    if (typeof str === 'number' && str > 20000 && str < 80000) {
      return new Date(Math.round((str - 25569) * 86400 * 1000));
    }
    const s = String(str).trim();
    let m = s.match(/(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = s.match(/(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  function getSelectedYM(){
    const v = $('trpMonth')?.value || `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    const [y, m] = v.split('-').map(Number);
    return { year: y || now.getFullYear(), month: (m || (now.getMonth()+1)) - 1, key: v };
  }

  // ===== FULL POPUP MANUAL STUDIO =====
  function getMonthManualObj(ymKey){
    if (!manualStore[ymKey] || typeof manualStore[ymKey] !== 'object') manualStore[ymKey] = {};
    return manualStore[ymKey];
  }

  function buildManualVisualMap(){
    const { key } = getSelectedYM();
    const mObj = getMonthManualObj(key);
    const map = {};
    let totalTrades = 0;

    Object.entries(mObj).forEach(([dayStr, list]) => {
      if (!Array.isArray(list) || !list.length) return;
      const d = parseInt(dayStr, 10);
      if (!d || d < 1 || d > 31) return;

      const cell = { pips:0, usd:0, trades:0, wins:0, losses:0, winPips:0, lossPips:0, grossWin:0, grossLoss:0 };
      list.forEach(t => {
        const pips = Number(t.pips || 0);
        const usd = Number(t.usd || 0);
        const isWin = usd !== 0 ? usd > 0 : pips >= 0;
        cell.pips += pips;
        cell.usd += usd;
        cell.trades += 1;
        if (isWin) {
          cell.wins += 1;
          cell.winPips += Math.abs(pips);
          cell.grossWin += Math.max(0, usd);
        } else {
          cell.losses += 1;
          cell.lossPips += Math.abs(pips);
          cell.grossLoss += Math.abs(Math.min(0, usd));
        }
        totalTrades++;
      });
      map[d] = cell;
    });

    return { map, count: totalTrades };
  }

  function selectManualDay(dayNum){
    activeModalDay = dayNum;
    const { year, month } = getSelectedYM();
    const label = new Date(year, month, dayNum).toLocaleDateString('id-ID', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
    const lblEl = mQ('#trpSelDateLabel');
    if (lblEl) lblEl.textContent = `📅 ${label}`;
    if ($('trpInPair') && !$('trpInPair').value.trim()) $('trpInPair').value = ($('trpPair')?.value || 'XAUUSD').replace('/', '');
    renderManualCalendarUI();
    renderModalTradeList();
    updateModalPreviewCalc();
  }

  function renderManualCalendarUI(){
    const openBtn = $('trpOpenManualBtn');
    const isManual = !!$('trpManualToggle')?.checked;
    if (openBtn) openBtn.hidden = !isManual;

    const grid = mQ('#trpCalGrid');
    if (!grid) return;

    const { year, month, key } = getSelectedYM();
    const monthLabel = new Date(year, month, 1).toLocaleDateString('id-ID', { month:'long', year:'numeric' });
    const titleEl = mQ('#trpCalMonthTitle');
    if (titleEl) titleEl.textContent = monthLabel.toUpperCase();

    const mPicker = mQ('#trpModalMonth');
    if (mPicker && mPicker.value !== key) mPicker.value = key;

    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
    const unit = $('trpUnit')?.value || 'pips';
    const isUsd = unit === 'usd';
    const { map } = buildManualVisualMap();

    let html = ['Sen','Sel','Rab','Kam','Jum','Sab','Min']
      .map(d => `<div class="trp-caldow">${d}</div>`).join('');

    for (let i = 0; i < totalCells; i++) {
      const dayNum = i - startOffset + 1;
      if (dayNum < 1 || dayNum > daysInMonth) {
        html += `<div class="trp-calday empty"></div>`;
        continue;
      }
      const data = map[dayNum];
      const isSel = activeModalDay === dayNum ? ' selected' : '';
      if (data) {
        const win = isUsd ? (data.usd >= 0) : (data.pips !== 0 ? data.pips >= 0 : data.usd >= 0);
        const valTxt = isUsd ? fmtUsdShort(data.usd) : `${data.pips >= 0 ? '+' : ''}${data.pips.toFixed(1)}p`;
        const tip = `${dayNum} ${monthLabel}: ${data.trades} trade · ${data.pips >= 0 ? '+' : ''}${data.pips.toFixed(1)} pips · ${fmtUsdShort(data.usd)}`;
        html += `<button type="button" class="trp-calday ${win ? 'win' : 'loss'}${isSel}" data-day="${dayNum}" title="${tip}">
          <div class="dn"><span>${dayNum}</span><span class="dc">${data.trades}T</span></div>
          <div class="dv">${valTxt}</div>
          <div class="da">✎ Edit</div>
        </button>`;
      } else {
        html += `<button type="button" class="trp-calday${isSel}" data-day="${dayNum}" title="Klik untuk input transaksi tanggal ${dayNum}">
          <div class="dn"><span>${dayNum}</span></div>
          <div class="da">+ Input</div>
        </button>`;
      }
    }

    grid.innerHTML = html;
  }

  function shiftModalMonth(delta){
    const { year, month } = getSelectedYM();
    const d = new Date(year, month + delta, 1);
    const nextVal = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if ($('trpMonth')) $('trpMonth').value = nextVal;
    const mPicker = mQ('#trpModalMonth');
    if (mPicker) mPicker.value = nextVal;
    syncFromSource(false);
    openDayModal(1);
  }

  function updateModalPreviewCalc(){
    const pair = ($('trpInPair')?.value || 'XAUUSD').trim();
    const isSell = $('trpInSide')?.value === 'sell';
    const lot = Math.max(0.01, parseNum($('trpInLot')?.value) || 0.1);
    const entry = parseNum($('trpInEntry')?.value);
    const sl = parseNum($('trpInSL')?.value);
    const tp = parseNum($('trpInTP')?.value);

    if (activeResMode === 'tp' && tp > 0 && $('trpInExit')) $('trpInExit').value = tp;
    else if (activeResMode === 'sl' && sl > 0 && $('trpInExit')) $('trpInExit').value = sl;
    else if (activeResMode === 'be' && entry > 0 && $('trpInExit')) $('trpInExit').value = entry;

    const exit = parseNum($('trpInExit')?.value);
    let pips = 0;
    if (entry > 0 && exit > 0) {
      pips = (isSell ? (entry - exit) : (exit - entry)) / detectPipSize(pair, entry);
    }

    const usdInputRaw = ($('trpInUsd')?.value || '').trim();
    const usd = usdInputRaw !== ''
      ? parseNum(usdInputRaw)
      : (entry > 0 && exit > 0 ? estimateUsdFromPips(pair, pips, lot, entry, exit, isSell) : 0);

    const prev = $('trpPrevCalc');
    if (prev) {
      const pCol = pips >= 0 ? 'var(--green)' : 'var(--red)';
      const uCol = usd >= 0 ? 'var(--green)' : 'var(--red)';
      prev.innerHTML = `<span>Estimasi Pips: <b style="color:${pCol}">${pips >= 0 ? '+' : ''}${pips.toFixed(1)} pips</b></span>` +
                       `<span>Estimasi P/L: <b style="color:${uCol}">${usd >= 0 ? '+' : '-'}$${Math.abs(usd).toFixed(2)}</b></span>`;
    }
    return { pair, isSell, lot, entry, sl, tp, exit, pips, usd };
  }

  function renderModalTradeList(){
    const listEl = mQ('#trpModalList');
    if (!listEl || activeModalDay == null) return;
    const { key } = getSelectedYM();
    const mObj = getMonthManualObj(key);
    const list = mObj[activeModalDay] || [];

    if (!list.length) {
      listEl.innerHTML = `<div style="font-size:11.5px;color:var(--faint);padding:8px 0">Belum ada transaksi pada tanggal ini. Isi form di atas lalu klik <b>+ Tambah Transaksi</b>.</div>`;
      return;
    }

    listEl.innerHTML = list.map(t => {
      const pCls = t.pips >= 0 ? 'pos' : 'neg';
      const uCls = t.usd >= 0 ? 'pos' : 'neg';
      return `<div class="trp-titem">
        <div>
          <b>${t.pair} · ${t.side.toUpperCase()} ${Number(t.lot).toFixed(2)} lot</b>
          <small>Entry ${t.entry} → Exit ${t.exit}${t.sl ? ' · SL '+t.sl : ''}${t.tp ? ' · TP '+t.tp : ''}</small>
        </div>
        <div style="text-align:right">
          <b class="${pCls}">${t.pips >= 0 ? '+' : ''}${Number(t.pips).toFixed(1)}p</b>
          <small class="${uCls}">${t.usd >= 0 ? '+' : '-'}$${Math.abs(Number(t.usd)).toFixed(2)}</small>
        </div>
        <button type="button" class="del" data-del-tid="${t.id}" title="Hapus transaksi">×</button>
      </div>`;
    }).join('');
  }

  function openDayModal(dayNum){
    const { year, month } = getSelectedYM();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const pickDay = dayNum || activeModalDay || (now.getFullYear() === year && now.getMonth() === month ? now.getDate() : 1);
    selectManualDay(Math.min(daysInMonth, Math.max(1, pickDay)));
    if ($('trpDayModal')) $('trpDayModal').hidden = false;
  }

  function closeDayModal(){
    if ($('trpDayModal')) $('trpDayModal').hidden = true;
  }

  // ===== PARSER REPORT MT5 (XLSX / XML / XLS / HTML / CSV) =====
  function parseMt5Matrix(rows){
    const trades = [];
    let deposit = 0;

    let posHeaderIdx = -1;
    for (let i = 0; i < rows.length; i++) {
      const c0 = String(rows[i]?.[0] ?? '').trim().toLowerCase();
      if (c0 === 'positions' || c0 === 'posisi') {
        for (let k = i + 1; k < Math.min(i + 5, rows.length); k++) {
          const line = (rows[k] || []).map(x => String(x ?? '').trim().toLowerCase());
          if (line.some(x => x === 'symbol') && line.some(x => x === 'profit')) {
            posHeaderIdx = k;
            break;
          }
        }
        break;
      }
    }

    if (posHeaderIdx < 0) {
      for (let i = 0; i < Math.min(25, rows.length); i++) {
        const line = (rows[i] || []).map(x => String(x ?? '').trim().toLowerCase());
        if (line.some(x => /symbol|pair/.test(x)) && line.some(x => /profit|p\/l|pnl/.test(x))) {
          posHeaderIdx = i;
          break;
        }
      }
    }

    if (posHeaderIdx >= 0) {
      const hdr = (rows[posHeaderIdx] || []).map(x => String(x ?? '').trim().toLowerCase());
      const timeCols = [], priceCols = [];
      hdr.forEach((h, idx) => {
        if (h === 'time' || /close\s*time|open\s*time|waktu/.test(h)) timeCols.push(idx);
        if (h === 'price' || /open\s*price|close\s*price|harga/.test(h)) priceCols.push(idx);
      });

      const iOpenTime  = timeCols[0] ?? 0;
      const iCloseTime = timeCols[1] ?? timeCols[0] ?? 8;
      const iSym       = hdr.findIndex(h => /symbol|pair/.test(h));
      const iType      = hdr.findIndex(h => h === 'type' || /arah|side/.test(h));
      const iOpenPx    = priceCols[0] ?? 5;
      const iClosePx   = priceCols[1] ?? priceCols[0] ?? 9;
      const iComm      = hdr.findIndex(h => /commission|komisi/.test(h));
      const iSwap      = hdr.findIndex(h => /swap/.test(h));
      const iProfit    = hdr.findIndex(h => h === 'profit' || /net|p\/l|pnl/.test(h));

      for (let i = posHeaderIdx + 1; i < rows.length; i++) {
        const r = rows[i] || [];
        const firstCell = String(r[0] ?? '').trim().toLowerCase();
        if (/^(orders|deals|results|open positions|working orders|balance:)/.test(firstCell)) break;

        const typRaw = String(r[iType] ?? '').trim().toLowerCase();
        if (!typRaw.includes('buy') && !typRaw.includes('sell')) continue;

        const dt = parseDateFlexible(r[iCloseTime]) || parseDateFlexible(r[iOpenTime]);
        if (!dt) continue;

        const sym = String(r[iSym] ?? 'XAUUSD').trim();
        const isSell = typRaw.includes('sell');
        const openPx = parseNum(r[iOpenPx]);
        const closePx = parseNum(r[iClosePx]);
        const comm = iComm >= 0 ? parseNum(r[iComm]) : 0;
        const swap = iSwap >= 0 ? parseNum(r[iSwap]) : 0;
        const prof = iProfit >= 0 ? parseNum(r[iProfit]) : 0;
        const netUsd = prof + comm + swap;

        trades.push({ dt, sym, isSell, openPx, closePx, netUsd });
      }
    }

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i] || [];
      const rowLower = r.map(x => String(x ?? '').trim().toLowerCase());
      if (rowLower.includes('balance') && rowLower[0] && /^\d{4}[.\-/]/.test(rowLower[0])) {
        for (let c = r.length - 1; c >= 4; c--) {
          const v = parseNum(r[c]);
          if (v > 0) { deposit += v; break; }
        }
      }
    }

    return { trades, deposit };
  }

  function buildImportedMap(){
    if (!importedTrades.length) return { map:{}, count:0, topSym:'', startBal:0 };
    const { year, month } = getSelectedYM();
    const map = {};
    const symCount = {};
    let count = 0;

    importedTrades.forEach(t => {
      if (t.dt.getFullYear() !== year || t.dt.getMonth() !== month) return;
      const d = t.dt.getDate();
      let pips = 0;
      if (t.openPx > 0 && t.closePx > 0) {
        const pipSize = detectPipSize(t.sym, t.openPx);
        pips = (t.isSell ? (t.openPx - t.closePx) : (t.closePx - t.openPx)) / pipSize;
      }

      if (!map[d]) map[d] = { pips:0, usd:0, trades:0, wins:0, losses:0, winPips:0, lossPips:0, grossWin:0, grossLoss:0 };
      const cell = map[d];
      const isWin = t.netUsd !== 0 ? t.netUsd > 0 : pips >= 0;

      cell.pips += pips;
      cell.usd += t.netUsd;
      cell.trades += 1;
      if (isWin) {
        cell.wins += 1;
        cell.winPips += Math.abs(pips);
        cell.grossWin += Math.max(0, t.netUsd);
      } else {
        cell.losses += 1;
        cell.lossPips += Math.abs(pips);
        cell.grossLoss += Math.abs(Math.min(0, t.netUsd));
      }

      symCount[t.sym] = (symCount[t.sym] || 0) + 1;
      count++;
    });

    const topSym = Object.entries(symCount).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
    return { map, count, topSym, startBal: importedDeposit };
  }

  async function handleReportFile(file){
    if (!file) return;
    const info = $('trpImportInfo');
    if (typeof window.XLSX === 'undefined') {
      if (info) info.textContent = 'Library SheetJS belum termuat — pastikan koneksi internet aktif lalu refresh.';
      return;
    }

    try {
      const buf = await file.arrayBuffer();
      const wb = window.XLSX.read(buf, { type: 'array', cellDates: false });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: '' });

      const parsed = parseMt5Matrix(rows);
      importedTrades = parsed.trades;
      importedDeposit = parsed.deposit;

      if (!importedTrades.length) {
        if (info) info.textContent = `Tidak ditemukan transaksi pada ${file.name}. Pastikan file adalah ReportHistory MT5.`;
        syncFromSource(false);
        return;
      }

      const latest = importedTrades.reduce((a, b) => (b.dt > a.dt ? b : a), importedTrades[0]).dt;
      if ($('trpMonth')) {
        $('trpMonth').value = `${latest.getFullYear()}-${String(latest.getMonth() + 1).padStart(2, '0')}`;
      }
      if ($('trpSource')) $('trpSource').value = 'import';
      if ($('trpManualToggle')) $('trpManualToggle').checked = false;
      closeDayModal();

      if (info) {
        info.textContent = `Berhasil: ${file.name} · ${importedTrades.length} posisi terbaca` +
          (importedDeposit > 0 ? ` · Deposit $${importedDeposit.toLocaleString('en-US')}` : '');
      }
      syncFromSource(true);
    } catch (err) {
      console.error('Report import error:', err);
      if (info) info.textContent = `Gagal membaca ${file.name}: ${err.message || err}`;
    }
  }

  function buildEaMap(){
    const src = window.__FX_RECAP_DATA;
    if (!src || !src.account) return { map:{}, count:0, topSym:'', startBal:0 };

    const a = src.account;
    const hist = Array.isArray(src.history) ? src.history : [];
    const daily = src.daily instanceof Map ? src.daily : new Map();
    const offSec = Number(a.serverGmtOffset || 0) * 3600;
    const { year, month } = getSelectedYM();
    const ymPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`;

    const map = {};
    const symCount = {};
    let count = 0;

    hist.forEach(t => {
      const dayKey = t.day || (t.closeTime ? new Date((Number(t.closeTime) + offSec) * 1000).toISOString().slice(0, 10) : '');
      if (!dayKey.startsWith(ymPrefix)) return;

      const d = parseInt(dayKey.slice(8, 10), 10);
      if (!d || d < 1 || d > 31) return;

      const sym = String(t.symbol || 'XAUUSD');
      const dirStr = String(t.type ?? '').toLowerCase();
      const isSell = dirStr.includes('sell') || t.type === 1;
      const open = Number(t.openPrice || 0);
      const close = Number(t.closePrice || 0);
      const usd = Number(t.netProfit ?? t.profit ?? 0);

      let pips = 0;
      if (open > 0 && close > 0) {
        const pipSize = detectPipSize(sym, open);
        pips = (isSell ? (open - close) : (close - open)) / pipSize;
      }

      if (!map[d]) map[d] = { pips:0, usd:0, trades:0, wins:0, losses:0, winPips:0, lossPips:0, grossWin:0, grossLoss:0 };
      const cell = map[d];
      const isWin = usd !== 0 ? usd > 0 : pips >= 0;

      cell.pips += pips;
      cell.usd += usd;
      cell.trades += 1;
      if (isWin) {
        cell.wins += 1;
        cell.winPips += Math.abs(pips);
        cell.grossWin += Math.max(0, usd);
      } else {
        cell.losses += 1;
        cell.lossPips += Math.abs(pips);
        cell.grossLoss += Math.abs(Math.min(0, usd));
      }

      symCount[sym] = (symCount[sym] || 0) + 1;
      count++;
    });

    daily.forEach((v, k) => {
      if (!String(k).startsWith(ymPrefix)) return;
      const d = parseInt(String(k).slice(8, 10), 10);
      if (!d || d < 1 || d > 31) return;
      const dt = Number(v.trades || 0);
      if (!map[d] || dt > map[d].trades) {
        const pnl = Number(v.pnl || 0);
        const prev = map[d];
        map[d] = {
          pips: prev ? prev.pips : 0,
          usd: pnl,
          trades: dt,
          wins: Number(v.wins || 0),
          losses: Number(v.losses || 0),
          winPips: prev ? prev.winPips : 0,
          lossPips: prev ? prev.lossPips : 0,
          grossWin: pnl > 0 ? pnl : 0,
          grossLoss: pnl < 0 ? Math.abs(pnl) : 0
        };
        if (!prev) count += dt;
      }
    });

    const topSym = Object.entries(symCount).sort((x, y) => y[1] - x[1])[0]?.[0] || '';
    const startBal = Number(a.startingBalance ?? a.initialBalance ?? a.balance ?? 0);
    return { map, count, topSym, startBal };
  }

  function scrapeTableToMap(tableId, autoSwitchMonth){
    const tbl = $(tableId);
    if (!tbl) return { map:{}, count:0, topSym:'', totalInTable:0 };
    const headers = [...tbl.querySelectorAll('thead th, tr:first-child th')].map(th => th.textContent.trim().toLowerCase());
    const idx = {
      sym:   headers.findIndex(h => /sym|pair|instr/.test(h)),
      dir:   headers.findIndex(h => /type|arah|side|dir/.test(h)),
      open:  headers.findIndex(h => /open|entry|masuk/.test(h)),
      close: headers.findIndex(h => /close|exit|keluar/.test(h)),
      pips:  headers.findIndex(h => /pip/.test(h)),
      pnl:   headers.findIndex(h => /profit|p\/l|pnl|net|hasil/.test(h)),
      time:  headers.findIndex(h => /time|waktu|tgl|date|close/.test(h))
    };

    const rawRows = [];
    tbl.querySelectorAll('tbody tr').forEach(tr => {
      const tds = [...tr.querySelectorAll('td')];
      if (!tds.length || tds[0].hasAttribute('colspan') || tds[0].classList.contains('empty')) return;
      const get = i => (i >= 0 && tds[i]) ? tds[i].textContent.trim() : '';
      const dt = parseDateFlexible(get(idx.time));
      if (!dt) return;
      rawRows.push({
        dt,
        sym: get(idx.sym) || 'XAUUSD',
        isSell: get(idx.dir).toUpperCase().includes('SELL'),
        open: parseNum(get(idx.open)),
        close: parseNum(get(idx.close)),
        usd: parseNum(get(idx.pnl)),
        pipsRaw: idx.pips >= 0 ? parseNum(get(idx.pips)) : NaN,
        hasPipsCol: idx.pips >= 0
      });
    });

    if (!rawRows.length) return { map:{}, count:0, topSym:'', totalInTable:0 };

    let { year, month } = getSelectedYM();
    let matched = rawRows.filter(r => r.dt.getFullYear() === year && r.dt.getMonth() === month);

    if (!matched.length && autoSwitchMonth) {
      const latest = rawRows.reduce((a, b) => (b.dt > a.dt ? b : a), rawRows[0]).dt;
      year = latest.getFullYear();
      month = latest.getMonth();
      if ($('trpMonth')) $('trpMonth').value = `${year}-${String(month + 1).padStart(2, '0')}`;
      matched = rawRows.filter(r => r.dt.getFullYear() === year && r.dt.getMonth() === month);
    }

    const map = {};
    const symCount = {};
    matched.forEach(r => {
      let pips = r.hasPipsCol && isFinite(r.pipsRaw) ? r.pipsRaw : 0;
      if (!r.hasPipsCol && r.open > 0 && r.close > 0) {
        pips = (r.isSell ? (r.open - r.close) : (r.close - r.open)) / detectPipSize(r.sym, r.open);
      }

      const d = r.dt.getDate();
      if (!map[d]) map[d] = { pips:0, usd:0, trades:0, wins:0, losses:0, winPips:0, lossPips:0, grossWin:0, grossLoss:0 };
      const cell = map[d];
      const isWin = r.usd !== 0 ? r.usd > 0 : pips >= 0;
      cell.pips += pips;
      cell.usd += r.usd;
      cell.trades += 1;
      if (isWin) { cell.wins++; cell.winPips += Math.abs(pips); cell.grossWin += Math.max(0, r.usd); }
      else       { cell.losses++; cell.lossPips += Math.abs(pips); cell.grossLoss += Math.abs(Math.min(0, r.usd)); }

      symCount[r.sym] = (symCount[r.sym] || 0) + 1;
    });

    const topSym = Object.entries(symCount).sort((a,b) => b[1] - a[1])[0]?.[0] || '';
    return { map, count: matched.length, topSym, totalInTable: rawRows.length };
  }

  function buildBacktestMap(autoSwitchMonth){
    const bt = window.__BT && window.__BT.state;
    const closed = (bt && Array.isArray(bt.closed)) ? bt.closed : [];
    const sym = (bt && bt.name) || $('btName')?.value?.trim() || $('btBinSym')?.value || 'BACKTEST';
    const startBal = Number(bt && bt.initial > 0 ? bt.initial : (parseNum($('btBal')?.value) || 10000));

    if (!closed.length) {
      return { map:{}, count:0, totalClosed:0, topSym:sym, startBal };
    }

    let { year, month } = getSelectedYM();
    const getUtcDate = sec => new Date(Number(sec) * 1000);

    let matched = closed.filter(t => {
      const d = getUtcDate(t.closeT);
      return d.getUTCFullYear() === year && d.getUTCMonth() === month;
    });

    if (!matched.length && autoSwitchMonth) {
      const latest = closed.reduce((a, b) => (Number(b.closeT) > Number(a.closeT) ? b : a), closed[0]);
      const ld = getUtcDate(latest.closeT);
      year = ld.getUTCFullYear();
      month = ld.getUTCMonth();
      if ($('trpMonth')) $('trpMonth').value = `${year}-${String(month + 1).padStart(2, '0')}`;
      matched = closed.filter(t => {
        const d = getUtcDate(t.closeT);
        return d.getUTCFullYear() === year && d.getUTCMonth() === month;
      });
    }

    const map = {};
    matched.forEach(t => {
      const d = getUtcDate(t.closeT).getUTCDate();
      const isSell = String(t.side || '').toLowerCase() === 'sell';
      const entry = Number(t.entry || 0);
      const exit = Number(t.exit || 0);
      const usd = Number(t.pnl || 0);

      let pips = 0;
      if (entry > 0 && exit > 0) {
        const pipSize = detectPipSize(sym, entry);
        pips = (isSell ? (entry - exit) : (exit - entry)) / pipSize;
      }

      if (!map[d]) map[d] = { pips:0, usd:0, trades:0, wins:0, losses:0, winPips:0, lossPips:0, grossWin:0, grossLoss:0 };
      const cell = map[d];
      const isWin = usd !== 0 ? usd > 0 : pips >= 0;

      cell.pips += pips;
      cell.usd += usd;
      cell.trades += 1;
      if (isWin) {
        cell.wins += 1;
        cell.winPips += Math.abs(pips);
        cell.grossWin += Math.max(0, usd);
      } else {
        cell.losses += 1;
        cell.lossPips += Math.abs(pips);
        cell.grossLoss += Math.abs(Math.min(0, usd));
      }
    });

    return { map, count: matched.length, totalClosed: closed.length, topSym: sym, startBal };
  }

  // ===== SINKRONISASI TERISOLASI PER SUMBER DATA =====
  function syncFromSource(isSourceSwitch){
    const src = $('trpSource')?.value || 'history';
    const isManual = !!$('trpManualToggle')?.checked;
    if ($('trpImportBox')) $('trpImportBox').hidden = (src !== 'import' || isManual);

    if (isManual) {
      const res = buildManualVisualMap();
      dayMap = res.map;
      if ($('trpPct')) $('trpPct').value = manualState.pct;
      if ($('trpPair')) $('trpPair').value = manualState.pair;
      if ($('trpSourceStatus')) {
        $('trpSourceStatus').textContent = res.count > 0
          ? `Mode Manual · ${res.count} trade (${Object.keys(dayMap).length} hari)`
          : 'Mode Manual · klik "Buka Editor Manual" untuk input transaksi';
      }
      renderManualCalendarUI();
      render();
      return;
    }

    renderManualCalendarUI();

    if (src === 'import') {
      const res = buildImportedMap();
      dayMap = res.map;
      const totalUsd = Object.values(dayMap).reduce((s, x) => s + x.usd, 0);
      if (res.count > 0) {
        if (res.topSym && $('trpPair')) $('trpPair').value = res.topSym;
        if ($('trpPct')) $('trpPct').value = res.startBal > 0 ? ((totalUsd / res.startBal) * 100).toFixed(2) : '0.00';
        if ($('trpSourceStatus')) $('trpSourceStatus').textContent = `Report MT5 · ${res.count} trade (${Object.keys(dayMap).length} hari)`;
      } else {
        if ($('trpPct')) $('trpPct').value = '0.00';
        if ($('trpSourceStatus')) {
          $('trpSourceStatus').textContent = importedTrades.length
            ? 'Report MT5 · 0 trade di bulan ini (ganti Bulan Kalender)'
            : 'Report MT5 · belum ada file di-upload';
        }
      }
      render();
      return;
    }

    if (src === 'backtest') {
      const res = buildBacktestMap(!!isSourceSwitch);
      dayMap = res.map;
      const totalUsd = Object.values(dayMap).reduce((s, x) => s + x.usd, 0);

      if ($('trpPair')) $('trpPair').value = res.topSym;
      if ($('trpPct')) $('trpPct').value = res.count > 0 && res.startBal > 0 ? ((totalUsd / res.startBal) * 100).toFixed(2) : '0.00';

      if ($('trpSourceStatus')) {
        $('trpSourceStatus').textContent = res.count > 0
          ? `Backtest Lab · ${res.count} trade (${Object.keys(dayMap).length} hari · Modal $${res.startBal.toLocaleString('en-US')})`
          : (res.totalClosed > 0
              ? `Backtest Lab · 0 trade di bulan ini (total ${res.totalClosed} trade di bulan lain)`
              : 'Backtest Lab · belum ada trade tertutup di sesi aktif');
      }
      render();
      return;
    }

    const eaRes = buildEaMap();
    if (eaRes.count > 0) {
      dayMap = eaRes.map;
      if (eaRes.topSym && $('trpPair')) $('trpPair').value = eaRes.topSym;
      const totalUsd = Object.values(dayMap).reduce((s, x) => s + x.usd, 0);
      if ($('trpPct')) $('trpPct').value = eaRes.startBal > 0 ? ((totalUsd / eaRes.startBal) * 100).toFixed(2) : '0.00';
      if ($('trpSourceStatus')) $('trpSourceStatus').textContent = `Live EA · ${eaRes.count} trade (${Object.keys(dayMap).length} hari)`;
    } else {
      const tblRes = scrapeTableToMap('historyTable', false);
      dayMap = tblRes.map;
      const totalUsd = Object.values(dayMap).reduce((s, x) => s + x.usd, 0);
      const eaBal = $('hudBal') ? parseNum($('hudBal').textContent) : 0;
      if (tblRes.count > 0) {
        if (tblRes.topSym && $('trpPair')) $('trpPair').value = tblRes.topSym;
        if ($('trpPct')) $('trpPct').value = eaBal > 0 ? ((totalUsd / eaBal) * 100).toFixed(2) : '0.00';
        if ($('trpSourceStatus')) $('trpSourceStatus').textContent = `Live EA · ${tblRes.count} trade (${Object.keys(dayMap).length} hari)`;
      } else {
        if ($('trpPct')) $('trpPct').value = '0.00';
        if ($('trpSourceStatus')) $('trpSourceStatus').textContent = 'Live EA · belum ada transaksi di bulan ini';
      }
    }
    render();
  }

  function drawCoverImage(img, W, H, posPct){
    const ir = img.width / img.height;
    const cr = W / H;
    let dw, dh, dx, dy;
    if (ir > cr) {
      dh = H; dw = H * ir; dx = (W - dw) * 0.5; dy = 0;
    } else {
      dw = W; dh = W / ir; dx = 0; dy = (H - dh) * (posPct / 100);
    }
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawBrandTopRight(T, rightX, topY, compact){
    const F = T.fonts || {};
    const B = T.brand || { monogram: 'GB', name: 'GOLDEN BREAK CAPITAL' };
    const badgeSize = compact ? 46 : 54;
    const bx = rightX - badgeSize;
    const by = topY;
    const cx = bx + badgeSize / 2;
    const cy = by + badgeSize / 2;
    const r = badgeSize / 2;

    const g = ctx.createLinearGradient(bx, by, bx + badgeSize, by + badgeSize);
    g.addColorStop(0, T.goldLight || '#EFE2BC');
    g.addColorStop(0.5, T.gold);
    g.addColorStop(1, T.gold2);

    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = cx + r * Math.cos(a), py = cy + r * Math.sin(a);
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = cx + (r - 3.5) * Math.cos(a), py = cy + (r - 3.5) * Math.sin(a);
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(16,18,20,.92)';
    ctx.fill();

    ctx.fillStyle = T.goldLight || T.gold;
    ctx.font = `700 ${compact ? 17 : 20}px ${F.headline || '"Playfair Display", Georgia, serif'}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(B.monogram || 'GB', cx, cy + 1);

    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = T.text;
    ctx.font = `700 ${compact ? 18 : 21}px ${F.body || '"DM Sans", Inter, sans-serif'}`;
    ctx.fillText('GOLDEN BREAK', bx - 12, by + (compact ? 21 : 25));

    ctx.fillStyle = T.gold;
    ctx.font = `700 ${compact ? 11 : 12.5}px ${F.mono || '"JetBrains Mono", monospace'}`;
    ctx.fillText('C A P I T A L', bx - 12, by + (compact ? 38 : 45));
    ctx.restore();
  }

  function drawCeoSignature(T, cx, bottomY, compact){
    const F = T.fonts || {};
    ctx.save();
    ctx.textAlign = 'center';

    ctx.save();
    ctx.translate(cx, bottomY - (compact ? 42 : 52));
    ctx.rotate(-0.04);
    ctx.fillStyle = T.goldLight || T.gold;
    ctx.shadowColor = 'rgba(0,0,0,.45)';
    ctx.shadowBlur = 8;
    ctx.font = `400 ${compact ? 44 : 54}px ${F.signature || '"Great Vibes", cursive'}`;
    ctx.fillText('Farid Siddiq', 0, 0);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = T.gold;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(compact ? -76 : -92, 8);
    ctx.quadraticCurveTo(0, 1, compact ? 80 : 96, 6);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = T.line;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - (compact ? 95 : 110), bottomY - (compact ? 24 : 30));
    ctx.lineTo(cx + (compact ? 95 : 110), bottomY - (compact ? 24 : 30));
    ctx.stroke();

    ctx.fillStyle = T.text;
    ctx.font = `700 ${compact ? 12.5 : 14}px ${F.body || '"DM Sans", Inter, sans-serif'}`;
    ctx.fillText('FARID SIDDIQ', cx, bottomY - (compact ? 8 : 10));

    ctx.fillStyle = T.muted;
    ctx.font = `600 ${compact ? 9.5 : 10.5}px ${F.mono || '"JetBrains Mono", monospace'}`;
    ctx.fillText('CHIEF EXECUTIVE OFFICER  •  GOLDEN BREAK CAPITAL', cx, bottomY + (compact ? 7 : 8));
    ctx.restore();
  }

  function drawThemedQR(T, x, y, boxSize, url, label){
    if (!url || typeof window.qrcode !== 'function') return;
    const F = T.fonts || {};
    try {
      const qr = window.qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      const count = qr.getModuleCount();

      ctx.save();
      const labelH = label ? 20 : 0;
      rrect(ctx, x, y, boxSize, boxSize + labelH, 12);
      ctx.fillStyle = T.qrBg;
      ctx.fill();
      ctx.strokeStyle = T.line;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const innerPad = 10;
      const qrArea = boxSize - innerPad * 2;
      const cell = qrArea / count;

      ctx.fillStyle = T.qrFg;
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.isDark(r, c)) {
            const mx = x + innerPad + c * cell;
            const my = y + innerPad + r * cell;
            ctx.fillRect(mx, my, Math.ceil(cell), Math.ceil(cell));
          }
        }
      }

      if (label) {
        ctx.fillStyle = T.gold;
        ctx.font = `700 10px ${F.mono || '"JetBrains Mono", monospace'}`;
        ctx.textAlign = 'center';
        ctx.fillText(label.toUpperCase(), x + boxSize / 2, y + boxSize + 12);
      }
      ctx.restore();
    } catch (e) {}
  }

  async function render(){
    const seq = ++renderSeq;
    const ratio = $('trpRatio')?.value || 'story';
    const isSquare = ratio === 'square';
    const isWide = ratio === 'wide';
    const W = isWide ? 1440 : 1080;
    const H = ratio === 'story' ? 1350 : 1080;
    canvas.width = W;
    canvas.height = H;
    if ($('trpMeta')) $('trpMeta').textContent = `${W} × ${H} px · PNG siap bagikan`;

    const T = getActiveTheme();
    const F = T.fonts || {};
    const F_HEAD = F.headline || '"Playfair Display", Georgia, serif';
    const F_BODY = F.body || '"DM Sans", "Inter", system-ui, sans-serif';
    const F_MONO = F.mono || '"JetBrains Mono", monospace';

    const isLight = $('trpTheme')?.value === 'soft' || ($('trpTheme')?.value === 'auto' && document.documentElement.dataset.theme === 'soft');
    const dimPct = parseNum($('trpBgDim')?.value ?? 68);
    const posPct = parseNum($('trpBgPos')?.value ?? 30);
    if ($('trpDimVal')) $('trpDimVal').textContent = `${dimPct}%`;
    if ($('trpPosVal')) $('trpPosVal').textContent = `${posPct}%`;

    // 1. Background
    if (customBgImg) {
      drawCoverImage(customBgImg, W, H, posPct);
      const ov = ctx.createLinearGradient(0, 0, 0, H);
      const baseRgb = isLight ? '245,247,251' : '16,18,20';
      const a = dimPct / 100;
      ov.addColorStop(0, `rgba(${baseRgb},${Math.min(0.95, a + 0.08)})`);
      ov.addColorStop(0.5, `rgba(${baseRgb},${Math.max(0.15, a - 0.08)})`);
      ov.addColorStop(1, `rgba(${baseRgb},${Math.min(0.96, a + 0.14)})`);
      ctx.fillStyle = ov;
      ctx.fillRect(0, 0, W, H);
    } else {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, T.bg1);
      bg.addColorStop(1, T.bg2);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const glow = ctx.createRadialGradient(W * 0.5, H * 0.15, 20, W * 0.5, H * 0.15, W * 0.7);
      glow.addColorStop(0, 'rgba(197,164,109,.12)');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
    }

    // Double Frame
    rrect(ctx, 20, 20, W - 40, H - 40, 24);
    ctx.strokeStyle = T.line;
    ctx.lineWidth = 2;
    ctx.stroke();
    rrect(ctx, 28, 28, W - 56, H - 56, 18);
    ctx.strokeStyle = T.lineSoft;
    ctx.lineWidth = 1;
    ctx.stroke();

    const pad = isSquare ? 42 : 52;
    const { year, month } = getSelectedYM();
    const monthName = new Date(year, month, 1).toLocaleDateString('en-US', { month:'long', year:'numeric' }).toUpperCase();
    const title = ($('trpTitle')?.value || 'MONTHLY PNL RECAP').toUpperCase();
    const pair = ($('trpPair')?.value || 'XAU/USD').toUpperCase();
    const hideUsd = !!$('trpHideUsd')?.checked;
    const showSub = $('trpShowSub') ? $('trpShowSub').checked : true;
    const viewMode = $('trpViewMode')?.value || 'day';
    const unit = $('trpUnit')?.value || 'pips';
    const isUsd = unit === 'usd';
    const qrLink = ($('trpQrLink')?.value || '').trim();
    const qrLabel = ($('trpQrLabel')?.value || 'SCAN TO JOIN').trim();

    // 2. Header
    ctx.textAlign = 'left';
    ctx.fillStyle = T.gold;
    ctx.font = `700 ${isSquare ? 12.5 : 13.5}px ${F_MONO}`;
    ctx.fillText(`${monthName}  •  ${pair}`, pad, pad + 16);

    ctx.fillStyle = T.text;
    ctx.font = `700 ${isSquare ? 28 : 34}px ${F_HEAD}`;
    ctx.fillText(title, pad, pad + (isSquare ? 48 : 54));

    drawBrandTopRight(T, W - pad, pad + 2, isSquare);

    // Agregasi bulanan
    const entries = Object.values(dayMap);
    let winPips = 0, lossPips = 0, netPips = 0, netUsd = 0, totalTrades = 0, totalWins = 0, grossWin = 0, grossLoss = 0, winDays = 0, lossDays = 0;
    entries.forEach(d => {
      netPips += d.pips; winPips += d.winPips; lossPips += d.lossPips;
      netUsd += d.usd; totalTrades += d.trades; totalWins += d.wins;
      grossWin += d.grossWin; grossLoss += d.grossLoss;
      const dayVal = isUsd ? d.usd : (d.pips !== 0 ? d.pips : d.usd);
      if (dayVal > 0) winDays++;
      else if (dayVal < 0) lossDays++;
    });
    const tradingDays = entries.length;
    const winRate = totalTrades > 0 ? (totalWins / totalTrades) * 100 : (tradingDays > 0 ? (winDays / tradingDays) * 100 : 0);
    const pf = grossLoss > 0 ? grossWin / grossLoss : (grossWin > 0 ? 9.99 : 0);
    const pct = parseNum($('trpPct')?.value);
    const isPos = isUsd ? (netUsd >= 0) : (netPips !== 0 ? netPips >= 0 : netUsd >= 0);
    const heroColor = isPos ? T.green : T.red;

    if (isWide) {
      const contentTop = pad + 76;
      const sigReserve = 138;
      const contentH = H - contentTop - sigReserve;
      const leftW = 410;
      const gapX = 22;
      const calX = pad + leftW + gapX;
      const calW = W - pad - calX;

      rrect(ctx, pad, contentTop, leftW, contentH, 18);
      ctx.fillStyle = T.glass;
      ctx.fill();
      ctx.strokeStyle = T.line;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      rrect(ctx, pad, contentTop + 18, 6, 120, 3);
      ctx.fillStyle = heroColor;
      ctx.fill();

      ctx.fillStyle = T.muted;
      ctx.font = `700 12.5px ${F_BODY}`;
      ctx.fillText(isUsd ? 'NET PROFIT PERFORMANCE' : 'NET PIPS PERFORMANCE', pad + 26, contentTop + 42);

      ctx.fillStyle = heroColor;
      ctx.font = `700 46px ${F_MONO}`;
      if (isUsd) {
        const usdMain = `${netUsd >= 0 ? '+' : '-'}$${Math.abs(netUsd).toLocaleString('en-US', {maximumFractionDigits:2})}`;
        ctx.fillText(usdMain, pad + 26, contentTop + 98);
        ctx.font = `700 18px ${F_MONO}`;
        ctx.fillText('USD', pad + 26, contentTop + 124);

        ctx.font = `700 15px ${F_MONO}`;
        ctx.fillStyle = T.green;
        ctx.fillText(`▲ WIN  +$${grossWin.toLocaleString('en-US', {maximumFractionDigits:0})}`, pad + 26, contentTop + 168);
        ctx.fillStyle = T.red;
        ctx.fillText(`▼ LOSS -$${grossLoss.toLocaleString('en-US', {maximumFractionDigits:0})}`, pad + 26, contentTop + 194);
      } else {
        ctx.fillText(`${netPips >= 0 ? '+' : ''}${netPips.toFixed(1)}`, pad + 26, contentTop + 98);
        ctx.font = `700 18px ${F_MONO}`;
        ctx.fillText('PIPS', pad + 26, contentTop + 124);

        ctx.font = `700 15px ${F_MONO}`;
        ctx.fillStyle = T.green;
        ctx.fillText(`▲ WIN  +${winPips.toFixed(1)}p`, pad + 26, contentTop + 168);
        ctx.fillStyle = T.red;
        ctx.fillText(`▼ LOSS -${lossPips.toFixed(1)}p`, pad + 26, contentTop + 194);
      }

      ctx.strokeStyle = T.lineSoft;
      ctx.beginPath();
      ctx.moveTo(pad + 24, contentTop + 218);
      ctx.lineTo(pad + leftW - 24, contentTop + 218);
      ctx.stroke();

      const secondMetric = isUsd
        ? { k:'NET PIPS', v:`${netPips >= 0 ? '+' : ''}${netPips.toFixed(1)}p`, c: netPips >= 0 ? T.green : T.red }
        : { k: hideUsd ? 'WIN DAYS' : 'NET P/L', v: hideUsd ? `${winDays}W / ${lossDays}L` : `${netUsd >= 0 ? '+' : '-'}$${Math.abs(netUsd).toLocaleString('en-US', {maximumFractionDigits:0})}`, c: netUsd >= 0 ? T.green : T.red };

      const mItems = [
        { k:'RETURN', v:`${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`, c: pct >= 0 ? T.green : T.red },
        secondMetric,
        { k:'WIN RATE', v:`${winRate.toFixed(1)}%`, c: T.text },
        { k:'PROFIT FACTOR', v:`${pf.toFixed(2)}`, c: T.goldLight || T.gold }
      ];
      const mW = (leftW - 60) / 2;
      mItems.forEach((m, i) => {
        const mx = pad + 24 + (i % 2) * (mW + 12);
        const my = contentTop + 236 + Math.floor(i / 2) * 86;
        rrect(ctx, mx, my, mW, 74, 12);
        ctx.fillStyle = T.cell;
        ctx.fill();
        ctx.strokeStyle = T.lineSoft;
        ctx.stroke();

        ctx.fillStyle = T.muted;
        ctx.font = `700 10.5px ${F_MONO}`;
        ctx.fillText(m.k, mx + 14, my + 24);
        ctx.fillStyle = m.c;
        ctx.font = `700 22px ${F_MONO}`;
        ctx.fillText(m.v, mx + 14, my + 56);
      });

      ctx.fillStyle = T.muted;
      ctx.font = `600 13px ${F_MONO}`;
      ctx.fillText(`${totalTrades} Total Trades  •  ${winDays}W / ${lossDays}L Days`, pad + 26, contentTop + 432);

      if (qrLink) {
        const qrSize = 126;
        const qrTotalH = qrSize + (qrLabel ? 20 : 0);
        const qrX = pad + (leftW - qrSize) / 2;
        const qrY = contentTop + contentH - qrTotalH - 24;
        drawThemedQR(T, qrX, qrY, qrSize, qrLink, qrLabel);
      }

      if (viewMode === 'day') {
        drawDailyCalendar(T, calX, contentTop, calW, contentH, year, month, hideUsd, showSub, isUsd);
      } else {
        drawWeeklyCalendar(T, calX, contentTop, calW, contentH, year, month, hideUsd, isUsd);
      }

      if (window.GBC_CERT_ENGINE && typeof window.GBC_CERT_ENGINE.drawEmblem === 'function') {
        await window.GBC_CERT_ENGINE.drawEmblem(ctx, {
          cx: pad + 44,
          cy: H - 78,
          w: 58,
          h: 74,
          type: 'RECAP',
          plateText: T.plateText || 'RECAP'
        });
        if (seq !== renderSeq) return;
      }

      drawCeoSignature(T, W / 2, H - 56, true);
      return;
    }

    const heroY = pad + (isSquare ? 62 : 76);
    const heroH = isSquare ? 116 : 160;
    rrect(ctx, pad, heroY, W - pad * 2, heroH, 16);
    ctx.fillStyle = T.glass;
    ctx.fill();
    ctx.strokeStyle = T.line;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    rrect(ctx, pad, heroY + 12, 6, heroH - 24, 3);
    ctx.fillStyle = heroColor;
    ctx.fill();

    ctx.fillStyle = T.muted;
    ctx.font = `700 ${isSquare ? 11.5 : 13}px ${F_BODY}`;
    ctx.fillText(isUsd ? 'NET PROFIT PERFORMANCE' : 'NET PIPS PERFORMANCE', pad + 24, heroY + (isSquare ? 26 : 34));

    ctx.fillStyle = heroColor;
    ctx.font = `700 ${isSquare ? 40 : 54}px ${F_MONO}`;
    if (isUsd) {
      const usdMain = `${netUsd >= 0 ? '+' : '-'}$${Math.abs(netUsd).toLocaleString('en-US', {maximumFractionDigits:2})}`;
      ctx.fillText(usdMain, pad + 24, heroY + (isSquare ? 72 : 98));

      ctx.font = `700 ${isSquare ? 13.5 : 16}px ${F_MONO}`;
      ctx.fillStyle = T.green;
      ctx.fillText(`▲ WIN +$${grossWin.toLocaleString('en-US', {maximumFractionDigits:0})}`, pad + 24, heroY + heroH - (isSquare ? 16 : 22));
      ctx.fillStyle = T.red;
      ctx.fillText(`▼ LOSS -$${grossLoss.toLocaleString('en-US', {maximumFractionDigits:0})}`, pad + (isSquare ? 190 : 228), heroY + heroH - (isSquare ? 16 : 22));
    } else {
      ctx.fillText(`${netPips >= 0 ? '+' : ''}${netPips.toFixed(1)} PIPS`, pad + 24, heroY + (isSquare ? 72 : 98));

      ctx.font = `700 ${isSquare ? 13.5 : 16}px ${F_MONO}`;
      ctx.fillStyle = T.green;
      ctx.fillText(`▲ WIN +${winPips.toFixed(1)}p`, pad + 24, heroY + heroH - (isSquare ? 16 : 22));
      ctx.fillStyle = T.red;
      ctx.fillText(`▼ LOSS -${lossPips.toFixed(1)}p`, pad + (isSquare ? 190 : 218), heroY + heroH - (isSquare ? 16 : 22));
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = pct >= 0 ? T.green : T.red;
    ctx.font = `700 ${isSquare ? 30 : 38}px ${F_MONO}`;
    ctx.fillText(`${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`, W - pad - 24, heroY + (isSquare ? 44 : 56));

    ctx.fillStyle = T.text;
    ctx.font = `700 ${isSquare ? 14 : 16}px ${F_MONO}`;
    const subRightLabel = isUsd
      ? `NET ${netPips >= 0 ? '+' : ''}${netPips.toFixed(1)} PIPS`
      : (hideUsd
          ? `WIN RATE ${winRate.toFixed(1)}%`
          : `NET ${netUsd >= 0 ? '+' : '-'}$${Math.abs(netUsd).toLocaleString('en-US', {maximumFractionDigits:0})}`);
    ctx.fillText(subRightLabel, W - pad - 24, heroY + (isSquare ? 70 : 88));

    ctx.fillStyle = T.muted;
    ctx.font = `600 ${isSquare ? 12 : 14}px ${F_MONO}`;
    ctx.fillText(`${totalTrades} Trades • WR ${winRate.toFixed(0)}% • PF ${pf.toFixed(2)}`, W - pad - 24, heroY + heroH - (isSquare ? 16 : 22));
    ctx.textAlign = 'left';

    const calTop = heroY + heroH + (isSquare ? 14 : 20);
    const sigReserve = isSquare ? 156 : 184;
    const calH = H - calTop - sigReserve;
    const calW = W - pad * 2;

    if (viewMode === 'day') {
      drawDailyCalendar(T, pad, calTop, calW, calH, year, month, hideUsd, showSub, isUsd);
    } else {
      drawWeeklyCalendar(T, pad, calTop, calW, calH, year, month, hideUsd, isUsd);
    }

    // Piala Akrilik / PNG di kiri bawah (menyeimbangkan TTD di tengah & QR di kanan)
    if (window.GBC_CERT_ENGINE && typeof window.GBC_CERT_ENGINE.drawEmblem === 'function') {
      await window.GBC_CERT_ENGINE.drawEmblem(ctx, {
        cx: pad + (isSquare ? 46 : 56),
        cy: H - (isSquare ? 88 : 104),
        w: isSquare ? 62 : 76,
        h: isSquare ? 78 : 96,
        type: 'RECAP',
        plateText: T.plateText || 'RECAP'
      });
      if (seq !== renderSeq) return;
    }

    drawCeoSignature(T, W / 2, H - (isSquare ? 54 : 62), isSquare);

    if (qrLink) {
      const qrSize = isSquare ? 76 : 96;
      const qrTotalH = qrSize + (qrLabel ? 20 : 0);
      const qrX = W - pad - qrSize - 14;
      const qrY = H - (isSquare ? 50 : 54) - qrTotalH;
      drawThemedQR(T, qrX, qrY, qrSize, qrLink, qrLabel);
    }
  }

  function drawDailyCalendar(T, x, y, w, h, year, month, hideUsd, showSub, isUsd){
    const F_MONO = (T.fonts && T.fonts.mono) || '"JetBrains Mono", monospace';
    rrect(ctx, x, y, w, h, 18);
    ctx.fillStyle = T.glass;
    ctx.fill();
    ctx.strokeStyle = T.lineSoft;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const innerPad = 16;
    const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const rows = Math.ceil((startOffset + daysInMonth) / 7);

    const gap = 8;
    const headH = 26;
    const cellW = (w - innerPad * 2 - gap * 6) / 7;
    const cellH = (h - innerPad * 2 - headH - gap * (rows - 1)) / rows;

    ctx.textAlign = 'center';
    ctx.font = `700 12.5px ${F_MONO}`;
    days.forEach((d, i) => {
      ctx.fillStyle = i >= 5 ? T.gold : T.muted;
      ctx.fillText(d, x + innerPad + i * (cellW + gap) + cellW / 2, y + innerPad + 14);
    });

    const pipsFont = Math.max(14, Math.min(20, Math.floor(cellH * 0.20)));
    const subFont  = Math.max(10, Math.min(12, Math.floor(cellH * 0.12)));

    for (let cellIdx = 0; cellIdx < rows * 7; cellIdx++) {
      const col = cellIdx % 7;
      const row = Math.floor(cellIdx / 7);
      const cx = x + innerPad + col * (cellW + gap);
      const cy = y + innerPad + headH + row * (cellH + gap);
      const dayNum = cellIdx - startOffset + 1;

      if (dayNum < 1 || dayNum > daysInMonth) {
        rrect(ctx, cx, cy, cellW, cellH, 10);
        ctx.fillStyle = 'rgba(255,255,255,.02)';
        ctx.fill();
        continue;
      }

      const data = dayMap[dayNum];
      rrect(ctx, cx, cy, cellW, cellH, 10);

      if (data) {
        const win = isUsd ? (data.usd >= 0) : (data.pips !== 0 ? data.pips >= 0 : data.usd >= 0);
        ctx.fillStyle = win ? T.greenBg : T.redBg;
        ctx.fill();
        ctx.strokeStyle = win ? T.green : T.red;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else {
        ctx.fillStyle = T.cell;
        ctx.fill();
        ctx.strokeStyle = T.lineSoft;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = data ? T.text : T.muted;
      ctx.font = `700 12px ${F_MONO}`;
      ctx.fillText(String(dayNum), cx + 8, cy + 18);

      if (data) {
        const win = isUsd ? (data.usd >= 0) : (data.pips !== 0 ? data.pips >= 0 : data.usd >= 0);
        ctx.textAlign = 'center';
        ctx.fillStyle = win ? T.green : T.red;
        ctx.font = `700 ${pipsFont}px ${F_MONO}`;
        const mainVal = isUsd
          ? fmtUsdShort(data.usd)
          : `${data.pips >= 0 ? '+' : ''}${data.pips.toFixed(1)}p`;
        ctx.fillText(mainVal, cx + cellW / 2, cy + cellH * (showSub ? 0.57 : 0.62));

        if (showSub && cellH >= 74) {
          ctx.fillStyle = T.text;
          ctx.globalAlpha = 0.82;
          ctx.font = `600 ${subFont}px ${F_MONO}`;
          const sub = isUsd
            ? `${data.pips >= 0 ? '+' : ''}${data.pips.toFixed(0)}p · ${data.trades}T`
            : (hideUsd ? `${data.trades}T` : `${fmtUsdShort(data.usd)} · ${data.trades}T`);
          ctx.fillText(sub, cx + cellW / 2, cy + cellH - 10);
          ctx.globalAlpha = 1;
        }
      }
    }
    ctx.textAlign = 'left';
  }

  function drawWeeklyCalendar(T, x, y, w, h, year, month, hideUsd, isUsd){
    const F_BODY = (T.fonts && T.fonts.body) || '"DM Sans", Inter, sans-serif';
    const F_MONO = (T.fonts && T.fonts.mono) || '"JetBrains Mono", monospace';
    rrect(ctx, x, y, w, h, 18);
    ctx.fillStyle = T.glass;
    ctx.fill();
    ctx.strokeStyle = T.lineSoft;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstOffset = (new Date(year, month, 1).getDay() + 6) % 7;
    const totalWeeks = Math.ceil((firstOffset + daysInMonth) / 7);
    const shortMonth = new Date(year, month, 1).toLocaleDateString('en-US', { month:'short' });

    const weeks = [];
    for (let wi = 0; wi < totalWeeks; wi++) {
      const startDay = Math.max(1, wi * 7 - firstOffset + 1);
      const endDay = Math.min(daysInMonth, (wi + 1) * 7 - firstOffset);
      const wk = { label:`WEEK ${wi + 1}`, range:`${String(startDay).padStart(2,'0')} – ${String(endDay).padStart(2,'0')} ${shortMonth}`, pips:0, winPips:0, lossPips:0, usd:0, grossWin:0, grossLoss:0, trades:0, wins:0, days:0 };
      for (let d = startDay; d <= endDay; d++) {
        const it = dayMap[d];
        if (!it) continue;
        wk.pips += it.pips; wk.winPips += it.winPips; wk.lossPips += it.lossPips;
        wk.usd += it.usd; wk.grossWin += it.grossWin; wk.grossLoss += it.grossLoss;
        wk.trades += it.trades; wk.wins += it.wins; wk.days++;
      }
      weeks.push(wk);
    }

    const innerPad = 18;
    const gap = 10;
    const rowH = (h - innerPad * 2 - gap * (weeks.length - 1)) / weeks.length;
    const maxAbsVal = Math.max(10, ...weeks.map(k => Math.abs(isUsd ? k.usd : k.pips)));

    weeks.forEach((wk, i) => {
      const ry = y + innerPad + i * (rowH + gap);
      const rx = x + innerPad;
      const rw = w - innerPad * 2;
      const hasData = wk.trades > 0;
      const win = isUsd ? (wk.usd >= 0) : (wk.pips !== 0 ? wk.pips >= 0 : wk.usd >= 0);

      rrect(ctx, rx, ry, rw, rowH, 14);
      ctx.fillStyle = hasData ? (win ? T.greenBg : T.redBg) : T.cell;
      ctx.fill();
      ctx.strokeStyle = hasData ? (win ? T.green : T.red) : T.lineSoft;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = T.gold;
      ctx.font = `700 17px ${F_BODY}`;
      ctx.fillText(wk.label, rx + 20, ry + rowH * 0.42);

      ctx.fillStyle = T.muted;
      ctx.font = `600 13px ${F_MONO}`;
      ctx.fillText(wk.range, rx + 20, ry + rowH * 0.72);

      const barX = rx + 185;
      const barW = rw - 405;
      if (barW > 70) {
        const barY = ry + rowH * 0.48;
        rrect(ctx, barX, barY, barW, 9, 4.5);
        ctx.fillStyle = 'rgba(255,255,255,.08)';
        ctx.fill();

        if (hasData) {
          const fillW = Math.max(10, (Math.abs(isUsd ? wk.usd : wk.pips) / maxAbsVal) * barW);
          rrect(ctx, barX, barY, fillW, 9, 4.5);
          ctx.fillStyle = win ? T.green : T.red;
          ctx.fill();
        }

        ctx.fillStyle = T.text;
        ctx.font = `600 12.5px ${F_MONO}`;
        const info = hasData
          ? (isUsd
              ? `${wk.trades} Trades • +$${wk.grossWin.toLocaleString('en-US', {maximumFractionDigits:0})} / -$${wk.grossLoss.toLocaleString('en-US', {maximumFractionDigits:0})}`
              : `${wk.trades} Trades • +${wk.winPips.toFixed(0)}p / -${wk.lossPips.toFixed(0)}p`)
          : 'No trading activity';
        ctx.fillText(info, barX, barY - 10);
      }

      ctx.textAlign = 'right';
      if (hasData) {
        ctx.fillStyle = win ? T.green : T.red;
        ctx.font = `700 25px ${F_MONO}`;
        const mainTxt = isUsd
          ? `${wk.usd >= 0 ? '+' : '-'}$${Math.abs(wk.usd).toLocaleString('en-US', {maximumFractionDigits:0})}`
          : `${wk.pips >= 0 ? '+' : ''}${wk.pips.toFixed(1)} PIPS`;
        ctx.fillText(mainTxt, rx + rw - 20, ry + rowH * 0.48);

        ctx.fillStyle = T.text;
        ctx.font = `600 13px ${F_MONO}`;
        const sub = isUsd
          ? `${wk.pips >= 0 ? '+' : ''}${wk.pips.toFixed(1)}p • ${wk.days}d`
          : (hideUsd ? `${wk.days} Active Days` : `${wk.usd >= 0 ? '+' : '-'}$${Math.abs(wk.usd).toLocaleString('en-US', {maximumFractionDigits:0})} • ${wk.days}d`);
        ctx.fillText(sub, rx + rw - 20, ry + rowH * 0.78);
      } else {
        ctx.fillStyle = T.muted;
        ctx.font = `700 18px ${F_MONO}`;
        ctx.fillText('—', rx + rw - 20, ry + rowH * 0.58);
      }
    });
    ctx.textAlign = 'left';
  }

  // ===== AUTO-SCAN & RANDOM PICKER FOLDER /theme =====
  function probeImage(url){
    return new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve({ ok: true, url, img });
      img.onerror = () => resolve({ ok: false, url });
      img.src = url;
    });
  }

  async function probeThemeNumber(num){
    for (const ext of THEME_CFG.exts) {
      const url = `${THEME_CFG.folder}/${THEME_CFG.prefix}${num}.${ext}`;
      const res = await probeImage(url);
      if (res.ok) return { ok: true, num, ext, url, img: res.img };
    }
    return { ok: false, num };
  }

  async function scanThemeFolder(){
    const info = $('trpBgInfo');
    if (info) info.textContent = `Memindai folder ${THEME_CFG.folder}…`;
    availableThemes = [];
    let misses = 0;
    const batchSize = 5;

    for (let i = 1; i <= THEME_CFG.maxScan; i += batchSize) {
      const batch = [];
      for (let j = i; j < i + batchSize && j <= THEME_CFG.maxScan; j++) {
        batch.push(probeThemeNumber(j));
      }
      const results = await Promise.all(batch);
      for (const r of results) {
        if (r.ok) {
          availableThemes.push(r);
          misses = 0;
        } else {
          misses++;
        }
      }
      if (misses >= THEME_CFG.stopAfterMiss) break;
    }

    if (availableThemes.length > 0) {
      pickRandomTheme();
    } else if (info) {
      info.textContent = `Belum ada file ${THEME_CFG.prefix}1.(png/jpg/webp) di folder ${THEME_CFG.folder}`;
    }
  }

  function pickRandomTheme(){
    if (!availableThemes.length) {
      scanThemeFolder();
      return;
    }
    let nextIdx = Math.floor(Math.random() * availableThemes.length);
    if (availableThemes.length > 1 && nextIdx === currentThemeIdx) {
      nextIdx = (nextIdx + 1 + Math.floor(Math.random() * (availableThemes.length - 1))) % availableThemes.length;
    }
    currentThemeIdx = nextIdx;
    const picked = availableThemes[currentThemeIdx];
    customBgImg = picked.img;
    if ($('trpBgInfo')) {
      $('trpBgInfo').textContent = `Aktif: ${THEME_CFG.prefix}${picked.num}.${picked.ext} (${availableThemes.length} gambar tersedia)`;
    }
    render();
  }

  // ===== EVENT BINDINGS =====
  $('trpBgRandom')?.addEventListener('click', pickRandomTheme);
  $('trpCustomBgToggle')?.addEventListener('change', e => {
    if ($('trpCustomBgWrap')) $('trpCustomBgWrap').hidden = !e.target.checked;
  });
  $('trpBgFile')?.addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        customBgImg = img;
        if ($('trpBgInfo')) $('trpBgInfo').textContent = `Custom upload: ${file.name}`;
        render();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
  $('trpBgClear')?.addEventListener('click', () => {
    customBgImg = null;
    currentThemeIdx = -1;
    if ($('trpBgFile')) $('trpBgFile').value = '';
    if ($('trpBgInfo')) {
      $('trpBgInfo').textContent = availableThemes.length
        ? `Latar polos aktif (${availableThemes.length} gambar di ${THEME_CFG.folder} siap dipakai)`
        : 'Latar polos tema aktif';
    }
    render();
  });

  $('trpReportFile')?.addEventListener('change', e => handleReportFile(e.target.files?.[0]));

  $('trpManualToggle')?.addEventListener('change', e => {
    syncFromSource(true);
    if (e.target.checked) openDayModal();
    else closeDayModal();
  });

  $('trpOpenManualBtn')?.addEventListener('click', () => openDayModal());

  mQ('#trpCalGrid')?.addEventListener('click', e => {
    const btn = e.target.closest('.trp-calday[data-day]');
    if (!btn) return;
    selectManualDay(parseInt(btn.dataset.day, 10));
  });

  mQ('#trpCalPrevM')?.addEventListener('click', () => shiftModalMonth(-1));
  mQ('#trpCalNextM')?.addEventListener('click', () => shiftModalMonth(1));
  mQ('#trpModalMonth')?.addEventListener('change', e => {
    if (!e.target.value) return;
    if ($('trpMonth')) $('trpMonth').value = e.target.value;
    syncFromSource(false);
    openDayModal(1);
  });

  mQ('#trpCalClearMonth')?.addEventListener('click', () => {
    const { key } = getSelectedYM();
    if (!confirm(`Hapus semua transaksi manual di bulan ${key}?`)) return;
    manualStore[key] = {};
    saveManualStore();
    renderModalTradeList();
    syncFromSource(false);
  });

  $('trpModalClose')?.addEventListener('click', closeDayModal);
  $('trpDayModal')?.addEventListener('click', e => {
    if (e.target === $('trpDayModal')) closeDayModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('trpDayModal') && !$('trpDayModal').hidden) closeDayModal();
  });

  $('trpQuickRes')?.addEventListener('click', e => {
    const btn = e.target.closest('button[data-res]');
    if (!btn) return;
    activeResMode = btn.dataset.res;
    $('trpQuickRes').querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn));
    updateModalPreviewCalc();
  });

  ['trpInPair','trpInSide','trpInLot','trpInEntry','trpInSL','trpInTP','trpInExit','trpInUsd'].forEach(id => {
    $(id)?.addEventListener('input', () => {
      if (id === 'trpInExit') {
        activeResMode = 'custom';
        $('trpQuickRes')?.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.res === 'custom'));
      }
      updateModalPreviewCalc();
    });
    $(id)?.addEventListener('change', updateModalPreviewCalc);
  });

  $('trpAddTradeBtn')?.addEventListener('click', () => {
    if (activeModalDay == null) return;
    const calc = updateModalPreviewCalc();
    if (!(calc.entry > 0) || !(calc.exit > 0)) {
      alert('Isi Entry Price dan Exit/TP/SL terlebih dahulu.');
      return;
    }
    const { key } = getSelectedYM();
    const mObj = getMonthManualObj(key);
    if (!Array.isArray(mObj[activeModalDay])) mObj[activeModalDay] = [];

    mObj[activeModalDay].push({
      id: Date.now() + Math.floor(Math.random() * 1000),
      pair: calc.pair.toUpperCase(),
      side: calc.isSell ? 'sell' : 'buy',
      lot: calc.lot,
      entry: calc.entry,
      sl: calc.sl,
      tp: calc.tp,
      exit: calc.exit,
      pips: Number(calc.pips.toFixed(2)),
      usd: Number(calc.usd.toFixed(2)),
      result: activeResMode
    });

    saveManualStore();
    if ($('trpInUsd')) $('trpInUsd').value = '';
    renderModalTradeList();
    syncFromSource(false);
  });

  mQ('#trpModalList')?.addEventListener('click', e => {
    const del = e.target.closest('[data-del-tid]');
    if (!del || activeModalDay == null) return;
    const tid = Number(del.dataset.delTid);
    const { key } = getSelectedYM();
    const mObj = getMonthManualObj(key);
    if (Array.isArray(mObj[activeModalDay])) {
      mObj[activeModalDay] = mObj[activeModalDay].filter(t => t.id !== tid);
      if (!mObj[activeModalDay].length) delete mObj[activeModalDay];
      saveManualStore();
      renderModalTradeList();
      syncFromSource(false);
    }
  });

  $('trpClearDayBtn')?.addEventListener('click', () => {
    if (activeModalDay == null) return;
    const { key } = getSelectedYM();
    const mObj = getMonthManualObj(key);
    delete mObj[activeModalDay];
    saveManualStore();
    renderModalTradeList();
    syncFromSource(false);
  });

  ['trpPct','trpPair','trpTitle'].forEach(id => {
    $(id)?.addEventListener('input', () => {
      if ($('trpManualToggle')?.checked) {
        if (id === 'trpPct') manualState.pct = $('trpPct').value;
        if (id === 'trpPair') manualState.pair = $('trpPair').value;
        if (id === 'trpTitle') manualState.title = $('trpTitle').value;
      }
      render();
    });
  });

  ['trpBgDim','trpBgPos','trpQrLink','trpQrLabel'].forEach(id => $(id)?.addEventListener('input', render));
  ['trpViewMode','trpUnit','trpRatio','trpTheme','trpHideUsd','trpShowSub'].forEach(id => $(id)?.addEventListener('change', () => {
    renderManualCalendarUI();
    render();
  }));
  $('trpSource')?.addEventListener('change', () => syncFromSource(true));
  ['trpMonth','trpPipSize'].forEach(id => $(id)?.addEventListener('change', () => {
    syncFromSource(false);
    if (id === 'trpMonth' && $('trpDayModal') && !$('trpDayModal').hidden) {
      openDayModal(activeModalDay);
    }
  }));

  $('trpSyncBtn')?.addEventListener('click', () => syncFromSource(true));
  $('trpDownloadBtn')?.addEventListener('click', async () => {
    await document.fonts.ready;
    await render();
    const a = document.createElement('a');
    const mode = $('trpViewMode')?.value || 'day';
    const unit = $('trpUnit')?.value || 'pips';
    const ym = $('trpMonth')?.value || 'recap';
    a.download = `golden-break-${mode}-${unit}-recap-${ym}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  });
  $('trpCopyBtn')?.addEventListener('click', async () => {
    await document.fonts.ready;
    await render();
    try {
      const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      if ($('trpSourceStatus')) $('trpSourceStatus').textContent = 'Gambar disalin ke clipboard (siap Paste di WA/IG/Telegram)';
    } catch (e) {
      if ($('trpSourceStatus')) $('trpSourceStatus').textContent = 'Browser tidak mendukung salin langsung — klik Download PNG';
    }
  });

  window.addEventListener('fx-recap-sync', () => {
    if ($('trpSource')?.value === 'history' && !$('trpManualToggle')?.checked) syncFromSource(false);
  });

  document.querySelectorAll('[data-view="share"]').forEach(btn => {
    btn.addEventListener('click', () => setTimeout(() => syncFromSource(false), 120));
  });

  syncFromSource(false);
  scanThemeFolder();
  document.fonts.ready.then(() => render());
})();
