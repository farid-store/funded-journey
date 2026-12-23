
/* Golden Break Trade Card & Certificate Studio v2.4
- Deteksi Prop Firm otomatis dari nama server MT5 + daftar prop firm lengkap
- Ellipsis (...) & clipping kolom ketat agar teks panjang tidak melewati garis
- Toggle 2 Kolom (Candle + Metrik) vs Full Candle untuk data OHLC asli
- Fallback ilustrasi 28 candle realistis (TP vs SL reversal) saat OHLC open-close tidak tercatat
- Sertifikat 5 format (16:9, 4:3, A4, 3:4, 1:1), kurva saldo, total WD, TX hash, & QR Web Proof */
(function(){
'use strict';
const $ = id => document.getElementById(id);
const MONTHS = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const n = v => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const has = v => v !== undefined && v !== null && v !== '' && !(typeof v === 'number' && !Number.isFinite(v));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const posNum = v => { const x = Number(v); return Number.isFinite(x) && x > 0 ? x : null; };
const fxData = () => window.__FX || {};
const account = () => fxData().account || {};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function studioTheme(slot){
  if(window.GBC_CERT_ENGINE && typeof window.GBC_CERT_ENGINE.getTheme === 'function'){
    return window.GBC_CERT_ENGINE.getTheme(slot);
  }
  return {
    brand: { monogram: 'GB', name: 'GOLDEN BREAK CAPITAL', registryLabel: 'OFFICIAL VERIFICATION REGISTRY' },
    palette: {
      bgTop: '#161A1E', bgMid: '#101214', bgBottom: '#0C0E10',
      surface: '#1C2024', surfaceAlt: '#14171B',
      border: 'rgba(197,164,109,0.24)', borderSoft: 'rgba(242,239,232,0.10)',
      goldLight: '#EFE2BC', goldMid: '#C5A46D', goldDark: '#8C6B32',
      textMain: '#F2EFE8', textMuted: '#A5A7A8', textFaint: '#74787D',
      positive: '#34D399', negative: '#EF6270', glowColor: 'rgba(197,164,109,0.10)'
    },
    fonts: {
      headline: '"Playfair Display","Cormorant Garamond",Georgia,serif',
      body: '"DM Sans","Inter",system-ui,sans-serif',
      display: '"DM Sans","Chakra Petch","Inter",sans-serif',
      mono: '"JetBrains Mono",ui-monospace,monospace',
      signature: '"Great Vibes","Playfair Display",cursive'
    }
  };
}

const FIRMS = [
  ['WeMasterTrade', /we[\s_-]*master[\s_-]*trade|(?:^|[^a-z0-9])wmt(?:[-_\s0-9]|$)/i],
  ['Blue Guardian', /blue[\s_-]*guardian|guardian[\s_-]*markets/i],
  ['Funded Trader Markets', /funded[\s_-]*trader[\s_-]*markets|(?:^|[^a-z0-9])ftm(?:[-_\s0-9]|$)/i],
  ['FundedNext', /funded[\s_-]*next/i],
  ['FundingPips', /funding[\s_-]*pips/i],
  ['FTMO', /(?:^|[^a-z0-9])ftmo(?:[-_\s0-9]|$|server|demo|live)/i],
  ['The5ers', /5ers|five[\s_-]*percent/i],
  ['Alpha Trader Firm', /alpha[\s_-]*trader|alpha[\s_-]*funded/i],
  ['Alpha Capital Group', /alpha[\s_-]*capital|(?:^|[^a-z0-9])acg[\s_-]*markets/i],
  ['Goat Funded Trader', /goat[\s_-]*funded|(?:^|[^a-z0-9])gft(?:[-_\s0-9]|$)/i],
  ['Propanium', /propanium/i],
  ['E8 Markets', /(?:^|[^a-z0-9])e8(?:[\s_-]*(?:markets|funding|live|demo|server|trade)|\b)/i],
  ['Maven Trading', /maven[\s_-]*(?:trading|markets|live|demo|server)?/i],
  ['The Funded Trader', /the[\s_-]*funded[\s_-]*trader|(?:^|[^a-z0-9])tft(?:[-_\s0-9]|$)/i],
  ['FXIFY', /fxify/i],
  ['FunderPro', /funder[\s_-]*pro/i],
  ['Funded Elite', /funded[\s_-]*elite/i],
  ['BrightFunded', /bright[\s_-]*funded/i],
  ['Aqua Funded', /aqua[\s_-]*funded/i],
  ['Audacity Capital', /audacity/i],
  ['Funded Trading Plus', /funded[\s_-]*trading[\s_-]*plus/i],
  ['MyFundedFX', /my[\s_-]*funded[\s_-]*fx|seacrest/i],
  ['City Traders Imperium', /city[\s_-]*traders|(?:^|[^a-z0-9])cti(?:[-_\s0-9]|$)/i],
  ['Instant Funding', /instant[\s_-]*funding/i],
  ['Lux Trading Firm', /lux[\s_-]*trading/i],
  ['Finotive Funding', /finotive/i],
  ['For Traders', /for[\s_-]*traders/i],
  ['Topstep', /topstep/i],
  ['Apex Trader Funding', /apex[\s_-]*trader/i],
  ['Take Profit Trader', /take[\s_-]*profit[\s_-]*trader/i],
  ['Funding Traders', /funding[\s_-]*traders/i],
  ['Fundora', /fundora/i],
  ['QT Funded', /qt[\s_-]*funded/i],
  ['Top One Trader', /top[\s_-]*one[\s_-]*trader/i],
  ['FundedHive', /funded[\s_-]*hive/i],
  ['ThinkCapital', /think[\s_-]*capital/i],
  ['Fintokei', /fintokei/i],
  ['RebelsFunding', /rebels[\s_-]*funding/i],
  ['DNA Funded', /dna[\s_-]*funded/i],
  ['Hola Prime', /hola[\s_-]*prime/i],
  ['Lark Funding', /lark[\s_-]*funding/i]
];

function firmFromServer(srv){
  let s = String(srv || '').trim();
  if(!s) return '';
  // Bersihkan akhiran teknis server MT4/MT5 (Live, Demo, Server, MT5, angka, dsb.)
  s = s.replace(/(?:[-_.\s]+(?:live|demo|real|server|srv|mt[45]|trade|trading|prop|funded|eval(?:uation)?|challenge|phase\d*|pro|std|standard|raw|ecn|global|int(?:l)?|eu|us|uk|asia|sg|hk|cy|sc|mu|svg|ltd|llc|inc|group|markets?|\d+))+$/gi, '').trim();
  if(/[-_]/.test(s)){
    const seg = s.split(/[-_]+/).map(v => v.trim()).filter(Boolean);
    if(seg.length && seg[0].length >= 3) s = seg[0];
  }
  s = s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
  if(!s || /^(mt[45]|server|live|demo|real|\d+)$/i.test(s)) return '';
  return s;
}

function inferFirm(a, custom){
  a = a || {};
  if(custom && custom.firm && String(custom.firm).trim()) return String(custom.firm).trim();
  if(a.propFirm || a.propFirmName) return String(a.propFirm || a.propFirmName).trim();
  const text = [a.server, a.accountLabel, a.label, a.company, a.broker, a.name, a.displayName, fxData().accountId].filter(Boolean).join(' | ');
  for(const [nm, re] of FIRMS) if(re.test(text)) return nm;
  const fromSrv = firmFromServer(a.server);
  if(fromSrv) return fromSrv;
  const lab = String(a.accountLabel || a.label || '').trim();
  if(/funded|challenge|prop|evaluation|phase|stellar|instant/i.test(lab)) return lab;
  return firmFromServer(a.company || a.broker) || '';
}

/* ---------- format ---------- */
function toSec(v){
  if(!has(v)) return NaN;
  let x = Number(v);
  if(!Number.isFinite(x)){ const d = Date.parse(v); return Number.isFinite(d) ? Math.floor(d/1000) : NaN; }
  return x > 1e12 ? Math.floor(x/1000) : x;
}
function wib(sec){
  if(!Number.isFinite(sec)) return null;
  const d = new Date((sec + 7*3600)*1000), p = v => String(v).padStart(2,'0');
  return { d:`${p(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`, t:`${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`, day:`${p(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]}`, key:`${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`, h:d.getUTCHours() };
}
const dtFull = sec => { const w = wib(sec); return w ? `${w.d} · ${w.t} WIB` : '—'; };
function fmtMoney(v, cur, signed){
  const x = n(v), c = cur || 'USD';
  let s;
  try { s = new Intl.NumberFormat('en-US',{style:'currency',currency:c,maximumFractionDigits:2}).format(Math.abs(x)); }
  catch(e){ s = `${c} ${Math.abs(x).toFixed(2)}`; }
  return (x < 0 ? '-' : (signed && x > 0 ? '+' : '')) + s;
}
function decimalsOf(v){ if(!Number.isFinite(v)) return 0; const s = v.toFixed(5).replace(/0+$/,''); const i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; }
function priceFmtFor(vals, sym){
  let d = Math.max(0, ...vals.filter(v => v != null && Number.isFinite(Number(v))).map(v => decimalsOf(Number(v))));
  if(!d) d = /XAU|XAG|JPY|BTC|ETH|US30|NAS|SPX|GER|DJ/i.test(sym||'') ? 2 : 5;
  d = clamp(d, 2, 5);
  return v => Number.isFinite(Number(v)) ? Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}) : '—';
}
function fmtDur(s){ s = Math.max(0, Math.floor(n(s))); if(s < 60) return `${s}d`; if(s < 3600) return `${Math.floor(s/60)}m ${s%60}d`; if(s < 86400) return `${Math.floor(s/3600)}j ${Math.floor(s%3600/60)}m`; return `${Math.floor(s/86400)}h ${Math.floor(s%86400/3600)}j`; }

function fmtPriceDist(diff, sym, refPrice, signed = true){
  if(!Number.isFinite(diff)) return '—';
  const s = String(sym || '').toUpperCase();
  const sign = diff < 0 ? '-' : (signed && diff > 0 ? '+' : '');
  const abs = Math.abs(diff);
  const isMetalOrIdx = /XAU|XAG|GOLD|SILVER|BTC|ETH|SOL|US30|NAS|USTEC|SPX|US500|GER|DAX|DJ|OIL|WTI|BRENT/i.test(s) || (Number(refPrice) >= 50 && !/JPY/.test(s));
  if(isMetalOrIdx) return `${sign}${abs.toFixed(2)} pts`;
  if(/JPY/.test(s)) return `${sign}${(abs / 0.01).toFixed(1)} pips`;
  if(Number(refPrice) > 0 && Number(refPrice) < 25) return `${sign}${(abs / 0.0001).toFixed(1)} pips`;
  return `${sign}${abs.toFixed(2)} pts`;
}

function marketSessionWib(sec){
  const w = wib(sec);
  if(!w) return '—';
  const h = w.h;
  if(h >= 19 && h <= 22) return 'LDN / NY';
  if(h >= 14 && h <= 18) return 'LONDON';
  if(h >= 7 && h <= 13) return 'ASIA / TOKYO';
  if(h >= 4 && h <= 6) return 'SYDNEY';
  return 'NEW YORK';
}

/* ---------- trade model ---------- */
const keyOf = t => String(t.ticket ?? t.positionId ?? t.id ?? `${t.symbol||''}_${t.closeTime||t.time||''}_${t.netProfit||0}`);
function pickedTrade(){
  const fx = fxData(), sel = $('intelReplaySelect');
  if(!Array.isArray(fx.history) || !fx.history.length) return null;
  const sorted = [...fx.history].sort((a,b) => n(b.closeTime||b.time) - n(a.closeTime||a.time));
  return sorted.find(t => keyOf(t) === sel?.value) || sorted[0] || null;
}
function model(t){
  const a = account(), s = String(t.type ?? t.side ?? '').toLowerCase();
  const side = s.includes('buy') || s === '0' ? 'BUY' : (s.includes('sell') || s === '1' ? 'SELL' : String(t.type || 'TRADE').toUpperCase());
  const entry = posNum(t.openPrice ?? t.priceOpen ?? t.entry), exit = posNum(t.closePrice ?? t.priceClose ?? t.exit);
  const sl = posNum(t.sl ?? t.stopLoss), tp = posNum(t.tp ?? t.takeProfit);
  const closeS = toSec(t.closeTime ?? t.time ?? t.closeTimeMs);
  let openS = toSec(t.openTime ?? t.timeOpen ?? t.open_time);
  if(!Number.isFinite(openS) && has(t.durationSec) && Number.isFinite(closeS)) openS = closeS - n(t.durationSec);
  const net = n(t.netProfit ?? t.profit), start = n(a.startingBalance ?? a.initialBalance);
  const dir = side === 'SELL' ? -1 : 1;
  const isl = posNum(t.initialSl), itp = posNum(t.initialTp), exitAvg = posNum(t.avgClosePrice) || exit;
  const newEA = t.initialSlSrc !== undefined;
  const riskSl = isl > 0 ? isl : (newEA ? 0 : sl);
  const planTp = itp > 0 ? itp : tp;
  const rSrc = isl > 0 ? 'initial' : (newEA ? 'unknown' : 'final');
  const risk = riskSl && entry ? Math.abs(entry - riskSl) : 0;
  const rMult = risk && exitAvg && entry ? (exitAvg - entry) * dir / risk : null;
  const planRR = risk && planTp && entry ? Math.abs(planTp - entry) / risk : null;
  return { t, a, side, entry, exit, sl, tp, openS, closeS, net, dir, cur:a.currency || 'USD',
    sym:String(t.symbol || '').trim() || 'SYMBOL', vol:has(t.volume) ? t.volume : t.lots, ticket:t.ticket ?? t.positionId ?? t.id,
    gross:t.profit, comm:t.commission, swap:t.swap, dur:has(t.durationSec) ? n(t.durationSec) : (Number.isFinite(openS) && Number.isFinite(closeS) ? closeS - openS : NaN),
    retPct:start ? net/start*100 : null, rMult, rSrc, planRR, reason:exitReasonOf(t, entry, exit, sl, tp, risk), comment:String(t.comment || t.reason || '').trim() };
}

function exitReasonOf(t, entry, exit, sl, tp, risk){
  const r = String(t.exitReason || '').toUpperCase(); if(r && r !== 'OTHER') return r;
  const tol = Math.max(1e-5, (risk || 0)*0.06);
  if(exit && sl && Math.abs(exit - sl) <= tol) return 'SL';
  if(exit && tp && Math.abs(exit - tp) <= tol) return 'TP';
  return r || '';
}

/* ---------- candle loading (per-trade, window waktu) ---------- */
const TF_SEC = { M1:60, M5:300, M15:900, M30:1800, H1:3600, H4:14400, D1:86400, W1:604800 };
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g,'');
const symMatch = (a, b) => { a = norm(a); b = norm(b); return !!a && !!b && (a === b || (Math.min(a.length,b.length) >= 6 && (a.startsWith(b) || b.startsWith(a)))); };
const barState = new Map();
const barEpoch = { v:0 };
function barsFromTrade(t){ const a = [t?.candles, t?.ohlc, t?.chartCandles, t?.bars].find(x => Array.isArray(x) && x.length); return a || []; }
function cleanBar(q){
  const time = toSec(q.time ?? q.ts ?? q.t ?? q.date), o = Number(q.open ?? q.o), h = Number(q.high ?? q.h), l = Number(q.low ?? q.l), c = Number(q.close ?? q.c);
  if(!(time > 0) || ![o,h,l,c].every(Number.isFinite)) return null;
  if(h < Math.max(o,c,l) - 1e-9 || l > Math.min(o,c,h) + 1e-9) return null;
  return { time, open:o, high:h, low:l, close:c, symbol:q.symbol, tf:String(q.timeframe ?? q.tf ?? '').toUpperCase() };
}
function tradeWindow(m){
  const c = Number.isFinite(m.closeS) ? m.closeS : Math.floor(Date.now()/1000);
  const o = Number.isFinite(m.openS) ? m.openS : c - 7200;
  return { o:Math.min(o,c), c:Math.max(o,c) };
}
function selectCandles(m, extra){
  const w = tradeWindow(m), fx = fxData();
  const pool = [...barsFromTrade(m.t), ...(Array.isArray(fx.marketBars) ? fx.marketBars : []), ...(extra || [])].map(cleanBar).filter(Boolean)
    .filter(b => !b.symbol || symMatch(b.symbol, m.sym));
  if(!pool.length) return { candles:[], tf:'', coverage:'none', inWin:0 };
  const byTf = new Map();
  pool.forEach(b => { const k = b.tf || 'TF'; if(!byTf.has(k)) byTf.set(k, new Map()); byTf.get(k).set(b.time, b); });
  let best = null;
  byTf.forEach((map, tf) => {
    const ps = TF_SEC[tf] || 300, arr = [...map.values()].sort((a,b) => a.time - b.time);
    const inWin = arr.filter(b => b.time + ps > w.o && b.time < w.c).length;
    if(!inWin) return;
    const score = Math.abs(Math.log(Math.max(inWin,1)/45)) - (inWin >= 4 ? 0.5 : 0);
    if(!best || score < best.score) best = { tf, ps, arr, score, inWin };
  });
  if(!best) return { candles:[], tf:'', coverage:'none', inWin:0 };
  const ctx = Math.max(60, 150 - best.inWin), pad = Math.round(ctx*0.4), padAfter = ctx - pad;
  const from = w.o - pad*best.ps, to = w.c + padAfter*best.ps;
  let cs = best.arr.filter(b => b.time + best.ps > from && b.time < to);
  if(cs.length > 230) cs = cs.slice(cs.length - 230);
  const first = cs[0].time, last = cs[cs.length-1].time + best.ps;
  const coverage = (first <= w.o + best.ps && last >= w.c - best.ps) ? 'full' : 'partial';
  return { candles:cs, tf:best.tf, ps:best.ps, coverage, inWin:best.inWin };
}
function ensureBars(m){
  const k = keyOf(m.t), cur = barState.get(k);
  if(cur && (cur.state === 'loading' || (cur.state === 'ok' && Date.now() - cur.at < 1800000) || (cur.state === 'empty' && Date.now() - cur.at < 300000) || (cur.state === 'unsupported') || (cur.state === 'error' && Date.now() - cur.at < 120000))) return cur;
  const fx = fxData();
  if(typeof fx.fetchBarsRange !== 'function') { const st = { state:'unsupported', bars:[], at:Date.now() }; barState.set(k, st); return st; }
  const w = tradeWindow(m), padS = Math.max(3*3600, Math.min(86400*2, (w.c - w.o)*0.8)), padA = Math.max(6*3600, Math.min(86400*2, (w.c - w.o)*2 + 6*3600));
  const st = { state:'loading', bars:cur?.bars || [], at:Date.now() };
  barState.set(k, st);
  fx.fetchBarsRange(w.o - padS, w.c + padA).then(rows => {
    const bars = (rows || []).map(cleanBar).filter(Boolean).filter(b => symMatch(b.symbol, m.sym));
    barState.set(k, { state: bars.length ? 'ok' : 'empty', bars, at:Date.now() });
  }).catch(err => { console.warn('fetch candle trade', err); barState.set(k, { state:'error', bars:[], at:Date.now(), err:String(err?.message || err) }); })
    .finally(() => { barEpoch.v++; setTimeout(tick, 30); });
  return st;
}

/* ---------- canvas tools (ellipsis '...' ketat agar tidak melewati batas kolom) ---------- */
function rr(x, px, py, w, h, r){ r = Math.max(0, Math.min(r, w/2, h/2)); x.beginPath(); x.moveTo(px+r,py); x.arcTo(px+w,py,px+w,py+h,r); x.arcTo(px+w,py+h,px,py+h,r); x.arcTo(px,py+h,px,py,r); x.arcTo(px,py,px+w,py,r); x.closePath(); }
function tools(x, defFam){
  const hasLS = 'letterSpacing' in x;
  const fallbackFam = defFam || '"DM Sans","Inter",system-ui,sans-serif';
  const ELL = '...';
  const T = (txt, px, py, o = {}) => {
    const { size = 16, weight = 500, color = '#F2EFE8', align = 'left', family = fallbackFam, max = 0, ls = 0, italic = false, minScale = .72 } = o;
    x.save(); x.textAlign = align; x.textBaseline = 'alphabetic'; x.fillStyle = color;
    if(hasLS) x.letterSpacing = ls ? ls + 'px' : '0px';
    let s = size; const f = z => `${italic ? 'italic ' : ''}${weight} ${z}px ${family}`;
    x.font = f(s); let str = String(txt ?? '—');
    if(max > 0){
      while(x.measureText(str).width > max && s > size * minScale){ s -= .5; x.font = f(s); }
      if(x.measureText(str).width > max){
        while(str.length > 1 && x.measureText(str.trimEnd() + ELL).width > max) str = str.slice(0, -1);
        str = str.trimEnd() + ELL;
      }
    }
    x.fillText(str, px, py); const w = x.measureText(str).width; x.restore(); return { w, size:s };
  };
  const measure = (txt, size, weight = 600, family = fallbackFam) => { x.save(); x.font = `${weight} ${size}px ${family}`; const w = x.measureText(String(txt)).width; x.restore(); return w; };
  const wrap = (txt, max, size, weight = 500, family = fallbackFam, maxLines = 2) => {
    x.save(); x.font = `${weight} ${size}px ${family}`;
    const fitEll = s => {
      let t = String(s).trimEnd();
      if(x.measureText(t).width <= max) return t;
      while(t.length > 1 && x.measureText(t.trimEnd() + ELL).width > max) t = t.slice(0, -1);
      return t.trimEnd() + ELL;
    };
    const rawWords = String(txt ?? '').split(/\s+/).filter(Boolean);
    const words = [];
    for(const w of rawWords){
      if(x.measureText(w).width <= max){ words.push(w); continue; }
      const parts = w.split(/(?<=[-_./])/);
      if(parts.length > 1 && parts.every(p => x.measureText(p).width <= max)){
        parts.forEach(p => { if(p) words.push(p); });
      } else {
        words.push(w);
      }
    }
    const lines = []; let line = '';
    for(const w of words){
      const sep = !line ? '' : (/[-_./]$/.test(line) ? '' : ' ');
      const t = line + sep + w;
      if(x.measureText(t).width <= max){
        line = t;
      } else if(!line){
        let chunk = w;
        while(chunk.length > 1 && x.measureText(chunk).width > max) chunk = chunk.slice(0, -1);
        lines.push(chunk);
        line = w.slice(chunk.length);
      } else {
        lines.push(line);
        line = w;
      }
    }
    if(line) lines.push(line);
    const overflow = lines.length > maxLines;
    let out = lines.slice(0, maxLines);
    if(out.length){
      const last = out.length - 1;
      if(overflow){
        let l = out[last].trimEnd();
        while(l.length > 1 && x.measureText(l.trimEnd() + ELL).width > max) l = l.slice(0, -1);
        out[last] = l.trimEnd() + ELL;
      }
      out = out.map(ln => x.measureText(ln).width > max ? fitEll(ln) : ln);
    }
    x.restore(); return out;
  };
  return { T, measure, wrap };
}
function stackChips(items, top, bottom, gap){
  items.sort((a,b) => a.y - b.y);
  for(let i = 0; i < items.length; i++){ const lo = i ? items[i-1].cy + gap : top; items[i].cy = Math.max(items[i].y, lo); }
  for(let i = items.length - 1; i >= 0; i--){ const hi = i < items.length - 1 ? items[i+1].cy - gap : bottom; items[i].cy = Math.min(items[i].cy, hi); }
  for(let i = 0; i < items.length; i++){ const lo = i ? items[i-1].cy + gap : top; items[i].cy = Math.max(items[i].y, lo); }
  return items;
}

function getChartPal(theme){
  const P = theme.palette;
  return {
    bg: P.surfaceAlt,
    grid: P.borderSoft,
    axis: P.textMuted,
    up: P.positive,
    dn: P.negative,
    gold: P.goldMid,
    blue: '#8cb4ff',
    text: P.textMain
  };
}

/* ---------- chart: candlestick OHLC asli (mendukung mode Full & mode 2 Kolom) ---------- */
function panel(x, box, r, CP){ rr(x, box.x, box.y, box.w, box.h, r); x.fillStyle = CP.bg; x.fill(); x.strokeStyle = CP.grid; x.lineWidth = 1; x.stroke(); }
function drawCandleChart(x, box, m, sel, opt = {}){
  const theme = opt.theme || studioTheme('STUDIO_CARD');
  const CP = getChartPal(theme);
  const compact = !!opt.compact;
  const embedded = !!opt.embedded;
  const { T, measure } = tools(x, theme.fonts.body);
  const fs = opt.fs || (compact ? 13 : 15), r = opt.radius ?? 18, { x:bx, y:by, w:bw, h:bh } = box;

  if(!embedded) panel(x, box, r, CP);
  x.save();
  if(embedded){ x.beginPath(); x.rect(bx, by, bw, bh); x.clip(); }
  else { rr(x, bx, by, bw, bh, r); x.clip(); }

  const ps = sel.ps || 300;
  let cs = sel.candles;
  // Pada mode 2 kolom, fokuskan jendela candle di sekitar Open-Close agar batang candle tetap tajam
  if(compact && cs.length > 92){
    const w = tradeWindow(m);
    const endTs = Math.max(w.c, Number.isFinite(opt.touch?.time) ? opt.touch.time : w.c);
    let i0 = cs.findIndex(q => q.time + ps > w.o);
    if(i0 < 0) i0 = 0;
    let i1 = cs.length - 1;
    for(let k = cs.length - 1; k >= 0; k--){ if(cs[k].time <= endTs){ i1 = k; break; } }
    if(i1 < i0) i1 = i0;
    const tradeSpan = i1 - i0 + 1;
    const extra = Math.max(12, 86 - tradeSpan);
    const padL = Math.round(extra * 0.4), padR = extra - padL;
    const s0 = Math.max(0, i0 - padL), s1 = Math.min(cs.length, i1 + 1 + padR);
    if(s1 - s0 >= 4) cs = cs.slice(s0, s1);
  }

  const pf = priceFmtFor([m.entry, m.exit, m.sl, m.tp], m.sym);
  const padX = compact ? 18 : 24;
  T(opt.title || 'PRICE ACTION', bx + padX, by + 14 + fs * 1.2, { size: fs, weight: 700, color: CP.gold, ls: 1, max: bw * 0.42 });
  T(`${m.sym} · ${sel.tf} · ${cs.length} ${compact ? 'bar' : 'candle'}${sel.coverage === 'partial' ? ' · sebagian' : ''}`, bx + bw - padX, by + 14 + fs * 1.2, { size: fs - 1, color: CP.axis, align: 'right', max: bw * 0.52 });

  const col = m.net >= 0 ? CP.up : CP.dn;
  const lv = [['TP', m.tp, CP.up], ['ENTRY', m.entry, CP.gold], ['EXIT', m.exit, CP.blue], ['SL', m.sl, CP.dn]].filter(l => l[1] != null);
  const chipFs = compact ? 11.5 : fs - 1;
  let chipW = 0; lv.forEach(l => { chipW = Math.max(chipW, measure(`${l[0]} ${pf(l[1])}`, chipFs, 700) + (compact ? 18 : 22)); });
  chipW = clamp(chipW, compact ? 86 : 100, bw * (compact ? 0.34 : 0.36));

  const left = bx + (compact ? 16 : 18), right = bx + bw - chipW - (compact ? 16 : 22);
  const top = by + 14 + fs * 1.2 + (compact ? 18 : 22), bottom = by + bh - (fs * 2.5 + 10);
  const plotW = right - left, plotH = bottom - top;

  let lo = Math.min(...cs.map(c => c.low), m.entry ?? Infinity, m.exit ?? Infinity), hi = Math.max(...cs.map(c => c.high), m.entry ?? -Infinity, m.exit ?? -Infinity);
  const core = Math.max(hi - lo, 1e-9), off = new Set();
  [['SL', m.sl], ['TP', m.tp]].forEach(([k, v]) => { if(v == null) return; if(v < lo - core * .9 || v > hi + core * .9) off.add(k); });
  [['SL', m.sl], ['TP', m.tp]].forEach(([k, v]) => { if(v != null && !off.has(k)){ lo = Math.min(lo, v); hi = Math.max(hi, v); } });
  if(!(hi > lo)){ lo -= 1; hi += 1; }
  const padV = (hi - lo) * .08; lo -= padV; hi += padV;
  const py = v => bottom - (v - lo) / (hi - lo) * plotH;
  const ticks = compact ? 4 : 5, step = plotW / cs.length, cw = clamp(step * .62, 2, compact ? 18 : 24);

  x.lineWidth = 1;
  for(let i = 0; i <= ticks; i++){ const yy = top + plotH * i / ticks; x.strokeStyle = CP.grid; x.beginPath(); x.moveTo(left, yy); x.lineTo(right, yy); x.stroke(); }

  const chipItems = lv.map(l => { let y = off.has(l[0]) ? (l[1] > hi ? top + 8 : bottom - 8) : clamp(py(l[1]), top + 4, bottom - 4); return { l, y, cy: y }; });
  const chipH = chipFs + (compact ? 10 : 12);
  stackChips(chipItems, top + chipH / 2, bottom - chipH / 2 + 6, chipH + 4);
  for(let i = 0; i <= ticks; i++){
    const yy = top + plotH * i / ticks, val = hi - (hi - lo) * i / ticks;
    if(chipItems.some(c => Math.abs(c.cy - yy) < chipH * .82)) continue;
    T(pf(val), bx + bw - (compact ? 14 : 22), yy + 4, { size: chipFs - 1, color: CP.axis, align: 'right', max: chipW + 4 });
  }

  const xOf = ts => {
    if(ts <= cs[0].time) return left;
    let i = cs.length - 1; for(let k = 0; k < cs.length; k++){ if(cs[k].time > ts){ i = k - 1; break; } }
    i = Math.max(0, i); const fr = clamp((ts - cs[i].time) / ps, 0, 1); return left + step * (i + fr);
  };
  const hasO = Number.isFinite(m.openS), hasC = Number.isFinite(m.closeS);
  const xo = hasO ? clamp(xOf(m.openS), left, right) : null, xc = hasC ? clamp(xOf(m.closeS), left, right) : null;
  if(xo != null && xc != null && m.entry != null && m.exit != null){
    const y1 = py(m.entry), y2 = py(m.exit); x.fillStyle = m.net >= 0 ? 'rgba(52,211,153,.10)' : 'rgba(239,98,112,.10)';
    x.fillRect(Math.min(xo, xc), clamp(Math.min(y1, y2), top, bottom), Math.max(2, Math.abs(xc - xo)), Math.max(2, Math.min(bottom, Math.max(y1, y2)) - clamp(Math.min(y1, y2), top, bottom)));
  }
  lv.forEach(([k, v, c]) => { if(off.has(k)) return; const yy = py(v); if(yy < top - 1 || yy > bottom + 1) return; x.save(); x.strokeStyle = c; x.globalAlpha = .8; x.lineWidth = 1.4; x.setLineDash([8, 5]); x.beginPath(); x.moveTo(left, yy); x.lineTo(right, yy); x.stroke(); x.restore(); });
  cs.forEach((q, i) => {
    const cx = left + step * i + step / 2, up = q.close >= q.open, c = up ? CP.up : CP.dn;
    x.strokeStyle = c; x.lineWidth = Math.max(1, Math.min(2, cw / 5)); x.beginPath(); x.moveTo(cx, py(q.high)); x.lineTo(cx, py(q.low)); x.stroke();
    const y1 = py(q.open), y2 = py(q.close); x.fillStyle = c; x.fillRect(cx - cw / 2, Math.min(y1, y2), cw, Math.max(1.5, Math.abs(y1 - y2)));
  });

  const tagFs = Math.max(9.5, chipFs - 2);
  [[xo, 'OPEN', CP.gold], [xc, 'CLOSE', CP.blue]].forEach(([xx, label, c]) => {
    if(xx == null) return; x.save(); x.strokeStyle = c; x.globalAlpha = .55; x.lineWidth = 1; x.setLineDash([2, 4]); x.beginPath(); x.moveTo(xx, top); x.lineTo(xx, bottom); x.stroke(); x.restore();
  });
  if(xo != null || xc != null){
    const wO = measure('OPEN', tagFs, 700), wC = measure('CLOSE', tagFs, 700), close2 = xo != null && xc != null && Math.abs(xc - xo) < Math.max(wO, wC) * 2 + 14;
    const place = (xx, label, c, w, preferRight) => {
      let al = preferRight ? 'left' : 'right', tx = preferRight ? xx + 5 : xx - 5;
      if(al === 'left' && tx + w > right) { al = 'right'; tx = xx - 5; } else if(al === 'right' && tx - w < left){ al = 'left'; tx = xx + 5; }
      T(label, tx, top + tagFs + 4, { size: tagFs, weight: 700, color: c, align: al });
    };
    if(xo != null) place(xo, 'OPEN', CP.gold, wO, close2 ? xo <= xc ? false : true : true);
    if(xc != null) place(xc, 'CLOSE', CP.blue, wC, close2 ? xc >= xo ? true : false : false);
  }
  if(xo != null && xc != null && m.entry != null && m.exit != null){
    x.save(); x.strokeStyle = col; x.lineWidth = compact ? 2 : 2.5; x.beginPath(); x.moveTo(xo, py(m.entry)); x.lineTo(xc, py(m.exit)); x.stroke(); x.restore();
  }
  const dotR = compact ? 5.5 : 7;
  const dot = (xx, yy, c) => { if(xx == null || yy < top - 2 || yy > bottom + 2) return; x.beginPath(); x.arc(xx, yy, dotR, 0, Math.PI * 2); x.fillStyle = c; x.fill(); x.lineWidth = 2; x.strokeStyle = CP.bg; x.stroke(); };
  if(opt.touch && Number.isFinite(opt.touch.time) && opt.touch.price != null){
    const tx2 = clamp(xOf(opt.touch.time), left, right), ty2 = py(opt.touch.price);
    if(ty2 >= top && ty2 <= bottom){ x.save(); x.translate(tx2, ty2); x.rotate(Math.PI / 4); x.fillStyle = CP.gold; x.fillRect(-6, -6, 12, 12); x.lineWidth = 2; x.strokeStyle = CP.bg; x.strokeRect(-6, -6, 12, 12); x.restore();
      T('TP kena', clamp(tx2, left + 28, right - 28), clamp(ty2 - 12, top + 14, bottom - 6), { size: Math.max(10, chipFs - 1), weight: 700, color: CP.gold, align: 'center' }); }
  }
  if(m.entry != null) dot(xo, py(m.entry), CP.gold);
  if(m.exit != null) dot(xc, py(m.exit), CP.blue);

  chipItems.forEach(ci => {
    const [k, v, c] = ci.l, label = `${k} ${pf(v)}${off.has(k) ? (v > hi ? ' ▲' : ' ▼') : ''}`, cx0 = right + (compact ? 6 : 10), cy0 = ci.cy - chipH / 2;
    if(!off.has(k)){ x.save(); x.strokeStyle = c; x.globalAlpha = .5; x.lineWidth = 1; x.beginPath(); x.moveTo(right, py(v)); x.lineTo(cx0, ci.cy); x.stroke(); x.restore(); }
    rr(x, cx0, cy0, chipW, chipH, 6); x.fillStyle = theme.palette.bgMid; x.fill(); x.strokeStyle = c; x.globalAlpha = .9; x.lineWidth = 1.1; x.stroke(); x.globalAlpha = 1;
    rr(x, cx0, cy0, chipW, chipH, 6); x.fillStyle = c + '24'; x.fill();
    T(label, cx0 + (compact ? 8 : 10), ci.cy + chipFs * .36, { size: chipFs, weight: 700, color: c, max: chipW - (compact ? 14 : 18) });
  });

  const k = Math.max(1, Math.min(compact ? 3 : 5, Math.floor(plotW / (compact ? 115 : 150))));
  let prevDay = '';
  for(let i = 0; i <= k; i++){
    const idx = Math.round((cs.length - 1) * i / k), w = wib(cs[idx].time); if(!w) continue;
    const tx = clamp(left + step * idx + step / 2, left + 22, right - 22), al = i === 0 ? 'left' : (i === k ? 'right' : 'center'), ax = i === 0 ? left : (i === k ? right : tx);
    T(w.t, ax, bottom + fs + 5, { size: Math.max(10, chipFs - 1), color: CP.axis, align: al });
    if(w.key !== prevDay){ T(w.day, ax, bottom + fs * 2 + 6, { size: Math.max(9.5, chipFs - 2), color: theme.palette.textFaint, align: al }); prevDay = w.key; }
  }
  x.restore();
}

/* ---------- chart: tangga level (state loading saat fetch candle) ---------- */
function drawLadder(x, box, m, info, opt = {}){
  const theme = opt.theme || studioTheme('STUDIO_CARD');
  const CP = getChartPal(theme);
  const { T, wrap } = tools(x, theme.fonts.body), fs = opt.fs || 15, r = opt.radius ?? 18, { x:bx, y:by, w:bw, h:bh } = box;
  panel(x, box, r, CP); x.save(); rr(x, bx, by, bw, bh, r); x.clip();
  T('TRADE LEVELS', bx + 24, by + 14 + fs*1.2, { size:fs, weight:700, color:CP.gold, ls:1 });
  const split = bx + bw*.50, pf = priceFmtFor([m.entry, m.exit, m.sl, m.tp], m.sym), col = m.net >= 0 ? CP.up : CP.dn;
  const tx = bx + 28, tw = split - tx - 20; let ty = by + bh*.36;
  const head = info.loading ? 'Memuat candle…' : 'Candle belum tersedia';
  T(head, tx, ty, { size:fs + 8, weight:700, color:CP.text, max:tw }); ty += fs + 14;
  const body = info.loading ? 'Mengambil data OHLC trade ini dari database.' : (info.msg || 'Tidak ada candle OHLC yang tersimpan untuk simbol & waktu trade ini.');
  wrap(body, tw, fs - 1, 500, theme.fonts.body, 4).forEach(l => { T(l, tx, ty, { size:fs - 1, color:CP.axis, max:tw }); ty += fs + 5; });
  const lv = [['TP', m.tp, CP.up], ['ENTRY', m.entry, CP.gold], ['EXIT', m.exit, CP.blue], ['SL', m.sl, CP.dn]].filter(l => l[1] != null);
  if(lv.length >= 2){
    const top = by + 60, bottom = by + bh - 28, ax = split + 40;
    let lo = Math.min(...lv.map(l => l[1])), hi = Math.max(...lv.map(l => l[1])); if(!(hi > lo)){ lo -= 1; hi += 1; }
    const p = (hi - lo)*.1; lo -= p; hi += p; const py = v => bottom - (v - lo)/(hi - lo)*(bottom - top);
    x.strokeStyle = CP.grid; x.lineWidth = 2; x.beginPath(); x.moveTo(ax, top); x.lineTo(ax, bottom); x.stroke();
    if(m.entry != null && m.exit != null){ x.strokeStyle = col; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(ax, py(m.entry)); x.lineTo(ax, py(m.exit)); x.stroke(); x.lineCap = 'butt'; }
    const chipH = fs + 12, items = lv.map(l => ({ l, y:py(l[1]), cy:py(l[1]) }));
    stackChips(items, top, bottom, chipH + 4);
    const cw = bx + bw - (ax + 26) - 20;
    items.forEach(ci => { const [k, v, c] = ci.l; x.beginPath(); x.arc(ax, py(v), 7, 0, Math.PI*2); x.fillStyle = c; x.fill(); x.lineWidth = 2.5; x.strokeStyle = CP.bg; x.stroke();
      x.save(); x.strokeStyle = c; x.globalAlpha = .5; x.beginPath(); x.moveTo(ax + 8, py(v)); x.lineTo(ax + 26, ci.cy); x.stroke(); x.restore();
      rr(x, ax + 26, ci.cy - chipH/2, cw, chipH, 6); x.fillStyle = c + '24'; x.fill(); x.strokeStyle = c; x.lineWidth = 1.2; x.stroke();
      T(`${k} ${pf(v)}`, ax + 36, ci.cy + fs*.34, { size:fs - 1, weight:700, color:c, max:cw - 20 }); });
  }
  x.restore();
}

/* ---------- panel kanan reusable: % Account Return + 3 Metrik Analitik Non-Duplikat ---------- */
function drawReturnSidePanel(x, rightBox, m, theme){
  const PAL = theme.palette;
  const FNT = theme.fonts;
  const CP = getChartPal(theme);
  const { T } = tools(x, FNT.body);
  const { x: splitX, y: by, w: rightW, h: bh } = rightBox;
  const rcx = splitX + rightW / 2;

  const isLoss = m.reason === 'SL' || m.reason === 'STOPOUT' || m.net < 0;
  const isBE = !isLoss && Math.abs(m.net) < 1e-6;
  const accent = isLoss ? CP.dn : (isBE ? PAL.goldLight : CP.up);
  const accentSoft = isLoss ? 'rgba(239,98,112,.11)' : (isBE ? 'rgba(197,164,109,.10)' : 'rgba(52,211,153,.11)');

  x.save();
  x.beginPath();
  x.rect(splitX, by, rightW, bh);
  x.clip();

  const glow = x.createRadialGradient(rcx, by + 146, 8, rcx, by + 146, rightW * 0.48);
  glow.addColorStop(0, accentSoft);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = glow;
  x.fillRect(splitX, by, rightW, bh * 0.62);

  let pctVal = m.retPct;
  let pctBasis = 'vs Starting Balance';
  if(pctVal == null){
    const curBal = Number(m.a?.balance);
    const prevBal = Number.isFinite(curBal) ? curBal - m.net : NaN;
    if(Number.isFinite(prevBal) && prevBal > 0){
      pctVal = (m.net / prevBal) * 100;
      pctBasis = 'vs Account Balance';
    }
  }

  const hasPct = pctVal != null && Number.isFinite(pctVal);
  const mainStat = hasPct
    ? `${pctVal >= 0 ? '+' : ''}${pctVal.toFixed(2)}%`
    : (m.rMult != null ? `${m.rMult >= 0 ? '+' : ''}${m.rMult.toFixed(2)}R` : '0.00%');
  const mainSub = hasPct
    ? pctBasis
    : (m.rMult != null ? 'Risk-Reward Multiple' : 'Baseline akun belum tersedia');

  T('ACCOUNT RETURN', rcx, by + 56, {
    size: 11, weight: 700, color: CP.gold, align: 'center', family: FNT.mono, ls: 1.8, max: rightW - 32
  });

  x.save();
  x.shadowColor = accent;
  x.shadowBlur = 10;
  T(mainStat, rcx, by + 146, {
    size: 46, weight: 700, color: accent, align: 'center', family: FNT.mono, max: rightW - 44, minScale: 0.54
  });
  x.restore();

  T(mainSub, rcx, by + 178, {
    size: 12, weight: 500, color: PAL.textMuted, align: 'center', max: rightW - 40
  });

  const dlW = 72;
  const dlG = x.createLinearGradient(rcx - dlW / 2, 0, rcx + dlW / 2, 0);
  dlG.addColorStop(0, 'rgba(197,164,109,0)');
  dlG.addColorStop(0.5, PAL.goldMid);
  dlG.addColorStop(1, 'rgba(197,164,109,0)');
  x.strokeStyle = dlG;
  x.lineWidth = 1.2;
  x.beginPath(); x.moveTo(rcx - dlW / 2, by + 206); x.lineTo(rcx + dlW / 2, by + 206); x.stroke();

  const cardX = splitX + 24, cardY = by + 230, cardW = rightW - 48, cardH = 214;
  rr(x, cardX, cardY, cardW, cardH, 14);
  x.fillStyle = PAL.surface;
  x.fill();
  x.strokeStyle = PAL.borderSoft;
  x.lineWidth = 1;
  x.stroke();

  const rawMove = (m.entry != null && m.exit != null) ? (m.exit - m.entry) * m.dir : NaN;
  const moveStr = Number.isFinite(rawMove) ? fmtPriceDist(rawMove, m.sym, m.entry, true) : '—';
  const moveCol = Number.isFinite(rawMove) ? (rawMove > 0 ? CP.up : (rawMove < 0 ? CP.dn : PAL.textMain)) : PAL.textMuted;

  const sessStr = marketSessionWib(Number.isFinite(m.openS) ? m.openS : m.closeS);

  let thirdLbl = 'PLANNED R:R', thirdVal = '—', thirdCol = PAL.textMain;
  if(m.planRR != null && m.planRR > 0){
    thirdVal = `1 : ${m.planRR.toFixed(2)}`;
    thirdCol = PAL.goldLight;
  } else if(m.sl != null && m.entry != null){
    thirdLbl = 'SL DISTANCE';
    thirdVal = fmtPriceDist(Math.abs(m.entry - m.sl), m.sym, m.entry, false);
    thirdCol = CP.dn;
  } else if(Number.isFinite(m.dur) && m.dur >= 60 && m.net !== 0){
    thirdLbl = m.dur >= 3600 ? 'P/L / JAM' : 'P/L / MENIT';
    const perUnit = m.dur >= 3600 ? m.net / (m.dur / 3600) : m.net / (m.dur / 60);
    thirdVal = fmtMoney(perUnit, m.cur, true);
    thirdCol = accent;
  } else if(n(m.gross) > 0){
    thirdLbl = 'NET EFFICIENCY';
    thirdVal = `${clamp((m.net / n(m.gross)) * 100, -999, 100).toFixed(1)}%`;
    thirdCol = PAL.goldLight;
  }

  const rows = [
    ['PRICE MOVE', moveStr, moveCol],
    ['SESSION', sessStr, PAL.goldLight],
    [thirdLbl, thirdVal, thirdCol]
  ];
  const rowH = cardH / rows.length;
  rows.forEach((row, idx) => {
    const ry = cardY + idx * rowH;
    if(idx > 0){
      x.strokeStyle = PAL.borderSoft;
      x.lineWidth = 1;
      x.beginPath(); x.moveTo(cardX + 16, ry); x.lineTo(cardX + cardW - 16, ry); x.stroke();
    }
    const midY = ry + rowH * 0.56;
    T(row[0], cardX + 16, midY, {
      size: 10.5, weight: 700, color: PAL.textFaint, family: FNT.mono, ls: 1.0, max: cardW * 0.42
    });
    T(row[1], cardX + cardW - 16, midY, {
      size: 14.5, weight: 700, color: row[2], align: 'right', family: FNT.mono, max: cardW * 0.52
    });
  });

  T('Metrik analitik eksekusi · non-duplikat', rcx, by + bh - 17, {
    size: 10.5, weight: 500, color: PAL.textFaint, align: 'center', max: rightW - 32
  });

  x.restore();
}

/* ---------- chart: fallback split (kiri: ilustrasi 28 candle natural · kanan: panel return reusable) ---------- */
function buildDummyScenario(seedStr, isSell, isLoss, isBE){
  let h = 2166136261 >>> 0;
  for(let i = 0; i < seedStr.length; i++){
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const rng = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
  const j = amt => (rng() - 0.5) * amt;

  const N = 28, enIdx = 6, exIdx = 19;
  let knots;
  if(isBE){
    knots = [
      [0, 0.42 + j(0.04)], [3, 0.52 + j(0.04)], [5, 0.48],
      [9, 0.62 + j(0.05)], [13, 0.55 + j(0.04)], [16, 0.58 + j(0.04)], [exIdx, 0.48],
      [23, 0.53 + j(0.04)], [N - 1, 0.50 + j(0.04)]
    ];
  } else if(isLoss){
    // BUY SL: Entry -> dorongan tipis -> berbalik menyapu Exit/SL -> pasca-SL mantul balik menuju arah TP (dibalik otomatis saat SELL)
    knots = [
      [0, 0.46 + j(0.05)], [3, 0.57 + j(0.04)], [5, 0.52],
      [8, 0.60 + j(0.04)], [11, 0.44 + j(0.03)], [14, 0.49 + j(0.03)], [17, 0.31 + j(0.03)], [exIdx, 0.24],
      [21, 0.34 + j(0.03)], [24, 0.55 + j(0.04)], [N - 1, 0.78 + j(0.04)]
    ];
  } else {
    // BUY TP: retracement masuk Entry -> ekspansi naik organik dengan pullback -> Exit/TP -> lanjut tipis (dibalik otomatis saat SELL)
    knots = [
      [0, 0.40 + j(0.05)], [3, 0.31 + j(0.04)], [5, 0.28],
      [9, 0.48 + j(0.04)], [12, 0.41 + j(0.03)], [15, 0.63 + j(0.04)], [17, 0.57 + j(0.03)], [exIdx, 0.78],
      [23, 0.84 + j(0.03)], [25, 0.79 + j(0.03)], [N - 1, 0.86 + j(0.03)]
    ];
  }

  const closes = new Array(N);
  for(let k = 0; k < knots.length - 1; k++){
    const [i0, v0] = knots[k], [i1, v1] = knots[k + 1];
    const span = Math.max(1, i1 - i0);
    for(let i = i0; i <= i1; i++){
      const t = (i - i0) / span;
      const ease = t * t * (3 - 2 * t);
      const isKey = i === i0 || i === i1 || i === enIdx - 1 || i === exIdx;
      const noise = isKey ? 0 : (rng() - 0.5) * 0.055;
      closes[i] = v0 + (v1 - v0) * ease + noise;
    }
  }

  const raw = [];
  let prevC = closes[0] + (rng() - 0.5) * 0.035;
  for(let i = 0; i < N; i++){
    const o = prevC;
    const c = closes[i];
    const body = Math.abs(c - o);
    const baseW = Math.max(0.012, body * (0.28 + rng() * 0.65));
    let upW = baseW * (0.45 + rng() * 0.9);
    let dnW = baseW * (0.45 + rng() * 0.9);
    if(i === enIdx && !isLoss) dnW += 0.035 + rng() * 0.02;
    if(i === exIdx && isLoss) dnW += 0.048 + rng() * 0.025;
    if(i === exIdx + 1 && isLoss) dnW += 0.032 + rng() * 0.02;
    raw.push({ open: o, close: c, high: Math.max(o, c) + upW, low: Math.min(o, c) - dnW });
    prevC = c;
  }

  const entryRaw = raw[enIdx].open;
  const exitRaw = raw[exIdx].close;
  const tpDirRaw = isLoss ? Math.max(raw[N - 1].close, entryRaw + 0.24) : exitRaw;

  let lo = Infinity, hi = -Infinity;
  raw.forEach(q => { if(q.low < lo) lo = q.low; if(q.high > hi) hi = q.high; });
  if(isLoss) hi = Math.max(hi, tpDirRaw + 0.03);
  const span = Math.max(hi - lo, 1e-6);
  const mapV = v => {
    const nrm = 0.08 + ((v - lo) / span) * 0.84;
    return isSell ? 1 - nrm : nrm;
  };

  const candles = raw.map(q => {
    const o = mapV(q.open), c = mapV(q.close);
    const a = mapV(q.high), b = mapV(q.low);
    return { open: o, close: c, high: Math.max(a, b), low: Math.min(a, b) };
  });

  return { candles, enIdx, exIdx, entryVal: mapV(entryRaw), exitVal: mapV(exitRaw), tpDirVal: mapV(tpDirRaw) };
}

function drawDummySplitChart(x, box, m, opt = {}){
  const theme = opt.theme || studioTheme('STUDIO_CARD');
  const PAL = theme.palette;
  const FNT = theme.fonts;
  const CP = getChartPal(theme);
  const { T, measure } = tools(x, FNT.body);
  const r = opt.radius ?? 16;
  const { x: bx, y: by, w: bw, h: bh } = box;

  const isSell = m.side === 'SELL';
  const isLoss = m.reason === 'SL' || m.reason === 'STOPOUT' || m.net < 0;
  const isBE = !isLoss && Math.abs(m.net) < 1e-6;
  const accent = isLoss ? CP.dn : (isBE ? PAL.goldLight : CP.up);
  const exitCol = isLoss ? CP.dn : (isBE ? CP.blue : CP.up);

  panel(x, box, r, CP);
  x.save();
  rr(x, bx, by, bw, bh, r);
  x.clip();

  const leftW = Math.round(bw * 0.60);
  const splitX = bx + leftW;
  const rightW = bw - leftW;

  /* ===== KOLOM KIRI: ILUSTRASI 28 CANDLE EDITORIAL ===== */
  T('ILLUSTRATIVE PRICE ACTION', bx + 22, by + 34, {
    size: 12, weight: 700, color: CP.gold, family: FNT.mono, ls: 1.4, max: leftW * 0.56
  });

  const scenarioTag = isBE
    ? 'BREAKEVEN FLOW'
    : (isLoss ? 'SL SWEEP · REVERSAL' : (isSell ? 'BEARISH EXPANSION' : 'BULLISH EXPANSION'));
  const tagW = Math.min(leftW * 0.42, measure(scenarioTag, 10.5, 700, FNT.mono) + 20);
  rr(x, splitX - 20 - tagW, by + 17, tagW, 24, 6);
  x.fillStyle = isLoss ? 'rgba(239,98,112,.12)' : (isBE ? 'rgba(197,164,109,.12)' : 'rgba(52,211,153,.12)');
  x.fill();
  x.strokeStyle = isLoss ? 'rgba(239,98,112,.40)' : (isBE ? 'rgba(197,164,109,.40)' : 'rgba(52,211,153,.40)');
  x.lineWidth = 1;
  x.stroke();
  T(scenarioTag, splitX - 20 - tagW / 2, by + 33, {
    size: 10.5, weight: 700, color: accent, align: 'center', family: FNT.mono, max: tagW - 12
  });

  const pL = bx + 20, pR = splitX - 20, pT = by + 58, pB = by + bh - 44;
  const pW = pR - pL, pH = pB - pT;
  const py = v => pB - v * pH;

  x.lineWidth = 1;
  for(let i = 0; i <= 4; i++){
    const yy = pT + (pH * i) / 4;
    x.strokeStyle = CP.grid;
    x.beginPath(); x.moveTo(pL, yy); x.lineTo(pR, yy); x.stroke();
  }

  const seed = `${m.ticket ?? ''}|${m.sym}|${m.side}|${m.closeS || 0}|${m.net}|${m.reason}`;
  const sc = buildDummyScenario(seed, isSell, isLoss, isBE);
  const cs = sc.candles;
  const step = pW / cs.length;
  const cw = clamp(step * 0.56, 7, 12.5);

  const enX = pL + step * sc.enIdx + step / 2;
  const exX = pL + step * sc.exIdx + step / 2;
  const enY = py(sc.entryVal);
  const exY = py(sc.exitVal);
  const tpDirY = py(sc.tpDirVal);

  const zTop = Math.min(enY, exY), zH = Math.max(4, Math.abs(exY - enY));
  const zGrad = x.createLinearGradient(0, zTop, 0, zTop + zH);
  if(isLoss){
    zGrad.addColorStop(0, 'rgba(239,98,112,.14)');
    zGrad.addColorStop(1, 'rgba(239,98,112,.04)');
  } else {
    zGrad.addColorStop(0, 'rgba(52,211,153,.14)');
    zGrad.addColorStop(1, 'rgba(52,211,153,.04)');
  }
  x.fillStyle = zGrad;
  x.fillRect(enX, zTop, Math.max(4, exX - enX), zH);

  [[enX, CP.gold], [exX, exitCol]].forEach(([vx, col]) => {
    x.save();
    x.strokeStyle = col;
    x.globalAlpha = 0.24;
    x.lineWidth = 1;
    x.setLineDash([3, 4]);
    x.beginPath(); x.moveTo(vx, pT); x.lineTo(vx, pB); x.stroke();
    x.restore();
  });

  if(isLoss){
    x.save();
    x.strokeStyle = CP.up;
    x.globalAlpha = 0.32;
    x.lineWidth = 1;
    x.setLineDash([4, 5]);
    x.beginPath(); x.moveTo(enX, tpDirY); x.lineTo(pR, tpDirY); x.stroke();
    x.restore();
  }

  [[enY, CP.gold, 0.55], [exY, exitCol, 0.62]].forEach(([hy, col, al]) => {
    x.save();
    x.strokeStyle = col;
    x.globalAlpha = al;
    x.lineWidth = 1.2;
    x.setLineDash([6, 5]);
    x.beginPath(); x.moveTo(pL, hy); x.lineTo(pR, hy); x.stroke();
    x.restore();
  });

  const emaPts = [];
  let ema = cs[0].close;
  const kEma = 2 / (5 + 1);
  cs.forEach((q, i) => {
    ema = i === 0 ? q.close : q.close * kEma + ema * (1 - kEma);
    emaPts.push({ x: pL + step * i + step / 2, y: py(ema) });
  });
  x.save();
  x.strokeStyle = PAL.goldMid;
  x.globalAlpha = 0.28;
  x.lineWidth = 1.3;
  x.beginPath();
  emaPts.forEach((pt, i) => {
    if(i === 0) x.moveTo(pt.x, pt.y);
    else {
      const prev = emaPts[i - 1];
      const mx = (prev.x + pt.x) / 2, my = (prev.y + pt.y) / 2;
      x.quadraticCurveTo(prev.x, prev.y, mx, my);
    }
  });
  const lastEma = emaPts[emaPts.length - 1];
  x.lineTo(lastEma.x, lastEma.y);
  x.stroke();
  x.restore();

  cs.forEach((q, i) => {
    const cx = pL + step * i + step / 2;
    const up = q.close >= q.open;
    const col = up ? CP.up : CP.dn;
    const isActive = i >= sc.enIdx && i <= sc.exIdx;
    x.save();
    x.globalAlpha = isActive ? 0.96 : 0.62;
    x.strokeStyle = col;
    x.lineWidth = 1.3;
    x.beginPath(); x.moveTo(cx, py(q.high)); x.lineTo(cx, py(q.low)); x.stroke();
    const y1 = py(q.open), y2 = py(q.close);
    const bhC = Math.max(2, Math.abs(y1 - y2));
    rr(x, cx - cw / 2, Math.min(y1, y2), cw, bhC, 1.5);
    x.fillStyle = col;
    x.fill();
    x.restore();
  });

  x.save();
  x.strokeStyle = exitCol;
  x.globalAlpha = 0.72;
  x.lineWidth = 1.8;
  x.beginPath(); x.moveTo(enX, enY); x.lineTo(exX, exY); x.stroke();
  x.restore();

  [[enX, enY, CP.gold], [exX, exY, exitCol]].forEach(([mx, my, col]) => {
    x.beginPath(); x.arc(mx, my, 5, 0, Math.PI * 2);
    x.fillStyle = col; x.fill();
    x.lineWidth = 2; x.strokeStyle = CP.bg; x.stroke();
  });

  const drawMiniTag = (txt, anchorX, anchorY, col, alignRight) => {
    const tw = measure(txt, 10, 700, FNT.mono) + 14;
    const th = 20;
    const tx0 = alignRight ? anchorX - tw : anchorX;
    const ty0 = clamp(anchorY - th / 2, pT + 2, pB - th - 2);
    rr(x, tx0, ty0, tw, th, 5);
    x.fillStyle = PAL.bgMid;
    x.fill();
    x.fillStyle = col + '22';
    x.fill();
    x.strokeStyle = col;
    x.globalAlpha = 0.85;
    x.lineWidth = 1;
    x.stroke();
    x.globalAlpha = 1;
    T(txt, tx0 + tw / 2, ty0 + 13.5, { size: 10, weight: 700, color: col, align: 'center', family: FNT.mono });
  };

  const exitTagTxt = m.reason === 'SL' ? 'SL HIT' : (m.reason === 'TP' ? 'TP HIT' : 'EXIT');
  const enTagY = Math.abs(enY - exY) < 24 ? enY - 14 : enY;
  const exTagY = Math.abs(enY - exY) < 24 ? exY + 14 : exY;
  drawMiniTag('ENTRY', pL + 4, enTagY, CP.gold, false);
  drawMiniTag(exitTagTxt, pR - 4, exTagY, exitCol, true);
  if(isLoss && Math.abs(tpDirY - enY) > 28 && Math.abs(tpDirY - exY) > 28){
    drawMiniTag('TP DIR.', pR - 4, tpDirY, CP.up, true);
  }

  T('Simulasi visual alur harga · OHLC open–close tidak terekam di server', bx + 22, by + bh - 17, {
    size: 10.5, weight: 500, color: PAL.textFaint, max: leftW - 44
  });

  /* ===== PEMISAH VERTIKAL & KOLOM KANAN ===== */
  x.strokeStyle = PAL.borderSoft;
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(splitX, by + 22);
  x.lineTo(splitX, by + bh - 22);
  x.stroke();

  drawReturnSidePanel(x, { x: splitX, y: by, w: rightW, h: bh }, m, theme);
  x.restore();
}

/* ---------- helper visual terintegrasi theme/cert-engine.js ---------- */
const PROOF_BASE_URL = /^https:/i.test(location.protocol) && !/localhost|127\.0\.0\.1/i.test(location.hostname)
  ? (location.origin + location.pathname.replace(/index\.html$/i, ''))
  : 'https://funded-journey-nu.vercel.app/';

function goldGrad(x, x0, y0, x1, y1, PAL){
  if(window.GBC_CERT_ENGINE && typeof window.GBC_CERT_ENGINE.makeGoldGradient === 'function'){
    return window.GBC_CERT_ENGINE.makeGoldGradient(x, x0, y0, x1, y1, PAL);
  }
  const g = x.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, PAL.goldLight);
  g.addColorStop(0.5, PAL.goldMid);
  g.addColorStop(1, PAL.goldDark);
  return g;
}

function cleanSeg(v, max = 20){
  return String(v ?? '').replace(/[~|\r\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) || '-';
}

function cleanNum(v, dec = 2){
  const num = Number(v);
  if(!Number.isFinite(num)) return '-';
  return Number(num.toFixed(dec)).toString();
}

function urlSeg(s){
  return encodeURIComponent(s).replace(/%20/g, '+');
}

function proofHash(str){
  let h = 0x811c9dc5;
  const s = 'GBC::FARID_SIDDIQ::2026::' + str;
  for(let i = 0; i < s.length; i++){
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 6);
}

function compactWib(sec, withTime = false){
  const d = new Date((Number.isFinite(sec) ? sec * 1000 : Date.now()) + 7 * 3600000);
  const p2 = v => String(v).padStart(2, '0');
  const yy = String(d.getUTCFullYear()).slice(-2);
  const base = yy + p2(d.getUTCMonth() + 1) + p2(d.getUTCDate());
  return withTime ? base + p2(d.getUTCHours()) + p2(d.getUTCMinutes()) : base;
}

function buildCompactProofUrl(fields){
  const rawBody = fields.join('~');
  const sig = proofHash(rawBody);
  const encoded = [...fields, sig].map(urlSeg).join('~');
  return `${PROOF_BASE_URL}?gbc=${encoded}`;
}

function drawCornerBrackets(x, bx, by, bw, bh, len, color, lw){
  x.save();
  x.strokeStyle = color;
  x.lineWidth = lw;
  x.lineCap = 'square';
  [
    [bx, by, 1, 1],
    [bx + bw, by, -1, 1],
    [bx, by + bh, 1, -1],
    [bx + bw, by + bh, -1, -1]
  ].forEach(([cx, cy, sx, sy]) => {
    x.beginPath();
    x.moveTo(cx + sx * len, cy);
    x.lineTo(cx, cy);
    x.lineTo(cx, cy + sy * len);
    x.stroke();
    x.fillStyle = color;
    x.beginPath();
    x.arc(cx + sx * (len * 0.28), cy + sy * (len * 0.28), lw * 0.85, 0, Math.PI * 2);
    x.fill();
  });
  x.restore();
}

function drawMicroGrid(x, W, H, step, color){
  x.save();
  x.fillStyle = color;
  for(let gx = step; gx < W; gx += step){
    for(let gy = step; gy < H; gy += step){
      x.fillRect(gx, gy, 1.4, 1.4);
    }
  }
  x.restore();
}

function drawGuilloche(x, cx, cy, maxR, color){
  x.save();
  x.strokeStyle = color;
  x.lineWidth = 1;
  for(let r = maxR * 0.32; r <= maxR; r += maxR * 0.17){
    x.beginPath();
    for(let i = 0; i <= 180; i++){
      const a = (i / 180) * Math.PI * 2;
      const wave = Math.sin(a * 18) * (maxR * 0.014);
      const px = cx + Math.cos(a) * (r + wave);
      const py = cy + Math.sin(a) * (r + wave);
      if(i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.closePath();
    x.stroke();
  }
  x.restore();
}

function drawBrandMark(x, bx, by, size, theme){
  const PAL = theme.palette;
  const mono = theme.brand?.monogram || 'GB';
  x.save();
  rr(x, bx, by, size, size, size * 0.24);
  x.fillStyle = goldGrad(x, bx, by, bx + size, by + size, PAL);
  x.fill();
  x.strokeStyle = 'rgba(255,250,235,.45)';
  x.lineWidth = Math.max(1, size * 0.03);
  x.stroke();
  rr(x, bx + size * 0.1, by + size * 0.1, size * 0.8, size * 0.8, size * 0.16);
  x.strokeStyle = 'rgba(16,18,20,.35)';
  x.lineWidth = Math.max(1, size * 0.025);
  x.stroke();
  const { T } = tools(x, theme.fonts.headline);
  T(mono, bx + size / 2, by + size * 0.67, {
    size: size * 0.46, weight: 800, color: PAL.bgMid, align: 'center', family: theme.fonts.headline
  });
  x.restore();
}

function drawQrBadge(x, url, bx, by, maxSlot, u = 1, opt = {}, theme){
  const PAL = (theme || studioTheme('STUDIO')).palette;
  const MONO = (theme || studioTheme('STUDIO')).fonts.mono;
  x.save();
  try {
    if(typeof window.qrcode === 'function'){
      const qr = window.qrcode(0, 'L');
      qr.addData(String(url || PROOF_BASE_URL));
      qr.make();
      const count = qr.getModuleCount();
      const quietRatio = 2.2;
      let mod = Math.floor(maxSlot / (count + quietRatio * 2));
      if(mod < 2) mod = 2;
      const qrPx = count * mod;
      const quiet = Math.max(Math.round(5 * u), Math.round(mod * quietRatio));
      const boxSz = qrPx + quiet * 2;
      const rx = Math.round(opt.alignRight ? (bx + maxSlot - boxSz) : (bx + (maxSlot - boxSz) / 2));
      const ry = Math.round(opt.alignBottom ? (by + maxSlot - boxSz) : (by + (maxSlot - boxSz) / 2));

      x.shadowColor = 'rgba(0,0,0,.45)';
      x.shadowBlur = 14 * u;
      x.shadowOffsetY = 4 * u;
      rr(x, rx, ry, boxSz, boxSz, Math.round(7 * u));
      x.fillStyle = '#ffffff';
      x.fill();
      x.shadowColor = 'transparent';

      x.strokeStyle = PAL.goldMid;
      x.lineWidth = Math.max(1.2, 1.4 * u);
      x.stroke();

      const ox = rx + quiet;
      const oy = ry + quiet;
      x.imageSmoothingEnabled = false;
      x.fillStyle = '#101214';
      for(let r = 0; r < count; r++){
        for(let c = 0; c < count; c++){
          if(qr.isDark(r, c)){
            x.fillRect(ox + c * mod, oy + r * mod, mod, mod);
          }
        }
      }
      x.restore();
      return { x: rx, y: ry, size: boxSz };
    }
  } catch(e){}

  const rx = Math.round(bx), ry = Math.round(by), sz = Math.round(maxSlot);
  rr(x, rx, ry, sz, sz, Math.round(7 * u));
  x.fillStyle = '#ffffff'; x.fill();
  x.strokeStyle = PAL.goldMid; x.lineWidth = Math.max(1.2, 1.4 * u); x.stroke();
  const { T } = tools(x, MONO);
  T('SCAN', rx + sz / 2, ry + sz * 0.46, { size: sz * 0.18, weight: 700, color: '#101214', align: 'center', family: MONO });
  T('PROOF', rx + sz / 2, ry + sz * 0.70, { size: sz * 0.15, weight: 700, color: PAL.goldDark, align: 'center', family: MONO });
  x.restore();
  return { x: rx, y: ry, size: sz };
}

/* ---------- chart: Balance Curve (Khusus Sertifikat) ---------- */
function drawCurve(x, box, pts, cur, opt = {}){
  const theme = opt.theme || studioTheme('STUDIO');
  const PAL = theme.palette;
  const MONO = theme.fonts.mono;
  const { T } = tools(x, theme.fonts.body), fs = opt.fs || 14, r = opt.radius ?? 14, { x:bx, y:by, w:bw, h:bh } = box;
  x.save();
  rr(x, bx, by, bw, bh, r);
  const cbg = x.createLinearGradient(bx, by, bx, by + bh);
  cbg.addColorStop(0, PAL.surface);
  cbg.addColorStop(1, PAL.surfaceAlt);
  x.fillStyle = cbg;
  x.fill();
  x.clip();

  const padX = Math.round(bw * 0.042);
  const headY = by + Math.round(fs * 1.9);
  T('EQUITY / BALANCE GROWTH CURVE', bx + padX, headY, {
    size: fs * 0.92, weight: 700, color: PAL.goldMid, ls: 1.5, max: bw * 0.56
  });

  const data = (pts || []).filter(p => !p.gap && Number.isFinite(Number(p.balance)));
  if(data.length < 2){
    T('Menunggu minimal 2 titik data kurva saldo', bx + bw / 2, by + bh / 2 + 6, {
      size: fs, color: PAL.textMuted, align: 'center', max: bw - padX * 2
    });
    x.restore();
    return;
  }

  const vals = data.map(p => Number(p.balance));
  const firstB = vals[0], lastB = vals[vals.length - 1], peakB = Math.max(...vals);
  const deltaPct = firstB ? ((lastB - firstB) / Math.abs(firstB)) * 100 : 0;
  const up = lastB >= firstB;
  const lineCol = up ? PAL.positive : PAL.negative;

  const pctStr = `${deltaPct >= 0 ? '+' : ''}${deltaPct.toFixed(2)}%`;
  const rangeStr = `${data[0].date || ''} → ${data[data.length - 1].date || ''}  ·  ${pctStr}`;
  T(rangeStr, bx + bw - padX, headY, {
    size: fs * 0.86, weight: 700, color: lineCol, align: 'right', max: bw * 0.44, family: MONO
  });

  const left = bx + padX;
  const right = bx + bw - padX;
  const top = headY + Math.round(fs * 1.35);
  const bottom = by + bh - Math.round(fs * 3.15);

  let lo = Math.min(...vals), hi = Math.max(...vals);
  if(!(hi > lo)){ lo -= 1; hi += 1; }
  const padV = (hi - lo) * 0.14;
  lo -= padV; hi += padV;

  const px = i => left + (right - left) * i / (data.length - 1);
  const py = v => bottom - (v - lo) / (hi - lo) * (bottom - top);

  x.strokeStyle = PAL.borderSoft;
  x.lineWidth = 1;
  for(let i = 0; i <= 3; i++){
    const yy = top + (bottom - top) * i / 3;
    x.beginPath(); x.moveTo(left, yy); x.lineTo(right, yy); x.stroke();
  }

  const baseY = py(firstB);
  x.save();
  x.setLineDash([5, 5]);
  x.strokeStyle = PAL.border;
  x.lineWidth = 1;
  x.beginPath(); x.moveTo(left, baseY); x.lineTo(right, baseY); x.stroke();
  x.restore();

  const areaG = x.createLinearGradient(0, top, 0, bottom);
  areaG.addColorStop(0, up ? 'rgba(52,211,153,.28)' : 'rgba(239,98,112,.28)');
  areaG.addColorStop(0.75, up ? 'rgba(52,211,153,.05)' : 'rgba(239,98,112,.05)');
  areaG.addColorStop(1, 'rgba(0,0,0,0)');
  x.beginPath();
  vals.forEach((v, i) => i ? x.lineTo(px(i), py(v)) : x.moveTo(px(i), py(v)));
  x.lineTo(px(vals.length - 1), bottom);
  x.lineTo(px(0), bottom);
  x.closePath();
  x.fillStyle = areaG;
  x.fill();

  x.save();
  x.shadowColor = lineCol;
  x.shadowBlur = 10;
  x.beginPath();
  vals.forEach((v, i) => i ? x.lineTo(px(i), py(v)) : x.moveTo(px(i), py(v)));
  x.strokeStyle = lineCol;
  x.lineWidth = Math.max(2.4, fs * 0.21);
  x.lineJoin = 'round';
  x.lineCap = 'round';
  x.stroke();
  x.restore();

  x.beginPath(); x.arc(px(0), py(firstB), 3.5, 0, Math.PI * 2); x.fillStyle = PAL.goldMid; x.fill();
  const ex = px(vals.length - 1), ey = py(lastB);
  x.beginPath(); x.arc(ex, ey, 9.5, 0, Math.PI * 2); x.fillStyle = up ? 'rgba(52,211,153,.24)' : 'rgba(239,98,112,.24)'; x.fill();
  x.beginPath(); x.arc(ex, ey, 4.5, 0, Math.PI * 2); x.fillStyle = lineCol; x.fill();

  const footLineY = bottom + Math.round(fs * 0.75);
  x.strokeStyle = PAL.borderSoft;
  x.lineWidth = 1;
  x.beginPath(); x.moveTo(left, footLineY); x.lineTo(right, footLineY); x.stroke();

  const lblY = footLineY + Math.round(fs * 1.15);
  const valY = lblY + Math.round(fs * 1.1);
  const f = v => fmtMoney(v, cur);

  T('START BALANCE', left, lblY, { size: fs * 0.68, weight: 700, color: PAL.textFaint, ls: 1 });
  T(f(firstB), left, valY, { size: fs * 0.92, weight: 700, color: PAL.textMain, family: MONO, max: (right - left) * 0.34 });

  T('PEAK BALANCE', (left + right) / 2, lblY, { size: fs * 0.68, weight: 700, color: PAL.textFaint, align: 'center', ls: 1 });
  T(f(peakB), (left + right) / 2, valY, { size: fs * 0.92, weight: 700, color: PAL.goldLight, align: 'center', family: MONO, max: (right - left) * 0.32 });

  T('CURRENT BALANCE', right, lblY, { size: fs * 0.68, weight: 700, color: PAL.textFaint, align: 'right', ls: 1 });
  T(f(lastB), right, valY, { size: fs * 0.92, weight: 700, color: lineCol, align: 'right', family: MONO, max: (right - left) * 0.34 });

  x.restore();
}

function chartFor(x, box, m, opt = {}){
  const theme = opt.theme || studioTheme('STUDIO_CARD');
  const CP = getChartPal(theme);
  const sel = selectCandles(m, barState.get(keyOf(m.t))?.bars);
  const hasOpenClose = Number.isFinite(m.openS) && Number.isFinite(m.closeS);
  const spanSec = hasOpenClose ? Math.max(0, m.closeS - m.openS) : 0;
  const expectedBars = sel.ps ? Math.floor(spanSec / sel.ps) : 0;
  const hasRecordedCandles = sel.candles.length >= 4 && hasOpenClose && !(expectedBars >= 3 && (sel.inWin || 0) <= 1);
  const mode = opt.mode === 'full' ? 'full' : 'split';

  if(hasRecordedCandles){
    const ax = afterExit(m, sel);
    const touch = ax.kind === 'tp' ? { time: ax.time, price: ax.price } : null;
    if(mode === 'split'){
      const r = opt.radius ?? 16;
      const leftW = Math.round(box.w * 0.60);
      const splitX = box.x + leftW;
      const rightW = box.w - leftW;
      panel(x, box, r, CP);
      x.save();
      rr(x, box.x, box.y, box.w, box.h, r);
      x.clip();
      drawCandleChart(x, { x: box.x, y: box.y, w: leftW, h: box.h }, m, sel, {
        ...opt, compact: true, embedded: true, fs: 13.5, touch
      });
      x.strokeStyle = theme.palette.borderSoft;
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(splitX, box.y + 22);
      x.lineTo(splitX, box.y + box.h - 22);
      x.stroke();
      drawReturnSidePanel(x, { x: splitX, y: box.y, w: rightW, h: box.h }, m, theme);
      x.restore();
    } else {
      drawCandleChart(x, box, m, sel, { ...opt, touch });
    }
    return { ok: true, sel, ax, mode };
  }
  const st = barState.get(keyOf(m.t));
  if(st?.state === 'loading'){
    drawLadder(x, box, m, { loading: true }, opt);
    return { ok: false, sel, state: 'loading', mode };
  }
  drawDummySplitChart(x, box, m, opt);
  return { ok: false, dummy: true, sel, state: st?.state, mode: 'split' };
}

/* ---------- evaluasi pasca-exit ---------- */
function afterExit(m, sel){
  if(m.sl == null || m.tp == null) return { kind: 'nolevel' };
  if(!sel || !sel.candles.length || !Number.isFinite(m.closeS)) return { kind: 'nodata', n: 0 };
  const ps = sel.ps || 300, after = sel.candles.filter(c => c.time >= m.closeS);
  if(after.length < 3) return { kind: 'nodata', n: after.length, ps };
  let tpI = -1, slI = -1;
  for(let i = 0; i < after.length; i++){
    const c = after[i], hitTP = m.dir > 0 ? c.high >= m.tp : c.low <= m.tp, hitSL = m.dir > 0 ? c.low <= m.sl : c.high >= m.sl;
    if(hitTP && tpI < 0) tpI = i; if(hitSL && slI < 0) slI = i;
    if(tpI >= 0 && slI >= 0) break;
  }
  const mins = after.length * ps / 60, base = { n: after.length, ps, mins };
  if(tpI >= 0 && slI >= 0 && tpI === slI) return { ...base, kind: 'both', time: after[tpI].time };
  if(tpI >= 0 && (slI < 0 || tpI < slI)) return { ...base, kind: 'tp', time: after[tpI].time, idx: tpI, price: m.tp, after: Math.round((after[tpI].time - m.closeS) / 60) };
  if(slI >= 0) return { ...base, kind: 'sl', time: after[slI].time, after: Math.round((after[slI].time - m.closeS) / 60) };
  return { ...base, kind: 'none' };
}
const fmtMin = v => v < 90 ? `${Math.max(1, Math.round(v))} menit` : (v < 2880 ? `${(v / 60).toFixed(1).replace('.0', '')} jam` : `${(v / 1440).toFixed(1).replace('.0', '')} hari`);

/* ---------- Kartu P/L (Terintegrasi theme/cert-config.js -> slot STUDIO_CARD) ---------- */
async function drawTradeCard(t){
  const theme = studioTheme('STUDIO_CARD');
  const PAL = theme.palette;
  const FNT = theme.fonts;
  const BRD = theme.brand || { monogram: 'GB', name: 'GOLDEN BREAK CAPITAL' };

  const m = model(t), a = m.a, cur = m.cur, W = 1080, H = 1744, P = 56, CW = W - P * 2;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), { T, measure, wrap } = tools(x, FNT.body);
  const good = m.net >= 0;
  const accent = good ? PAL.positive : PAL.negative;
  const accentSoft = good ? 'rgba(52,211,153,.13)' : 'rgba(239,98,112,.13)';
  const accentLine = good ? 'rgba(52,211,153,.42)' : 'rgba(239,98,112,.42)';
  const pf = priceFmtFor([m.entry, m.exit, m.sl, m.tp], m.sym);

  const bg = x.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, PAL.bgTop);
  bg.addColorStop(0.52, PAL.bgMid);
  bg.addColorStop(1, PAL.bgBottom);
  x.fillStyle = bg;
  x.fillRect(0, 0, W, H);

  if(theme.bgImage && window.GBC_CERT_ENGINE?.loadImage){
    const bgImg = await window.GBC_CERT_ENGINE.loadImage(theme.bgImage);
    if(bgImg){
      const r = Math.max(W / bgImg.naturalWidth, H / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * r, dh = bgImg.naturalHeight * r;
      x.save();
      x.globalAlpha = Number(theme.bgImageOpacity) || 0.16;
      x.drawImage(bgImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
      x.restore();
    }
  }

  drawMicroGrid(x, W, H, 36, 'rgba(197,164,109,.04)');

  const gGold = x.createRadialGradient(W * 0.14, 120, 20, W * 0.14, 120, 440);
  gGold.addColorStop(0, PAL.glowColor);
  gGold.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gGold;
  x.fillRect(0, 0, W, 620);

  const gRes = x.createRadialGradient(W * 0.86, 220, 20, W * 0.86, 220, 480);
  gRes.addColorStop(0, accentSoft);
  gRes.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gRes;
  x.fillRect(0, 0, W, 720);

  x.strokeStyle = goldGrad(x, 0, 0, W, H, PAL);
  x.lineWidth = 2.5;
  rr(x, 20, 20, W - 40, H - 40, 18);
  x.stroke();
  x.strokeStyle = PAL.borderSoft;
  x.lineWidth = 1;
  rr(x, 32, 32, W - 64, H - 64, 12);
  x.stroke();
  drawCornerBrackets(x, 38, 38, W - 76, H - 76, 24, PAL.goldMid, 2);

  drawBrandMark(x, P, 62, 50, theme);
  T(BRD.name || 'GOLDEN BREAK CAPITAL', P + 66, 85, { size: 22, weight: 700, color: PAL.goldLight, family: FNT.display, ls: 2.0, max: CW * 0.56 });
  T('TRADE PERFORMANCE RECORD  ·  BREAK YOUR LIMIT', P + 66, 107, { size: 11.5, weight: 600, color: PAL.textFaint, family: FNT.mono, ls: 1.4, max: CW * 0.58 });

  const badgeTxt = m.ticket != null ? `VERIFIED  ·  #${m.ticket}` : 'VERIFIED RECORD';
  const badgeW = Math.min(270, measure(badgeTxt, 12.5, 700, FNT.mono) + 40);
  rr(x, W - P - badgeW, 69, badgeW, 36, 99);
  x.fillStyle = 'rgba(197,164,109,.10)';
  x.fill();
  x.strokeStyle = PAL.border;
  x.lineWidth = 1;
  x.stroke();
  x.beginPath(); x.arc(W - P - badgeW + 17, 87, 4, 0, Math.PI * 2); x.fillStyle = PAL.positive; x.fill();
  T(badgeTxt, W - P - 16, 92, { size: 12.5, weight: 700, color: PAL.goldLight, align: 'right', family: FNT.mono, max: badgeW - 34 });

  const divG = x.createLinearGradient(P, 0, W - P, 0);
  divG.addColorStop(0, PAL.goldMid);
  divG.addColorStop(0.5, PAL.border);
  divG.addColorStop(1, PAL.goldMid);
  x.strokeStyle = divG;
  x.lineWidth = 1;
  x.beginPath(); x.moveTo(P, 130); x.lineTo(W - P, 130); x.stroke();

  const hy = 144, hh = 144;
  rr(x, P, hy, CW, hh, 16);
  const hbg = x.createLinearGradient(P, hy, P + CW, hy + hh);
  hbg.addColorStop(0, PAL.surface);
  hbg.addColorStop(1, PAL.surfaceAlt);
  x.fillStyle = hbg;
  x.fill();
  x.strokeStyle = PAL.borderSoft;
  x.lineWidth = 1;
  x.stroke();
  rr(x, P + 1, hy + 16, 5, hh - 32, 3);
  x.fillStyle = accent;
  x.fill();

  const hxL = P + 28, hxR = W - P - 28;
  T(m.sym, hxL, hy + 66, { size: 52, weight: 700, color: PAL.textMain, family: FNT.body, max: CW * 0.45 });
  const sideIsSell = m.side === 'SELL';
  const rsMap = {
    SL: ['SL HIT', 'rgba(239,98,112,.15)', 'rgba(239,98,112,.45)', '#ff9db0'],
    TP: ['TP HIT', 'rgba(52,211,153,.15)', 'rgba(52,211,153,.45)', '#7cf0c3'],
    MANUAL: ['MANUAL EXIT', 'rgba(242,239,232,.06)', 'rgba(242,239,232,.16)', PAL.textMain],
    EA: ['EA EXIT', 'rgba(197,164,109,.12)', PAL.border, PAL.goldLight],
    STOPOUT: ['STOP OUT', 'rgba(239,98,112,.18)', 'rgba(239,98,112,.5)', '#ff9db0']
  };
  const rs = rsMap[m.reason] || ['CLOSED', 'rgba(242,239,232,.06)', 'rgba(242,239,232,.15)', PAL.textMuted];
  const pills = [
    [sideIsSell ? '▼ SELL' : '▲ BUY', sideIsSell ? 'rgba(239,98,112,.18)' : 'rgba(52,211,153,.18)', sideIsSell ? 'rgba(239,98,112,.55)' : 'rgba(52,211,153,.55)', sideIsSell ? '#ffb4c3' : '#7cf0c3'],
    [has(m.vol) ? `${m.vol} LOT` : 'VOL —', 'rgba(242,239,232,.05)', 'rgba(242,239,232,.14)', PAL.textMain],
    rs
  ];
  let pxx = hxL;
  pills.forEach(([txt, bgc, bdc, fg]) => {
    const pw = measure(txt, 14.5, 700, FNT.mono) + 28;
    rr(x, pxx, hy + 88, pw, 36, 9);
    x.fillStyle = bgc; x.fill();
    x.strokeStyle = bdc; x.lineWidth = 1; x.stroke();
    T(txt, pxx + pw / 2, hy + 111, { size: 14.5, weight: 700, color: fg, align: 'center', family: FNT.mono });
    pxx += pw + 10;
  });

  T('NET PROFIT / LOSS', hxR, hy + 36, { size: 12, weight: 700, color: PAL.textMuted, align: 'right', family: FNT.mono, ls: 1.8 });
  x.save();
  x.shadowColor = accent;
  x.shadowBlur = 16;
  T(fmtMoney(m.net, cur, true), hxR, hy + 95, { size: 62, weight: 700, color: accent, align: 'right', max: CW * 0.48, family: FNT.mono, minScale: 0.48 });
  x.restore();
  const subBits = [];
  if(m.retPct != null) subBits.push(`${m.retPct >= 0 ? '+' : ''}${m.retPct.toFixed(2)}% Equity`);
  if(m.rMult != null) subBits.push(`${m.rMult >= 0 ? '+' : ''}${m.rMult.toFixed(2)}R`);
  T(subBits.join('   ·   ') || 'Recorded Closed Position', hxR, hy + 126, { size: 15, weight: 600, color: PAL.textMuted, align: 'right', max: CW * 0.48, family: FNT.mono });

  const chartBox = { x: P, y: 300, w: CW, h: 508 };
  c._chart = chartFor(x, chartBox, m, { fs: 16, radius: 16, theme, mode: chartMode });
  x.strokeStyle = PAL.border;
  x.lineWidth = 1.2;
  rr(x, chartBox.x, chartBox.y, chartBox.w, chartBox.h, 16);
  x.stroke();

  const ax = c._chart?.ax || afterExit(m, null), by0 = 822, bh0 = 80;
  const exitedLoss = m.reason === 'SL' || m.net < 0;
  const B = ({
    nolevel: ['SL / TP tidak tercatat', 'Broker/EA tidak menyimpan level SL/TP untuk trade ini, sehingga evaluasi pasca-exit belum dapat dihitung.', PAL.textMuted],
    nodata: ['Evaluasi pasca-exit belum tersedia', `Candle pasca-exit belum cukup (${ax.n ?? 0} bar). EA melengkapi candle otomatis setelah posisi ditutup.`, PAL.textMuted],
    tp: [exitedLoss ? 'SETUP VALID · TP tersentuh setelah exit' : 'Harga berlanjut ke TP setelah exit', `TP ${pf(m.tp)} tersentuh ${fmtMin(ax.after ?? 0)} setelah close${ax.kind === 'tp' ? ', sebelum SL tersentuh' : ''} (${ax.n} bar dipantau).`, PAL.goldLight],
    sl: [exitedLoss ? 'EXIT TEPAT · Harga lanjut menyentuh SL' : 'SL tersentuh setelah exit', `SL ${pf(m.sl)} tersentuh ${fmtMin(ax.after ?? 0)} setelah close, TP tidak tersentuh lebih dulu (${ax.n} bar dipantau).`, PAL.negative],
    both: ['Ambigu · TP & SL di candle yang sama', 'Urutan sentuhan tidak dapat dipastikan dari data OHLC pada timeframe ini.', PAL.textMuted],
    none: ['Belum menyentuh TP / SL pasca-exit', `Dalam ${ax.n} bar (${fmtMin(ax.mins || 0)}) setelah close, harga belum mencapai TP maupun SL.`, PAL.textMuted]
  })[ax.kind] || ['', '', PAL.textMuted];

  rr(x, P, by0, CW, bh0, 14);
  x.fillStyle = PAL.surface;
  x.fill();
  x.strokeStyle = B[2];
  x.globalAlpha = 0.4;
  x.lineWidth = 1.2;
  x.stroke();
  x.globalAlpha = 1;
  rr(x, P + 1, by0 + 12, 5, bh0 - 24, 3);
  x.fillStyle = B[2];
  x.fill();
  T('POST-EXIT INTELLIGENCE', P + 24, by0 + 23, { size: 11, weight: 700, color: PAL.textFaint, family: FNT.mono, ls: 1.6 });
  T(B[0], P + 24, by0 + 47, { size: 18.5, weight: 700, color: B[2], max: CW - 44 });
  T(B[1], P + 24, by0 + 68, { size: 13, weight: 500, color: PAL.textMuted, max: CW - 44, minScale: 0.78 });

  const gap = 14, tw = (CW - gap * 3) / 4, NA = 'Tidak tercatat';
  const drawPriceTile = (i, ty, h, label, val, topColor, isMuted) => {
    const tx0 = P + i * (tw + gap);
    rr(x, tx0, ty, tw, h, 14);
    x.fillStyle = PAL.surface;
    x.fill();
    x.strokeStyle = PAL.borderSoft;
    x.lineWidth = 1;
    x.stroke();
    rr(x, tx0 + 18, ty + 1, tw - 36, 3, 2);
    x.fillStyle = isMuted ? 'rgba(242,239,232,.15)' : topColor;
    x.fill();
    T(label, tx0 + 18, ty + 30, { size: 11.5, weight: 700, color: PAL.textMuted, family: FNT.mono, ls: 1.3, max: tw - 36 });
    T(val, tx0 + 18, ty + 70, {
      size: isMuted ? 16 : 26, weight: 700, color: isMuted ? PAL.textFaint : topColor,
      family: isMuted ? FNT.body : FNT.mono, max: tw - 36
    });
  };
  let y = 916;
  [['ENTRY', m.entry, PAL.goldLight], ['EXIT', m.exit, '#8cb4ff'], ['STOP LOSS', m.sl, PAL.negative], ['TAKE PROFIT', m.tp, PAL.positive]].forEach(([lbl, v, col], i) => {
    const empty = v == null;
    drawPriceTile(i, y, 96, lbl, empty ? NA : pf(v), col, empty);
  });

  const drawMetricTile = (i, ty, h, label, val, o = {}) => {
    const tx0 = P + i * (tw + gap);
    rr(x, tx0, ty, tw, h, 12);
    x.fillStyle = o.highlight ? accentSoft : PAL.surfaceAlt;
    x.fill();
    x.strokeStyle = o.highlight ? accentLine : PAL.borderSoft;
    x.lineWidth = 1;
    x.stroke();
    T(label, tx0 + 16, ty + 25, { size: 11, weight: 700, color: PAL.textFaint, family: FNT.mono, ls: 1.2, max: tw - 32 });
    if(o.two){
      T(val[0], tx0 + 16, ty + 53, { size: 18.5, weight: 700, color: PAL.textMain, max: tw - 32, family: FNT.mono });
      T(val[1], tx0 + 16, ty + 74, { size: 13.5, weight: 600, color: PAL.textMuted, max: tw - 32, family: FNT.mono });
    } else {
      T(val, tx0 + 16, ty + 62, {
        size: o.size || 22.5, weight: 700, color: o.color || PAL.textMain,
        family: o.mono === false ? FNT.body : FNT.mono, max: tw - 32
      });
    }
  };

  y = 1024;
  const ow = wib(m.openS), cw2 = wib(m.closeS);
  drawMetricTile(0, y, 86, 'VOLUME', has(m.vol) ? `${m.vol} lot` : '—');
  drawMetricTile(1, y, 86, 'DURASI', Number.isFinite(m.dur) ? fmtDur(m.dur) : '—', { mono: false });
  drawMetricTile(2, y, 86, 'OPEN (WIB)', ow ? [ow.d, ow.t] : ['—', ''], { two: true });
  drawMetricTile(3, y, 86, 'CLOSE (WIB)', cw2 ? [cw2.d, cw2.t] : ['—', ''], { two: true });

  y = 1122;
  drawMetricTile(0, y, 86, 'GROSS P/L', fmtMoney(m.gross, cur, true), { color: n(m.gross) >= 0 ? PAL.positive : PAL.negative });
  drawMetricTile(1, y, 86, 'KOMISI', fmtMoney(m.comm, cur, true), { color: PAL.textMain });
  drawMetricTile(2, y, 86, 'SWAP', fmtMoney(m.swap, cur, true), { color: PAL.textMain });
  drawMetricTile(3, y, 86, 'NET P/L', fmtMoney(m.net, cur, true), { color: accent, highlight: true });

  const dy = 1224, dh = 248, dhHead = 42;
  rr(x, P, dy, CW, dh, 16);
  x.fillStyle = PAL.surface;
  x.fill();
  x.strokeStyle = PAL.border;
  x.lineWidth = 1;
  x.stroke();
  x.strokeStyle = PAL.borderSoft;
  x.beginPath(); x.moveTo(P, dy + dhHead); x.lineTo(P + CW, dy + dhHead); x.stroke();
  T('ACCOUNT DOSSIER', P + 20, dy + 27, { size: 12, weight: 700, color: PAL.goldMid, family: FNT.mono, ls: 1.8 });
  const noteRight = [m.ticket != null ? `Ticket #${m.ticket}` : '', m.comment ? m.comment : ''].filter(Boolean).join('  ·  ');
  if(noteRight) T(noteRight, P + CW - 20, dy + 27, { size: 12.5, weight: 500, color: PAL.textMuted, align: 'right', max: CW * 0.62, family: FNT.mono });

  const accItems = [
    ['TRADER', a.name || a.displayName || a.accountLabel || '—'],
    ['PROP FIRM', inferFirm(a, readConfig().custom) || 'Tidak terdeteksi'],
    ['ACCOUNT LOGIN', a.login ?? a.account ?? fxData().accountId ?? '—'],
    ['BROKER', a.company || a.broker || '—'],
    ['SERVER', a.server || '—'],
    ['BALANCE', fmtMoney(a.balance, cur)],
    ['EQUITY', fmtMoney(a.equity, cur)],
    ['LEVERAGE', a.leverage ? `1:${a.leverage}` : '—']
  ];
  const cellW = CW / 4, cellH = (dh - dhHead) / 2;
  x.strokeStyle = PAL.borderSoft;
  x.beginPath(); x.moveTo(P + 16, dy + dhHead + cellH); x.lineTo(P + CW - 16, dy + dhHead + cellH); x.stroke();
  for(let col = 1; col < 4; col++){
    const lx = P + col * cellW;
    x.beginPath(); x.moveTo(lx, dy + dhHead + 12); x.lineTo(lx, dy + dh - 12); x.stroke();
  }
  accItems.forEach((it, i) => {
    const row = Math.floor(i / 4), col = i % 4;
    const cx0 = P + col * cellW, cy0 = dy + dhHead + row * cellH;
    const maxW = cellW - 36;
    x.save();
    x.beginPath();
    x.rect(cx0 + 6, cy0 + 2, cellW - 12, cellH - 4);
    x.clip();
    T(it[0], cx0 + 18, cy0 + 29, { size: 10.5, weight: 700, color: PAL.textFaint, family: FNT.mono, ls: 1.2, max: maxW });
    const val = String(it[1]);
    const isNum = i === 2 || i === 5 || i === 6 || i === 7;
    const fam = isNum ? FNT.mono : FNT.body;
    if(measure(val, 18.5, 600, fam) <= maxW){
      T(val, cx0 + 18, cy0 + 64, { size: 18.5, weight: 600, color: PAL.textMain, family: fam, max: maxW });
    } else {
      wrap(val, maxW, 15, 600, fam, 2).forEach((ln, k) =>
        T(ln, cx0 + 18, cy0 + 55 + k * 20, { size: 15, weight: 600, color: PAL.textMain, family: fam, max: maxW, minScale: 1 })
      );
    }
    x.restore();
  });

  // Footer: Piala Akrilik / PNG (kiri) · TTD CEO (tengah) · QR Web Proof (kanan)
  const fy = 1494;
  x.strokeStyle = divG;
  x.lineWidth = 1;
  x.beginPath(); x.moveTo(P, fy); x.lineTo(W - P, fy); x.stroke();

  if(window.GBC_CERT_ENGINE){
    await window.GBC_CERT_ENGINE.drawEmblem(x, {
      cx: P + 40,
      cy: fy + 94,
      w: 72,
      h: 92,
      type: 'STUDIO_CARD',
      plateText: theme.plateText || 'VERIFIED'
    });
  }

  T(`${BRD.name || 'GOLDEN BREAK CAPITAL'}  ·  PERFORMANCE RECORD`, P + 92, fy + 62, { size: 13.5, weight: 700, color: PAL.goldMid, family: FNT.mono, ls: 1.1, max: 422 });
  T(`Account ${a.login ?? a.account ?? '—'}  ·  ${dtFull(m.closeS || Math.floor(Date.now() / 1000))}`, P + 92, fy + 89, {
    size: 13, weight: 500, color: PAL.textMain, family: FNT.mono, max: 422
  });
  T('Scan QR di kanan untuk melihat proof resmi di web.', P + 92, fy + 116, {
    size: 12, weight: 500, color: PAL.textMuted, max: 422
  });
  T('Catatan internal dashboard · bukan laporan resmi broker.', P + 92, fy + 138, {
    size: 11, weight: 400, color: PAL.textFaint, max: 422
  });

  const scx = 710;
  T('Farid Siddiq', scx, fy + 84, { size: 35, weight: 400, color: PAL.goldLight, align: 'center', family: FNT.signature, max: 190 });
  x.strokeStyle = PAL.border;
  x.lineWidth = 1;
  x.beginPath(); x.moveTo(scx - 90, fy + 95); x.lineTo(scx + 90, fy + 95); x.stroke();
  T('FARID SIDDIQ', scx, fy + 114, { size: 10.5, weight: 700, color: PAL.goldMid, align: 'center', family: FNT.display, ls: 1.8 });
  T(`CEO · ${BRD.name || 'GOLDEN BREAK CAPITAL'}`, scx, fy + 130, { size: 9, weight: 600, color: PAL.textFaint, align: 'center', family: FNT.mono, ls: 0.8 });

  const pnlProofUrl = buildCompactProofUrl([
    'P',
    cleanSeg(m.ticket ?? 'REC', 14),
    cleanSeg(a.login ?? a.account ?? fxData().accountId ?? '-', 14),
    cleanSeg(a.name || a.displayName || a.accountLabel || 'Trader', 18),
    cleanSeg(m.sym, 10),
    sideIsSell ? 'S' : 'B',
    cleanNum(m.vol, 2),
    cleanNum(m.net, 2),
    m.entry != null ? cleanNum(m.entry, 2) : '-',
    m.exit != null ? cleanNum(m.exit, 2) : '-',
    m.sl != null ? cleanNum(m.sl, 2) : '-',
    m.tp != null ? cleanNum(m.tp, 2) : '-',
    compactWib(m.closeS, true),
    cleanSeg(cur, 4),
    cleanSeg(inferFirm(a, readConfig().custom) || a.company || a.broker || '-', 22)
  ]);

  const qrSlot = 152;
  const qrBox = drawQrBadge(x, pnlProofUrl, W - P - qrSlot - 4, fy + 18, qrSlot, 1, { alignRight: true }, theme) || { x: W - P - qrSlot - 4, y: fy + 18, size: qrSlot };
  T('SCAN WEB PROOF', qrBox.x + qrBox.size / 2, qrBox.y + qrBox.size + 16, {
    size: 10, weight: 700, color: PAL.goldMid, align: 'center', ls: 1.4, family: FNT.mono
  });
  c._proofUrl = pnlProofUrl;

  return c;
}

/* ---------- Sertifikat Pencapaian (Terintegrasi theme/cert-config.js -> slot STUDIO) ---------- */
const CERT_FORMATS = {
  landscape: { label: 'Landscape 16:9', w: 1600, h: 900 },
  classic43: { label: 'Landscape 4:3', w: 1600, h: 1200 },
  portrait: { label: 'Portrait A4', w: 1200, h: 1697 },
  portrait34: { label: 'Portrait 3:4', w: 1200, h: 1600 },
  square: { label: 'Square 1:1', w: 1200, h: 1200 }
};

function readConfig(){
  const a = account(), fx = fxData(), id = fx.accountId || a.login || ''; let p = {}, custom = {};
  try { p = JSON.parse(localStorage.getItem('ffx_p_' + id) || '{}'); } catch(e){}
  try { custom = JSON.parse(localStorage.getItem('ffx_share_profile_' + id) || '{}'); } catch(e){}
  return { p, custom, id };
}

function certificateData(){
  const fx = fxData(), a = account(), hist = Array.isArray(fx.history) ? fx.history : [], { p, custom } = readConfig();
  const start = n(a.startingBalance ?? a.initialBalance ?? p.start ?? a.balance);
  const equity = n(a.equity ?? a.balance);
  const target = n(a.profitTargetPct ?? p.target ?? 10);
  const profit = equity - start, pct = start ? profit / start * 100 : 0;
  const wins = hist.filter(t => n(t.netProfit ?? t.profit) > 0).length;
  return {
    fx, a, hist, p, custom, start, equity, target, profit, pct,
    wr: hist.length ? wins / hist.length * 100 : 0,
    hasAcc: !!(a && (a.login || a.balance != null)),
    reached: target > 0 && pct >= target
  };
}

function bestTradeOf(hist){
  let b = null, bv = 0;
  hist.forEach(t => { const v = n(t.netProfit ?? t.profit); if(v > bv){ bv = v; b = t; } });
  return b;
}

async function drawCert(fmtKey, d, best){
  const theme = studioTheme('STUDIO');
  const PAL = theme.palette;
  const FNT = theme.fonts;
  const BRD = theme.brand || { monogram: 'GB', name: 'GOLDEN BREAK CAPITAL' };

  const f = CERT_FORMATS[fmtKey] || CERT_FORMATS.landscape;
  const W = f.w, H = f.h, wide = W / H > 1.2, square = Math.abs(W - H) < 2;
  const u = wide ? Math.min(W / 1600, H / 900) : W / 1200;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), { T, wrap } = tools(x, FNT.body);

  const SERIF = FNT.headline;
  const FONT  = FNT.body;
  const MONO  = FNT.mono;
  const SIGN_FONT = FNT.signature;

  const cur = d.a.currency || 'USD';
  const GOLD = PAL.goldMid, GOLD_LIGHT = PAL.goldLight, GOLD_DIM = PAL.border, TXT = PAL.textMain, MUTED = PAL.textMuted, FAINT = PAL.textFaint;
  const trader = d.custom.trader || d.a.name || d.a.displayName || d.a.accountLabel || 'TRADER';
  const firm = inferFirm(d.a, d.custom) || d.a.company || d.a.broker || 'Not specified';
  const accLogin = d.a.login ?? d.a.account ?? d.fx.accountId ?? '—';
  const yymmdd = compactWib(Date.now() / 1000, false);
  const certId = 'GBC-' + String(accLogin).replace(/[^a-z0-9]/gi, '') + '-20' + yymmdd;
  const issuedStr = dtFull(Math.floor(Date.now() / 1000));

  const payIds = [
    d.fx?.accountId,
    d.a?.login,
    d.a?.account,
    document.getElementById('accountSelect')?.value,
    document.getElementById('accLogin')?.textContent?.trim()
  ];
  const pay = window.__GBC_PAYOUT?.summaryForAccount(payIds) || null;
  const hasPay = !!(pay && pay.total > 0);
  const payItems = Array.isArray(pay?.items) ? pay.items : [];
  const initRaw = pay?.initialTxHash || payItems[payItems.length - 1]?.txHash || pay?.txHash || '';
  const latestRaw = pay?.txHash || payItems[0]?.txHash || '';
  const fmtTx = h => h ? (h.length > 22 ? `${h.slice(0, 10)}...${h.slice(-8)}` : h) : 'Verified Manual';
  const initTx = fmtTx(initRaw);
  const latestTx = fmtTx(latestRaw);
  const plateText = hasPay ? 'PAYOUT' : (theme.plateText || 'FUNDED');

  const bg = x.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, PAL.bgTop);
  bg.addColorStop(0.5, PAL.bgMid);
  bg.addColorStop(1, PAL.bgBottom);
  x.fillStyle = bg;
  x.fillRect(0, 0, W, H);

  if(theme.bgImage && window.GBC_CERT_ENGINE?.loadImage){
    const bgImg = await window.GBC_CERT_ENGINE.loadImage(theme.bgImage);
    if(bgImg){
      const r = Math.max(W / bgImg.naturalWidth, H / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * r, dh = bgImg.naturalHeight * r;
      x.save();
      x.globalAlpha = Number(theme.bgImageOpacity) || 0.16;
      x.drawImage(bgImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
      x.restore();
    }
  }

  drawMicroGrid(x, W, H, Math.round(42 * u), 'rgba(197,164,109,.035)');
  drawGuilloche(x, wide ? W * 0.28 : W * 0.5, wide ? H * 0.39 : H * 0.25, (wide ? 295 : 340) * u, 'rgba(197,164,109,.05)');

  const amb = x.createRadialGradient(wide ? W * 0.27 : W * 0.5, wide ? H * 0.28 : H * 0.21, 10, wide ? W * 0.27 : W * 0.5, wide ? H * 0.28 : H * 0.21, (wide ? 470 : 540) * u);
  amb.addColorStop(0, PAL.glowColor);
  amb.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = amb;
  x.fillRect(0, 0, W, H);

  const padOut = 24 * u, padIn = 38 * u;
  x.strokeStyle = goldGrad(x, 0, 0, W, H, PAL);
  x.lineWidth = 3 * u;
  rr(x, padOut, padOut, W - padOut * 2, H - padOut * 2, 16 * u);
  x.stroke();
  x.strokeStyle = PAL.border;
  x.lineWidth = 1.2 * u;
  rr(x, padIn, padIn, W - padIn * 2, H - padIn * 2, 10 * u);
  x.stroke();
  drawCornerBrackets(x, padIn + 8 * u, padIn + 8 * u, W - (padIn + 8 * u) * 2, H - (padIn + 8 * u) * 2, 28 * u, GOLD, 2 * u);

  const drawMetrics = (bx, by, bw, bh) => {
    const metr = [
      ['NET PROFIT', fmtMoney(d.profit, cur, true), `Start ${fmtMoney(d.start, cur)}`, PAL.positive],
      ['ACHIEVED RETURN', `+${d.pct.toFixed(2)}%`, `Target ${d.target}%`, GOLD_LIGHT],
      ['CLOSED TRADES', String(d.hist.length), `${d.wr.toFixed(1)}% Win Rate`, TXT]
    ];
    if(hasPay){
      metr.splice(1, 0, [
        'TOTAL WD / PAYOUT',
        fmtMoney(pay.total, 'USD'),
        `${pay.count}× ${pay.token} · ${pay.netName.split(' ')[0]}`,
        PAL.positive
      ]);
    }
    const gap = (hasPay ? 10 : 14) * u, mw = (bw - gap * (metr.length - 1)) / metr.length;
    metr.forEach((r, i) => {
      const mx = bx + i * (mw + gap);
      rr(x, mx, by, mw, bh, 12 * u);
      x.fillStyle = hasPay && i === 1 ? 'rgba(52,211,153,.09)' : PAL.surface;
      x.fill();
      x.strokeStyle = hasPay && i === 1 ? 'rgba(52,211,153,.42)' : PAL.border;
      x.lineWidth = 1.1 * u;
      x.stroke();
      rr(x, mx + 16 * u, by + 1, mw - 32 * u, 2.5 * u, 2 * u);
      x.fillStyle = r[3];
      x.fill();
      T(r[0], mx + mw / 2, by + bh * 0.27, { size: (hasPay ? 9.5 : 10.5) * u, weight: 700, color: MUTED, align: 'center', family: MONO, ls: 1.0 * u, max: mw - 14 * u });
      T(r[1], mx + mw / 2, by + bh * 0.64, { size: Math.min((hasPay ? 24 : 29) * u, bh * 0.29), weight: 700, color: r[3], align: 'center', family: MONO, max: mw - 16 * u, minScale: 0.42 });
      T(r[2], mx + mw / 2, by + bh * 0.87, { size: (hasPay ? 10.2 : 11.5) * u, weight: 500, color: FAINT, align: 'center', max: mw - 14 * u });
    });
  };

  const drawDetailsBox = (bx, by, bw, bh, cols) => {
    const items = hasPay ? [
      ['PROP FIRM', firm],
      ['ACCOUNT LOGIN', accLogin],
      ['STARTING BALANCE', fmtMoney(d.start, cur)],
      ['CURRENT EQUITY', fmtMoney(d.equity, cur)],
      ['PROFIT TARGET', `${d.target}% (+${d.pct.toFixed(2)}%)`],
      ['TOTAL WITHDRAWAL', `${fmtMoney(pay.total, 'USD')} (${pay.count}× ${pay.token})`],
      ['INITIAL TX HASH', initTx],
      [pay.count > 1 ? 'LATEST TX HASH' : 'PAYOUT NETWORK', pay.count > 1 ? latestTx : pay.netName]
    ] : [
      ['PROP FIRM', firm],
      ['ACCOUNT LOGIN', accLogin],
      ['BROKER / COMPANY', d.a.company || d.a.broker || '—'],
      ['SERVER', d.a.server || '—'],
      ['CURRENCY', cur],
      ['STARTING BALANCE', fmtMoney(d.start, cur)],
      ['CURRENT EQUITY', fmtMoney(d.equity, cur)],
      ['PROFIT TARGET', `${d.target}%`]
    ];
    rr(x, bx, by, bw, bh, 14 * u);
    x.fillStyle = PAL.surfaceAlt;
    x.fill();
    x.strokeStyle = PAL.border;
    x.lineWidth = 1.1 * u;
    x.stroke();

    const rows = Math.ceil(items.length / cols), cw = bw / cols, rh = bh / rows;
    x.strokeStyle = PAL.borderSoft;
    x.lineWidth = 1;
    for(let r = 1; r < rows; r++){
      x.beginPath(); x.moveTo(bx + 14 * u, by + r * rh); x.lineTo(bx + bw - 14 * u, by + r * rh); x.stroke();
    }
    for(let col = 1; col < cols; col++){
      x.beginPath(); x.moveTo(bx + col * cw, by + 12 * u); x.lineTo(bx + col * cw, by + bh - 12 * u); x.stroke();
    }
    items.forEach((it, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const ix = bx + col * cw, iy = by + row * rh;
      const isPayCell = hasPay && i >= 5;
      const isMono = i === 1 || i >= 4 || isPayCell;
      x.save();
      x.beginPath();
      x.rect(ix + 4 * u, iy + 2 * u, cw - 8 * u, rh - 4 * u);
      x.clip();
      T(it[0], ix + 16 * u, iy + rh * 0.36, { size: 10 * u, weight: 700, color: isPayCell ? PAL.positive : GOLD, family: MONO, ls: 1.0 * u, max: cw - 30 * u });
      T(String(it[1]), ix + 16 * u, iy + rh * 0.74, {
        size: Math.min(16 * u, rh * 0.28), weight: 600, color: isPayCell ? PAL.positive : TXT,
        family: isMono ? MONO : FONT, max: cw - 30 * u, minScale: 0.65
      });
      x.restore();
    });
  };

  const drawOrnament = (cx, oy, width) => {
    const g = x.createLinearGradient(cx - width / 2, 0, cx + width / 2, 0);
    g.addColorStop(0, 'rgba(197,164,109,0)');
    g.addColorStop(0.5, GOLD);
    g.addColorStop(1, 'rgba(197,164,109,0)');
    x.strokeStyle = g;
    x.lineWidth = 1.4 * u;
    x.beginPath();
    x.moveTo(cx - width / 2, oy); x.lineTo(cx - 12 * u, oy);
    x.moveTo(cx + 12 * u, oy); x.lineTo(cx + width / 2, oy);
    x.stroke();
    x.save();
    x.translate(cx, oy);
    x.rotate(Math.PI / 4);
    x.fillStyle = GOLD_LIGHT;
    x.fillRect(-4.5 * u, -4.5 * u, 9 * u, 9 * u);
    x.restore();
  };

  const drawSignature = (cx, baseY, lineW) => {
    T('Farid Siddiq', cx, baseY - 12 * u, { size: 42 * u, weight: 400, color: GOLD_LIGHT, align: 'center', family: SIGN_FONT, max: lineW });
    x.strokeStyle = GOLD_DIM;
    x.lineWidth = 1.2 * u;
    x.beginPath(); x.moveTo(cx - lineW / 2, baseY); x.lineTo(cx + lineW / 2, baseY); x.stroke();
    T('FARID SIDDIQ', cx, baseY + 18 * u, { size: 11 * u, weight: 700, color: GOLD, align: 'center', family: FNT.display, ls: 2.0 * u, max: lineW });
    T(`CEO · ${BRD.name || 'GOLDEN BREAK CAPITAL'}`, cx, baseY + 34 * u, { size: 9.2 * u, weight: 600, color: MUTED, align: 'center', family: MONO, ls: 1.0 * u, max: lineW });
  };

  const drawCertChart = cbox => {
    const pts = typeof d.fx.balanceCurve === 'function' ? d.fx.balanceCurve() : [];
    drawCurve(x, cbox, pts, cur, { fs: 13 * u, radius: 14 * u, theme });
    x.strokeStyle = PAL.border;
    x.lineWidth = 1.2 * u;
    rr(x, cbox.x, cbox.y, cbox.w, cbox.h, 14 * u);
    x.stroke();
  };

  const stText = hasPay
    ? `for achieving the ${d.target}% target with verified payout of ${fmtMoney(pay.total, 'USD')} on account ${accLogin}${inferFirm(d.a, d.custom) ? ' (' + inferFirm(d.a, d.custom) + ')' : ''}.`
    : `for successfully achieving the ${d.target}% profit target on trading account ${accLogin}${inferFirm(d.a, d.custom) ? ' with ' + inferFirm(d.a, d.custom) : ''}.`;

  const qrFields = [
    'C',
    cleanSeg(accLogin, 16),
    cleanSeg(trader, 22),
    cleanSeg(firm, 20),
    cleanNum(d.start, 2),
    cleanNum(d.equity, 2),
    cleanNum(d.target, 1),
    cleanNum(d.wr, 1),
    String(d.hist.length || 0),
    yymmdd,
    cleanSeg(cur, 4)
  ];
  if(hasPay){
    const cleanHash = String(latestRaw || initRaw || '-').replace(/^0x/i, '').replace(/[~|\s]/g, '').slice(0, 66) || '-';
    qrFields.push(cleanNum(pay.total, 2), String(pay.count || 1), cleanSeg(pay.netCode || 'M', 2), cleanHash, cleanSeg(pay.token || 'USDT', 8));
  }
  const qrData = buildCompactProofUrl(qrFields);
  const brandHeader = BRD.name || 'GOLDEN BREAK CAPITAL';

  if(wide){
    const M = 90 * u;
    const lx = M, lw = (W - M * 2) * 0.495, lcx = lx + lw / 2;
    const rx = lx + lw + 34 * u, rw = W - M - rx;
    const footerY = H - 208 * u;
    const contentTop = 74 * u;
    const contentBot = footerY - 18 * u;
    const ch = contentBot - contentTop;

    T(hasPay ? `${brandHeader}  ·  TARGET & PAYOUT VERIFIED` : `${brandHeader}  ·  PERFORMANCE SERIES`, lcx, contentTop + ch * 0.04, {
      size: 12 * u, weight: 700, color: hasPay ? PAL.positive : GOLD, align: 'center', family: MONO, ls: 2.4 * u, max: lw
    });
    const tg = goldGrad(x, lcx - 220 * u, contentTop + ch * 0.07, lcx + 220 * u, contentTop + ch * 0.18, PAL);
    T('CERTIFICATE', lcx, contentTop + ch * 0.16, { size: 64 * u, weight: 700, color: tg, align: 'center', family: SERIF, ls: 5 * u, max: lw });
    T(hasPay ? 'OF ACHIEVEMENT & PAYOUT' : 'OF TARGET ACHIEVEMENT', lcx, contentTop + ch * 0.22, { size: 20.5 * u, weight: 600, color: TXT, align: 'center', family: SERIF, ls: 4.5 * u, max: lw });
    drawOrnament(lcx, contentTop + ch * 0.256, Math.min(lw * 0.54, 330 * u));

    T('This certificate proudly recognizes the verified performance of', lcx, contentTop + ch * 0.314, {
      size: 18 * u, italic: true, weight: 500, color: MUTED, align: 'center', family: SERIF, max: lw
    });
    T(trader, lcx, contentTop + ch * 0.415, {
      size: 52 * u, weight: 700, color: TXT, align: 'center', family: SERIF, max: lw, minScale: 0.42
    });
    const nlG = x.createLinearGradient(lcx - lw * 0.36, 0, lcx + lw * 0.36, 0);
    nlG.addColorStop(0, 'rgba(197,164,109,0)'); nlG.addColorStop(0.5, GOLD); nlG.addColorStop(1, 'rgba(197,164,109,0)');
    x.strokeStyle = nlG; x.lineWidth = 1.5 * u;
    x.beginPath(); x.moveTo(lcx - lw * 0.36, contentTop + ch * 0.442); x.lineTo(lcx + lw * 0.36, contentTop + ch * 0.442); x.stroke();

    wrap(stText, lw * 0.94, 17.5 * u, 500, SERIF, 2).forEach((ln, i) =>
      T(ln, lcx, contentTop + ch * (0.492 + i * 0.044), { size: 17.5 * u, weight: 500, color: MUTED, align: 'center', family: SERIF, max: lw * 0.94 })
    );

    const my = contentTop + ch * 0.585, mh = Math.min(110 * u, ch * 0.185);
    drawMetrics(lx, my, lw, mh);

    const availH = Math.max(80 * u, contentBot - (my + mh));
    const sigCenterY = my + mh + availH * 0.54;
    if(window.GBC_CERT_ENGINE){
      const th = Math.min(114 * u, availH * 0.86);
      const tw = th * 0.78;
      await window.GBC_CERT_ENGINE.drawEmblem(x, {
        cx: lx + 74 * u,
        cy: sigCenterY - 2 * u,
        w: tw,
        h: th,
        type: 'STUDIO',
        plateText
      });
    }
    drawSignature(lx + lw * 0.58, sigCenterY + 2 * u, lw * 0.52);

    const chartH = ch * 0.53;
    drawCertChart({ x: rx, y: contentTop, w: rw, h: chartH });
    drawDetailsBox(rx, contentTop + chartH + 16 * u, rw, ch - chartH - 16 * u, 2);

    x.strokeStyle = PAL.border;
    x.lineWidth = 1 * u;
    x.beginPath(); x.moveTo(M, footerY); x.lineTo(W - M, footerY); x.stroke();

    const qrSlot = 132 * u, qrX0 = W - M - qrSlot - 6 * u, qrY0 = footerY + 14 * u;
    const qrBox = drawQrBadge(x, qrData, qrX0, qrY0, qrSlot, u, { alignRight: true }, theme) || { x: qrX0, y: qrY0, size: qrSlot };
    const txtMid = qrBox.y + qrBox.size * 0.5;

    T('CERTIFICATE ID', M, txtMid - 28 * u, { size: 10.5 * u, weight: 700, color: GOLD, family: MONO, ls: 1.5 * u });
    T(certId, M, txtMid - 2 * u, { size: 15.5 * u, weight: 600, color: TXT, family: MONO, max: 420 * u });
    T(hasPay ? `Scan QR untuk verifikasi sertifikat & TX Payout (${initTx}) di web.` : 'Scan QR di kanan untuk membuka halaman verifikasi resmi di web.', M, txtMid + 24 * u, {
      size: 12 * u, weight: 500, color: MUTED, max: qrBox.x - M - 300 * u
    });
    T('Catatan performa internal Golden Break Terminal · Bukan bukti payout resmi prop-firm.', M, txtMid + 44 * u, {
      size: 10.5 * u, weight: 400, color: FAINT, max: qrBox.x - M - 260 * u
    });

    const isX = qrBox.x - 24 * u;
    T('ISSUED (WIB)', isX, txtMid - 28 * u, { size: 10.5 * u, weight: 700, color: GOLD, align: 'right', family: MONO, ls: 1.5 * u });
    T(issuedStr, isX, txtMid - 2 * u, { size: 14.5 * u, weight: 600, color: TXT, align: 'right', family: MONO, max: 290 * u });
    T('SCAN TO VERIFY PROOF →', isX, txtMid + 26 * u, { size: 11 * u, weight: 700, color: GOLD, align: 'right', ls: 1.4 * u, family: MONO });

  } else if(square){
    const M = 84 * u, cx = W / 2, CW = W - M * 2;
    if(window.GBC_CERT_ENGINE){
      await window.GBC_CERT_ENGINE.drawEmblem(x, {
        cx,
        cy: 89 * u,
        w: 74 * u,
        h: 94 * u,
        type: 'STUDIO',
        plateText
      });
    }
    T(hasPay ? `${brandHeader}  ·  TARGET & PAYOUT VERIFIED` : `${brandHeader}  ·  PERFORMANCE SERIES`, cx, 148 * u, { size: 12 * u, weight: 700, color: hasPay ? PAL.positive : GOLD, align: 'center', family: MONO, ls: 2.4 * u, max: CW });
    T('CERTIFICATE', cx, 206 * u, { size: 58 * u, weight: 700, color: goldGrad(x, cx - 200 * u, 160 * u, cx + 200 * u, 212 * u, PAL), align: 'center', family: SERIF, ls: 4.5 * u, max: CW });
    T(hasPay ? 'OF ACHIEVEMENT & PAYOUT' : 'OF TARGET ACHIEVEMENT', cx, 238 * u, { size: 19 * u, weight: 600, color: TXT, align: 'center', family: SERIF, ls: 4 * u, max: CW });
    drawOrnament(cx, 258 * u, 300 * u);
    T('This certificate proudly recognizes the verified performance of', cx, 290 * u, { size: 17.5 * u, italic: true, weight: 500, color: MUTED, align: 'center', family: SERIF, max: CW });
    T(trader, cx, 342 * u, { size: 48 * u, weight: 700, color: TXT, align: 'center', family: SERIF, max: CW, minScale: 0.42 });
    x.strokeStyle = GOLD_DIM; x.lineWidth = 1.4 * u;
    x.beginPath(); x.moveTo(cx - CW * 0.3, 358 * u); x.lineTo(cx + CW * 0.3, 358 * u); x.stroke();
    wrap(stText, CW * 0.9, 16.5 * u, 500, SERIF, 2).forEach((ln, i) =>
      T(ln, cx, (386 + i * 23) * u, { size: 16.5 * u, weight: 500, color: MUTED, align: 'center', family: SERIF, max: CW * 0.9 })
    );

    drawMetrics(M, 432 * u, CW, 90 * u);
    drawCertChart({ x: M, y: 536 * u, w: CW, h: 244 * u });
    drawDetailsBox(M, 794 * u, CW, 142 * u, 4);

    const fy = 952 * u;
    x.strokeStyle = PAL.border; x.lineWidth = 1 * u;
    x.beginPath(); x.moveTo(M, fy); x.lineTo(W - M, fy); x.stroke();

    const qrSlot = 136 * u;
    drawQrBadge(x, qrData, W - M - qrSlot - 4 * u, fy + 14 * u, qrSlot, u, { alignRight: true }, theme);
    drawSignature(M + 150 * u, fy + 84 * u, 255 * u);
    T('CERTIFICATE ID', cx + 4 * u, fy + 52 * u, { size: 10.5 * u, weight: 700, color: GOLD, align: 'center', family: MONO, ls: 1.4 * u });
    T(certId, cx + 4 * u, fy + 76 * u, { size: 14 * u, weight: 600, color: TXT, align: 'center', family: MONO, max: 300 * u });
    T(`Issued ${issuedStr}`, cx + 4 * u, fy + 102 * u, { size: 11.5 * u, weight: 500, color: MUTED, align: 'center', family: MONO, max: 300 * u });
    T('Scan QR untuk melihat proof verifikasi di web · Bukan laporan resmi prop-firm.', cx, H - 56 * u, {
      size: 10.5 * u, weight: 400, color: FAINT, align: 'center', max: CW
    });

  } else {
    const M = 84 * u, cx = W / 2, CW = W - M * 2;
    if(window.GBC_CERT_ENGINE){
      await window.GBC_CERT_ENGINE.drawEmblem(x, {
        cx,
        cy: 114 * u,
        w: 96 * u,
        h: 122 * u,
        type: 'STUDIO',
        plateText
      });
    }
    T(hasPay ? `${brandHeader}  ·  TARGET & PAYOUT VERIFIED` : `${brandHeader}  ·  PERFORMANCE SERIES`, cx, 192 * u, { size: 13 * u, weight: 700, color: hasPay ? PAL.positive : GOLD, align: 'center', family: MONO, ls: 2.6 * u, max: CW });
    T('CERTIFICATE', cx, 268 * u, { size: 70 * u, weight: 700, color: goldGrad(x, cx - 230 * u, 212 * u, cx + 230 * u, 276 * u, PAL), align: 'center', family: SERIF, ls: 5 * u, max: CW });
    T(hasPay ? 'OF ACHIEVEMENT & PAYOUT' : 'OF TARGET ACHIEVEMENT', cx, 310 * u, { size: 22 * u, weight: 600, color: TXT, align: 'center', family: SERIF, ls: 4.5 * u, max: CW });
    drawOrnament(cx, 338 * u, 360 * u);
    T('This certificate proudly recognizes the verified trading performance of', cx, 382 * u, { size: 20.5 * u, italic: true, weight: 500, color: MUTED, align: 'center', family: SERIF, max: CW });
    T(trader, cx, 452 * u, { size: 60 * u, weight: 700, color: TXT, align: 'center', family: SERIF, max: CW, minScale: 0.4 });
    x.strokeStyle = GOLD_DIM; x.lineWidth = 1.5 * u;
    x.beginPath(); x.moveTo(cx - CW * 0.34, 472 * u); x.lineTo(cx + CW * 0.34, 472 * u); x.stroke();
    wrap(stText, CW * 0.9, 19.5 * u, 500, SERIF, 2).forEach((ln, i) =>
      T(ln, cx, (510 + i * 28) * u, { size: 19.5 * u, weight: 500, color: MUTED, align: 'center', family: SERIF, max: CW * 0.9 })
    );

    drawMetrics(M, 570 * u, CW, 120 * u);

    const footerY = H - 262 * u;
    const detailsH = 166 * u;
    const detailsY = footerY - detailsH - 20 * u;
    const chartY = 710 * u;
    const chartH = detailsY - chartY - 20 * u;

    drawCertChart({ x: M, y: chartY, w: CW, h: chartH });
    drawDetailsBox(M, detailsY, CW, detailsH, 4);

    x.strokeStyle = PAL.border; x.lineWidth = 1.1 * u;
    x.beginPath(); x.moveTo(M, footerY); x.lineTo(W - M, footerY); x.stroke();

    const qrSlot = 144 * u;
    drawQrBadge(x, qrData, W - M - qrSlot - 4 * u, footerY + 18 * u, qrSlot, u, { alignRight: true }, theme);
    drawSignature(M + 160 * u, footerY + 94 * u, 285 * u);
    T('CERTIFICATE ID', cx, footerY + 58 * u, { size: 11 * u, weight: 700, color: GOLD, align: 'center', family: MONO, ls: 1.5 * u });
    T(certId, cx, footerY + 84 * u, { size: 15 * u, weight: 600, color: TXT, align: 'center', family: MONO, max: 310 * u });
    T(`ISSUED · ${issuedStr}`, cx, footerY + 114 * u, { size: 12 * u, weight: 500, color: MUTED, align: 'center', family: MONO, max: 310 * u });

    T('Scan QR untuk melihat proof verifikasi di web · Bukan laporan resmi prop-firm.', cx, H - 62 * u, {
      size: 11.5 * u, weight: 400, color: FAINT, align: 'center', max: CW
    });
  }

  c._chartKind = 'curve';
  c._certId = certId;
  c._proofUrl = qrData;
  return c;
}

/* ---------- UI ---------- */
const CHART_MODE_KEY = 'ffx_mr2_chart_mode';
let chartMode = 'split';
try { if(localStorage.getItem(CHART_MODE_KEY) === 'full') chartMode = 'full'; } catch(e){}
let lastSig = '', certFmt = 'landscape', cardCanvas = null, certCanvas = null, profileFor = '', debounce = 0, renderToken = 0;

function download(canvas, name){
  if(!canvas) return;
  canvas.toBlob(b => { if(!b) return; const url = URL.createObjectURL(b), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); }, 'image/png');
}
function share(canvas, name, title){
  if(!canvas) return;
  canvas.toBlob(async b => {
    if(!b) return; const file = new File([b], name, { type:'image/png' });
    try { if(navigator.canShare && navigator.canShare({ files:[file] })){ await navigator.share({ files:[file], title }); return; } } catch(e){ if(e && e.name === 'AbortError') return; }
    download(canvas, name); fxData().toast?.('Perangkat tidak mendukung berbagi file — PNG diunduh.');
  }, 'image/png');
}
function openViewer(canvas, title, name){
  if(!canvas) return; const v = $('mr2Viewer'); if(!v) return;
  canvas.toBlob(b => { if(!b) return; if(v._url) URL.revokeObjectURL(v._url); v._url = URL.createObjectURL(b); $('mr2VImg').src = v._url; $('mr2VTitle').textContent = title; v._canvas = canvas; v._name = name; v.hidden = false; document.documentElement.classList.add('mr2-lock'); }, 'image/png');
}
function closeViewer(){ const v = $('mr2Viewer'); if(!v) return; v.hidden = true; document.documentElement.classList.remove('mr2-lock'); }
function syncModeToggle(cr){
  const wrap = $('mr2ChartMode'); if(!wrap) return;
  const hasReal = !!cr?.ok;
  const active = hasReal ? chartMode : 'split';
  wrap.querySelectorAll('button[data-mode]').forEach(btn => {
    const m = btn.dataset.mode;
    const dis = m === 'full' && !hasReal;
    btn.disabled = dis;
    btn.style.opacity = dis ? '0.42' : '';
    btn.style.cursor = dis ? 'not-allowed' : '';
    btn.title = dis ? 'Mode Full Candle aktif saat data OHLC candle terekam' : '';
    btn.classList.toggle('on', active === m);
  });
}
function build(host){
  if(host.dataset.mr2 === '1') return;
  host.dataset.mr2 = '1';
  host.innerHTML = `<div class="mr2">
  <div class="mr2-head"><div><div class="mr2-eyebrow">GOLDEN BREAK TERMINAL · TRADE STUDIO</div><h3>Trade Performance Card</h3><p>Detail transaksi, akun, dan grafik candle dalam satu kartu siap dibagikan.</p></div><span class="mr2-pill"><i></i>Data dashboard</span></div>
  <div class="mr2-meta" id="mr2Meta"></div>
  <div class="mr2-bar"><div class="mr2-bar-txt"><h4>Kartu P/L</h4><p id="mr2Status">Menyiapkan kartu…</p><div class="cal-seg" id="mr2ChartMode" style="margin-top:8px" role="group" aria-label="Tata letak area chart"><button type="button" data-mode="split">◫ 2 Kolom</button><button type="button" data-mode="full">▭ Full Candle</button></div></div><div class="mr2-actions"><button class="btn primary" id="mr2Dl" type="button">↓ Unduh PNG</button><button class="btn" id="mr2Share" type="button">⇪ Bagikan</button><button class="btn ghost" id="mr2Full" type="button">⛶ Layar penuh</button></div></div>
  <div class="mr2-stage" id="mr2Stage"></div>
  <section class="mr2-cert"><div class="mr2-head"><div><div class="mr2-eyebrow">CHALLENGE MILESTONE</div><h3>Achievement Certificate</h3><p>Sertifikat pencapaian target berdasarkan data akun yang tercatat.</p></div><span class="intel-status warn" id="mr2CertPill">IN PROGRESS</span></div>
  <div class="mr2-controls"><label>Format sertifikat<select id="mrCertFormat">${Object.entries(CERT_FORMATS).map(([k, v]) => `<option value="${k}">${v.label} · ${v.w}×${v.h}</option>`).join('')}</select></label><label>Nama trader<input id="mrTraderName" maxlength="64" autocomplete="off" placeholder="Nama trader"></label><label>Nama prop firm<input id="mrFirmName" maxlength="80" autocomplete="off" placeholder="Nama prop firm"></label></div>
  <div id="mr2CertBody"></div></section></div>`;
  if(!$('mr2Viewer')){
    const v = document.createElement('div'); v.id = 'mr2Viewer'; v.className = 'mr2-viewer'; v.hidden = true;
    v.innerHTML = `<div class="mr2-vbar"><b id="mr2VTitle">Pratinjau</b><span><button class="btn" id="mr2VDl" type="button">↓ Unduh</button><button class="btn ghost" id="mr2VX" type="button">✕ Tutup</button></span></div><div class="mr2-vscroll"><img id="mr2VImg" alt="Pratinjau"></div><div class="mr2-vhint">Cubit untuk memperbesar · ketuk di luar gambar untuk menutup</div>`;
    document.body.appendChild(v);
    v.addEventListener('click', e => { if(e.target === v || e.target.classList.contains('mr2-vscroll')) closeViewer(); });
    $('mr2VX').onclick = closeViewer; $('mr2VDl').onclick = () => download(v._canvas, v._name || 'goldenbreak.png');
    document.addEventListener('keydown', e => { if(e.key === 'Escape') closeViewer(); });
  }
  const trig = () => { lastSig = ''; clearTimeout(debounce); debounce = setTimeout(tick, 60); };
  $('mr2ChartMode').addEventListener('click', e => {
    const btn = e.target.closest('button[data-mode]');
    if(!btn || btn.disabled) return;
    const mode = btn.dataset.mode === 'full' ? 'full' : 'split';
    if(chartMode === mode) return;
    chartMode = mode;
    try { localStorage.setItem(CHART_MODE_KEY, chartMode); } catch(err){}
    trig();
  });
  $('mrCertFormat').onchange = e => { certFmt = e.target.value; trig(); };
  const saveProfile = () => { const id = readConfig().id; try { localStorage.setItem('ffx_share_profile_' + id, JSON.stringify({ trader:$('mrTraderName').value || '', firm:$('mrFirmName').value || '' })); } catch(e){} };
  ['mrTraderName', 'mrFirmName'].forEach(id => $(id).addEventListener('input', () => { saveProfile(); clearTimeout(debounce); lastSig = ''; debounce = setTimeout(tick, 350); }));
  $('mr2Dl').onclick = () => { const m = cardCanvas?._m; download(cardCanvas, `GoldenBreak-PnL-${String(m?.sym || 'trade').replace(/[^a-z0-9_-]/gi, '_')}-${m?.ticket ?? 'record'}.png`); };
  $('mr2Share').onclick = () => { const m = cardCanvas?._m; share(cardCanvas, `GoldenBreak-PnL-${String(m?.sym || 'trade').replace(/[^a-z0-9_-]/gi, '_')}-${m?.ticket ?? 'record'}.png`, 'Golden Break Terminal — Trade Performance'); };
  $('mr2Full').onclick = () => { const m = cardCanvas?._m; openViewer(cardCanvas, 'Kartu P/L', `GoldenBreak-PnL-${String(m?.sym || 'trade').replace(/[^a-z0-9_-]/gi, '_')}-${m?.ticket ?? 'record'}.png`); };
}
async function paint(t, d, best){
  const meta = $('mr2Meta'), stage = $('mr2Stage'), status = $('mr2Status'); if(!meta) return;
  const tok = ++renderToken;
  try { if(document.fonts && document.fonts.ready) await document.fonts.ready; } catch(e){}
  if(tok !== renderToken) return;

  const m = t ? model(t) : null, a = account();
  const items = [['TRADE TERPILIH', m ? `${m.sym} · ${m.side}` : 'Belum ada trade'], ['AKUN', a.accountLabel || a.login || a.account || 'Menunggu akun'], ['NET P/L', m ? fmtMoney(m.net, m.cur, true) : '—'], ['DITUTUP', m ? dtFull(m.closeS) : '—']];
  meta.innerHTML = items.map((r, i) => `<div class="mr2-meta-i"><small>${r[0]}</small><b class="${i === 2 && m ? (m.net >= 0 ? 'pos' : 'neg') : ''}">${esc(r[1])}</b></div>`).join('');
  ['mr2Dl', 'mr2Share', 'mr2Full'].forEach(id => { const b = $(id); if(b) b.disabled = !m; });
  if(m){
    const builtCard = await drawTradeCard(t);
    if(tok !== renderToken) return;
    cardCanvas = builtCard;
    cardCanvas._m = m;
    stage.replaceChildren(cardCanvas);
    const cr = cardCanvas._chart;
    syncModeToggle(cr);
    status.textContent = cr?.ok
      ? `Grafik candle ${cr.sel.tf} · ${cr.sel.candles.length} bar${cr.sel.coverage === 'partial' ? ' (sebagian)' : ''} · Mode ${cr.mode === 'split' ? '2 Kolom' : 'Full Candle'}.`
      : (cr?.state === 'loading'
          ? 'Memuat candle trade ini…'
          : 'Candle open–close tidak tercatat — mode 2 kolom (ilustrasi + metrik analitik).');
  } else {
    cardCanvas = null;
    syncModeToggle(null);
    stage.innerHTML = '<div class="mr2-empty"><b>Belum ada trade tertutup</b><span>Pilih transaksi pada dropdown di atas untuk membuat kartu P/L.</span></div>';
    status.textContent = 'Menunggu data trade.';
  }
  const cfg = readConfig(), tn = $('mrTraderName'), fn = $('mrFirmName');
  if(profileFor !== cfg.id || (document.activeElement !== tn && !tn.value && cfg.custom.trader)){
    if(document.activeElement !== tn) tn.value = cfg.custom.trader || a.name || a.displayName || a.accountLabel || '';
    if(document.activeElement !== fn) fn.value = cfg.custom.firm || inferFirm(a, {}) || '';
    profileFor = cfg.id;
  }
  $('mrCertFormat').value = certFmt;
  const pill = $('mr2CertPill'); pill.className = 'intel-status ' + (d.reached ? 'ok' : 'warn'); pill.textContent = d.reached ? 'TARGET ACHIEVED' : 'IN PROGRESS';
  const body = $('mr2CertBody');
  if(d.reached){
    const builtCert = await drawCert(certFmt, d, best);
    if(tok !== renderToken) return;
    certCanvas = builtCert;
    const fname = `GoldenBreak-Certificate-${certFmt}.png`;
    body.innerHTML = `<div class="mr2-bar"><div class="mr2-bar-txt"><p>${certCanvas._chartKind === 'ohlc' ? 'Grafik: OHLC trade terbaik.' : 'Grafik: Kurva Saldo (Balance Curve).'} Sertifikat internal, bukan bukti payout resmi.</p></div><div class="mr2-actions"><button class="btn primary" id="mr2CDl" type="button">↓ Unduh PNG</button><button class="btn" id="mr2CShare" type="button">⇪ Bagikan</button><button class="btn ghost" id="mr2CFull" type="button">⛶ Layar penuh</button></div></div><div class="mr2-stage mr2-stage-cert" id="mr2CStage"></div>`;
    $('mr2CStage').appendChild(certCanvas);
    $('mr2CDl').onclick = () => download(certCanvas, fname); $('mr2CShare').onclick = () => share(certCanvas, fname, 'Golden Break Terminal — Achievement Certificate'); $('mr2CFull').onclick = () => openViewer(certCanvas, 'Sertifikat', fname);
  } else {
    certCanvas = null; const pct = d.hasAcc ? d.pct : 0, prog = clamp(d.target > 0 ? pct/d.target*100 : 0, 0, 100);
    body.innerHTML = `<div class="mr2-target"><small>PROFIT TARGET</small><strong>${d.hasAcc ? `${d.pct.toFixed(2)}% / ${d.target}%` : 'Menunggu data akun'}</strong><p>${d.hasAcc ? `Profit bersih terhadap baseline: ${esc(fmtMoney(d.profit, d.a.currency))}. Sertifikat aktif ketika return mencapai target.` : 'Pilih akun yang terhubung agar progress challenge dapat dihitung.'}</p><div class="mr2-track"><i style="width:${prog}%"></i></div></div>`;
  }
}
function tick(){
  const host = $('marketReplayShare'); if(!host || !$('view-intel')?.classList.contains('active')) return;
  build(host);
  const t = pickedTrade(), d = certificateData(); let best = null;
  if(t) ensureBars(model(t));
  if(d.reached){ best = bestTradeOf(d.hist); if(best) ensureBars(model(best)); }
  const a = d.a, tn = $('mrTraderName'), fn = $('mrFirmName');
  const paySig = window.__GBC_PAYOUT?.summaryForAccount([
    d.fx?.accountId, a.login, a.account,
    document.getElementById('accountSelect')?.value,
    document.getElementById('accLogin')?.textContent?.trim()
  ])?.sig || '';
  const cfgVer = window.GBC_CERT_CONFIG?.assetVersion || '1';
  const sig = [cfgVer, chartMode, t ? keyOf(t) : '-', t ? (t.netProfit ?? t.profit) : '', a.login, a.balance, a.equity, a.startingBalance, d.reached ? 1 : 0, d.hist.length, barEpoch.v, (fxData().marketBars || []).length, certFmt, tn?.value, fn?.value, profileFor, paySig].join('|');
  if(sig === lastSig) return;
  lastSig = sig;
  paint(t, d, best);
}
document.addEventListener('click', e => { if(e.target.closest('#intelReplayRefresh') || e.target.closest('.tab[data-view="intel"]')) setTimeout(() => { lastSig = ''; tick(); }, 180); });
document.addEventListener('change', e => { if(e.target && e.target.id === 'intelReplaySelect') setTimeout(() => { lastSig = ''; tick(); }, 60); });
const prior = window.__FXUI?.update; if(window.__FXUI && typeof prior === 'function') window.__FXUI.update = function(){ try { return prior.apply(this, arguments); } finally { setTimeout(tick, 0); } };
setInterval(tick, 3000);
if(!document.querySelector('link[href*="Cormorant+Garamond"]')){ const fl = document.createElement('link'); fl.rel = 'stylesheet'; fl.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,700;1,500&display=swap'; document.head.appendChild(fl); }
if(!document.querySelector('link[href*="Great+Vibes"]')){ const fg = document.createElement('link'); fg.rel = 'stylesheet'; fg.href = 'https://fonts.googleapis.com/css2?family=Great+Vibes&display=swap'; document.head.appendChild(fg); }
try { Promise.race([Promise.allSettled([document.fonts.load('700 40px "Playfair Display"'), document.fonts.load('700 40px "Cormorant Garamond"'), document.fonts.load('italic 500 20px "Cormorant Garamond"'), document.fonts.load('400 40px "Great Vibes"'), document.fonts.load('700 20px "DM Sans"'), document.fonts.load('600 20px "JetBrains Mono"')]), new Promise(r => setTimeout(r, 2500))]).then(() => { lastSig = ''; tick(); }); } catch(e){}
document.addEventListener('DOMContentLoaded', () => setTimeout(tick, 400));
window.__MR2 = { tick, drawTradeCard, drawCert, model, selectCandles, certificateData, _reset(){ lastSig = ''; } };
})();
