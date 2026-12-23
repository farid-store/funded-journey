
(() => {
'use strict';
const $ = id => document.getElementById(id), FX = () => window.__FX;
const esc = s => FX().fmt.esc(s), M = n => FX().fmt.money(n);
const LS = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
const act = v => $('view-' + v)?.classList.contains('active');
const cls = n => n > 0 ? 'pos' : n < 0 ? 'neg' : '';
const cv = (el, h) => { const d = devicePixelRatio || 1, w = el.clientWidth || 600; el.width = w * d; el.height = h * d; el.style.height = h + 'px'; const c = el.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); return { c, w, h }; };
const pctl = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const ramp = t => { t = Math.max(0, Math.min(1, t)); const S = [[0, 8, 14, 40], [.3, 30, 40, 120], [.55, 0, 170, 220], [.8, 255, 200, 60], [1, 255, 255, 255]]; for (let i = 1; i < S.length; i++) if (t <= S[i][0]) { const a = S[i - 1], b = S[i], f = (t - a[0]) / (b[0] - a[0]); return `rgb(${a[1] + (b[1] - a[1]) * f | 0},${a[2] + (b[2] - a[2]) * f | 0},${a[3] + (b[3] - a[3]) * f | 0})`; } return '#fff'; };

/* ---------- Fokus, shortcut, count-up ---------- */
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return;
  if (e.key === 'f' || e.key === 'F') $('fxBtn')?.click();
  else if (/^[1-9]$/.test(e.key)) document.querySelectorAll('.nav .tab')[+e.key - 1]?.click();
});
const nums = s => { const m = s.match(/-?[\d,]*\.?\d+/); return m ? { v: parseFloat(m[0].replace(/,/g, '')), i: m.index, len: m[0].length, d: (m[0].split('.')[1] || '').length } : null; };
const cu = new MutationObserver(ms => ms.forEach(m => {
  const el = (m.target.nodeType === 3 ? m.target.parentElement : m.target); if (!el || !el.matches?.('.kpi .value') || el.__b || el.children.length) return;
  const t = el.textContent, n = nums(t); if (!n) return; const p = el.__n; el.__n = n.v; if (p == null || p === n.v) return;
  const st = performance.now(), from = p; el.classList.remove('flash-up', 'flash-dn'); void el.offsetWidth; el.classList.add(n.v > p ? 'flash-up' : 'flash-dn'); el.__b = 1;
  const step = now => { const f = Math.min(1, (now - st) / 450), x = from + (n.v - from) * (1 - Math.pow(1 - f, 3)), s = Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: n.d, maximumFractionDigits: n.d });
    el.textContent = f >= 1 ? t : t.slice(0, n.i) + (x < 0 && t[n.i] === '-' ? '-' : '') + s + t.slice(n.i + n.len); if (f < 1) requestAnimationFrame(step); else el.__b = 0; };
  requestAnimationFrame(step);
}));
cu.observe(document.body, { subtree: true, childList: true, characterData: true });

/* ---------- Edge Lab ---------- */
let OFF = +(LS('ffx_off') ?? 7); $('offSel').value = OFF; $('offSel').onchange = e => { OFF = +e.target.value; LS('ffx_off', OFF); renderEdge(); };
const etime = t => +(t.openTime || t.closeTime || 0), loc = t => new Date((etime(t) + OFF * 3600) * 1000);
const agg = a => { let w = 0, gp = 0, gl = 0, net = 0; a.forEach(x => { const v = +x.netProfit || 0; net += v; if (v > 0) { w++; gp += v; } else if (v < 0) gl -= v; }); return { n: a.length, w: a.length ? w / a.length * 100 : 0, pf: gl > 0 ? gp / gl : (gp > 0 ? Infinity : 0), ex: a.length ? net / a.length : 0, net }; };
let J = {}, jAcc = null;
const DOW = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'], TAGS = ['SnR', 'Breakout', 'CISD', 'OTE', 'Fibo', 'News', 'Revenge', 'FOMO', 'Lainnya'];
const tk = t => String(t.ticket);
function renderEdge() {
  const h = FX().history || []; if (!h.length) { $('hmGrid').innerHTML = '<div class="note" style="grid-column:1/-1">Belum ada history.</div>'; return; }
  const g = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => ({ n: 0, net: 0 })));
  h.forEach(t => { const d = loc(t), c = g[d.getUTCDay()][d.getUTCHours()]; c.n++; c.net += +t.netProfit || 0; });
  const mx = Math.max(1, ...g.flat().map(c => Math.abs(c.net)));
  let html = '<b></b>' + Array.from({ length: 24 }, (_, i) => `<b>${i}</b>`).join('');
  [1, 2, 3, 4, 5, 6, 0].forEach(d => { html += `<b>${DOW[d]}</b>`; g[d].forEach((c, hr) => { const a = c.n ? .15 + .85 * Math.abs(c.net) / mx : 0; html += `<i title="${DOW[d]} ${hr}:00 — ${c.n} trade, ${M(c.net)}" style="${c.n ? `background:rgba(${c.net >= 0 ? '45,245,163' : '255,75,110'},${a.toFixed(2)})` : ''}"></i>`; }); });
  $('hmGrid').innerHTML = html; $('hmInfo').textContent = `${h.length} trade · ${OFF ? 'WIB' : 'UTC'} (waktu entry; asumsi waktu history = UTC)`;
  const by = { ses: t => { const u = new Date(etime(t) * 1000).getUTCHours(); return u < 7 ? 'Asia (00–07 UTC)' : u < 13 ? 'London (07–13)' : u < 21 ? 'New York (13–21)' : 'Late (21–24)'; }, dow: t => DOW[loc(t).getUTCDay()], dir: t => /sell|1/i.test(String(t.type)) ? 'SELL' : 'BUY', tag: t => J[tk(t)]?.tag || '(tanpa tag)' }[$('segSel').value], m = {};
  h.forEach(t => (m[by(t)] ||= []).push(t));
  $('segTbl').innerHTML = '<table class="xt"><tr><th>Segmen</th><th>Trade</th><th>Win%</th><th>PF</th><th>Expectancy</th><th>Net</th></tr>' + Object.entries(m).sort((a, b) => agg(b[1]).net - agg(a[1]).net).map(([k, a]) => { const s = agg(a); return `<tr><td>${esc(k)}</td><td>${s.n}</td><td>${s.w.toFixed(0)}%</td><td>${isFinite(s.pf) ? s.pf.toFixed(2) : '∞'}</td><td class="${cls(s.ex)}">${M(s.ex)}</td><td class="${cls(s.net)}">${M(s.net)}</td></tr>`; }).join('') + '</table>';
  drawMM();
}
$('segSel').onchange = renderEdge;
let sig = [], sigAcc = null, sigUn = null;
function watchSig() { }
function drawMM() {
  sig = window.__SIGLOGS ? window.__SIGLOGS() : []; const d = sig.filter(x => x.res && isFinite(x.mfe) && isFinite(x.mae) && x.mfe !== null), { c, w, h } = cv($('mmCv'), 260);
  if (!d.length) { $('mmTxt').textContent = 'Belum ada data. MAE/MFE dikirim EA di sigOut; pastikan webhook menyimpan field mfe & mae pada koleksi signals. Ini hasil pelacakan sinyal EA, bukan trade yang benar-benar dieksekusi.'; return; }
  const mxX = Math.max(1.2, pctl(d.map(x => +x.mae), .97)), mxY = Math.max(1.5, pctl(d.map(x => +x.mfe), .97)), P = 30;
  c.strokeStyle = 'rgba(130,165,255,.2)'; c.fillStyle = '#7384b4'; c.font = '10px sans-serif'; c.strokeRect(P, 6, w - P - 8, h - P - 6);
  c.fillText('MAE (R) →', w - 70, h - 8); c.fillText('MFE', 4, 14);
  const X = v => P + Math.min(v, mxX) / mxX * (w - P - 14), Y = v => h - P - Math.min(v, mxY) / mxY * (h - P - 16);
  c.strokeStyle = 'rgba(255,75,110,.5)'; c.beginPath(); c.moveTo(X(1), 6); c.lineTo(X(1), h - P); c.stroke(); c.fillText('SL=1R', X(1) + 3, 16);
  d.forEach(x => { c.fillStyle = x.res === 'tp' ? 'rgba(45,245,163,.6)' : x.res === 'sl' ? 'rgba(255,75,110,.6)' : 'rgba(167,182,220,.45)'; c.beginPath(); c.arc(X(+x.mae), Y(+x.mfe), 3, 0, 7); c.fill(); });
  const W = d.filter(x => x.res === 'tp'), L = d.filter(x => x.res === 'sl'), r1 = L.length ? L.filter(x => +x.mfe >= 1).length / L.length * 100 : 0;
  $('mmTxt').innerHTML = `${d.length} sinyal selesai (hijau TP, merah SL, abu timeout).<br>Winner: 80% bertahan dengan MAE ≤ <b>${pctl(W.map(x => +x.mae), .8).toFixed(2)}R</b>. Loser: median MFE <b>${pctl(L.map(x => +x.mfe), .5).toFixed(2)}R</b>; <b>${r1.toFixed(0)}%</b> loser sempat profit ≥1R sebelum kena SL (kandidat BE/partial lebih awal).`;
}

/* ---------- Journal ---------- */
let jSig = '';
function loadJ() { const f = FX(); if (!f.accountId || f.accountId === jAcc) return; jAcc = f.accountId; J = LS('ffx_j_' + jAcc) || {}; jSig = '';
  f.db?.collection('accounts').doc(jAcc).collection('journal').get().then(s => { s.forEach(d => { J[d.id] = { ...J[d.id], ...d.data() }; }); LS('ffx_j_' + jAcc, J); jSig = ''; if (act('journal')) renderJ(); }).catch(() => {}); }
function renderJ() {
  const h = (FX().history || []).slice(0, 80), s = jAcc + h.length + (h[0] ? tk(h[0]) : ''); if (s === jSig) return; jSig = s;
  $('jList').innerHTML = h.map(t => { const j = J[tk(t)] || {}, n = +t.netProfit || 0; return `<div class="jrow" data-k="${esc(tk(t))}"><span class="mono">${esc(new Date(+t.closeTime * 1000).toISOString().slice(5, 16).replace('T', ' '))}</span><b>${esc(t.symbol)}</b><span class="${cls(n)}">${M(n)}</span>
  <select class="xin" data-f="tag"><option value="">tag…</option>${TAGS.map(x => `<option${j.tag === x ? ' selected' : ''}>${x}</option>`).join('')}</select>
  <select class="xin" data-f="rate"><option value="">rating</option>${[1, 2, 3, 4, 5].map(x => `<option value="${x}"${+j.rate === x ? ' selected' : ''}>${'★'.repeat(x)}</option>`).join('')}</select>
  <input class="xin" data-f="note" placeholder="catatan" value="${esc(j.note || '')}"></div>`; }).join('') || '<div class="note">Belum ada history.</div>';
}
let warned = 0;
$('jList').addEventListener('change', e => { const r = e.target.closest('.jrow'), f = e.target.dataset.f; if (!r || !f) return;
  const k = r.dataset.k; (J[k] ||= {})[f] = e.target.value; LS('ffx_j_' + jAcc, J);
  FX().db?.collection('accounts').doc(jAcc).collection('journal').doc(k).set(J[k], { merge: true }).catch(() => { if (!warned++) FX().toast('Journal tersimpan lokal (Firestore menolak tulis)'); }); });

/* ---------- Challenge + Monte Carlo ---------- */
const PF = [['start', 'Modal awal ($) · EA'], ['target', 'Target profit (%) · EA'], ['dd', 'Max daily loss (%) · EA'], ['tot', 'Max total loss (%) · EA'], ['days', 'Min hari trading'], ['cons', 'Best day ≤ % profit']];
const EA_LOCKED_CHALLENGE_FIELDS = new Set(['start','target','dd','tot']);
let P = {}, pInit = null;
function loadP() {
  const f = FX(), a = f.account; if (!a) return;
  if (f.accountId !== pInit) {
    pInit = f.accountId;
    const net = (f.history || []).reduce((s, t) => s + (+t.netProfit || 0), 0);
    const saved = LS('ffx_p_' + pInit) || {};
    P = { start: Math.round(a.startingBalance || a.initialBalance || (a.balance - net) || 0), target: 10, dd: 5, tot: 10, days: 4, cons: 30, ...saved };
    // These fields are configuration from MT5; localStorage must never override them.
    if ($('pIn')) $('pIn').innerHTML = PF.map(([k, l]) => `<label>${l}<input class="xin" type="number" step="any" data-k="${k}" value="${P[k] ?? ''}" ${EA_LOCKED_CHALLENGE_FIELDS.has(k) ? 'readonly aria-readonly="true" title="Diambil langsung dari input EA MT5"' : ''}></label>`).join('');
  }
  if (a.startingBalance != null && Number.isFinite(+a.startingBalance) && +a.startingBalance > 0) P.start = +a.startingBalance;
  else if (a.initialBalance != null && Number.isFinite(+a.initialBalance) && +a.initialBalance > 0) P.start = +a.initialBalance;
  if (a.profitTargetPct != null && Number.isFinite(+a.profitTargetPct)) P.target = +a.profitTargetPct;
  if (a.dailyLossLimitPct != null && Number.isFinite(+a.dailyLossLimitPct)) P.dd = +a.dailyLossLimitPct;
  if (a.overallLossLimitPct != null && Number.isFinite(+a.overallLossLimitPct)) P.tot = +a.overallLossLimitPct;
  // Update visible fields on every render so the UI follows the newest EA snapshot.
  if ($('pIn')) $('pIn').querySelectorAll('[data-k]').forEach(el => { const k = el.dataset.k; if (k in P) el.value = P[k]; });
}
$('pIn').addEventListener('change', e => {
  const k = e.target.dataset.k; if (!k) return;
  if (EA_LOCKED_CHALLENGE_FIELDS.has(k)) { loadP(); toast('Nilai ini mengikuti input EA MT5; ubah dari tab Inputs EA.'); return; }
  P[k] = +e.target.value; LS('ffx_p_' + pInit, P); renderCh();
});
$('mcN').onchange = () => renderCh();
const bar = (l, a, b, txt, bad) => `<div>${l} <b>${txt}</b></div><div class="pbar ${bad ? 'bad' : ''}"><div style="width:${Math.max(0, Math.min(100, b ? a / b * 100 : 0))}%"></div></div>`;
function renderCh() {
  loadP(); const f = FX(), a = f.account; if (!a || !P.start) return; const h = f.history || [], eq = +a.equity || +a.balance || 0, S = +P.start;
  const today = new Date((Date.now() / 1000 + OFF * 3600) * 1000).toISOString().slice(0, 10), dk = t => new Date((+t.closeTime + OFF * 3600) * 1000).toISOString().slice(0, 10), days = {};
  h.forEach(t => { const k = dk(t); days[k] = (days[k] || 0) + (+t.netProfit || 0); });
  const flo = eq - (+a.balance || eq), dayPL = (days[today] || 0) + flo, prof = eq - S, tgt = S * P.target / 100, dl = S * P.dd / 100, tl = S * P.tot / 100;
  const tot = Object.values(days).reduce((s, v) => s + v, 0), best = Math.max(0, ...Object.values(days)), td = f.tradingDays ? f.tradingDays() : Object.keys(days).length, cons = tot > 0 ? best / tot * 100 : 0;
  $('pOut').innerHTML = bar('Profit', Math.max(0, prof), tgt, `${M(prof)} / ${M(tgt)}`) + bar('Daily loss terpakai', Math.max(0, -dayPL), dl, `${M(Math.max(0, -dayPL))} / ${M(dl)} (sisa ${M(Math.max(0, dl + Math.min(0, dayPL)))})`, 1)
    + bar('Total loss terpakai', Math.max(0, S - eq), tl, `${M(Math.max(0, S - eq))} / ${M(tl)}`, 1) + bar('Hari trading', td, P.days, `${td} / ${P.days}`) + bar('Konsistensi (best day)', cons, P.cons, `${cons.toFixed(0)}% (batas ${P.cons}%)`, cons > P.cons);
  $('pSt').textContent = prof >= tgt && td >= P.days && cons <= P.cons ? 'Target terpenuhi' : 'Berjalan';
  mc(h.map(t => +t.netProfit || 0), eq, S);
}
function mc(r, eq, S) {
  const N = Math.max(20, Math.min(500, +$('mcN').value || 100)), { c, w, h } = cv($('mcCv'), 220); if (r.length < 20) { $('mcTxt').textContent = 'Butuh minimal 20 trade di history.'; return; }
  const T = S * (1 + P.target / 100), F = S * (1 - P.tot / 100), ends = [], dds = [], paths = []; let ok = 0, bad = 0;
  for (let s = 0; s < 1000; s++) { let e = eq, pk = e, md = 0, res = 0; const p = s < 40 ? [e] : null;
    for (let i = 0; i < N; i++) { e += r[Math.random() * r.length | 0]; pk = Math.max(pk, e); md = Math.max(md, (pk - e) / S); p && p.push(e); if (!res) { if (e >= T) { res = 1; ok++; } else if (e <= F) { res = 2; bad++; } } }
    ends.push(e); dds.push(md * 100); p && paths.push(p); }
  const lo = Math.min(...paths.flat(), F), hi = Math.max(...paths.flat(), T), Y = v => h - 6 - (v - lo) / (hi - lo) * (h - 12), Xs = i => i / N * (w - 4) + 2;
  [[T, '#2df5a3'], [F, '#ff4b6e']].forEach(([v, col]) => { c.strokeStyle = col; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(0, Y(v)); c.lineTo(w, Y(v)); c.stroke(); }); c.setLineDash([]);
  paths.forEach(p => { c.strokeStyle = 'rgba(53,224,255,.25)'; c.beginPath(); p.forEach((v, i) => i ? c.lineTo(Xs(i), Y(v)) : c.moveTo(Xs(i), Y(v))); c.stroke(); });
  $('mcTxt').innerHTML = `Dalam ${N} trade ke depan (sampling ulang dari history, lot dianggap tetap): peluang capai target <b class="pos">${ok / 10}%</b>, peluang tembus batas total loss <b class="neg">${bad / 10}%</b>, belum keduanya ${(1000 - ok - bad) / 10}%.<br>Equity akhir median ${M(pctl(ends, .5))} (P5 ${M(pctl(ends, .05))}, P95 ${M(pctl(ends, .95))}). Max drawdown median ${pctl(dds, .5).toFixed(1)}%, P95 ${pctl(dds, .95).toFixed(1)}%. Asumsi: trade independen — hanya perkiraan, bukan jaminan.`;
}

/* ---------- Liquidity Heatmap (Binance Futures publik) ---------- */
const B = 'https://fapi.binance.com/fapi/v1/', L = { mode: 'liq', cols: [], bin: 1, mid: 0, tm: null, ws: null, busy: 0, liq: null, ev: [], tot: [0, 0] };
const nice = x => [.01, .02, .05, .1, .2, .5, 1, 2, 5, 10, 20, 50, 100].find(v => v >= x) || 100;
const st = t => $('lqSt').textContent = t, rg = () => +$('lqRg').value;
function reset() { L.cols = []; L.liq = null; L.bin = 0; stopWs(); startWs(); tick(); }
async function pollOB() {
  const d = await (await fetch(`${B}depth?symbol=${$('lqSym').value}&limit=500`)).json(); if (!d.bids) throw new Error(d.msg || 'respon tidak valid');
  const bid = +d.bids[0][0], ask = +d.asks[0][0], mid = (bid + ask) / 2; if (!L.bin) L.bin = nice(mid * rg() / 100 * 2 / 110); L.mid = mid;
  const m = new Map(), put = (a, s) => a.forEach(([p, q]) => { const k = Math.round(+p / L.bin); const o = m.get(k) || [0, 0]; o[s] += p * q; m.set(k, o); }); put(d.bids, 0); put(d.asks, 1);
  L.cols.push({ mid, m }); if (L.cols.length > 700) L.cols.shift(); L.last = { bid, ask }; drawOB(); st(`Live · mid ${mid.toFixed(2)} · ${L.cols.length} snapshot (2 dtk)`);
}
function drawOB() {
  const { c, w, h } = cv($('lqCv'), 440), A = 58, mid = L.mid, lo = mid * (1 - rg() / 100), hi = mid * (1 + rg() / 100), Y = p => (hi - p) / (hi - lo) * h, bh = Math.max(1.5, L.bin / (hi - lo) * h), n = L.cols.length, cw = (w - A) / 700;
  const vals = []; L.cols.slice(-40).forEach(k => k.m.forEach(v => vals.push(v[0] + v[1]))); const vm = pctl(vals, .97) || 1;
  c.fillStyle = ramp(0); c.fillRect(0, 0, w - A, h);
  L.cols.forEach((k, i) => { const x = (w - A) - (n - i) * cw; k.m.forEach((v, key) => { const t = (v[0] + v[1]) / vm; if (t < .06) return; c.fillStyle = ramp(t); c.fillRect(x, Y(key * L.bin) - bh / 2, cw + .6, bh); }); });
  c.strokeStyle = '#fff'; c.lineWidth = 1.3; c.beginPath(); L.cols.forEach((k, i) => { const x = (w - A) - (n - i) * cw + cw / 2; i ? c.lineTo(x, Y(k.mid)) : c.moveTo(x, Y(k.mid)); }); c.stroke();
  axis(c, w, h, lo, hi, A); const last = L.cols[n - 1]; if (!last) return; const rows = []; last.m.forEach((v, key) => rows.push({ p: key * L.bin, ask: v[1] > v[0], v: v[0] + v[1] }));
  const top = s => rows.filter(r => r.ask === s).sort((a, b) => b.v - a.v).slice(0, 4).map(r => `<tr><td class="${s ? 'neg' : 'pos'}">${s ? 'ASK' : 'BID'}</td><td>${r.p.toFixed(2)}</td><td>${M(r.v)}</td></tr>`).join('');
  $('lqTop').innerHTML = `<table class="xt"><tr><th>Sisi</th><th>Harga</th><th>Nilai (USDT)</th></tr>${top(true)}${top(false)}</table>`; $('lqPx').textContent = `mid ${mid.toFixed(2)}`;
  $('lqInfo').textContent = 'Terang = banyak order menunggu di level itu. Dinding yang menghilang saat harga mendekat sering berarti spoofing/order ditarik. Binance XAUUSDT = kontrak perpetual emas, harganya bisa berbeda tipis dari XAUUSD broker.';
}
function axis(c, w, h, lo, hi, A) { c.fillStyle = '#a7b6dc'; c.font = '10px sans-serif'; for (let i = 0; i <= 6; i++) { const p = hi - (hi - lo) * i / 6; c.fillText(p.toFixed(2), w - A + 6, Math.min(h - 3, Math.max(10, h * i / 6 + 3))); } }
async function loadLiq() { L.liq = await buildLiq(); drawLiq(); }
async function buildLiq() {
  const sym = $('lqSym').value, tf = $('lqTf').value, k = await (await fetch(`${B}klines?symbol=${sym}&interval=${tf}&limit=500`)).json(); if (!Array.isArray(k)) throw new Error(k.msg || 'klines gagal');
  const tiers = [[10, .15], [25, .3], [50, .3], [100, .25]], mm = .004, n = k.length, o = k.map(x => ({ h: +x[2], l: +x[3], c: +x[4], qv: +x[7], ls: +x[7] ? +x[10] / +x[7] : .5 }));
  const lo = Math.min(...o.map(x => x.l)) * .99, hi = Math.max(...o.map(x => x.h)) * 1.01, R = 150, g = new Float32Array(R * n), row = p => Math.floor((hi - p) / (hi - lo) * R);
  o.forEach((x, i) => { const ep = (x.h + x.l + x.c) / 3; tiers.forEach(([lv, wt]) => [[ep * (1 - 1 / lv + mm), x.qv * x.ls * wt, 0], [ep * (1 + 1 / lv - mm), x.qv * (1 - x.ls) * wt, 1]].forEach(([p, wv, sh]) => {
    let j = i + 1; while (j < n && (sh ? o[j].h < p : o[j].l > p)) j++; const r = row(p); if (r < 0 || r >= R) return; for (let t = i; t < j; t++) g[r * n + t] += wv; })); });
  return { g, R, n, lo, hi, o, sym };
}
function drawLiq() {
  const q = L.liq; if (!q) return; const { c, w, h } = cv($('lqCv'), 440), A = 58, cw = (w - A) / q.n, rh = h / q.R, v = []; for (let i = 0; i < q.g.length; i += 7) if (q.g[i] > 0) v.push(q.g[i]); const vm = pctl(v, .98) || 1;
  c.fillStyle = ramp(0); c.fillRect(0, 0, w - A, h); for (let r = 0; r < q.R; r++) for (let t = 0; t < q.n; t++) { const x = q.g[r * q.n + t]; if (x / vm < .05) continue; c.fillStyle = ramp(x / vm); c.fillRect(t * cw, r * rh, cw + .6, rh + .6); }
  const Y = p => (q.hi - p) / (q.hi - q.lo) * h; c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.beginPath(); q.o.forEach((x, i) => i ? c.lineTo(i * cw + cw / 2, Y(x.c)) : c.moveTo(cw / 2, Y(x.c))); c.stroke(); axis(c, w, h, q.lo, q.hi, A);
  const cur = q.o[q.n - 1].c, rows = []; for (let r = 0; r < q.R; r++) rows.push({ p: q.hi - (r + .5) / q.R * (q.hi - q.lo), v: q.g[r * q.n + q.n - 1] });
  const top = up => rows.filter(r => up ? r.p > cur : r.p <= cur).sort((a, b) => b.v - a.v).slice(0, 4).map(r => `<tr><td class="${up ? 'pos' : 'neg'}">${up ? 'Short liq ↑' : 'Long liq ↓'}</td><td>${r.p.toFixed(2)}</td><td>${(r.v / vm * 100).toFixed(0)}%</td></tr>`).join('');
  $('lqTop').innerHTML = `<table class="xt"><tr><th>Klaster</th><th>Harga</th><th>Intensitas</th></tr>${top(1)}${top(0)}</table>`; $('lqPx').textContent = `harga ${cur.toFixed(2)}`;
  $('lqInfo').textContent = 'ESTIMASI MODEL: volume tiap candle dianggap posisi baru (porsi long/short dari taker buy), dengan leverage 10/25/50/100x; level dihapus saat harga menyentuhnya. Pola mirip Coinglass, tetapi angkanya bukan data likuidasi resmi.'; st(`Model dimuat · ${q.n} candle`);
}
function startWs() { try { L.ws = new WebSocket(`wss://fstream.binance.com/ws/${$('lqSym').value.toLowerCase()}@forceOrder`); L.ws.onmessage = m => { const o = JSON.parse(m.data).o; if (!o) return; const v = +o.ap * +o.z, long = o.S === 'SELL'; L.tot[long ? 0 : 1] += v; L.ev.unshift({ t: new Date().toLocaleTimeString('id-ID'), long, p: +o.ap, v }); L.ev.length = Math.min(L.ev.length, 10);
  $('lqFeed').innerHTML = '<table class="xt">' + L.ev.map(e => `<tr><td>${e.t}</td><td class="${e.long ? 'neg' : 'pos'}">${e.long ? 'LONG liq' : 'SHORT liq'}</td><td>${e.p.toFixed(2)}</td><td>${M(e.v)}</td></tr>`).join('') + '</table>'; $('lqTot').textContent = `Long ${M(L.tot[0])} · Short ${M(L.tot[1])}`; }; } catch (e) { } }
function stopWs() { try { L.ws && L.ws.close(); } catch (e) { } L.ws = null; }
async function tick() { if (L.busy) return; L.busy = 1; try { L.mode === 'ob' ? await pollOB() : (L.liq && L.liq.sym === $('lqSym').value ? 0 : await loadLiq()); } catch (e) { st('Gagal: ' + e.message + ' (cek koneksi/blokir Binance, atau simbol tidak ada di Futures)'); } L.busy = 0; }
const setMode = m => { L.mode = m; $('lqOb').classList.toggle('on', m === 'ob'); $('lqLq').classList.toggle('on', m === 'liq'); $('lqTf').style.display = m === 'liq' ? '' : 'none'; $('lqRg').style.display = m === 'ob' ? '' : 'none'; L.liq = null; if (m === 'ob') L.cols.length = 0, L.bin = 0; tick(); };
$('lqOb').onclick = () => setMode('ob'); $('lqLq').onclick = () => setMode('liq'); $('lqSym').onchange = () => { L.cols = []; L.bin = 0; L.liq = null; L.ev = []; L.tot = [0, 0]; $('lqFeed').innerHTML = ''; stopWs(); startWs(); tick(); loadDv(); };
$('lqRg').onchange = () => { L.cols = []; L.bin = 0; tick(); }; $('lqTf').onchange = () => { L.liq = null; tick(); }; setMode('liq');
let was = false; setInterval(() => { const on = act('liq'); if (on && !was) { startWs(); tick(); loadDv(); L.mode === 'liq' && drawLiq(); } if (!on && was) stopWs(); was = on; if (on && L.mode === 'ob') tick(); }, 2000);

/* ---------- Menu: urutan & pemisah (tanpa label teks) ---------- */
(() => { const nav = document.querySelector('.nav'); if (!nav) return; const T = v => nav.querySelector(`.tab[data-view="${v}"]`);
  [['terminal', 'overview', 'control', 'positions', 'orders'], ['mtf', 'sig', 'liq', 'kl', 'qdom', 'share', 'news'], ['history', 'analytics', 'edge', 'journal', 'calendar', 'portfolio', 'challenge'], ['risk', 'compliance', 'wallet', 'accounts']]
    .forEach((g, i) => { if (i) nav.insertAdjacentHTML('beforeend', '<i class="navsep"></i>'); g.forEach(v => { const t = T(v); t && nav.appendChild(t); }); }); })();

/* ---------- Equity vs Balance: kurva dari history trade + equity live ---------- */
const EQ = { r: LS('ffx_eqr') || '1W', hx: null, a: null };
const sh = v => (v < 0 ? '-' : '') + '$' + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2 });
document.querySelectorAll('#eqRng button').forEach(b => { b.classList.toggle('on', b.dataset.r === EQ.r); b.onclick = () => { EQ.r = b.dataset.r; LS('ffx_eqr', EQ.r); document.querySelectorAll('#eqRng button').forEach(x => x.classList.toggle('on', x === b)); EQ.a && window.__FXEQ(EQ.a); }; });
const eqEl = $('equityChart');
eqEl.addEventListener('pointermove', e => { const r = eqEl.getBoundingClientRect(); EQ.hx = (e.clientX - r.left) / r.width; EQ.a && window.__FXEQ(EQ.a); });
eqEl.addEventListener('pointerleave', () => { EQ.hx = null; EQ.a && window.__FXEQ(EQ.a); });
window.__FXEQ = a => {
  EQ.a = a; const f = FX(), tm = f.tms, now = Date.now(), bal = +a.balance, eqn = +a.equity;
  const H = [...(f.history || [])].filter(t => +t.closeTime).sort((x, y) => x.closeTime - y.closeTime), tot = H.reduce((s, t) => s + (+t.netProfit || 0), 0);
  let cum = (isFinite(bal) ? bal : 0) - tot; const B = [{ t: H.length ? tm(H[0].closeTime) - 60000 : now - 36e5, b: cum }];
  H.forEach(t => { cum += +t.netProfit || 0; B.push({ t: tm(t.closeTime), b: cum, tr: t }); }); B.push({ t: now, b: isFinite(bal) ? bal : cum });
  const E = (f.curve || []).map(r => ({ t: tm(r.ts), e: +r.equity })).filter(p => p.t > 0 && isFinite(p.e)).sort((x, y) => x.t - y.t); if (isFinite(eqn)) E.push({ t: now, e: eqn });
  const span = { '1D': 864e5, '1W': 6048e5, '1M': 2592e6 }[EQ.r], t0 = span ? now - span : Math.min(B[0].t, E[0]?.t ?? Infinity), t1 = now;
  const bAt = t => { let v = B[0].b; for (const p of B) { if (p.t <= t) v = p.b; else break; } return v; };
  const Bp = [{ t: t0, b: bAt(t0) }, ...B.filter(p => p.t > t0)], Ep = E.filter(p => p.t >= t0), Tr = H.filter(t => tm(t.closeTime) >= t0);
  const w = Math.max(300, eqEl.clientWidth || 700), Ht = 336, pL = 54, pR = 12, X = t => pL + (t - t0) / Math.max(1, t1 - t0) * (w - pL - pR);
  const vs = Bp.map(p => p.b).concat(Ep.map(p => p.e)), vmin = Math.min(...vs), vmax = Math.max(...vs), pad = Math.max((vmax - vmin) * .08, 1), lo = vmin - pad, hi = vmax + pad, mT = w < 560 ? 38 : 20, mH = 168, Y = v => mT + (1 - (v - lo) / (hi - lo)) * mH;
  let s = `<svg viewBox="0 0 ${w} ${Ht}" width="100%" style="display:block">`;
  for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4; s += `<line x1="${pL}" x2="${w - pR}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" opacity=".6"/><text x="${pL - 5}" y="${Y(v) + 3}" fill="var(--faint)" font-size="9.5" text-anchor="end">${sh(v)}</text>`; }
  const dfmt = t => { const d = new Date(t); return EQ.r === '1D' ? d.toTimeString().slice(0, 5) : `${d.getDate()}/${d.getMonth() + 1}`; };
  for (let i = 0; i <= 4; i++) { const t = t0 + (t1 - t0) * i / 4; s += `<text x="${X(t)}" y="${Ht - 6}" fill="var(--faint)" font-size="9.5" text-anchor="${i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}">${dfmt(t)}</text>`; }
  let st = '', pb = Bp[0]; st += `${X(pb.t)},${Y(pb.b)}`; Bp.slice(1).forEach(p => { st += ` ${X(p.t)},${Y(pb.b)} ${X(p.t)},${Y(p.b)}`; pb = p; });
  s += `<polyline points="${st}" fill="none" stroke="var(--cyan)" stroke-width="1.8"/>`;
  if (Bp.length < 80) Bp.slice(1, -1).forEach(p => { s += `<circle cx="${X(p.t)}" cy="${Y(p.b)}" r="2.6" fill="${p.tr && +p.tr.netProfit < 0 ? 'var(--red)' : 'var(--green)'}"/>`; });
  if (Ep.length > 1) { const ln = Ep.map(p => `${X(p.t)},${Y(p.e)}`).join(' '); s += `<polygon points="${X(Ep[0].t)},${Y(lo)} ${ln} ${X(Ep[Ep.length - 1].t)},${Y(lo)}" fill="var(--gold)" opacity=".08"/><polyline points="${ln}" fill="none" stroke="var(--gold)" stroke-width="2.2"/>`; }
  else if (isFinite(eqn)) s += `<line x1="${X(Bp[Bp.length - 2]?.t ?? t0)}" y1="${Y(Bp[Bp.length - 2]?.b ?? bal)}" x2="${X(now)}" y2="${Y(eqn)}" stroke="var(--gold)" stroke-dasharray="4 4"/>`;
  if (isFinite(eqn)) s += `<circle cx="${X(now)}" cy="${Y(eqn)}" r="4.5" fill="var(--gold)"><animate attributeName="r" values="4;7;4" dur="1.6s" repeatCount="indefinite"/></circle>`;
  const fl = isFinite(eqn) && isFinite(bal) ? eqn - bal : 0;
  s += `<text x="${pL}" y="12" fill="var(--cyan)" font-size="10">● Balance (history) ${M(bal)}</text><text x="${w < 560 ? pL : pL + 190}" y="${w < 560 ? 28 : 12}" fill="var(--gold)" font-size="10">● Equity (live) ${M(eqn)}</text><text x="${w - pR}" y="${w < 560 ? 28 : 12}" fill="${fl >= 0 ? 'var(--green)' : 'var(--red)'}" font-size="10" text-anchor="end">Floating ${M(fl)}</text>`;
  const Mg = Bp.map(p => ({ t: p.t, v: p.b })).concat(Ep.map(p => ({ t: p.t, v: p.e }))).sort((x, y) => x.t - y.t); let pk = -Infinity, mdd = 0; const dd = Mg.map(p => { pk = Math.max(pk, p.v); const d = pk > 0 ? (pk - p.v) / pk * 100 : 0; mdd = Math.max(mdd, d); return { t: p.t, d }; });
  const dT = 206, dH = 46, DY = d => dT + Math.min(d, Math.max(mdd, .5)) / Math.max(mdd, .5) * dH;
  s += `<text x="${pL}" y="${dT - 3}" fill="var(--faint)" font-size="9.5">Drawdown dari puncak — maks ${mdd.toFixed(2)}%</text><line x1="${pL}" x2="${w - pR}" y1="${dT}" y2="${dT}" stroke="var(--line)"/><polygon points="${X(dd[0].t)},${dT} ${dd.map(p => `${X(p.t)},${DY(p.d)}`).join(' ')} ${X(dd[dd.length - 1].t)},${dT}" fill="var(--red)" opacity=".35"/>`;
  const bT = 276, bH = 22, mx = Math.max(1, ...Tr.map(t => Math.abs(+t.netProfit || 0))), bw = Math.max(1.5, Math.min(8, (w - pL - pR) / Math.max(1, Tr.length) * .7));
  s += `<text x="${pL}" y="${bT - 14}" fill="var(--faint)" font-size="9.5">P/L per trade (${Tr.length})</text><line x1="${pL}" x2="${w - pR}" y1="${bT}" y2="${bT}" stroke="var(--line)"/>`;
  Tr.forEach(t => { const v = +t.netProfit || 0, hh = Math.abs(v) / mx * bH; s += `<rect x="${X(tm(t.closeTime)) - bw / 2}" y="${v >= 0 ? bT - hh : bT}" width="${bw}" height="${Math.max(1, hh)}" fill="${v >= 0 ? 'var(--green)' : 'var(--red)'}" opacity=".85"/>`; });
  if (EQ.hx != null) { const hxp = Math.max(pL, Math.min(w - pR, EQ.hx * w)), th = t0 + (hxp - pL) / (w - pL - pR) * (t1 - t0); let eb = bAt(th), ee = null; for (const p of Ep) { if (p.t <= th) ee = p.e; else break; }
    const L2 = [new Date(th).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }), 'Balance ' + M(eb), ee != null ? 'Equity ' + M(ee) : null].filter(Boolean), bx = hxp > w * .6 ? hxp - 132 : hxp + 8;
    s += `<line x1="${hxp}" x2="${hxp}" y1="${mT}" y2="${bT + bH}" stroke="#fff" opacity=".35"/><rect x="${bx}" y="${mT + 4}" width="124" height="${8 + L2.length * 14}" rx="6" fill="#0d1428" stroke="var(--line2)"/>` + L2.map((x, i) => `<text x="${bx + 8}" y="${mT + 18 + i * 14}" fill="var(--text)" font-size="10.5">${x}</text>`).join(''); }
  eqEl.innerHTML = s + '</svg>';
};

/* ---------- #5 Derivatif Binance: funding, OI, taker ratio ---------- */
const FD = 'https://fapi.binance.com/futures/data/';
const jf = async u => { const d = await (await fetch(u)).json(); if (d && d.code && d.msg) throw new Error(d.msg); return d; };
const kp = (l, v, sub, c) => `<div class="kp"><small>${l}</small><b class="${c || ''}">${v}</b><div class="note" style="margin:2px 0 0">${sub || ''}</div></div>`;
const NA = 'n/a — tidak didukung untuk simbol ini';
function spark(el, a, col, ref) { const { c, w, h } = cv(el, 90); if (a.length < 2) return; const lo = Math.min(...a, ref ?? Infinity), hi = Math.max(...a, ref ?? -Infinity), sp = hi - lo || 1, Y = v => h - 8 - (v - lo) / sp * (h - 16);
  if (ref != null) { c.strokeStyle = 'rgba(167,182,220,.35)'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(0, Y(ref)); c.lineTo(w, Y(ref)); c.stroke(); c.setLineDash([]); }
  c.strokeStyle = col; c.lineWidth = 1.7; c.beginPath(); a.forEach((v, i) => { const x = i / (a.length - 1) * (w - 6) + 3; i ? c.lineTo(x, Y(v)) : c.moveTo(x, Y(v)); }); c.stroke();
  c.fillStyle = '#7384b4'; c.font = '9px sans-serif'; const f = v => Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 100 ? v.toFixed(0) : v.toFixed(2); c.fillText(f(hi), 4, 9); c.fillText(f(lo), 4, h - 1); }
async function loadDv() {
  const s = $('lqSym').value, [pi, oi, oh, tk] = await Promise.allSettled([jf(`${B}premiumIndex?symbol=${s}`), jf(`${B}openInterest?symbol=${s}`), jf(`${FD}openInterestHist?symbol=${s}&period=5m&limit=48`), jf(`${FD}takerlongshortRatio?symbol=${s}&period=5m&limit=48`)]);
  const k = []; let ok = 0;
  if (pi.status === 'fulfilled') { ok++; const p = pi.value, fr = +p.lastFundingRate * 100, prem = (+p.markPrice - +p.indexPrice) / +p.indexPrice * 100, mins = Math.max(0, Math.round((+p.nextFundingTime - Date.now()) / 6e4));
    k.push(kp('Funding rate', fr.toFixed(4) + '%', fr > 0 ? 'Long bayar short · long ramai' : fr < 0 ? 'Short bayar long · short ramai' : 'Netral', fr > 0 ? 'pos' : fr < 0 ? 'neg' : '')); k.push(kp('Berikutnya', `${Math.floor(mins / 60)}j ${mins % 60}m`, `Mark ${(+p.markPrice).toFixed(2)}`));
    k.push(kp('Premium mark vs index', prem.toFixed(3) + '%', 'Positif = kontrak lebih mahal dari spot', prem > 0 ? 'pos' : 'neg')); } else k.push(kp('Funding rate', 'n/a', NA));
  const mk = pi.status === 'fulfilled' ? +pi.value.markPrice : 0; let oiArr = [];
  if (oh.status === 'fulfilled' && Array.isArray(oh.value) && oh.value.length > 13) { oiArr = oh.value.map(x => +x.sumOpenInterestValue); const a = oiArr[oiArr.length - 1], b = oiArr[oiArr.length - 13], ch = (a - b) / b * 100; ok++;
    k.push(kp('Open interest', M(a), `${ch >= 0 ? '+' : ''}${ch.toFixed(2)}% dalam 1 jam`, ch >= 0 ? 'pos' : 'neg')); }
  else if (oi.status === 'fulfilled') { ok++; k.push(kp('Open interest', M(+oi.value.openInterest * mk), 'Riwayat tidak tersedia')); } else k.push(kp('Open interest', 'n/a', NA));
  let tkArr = [];
  if (tk.status === 'fulfilled' && Array.isArray(tk.value) && tk.value.length > 12) { tkArr = tk.value.map(x => +x.buySellRatio); const now = tkArr[tkArr.length - 1], avg = tkArr.slice(-12).reduce((a, b) => a + b, 0) / 12; ok++;
    k.push(kp('Taker buy/sell', now.toFixed(2), `Rata-rata 1 jam ${avg.toFixed(2)} · ${avg > 1.1 ? 'pembeli agresif' : avg < .9 ? 'penjual agresif' : 'seimbang'}`, now > 1 ? 'pos' : 'neg')); } else k.push(kp('Taker buy/sell', 'n/a', NA));
  $('dvKpi').innerHTML = k.join(''); spark($('dvOi'), oiArr, '#35e0ff'); spark($('dvTk'), tkArr, '#ffc94a', 1);
  $('dvSt').textContent = ok ? `diperbarui ${new Date().toLocaleTimeString('id-ID')}` : 'gagal memuat (cek koneksi atau simbol)';
}

/* ---------- #6 Alert level likuiditas ---------- */
const S = Object.assign({ on: 0, dist: .15, wall: 1, liq: 1, snd: 1, kl: 0, man: [] }, LS('ffx_al') || {}), AL = { fired: {}, log: LS('ffx_allog') || [], liq: null, liqT: 0, busy: 0, ctx: null };
const saveS = () => LS('ffx_al', S);
function paintAl() { $('alTog').textContent = S.on ? '🔕 Matikan' : '🔔 Aktifkan'; $('alTog').classList.toggle('on', !!S.on); $('alDist').value = S.dist; $('alWall').checked = !!S.wall; $('alLiq').checked = !!S.liq; $('alSnd').checked = !!S.snd; $('alKl').checked = !!S.kl; if (!S.on) $('alSt').textContent = 'Mati';
  $('alMan').innerHTML = S.man.map((p, i) => `<span class="btn ghost" style="cursor:pointer" data-i="${i}" title="klik untuk hapus">${p} ✕</span>`).join(' ');
  $('alLog').innerHTML = AL.log.length ? '<table class="xt">' + AL.log.map(e => `<tr><td>${esc(e.t)}</td><td>${esc(e.m)}</td></tr>`).join('') + '</table>' : '<div class="note">Belum ada alert.</div>'; }
const beep = () => { try { const c = AL.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.value = .08; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + .25); } catch (e) { } };
function fire(m) { FX().toast('🔔 ' + m); AL.log.unshift({ t: new Date().toLocaleTimeString('id-ID'), m }); AL.log.length = Math.min(AL.log.length, 25); LS('ffx_allog', AL.log); paintAl();
  try { if (window.Notification && Notification.permission === 'granted') new Notification('Golden Break Liquidity', { body: m }); } catch (e) { } if (S.snd) beep(); }
$('alTog').onclick = () => { S.on = S.on ? 0 : 1; saveS(); if (S.on) { try { AL.ctx = AL.ctx || new (window.AudioContext || window.webkitAudioContext)(); AL.ctx.resume(); } catch (e) { } try { window.Notification && Notification.permission === 'default' && Notification.requestPermission(); } catch (e) { } alTick(); } paintAl(); };
$('alDist').onchange = e => { S.dist = Math.max(.01, +e.target.value || .15); saveS(); }; [['alWall', 'wall'], ['alLiq', 'liq'], ['alSnd', 'snd'], ['alKl', 'kl']].forEach(([id, k]) => $(id).onchange = e => { S[k] = e.target.checked ? 1 : 0; saveS(); });
$('alAdd').onclick = () => { const p = +$('alPx').value; if (p > 0) { S.man.push(p); saveS(); $('alPx').value = ''; paintAl(); } }; $('alMan').onclick = e => { const i = e.target.dataset.i; if (i != null) { S.man.splice(+i, 1); saveS(); paintAl(); } };
function wall(arr, mid) { const w = mid * .0005, m = new Map(); arr.forEach(([p, q]) => { const k = Math.round(+p / w); m.set(k, (m.get(k) || 0) + p * q); }); const v = [...m.entries()]; if (v.length < 8) return null; const avg = v.reduce((s, x) => s + x[1], 0) / v.length, b = v.sort((x, y) => y[1] - x[1])[0]; return b[1] >= 3 * avg ? { k: b[0], p: b[0] * w, v: b[1] } : null; }
function liqTop(q) { const v = []; for (let i = 0; i < q.g.length; i += 7) if (q.g[i] > 0) v.push(q.g[i]); const vm = pctl(v, .98) || 1, cur = q.o[q.n - 1].c, rows = [];
  for (let r = 0; r < q.R; r++) rows.push({ p: q.hi - (r + .5) / q.R * (q.hi - q.lo), s: q.g[r * q.n + q.n - 1] / vm }); const top = up => rows.filter(r => (up ? r.p > cur : r.p <= cur) && r.s >= .6).sort((a, b) => b.s - a.s).slice(0, 3); return { up: top(1), dn: top(0), step: (q.hi - q.lo) / q.R }; }
async function alTick() {
  if (!S.on || AL.busy) return; AL.busy = 1;
  try { const sym = $('lqSym').value, d = await jf(`${B}depth?symbol=${sym}&limit=500`), mid = (+d.bids[0][0] + +d.asks[0][0]) / 2, lv = [];
    if (S.wall) { const b = wall(d.bids, mid), a = wall(d.asks, mid); b && lv.push({ k: 'wb' + b.k, p: b.p, t: `Dinding BID ${M(b.v)} @` }); a && lv.push({ k: 'wa' + a.k, p: a.p, t: `Dinding ASK ${M(a.v)} @` }); }
    if (S.liq) { if (!AL.liq || AL.liq.sym !== sym || Date.now() - AL.liqT > 3e5) { AL.liq = await buildLiq(); AL.liqT = Date.now(); } const c = liqTop(AL.liq); c.up.forEach(r => lv.push({ k: 'lu' + Math.round(r.p / (mid * .0015)), p: r.p, t: 'Klaster SHORT-liq (di atas) @' })); c.dn.forEach(r => lv.push({ k: 'ld' + Math.round(r.p / (mid * .0015)), p: r.p, t: 'Klaster LONG-liq (di bawah) @' })); }
    S.man.forEach(p => lv.push({ k: 'm' + p, p, t: 'Level manual @' }));
    if (S.kl && KL.sym === sym) KL.z.filter(z => z.s >= 5).forEach(z => lv.push({ k: 'kz' + Math.round(z.c / (mid * .0015)), p: z.c, t: `Zona konfluensi skor ${z.s.toFixed(1)} (${z.m.slice(0, 3).join(', ')}) @` }));
    lv.forEach(x => { const ds = Math.abs(mid - x.p) / mid * 100; if (ds <= S.dist && (!AL.fired[x.k] || Date.now() - AL.fired[x.k] > 9e5)) { AL.fired[x.k] = Date.now(); fire(`${sym}: ${x.t} ${x.p.toFixed(2)} — jarak ${ds.toFixed(2)}%, harga ${mid.toFixed(2)}`); } });
    $('alSt').textContent = `Aktif · harga ${mid.toFixed(2)} · ${lv.length} level dipantau`; } catch (e) { $('alSt').textContent = 'Error: ' + e.message; }
  AL.busy = 0; }
paintAl(); setInterval(alTick, 6000); if (S.on) setTimeout(alTick, 1500);
let dvN = 0; setInterval(() => { if (act('liq') && ++dvN % 15 === 0) loadDv(); }, 2000);

/* ---------- Key Levels: level acuan "institusional" (proxy, hitung dari harga Binance) ---------- */
const KL = { lv: [], z: [], px: 0, ws: null, busy: 0, was: 0 };
const KCOL = { open: '#35e0ff', pv: '#ffc94a', vwap: '#a98bff', ses: '#5aa8ff', vp: '#ff9d2e', rd: 'rgba(167,182,220,.7)', fvgU: '#2df5a3', fvgD: '#ff4b6e', obU: '#2df5a3', obD: '#ff4b6e' };
function klCompute(D, W, Mo, Q, H) {
  const px = Q[Q.length - 1].c, lv = [], add = (p, type, label, w, hi) => lv.push({ p, hi: hi ?? p, type, label, w }), ds = D[D.length - 1].t;
  if (D.length > 1) { const p = D[D.length - 2]; add(p.h, 'pv', 'PDH', 3); add(p.l, 'pv', 'PDL', 3); add(p.c, 'pv', 'PDC', 1.2); } add(D[D.length - 1].o, 'open', 'Daily Open', 3);
  if (W.length > 1) { const p = W[W.length - 2]; add(p.h, 'pv', 'PWH', 4); add(p.l, 'pv', 'PWL', 4); } add(W[W.length - 1].o, 'open', 'Weekly Open', 3);
  if (Mo.length > 1) { const p = Mo[Mo.length - 2]; add(p.h, 'pv', 'PMH', 4); add(p.l, 'pv', 'PML', 4); } add(Mo[Mo.length - 1].o, 'open', 'Monthly Open', 3);
  const vw = t0 => { const x = Q.filter(k => k.t >= t0); let a = 0, b = 0; x.forEach(k => { a += (k.h + k.l + k.c) / 3 * k.v; b += k.v; }); return b ? a / b : null; };
  const vd = vw(ds), vwk = vw(W[W.length - 1].t); vd && add(vd, 'vwap', 'VWAP harian', 2); vwk && add(vwk, 'vwap', 'VWAP mingguan', 2.2);
  const ses = (a, b) => { const x = Q.filter(k => k.t >= a && k.t < b); return x.length ? { h: Math.max(...x.map(k => k.h)), l: Math.min(...x.map(k => k.l)) } : null; };
  [[0, 7, 'Asia'], [7, 13, 'London'], [13, 21, 'NY']].forEach(([a, b, n]) => [[ds, 'hari ini', 2], [ds - 864e5, 'kemarin', 1.4]].forEach(([base, lab, wt]) => { const s = ses(base + a * 36e5, base + b * 36e5); if (s) { add(s.h, 'ses', `${n} H ${lab}`, wt); add(s.l, 'ses', `${n} L ${lab}`, wt); } }));
  const R = Q.slice(-96), bs = nice(px * .00025), vp = new Map(); let tv = 0;
  R.forEach(k => { const a = Math.floor(k.l / bs), b = Math.floor(k.h / bs), n = b - a + 1; for (let i = a; i <= b; i++) vp.set(i, (vp.get(i) || 0) + k.v / n); tv += k.v; });
  const keys = [...vp.keys()]; if (keys.length) { let poc = keys[0]; keys.forEach(i => { if (vp.get(i) > vp.get(poc)) poc = i; }); let lo = poc, hi = poc, acc = vp.get(poc);
    while (acc < .7 * tv && (vp.has(lo - 1) || vp.has(hi + 1))) { const dn = vp.get(lo - 1) || 0, up = vp.get(hi + 1) || 0; if (up >= dn) { hi++; acc += up; } else { lo--; acc += dn; } }
    add((poc + .5) * bs, 'vp', 'POC 24j', 3); add((hi + 1) * bs, 'vp', 'VAH 24j', 2); add(lo * bs, 'vp', 'VAL 24j', 2); }
  for (let p = Math.ceil(px * .98 / 25) * 25; p <= px * 1.02; p += 25) add(p, 'rd', p % 100 === 0 ? `$${p} (100)` : p % 50 === 0 ? `$${p} (50)` : `$${p} (25)`, p % 100 === 0 ? 2.2 : p % 50 === 0 ? 1.6 : 1);
  const dist = z => px < z.lo ? z.lo - px : px > z.hi ? px - z.hi : 0, pick = (a, up) => a.filter(z => z.up === up && z.hi >= px * .975 && z.lo <= px * 1.025).sort((x, y) => dist(x) - dist(y)).slice(0, up ? 4 : 4);
  const fv = []; for (let i = 2; i < H.length; i++) { const a = H[i - 2], c = H[i];
    if (c.l > a.h && c.l - a.h >= px * .0004) { let m = 0; for (let j = i + 1; j < H.length; j++) if (H[j].l <= a.h) { m = 1; break; } if (!m) fv.push({ lo: a.h, hi: c.l, up: 1 }); }
    if (c.h < a.l && a.l - c.h >= px * .0004) { let m = 0; for (let j = i + 1; j < H.length; j++) if (H[j].h >= a.l) { m = 1; break; } if (!m) fv.push({ lo: c.h, hi: a.l, up: 0 }); } }
  [1, 0].forEach(u => pick(fv, u).forEach(z => add(z.lo, u ? 'fvgU' : 'fvgD', u ? 'FVG ▲ H1' : 'FVG ▼ H1', 1.6, z.hi)));
  const ob = []; for (let i = 21; i < H.length; i++) { const k = H[i], body = Math.abs(k.c - k.o); let av = 0; for (let j = i - 20; j < i; j++) av += Math.abs(H[j].c - H[j].o); av /= 20; if (body < 1.8 * av || body < px * .0012) continue; const up = k.c > k.o;
    for (let j = i - 1; j >= Math.max(0, i - 5); j--) { const o = H[j]; if (up ? o.c < o.o : o.c > o.o) { const lo = Math.min(o.o, o.c), hi = Math.max(o.o, o.c); let m = 0; for (let t = i + 1; t < H.length; t++) if (up ? H[t].l <= hi : H[t].h >= lo) { m = 1; break; } if (!m) ob.push({ lo, hi, up: up ? 1 : 0 }); break; } } }
  [1, 0].forEach(u => pick(ob, u).slice(0, 3).forEach(z => add(z.lo, u ? 'obU' : 'obD', u ? 'OB ▲ demand H1' : 'OB ▼ supply H1', 2.4, z.hi)));
  const tol = px * .0005, S2 = lv.map(x => ({ ...x, c: (x.p + x.hi) / 2 })).sort((a, b) => a.c - b.c), g = [];
  S2.forEach(x => { const G = g[g.length - 1]; if (G && x.c - G.last <= tol) { G.m.push(x); G.last = x.c; } else g.push({ m: [x], last: x.c }); });
  const z = g.map(G => { const s = G.m.reduce((a, x) => a + x.w, 0); return { lo: Math.min(...G.m.map(x => x.p)), hi: Math.max(...G.m.map(x => x.hi)), c: G.m.reduce((a, x) => a + x.c * x.w, 0) / s, s, m: G.m.map(x => x.label) }; }).filter(q => q.s >= 3);
  return { lv, z, px };
}
async function loadKl() {
  if (KL.busy) return; KL.busy = 1; const sym = $('klSym').value, q = (i, n) => jf(`${B}klines?symbol=${sym}&interval=${i}&limit=${n}`), P = k => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] });
  try { const [d, w, mo, m15, h1] = await Promise.all([q('1d', 3), q('1w', 3), q('1M', 3), q('15m', 500), q('1h', 300)]); const r = klCompute(d.map(P), w.map(P), mo.map(P), m15.map(P), h1.map(P)); KL.lv = r.lv; KL.z = r.z; KL.px = KL.live || r.px; KL.sym = sym; KL.t = Date.now(); $('klSt').textContent = `level dihitung ${new Date().toLocaleTimeString('id-ID')} · ${r.lv.length} level · ${r.z.length} zona`; drawKl(); }
  catch (e) { $('klSt').textContent = 'Gagal: ' + e.message; } KL.busy = 0; }
function drawKl() {
  const { c, w, h } = cv($('klCv'), 560), px = KL.px; if (!px || !KL.lv.length) return; const lo = px * .985, hi = px * 1.015, Y = p => (hi - p) / (hi - lo) * h, pL = 58, pR = Math.round(Math.min(240, Math.max(130, w * .32))), W2 = w - pR;
  c.font = '10px sans-serif'; c.fillStyle = '#7384b4'; for (let i = 0; i <= 6; i++) { const p = hi - (hi - lo) * i / 6; c.fillText(p.toFixed(1), 4, Math.min(h - 3, Math.max(10, Y(p) + 3))); c.strokeStyle = 'rgba(130,165,255,.08)'; c.beginPath(); c.moveTo(pL, Y(p)); c.lineTo(W2, Y(p)); c.stroke(); }
  KL.z.filter(z => z.hi >= lo && z.lo <= hi).forEach(z => { const y1 = Y(Math.max(z.hi, z.c + px * .0002)), y2 = Y(Math.min(z.lo, z.c - px * .0002)); c.fillStyle = `rgba(255,201,74,${Math.min(.28, .05 + z.s / 60)})`; c.fillRect(pL, y1, W2 - pL, Math.max(3, y2 - y1)); c.fillStyle = '#ffc94a'; c.fillText('★' + z.s.toFixed(1), pL + 4, y1 + 10); });
  KL.lv.filter(x => x.p >= lo && x.hi <= hi + 1e-9 || x.hi >= lo && x.p <= hi).forEach(x => { const col = KCOL[x.type]; if (x.hi > x.p) { c.fillStyle = col; c.globalAlpha = .22; c.fillRect(pL, Y(x.hi), W2 - pL, Math.max(2, Y(x.p) - Y(x.hi))); c.globalAlpha = 1; } else { c.strokeStyle = col; c.globalAlpha = x.type === 'rd' ? .45 : .9; c.setLineDash(x.type === 'rd' ? [3, 4] : []); c.beginPath(); c.moveTo(pL, Y(x.p)); c.lineTo(W2, Y(x.p)); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; } });
  const L2 = KL.lv.filter(x => (x.p + x.hi) / 2 >= lo && (x.p + x.hi) / 2 <= hi).sort((a, b) => b.p - a.p); let prev = -99;
  L2.forEach(x => { const y0 = Y((x.p + x.hi) / 2), y = Math.max(y0, prev + 11); prev = y; if (y > h - 2) return; c.strokeStyle = 'rgba(167,182,220,.2)'; c.beginPath(); c.moveTo(W2, y0); c.lineTo(W2 + 8, y); c.stroke(); c.fillStyle = KCOL[x.type]; let tx = `${x.label} ${x.hi > x.p ? x.p.toFixed(1) + '–' + x.hi.toFixed(1) : x.p.toFixed(1)}`; while (tx.length > 6 && c.measureText(tx).width > pR - 14) tx = tx.slice(0, -2); c.fillText(tx, W2 + 10, y + 3); });
  c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(pL, Y(px)); c.lineTo(W2, Y(px)); c.stroke(); c.lineWidth = 1; c.fillStyle = '#fff'; c.fillRect(0, Y(px) - 8, pL - 4, 16); c.fillStyle = '#04060d'; c.font = 'bold 10px sans-serif'; c.fillText(px.toFixed(2), 3, Y(px) + 4);
  const dst = z => z.c - px, rows = a => a.map(z => `<tr><td class="${dst(z) > 0 ? 'neg' : 'pos'}">${dst(z) > 0 ? '▲ resisten' : '▼ support'}</td><td class="mono">${z.lo.toFixed(2)}${z.hi - z.lo > .01 ? '–' + z.hi.toFixed(2) : ''}</td><td><b>${z.s.toFixed(1)}</b> ${z.s >= 8 ? 'kuat' : z.s >= 5 ? 'sedang' : 'ringan'}</td><td class="mono">${Math.abs(dst(z)).toFixed(2)} (${(Math.abs(dst(z)) / px * 100).toFixed(2)}%)</td><td>${esc(z.m.join(' · '))}</td></tr>`).join('');
  const up = KL.z.filter(z => z.c > px).sort((a, b) => a.c - b.c).slice(0, 5).reverse(), dn = KL.z.filter(z => z.c <= px).sort((a, b) => b.c - a.c).slice(0, 5);
  $('klTbl').innerHTML = `<table class="xt"><tr><th>Posisi</th><th>Zona</th><th>Skor</th><th>Jarak</th><th>Level yang bertumpuk</th></tr>${rows(up)}${rows(dn)}</table>`; $('klPx').textContent = `harga ${px.toFixed(2)}`;
}
function startKlWs() { try { KL.ws = new WebSocket(`wss://fstream.binance.com/ws/${$('klSym').value.toLowerCase()}@markPrice@1s`); KL.ws.onmessage = m => { const p = +JSON.parse(m.data).p; if (p > 0) { KL.live = p; KL.px = p; drawKl(); } }; } catch (e) { } }
function stopKlWs() { try { KL.ws && KL.ws.close(); } catch (e) { } KL.ws = null; KL.live = 0; }
$('klSym').onchange = () => { KL.lv = []; KL.z = []; stopKlWs(); startKlWs(); loadKl(); };
let kn = 0; setInterval(() => { const on = act('kl'); if (on && !KL.was) { startKlWs(); loadKl(); } if (!on && KL.was) stopKlWs(); KL.was = on; if ((on || S.kl) && ++kn % 30 === 0) loadKl(); }, 2000); if (S.kl) setTimeout(loadKl, 2500);

/* ---------- Compliance Auditor (realtime dari catatan EA) ---------- */
let nws = [], nAcc = null, nUn = null;
function watchNews() { }
const CP = { prev: {}, acc: null, S: null }, CPL = [['hold', 'Durasi min. (detik)'], ['pct', 'Batas trade cepat (%)'], ['lot', 'Lot maks (× median)'], ['rep', 'Lonjakan lot setelah loss (×)'], ['nw', 'Jendela news (± menit)'], ['risk', 'Batas risiko terbuka (%)']];
function cpSet() { const f = FX(); if (CP.acc !== f.accountId) { CP.acc = f.accountId; CP.prev = {}; CP.S = Object.assign({ hold: 60, pct: 20, lot: 3, rep: 1.5, nw: 3, risk: 3 }, LS('ffx_cs_' + CP.acc) || {});
  $('cpIn').innerHTML = CPL.map(([k, l]) => `<label>${l}<input class="xin" type="number" step="any" data-k="${k}" value="${CP.S[k]}"></label>`).join(''); $('cpName').value = LS('ffx_cname') || (f.account && f.account.name) || ''; } return CP.S; }
$('cpIn').addEventListener('change', e => { const k = e.target.dataset.k; if (!k) return; CP.S[k] = +e.target.value; LS('ffx_cs_' + CP.acc, CP.S); cpTick(); });
$('cpName').onchange = e => { LS('ffx_cname', e.target.value.trim()); };
const dirOf = t => /sell/i.test(String(t.type)) ? 'S' : 'B', durOf = t => Number.isFinite(+t.durationSec) && t.durationSec !== '' && t.durationSec != null ? +t.durationSec : (t.closeTime - t.openTime);
function cpEval() {
  const f = FX(), a = f.account; if (!a) return null; nws = window.__NEWS ? window.__NEWS() : []; const S = cpSet(), POS = a.positions || [], C = [], now = Date.now(), tk = t => '#' + t.ticket;
  const H = [...(f.history || [])].filter(t => +t.closeTime && +t.openTime).sort((x, y) => x.openTime - y.openTime);
  const add = (id, name, st, txt, ev) => C.push({ id, name, st, txt, ev: ev || [] });
  const sc = H.filter(t => durOf(t) < S.hold), pc = H.length ? sc.length / H.length * 100 : 0;
  add('hold', `Durasi trade ≥ ${S.hold} dtk`, !sc.length ? 'ok' : pc > S.pct ? 'fail' : 'warn', sc.length ? `${sc.length}/${H.length} trade (${pc.toFixed(0)}%) ditutup lebih cepat` : 'Tidak ada trade terlalu cepat', sc.slice(-6).map(t => `${tk(t)} ${durOf(t)}s`));
  const med = pctl(H.map(t => +t.volume), .5), big = H.filter(t => med > 0 && +t.volume > S.lot * med);
  add('lot', `Konsistensi lot (≤ ${S.lot}× median)`, !big.length ? 'ok' : big.length > 3 ? 'fail' : 'warn', big.length ? `${big.length} trade melebihi (median ${med.toFixed(2)} lot)` : `Lot konsisten (median ${med.toFixed(2)})`, big.slice(-6).map(t => `${tk(t)} ${(+t.volume).toFixed(2)} lot`));
  const byC = [...H].sort((x, y) => x.closeTime - y.closeTime); let run = 0, mx = 0, ev = []; byC.forEach((t, i) => { const p = byC[i - 1]; if (p && +p.netProfit < 0 && +t.volume >= S.rep * +p.volume) { run++; ev.push(`${tk(t)} ${(+p.volume).toFixed(2)}→${(+t.volume).toFixed(2)}`); mx = Math.max(mx, run); } else run = 0; });
  add('mart', 'Tanpa martingale / lot naik setelah loss', mx >= 3 ? 'fail' : ev.length >= 2 ? 'warn' : 'ok', ev.length ? `${ev.length} kali lot naik ≥${S.rep}× setelah loss (beruntun maks ${mx})` : 'Tidak terdeteksi', ev.slice(-5));
  const R = H.slice(-300), hd = []; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length && R[j].openTime < R[i].closeTime; j++) if (R[i].symbol === R[j].symbol && dirOf(R[i]) !== dirOf(R[j])) hd.push(`${tk(R[i])}↔${tk(R[j])}`);
  const liveH = [...new Set(POS.map(p => p.symbol))].filter(s => POS.some(p => p.symbol === s && dirOf(p) === 'B') && POS.some(p => p.symbol === s && dirOf(p) === 'S'));
  add('hedge', 'Tanpa hedging (buy & sell bersamaan)', liveH.length ? 'fail' : hd.length ? 'warn' : 'ok', liveH.length ? `Posisi buy & sell terbuka bersamaan: ${liveH.join(', ')}` : hd.length ? `${hd.length} pasang trade berlawanan saling tumpang tindih` : 'Tidak terdeteksi', hd.slice(-5));
  const hi = nws.filter(n => /high/i.test(n.impact)).map(n => n.time && n.time.toMillis ? n.time.toMillis() : +n.time).filter(Boolean), w = S.nw * 6e4;
  const nt = hi.length ? H.filter(t => hi.some(x => Math.abs(t.openTime * 1000 - x) <= w || Math.abs(t.closeTime * 1000 - x) <= w)) : [];
  add('news', `Tidak trading ±${S.nw} mnt dari news high-impact`, !hi.length ? 'na' : !nt.length ? 'ok' : nt.length > 2 ? 'fail' : 'warn', !hi.length ? 'Belum ada event high-impact di tab News' : nt.length ? `${nt.length} trade di sekitar news` : `${hi.length} event dicek, bersih`, nt.slice(-5).map(tk));
  const pr = LS('ffx_p_' + CP.acc) || {}, net = H.reduce((s, t) => s + (+t.netProfit || 0), 0), st0 = +pr.start || Math.round(+a.startingBalance || (+a.balance - net)) || 0, ddp = +pr.dd || 5, tot = +pr.tot || 10, eq = +a.equity || +a.balance || 0, flo = eq - (+a.balance || eq);
  const today = new Date().toISOString().slice(0, 10), dk = t => new Date(t.closeTime * 1000).toISOString().slice(0, 10), dl = st0 * ddp / 100, dpl = H.filter(t => dk(t) === today).reduce((s, t) => s + (+t.netProfit || 0), 0) + flo, du = Math.max(0, -dpl);
  add('dloss', `Daily loss ≤ ${ddp}%`, !st0 ? 'na' : du >= dl ? 'fail' : du >= .7 * dl ? 'warn' : 'ok', st0 ? `Terpakai ${(du / st0 * 100).toFixed(2)}% dari ${ddp}%${pr.dd ? '' : ' (default, atur di tab Challenge)'}` : 'Modal awal belum diketahui');
  const tl = st0 * tot / 100, tu = Math.max(0, st0 - eq); add('tloss', `Total loss ≤ ${tot}%`, !st0 ? 'na' : tu >= tl ? 'fail' : tu >= .7 * tl ? 'warn' : 'ok', st0 ? `Drawdown dari modal ${(tu / st0 * 100).toFixed(2)}% dari ${tot}%` : 'Modal awal belum diketahui');
  const ns = POS.filter(p => !(+p.sl > 0)); add('sl', 'Semua posisi memakai Stop Loss', !POS.length ? 'ok' : ns.length ? 'fail' : 'ok', !POS.length ? 'Tidak ada posisi terbuka' : ns.length ? `${ns.length} posisi tanpa SL` : `${POS.length} posisi terlindungi SL`, ns.map(p => '#' + p.ticket));
  const d = new Date(), wk = POS.length && (d.getUTCDay() === 5 && d.getUTCHours() >= 20 || d.getUTCDay() === 6 || d.getUTCDay() === 0 && d.getUTCHours() < 22);
  add('wknd', 'Tidak menahan posisi saat akhir pekan', wk ? 'warn' : 'ok', wk ? `${POS.length} posisi masih terbuka menjelang/saat pasar tutup (risiko gap)` : 'Aman');
  const rk = POS.reduce((s, p) => s + (+p.riskPct || 0), 0); add('risk', `Risiko terbuka ≤ ${S.risk}%`, rk > S.risk ? 'fail' : rk > .7 * S.risk ? 'warn' : 'ok', `${rk.toFixed(2)}% dari modal (${POS.length} posisi)`);
  const days = {}; H.forEach(t => { const k = dk(t); days[k] = (days[k] || 0) + (+t.netProfit || 0); }); const best = Math.max(0, ...Object.values(days)), cons = +pr.cons || 30, share = net > 0 ? best / net * 100 : 0;
  add('cons', `Konsistensi: hari terbaik ≤ ${cons}% profit`, net <= 0 ? 'na' : share > cons ? 'fail' : share > .8 * cons ? 'warn' : 'ok', net > 0 ? `Hari terbaik = ${share.toFixed(0)}% dari total profit` : 'Belum ada profit bersih');
  const act2 = C.filter(x => x.st !== 'na'), fails = act2.filter(x => x.st === 'fail').length, warns = act2.filter(x => x.st === 'warn').length, score = Math.max(0, 100 - fails * 14 - warns * 5);
  return { checks: C, n: act2.length, fails, warns, pass: act2.length - fails - warns, score, trades: H.length, first: H[0] ? H[0].openTime : null, status: fails ? 'NOT COMPLIANT' : warns ? 'COMPLIANT · WITH NOTES' : 'FULLY COMPLIANT' };
}
const SY = { ok: ['✓', 'pos'], warn: ['!', 'amber'], fail: ['✗', 'neg'], na: ['–', ''] };
function renderCp(R) {
  const a = FX().account, age = a.updatedAt && a.updatedAt.toMillis ? Math.round((Date.now() - a.updatedAt.toMillis()) / 1000) + ' dtk lalu' : 'live';
  $('cpHead').innerHTML = kp('Skor kepatuhan', `${R.score}/100`, 'dihitung realtime', R.fails ? 'neg' : R.warns ? 'amber' : 'pos') + kp('Status', R.status, `snapshot EA: ${age}`, R.fails ? 'neg' : R.warns ? 'amber' : 'pos') + kp('Lulus', `${R.pass}/${R.n}`, `${R.warns} catatan · ${R.fails} pelanggaran`) + kp('Trade diaudit', R.trades, `${(FX().history || []).length} trade diterima dashboard dari Firestore`);
  $('cpTbl').innerHTML = '<table class="xt"><tr><th></th><th>Aturan</th><th>Hasil</th><th>Bukti</th></tr>' + R.checks.map(x => `<tr><td class="${SY[x.st][1]}"><b>${SY[x.st][0]}</b></td><td>${esc(x.name)}</td><td>${esc(x.txt)}</td><td class="note" style="margin:0">${esc(x.ev.join(' · '))}</td></tr>`).join('') + '</table>'; }
function cpTick() { const R = cpEval(); if (!R) return; R.checks.forEach(x => { const p = CP.prev[x.id]; if (p && p !== 'fail' && x.st === 'fail') FX().toast('🚨 Compliance: ' + x.name + ' — ' + x.txt); CP.prev[x.id] = x.st; }); if (act('compliance')) renderCp(R); }

/* ---------- Sertifikat PNG ---------- */
const fl = document.createElement('link'); fl.rel = 'stylesheet'; fl.href = 'https://fonts.googleapis.com/css2?family=Mrs+Saint+Delafield&family=Cormorant+Garamond:ital,wght@0,500;0,700;1,500&display=swap'; document.head.appendChild(fl);
const loadFonts = () => Promise.all(['120px "Mrs Saint Delafield"', '700 40px "Cormorant Garamond"', 'italic 500 26px "Cormorant Garamond"'].map(x => document.fonts.load(x))).catch(() => { });
const wib = (d = new Date()) => d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB';
async function drawCert() {
  await loadFonts(); const R = cpEval(); if (!R) return null; const a = FX().account, W = 1600, Ht = 1200, k = document.createElement('canvas'); k.width = W; k.height = Ht; const c = k.getContext('2d'), NAVY = '#0b1633', GOLD = '#a67c1f', INK = '#2b3550', ok = !R.fails, SER = '"Cormorant Garamond",Georgia,serif';
  let g = c.createLinearGradient(0, 0, W, Ht); g.addColorStop(0, '#fffef9'); g.addColorStop(1, '#f3ecd9'); c.fillStyle = g; c.fillRect(0, 0, W, Ht);
  const gg = c.createLinearGradient(0, 0, W, 0); gg.addColorStop(0, '#8a6420'); gg.addColorStop(.5, '#e6c25a'); gg.addColorStop(1, '#8a6420');
  c.strokeStyle = NAVY; c.lineWidth = 8; c.strokeRect(26, 26, W - 52, Ht - 52); c.strokeStyle = gg; c.lineWidth = 3; c.strokeRect(46, 46, W - 92, Ht - 92); c.lineWidth = 1; c.strokeRect(58, 58, W - 116, Ht - 116);
  const T = (s, x, y, font, col, al, ls) => { c.font = font; c.fillStyle = col; c.textAlign = al || 'center'; try { c.letterSpacing = (ls || 0) + 'px'; } catch (e) { } c.fillText(s, x, y); try { c.letterSpacing = '0px'; } catch (e) { } };
  g = c.createRadialGradient(800, 120, 6, 800, 130, 50); g.addColorStop(0, '#f6dd8a'); g.addColorStop(1, '#a67c1f'); c.fillStyle = g; c.beginPath(); c.arc(800, 130, 46, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(800, 130, 38, 0, 7); c.stroke(); T('FGK', 800, 141, `700 30px ${SER}`, NAVY);
  T('FARID GOLD KILLER', 800, 205, `700 26px ${SER}`, NAVY, 'center', 9); T(ok ? 'CERTIFICATE OF COMPLIANCE' : 'COMPLIANCE REPORT', 800, 290, `700 68px ${SER}`, NAVY, 'center', 4); T('TRADING RISK & PROP-FIRM RULE AUDIT', 800, 330, '600 18px sans-serif', GOLD, 'center', 6);
  T(ok ? 'This is to certify that' : 'Audit result for', 800, 392, `italic 500 28px ${SER}`, INK);
  const nm = ($('cpName').value || a.name || 'Trader').trim(); let fs = 88; c.font = `700 ${fs}px ${SER}`; while (c.measureText(nm).width > 1000 && fs > 40) { fs -= 4; c.font = `700 ${fs}px ${SER}`; } T(nm, 800, 472, `700 ${fs}px ${SER}`, NAVY);
  c.strokeStyle = gg; c.lineWidth = 2; c.beginPath(); c.moveTo(400, 494); c.lineTo(1200, 494); c.stroke();
  const lg = String(a.login || ''), acct = `Account •••• ${lg.slice(-4)}  ·  ${a.company || a.server || 'MT5'}  ·  ${a.currency || 'USD'}`; T(acct, 800, 532, '500 19px sans-serif', INK);
  T(ok ? `has maintained trading activity audited against ${R.n} risk-management and prop-firm compliance rules,` : `trading activity was audited against ${R.n} risk-management and prop-firm compliance rules,`, 800, 578, `italic 500 26px ${SER}`, INK);
  T(ok ? (R.warns ? `recording no rule violations and ${R.warns} advisory note(s) at the time of issue.` : 'recording no rule violations at the time of issue.') : `with ${R.fails} rule violation(s) detected at the time of issue.`, 800, 610, `italic 500 26px ${SER}`, INK);
  const days = R.first ? Math.max(1, Math.round((Date.now() / 1000 - R.first) / 86400)) : 0, M4 = [['COMPLIANCE SCORE', `${R.score}/100`], ['CHECKS PASSED', `${R.pass}/${R.n}`], ['TRADES AUDITED', String(R.trades)], ['PERIOD', `${days} days`]];
  M4.forEach(([l, v], i) => { const x = 155 + i * 330; c.fillStyle = 'rgba(11,22,51,.045)'; c.fillRect(x, 650, 300, 100); c.strokeStyle = GOLD; c.lineWidth = 1.5; c.strokeRect(x, 650, 300, 100); T(l, x + 150, 678, '600 14px sans-serif', GOLD, 'center', 3); T(v, x + 150, 726, `700 48px ${SER}`, NAVY); });
  const col = { ok: '#1f8f5f', warn: '#b7791f', fail: '#c0392b', na: '#8b93a8' }; R.checks.forEach((x, i) => { const cx = i < 6 ? 170 : 860, y = 800 + (i % 6) * 28; T(SY[x.st][0], cx, y, 'bold 20px sans-serif', col[x.st], 'left'); T(x.name, cx + 30, y, '500 18px sans-serif', INK, 'left'); });
  T('DATE ISSUED', 160, 1018, '600 13px sans-serif', GOLD, 'left', 3); T(wib(), 160, 1046, `600 24px ${SER}`, NAVY, 'left'); let h = 5381; const sd = `${a.login}|${R.score}|${R.trades}|${new Date().toISOString().slice(0, 10)}`; for (const ch of sd) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
  T('CERTIFICATE ID', 160, 1084, '600 13px sans-serif', GOLD, 'left', 3); T('FGK-' + h.toString(16).toUpperCase().padStart(8, '0') + '-' + R.score, 160, 1110, '600 22px "JetBrains Mono",monospace', NAVY, 'left');
  g = c.createRadialGradient(780, 1010, 6, 800, 1030, 80); g.addColorStop(0, '#f6dd8a'); g.addColorStop(1, '#a67c1f'); c.fillStyle = g; c.beginPath(); c.arc(800, 1040, 74, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(800, 1040, 62, 0, 7); c.stroke();
  T('COMPLIANCE', 800, 1006, '700 11px sans-serif', NAVY, 'center', 1); T(String(R.score), 800, 1056, `700 48px ${SER}`, NAVY); T('SCORE', 800, 1076, '700 12px sans-serif', NAVY, 'center', 3);
  let sf = 124; c.font = `${sf}px "Mrs Saint Delafield",cursive`; while (c.measureText('Farid Siddiq').width > 330 && sf > 40) { sf -= 6; c.font = `${sf}px "Mrs Saint Delafield",cursive`; } c.save(); c.translate(1190, 1034); c.rotate(-.06); T('Farid Siddiq', 0, 0, `${sf}px "Mrs Saint Delafield",cursive`, NAVY); c.restore(); c.strokeStyle = NAVY; c.lineWidth = 1.5; c.beginPath(); c.moveTo(1010, 1056); c.lineTo(1370, 1056); c.stroke();
  T('Farid Siddiq', 1190, 1086, `700 28px ${SER}`, NAVY); T('Chief Executive Officer · Farid Gold Killer', 1190, 1108, '500 16px sans-serif', INK);
  T(`Generated automatically from live MT5 EA records on ${wib()}. Self-reported compliance audit; not an independent third-party certification.`, 800, 1148, '500 13px sans-serif', '#6b7390'); return k.toDataURL('image/png');
}
const modal = (id, inner) => { document.body.insertAdjacentHTML('beforeend', `<div id="${id}" style="position:fixed;inset:0;z-index:9999;background:rgba(3,6,14,.95);display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:12px">${inner}</div>`); return $(id); };
const cm = modal('certModal', '<div class="ctl" style="margin:0"><button class="btn" id="certDl">⬇ Unduh PNG</button><button class="btn ghost" id="certFs">⛶ Layar penuh</button><button class="btn ghost" id="certX">✕ Tutup</button></div><img id="certImg" alt="Sertifikat" style="max-width:96vw;max-height:84vh;border-radius:4px;box-shadow:0 20px 60px #000"><div class="note" style="margin:0">Screenshot langsung dari layar ini, atau unduh PNG (1600×1200).</div>');
async function showCert() { FX().toast('Menyusun sertifikat…'); const u = await drawCert(); if (!u) return; $('certImg').src = u; cm.style.display = 'flex'; }
$('certDl').onclick = () => { const a = document.createElement('a'); a.href = $('certImg').src; a.download = `GoldenBreak-Compliance-${new Date().toISOString().slice(0, 10)}.png`; a.click(); };
$('certFs').onclick = () => { cm.requestFullscreen ? cm.requestFullscreen().catch(() => { }) : 0; }; $('certX').onclick = () => { cm.style.display = 'none'; document.fullscreenElement && document.exitFullscreen(); };
$('cpCert').onclick = showCert; addEventListener('keydown', e => { if (e.key === 'Escape') { cm.style.display = 'none'; sm.style.display = 'none'; } });

/* ---------- Share Center (teks WhatsApp) ---------- */
const sm = modal('shModal', '<div style="width:min(720px,96vw)" class="card panel"><div class="panel-title"><h3 id="shTt">Bagikan</h3><span id="shLen"></span></div><textarea id="shTx" class="xin" style="width:100%;height:46vh;font-family:inherit;line-height:1.5"></textarea><div class="ctl" style="margin-top:10px"><button class="btn" id="shWa">💬 Kirim ke WhatsApp</button><button class="btn ghost" id="shCp">📋 Salin</button><button class="btn ghost" id="shNs">↗ Bagikan…</button><button class="btn ghost" id="shX">✕ Tutup</button></div><div class="note" id="shNote">WhatsApp akan terbuka dan kamu tinggal memilih grup.</div></div>');
function openShare(t, txt) { $('shTt').textContent = t; $('shTx').value = txt; upSh(); sm.style.display = 'flex'; }
const upSh = () => { const n = $('shTx').value.length; $('shLen').textContent = n + ' karakter'; $('shWa').disabled = n > 3200; $('shNote').textContent = n > 3200 ? 'Teks terlalu panjang untuk tautan WhatsApp — pakai Salin lalu tempel di grup.' : 'WhatsApp akan terbuka dan kamu tinggal memilih grup.'; };
$('shTx').oninput = upSh; $('shX').onclick = () => { sm.style.display = 'none'; }; $('shWa').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent($('shTx').value), '_blank');
$('shCp').onclick = () => navigator.clipboard.writeText($('shTx').value).then(() => FX().toast('Teks disalin'), () => { $('shTx').select(); document.execCommand('copy'); FX().toast('Teks disalin'); }); $('shNs').onclick = () => navigator.share ? navigator.share({ text: $('shTx').value }).catch(() => { }) : FX().toast('Fitur bagikan tidak didukung browser ini');
const hd = (t) => `*${t}*\n_${wib()}_\n`, ft = '\n⚠️ _Bukan saran finansial. Trading berisiko._\n— Farid Gold Killer', f2 = v => (+v).toFixed(2), sgn = v => (v >= 0 ? '+' : '') + v.toFixed(2);
async function shKL() { if (!KL.lv.length || Date.now() - KL.t > 3e5) await loadKl(); if (!KL.z.length) return 'Data Key Levels belum tersedia.'; const px = KL.px, up = KL.z.filter(z => z.c > px).sort((a, b) => a.c - b.c).slice(0, 3), dn = KL.z.filter(z => z.c <= px).sort((a, b) => b.c - a.c).slice(0, 3), zl = z => `• ${f2(z.lo)}${z.hi - z.lo > .01 ? '–' + f2(z.hi) : ''} | skor ${z.s.toFixed(1)} (${z.m.slice(0, 3).join(', ')})`;
  const pick = ['Daily Open', 'PDH', 'PDL', 'Weekly Open', 'PWH', 'PWL', 'VWAP harian', 'POC 24j'].map(l => { const x = KL.lv.find(v => v.label === l); return x ? `${l} ${f2(x.p)}` : null; }).filter(Boolean);
  return hd('🏛️ KEY LEVELS XAU') + `Harga: *${f2(px)}* (Binance ${KL.sym})\n\n▲ *Resisten terdekat*\n${up.map(zl).join('\n') || '-'}\n\n▼ *Support terdekat*\n${dn.map(zl).join('\n') || '-'}\n\n📌 ${pick.join(' · ')}\n_Skor = jumlah level yang bertumpuk di zona itu._` + ft; }
async function shLQ() { const sym = $('lqSym').value; if (!L.liq || L.liq.sym !== sym) L.liq = await buildLiq(); const q = L.liq, c = liqTop(q), cur = q.o[q.n - 1].c, lab = s => s >= .85 ? 'kuat' : s >= .7 ? 'sedang' : 'ringan';
  const [pi, tk] = await Promise.allSettled([jf(`${B}premiumIndex?symbol=${sym}`), jf(`${FD}takerlongshortRatio?symbol=${sym}&period=5m&limit=12`)]); let d = '';
  if (pi.status === 'fulfilled') d += `Funding ${(+pi.value.lastFundingRate * 100).toFixed(4)}%`; if (tk.status === 'fulfilled' && tk.value.length) d += ` · Taker buy/sell ${f2(tk.value.reduce((s, x) => s + +x.buySellRatio, 0) / tk.value.length)}`;
  return hd('🌊 LIQUIDITY MAP XAU') + `Harga: *${f2(cur)}* (Binance ${sym})\n\n▲ *Klaster short-liquidation (di atas)*\n${c.up.map(r => `• ${f2(r.p)} (${lab(r.s)})`).join('\n') || '-'}\n\n▼ *Klaster long-liquidation (di bawah)*\n${c.dn.map(r => `• ${f2(r.p)} (${lab(r.s)})`).join('\n') || '-'}\n\n${d ? '📊 ' + d + '\n' : ''}_Estimasi model dari volume & leverage, bukan data likuidasi resmi._` + ft; }
const mtfOf = () => (FX().account && FX().account.mtf || []).filter(t => t.valid);
function shFibo() { const a = FX().account, m = mtfOf(); if (!m.length) return 'Data fibo/MTF belum diterima dari EA.'; const z = (f, e) => { if (!f || !f.valid) return null; const o = [+f.levels[3], +f.levels[4]].sort((x, y) => x - y); return `${e} OTE ${f2(o[0])}–${f2(o[1])} | SL ${f2(f.sl)} | TP ${f2(f.tp)}`; };
  const rows = m.map(t => `*${t.tf}* — trend ${t.dir > 0 ? 'UP ↑' : t.dir < 0 ? 'DOWN ↓' : 'NETRAL'}\n${[z(t.buy, '🟢 BUY'), z(t.sell, '🔴 SELL')].filter(Boolean).join('\n')}`).join('\n\n'), g = (a.fibo || []).filter(x => x.active);
  return hd(`📐 FIBO ZONE ${a.priceSymbol || 'XAUUSD'}`) + rows + (g.length ? `\n\n🎯 *Grid aktif:* ${g.map(x => `${x.dir === 'buy' ? '🟢' : '🔴'} ${x.tf} (${x.openPositions} posisi)`).join(', ')}` : '') + '\n_OTE = zona entry retracement; level dari EA FaridFX._' + ft; }
function shMTF() { const m = mtfOf(); if (!m.length) return 'Data MTF belum diterima dari EA.'; const up = m.filter(t => t.dir > 0).length, dn = m.filter(t => t.dir < 0).length; return hd('🧭 TREND MULTI-TIMEFRAME') + m.map(t => `${t.dir > 0 ? '🟢' : t.dir < 0 ? '🔴' : '⚪'} ${t.tf}: ${t.dir > 0 ? 'UP' : t.dir < 0 ? 'DOWN' : 'NETRAL'}`).join('\n') + `\n\nKesimpulan: ${up > dn ? `selaras UP (${up}/${m.length})` : dn > up ? `selaras DOWN (${dn}/${m.length})` : 'campur / belum searah'}` + ft; }
function shDay() { const f = FX(), a = f.account, tz = t => new Date((+t.closeTime + 7 * 3600) * 1000).toISOString().slice(0, 10), td = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10), H = (f.history || []).filter(t => tz(t) === td), net = H.reduce((s, t) => s + (+t.netProfit || 0), 0), w = H.filter(t => +t.netProfit > 0).length, P2 = a.positions || [];
  const hide = $('shHide').checked, bal = +a.balance || 0, pct = bal - net > 0 ? net / (bal - net) * 100 : 0; return hd('📅 REKAP HARI INI') + `Trade tertutup: ${H.length} (${w} win / ${H.length - w} loss)\nWin rate: ${H.length ? (w / H.length * 100).toFixed(0) : 0}%\nHasil: *${hide ? sgn(pct) + '%' : sgn(net) + ' ' + (a.currency || 'USD')}*\nPosisi terbuka: ${P2.length}${P2.length ? ` (BUY ${P2.filter(p => dirOf(p) === 'B').length} / SELL ${P2.filter(p => dirOf(p) === 'S').length})` : ''}` + ft; }
function shCP() { const R = cpEval(); if (!R) return 'Data belum tersedia.'; return hd('🛡️ STATUS COMPLIANCE') + `Skor: *${R.score}/100* — ${R.status}\nLulus ${R.pass}/${R.n} aturan · ${R.warns} catatan · ${R.fails} pelanggaran\nTrade diaudit: ${R.trades}\n\n` + R.checks.filter(x => x.st !== 'na').map(x => `${x.st === 'ok' ? '✅' : x.st === 'warn' ? '⚠️' : '❌'} ${x.name}`).join('\n') + '\n_Audit otomatis dari catatan EA; bukan sertifikasi pihak ketiga._' + ft; }
const SH = { kl: ['Key Levels', shKL], lq: ['Liquidity Map', shLQ], fibo: ['Fibo Zone', shFibo], mtf: ['Trend MTF', shMTF], day: ['Rekap Hari Ini', shDay], cp: ['Status Compliance', shCP] };
async function doShare(k) { try { if (k === 'all') { const parts = []; for (const x of ['kl', 'lq', 'fibo', 'mtf']) parts.push(await SH[x][1]()); return openShare('Paket Lengkap', parts.join('\n\n━━━━━━━━━━\n\n')); } openShare(SH[k][0], 'Menyiapkan data…'); openShare(SH[k][0], await SH[k][1]()); } catch (e) { openShare('Gagal', 'Gagal mengambil data: ' + e.message); } }
document.querySelectorAll('[data-share]').forEach(b => b.onclick = () => doShare(b.dataset.share)); $('klShare')?.addEventListener('click', () => doShare('kl')); $('lqShare')?.addEventListener('click', () => doShare('lq'));
$('mtfAlign')?.insertAdjacentHTML('afterend', '<button class="btn ghost" id="mtfShare" style="margin-left:8px">📤 Bagikan Fibo</button>'); $('mtfShare')?.addEventListener('click', () => doShare('fibo'));

/* ---------- hook ke render utama ---------- */
function renderAdv() { loadJ(); watchSig(); watchNews(); cpTick(); if (act('edge')) renderEdge(); if (act('journal')) renderJ(); if (act('challenge')) renderCh(); }
if (window.__FXUI) { const u = window.__FXUI.update; window.__FXUI.update = () => { try { u(); } catch (e) { console.warn(e); } try { renderAdv(); } catch (e) { console.warn('adv', e); } }; }
})();
