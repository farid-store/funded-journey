
/* ===== Quantum DOM · Dual Market (XAUUSDT + QQQUSDT) + panel Sinyal Realtime ===== */
(() => {
'use strict';
const VIEW = document.getElementById('view-qdom'), TPL = document.getElementById('qdTpl');
if (!VIEW || !TPL) return;

/* ---------- Status bersama panel sinyal ---------- */
const LS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const SS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
const SIG = { min: Math.min(95, Math.max(40, +LS('qs_min', 70) || 70)), notif: LS('qs_notif', true) !== false, snd: !!LS('qs_snd', false), lay: LS('qs_lay', 'side') === 'stack' ? 'stack' : 'side', preset: LS('qs_preset', 'default') === 'fvg' ? 'fvg' : 'default', fv: Object.assign({ n: 60, minFvg: .25, brk: 3, entry: 'ce', fib: true, auto: true }, LS('qs_fv', {})), ev: LS('qs_ev', []), open: {}, insts: [], dirty: false };
if (!Array.isArray(SIG.ev)) SIG.ev = [];
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $q = id => document.getElementById(id);
const wibT = (t, o) => new Date(t).toLocaleString('id-ID', Object.assign({ timeZone: 'Asia/Jakarta' }, o));
const BADGE = (S) => ({ READY: (S.side === 'BUY' ? '▲ SIAP BUY' : '▼ SIAP SELL') + (S.grade ? ' · ' + S.grade : ''), WATCH: S.confirming ? `◐ MENGONFIRMASI ${S.side}` : `◐ PANTAU ${S.side}`, APPROACH: `➜ MENDEKATI ${S.side === 'BUY' ? 'DEMAND' : 'SUPPLY'}`, WAIT: '◌ MENUNGGU SETUP', PAUSE: '⏸ PASAR SENYAP', LOAD: '◌ MEMUAT…' }[S.state] || '—');
const ICO = { ok: '✓', warn: '◐', bad: '✕', na: '–', info: 'ℹ' };

function planBlock(api, S) {
  const p = S.plan; if (!p || !S.zone) return '';
  const f2 = api.f2, mg = p.mgS ? `<span class="qs-mg ${p.mgS.status}">${p.mgS.status === 'ok' ? 'Margin AMAN' : p.mgS.status === 'warn' ? 'Margin MENDEKATI BATAS' : 'Margin MELANGGAR'}</span>` : '';
  const tps = p.tps.slice(0, 3).map((t, i) => `<div><span>TP${i + 1} · ${t.r.toFixed(1)}R</span><b class="pos">${f2(t.p)}</b></div>`).join('');
  return `<div class="qs-plan"><div class="qs-plh"><b>Rencana ${p.side}</b><span>${p.entryTxt || ((api.Q.plEntry === 'prox' ? 'entry tepi dekat zona' : 'entry tengah 50% zona') + ' · SL di luar sisi jauh + buffer ATR')}</span>${mg}</div>
    <div class="qs-pg"><div><span>Entry</span><b>${f2(p.entry)}</b></div><div><span>Stop loss</span><b class="neg">${f2(p.sl)}</b></div>${tps}<div><span>Lot akhir</span><b>${p.bal > 0 ? p.fin.toFixed(2) : '—'}</b></div><div><span>Risiko aktual</span><b>${p.bal > 0 ? p.rpct.toFixed(2) + '% · ' + p.ract.toFixed(2) + ' $' : 'isi balance'}</b></div></div></div>`;
}
function planCells(api, S) {
  const p = S.plan, f2 = api.f2, c = (t, v, cls) => `<div><span>${t}</span><b class="${cls || ''}">${v}</b></div>`, show = p && (S.zone || S.fv) && ['READY', 'WATCH', 'APPROACH'].includes(S.state);
  if (!show) return ['Entry', 'Stop loss', 'TP1', 'RR', 'Lot', 'Risiko'].map(t => c(t, '—')).join('');
  const t1 = p.tps[0]; return c('Entry', f2(p.entry)) + c('Stop loss', f2(p.sl), 'neg') + c('TP1', t1 ? f2(t1.p) : '—', 'pos') + c('RR', t1 ? t1.r.toFixed(1) + 'R' : '—') + c('Lot', p.bal > 0 ? p.fin.toFixed(2) : '—') + c('Risiko', p.bal > 0 ? p.rpct.toFixed(2) + '%' : '—');
}
function headHTML(api, S) {
  const Q = api.Q, f2 = api.f2;
  return `<div class="qs-ch"><span class="qs-sym">${esc(Q.sym)}</span><span class="qs-tf">${esc(Q.tf)}</span><b class="qs-px" data-px>${Q.px ? f2(Q.px) : '—'}</b><span class="qs-badge ${S ? S.state : 'LOAD'} ${S && S.side ? S.side : ''}">${S ? BADGE(S) : '◌ MEMUAT…'}</span></div>`;
}
function scoreHTML(api, S) {
  const f2 = api.f2;
  return `<div class="qs-sc"><div class="qs-ring" style="--p:${S.score || 0}"><b>${S.state === 'LOAD' || S.state === 'PAUSE' || (!S.rows.length) ? '—' : S.score}</b><small>/100</small></div>
    <div class="qs-sw"><div class="qs-why" title="${esc(S.why)}">${esc(S.why)}</div><div class="qs-zn">${S.zinfo ? `<span class="qs-chip ${S.side}">${esc(S.zinfo)}</span>` : ''}${S.atr ? `<span class="qs-chip">ATR ${f2(S.atr)}</span>` : ''}${(S.chips || []).map(x => `<span class="qs-chip">${esc(x)}</span>`).join('')}</div></div></div>`;
}
/* kartu kompak: tinggi TETAP — semua detail ada di Mode Fokus */
function cardHTML(i, api) {
  const Q = api.Q, S = Q.sig;
  if (!S) return `${headHTML(api, null)}<div class="qs-sc"><div class="qs-ring" style="--p:0"><b>—</b><small>/100</small></div><div class="qs-sw"><div class="qs-why">Menunggu data pertama…</div><div class="qs-zn"></div></div></div><div class="qs-pc">${planCells(api, { state: 'LOAD' })}</div><div class="qs-acts"><button type="button" class="btn ghost" data-act="focus">⤢ Mode fokus</button></div>`;
  const hasZ = (S.zone || S.fv) && (S.state === 'READY' || S.state === 'WATCH' || S.state === 'APPROACH');
  return `${headHTML(api, S)}${scoreHTML(api, S)}<div class="qs-pc">${planCells(api, S)}</div>
  <div class="qs-acts"><button type="button" class="btn ghost qs-fb" data-act="focus">⤢ Mode fokus · detail</button><button type="button" class="btn ghost" data-act="chart">Ke chart ↓</button><button type="button" class="btn ghost" data-act="copy" ${S.plan && hasZ ? '' : 'disabled'}>Salin</button></div>`;
}
/* detail lengkap (dipakai di Mode Fokus) */
function detailHTML(i, api) {
  const Q = api.Q, S = Q.sig, f2 = api.f2;
  if (!S) return '<div class="qd-sub">Menunggu data pertama…</div>';
  const rows = S.rows.map(r => `<li class="r ${r.st}"><i>${ICO[r.st]}</i><div class="rt"><b>${esc(r.l)}</b><span>${esc(r.txt)}</span></div><div class="rp"><em>${r.st === 'na' ? '–' : r.pts.toFixed(0) + '/' + r.max}</em><div class="qs-bar"><i style="width:${r.max ? r.pts / r.max * 100 : 0}%"></i></div></div></li>`).join('');
  const flags = S.flags.map(f => `<div class="qs-flag ${f.st}"><i>${f.st === 'bad' ? '⛔' : f.st === 'warn' ? '⚠' : 'ℹ'}</i><span>${esc(f.txt)}</span></div>`).join('');
  const need = S.need.length && S.state !== 'READY' ? `<div class="qs-need"><b>Yang masih kurang sebelum layak entry</b><ul>${S.need.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : '';
  const ready = S.state === 'READY' ? `<div class="qs-go">✔ Syarat utama terpenuhi. Ini alat bantu keputusan — validasi manual di chart, pastikan SL terpasang sebelum entry.</div>` : '';
  const pos = S.pos && S.pos.n ? `<div class="qs-pos">Posisi EA terbuka: <b>${S.pos.side}</b> · BUY ${S.pos.buy.toFixed(2)} / SELL ${S.pos.sell.toFixed(2)} lot · floating <b class="${S.pos.pl >= 0 ? 'pos' : 'neg'}">${S.pos.pl >= 0 ? '+' : ''}${S.pos.pl.toFixed(2)} $</b></div>` : '';
  const hasZ = (S.zone || S.fv) && (S.state === 'READY' || S.state === 'WATCH' || S.state === 'APPROACH');
  return `${scoreHTML(api, S)}${ready}${planBlock(api, S)}${pos}${need}
  <div class="qs-dh">Alasan lengkap · ${S.rows.filter(r => r.st === 'ok').length}/${S.rows.filter(r => r.st !== 'na').length} faktor mendukung · preset ${S.preset === 'fvg' ? 'iFVG/FVG' : 'Default'}</div><ul class="qs-rows">${rows}</ul>${flags ? `<div class="qs-flags">${flags}</div>` : ''}
  <div class="qs-acts">${hasZ ? '<button type="button" class="btn ghost" data-act="zone">Tampilkan zona &amp; rencana di chart</button>' : ''}${S.plan && hasZ ? '<button type="button" class="btn ghost" data-act="copy">Salin rencana</button>' : ''}</div>`;
}
const sigKeyOf = (api, S) => S ? [S.state, S.side, S.score, S.why, S.zinfo, S.plan ? S.plan.entry + ':' + S.plan.sl + ':' + S.plan.fin : '', (S.chips || []).join(','), api.Q.tf, api.Q.sym, S.atr && S.atr.toFixed(2)].join('~') : 'load';
function paintTop() {
  SIG.dirty = false; try { syncMode(); } catch (e) { }
  const g = $q('qsGrid'); if (!g) return;
  SIG.insts.forEach((api, i) => {
    const el = g.children[i]; if (!el) return;
    const S = api.Q.sig, cls = `qs-card ${S ? S.state : 'LOAD'} ${S && S.side ? S.side : ''}`, f2 = api.f2;
    if (el.className !== cls) el.className = cls;
    const px = el.querySelector('[data-px]'), key = sigKeyOf(api, S);
    if (el.dataset.k !== key) { el.dataset.k = key; el.innerHTML = cardHTML(i, api); }
    else if (px && api.Q.px) { const t = f2(api.Q.px); if (px.textContent !== t) px.textContent = t; }
  });
  paintFocusSig();
  const ev = SIG.ev.slice(0, 14), h = ev.length ? ev.map(e => `<div class="qs-ev ${e.k} ${e.side || ''}"><span class="qs-et">${wibT(e.t, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</span><b>${esc(e.sym)} ${esc(e.tf)}</b><span class="qs-ek">${e.k === 'ready' ? (e.side === 'BUY' ? '▲ SIAP BUY' : '▼ SIAP SELL') : e.k === 'end' ? '✕ SINYAL SELESAI' : '◐ PANTAU ' + esc(e.side)}</span><span class="qs-etx" title="skor ${e.score} · ${esc(e.txt)}">skor ${e.score} · ${esc(e.txt)}</span></div>`).join('') : '<div class="qd-sub">Belum ada kejadian sinyal. Panel mencatat setiap kali setup berubah menjadi PANTAU / SIAP / selesai (tersimpan di browser ini).</div>';
  const fe = $q('qsFeed'); if (fe && fe.dataset.h !== h) { fe.dataset.h = h; fe.innerHTML = h; }
  const n = $q('qsEvN'); if (n) n.textContent = SIG.ev.length ? `(${SIG.ev.length})` : '';
}
/* ---------- Mode Fokus: satu pair layar penuh ---------- */
function paintFocusSig() {
  if (SIG.focus == null) return; const api = SIG.insts[SIG.focus]; if (!api) return;
  const S = api.Q.sig, box = api.root.querySelector('#qdFsig .qd-fsb'), t = $q('qdFoT'), bd = $q('qdFoB'); if (!box) return;
  const key = sigKeyOf(api, S) + '|' + (S ? S.rows.map(r => r.pts + r.txt).join('') + S.flags.map(f => f.txt).join('') + S.need.join('') : '');
  if (box.dataset.k !== key) { const st = box.scrollTop; box.dataset.k = key; box.innerHTML = detailHTML(SIG.focus, api); box.scrollTop = st; }
  if (t) t.innerHTML = `<b>${esc(api.Q.sym)}</b><span>${esc(api.Q.tf)}</span><em>${api.Q.px ? api.f2(api.Q.px) : '—'}</em>`;
  if (bd) { bd.className = `qs-badge ${S ? S.state : 'LOAD'} ${S && S.side ? S.side : ''}`; bd.textContent = S ? BADGE(S) : '◌ MEMUAT…'; }
}
function openFocus(i) {
  const api = SIG.insts[i]; if (!api || SIG.focus != null) return; const fo = $q('qdFocus'); SIG.focus = i; SIG.scrollY = window.scrollY;
  fo.hidden = false; document.documentElement.classList.add('qd-lock'); fo.querySelector('.qd-fobody').scrollTop = 0; api.focusEnter($q('qdFoHost'));
  schedulePaint(); paintFocusSig(); setTimeout(() => { try { window.dispatchEvent(new Event('resize')); } catch (e) { } }, 30);
}
function closeFocus() {
  if (SIG.focus == null) return; const api = SIG.insts[SIG.focus]; SIG.focus = null; if (api) api.focusExit(); $q('qdFocus').hidden = true; document.documentElement.classList.remove('qd-lock');
  window.scrollTo(0, SIG.scrollY || 0); schedulePaint(); setTimeout(() => { try { window.dispatchEvent(new Event('resize')); } catch (e) { } }, 30);
}
function schedulePaint() { if (SIG.dirty) return; SIG.dirty = true; requestAnimationFrame(paintTop); }
function pushEv(e) {
  const last = SIG.ev[0]; if (last && last.sym === e.sym && last.k === e.k && last.side === e.side && e.t - last.t < 60000) return;
  SIG.ev.unshift(e); if (SIG.ev.length > 60) SIG.ev.length = 60; SS('qs_ev', SIG.ev);
}
function onEvent(api, kind, S, pv) {
  const Q = api.Q, f2 = api.f2, now = Date.now();
  if (kind === 'ready') {
    const p = S.plan, tp = p && p.tps[0] ? ` · TP1 ${f2(p.tps[0].p)} (${p.tps[0].r.toFixed(1)}R)` : '';
    pushEv({ t: now, k: 'ready', sym: Q.sym, tf: Q.tf, side: S.side, score: S.score, txt: `${S.zinfo}${p ? ` · entry ${f2(p.entry)} · SL ${f2(p.sl)}${tp}` : ''}` });
    const msg = `⚡ SIAP ${S.side}${S.grade ? ' ' + S.grade : ''} ${Q.sym} ${Q.tf} · skor ${S.score} · ${S.zinfo}${p ? ' · entry ' + f2(p.entry) + ' · SL ' + f2(p.sl) : ''}`;
    if (SIG.notif) { api.toast(msg, S.side === 'BUY' ? 'buy' : 'sell'); try { if (window.Notification && Notification.permission === 'granted') new Notification('Sinyal ' + Q.sym, { body: msg }); } catch (e) { } }
    if (SIG.snd) api.beep();
  } else if (kind === 'end') {
    const side = pv && pv.key ? pv.key.slice(0, pv.key.startsWith('BUY') ? 3 : 4) : '';
    pushEv({ t: now, k: 'end', sym: Q.sym, tf: Q.tf, side, score: S.score, txt: S.why || 'kondisi setup berubah' });
  } else if (kind === 'watch') {
    pushEv({ t: now, k: 'watch', sym: Q.sym, tf: Q.tf, side: S.side, score: S.score, txt: `${S.zinfo} — ${S.need[0] || 'menunggu konfirmasi'}` });
  }
  schedulePaint();
}

/* ---------- Mesin instance Quantum DOM (satu per pasar) ---------- */
function QDInit(CFG) {
'use strict';
const root = CFG.root, _c = {};
const $ = id => { const c = _c[id]; if (c && c.isConnected) return c; const e = root.querySelector('#' + id); _c[id] = e; return e; };
if (!$('qdCv')) return null;
const KM = k => /^qd_/.test(k) ? CFG.ls + k.slice(3) : k;
const LSG = (k, d) => { try { const v = localStorage.getItem(KM(k)); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const LSS = (k, v) => { try { localStorage.setItem(KM(k), JSON.stringify(v)); } catch (e) { } };
const act = () => document.getElementById('view-qdom').classList.contains('active') && !document.hidden;
const ML = !!window.__MLITE; /* mode ringan HP */
const f2 = (v, d) => Number.isFinite(v) ? v.toFixed(d == null ? (Q.dec || 2) : d) : '—';
const lotF = v => !Number.isFinite(v) ? '—' : v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const HOSTS = {
  fut: { rest: 'https://fapi.binance.com/fapi/v1/', ws: 'wss://fstream.binance.com/market/stream?streams=' },
  spot: { rest: 'https://api.binance.com/api/v3/', ws: 'wss://stream.binance.com:9443/stream?streams=' }
};
const SESS = {
  asia: { n: 'Asia', r: '00–08 UTC · 07–15 WIB', c: '#ffc94a' },
  london: { n: 'London', r: '08–13 UTC · 15–20 WIB', c: '#5aa8ff' },
  ny: { n: 'New York', r: '13–24 UTC · 20–07 WIB', c: '#a98bff' }
};
const sessOf = t => { const h = new Date(t).getUTCHours(); return h < 8 ? 'asia' : h < 13 ? 'london' : 'ny'; };
const sessStart = t => { const d = new Date(t), h = d.getUTCHours(); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h < 8 ? 0 : h < 13 ? 8 : 13); };
const wib = (t, o) => new Date(t).toLocaleString('id-ID', Object.assign({ timeZone: 'Asia/Jakarta' }, o));

const Q = {
  sym: LSG('qd_sym', CFG.defSym), tf: LSG('qd_tf', '15m'), n: +LSG('qd_n', ML ? 90 : 150) || (ML ? 90 : 150), lot: +LSG('qd_lot', 100) || 100,
  optDom: LSG('qd_dom', true), optMid: LSG('qd_mid', true), optSess: LSG('qd_sess', true),
  host: 'fut', fxLiq: LSG('qd_fxliq', true), fxCvd: LSG('qd_fxcvd', !ML), fxPd: LSG('qd_fxpd', false), fxHeat: LSG('qd_fxheat', false), fxPlan: LSG('qd_fxplan', true), fxNews: LSG('qd_fxnews', true), eqTol: +LSG('qd_eqtol', .15), pdN: +LSG('qd_pdn', 100), pdF: LSG('qd_pdf', false), absVol: +LSG('qd_absvol', 1.5), plRisk: +LSG('qd_plrisk', 1), plBuf: +LSG('qd_plbuf', .15), plEntry: LSG('qd_plentry', 'mid'), plRR: +LSG('qd_plrr', 1.5), plBal: LSG('qd_plbal', ''), nwPre: +LSG('qd_nwpre', 30), nwPost: +LSG('qd_nwpost', 30), nwImp: +LSG('qd_nwimp', 3), nwCcy: LSG('qd_nwccy', 'USD'), nwDamp: LSG('qd_nwdamp', true), ana: null, plan: null, heat: [], heatEv: [], hstp: 0, hHi: 0, hLo: 1e18, hWalls: null, lastAid: 0, wsTick: 0, wsKl: 0, lastPoll: 0, lastKl: 0, trBusy: false, klBusy: false, lastSweepT: 0, newsSeen: {}, nws: { ev: [], active: false, act: [], next: null, recent: [] }, wImp: +LSG('qd_wimp', 30), wFr: +LSG('qd_wfr', 25), wVol: +LSG('qd_wvol', 20), wDom: +LSG('qd_wdom', 15), wFlow: +LSG('qd_wflow', 10), frMode: LSG('qd_frmode', 'absorb'), gap: +LSG('qd_gap', .5), staleSec: +LSG('qd_stale', 15), fav: LSG('qd_fav', []), syms: LSG('qd_syms', []), lots: LSG('qd_lots', {}), optVp: LSG('qd_vp', !ML), optEma: LSG('qd_emal', true), optPin: LSG('qd_pin', true), zf: 'all', tapeMin: 0, tape: [], cnt: { t: 0, bq: 0, sq: 0, bn: 0, sn: 0 }, wave: [], waveAcc: { b: 0, s: 0 }, tickTs: [], lastTick: 0, stale: false, dec: 2, near: +LSG('qd_near', 0) || 0, optVol: LSG('qd_vol', true), volTh: +LSG('qd_volth', 2) || 2, sel: null, pan: 0, tab: LSG('qd_tab', 'zona'), view: LSG('qd_view', 'card'), optZ: LSG('qd_z', true), optWall: LSG('qd_wall', true), alOn: LSG('qd_alon', false), alSnd: LSG('qd_alsnd', true), alNtf: LSG('qd_alntf', false), alDist: +LSG('qd_aldist', .3) || .3, alS: {}, lastDirA: null, hist: [], hit: [], bins: null, walls: [], ptrDown: false, drag: null, cw: 6, pxPrev: 0, thS: +LSG('qd_ths', 1.8) || 1.8, thM: +LSG('qd_thm', 1.0) || 1.0, hold: +LSG('qd_hold', 6) || 6, maxZ: +LSG('qd_maxz', 4) || 4, emaN: +LSG('qd_ema', 50) || 50, swL: +LSG('qd_swl', 5) || 5, src: LSG('qd_src', 'press'), optHtf: LSG('qd_htf', true), htfC: {}, htfZ: [], htfT: 0, htfBusy: false, emaV: null, sw: null, dirWhy: '', optMed: LSG('qd_med', true), optBrk: LSG('qd_brk', false), mode: LSG('qd_mode', 'hybrid'), ofsMode: LSG('qd_om', 'auto'), ofsMan: +LSG('qd_ov', 0) || 0, ofsU: LSG('qd_ou', 'pt'), ofs: 0, ofsS: [], ofsStamp: null, ofsInfo: '', dir: null, dirT: 0, c: [], px: 0, atr: 0, bids: [], asks: [], flow: [], all: [], zones: [], str: null,
  log: LSG('qd_log', []), zs: {}, ws: null, wsOk: false, wsTry: 0, lastMsg: 0, lastDepth: 0, depthBusy: false, depthErr: '',
  mouse: null, dirty: true, tok: 0, started: false, needAn: false, err: '', tick: 0, lastDraw: 0
};
Q.mlite = ML; Q.crOpen = {}; Q.domVis = true; if (!['zona', 'arus', 'ana', 'sesi', 'log'].includes(Q.tab)) Q.tab = 'zona';
if (!Array.isArray(Q.log)) Q.log = []; if (!Array.isArray(Q.fav)) Q.fav = []; if (!Array.isArray(Q.syms)) Q.syms = []; if (!Q.lots || typeof Q.lots !== 'object') Q.lots = {};
if (!Object.keys(Q.lots).length) { const ol = +LSG('qd_lot', 0); if (ol) Q.lots[Q.sym] = ol; }
function lotFor(sym) { return +Q.lots[sym] || (/^(XAU|PAXG)/.test(sym) ? 100 : 1); }
Q.lot = lotFor(Q.sym);
const DEF = { thS: 1.8, thM: 1.0, hold: 6, maxZ: 4, emaN: 50, swL: 5, near: 0, volTh: 2, wImp: 30, wFr: 25, wVol: 20, wDom: 15, wFlow: 10, gap: .5, staleSec: 15 };
const HTFS = { '5m': ['1h', '4h'], '15m': ['1h', '4h'], '1h': ['4h', '1d'], '4h': ['1d'] }, TFL = { '1h': 'H1', '4h': 'H4', '1d': 'D1' };
function fixTh() { if (Q.thM > Q.thS - 0.1) Q.thM = Math.max(0.4, Math.round((Q.thS - 0.1) * 10) / 10); }
fixTh();

/* ---------- Jaringan ---------- */
async function fj(url) {
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 9000);
  try { const r = await fetch(url, { signal: ac.signal }); return await r.json(); }
  catch (e) { if (!/^https:\/\/api\.binance\.com\/api\/v3\//.test(url)) throw e; const ac2 = new AbortController(), tm2 = setTimeout(() => ac2.abort(), 9000); try { const r2 = await fetch(url.replace('https://api.binance.com/api/v3/', 'https://data-api.binance.vision/api/v3/'), { signal: ac2.signal }); return await r2.json(); } finally { clearTimeout(tm2); } }
  finally { clearTimeout(tm); }
}
async function load() {
  const tok = ++Q.tok, sym = Q.sym, tf = Q.tf; Q.err = ''; paintSt();
  try {
    let host = Q.host, d;
    const get = h => fj(`${HOSTS[h].rest}klines?symbol=${sym}&interval=${tf}&limit=${ML ? 600 : h === 'fut' ? 1500 : 1000}`);
    try { d = await get(host); if (!Array.isArray(d)) throw new Error((d && d.msg) || 'respon tidak valid'); }
    catch (e) { const alt = host === 'fut' ? 'spot' : 'fut'; let d2; try { d2 = await get(alt); } catch (e2) { d2 = null; } if (!Array.isArray(d2)) throw e; d = d2; host = alt; }
    if (tok !== Q.tok) return;
    Q.host = host;
    Q.c = d.map(k => ({ t: +k[0], o: +k[1] + Q.ofs, h: +k[2] + Q.ofs, l: +k[3] + Q.ofs, c: +k[4] + Q.ofs, v: +k[5], tb: +k[9] }));
    Q.px = Q.c[Q.c.length - 1].c; Q.dec = Q.px >= 100 ? 2 : Q.px >= 1 ? 4 : 6; Q.flow = []; Q.tape = []; Q.wave = []; Q.cnt = { t: 0, bq: 0, sq: 0, bn: 0, sn: 0 }; Q.lastTick = Date.now(); Q.zs = {}; Q.bids = []; Q.asks = [];
    analyze(); openWs(); pollDepth(); loadHtf(); loadTrades(true); Q.dirty = true; render();
  } catch (e) { if (tok === Q.tok) { Q.err = 'Gagal memuat: ' + (e.message || e) + ' (cek koneksi / blokir Binance, atau simbol tidak tersedia)'; paintSt(); } }
}
async function pollDepth() {
  if (Q.depthBusy) return; Q.depthBusy = true; const tok = Q.tok;
  try {
    const d = await fj(`${HOSTS[Q.host].rest}depth?symbol=${Q.sym}&limit=${ML ? 500 : 1000}`);
    if (tok !== Q.tok) return; if (!d || !d.bids) throw new Error((d && d.msg) || 'depth tidak valid');
    Q.bids = d.bids.map(a => [+a[0] + Q.ofs, +a[1]]); Q.asks = d.asks.map(a => [+a[0] + Q.ofs, +a[1]]); Q.lastDepth = Date.now(); Q.depthErr = ''; Q.dirty = true; heatAdd();
  } catch (e) { Q.depthErr = e.message || String(e); } finally { Q.depthBusy = false; }
}
function closeWs() { const w = Q.ws; Q.ws = null; Q.wsOk = false; if (w) { try { w.onclose = w.onmessage = w.onerror = null; w.close(); } catch (e) { } } }
function openWs() {
  closeWs(); Q.wsTry = Date.now(); const s = Q.sym.toLowerCase(); let w;
  try { w = new WebSocket(`${HOSTS[Q.host].ws}${s}@kline_${Q.tf}/${s}@aggTrade`); } catch (e) { return; }
  Q.ws = w;
  w.onopen = () => { if (Q.ws === w) { Q.wsOk = true; Q.lastMsg = Date.now(); Q.lastTick = Date.now(); } };
  w.onclose = () => { if (Q.ws === w) { Q.ws = null; Q.wsOk = false; } };
  w.onerror = () => { };
  w.onmessage = m => {
    let d; try { d = JSON.parse(m.data); } catch (e) { return; } const p = d && d.data; if (!p || !Q.c.length) return;
    Q.lastMsg = Date.now(); const last = Q.c[Q.c.length - 1];
    if (p.e === 'kline') {
      Q.wsKl = Date.now(); const k = p.k, row = { t: +k.t, o: +k.o + Q.ofs, h: +k.h + Q.ofs, l: +k.l + Q.ofs, c: +k.c + Q.ofs, v: +k.v, tb: +k.V };
      if (row.t === last.t) Q.c[Q.c.length - 1] = row;
      else if (row.t > last.t) { Q.c.push(row); if (Q.c.length > 1600) Q.c.shift(); Q.needAn = true; }
      if (k.x) Q.needAn = true; Q.px = row.c;
    } else if (p.e === 'aggTrade') {
      if (Q.lastAid && +p.a <= Q.lastAid) return; Q.lastAid = +p.a; Q.wsTick = Date.now(); const pr = +p.p + Q.ofs, q = +p.q; Q.px = pr; last.c = pr; if (pr > last.h) last.h = pr; if (pr < last.l) last.l = pr;
      Q.flow.push({ t: +p.T, q, buy: !p.m }); const lim = Date.now() - 300000; while (Q.flow.length && Q.flow[0].t < lim) Q.flow.shift(); tapeAdd(+p.T, !p.m, q, pr, last.t);
    }
    Q.dirty = true;
  };
}

/* ---------- Deteksi zona Supply / Demand ---------- */
function atrArr(c, n = 14) {
  const a = new Array(c.length).fill(0); let s = 0;
  for (let i = 0; i < c.length; i++) {
    const tr = i ? Math.max(c[i].h - c[i].l, Math.abs(c[i].h - c[i - 1].c), Math.abs(c[i].l - c[i - 1].c)) : c[i].h - c[i].l;
    if (i < n) { s += tr; a[i] = s / (i + 1); } else a[i] = (a[i - 1] * (n - 1) + tr) / n;
  }
  return a;
}
function detect(c, at) {
  const out = [], n = c.length;
  for (let i = 15; i < n - 3; i++) {
    const b = c[i], A = at[i]; if (!A || b.h - b.l > 1.5 * A) continue;
    const k1 = c[i + 1], hi = Math.max(b.o, b.c), lo = Math.min(b.o, b.c);
    const up = Math.max(c[i + 1].c, c[i + 2].c, c[i + 3].c) - hi, dn = lo - Math.min(c[i + 1].c, c[i + 2].c, c[i + 3].c);
    let type = null, imp = 0, tier = 'S'; const kb = k1.c - k1.o;
    if (up >= Q.thS * A && kb >= 0.7 * A) { type = 'D'; imp = up / A; }
    else if (dn >= Q.thS * A && -kb >= 0.7 * A) { type = 'S'; imp = dn / A; }
    else if (Q.optMed) {
      if (up >= Q.thM * A && kb >= 0.4 * A) { type = 'D'; imp = up / A; tier = 'M'; }
      else if (dn >= Q.thM * A && -kb >= 0.4 * A) { type = 'S'; imp = dn / A; tier = 'M'; }
    }
    if (!type) continue;
    let bot, top;
    if (type === 'D') { top = hi; bot = b.l; if (top - bot > 1.3 * A) bot = top - 1.3 * A; if (top - bot < 0.2 * A) bot = top - 0.2 * A; }
    else { bot = lo; top = b.h; if (top - bot > 1.3 * A) top = bot + 1.3 * A; if (top - bot < 0.2 * A) top = bot + 0.2 * A; }
    out.push({ type, tier, key: type + b.t, i, t: b.t, bot, top, mid: (bot + top) / 2, atr: A, imp, vol: c[i].v + c[i + 1].v + c[i + 2].v + c[i + 3].v, tests: [], broken: false });
  }
  return out;
}
function life(z, c) {
  const D = z.type === 'D'; let prev = false, cur = null; z.tests = []; z.broken = false;
  for (let j = z.i + 4; j < c.length; j++) {
    const k = c[j], ov = k.l <= z.top && k.h >= z.bot, brk = D ? k.c < z.bot : k.c > z.top, away = D ? k.c > z.top : k.c < z.bot;
    if (brk) { if (!cur) cur = { j, t: k.t, sess: sessOf(k.t) }; cur.res = 'tembus'; z.tests.push(cur); cur = null; z.broken = true; z.brokenAt = k.t; z.brokenJ = j; break; }
    if (!cur && ov && !prev) cur = { j, t: k.t, sess: sessOf(k.t) };
    if (cur && (D ? k.l < z.bot : k.h > z.top)) cur.sw = true;
    if (cur) { if (away) { cur.res = 'ditahan'; z.tests.push(cur); cur = null; } else if (j - cur.j >= Q.hold) { cur.res = 'ditahan'; z.tests.push(cur); cur = null; } }
    prev = ov;
  }
  if (cur) { cur.res = 'berjalan'; z.tests.push(cur); }
}
function buildZones(c) {
  const at = atrArr(c), zs = detect(c, at), keep = []; zs.sort((a, b) => (a.tier === 'S' ? 0 : 1) - (b.tier === 'S' ? 0 : 1) || b.t - a.t);
  zs.forEach(z => { const w = z.top - z.bot; if (!keep.some(k => k.type === z.type && Math.min(k.top, z.top) - Math.max(k.bot, z.bot) > 0.5 * w)) keep.push(z); });
  keep.forEach(z => life(z, c)); return { keep, atr: at[at.length - 1] };
}
function emaOf(c, n) { const k = 2 / (n + 1); let e = c[0].c; for (let i = 1; i < c.length; i++) e = c[i].c * k + e * (1 - k); return e; }
function swings(c, L) {
  const H = [], Lw = [];
  for (let i = L; i < c.length - L; i++) { let ph = true, pl = true; for (let j = i - L; j <= i + L; j++) { if (j === i) continue; if (c[j].h >= c[i].h) ph = false; if (c[j].l <= c[i].l) pl = false; } if (ph) H.push({ i, p: c[i].h }); if (pl) Lw.push({ i, p: c[i].l }); }
  return { H, L: Lw };
}
function analyze() {
  Q.needAn = false; const c = Q.c.slice(0, -1); if (c.length < 30) return; /* candle terakhir masih berjalan: tidak dipakai agar zona tidak berkedip */
  const r = buildZones(c); Q.atr = r.atr; Q.all = r.keep; Q.emaV = emaOf(c, Q.emaN); Q.sw = swings(c, Q.swL);
  try { Q.ana = anaCalc(c, r.atr); } catch (e) { console.error('qdom ana', e); }
}
function htfBuild() {
  const out = []; (HTFS[Q.tf] || []).forEach(h => { const raw = Q.htfC[h]; if (!raw) return; const c = raw.slice(0, -1); if (c.length < 30) return; buildZones(c).keep.forEach(z => { if (!z.broken) { z.tf = h; out.push(z); } }); });
  Q.htfZ = out;
}
async function loadHtf() {
  if (Q.htfBusy) return; Q.htfBusy = true; const tok = Q.tok, sym = Q.sym; Q.htfT = Date.now();
  try {
    for (const h of (HTFS[Q.tf] || [])) {
      try { const d = await fj(`${HOSTS[Q.host].rest}klines?symbol=${sym}&interval=${h}&limit=500`); if (tok !== Q.tok || !Array.isArray(d)) continue; Q.htfC[h] = d.map(k => ({ t: +k[0], o: +k[1] + Q.ofs, h: +k[2] + Q.ofs, l: +k[3] + Q.ofs, c: +k[4] + Q.ofs, v: +k[5], tb: +k[9] })); } catch (e) { }
    }
    if (tok === Q.tok) { htfBuild(); Q.dirty = true; }
  } finally { Q.htfBusy = false; }
}
function emp() {
  const o = { S: [0, 0], M: [0, 0] };
  Q.all.forEach(z => z.tests.forEach(t => { if (t.res === 'berjalan') return; const a = o[z.tier]; a[0]++; if (t.res === 'ditahan') a[1]++; })); return o;
}

/* ---------- Kekuatan buyer / seller ---------- */
function calcStrength() {
  const px = Q.px; if (!px) return null; const A = Q.atr || px * 0.001, r = Math.max(A * 1.5, px * 0.0005);
  let b = 0, a = 0; for (const [p, q] of Q.bids) if (p >= px - r) b += q; for (const [p, q] of Q.asks) if (p <= px + r) a += q;
  const dom = b + a > 0 ? b / (b + a) * 100 : null;
  const cs = Q.c.slice(-20); let tv = 0, tb = 0; cs.forEach(k => { tv += k.v; tb += k.tb; }); const fc = tv > 0 ? tb / tv * 100 : null;
  let lb = 0, ls = 0; Q.flow.forEach(f => f.buy ? lb += f.q : ls += f.q); const fl = Q.flow.length >= 5 && lb + ls > 0 ? lb / (lb + ls) * 100 : null;
  const parts = [[dom, .4], [fc, .3], [fl, .3]].filter(x => x[0] != null); let w = 0, s = 0; parts.forEach(x => { s += x[0] * x[1]; w += x[1]; });
  const buyer = w ? s / w : 50;
  return { buyer, seller: 100 - buyer, dom, fc, fl, delta: (lb - ls) / Q.lot, lb: lb / Q.lot, ls: ls / Q.lot, r, bias: buyer >= 55 ? 'Buyer dominan' : buyer <= 45 ? 'Seller dominan' : 'Seimbang' };
}
function trendDir() {
  const S = Q.str; if (!S) return; const now = Date.now();
  if (!Q.dir) { Q.dir = S.buyer >= 50 ? 'buy' : 'sell'; Q.dirT = now; return; }
  if (now - Q.dirT < 20000) return;
  if (Q.dir === 'sell' && S.buyer >= 55) { Q.dir = 'buy'; Q.dirT = now; }
  else if (Q.dir === 'buy' && S.buyer <= 45) { Q.dir = 'sell'; Q.dirT = now; }
}
function followDir() {
  const px = Q.px, A = Q.atr || 1, m = .1 * A;
  if (Q.src === 'ema' && Q.emaV != null) {
    const e = Q.emaV; if (px > e + m) Q.dir = 'buy'; else if (px < e - m) Q.dir = 'sell'; else if (!Q.dir) Q.dir = px >= e ? 'buy' : 'sell';
    Q.dirWhy = `EMA${Q.emaN} = ${f2(e)}: harga ${f2(Math.abs(px - e))} $ di ${px >= e ? 'atas' : 'bawah'} EMA`; return;
  }
  if (Q.src === 'hhll' && Q.sw && Q.sw.H.length >= 2 && Q.sw.L.length >= 2) {
    const H = Q.sw.H.slice(-2), L = Q.sw.L.slice(-2); let d = null, why = '';
    if (H[1].p > H[0].p && L[1].p > L[0].p) { d = 'buy'; why = 'HH + HL (struktur naik)'; } else if (H[1].p < H[0].p && L[1].p < L[0].p) { d = 'sell'; why = 'LH + LL (struktur turun)'; }
    if (px > H[1].p + m) { d = 'buy'; why = `BOS naik: harga tembus swing high ${f2(H[1].p)}`; } else if (px < L[1].p - m) { d = 'sell'; why = `BOS turun: harga tembus swing low ${f2(L[1].p)}`; }
    if (!d) { d = Q.dir || (Q.str && Q.str.buyer >= 50 ? 'buy' : 'sell'); why = 'struktur campuran, mengikuti arah sebelumnya'; }
    Q.dir = d; Q.dirWhy = `HH/LL (swing ±${Q.swL}): ${why}`; return;
  }
  trendDir(); const S = Q.str;
  Q.dirWhy = S ? `tekanan buyer ${S.buyer.toFixed(0)}% vs seller ${S.seller.toFixed(0)}% (DOM + arus taker)` + (Q.src !== 'press' ? ' — data struktur belum cukup, memakai tekanan' : '') : 'menunggu data';
}
function applyOfs(v) {
  const d = v - Q.ofs; if (Math.abs(d) < 1e-9) return;
  Q.c.forEach(k => { k.o += d; k.h += d; k.l += d; k.c += d; }); Q.bids.forEach(x => { x[0] += d; }); Q.asks.forEach(x => { x[0] += d; });
  Object.values(Q.htfC).forEach(a => a.forEach(k => { k.o += d; k.h += d; k.l += d; k.c += d; }));
  Q.px += d; Q.ofs = v; Q.dirty = true; analyze(); htfBuild();
}
function calib() {
  if (!Q.c.length) return;
  if (!/^(XAU|PAXG)/.test(Q.sym)) { applyOfs(0); Q.ofsInfo = 'Offset broker hanya berlaku untuk simbol emas.'; return; }
  if (Q.ofsMode === 'off') { applyOfs(0); Q.ofsInfo = 'Offset off: harga murni Binance.'; return; }
  if (Q.ofsMode === 'man') {
    const usd = Q.ofsU === 'pt' ? Q.ofsMan * 0.01 : Q.ofsMan;
    if (Math.abs(usd) > 150) { applyOfs(0); Q.ofsInfo = `Offset manual ditolak: ${Q.ofsMan} ${Q.ofsU === 'pt' ? 'poin' : 'USD'} = ${f2(usd)} USD, terlalu besar. Catatan: 800 poin = 8,00 USD (1 poin = 0,01). Pakai satuan "poin" atau isi dalam USD.`; return; }
    applyOfs(usd); Q.ofsInfo = `Offset manual ${Q.ofsMan} ${Q.ofsU === 'pt' ? 'poin' : 'USD'} = ${usd >= 0 ? '+' : ''}${f2(usd)} USD dari harga Binance.`; return;
  }
  const fx = window.__FX, a = fx && fx.account;
  if (!a || !(+a.bid > 0)) { Q.ofsInfo = 'Offset auto: menunggu harga broker dari EA (belum ada snapshot bid/ask).'; return; }
  const age = a.priceTime ? Date.now() / 1000 - a.priceTime : 0;
  if (age > 120) { Q.ofsInfo = `Offset auto: harga broker sudah ${Math.round(age)} dtk tidak update, memakai offset terakhir (${f2(Q.ofs)}).`; return; }
  const mid = +a.ask > 0 ? (+a.bid + +a.ask) / 2 : +a.bid, tg = mid - (Q.px - Q.ofs);
  if (Math.abs(tg) > 150) { Q.ofsInfo = `Offset auto ditolak: selisih ${f2(tg)} terlalu besar (simbol broker ${a.priceSymbol || '?'} bukan emas?).`; return; }
  if (a.priceTime !== Q.ofsStamp) { Q.ofsStamp = a.priceTime; Q.ofsS.push(tg); if (Q.ofsS.length > 40) Q.ofsS.shift(); }
  if (Q.ofsS.length >= 3) { const s = [...Q.ofsS].sort((x, y) => x - y), med = s[s.length >> 1]; if (Math.abs(med - Q.ofs) >= .2) applyOfs(med); }
  Q.ofsInfo = `Broker ${a.priceSymbol || ''} ${f2(mid)} · offset ${Q.ofs >= 0 ? '+' : ''}${f2(Q.ofs)} dari Binance (median ${Q.ofsS.length} sampel)`;
}
function rescore() {
  const px = Q.px, c = Q.c; if (!px || !c.length) return;
  Q.str = calcStrength(); const S = Q.str || { buyer: 50, seller: 50 };
  const last = c.slice(-100), meanV = last.reduce((s, k) => s + k.v, 0) / (last.length || 1) || 1;
  const bidsOk = Q.bids.length && Q.asks.length, domLo = bidsOk ? Q.bids[Q.bids.length - 1][0] : null, domHi = bidsOk ? Q.asks[Q.asks.length - 1][0] : null;
  let bd = 0, ad = 0;
  if (bidsOk) { const bq = Q.bids.reduce((s, x) => s + x[1], 0), aq = Q.asks.reduce((s, x) => s + x[1], 0); bd = bq / Math.max(1e-9, Q.bids[0][0] - domLo); ad = aq / Math.max(1e-9, domHi - Q.asks[0][0]); }
  const sumIn = (arr, lo, hi) => { let s = 0; for (const x of arr) if (x[0] >= lo && x[0] <= hi) s += x[1]; return s; };
  const act0 = Q.all.filter(z => !z.broken);
  const fol = Q.mode === 'follow'; if (fol) followDir(); const wantS = !fol || Q.dir === 'sell', wantD = !fol || Q.dir === 'buy', lim = Q.maxZ + (fol ? 2 : 0);
  const pick = arr => { const r = arr.slice(0, lim); if (r.length && !r.some(z => z.tier === 'S')) { const s = arr.slice(lim).find(z => z.tier === 'S'); if (s) r[r.length - 1] = s; } return r; };
  const nl = Q.near > 0 ? Q.near * (Q.atr || 1) : Infinity;
  const dc = arr => { if (!(Q.gap > 0)) return arr; const g = Q.gap * (Q.atr || 1), out = []; for (const z of arr) { const i = out.findIndex(k => Math.abs(k.mid - z.mid) < g); if (i < 0) out.push(z); else if (z.tier === 'S' && out[i].tier === 'M') out[i] = z; } return out; };
  const sup = wantS ? pick(dc(act0.filter(z => z.type === 'S' && z.top > px && z.bot - px <= nl && pdOk(z)).sort((a, b) => a.bot - b.bot))) : [];
  const dem = wantD ? pick(dc(act0.filter(z => z.type === 'D' && z.bot < px && px - z.top <= nl && pdOk(z)).sort((a, b) => b.top - a.top))) : [];
  Q.zones = [...sup, ...dem];
  const E = emp();
  Q.zones.forEach(z => {
    const D = z.type === 'D', w = z.top - z.bot;
    z.inside = px <= z.top && px >= z.bot; z.dist = z.inside ? 0 : D ? px - z.top : z.bot - px;
    z.bidL = sumIn(Q.bids, z.bot, z.top) / Q.lot; z.askL = sumIn(Q.asks, z.bot, z.top) / Q.lot; z.volL = z.vol / Q.lot;
    z.cov = !bidsOk ? 0 : D ? (z.bot >= domLo ? 2 : z.top >= domLo ? 1 : 0) : (z.top <= domHi ? 2 : z.bot <= domHi ? 1 : 0);
    const prim = (D ? z.bidL : z.askL) * Q.lot, dens = D ? bd : ad, exp = dens * w, ratio = exp > 0 ? prim / exp : 0;
    z.nT = z.tests.length; z.held = z.tests.filter(t => t.res === 'ditahan').length; z.pend = z.tests.filter(t => t.res === 'berjalan').length;
    const WS_ = Q.wImp + Q.wFr + Q.wVol + Q.wDom + Q.wFlow || 1, nImp = Math.min(1, z.imp / 3), nFr = Q.frMode === 'accum' ? [.35, .6, .8, 1][Math.min(3, z.held)] : [1, .68, .4, .16][Math.min(3, z.nT)], nVol = Math.min(1, (z.vol / 4) / meanV / 2), nDom = z.cov === 0 ? 7 / 15 : Math.min(1, ratio / 3), nFlow = (D ? S.buyer : S.seller) / 100;
    const mImp = Q.wImp / WS_ * 100, mFr = Q.wFr / WS_ * 100, mVol = Q.wVol / WS_ * 100, mDom = Q.wDom / WS_ * 100, mFlow = Q.wFlow / WS_ * 100, sImp = nImp * mImp, sFresh = nFr * mFr, sVol = nVol * mVol, sDom = nDom * mDom, sFlow = nFlow * mFlow;
    let bonus = 0; z.conf = [];
    Q.htfZ.forEach(hz => {
      const ov = Math.min(z.top, hz.top) - Math.max(z.bot, hz.bot);
      if (hz.type === z.type) { if (ov > -0.2 * (Q.atr || 1)) { bonus += (hz.tier === 'S' ? 10 : 6) * (hz.tf === 'h1' || hz.tf === '1h' ? 1 : 1.3); z.conf.push({ tf: hz.tf, tier: hz.tier, ok: true }); } }
      else if (ov > 0) { bonus -= 6; z.conf.push({ tf: hz.tf, tier: hz.tier, ok: false }); }
    });
    z.bonus = Math.round(clamp(bonus, -12, 20));
    z.score = Math.round(clamp(sImp + sFresh + sVol + sDom + sFlow + z.bonus, 0, 100));
    z.pv = { imp: sImp, fresh: sFresh, vol: sVol, dom: sDom, flow: sFlow, htf: z.bonus }; z.pm = { imp: mImp, fresh: mFr, vol: mVol, dom: mDom, flow: mFlow };
    z.parts = `impuls ${sImp.toFixed(0)}/${mImp.toFixed(0)} · kesegaran ${sFresh.toFixed(0)}/${mFr.toFixed(0)} · volume ${sVol.toFixed(0)}/${mVol.toFixed(0)} · DOM ${sDom.toFixed(0)}/${mDom.toFixed(0)} · arus ${sFlow.toFixed(0)}/${mFlow.toFixed(0)} · HTF ${z.bonus >= 0 ? '+' : ''}${z.bonus}`;
    const ea = E[z.tier] || [0, 0], cal = ea[0] >= 15;
    z.hold = Math.round((cal ? clamp((ea[1] + 1) / (ea[0] + 2) + (z.score - 50) * .004 + Math.min(.06, .02 * z.held), .05, .95) : clamp(.30 + .60 * z.score / 100 + Math.min(.09, .03 * z.held), .08, .92)) * 100); z.holdSrc = cal ? `kalibrasi historis (${ea[0]} uji)` : 'heuristik (data uji sedikit)'; zoneExtras(z);
    z.ratio = ratio;
  });
  const ns = sup[0], nd = dem[0]; Q.eq = ns && nd && ns.bot > nd.top ? { lo: nd.top, hi: ns.bot, mid: (nd.top + ns.bot) / 2 } : null;
}

/* ---------- Pelacakan live ---------- */
function addLog(z, res) {
  Q.log.unshift({ ts: Date.now(), sess: sessOf(Date.now()), type: z.type, bot: z.bot, top: z.top, res, sym: Q.sym, tf: Q.tf });
  if (Q.log.length > 150) Q.log.length = 150; LSS('qd_log', Q.log);
  if (res === 'ditahan' || res === 'tembus') notify(`${res === 'ditahan' ? '✓ Zona ditahan' : '✗ Zona tembus'} · ${z.type === 'D' ? 'DEMAND' : 'SUPPLY'} ${f2(z.bot)}–${f2(z.top)}`, z.type);
}
function track() {
  const px = Q.px; if (!px) return;
  Q.zones.forEach(z => {
    const key = z.type + z.t, m = .1 * z.atr, inn = px <= z.top && px >= z.bot; let s = Q.zs[key];
    if (!s) { Q.zs[key] = { inn }; return; }
    if (!s.inn && inn) { s.inn = true; addLog(z, 'menyentuh'); }
    else if (s.inn && (px > z.top + m || px < z.bot - m)) { s.inn = false; addLog(z, (z.type === 'D' ? px > z.top : px < z.bot) ? 'ditahan' : 'tembus'); }
  });
}

/* ---------- Pembantu tampilan ---------- */
const COL = { S: '255,75,110', D: '45,245,163', M: '255,201,74' };
const fAge = ms => { const m = Math.max(0, Math.floor(ms / 60000)); if (m < 60) return m + ' mnt'; const h = Math.floor(m / 60); return h < 48 ? `${h} jam ${m % 60} mnt` : `${Math.floor(h / 24)} hari ${h % 24} jam`; };
const sessLeft = () => { const n = new Date(), h = n.getUTCHours() + n.getUTCMinutes() / 60, end = h < 8 ? 8 : h < 13 ? 13 : 24, m = Math.max(0, Math.round((end - h) * 60)); return `${Math.floor(m / 60)}j ${m % 60}m`; };
const setT = (id, t) => { const e = $(id); if (e && e.textContent !== t) e.textContent = t; };
const setH = (id, h) => { const e = $(id); if (e && e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; } };
const bar = (v, col) => `<span class="qd-bar"><i style="width:${clamp(v, 0, 100)}%;background:${col}"></i></span>`;
const scCol = s => s >= 70 ? 'var(--green)' : s >= 45 ? 'var(--amber)' : 'var(--red)';
const sideName = z => z.type === 'D' ? 'DEMAND' : 'SUPPLY', tierName = z => z.tier === 'M' ? 'MEDIUM' : 'STRONG';
const fDist = z => z.inside ? 'di dalam zona' : `${f2(z.dist)} $${pts(z.dist)}`;
const byKey = k => Q.zones.find(z => z.key === k) || null;
function domBins() {
  const x0 = Math.max((Q.atr || 1) * .25, 1e-8), e10 = Math.pow(10, Math.floor(Math.log10(x0))), stp = [1, 2, 5, 10].map(m => m * e10).find(v => v >= x0);
  const agg = arr => { const m = new Map(); arr.forEach(([p, q]) => { const k = Math.floor(p / stp + 1e-9); m.set(k, (m.get(k) || 0) + q); }); return [...m].map(([k, q]) => ({ p: k * stp, l: q / Q.lot })); };
  return { stp, A: agg(Q.asks), B: agg(Q.bids) };
}
function updWalls() {
  Q.bins = Q.bids.length ? domBins() : null; Q.walls = [];
  if (Q.bins) { const top = (a, s) => [...a].sort((x, y) => y.l - x.l).slice(0, 2).map(x => ({ p: x.p + Q.bins.stp / 2, l: x.l, side: s })); Q.walls = [...top(Q.bins.A, 'A'), ...top(Q.bins.B, 'B')]; }
}

/* ---------- Volume ---------- */
function volRatio(gi) { const a = Math.max(0, gi - 20); let s = 0, n = 0; for (let j = a; j < gi; j++) { s += Q.c[j].v; n++; } return n >= 5 ? { m: s / n, r: Q.c[gi].v / (s / n || 1) } : { m: Q.c[gi].v, r: 1 }; }

/* ---------- Gambar chart ---------- */
function draw() {
  const el = $('qdCv'), box = $('qdBox'), W = box.clientWidth || 600, H = box.clientHeight || 420, d = Math.min(ML ? 1.5 : 2, devicePixelRatio || 1);
  if (el.width !== Math.round(W * d) || el.height !== Math.round(H * d)) { el.width = Math.round(W * d); el.height = Math.round(H * d); }
  const c = el.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; Q.hit = [];
  const all = Q.c; if (all.length < 5) return;
  const small = W < 520, AX = 60, DP = Q.optDom ? (W < 700 ? 52 : 104) : 0, aw = W - AX - DP, pt = 34, pb = 22, vh = Q.optVol ? Math.round(clamp((H - pt - pb) * .17, 34, 84)) : 0, ch = Q.fxCvd ? Math.round(clamp((H - pt - pb) * .13, 30, 64)) : 0, ph = H - pt - pb - vh - ch;
  const N = all.length, n = Math.min(Q.n, N); Q.pan = clamp(Q.pan, 0, Math.max(0, N - n)); $('qdLiveBtn').hidden = Q.pan === 0;
  const end = N - Q.pan, start = Math.max(0, end - n), vis = all.slice(start, end), cw = aw / (Math.max(n, vis.length) + (Q.pan === 0 ? 4 : 1)); Q.cw = cw;
  const px = Q.px || all[N - 1].c; let lo = Infinity, hi = -Infinity; vis.forEach(k => { if (k.l < lo) lo = k.l; if (k.h > hi) hi = k.h; });
  const A = Q.atr || (hi - lo) / 30;
  if (Q.optZ) Q.zones.forEach(z => { if (z.top > hi && z.bot < hi + 5 * A) hi = z.top; if (z.bot < lo && z.top > lo - 5 * A) lo = z.bot; });
  { const fe = fvExtent(); if (fe) { if (fe.hi > hi && fe.hi < hi + 8 * A) hi = fe.hi; if (fe.lo < lo && fe.lo > lo - 8 * A) lo = fe.lo; } }
  if (Q.pan === 0) { if (px > hi) hi = px; if (px < lo) lo = px; }
  const pad = (hi - lo) * .06 || 1; lo -= pad; hi += pad; const Y = p => pt + (hi - p) / (hi - lo) * ph, X = i => (i - start) * cw;
  // grid
  c.strokeStyle = 'rgba(130,165,255,.07)'; c.lineWidth = 1; for (let i = 0; i <= 6; i++) { const y = Math.round(pt + ph * i / 6) + .5; c.beginPath(); c.moveTo(0, y); c.lineTo(aw + DP, y); c.stroke(); }
  // garis sesi
  c.font = '9px sans-serif';
  if (Q.optSess) for (let i = 1; i < vis.length; i++) { const a = sessOf(vis[i - 1].t), b = sessOf(vis[i].t); if (a !== b) { const x = Math.round(i * cw) + .5; c.strokeStyle = 'rgba(167,182,220,.2)'; c.setLineDash([2, 4]); c.beginPath(); c.moveTo(x, pt); c.lineTo(x, pt + ph); c.stroke(); c.setLineDash([]); c.fillStyle = SESS[b].c; c.fillText(SESS[b].n.toUpperCase(), x + 3, pt + 9); } }
  // label tanpa tabrakan
  const occ = [], place = y => { for (const dy of [0, 12, -12, 24, -24]) { const yy = y + dy; if (yy < pt + 9 || yy > pt + ph - 3) continue; if (!occ.some(o => Math.abs(o - yy) < 11)) { occ.push(yy); return yy; } } return null; };
  const tag = (txt, y, col, force, right) => { const yy = place(y); if (yy == null && !force) return; const y0 = yy == null ? y : yy; c.font = '700 9.5px sans-serif'; const w = c.measureText(txt).width + 8; c.fillStyle = 'rgba(5,10,24,.8)'; if (right) { c.fillRect(aw - w - 2, y0 - 9, w, 12); c.fillStyle = col; c.textAlign = 'right'; c.fillText(txt, aw - 6, y0); } else { c.fillRect(2, y0 - 9, w, 12); c.fillStyle = col; c.fillText(txt, 6, y0); } c.textAlign = 'left'; };
  // heatmap DOM historis
  if (Q.fxHeat && Q.heat.length > 1) drawHeat(c, { all, vis, start, cw, aw, lo, hi, Y });
  // premium / discount + OTE
  if (Q.fxPd && Q.ana && Q.ana.pd) { const pd = Q.ana.pd, x0 = Math.max(0, (Math.min(pd.ih, pd.il) - start) * cw), yH = Y(pd.H), yL = Y(pd.L), yE = Y(pd.EQ);
    c.fillStyle = 'rgba(255,75,110,.05)'; c.fillRect(x0, yH, aw - x0, yE - yH); c.fillStyle = 'rgba(45,245,163,.05)'; c.fillRect(x0, yE, aw - x0, yL - yE);
    c.fillStyle = 'rgba(53,224,255,.10)'; c.fillRect(x0, Y(pd.ote[1]), aw - x0, Y(pd.ote[0]) - Y(pd.ote[1])); c.strokeStyle = 'rgba(53,224,255,.5)'; c.lineWidth = 1; c.setLineDash([2, 3]); c.strokeRect(x0 + .5, Y(pd.ote[1]) + .5, aw - x0 - 1, Math.max(1, Y(pd.ote[0]) - Y(pd.ote[1]) - 1)); c.setLineDash([]);
    c.strokeStyle = 'rgba(255,201,74,.6)'; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(x0, yE); c.lineTo(aw, yE); c.stroke(); c.setLineDash([]);
    c.strokeStyle = 'rgba(167,182,220,.35)'; c.setLineDash([1, 4]); c.beginPath(); c.moveTo(x0, yH); c.lineTo(aw, yH); c.moveTo(x0, yL); c.lineTo(aw, yL); c.stroke(); c.setLineDash([]);
    tag(`PD EQ ${f2(pd.EQ)}`, yE - 3, '#ffd25e', false, true); tag(`OTE ${pd.oteSide} ${f2(pd.ote[0])}–${f2(pd.ote[1])}`, Y(pd.ote[1]) + 10, '#7ce8ff', false, true); }
  // volume profile (VP) + POC / value area
  if (Q.optVp && vis.length > 4) {
    const NB = 48, stp = (hi - lo) / NB, vp = new Array(NB).fill(0);
    vis.forEach(k => { const a = clamp(Math.floor((k.l - lo) / stp), 0, NB - 1), b = clamp(Math.floor((k.h - lo) / stp), 0, NB - 1), sh = k.v / (b - a + 1); for (let j = a; j <= b; j++) vp[j] += sh; });
    let poc = 0, tot = 0; vp.forEach((v, j) => { tot += v; if (v > vp[poc]) poc = j; });
    let l2 = poc, h2 = poc, acc = vp[poc]; while (acc < tot * .7 && (l2 > 0 || h2 < NB - 1)) { const dn = l2 > 0 ? vp[l2 - 1] : -1, up = h2 < NB - 1 ? vp[h2 + 1] : -1; if (dn >= up) { l2--; acc += vp[l2]; } else { h2++; acc += vp[h2]; } }
    const wmax = aw * .2; vp.forEach((v, j) => { const y1 = Y(lo + (j + 1) * stp), y2 = Y(lo + j * stp), w = v / (vp[poc] || 1) * wmax; c.fillStyle = j === poc ? 'rgba(168,85,247,.40)' : (j >= l2 && j <= h2 ? 'rgba(168,85,247,.20)' : 'rgba(168,85,247,.09)'); c.fillRect(aw - w, y1, w, Math.max(1, y2 - y1 - 1)); });
    const yp = Y(lo + (poc + .5) * stp); c.strokeStyle = 'rgba(192,132,252,.85)'; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(0, yp); c.lineTo(aw, yp); c.stroke(); c.setLineDash([]);
    [lo + (h2 + 1) * stp, lo + l2 * stp].forEach(p => { const y = Y(p); c.strokeStyle = 'rgba(192,132,252,.35)'; c.setLineDash([1, 4]); c.beginPath(); c.moveTo(aw - wmax, y); c.lineTo(aw, y); c.stroke(); c.setLineDash([]); });
    tag(`POC ${f2(lo + (poc + .5) * stp)}`, yp - 3, '#c084fc', false, false);
  }
  // EQ band
  if (Q.optZ && Q.eq) { c.fillStyle = 'rgba(53,224,255,.06)'; c.fillRect(0, Y(Q.eq.hi), aw, Y(Q.eq.lo) - Y(Q.eq.hi)); }
  // zona HTF
  const htfs = Q.optHtf ? Q.htfZ.filter(z => z.top >= lo && z.bot <= hi).sort((a, b) => Math.abs(a.mid - px) - Math.abs(b.mid - px)).slice(0, small ? 3 : 5) : [];
  htfs.forEach(z => { const y1 = Y(z.top), y2 = Y(z.bot), h = Math.max(2, y2 - y1); c.fillStyle = 'rgba(169,139,255,.07)'; c.fillRect(0, y1, aw, h); c.strokeStyle = 'rgba(169,139,255,.85)'; c.lineWidth = 1; c.setLineDash([4, 3]); c.strokeRect(.5, y1 + .5, aw - 1, h - 1); c.setLineDash([]); });
  // zona tembus
  if (Q.optBrk) Q.all.forEach(z => { if (!z.broken || z.brokenJ == null || z.top < lo || z.bot > hi) return; const xb = X(z.brokenJ) + cw; if (xb < 0) return; const x0 = Math.max(0, X(z.i)), y1 = Y(z.top), y2 = Y(z.bot); c.strokeStyle = z.type === 'D' ? 'rgba(45,245,163,.4)' : 'rgba(255,75,110,.4)'; c.lineWidth = 1; c.setLineDash([2, 3]); c.strokeRect(x0 + .5, y1 + .5, Math.max(2, xb - x0), Math.max(2, y2 - y1)); c.setLineDash([]); c.fillStyle = 'rgba(167,182,220,.65)'; c.font = '9px sans-serif'; c.fillText(`${z.tier === 'M' ? 'M ' : ''}${z.type} tembus`, x0 + 3, y1 - 2); });
  // zona SnD aktif
  const zs = Q.optZ ? Q.zones.filter(z => X(z.i) < aw && Y(z.bot) > pt && Y(z.top) < pt + ph) : [];
  zs.forEach(z => {
    const D = z.type === 'D', M = z.tier === 'M', sel = Q.sel === z.key, x0 = Math.max(0, X(z.i)), y1 = Y(z.top), y2 = Y(z.bot), h = Math.max(2, y2 - y1), col = M ? COL.M : D ? COL.D : COL.S;
    c.fillStyle = `rgba(${col},${sel ? .27 : M ? .13 : .15})`; c.fillRect(x0, y1, aw - x0, h);
    c.strokeStyle = `rgba(${col},${sel ? 1 : M ? .75 : .6})`; c.lineWidth = sel ? 2 : 1; c.strokeRect(x0 + .5, y1 + .5, aw - x0 - 1, h - 1);
    if (Q.optMid) { const ym = Y(z.mid); c.strokeStyle = M ? 'rgba(255,255,255,.85)' : '#ffd25e'; c.lineWidth = 1.2; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(x0, ym); c.lineTo(aw, ym); c.stroke(); c.setLineDash([]); }
    Q.hit.push({ z, x0, y1, y2: y1 + h });
  });
  // candle
  vis.forEach((k, i) => { const x = i * cw + cw / 2, up = k.c >= k.o, col = up ? '#2df5a3' : '#ff4b6e', bw = Math.max(1, cw * .68); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 1; c.beginPath(); c.moveTo(x, Y(k.h)); c.lineTo(x, Y(k.l)); c.stroke(); const y1 = Y(Math.max(k.o, k.c)), y2 = Y(Math.min(k.o, k.c)); c.fillRect(x - bw / 2, y1, bw, Math.max(1, y2 - y1)); });
  // garis EMA
  if (Q.optEma && N > 3) { const kk = 2 / (Q.emaN + 1); let e = all[0].c, st = false; c.beginPath(); for (let g = 0; g < N; g++) { e = all[g].c * kk + e * (1 - kk); const sl = g - start; if (sl >= 0 && sl < vis.length) { const x = sl * cw + cw / 2, y = Y(e); if (st) c.lineTo(x, y); else c.moveTo(x, y); st = true; } } c.strokeStyle = 'rgba(56,189,248,.85)'; c.lineWidth = 1.4; c.stroke(); }
  // pin titik uji zona (#1, #2 ...)
  if (Q.optPin && Q.optZ) zs.forEach(z => {
    const sel = Q.sel === z.key, sup = z.type === 'S'; let pv = null;
    z.tests.forEach((t, ti) => { const sl = t.j - start; if (sl < 0 || sl >= vis.length) return; const k = all[t.j]; if (!k) return; const x = sl * cw + cw / 2, y = Y(sup ? k.h : k.l);
      if (pv) { c.strokeStyle = 'rgba(245,158,11,.5)'; c.lineWidth = 1; c.setLineDash([2, 2]); c.beginPath(); c.moveTo(pv.x, pv.y); c.lineTo(x, y); c.stroke(); c.setLineDash([]); } pv = { x, y };
      c.fillStyle = t.res === 'tembus' ? '#ff4b6e' : t.res === 'berjalan' ? '#a7b6dc' : '#f59e0b'; c.beginPath(); c.arc(x, y, sel ? 4.2 : 3, 0, 6.2832); c.fill();
      if (sel || zs.length <= 3) { const txt = `#${ti + 1}${t.res === 'ditahan' ? '✓' : t.res === 'tembus' ? '✗' : '…'}`; c.font = '700 9px sans-serif'; const w = c.measureText(txt).width + 6, yy = sup ? y - 12 : y + 14; c.fillStyle = 'rgba(11,16,28,.92)'; c.fillRect(x - w / 2, yy - 9, w, 12); c.strokeStyle = '#f59e0b'; c.lineWidth = 1; c.strokeRect(x - w / 2, yy - 9, w, 12); c.fillStyle = '#fbbf24'; c.textAlign = 'center'; c.fillText(txt, x, yy); c.textAlign = 'left'; } });
  });
  // likuiditas: EQH/EQL + sweep
  if (Q.fxLiq && Q.ana) {
    Q.ana.liq.pools.forEach(p => { const act = p.state === 'aktif', xs = Math.max(0, (p.i - start) * cw), xe = act ? aw : Math.min(aw, (p.k - start) * cw + cw / 2), y = Y(p.price); if (p.price < lo || p.price > hi || xe <= 0 || xs > aw) return;
      c.strokeStyle = act ? (p.type === 'EQH' ? 'rgba(255,176,46,.9)' : 'rgba(53,224,255,.9)') : 'rgba(167,182,220,.4)'; c.lineWidth = 1.2; c.setLineDash(act ? [6, 3] : [2, 3]); c.beginPath(); c.moveTo(xs, y); c.lineTo(xe, y); c.stroke(); c.setLineDash([]);
      if (act) tag(`${p.type} ×${p.n} ${f2(p.price)}`, y - 3, p.type === 'EQH' ? '#ffb02e' : '#7ce8ff', false, false); });
    Q.ana.liq.sweeps.forEach(s => { const sl = s.idx - start; if (sl < 0 || sl >= vis.length) return; const k = all[s.idx], x = sl * cw + cw / 2, bear = s.dir === 'bear', y = bear ? Math.max(pt + 12, Y(k.h) - 10) : Math.min(pt + ph - 8, Y(k.l) + 10), sz = 5; c.fillStyle = bear ? '#ff4b6e' : '#2df5a3'; c.strokeStyle = '#05070f'; c.lineWidth = 1; c.beginPath(); if (bear) { c.moveTo(x - sz, y - sz); c.lineTo(x + sz, y - sz); c.lineTo(x, y + sz); } else { c.moveTo(x - sz, y + sz); c.lineTo(x + sz, y + sz); c.lineTo(x, y - sz); } c.closePath(); c.fill(); c.stroke(); c.font = '700 8.5px sans-serif'; c.textAlign = 'center'; c.fillStyle = bear ? '#ff8aa0' : '#6dffc0'; c.fillText(bear ? 'BSL✕' : 'SSL✕', x, bear ? y - sz - 3 : y + sz + 10); c.textAlign = 'left'; });
  }
  // absorpsi (ABS)
  if (Q.fxCvd && Q.ana) Q.ana.abs.forEach(a => { if (!a.ctx) return; const sl = a.idx - start; if (sl < 0 || sl >= vis.length) return; const k = all[a.idx], x = sl * cw + cw / 2, bull = a.dir === 'bull', y = bull ? Math.min(pt + ph - 8, Y(k.l) + 12) : Math.max(pt + 10, Y(k.h) - 12); c.fillStyle = bull ? 'rgba(45,245,163,.85)' : 'rgba(255,75,110,.85)'; c.beginPath(); c.arc(x, y, 6, 0, 6.2832); c.fill(); c.fillStyle = '#05070f'; c.font = '800 8px sans-serif'; c.textAlign = 'center'; c.fillText('A', x, y + 3); c.textAlign = 'left'; });
  // berita (garis rilis + jendela)
  if (Q.fxNews && Q.nws.ev.length) { const tf = TFMS[Q.tf] || 9e5; Q.nws.ev.forEach(e => { const x = ((e.t - all[0].t) / tf - start) * cw + cw / 2; if (x < -5 || x > aw + 5) return; const w0 = Q.nwPre * 6e4 / tf * cw, w1 = Q.nwPost * 6e4 / tf * cw; c.fillStyle = 'rgba(255,176,46,.07)'; c.fillRect(Math.max(0, x - w0), pt, Math.min(aw, x + w1) - Math.max(0, x - w0), ph); c.strokeStyle = 'rgba(255,176,46,.8)'; c.lineWidth = 1; c.setLineDash([5, 3]); c.beginPath(); c.moveTo(x, pt); c.lineTo(x, pt + ph); c.stroke(); c.setLineDash([]); c.font = '700 9px sans-serif'; const lb = `📰 ${e.ccy} ${e.title.slice(0, 18)}`, w = c.measureText(lb).width + 6; c.fillStyle = 'rgba(5,10,24,.85)'; c.fillRect(Math.min(aw - w, x + 2), pt + 14, w, 12); c.fillStyle = '#ffd25e'; c.fillText(lb, Math.min(aw - w, x + 2) + 3, pt + 23); }); }
  // rencana trade (zona terpilih)
  drawLq(c, { aw, lo, hi, Y, tag, small, ph }); drawFv(c, { X, Y, aw, lo, hi, cw, tag, small });
  if (Q.fxPlan && Q.plan && Q.plan.zkey === Q.sel) { const p = Q.plan, xr = aw * .72;
    c.fillStyle = 'rgba(255,75,110,.09)'; c.fillRect(xr, Math.min(Y(p.entry), Y(p.sl)), aw - xr, Math.abs(Y(p.sl) - Y(p.entry))); if (p.tps[0]) { c.fillStyle = 'rgba(45,245,163,.08)'; c.fillRect(xr, Math.min(Y(p.entry), Y(p.tps[0].p)), aw - xr, Math.abs(Y(p.tps[0].p) - Y(p.entry))); }
    const ln = (pr, col, dash) => { if (pr < lo || pr > hi) return; c.strokeStyle = col; c.lineWidth = 1.4; c.setLineDash(dash); c.beginPath(); c.moveTo(xr, Y(pr)); c.lineTo(aw, Y(pr)); c.stroke(); c.setLineDash([]); };
    ln(p.entry, '#ffffff', [5, 3]); ln(p.sl, '#ff4b6e', []); p.tps.forEach(t => ln(t.p, '#2df5a3', [5, 3]));
    tag(`${p.side} ENTRY ${f2(p.entry)}`, Y(p.entry) - 3, '#ffffff', true, true); tag(`SL ${f2(p.sl)} · ${f2(p.risk)}$`, Y(p.sl) - 3, '#ff8aa0', true, true); p.tps.forEach((t, i) => tag(`TP${i + 1} ${f2(t.p)} · ${t.r.toFixed(1)}R`, Y(t.p) - 3, '#6dffc0', true, true)); }
  // volume + penanda volume tak biasa
  const volInfo = vis.map((k, i) => volRatio(start + i));
  if (vh) {
    const y0 = pt + ph + 8, y1 = pt + ph + vh - 2, hh = Math.max(8, y1 - y0); let sv = 0; vis.forEach(k => { sv += k.v; }); const cap = Math.max(1e-9, Math.min(Math.max(...vis.map(k => k.v)), 5 * sv / vis.length));
    c.strokeStyle = 'rgba(130,165,255,.18)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, pt + ph + 3.5); c.lineTo(aw + DP, pt + ph + 3.5); c.stroke();
    vis.forEach((k, i) => { const x = i * cw + cw / 2, bw = Math.max(1, cw * .68), up = k.c >= k.o, r = volInfo[i].r, hi2 = r >= Q.volTh, ex = r >= Q.volTh * 1.5, hg = Math.max(1, Math.min(1, k.v / cap) * hh); c.fillStyle = ex ? '#ffc94a' : hi2 ? (up ? 'rgba(45,245,163,.95)' : 'rgba(255,75,110,.95)') : (up ? 'rgba(45,245,163,.36)' : 'rgba(255,75,110,.36)'); c.fillRect(x - bw / 2, y1 - hg, bw, hg); });
    c.beginPath(); volInfo.forEach((v, i) => { const x = i * cw + cw / 2, y = y1 - Math.min(1, v.m / cap) * hh; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.strokeStyle = 'rgba(53,224,255,.85)'; c.lineWidth = 1; c.stroke();
    const lm = volInfo[volInfo.length - 1].m, yt = y1 - Math.min(1, lm * Q.volTh / cap) * hh; c.strokeStyle = 'rgba(255,201,74,.7)'; c.lineWidth = 1; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(0, yt); c.lineTo(aw, yt); c.stroke(); c.setLineDash([]);
    c.font = '9px sans-serif'; c.fillStyle = 'rgba(5,10,24,.8)'; c.fillRect(2, y0 - 6, small ? 52 : 118, 12); c.fillStyle = '#7384b4'; c.fillText(small ? 'VOL' : `VOL (lot) · ◆ ≥ ${Q.volTh}× MA20`, 5, y0 + 3);
    c.fillStyle = '#a7b6dc'; c.fillText(lotF(cap / Q.lot), W - AX + 6, y0 + 3);
  }
  if (Q.optVol) vis.forEach((k, i) => { const r = volInfo[i].r; if (r < Q.volTh) return; const ex = r >= Q.volTh * 1.5, x = i * cw + cw / 2, y = Math.max(pt + 8, Y(k.h) - 8), s = ex ? 5.5 : 3.8; c.fillStyle = '#ffc94a'; c.strokeStyle = '#1c1300'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath(); c.fill(); c.stroke(); if (ex && cw >= 4) { c.font = '700 9px sans-serif'; c.fillStyle = '#ffd25e'; c.textAlign = 'center'; c.fillText(r.toFixed(1) + '×', x, y - s - 3); c.textAlign = 'left'; } });
  // panel CVD
  if (ch) {
    const y0 = pt + ph + vh + 8, y1 = pt + ph + vh + ch - 2, hh = Math.max(8, y1 - y0); c.strokeStyle = 'rgba(130,165,255,.18)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, pt + ph + vh + 3.5); c.lineTo(aw + DP, pt + ph + vh + 3.5); c.stroke();
    let cum = 0; const cv = new Array(N), dl = new Array(N); for (let g = 0; g < N; g++) { dl[g] = 2 * all[g].tb - all[g].v; cum += dl[g]; cv[g] = cum; }
    const base = start > 0 ? cv[start - 1] : 0; let mn = 0, mx = 0, dm = 1e-9; for (let j = 0; j < vis.length; j++) { const r = cv[start + j] - base; if (r < mn) mn = r; if (r > mx) mx = r; dm = Math.max(dm, Math.abs(dl[start + j])); }
    const rg = (mx - mn) || 1, Yc = v => y1 - (v - mn) / rg * hh, zy = Yc(0);
    c.strokeStyle = 'rgba(167,182,220,.3)'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(0, zy); c.lineTo(aw, zy); c.stroke(); c.setLineDash([]);
    for (let j = 0; j < vis.length; j++) { const d = dl[start + j], hgt = Math.abs(d) / dm * hh * .35, x = j * cw + cw / 2, bw = Math.max(1, cw * .6); c.fillStyle = d >= 0 ? 'rgba(45,245,163,.32)' : 'rgba(255,75,110,.32)'; c.fillRect(x - bw / 2, d >= 0 ? zy - hgt : zy, bw, hgt); }
    c.beginPath(); for (let j = 0; j < vis.length; j++) { const x = j * cw + cw / 2, y = Yc(cv[start + j] - base); if (j) c.lineTo(x, y); else c.moveTo(x, y); } c.strokeStyle = '#ffb02e'; c.lineWidth = 1.5; c.stroke();
    const dv = Q.ana && Q.ana.cvDiv; c.font = '9px sans-serif'; c.fillStyle = 'rgba(5,10,24,.8)'; c.fillRect(2, y0 - 6, small ? 52 : 150, 12); c.fillStyle = '#ffb02e'; c.fillText(small ? 'CVD' : `CVD (lot)${dv ? (dv.dir === 'bear' ? ' · DIV ▼' : ' · DIV ▲') : ''}`, 5, y0 + 3); c.fillStyle = '#a7b6dc'; c.fillText(lot3((cv[end - 1] - base) / Q.lot), W - AX + 6, y0 + 3);
  }
  // EQ line
  if (Q.optZ && Q.eq) { const ye = Y(Q.eq.mid); c.strokeStyle = '#35e0ff'; c.lineWidth = 1.1; c.setLineDash([8, 5]); c.beginPath(); c.moveTo(0, ye); c.lineTo(aw, ye); c.stroke(); c.setLineDash([]); tag(`EQ ${f2(Q.eq.mid)}`, ye - 3, '#35e0ff', true, false); }
  // dinding DOM
  if (Q.optWall) Q.walls.forEach(w => { if (w.p < lo || w.p > hi) return; const y = Y(w.p), col = w.side === 'A' ? '255,75,110' : '45,245,163'; c.strokeStyle = `rgba(${col},.7)`; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, y); c.lineTo(aw, y); c.stroke(); tag(small ? `W ${lotF(w.l)}` : `WALL ${w.side === 'A' ? 'ASK' : 'BID'} ${lotF(w.l)} lot`, y - 3, w.side === 'A' ? '#ff8aa0' : '#6dffc0', false, false); });
  // label zona (dipasang terakhir; terpilih & skor tertinggi diprioritaskan)
  [...zs].sort((a, b) => (Q.sel === b.key) - (Q.sel === a.key) || b.score - a.score).forEach(z => {
    const D = z.type === 'D', M = z.tier === 'M', y1 = Y(z.top), h = Math.max(2, Y(z.bot) - y1), hh = z.conf && z.conf.some(x => x.ok) ? ' ' + z.conf.filter(x => x.ok).map(x => TFL[x.tf] + '✓').join('') : '';
    tag(small ? `${D ? 'D' : 'S'}${M ? '·M' : ''} ${z.score}·${z.hold}%` : `${sideName(z)} ${tierName(z)} ${z.score} · ${z.hold}%${hh}`, h >= 15 ? y1 + 11 : y1 - 3, M ? '#ffd25e' : D ? '#2df5a3' : '#ff6b87', Q.sel === z.key, true);
  });
  if (!small) htfs.forEach(z => { const y1 = Y(z.top), h = Math.max(2, Y(z.bot) - y1); tag(`${TFL[z.tf]} ${z.tier === 'S' ? 'STRONG' : 'MEDIUM'} ${sideName(z)}`, h >= 13 ? y1 + 10 : y1 - 2, '#c9b8ff', false, true); });
  // profil DOM
  if (Q.optDom && DP > 0) {
    const x0 = aw + 6, wmax = DP - 10, NB = 90, step = (hi - lo) / NB, bk = new Array(NB).fill(0).map(() => [0, 0]);
    Q.bids.forEach(([p, q]) => { if (p >= lo && p <= hi) bk[clamp(Math.floor((hi - p) / step), 0, NB - 1)][0] += q; });
    Q.asks.forEach(([p, q]) => { if (p >= lo && p <= hi) bk[clamp(Math.floor((hi - p) / step), 0, NB - 1)][1] += q; });
    let mx = 0; bk.forEach(b => { mx = Math.max(mx, b[0], b[1]); }); c.fillStyle = 'rgba(255,255,255,.03)'; c.fillRect(x0 - 2, pt, DP - 4, ph);
    if (mx > 0) bk.forEach((b, i) => { const y = pt + i * step / (hi - lo) * ph, hh = Math.max(1, step / (hi - lo) * ph - .5); if (b[0] > 0) { c.fillStyle = 'rgba(45,245,163,.7)'; const l = Math.sqrt(b[0] / mx) * wmax; c.fillRect(x0 + wmax - l, y, l, hh); } if (b[1] > 0) { c.fillStyle = 'rgba(255,75,110,.7)'; const l = Math.sqrt(b[1] / mx) * wmax; c.fillRect(x0 + wmax - l, y, l, hh); } });
    c.fillStyle = '#7384b4'; c.font = '9px sans-serif'; c.fillText('DOM', x0, pt - 5);
  }
  // sumbu harga + tag zona terpilih
  c.fillStyle = '#a7b6dc'; c.font = '10px sans-serif'; for (let i = 0; i <= 6; i++) { const p = hi - (hi - lo) * i / 6; c.fillText(f2(p), W - AX + 6, clamp(pt + ph * i / 6 + 3, 12, pt + ph)); }
  const sz = zs.find(z => z.key === Q.sel); if (sz) { const col = sz.tier === 'M' ? '#ffc94a' : sz.type === 'D' ? '#2df5a3' : '#ff4b6e'; [[sz.top, Y(sz.top) + 1], [sz.bot, Y(sz.bot) - 1]].forEach(([p, y]) => { y = clamp(y, pt + 8, pt + ph - 8); c.fillStyle = col; c.fillRect(W - AX + 1, y - 8, AX - 2, 16); c.fillStyle = '#04110c'; c.font = '700 10px sans-serif'; c.fillText(f2(p), W - AX + 5, y + 3.5); }); }
  // sumbu waktu
  const per = Math.max(1, Math.round(vis.length / (W < 700 ? 4 : 7))); c.fillStyle = '#7384b4'; c.font = '9px sans-serif';
  for (let i = 0; i < vis.length; i += per) { const t = vis[i].t, lab = Q.tf === '1h' || Q.tf === '4h' ? wib(t, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) : wib(t, { hour: '2-digit', minute: '2-digit', hour12: false }); c.fillText(lab, i * cw, H - 7); }
  // harga live
  const yp = clamp(Y(px), pt, pt + ph); c.strokeStyle = '#ffc94a'; c.lineWidth = 1; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(0, yp); c.lineTo(W - AX, yp); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#ffc94a'; c.fillRect(W - AX + 1, yp - 8, AX - 2, 16); c.fillStyle = '#1c1300'; c.font = '700 10px sans-serif'; c.fillText(f2(px), W - AX + 5, yp + 3.5);
  // crosshair
  const m = Q.mouse; if (m && !(Q.drag && Q.drag.moved) && m.x >= 0 && m.x <= aw && m.y >= pt && m.y <= pt + ph + vh + ch) {
    const inP = m.y <= pt + ph; c.strokeStyle = 'rgba(238,243,255,.35)'; c.lineWidth = 1; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(m.x, pt); c.lineTo(m.x, pt + ph + vh + ch); if (inP) { c.moveTo(0, m.y); c.lineTo(W - AX, m.y); } c.stroke(); c.setLineDash([]);
    const p = inP ? hi - (m.y - pt) / ph * (hi - lo) : px; if (inP) { c.fillStyle = '#2a3a6e'; c.fillRect(W - AX + 1, m.y - 8, AX - 2, 16); c.fillStyle = '#fff'; c.font = '10px sans-serif'; c.fillText(f2(p), W - AX + 5, m.y + 3.5); }
    const ki = clamp(Math.floor(m.x / cw), 0, vis.length - 1), k = vis[ki], dl = p - px, vi = volInfo[ki];
    if (k) { c.fillStyle = 'rgba(5,10,24,.8)'; c.fillRect(2, H - 34, Math.min(aw, 620), 14); c.fillStyle = '#a7b6dc'; c.font = '10px sans-serif'; c.fillText(`${wib(k.t, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })}  O ${f2(k.o)}  H ${f2(k.h)}  L ${f2(k.l)}  C ${f2(k.c)}  Vol ${lotF(k.v / Q.lot)} lot (${vi.r.toFixed(1)}×)  ·  Δ harga ${dl >= 0 ? '+' : ''}${f2(dl)} $ ${isGold() ? '(' + Math.round(Math.abs(dl) * 100) + 'p)' : ''}`, 6, H - 24); }
  }
}

/* ---------- Kartu zona & panel ---------- */
const htfCell = z => z.conf && z.conf.length ? z.conf.map(x => `<span class="qd-badge ${x.ok ? 'ST' : 'M'}" title="${x.ok ? 'bertumpuk dengan zona ' + TFL[x.tf] + (x.tier === 'S' ? ' Strong' : ' Medium') + ' sejenis' : 'berada di dalam zona ' + TFL[x.tf] + ' berlawanan'}">${TFL[x.tf]}${x.tier === 'S' ? '' : '·M'} ${x.ok ? '✓' : '⚠'}</span>`).join(' ') : '';
const sessTally = z => { const o = { asia: [0, 0, 0], london: [0, 0, 0], ny: [0, 0, 0] }; z.tests.forEach(t => { const a = o[t.sess]; a[0]++; if (t.res === 'ditahan') a[1]++; else if (t.res === 'tembus') a[2]++; }); return o; };
const domTxt = z => z.cov === 0 ? 'di luar DOM' : (z.cov === 1 ? '~' : '') + lotF(z.type === 'D' ? z.bidL : z.askL) + ' lot';
function zoneDetail(z) {
  const pv = z.pv || {}, pm = z.pm || {}, mx = (v, d) => v == null ? d : Math.round(v), bars = [['Impuls', pv.imp, mx(pm.imp, 30)], ['Kesegaran', pv.fresh, mx(pm.fresh, 25)], ['Volume', pv.vol, mx(pm.vol, 20)], ['DOM', pv.dom, mx(pm.dom, 15)], ['Arus', pv.flow, mx(pm.flow, 10)], ['HTF', pv.htf, 20]], w = z.top - z.bot, tl = sessTally(z);
  return `<div class="qd-zd"><div class="qd-bk">${bars.map(([l, v, m]) => `<div class="qd-bki"><span>${l}</span><div class="qd-bar2"><i style="width:${m ? clamp(Math.abs(v || 0) / m * 100, 0, 100) : 0}%;background:${(v || 0) < 0 ? 'var(--red)' : 'linear-gradient(90deg,var(--green),var(--cyan))'}"></i></div><b>${Math.round(v || 0)}/${m}</b></div>`).join('')}</div>
  <div class="qd-kv"><div><span>Lebar zona</span><b>${f2(w)} $${pts(w)}</b></div><div><span>Titik 50%</span><b>${f2(z.mid)}</b></div><div><span>Umur zona</span><b>${fAge(Date.now() - z.t)}</b></div><div><span>Impuls</span><b>${f2(z.imp)}× ATR</b></div>
  <div><span>Vol formasi</span><b>${lotF(z.volL)} lot</b></div><div><span>DOM di zona (bid / ask)</span><b>${z.cov === 0 ? 'di luar DOM' : lotF(z.bidL) + ' / ' + lotF(z.askL) + ' lot'}</b></div>
  <div style="grid-column:1/-1"><span>Diuji per sesi (✓ ditahan · ✗ tembus)</span><b>${Object.keys(SESS).map(k => `<span class="qd-sess" style="color:${SESS[k].c};font:700 11px var(--fm);text-transform:none;letter-spacing:0">${SESS[k].n} ${tl[k][0]}× <small>${tl[k][1]}✓ ${tl[k][2]}✗</small></span>`).join('')}</b></div>
  <div style="grid-column:1/-1"><span>Sumber peluang tahan</span><b>${z.holdSrc}</b></div></div>
  <div class="qd-acts"><button class="btn ghost" data-act="copy" data-key="${z.key}">Salin level</button><button class="btn ghost" data-act="focus" data-key="${z.key}">Fokus di chart</button><button class="btn ghost" data-act="plan" data-key="${z.key}">Rencana trade ▸</button></div></div>`;
}
function zoneCard(z) {
  const M = z.tier === 'M', sel = Q.sel === z.key, near = !z.inside && z.dist <= .5 * (Q.atr || 1), st = z.inside ? '<b class="warn">● sedang diuji</b>' : near ? '<span class="qd-near">⚡ mendekati</span>' : z.nT === 0 ? 'fresh' : '';
  return `<div class="qd-zc ${z.type} ${M ? 'M' : ''} ${sel ? 'sel' : ''}" data-key="${z.key}">
    <div class="qd-zt"><span class="qd-badge ${z.type}">${sideName(z)}</span><span class="qd-badge ${M ? 'M' : 'ST'}">${tierName(z)}</span>${gradeBadge(z)}<span class="qd-zr">${f2(z.bot)} – ${f2(z.top)}</span></div>
    <div class="qd-zm"><span>${fDist(z)}</span><span>${st}</span><span>${htfCell(z)}${fxBadges(z)}</span></div>
    <div class="qd-zs"><div class="qd-sbar"><b style="color:${scCol(z.score)}">${z.score}</b><div class="qd-bar2"><i style="width:${z.score}%;background:${scCol(z.score)}"></i></div></div><span>tahan <b>${z.hold}%</b></span><span>uji <b>${z.nT}×</b> <small>${z.held}✓</small></span><span>DOM <b>${domTxt(z)}</b></span></div>
    ${sel ? zoneDetail(z) : ''}</div>`;
}
function matrixTable() {
  const px = Q.px, sup = Q.zones.filter(zflt).filter(z => z.type === 'S').sort((a, b) => b.bot - a.bot), dem = Q.zones.filter(zflt).filter(z => z.type === 'D').sort((a, b) => b.top - a.top);
  const row = z => `<tr><td><span class="qd-badge ${z.type}">${sideName(z)}</span></td><td><span class="qd-badge ${z.tier === 'M' ? 'M' : 'ST'}">${tierName(z)}</span> ${gradeBadge(z)}</td><td>${htfCell(z) || '<span class="qd-sub">—</span>'}</td><td class="mono">${f2(z.bot)} – ${f2(z.top)}<div class="qd-sub">50%: ${f2(z.mid)}</div></td><td class="mono">${fDist(z)}</td><td class="mono ${z.type === 'D' ? 'pos' : 'neg'}">${domTxt(z)}</td><td class="mono">${lotF(z.volL)} lot</td><td class="mono">${z.nT}×<div class="qd-sub">${z.held} ditahan</div></td><td class="mono"><b>${z.hold}%</b><div class="qd-sub">${z.holdSrc}</div></td><td title="${z.parts}">${bar(z.score, scCol(z.score))}<b>${z.score}</b></td></tr>`;
  return `<table class="xt" style="min-width:790px"><tr><th>Tipe</th><th>Kelas</th><th>HTF</th><th>Zona</th><th>Jarak</th><th>Lot DOM</th><th>Vol formasi</th><th>Diuji</th><th>Peluang tahan</th><th>Skor</th></tr>${sup.map(row).join('')}<tr class="qd-pxrow"><td colspan="10">▶ HARGA ${f2(px)}${Q.eq ? ` · EQ ${f2(Q.eq.mid)}` : ''} ◀</td></tr>${dem.map(row).join('')}</table>`;
}
function diag() {
  const A = Q.all, cnt = (t, b) => A.filter(z => z.type === t && !!z.broken === b).length, sup = Q.zones.filter(z => z.type === 'S').length, dem = Q.zones.filter(z => z.type === 'D').length;
  const sA = cnt('S', false), sB = cnt('S', true), dA = cnt('D', false), dB = cnt('D', true), fol = Q.mode === 'follow';
  let h = `Terdeteksi dari ${Q.c.length} candle ${Q.tf}: Supply ${sA} aktif / ${sB} sudah tembus · Demand ${dA} aktif / ${dB} sudah tembus.`;
  if (fol) h += ` Mode Follow Trend: hanya sisi ${Q.dir === 'buy' ? 'Demand' : 'Supply'} yang digambar — ${Q.dirWhy}.`;
  else {
    if (!dem && dB) h += ' Tidak ada Demand aktif di bawah harga: semua Demand yang pernah terbentuk sudah ditembus (close di bawah zona) — wajar saat downtrend kuat.';
    if (!sup && sB) h += ' Tidak ada Supply aktif di atas harga: semua Supply yang pernah terbentuk sudah ditembus (close di atas zona) — wajar saat uptrend kuat.';
    if (!dem && !dB && !sup && !sB) h += ' Belum ada yang terbentuk di data ini; coba TF lain atau aktifkan Medium.';
  }
  if (Q.near > 0) h += ` Filter jarak aktif: hanya zona ≤ ${Q.near} ATR (${f2(Q.near * (Q.atr || 0))} $) dari harga.`;
  const hc = (HTFS[Q.tf] || []).map(t => `${TFL[t]} ${Q.htfZ.filter(z => z.tf === t).length}`).join(' · '); h += ` Zona HTF aktif: ${hc || '—'}.`;
  const e = emp(), tx = (n, a) => a[0] >= 5 ? `${n} ${Math.round(a[1] / a[0] * 100)}% dari ${a[0]} uji` : `${n} data uji kurang (${a[0]})`;
  return h + ` Hold historis pada data dimuat: ${tx('Strong', e.S)} · ${tx('Medium', e.M)}.`;
}
function paneZona() {
  const zs = Q.zones.filter(zflt), S = zs.filter(z => z.type === 'S').sort((a, b) => b.bot - a.bot), D = zs.filter(z => z.type === 'D').sort((a, b) => b.top - a.top);
  let h = `<div class="qd-pm"><div class="qd-seg sm" id="qdVSeg"><button data-v="card" class="${Q.view === 'card' ? 'on' : ''}">Kartu</button><button data-v="table" class="${Q.view === 'table' ? 'on' : ''}">Tabel</button></div><span class="qd-sub">${zs.length} zona · ${Q.mode === 'follow' ? 'Follow ' + (Q.dir === 'buy' ? '▲ BUY' : '▼ SELL') : 'Hybrid'} ${hq('zones')}</span></div>` + fseg();
  if (!zs.length) return h + (Q.zones.length ? '<div class="qd-empty">Tidak ada zona untuk filter ini.</div>' : `<div class="qd-empty">Belum ada zona yang ditampilkan. ${diag()}</div>`);
  h += Q.view === 'table' ? `<div class="qd-scroll">${matrixTable()}</div>` : S.map(zoneCard).join('') + `<div class="qd-pxrow2">▶ ${f2(Q.px)}${Q.eq ? ' · EQ ' + f2(Q.eq.mid) : ''} ◀</div>` + D.map(zoneCard).join('');
  return h + `<details class="qd-diag"><summary>Catatan deteksi</summary><div class="note">${diag()}</div></details>`;
}
function paneDom() {
  const B = Q.bins, px = Q.px; if (!B) return `<div class="qd-empty">${Q.depthErr ? 'DOM gagal dimuat: ' + Q.depthErr : 'Menunggu order book…'}</div>`;
  const top = (a, n) => [...a].sort((x, y) => y.l - x.l).slice(0, n).sort((x, y) => y.p - x.p), A = top(B.A, 6), Bd = top(B.B, 6), mx = Math.max(...A.map(x => x.l), ...Bd.map(x => x.l), 1e-9);
  const tb = Q.bids.reduce((s, x) => s + x[1], 0) / Q.lot, ta = Q.asks.reduce((s, x) => s + x[1], 0) / Q.lot, pb = tb / (tb + ta || 1) * 100, wallP = new Set(Q.walls.map(w => w.p));
  const tr = (x, ask) => { const mid = x.p + B.stp / 2, dd = Math.abs(mid - px); return `<tr><td class="${ask ? 'neg' : 'pos'}">${ask ? 'ASK' : 'BID'}</td><td class="mono">${f2(x.p)}–${f2(x.p + B.stp)}${wallP.has(mid) ? ' <span class="qd-badge M">WALL</span>' : ''}</td><td>${bar(x.l / mx * 100, ask ? 'var(--red)' : 'var(--green)')}<b>${lotF(x.l)}</b> lot</td><td class="qd-sub">${f2(dd)} $${isGold() ? ' · ' + Math.round(dd * 100) + 'p' : ''}</td></tr>`; };
  return `<div class="qd-pm"><span class="qd-sub">${hq('dom')} bin ${B.stp} · 1 lot = ${Q.lot} unit</span></div><div class="qd-sub">Total book (±${ML ? 500 : 1000} level): bid <b class="pos">${lotF(tb)}</b> · ask <b class="neg">${lotF(ta)}</b> lot</div><div class="qd-tsplit"><i style="width:${pb}%;background:var(--green)"></i><i style="width:${100 - pb}%;background:var(--red)"></i></div>
  <div class="qd-scroll"><table class="xt qd-dom" style="min-width:0"><tr><th>Sisi</th><th>Level</th><th>Volume</th><th>Jarak</th></tr>${A.map(x => tr(x, 1)).join('')}<tr class="qd-pxrow"><td colspan="4">▶ ${f2(px)} ◀</td></tr>${Bd.map(x => tr(x, 0)).join('')}</table></div>`;
}
function paneSesi() {
  const zs = [...Q.zones].sort((a, b) => b.mid - a.mid);
  const cell = a => a[0] ? `<b>${a[0]}×</b> <span class="qd-sub">${a[1]}✓ ${a[2]}✗</span>` : '<span class="qd-sub">—</span>';
  let h = '<div class="qd-pm"><b class="qd-sub" style="text-transform:uppercase;letter-spacing:.12em">Diuji per sesi ' + hq('sesi') + '</b><span class="qd-sub" id="qdSsSt"></span></div>';
  if (!zs.length) h += '<div class="qd-empty">Belum ada zona.</div>';
  else {
    const tot = { asia: [0, 0, 0], london: [0, 0, 0], ny: [0, 0, 0] };
    const rows = zs.map(z => { const t = sessTally(z); Object.keys(t).forEach(k => t[k].forEach((v, i) => { tot[k][i] += v; })); return `<tr><td><span class="qd-badge ${z.type}">${z.type === 'D' ? 'D' : 'S'}</span> <span class="qd-badge ${z.tier === 'M' ? 'M' : 'ST'}">${z.tier === 'M' ? 'M' : 'S'}</span></td><td class="mono">${f2(z.bot)}–${f2(z.top)}</td><td>${cell(t.asia)}</td><td>${cell(t.london)}</td><td>${cell(t.ny)}</td><td class="mono"><b>${z.nT}×</b></td></tr>`; }).join('');
    const sum = Object.values(tot).reduce((s, a) => s + a[0], 0);
    h += `<div class="qd-scroll"><table class="xt" style="min-width:440px"><tr><th>Tipe</th><th>Zona</th>${Object.keys(SESS).map(k => `<th style="color:${SESS[k].c}" title="${SESS[k].r}">${SESS[k].n}</th>`).join('')}<th>Total</th></tr>${rows}<tr><td colspan="2"><b>Semua</b></td><td>${cell(tot.asia)}</td><td>${cell(tot.london)}</td><td>${cell(tot.ny)}</td><td class="mono"><b>${sum}×</b></td></tr></table></div><div class="note qd-small">✓ ditahan · ✗ tembus. Dari ${Q.c.length} candle ${Q.tf} (±${Math.max(1, Math.round((Q.c[Q.c.length - 1].t - Q.c[0].t) / 864e5))} hari).</div>`;
  }
  const g = new Map(); Q.c.forEach(k => { const s = sessStart(k.t); if (!g.has(s)) g.set(s, { s, sess: sessOf(k.t), n: 0, h: 0, b: 0, lv: new Set() }); });
  Q.all.forEach(z => z.tests.forEach(t => { const o = g.get(sessStart(t.t)); if (!o) return; o.n++; if (t.res === 'ditahan') o.h++; else if (t.res === 'tembus') o.b++; o.lv.add(z.key); }));
  const hist = [...g.values()].sort((a, b) => b.s - a.s).slice(0, 9);
  h += `<div class="qd-pm" style="margin-top:14px"><b class="qd-sub" style="text-transform:uppercase;letter-spacing:.12em">Riwayat tiap sesi</b></div><div class="qd-scroll"><table class="xt" style="min-width:330px"><tr><th>Sesi</th><th>Level</th><th>Uji</th><th>✓</th><th>✗</th><th>Hold</th></tr>${hist.map(o => { const dn = o.h + o.b; return `<tr><td><b style="color:${SESS[o.sess].c}">${SESS[o.sess].n}</b><div class="qd-sub">${wib(o.s, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })} WIB</div></td><td class="mono">${o.lv.size}</td><td class="mono"><b>${o.n}×</b></td><td class="mono pos">${o.h}</td><td class="mono neg">${o.b}</td><td class="mono">${dn ? Math.round(o.h / dn * 100) + '%' : '—'}</td></tr>`; }).join('')}</table></div>`;
  return h;
}
function paneLog() {
  const L = Q.log.filter(x => x.sym === Q.sym).slice(0, 40);
  return `<div class="qd-pm"><span class="qd-sub">Kejadian live saat halaman terbuka ${hq('log')}</span><button class="btn ghost" data-act="clrlog" style="padding:4px 10px">Hapus log</button></div>` + (L.length ? `<div class="qd-scroll"><table class="xt" style="min-width:340px"><tr><th>Waktu (WIB)</th><th>Sesi</th><th>Level</th><th>Hasil</th></tr>${L.map(x => `<tr><td class="mono">${wib(x.ts, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</td><td style="color:${SESS[x.sess].c}">${SESS[x.sess].n}</td><td class="mono"><span class="qd-badge ${x.type}">${x.type}</span> ${f2(x.bot)}–${f2(x.top)}<div class="qd-sub">${x.tf}</div></td><td class="${x.res === 'ditahan' ? 'pos' : x.res === 'tembus' ? 'neg' : 'warn'}"><b>${x.res}</b></td></tr>`).join('')}</table></div>` : '<div class="qd-empty">Belum ada kejadian. Log terisi otomatis saat harga live menyentuh / keluar dari zona.</div>');
}

/* ---------- Kartu terdekat, tekanan, header ---------- */
function ncard(id, type, z, hidden) {
  const el = $(id), A = Q.atr || 1;
  if (hidden) { el.className = 'qd-ncard off ' + type; el.dataset.key = ''; setH(id, `<div class="qd-nh"><span>${type === 'S' ? 'Supply' : 'Demand'} terdekat ${hq('nearest')}</span></div><div class="qd-nempty">Sisi ini disembunyikan oleh mode Follow (${Q.dir === 'buy' ? '▲ BUY' : '▼ SELL'}). Ganti ke Hybrid untuk menampilkan keduanya.</div>`); return; }
  if (!z) { el.className = 'qd-ncard off ' + type; el.dataset.key = ''; setH(id, `<div class="qd-nh"><span>${type === 'S' ? 'Supply' : 'Demand'} terdekat ${hq('nearest')}</span></div><div class="qd-nempty">${Q.c.length ? 'Tidak ada zona aktif di sisi ini (lihat “Catatan deteksi” di tab Zona).' + (Q.near > 0 ? ` Filter jarak ≤ ${Q.near} ATR aktif.` : '') : 'Menunggu data…'}</div>`); return; }
  const M = z.tier === 'M', near = !z.inside && z.dist <= .5 * A; el.className = `qd-ncard ${M ? 'M' : type} ${Q.sel === z.key ? 'sel' : ''}`; el.dataset.key = z.key;
  setH(id, `<div class="qd-nh"><span>${type === 'S' ? 'Supply' : 'Demand'} terdekat ${hq('nearest')}</span><span class="qd-badge ${M ? 'M' : 'ST'}">${tierName(z)}</span></div><div class="qd-nr">${f2(z.bot)} – ${f2(z.top)}</div><div class="qd-nm"><span>${fDist(z)}</span><span>${z.inside ? '<b class="warn">● sedang diuji</b>' : near ? '<span class="qd-near">⚡ mendekati</span>' : ''}</span></div><div class="qd-nbar"><i style="width:${z.score}%;background:${scCol(z.score)}"></i></div><div class="qd-nstat"><div>Skor<b>${z.score}</b></div><div>Tahan<b>${z.hold}%</b></div><div>Uji<b>${z.nT}×</b></div><div>DOM<b>${domTxt(z)}</b></div></div>`);
}
function spark() {
  const cv = $('qdSpark'), W = cv.clientWidth || 200, H = 30, d = Math.min(ML ? 1.5 : 2, devicePixelRatio || 1); if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, H / 30 * d, 0, 0); c.clearRect(0, 0, W, H); const h = Q.hist; if (h.length < 3) return;
  const y = v => H - 3 - v / 100 * (H - 6), x = i => i / Math.max(1, h.length - 1) * (W - 2) + 1; c.strokeStyle = 'rgba(130,165,255,.25)'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(0, y(50)); c.lineTo(W, y(50)); c.stroke(); c.setLineDash([]);
  c.beginPath(); h.forEach((v, i) => { i ? c.lineTo(x(i), y(v)) : c.moveTo(x(i), y(v)); }); const last = h[h.length - 1]; c.strokeStyle = last >= 50 ? '#2df5a3' : '#ff4b6e'; c.lineWidth = 1.5; c.stroke();
}
function paintInsight() {
  const fol = Q.mode === 'follow', near = t => Q.zones.filter(z => z.type === t).sort((a, b) => a.dist - b.dist)[0] || null;
  ncard('qdNS', 'S', near('S'), fol && Q.dir === 'buy'); ncard('qdND', 'D', near('D'), fol && Q.dir === 'sell');
  const S = Q.str; if (!S) return;
  $('qdSplB').style.width = S.buyer + '%'; $('qdSplS').style.width = S.seller + '%'; setT('qdSplB', `BUYER ${S.buyer.toFixed(1)}%`); setT('qdSplS', `${S.seller.toFixed(1)}% SELLER`);
  setT('qdBiasTxt', S.bias); $('qdBiasTxt').style.color = S.buyer >= 55 ? 'var(--green)' : S.buyer <= 45 ? 'var(--red)' : 'var(--amber)';
  [['qdM1', S.dom], ['qdM2', S.fc], ['qdM3', S.fl]].forEach(([id, v]) => { $(id).style.width = (v == null ? 0 : v) + '%'; setT(id + 'v', v == null ? '—' : v.toFixed(0) + '%'); });
  setT('qdFol', fol ? `Follow ${Q.dir === 'buy' ? '▲ BUY' : '▼ SELL'} — ${Q.dirWhy}` : `Delta live 5 mnt: ${S.delta >= 0 ? '+' : ''}${lotF(S.delta)} lot (beli ${lotF(S.lb)} · jual ${lotF(S.ls)})`); spark();
}
function volChip() {
  const N = Q.c.length; if (N < 30) return ''; const v = volRatio(N - 2), hi = v.r >= Q.volTh;
  return `<span class="qd-chip" title="Volume candle terakhir yang sudah tertutup dibanding rata-rata 20 candle sebelumnya (ambang ${Q.volTh}×)">Vol <b style="color:${hi ? 'var(--gold)' : 'inherit'}">${v.r.toFixed(1)}×</b>${hi ? ' ⚡' : ''}</span>`;
}
function paintHead() {
  const live = Q.wsOk && Date.now() - Q.lastMsg < 15000, cls = Q.err && !Q.c.length ? 'err' : live ? 'on' : 'wait';
  const lv = $('qdLive'); lv.className = 'qd-live ' + cls; setT('qdLive', Q.err && !Q.c.length ? '✕ Gagal' : live ? '● LIVE' : Q.c.length ? '○ Menyambung…' : '◌ Memuat…');
  lv.title = `${Q.host === 'fut' ? 'Binance Futures' : 'Binance Spot'} · DOM ${Q.lastDepth ? ((Date.now() - Q.lastDepth) / 1000).toFixed(1) + ' dtk lalu' : '—'}${Q.depthErr ? ' (error: ' + Q.depthErr + ')' : ''} · ${Q.c.length} candle`;
  const px = $('qdPx'); if (Q.px) { const t = f2(Q.px); if (px.textContent !== t) { px.className = 'qd-px ' + (Q.pxPrev && Q.px > Q.pxPrev ? 'up' : Q.pxPrev && Q.px < Q.pxPrev ? 'down' : ''); px.textContent = t; Q.pxPrev = Q.px; } }
  const ofsT = Q.ofsMode === 'off' ? 'off' : (Q.ofs >= 0 ? '+' : '') + f2(Q.ofs) + (Q.ofsMode === 'auto' ? ' auto' : '');
  setH('qdChips', `<span class="qd-chip">Sesi <b style="color:${SESS[sessOf(Date.now())].c}">${SESS[sessOf(Date.now())].n}</b> · sisa ${sessLeft()}</span><span class="qd-chip">ATR <b>${f2(Q.atr)} $</b>${isGold() ? ' · ' + Math.round(Q.atr * 100) + 'p' : ''}</span><span class="qd-chip" title="Selisih harga Binance ke broker">Offset <b>${ofsT}</b></span>${volChip()}`);
  try { let ln = 0; $('qdLayers').querySelectorAll('button').forEach(b => { const on = !!Q[b.dataset.k]; if (on) ln++; if (b.classList.contains('on') !== on) b.classList.toggle('on', on); if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', on); }); setT('qdLayCnt', ln + ' / ' + LAYERS.length + ' aktif'); } catch (e) { }
  const cp = curPreset(); $('qdPreSeg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === cp));
  $('qdTfSeg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === Q.tf)); $('qdModeSeg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === Q.mode));
  $('qdAlertBtn').classList.toggle('on', !!Q.alOn); $('qdLiveBtn').hidden = Q.pan === 0; setT('qdOfsInfo', Q.ofsInfo); paintStale(); paintNews();
  const ov = $('qdOv'); let h = '';
  if (Q.err && !Q.c.length) h = `<b style="color:var(--red)">Data tidak bisa dimuat</b><div>${Q.err}</div><button class="btn primary" data-act="retry">Coba lagi</button>`;
  else if (!Q.c.length && Q.started) h = '<div class="qd-spin"></div><div>Memuat chart & order book Binance…</div>';
  if (ov.dataset.h !== h) { ov.dataset.h = h; ov.innerHTML = h; ov.hidden = !h; }
}
function paintPane() {
  if (Q.lqOpen) { try { paintLq(); } catch (e) { console.error('qdom lq', e); } }
  if (Q.focus) { try { focusPaint(); } catch (e) { console.error('qdom focus', e); } }
  if (Q.domVis !== false) { setH('qdDomList', paneDom()); paintCr(); }
  if (Q.tab === 'arus') { paintArus(); return; }
  if (Q.tab === 'ana') { paintAna(); return; }
  if (Q.ptrDown) return; const html = Q.tab === 'zona' ? paneZona() : Q.tab === 'sesi' ? paneSesi() : paneLog(), p = $('qdPane');
  if (p.dataset.h !== html) { const st = p.scrollTop; p.dataset.h = html; p.innerHTML = html; p.scrollTop = st; }
}
function paintSt() { paintHead(); }
function render() { rescore(); updPlan(); updWalls(); paintHead(); paintInsight(); paintPane(); Q.dirty = true; }

/* ---------- Alert ---------- */
function toast(msg, kind) {
  let box = document.getElementById('qdToasts'); if (!box) { box = document.createElement('div'); box.id = 'qdToasts'; box.className = 'qd-toasts'; document.body.appendChild(box); }
  const d = document.createElement('div'); d.className = 'qd-toast ' + (kind || ''); d.textContent = msg; box.appendChild(d); setTimeout(() => d.classList.add('show'), 20);
  setTimeout(() => { d.classList.remove('show'); setTimeout(() => d.remove(), 400); }, 7000); while (box.children.length > 4) box.firstChild.remove();
}
function beep() { try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; Q.ac = Q.ac || new AC(); const o = Q.ac.createOscillator(), g = Q.ac.createGain(); o.frequency.value = 880; g.gain.value = .06; o.connect(g); g.connect(Q.ac.destination); o.start(); o.stop(Q.ac.currentTime + .18); } catch (e) { } }
function notify(msg, kind) {
  if (!Q.alOn) return; toast(msg, kind); if (Q.alSnd) beep();
  if (Q.alNtf && window.Notification && Notification.permission === 'granted') { try { new Notification('Quantum DOM', { body: msg }); } catch (e) { } }
}
function alertCheck() {
  if (!Q.alOn || !Q.px) return; const now = Date.now(), A = Q.atr || 1;
  Q.zones.forEach(z => {
    if (z.tier !== 'S' && z.score < 70) return; const near = z.inside || z.dist <= Q.alDist * A, st = Q.alS[z.key] || (Q.alS[z.key] = { t: 0, was: false });
    if (near && !st.was && now - st.t > 600000) { st.t = now; notify(`⚡ Harga ${z.inside ? 'masuk' : 'mendekati'} ${sideName(z)} ${tierName(z)} ${f2(z.bot)}–${f2(z.top)} · skor ${z.score} · tahan ${z.hold}%`, z.type); }
    st.was = near;
  });
  if (Q.mode === 'follow' && Q.dir && Q.lastDirA && Q.lastDirA !== Q.dir) notify(`🔄 Follow Trend berbalik ke ${Q.dir === 'buy' ? 'BUY (Demand)' : 'SELL (Supply)'} — ${Q.dirWhy}`, 'info');
  Q.lastDirA = Q.dir;
}

/* ---------- Kontrol & loop ---------- */
function reload() { closeWs(); Q.lastAid = 0; Q.wsTick = 0; Q.wsKl = 0; Q.tape = []; Q.wave = []; Q.cnt = { t: 0, bq: 0, sq: 0, bn: 0, sn: 0 }; Q.waveAcc = { b: 0, s: 0 }; Q.tickTs = []; Q.stale = false; Q.lastTick = Date.now(); Q.dir = null; Q.lastDirA = null; Q.pan = 0; Q.sel = null; Q.hist = []; Q.htfC = {}; Q.htfZ = []; Q.htfT = 0; Q.c = []; Q.all = []; Q.zones = []; Q.zs = {}; Q.bids = []; Q.asks = []; Q.flow = []; Q.str = null; Q.eq = null; Q.lastDepth = 0; Q.walls = []; Q.bins = null; Q.started = true; load(); render(); }
function select(key, scroll) {
  Q.sel = Q.sel === key ? null : key; Q.dirty = true; if (Q.sel) Q.tab = 'zona'; syncTabs(); paintPane(); paintInsight();
}
function syncTabs() { $('qdTabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === Q.tab)); $('qdPane').hidden = ['arus', 'ana'].includes(Q.tab); $('qdArus').hidden = Q.tab !== 'arus'; $('qdAna').hidden = Q.tab !== 'ana'; }
const LAYERS = [['optZ', 'Zona', 'qd_z'], ['optMid', '50%', 'qd_mid'], ['optMed', 'Medium', 'qd_med'], ['optHtf', 'HTF', 'qd_htf'], ['optDom', 'DOM', 'qd_dom'], ['optWall', 'Wall', 'qd_wall'], ['optVol', 'Vol', 'qd_vol'], ['optVp', 'VP', 'qd_vp'], ['optEma', 'EMA', 'qd_emal'], ['optPin', 'Pin', 'qd_pin'], ['fxLiq', 'Liq', 'qd_fxliq'], ['fxCvd', 'CVD', 'qd_fxcvd'], ['fxPd', 'PD', 'qd_fxpd'], ['fxHeat', 'Heat', 'qd_fxheat'], ['fxPlan', 'Plan', 'qd_fxplan'], ['fxNews', 'News', 'qd_fxnews'], ['optSess', 'Sesi', 'qd_sess'], ['optBrk', 'Tembus', 'qd_brk'], ['fxLq', 'Likuid', 'qd_fxlq'], ['fxWh', 'Whale', 'qd_fxwh']];
const LGRP = [['Zona', ['optZ', 'optMid', 'optMed', 'optHtf', 'optBrk']], ['Order book', ['optDom', 'optWall', 'fxHeat', 'optVp']], ['Aliran', ['optVol', 'fxCvd', 'fxLiq']], ['Struktur', ['optEma', 'fxPd', 'optPin', 'optSess']], ['Trade', ['fxPlan', 'fxNews']], ['Whale & Likuidasi', ['fxLq', 'fxWh']]];
const LNAME = { optZ: 'Zona Supply / Demand', optMid: 'Garis 50% zona', optMed: 'Zona Medium (kuning)', optHtf: 'Zona timeframe tinggi', optBrk: 'Zona yang tembus', optDom: 'Bar DOM di sisi kanan', optWall: 'Dinding order (wall)', fxHeat: 'Heatmap DOM historis', optVp: 'Volume profile', optVol: 'Bar volume', fxCvd: 'CVD (delta kumulatif)', fxLiq: 'Liquidity sweep & EQH/EQL', optEma: 'Garis EMA', fxPd: 'Premium / Discount & OTE', optPin: 'Pin uji (Uji #n)', optSess: 'Garis sesi', fxPlan: 'Rencana trade', fxNews: 'Peredam berita', fxLq: 'Cluster likuidasi (estimasi) di chart', fxWh: 'Rata-rata entry whale (long/short)' };
const layerBtn = k => { const L = LAYERS.find(x => x[0] === k); return L ? `<button type="button" class="qd-lay ${Q[k] ? 'on' : ''}" data-k="${k}" aria-pressed="${!!Q[k]}" title="${LNAME[k] || L[1]}">${L[1]}</button>` : ''; };
$('qdLayers').innerHTML = LGRP.map(([t, ks]) => `<div class="qd-lg"><div class="qd-lgt">${t}</div><div class="qd-lgb">${ks.map(layerBtn).join('')}</div></div>`).join('');
if (window.matchMedia && matchMedia('(max-width:700px)').matches && $('qdLayBar')) $('qdLayBar').open = false;
$('qdLayers').onclick = e => { const b = e.target.closest('button'); if (!b) return; const L = LAYERS.find(x => x[0] === b.dataset.k); setFlag(L[0], !Q[L[0]]); };
$('qdTfSeg').onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.v === Q.tf) return; Q.tf = b.dataset.v; LSS('qd_tf', Q.tf); reload(); };
$('qdModeSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; Q.mode = b.dataset.v; LSS('qd_mode', Q.mode); Q.dir = null; Q.lastDirA = null; render(); };
$('qdSetBtn').onclick = () => { const d = $('qdSet'); d.hidden = !d.hidden; $('qdSetBtn').classList.toggle('on', !d.hidden); };
$('qdAlertBtn').onclick = () => { Q.alOn = !Q.alOn; LSS('qd_alon', Q.alOn); $('qdAlOn').checked = Q.alOn; paintHead(); toast(Q.alOn ? '🔔 Alert zona aktif' : '🔕 Alert zona mati', 'info'); };
$('qdAlOn').checked = Q.alOn; $('qdAlOn').onchange = e => { Q.alOn = e.target.checked; LSS('qd_alon', Q.alOn); paintHead(); };
$('qdAlSnd').checked = Q.alSnd; $('qdAlSnd').onchange = e => { Q.alSnd = e.target.checked; LSS('qd_alsnd', Q.alSnd); if (Q.alSnd) beep(); };
$('qdAlNtf').checked = Q.alNtf; $('qdAlNtf').onchange = e => { Q.alNtf = e.target.checked; LSS('qd_alntf', Q.alNtf); if (Q.alNtf && window.Notification && Notification.permission === 'default') Notification.requestPermission(); };
$('qdAlDist').value = Q.alDist; $('qdAlDist').onchange = e => { Q.alDist = clamp(+e.target.value || .3, .05, 5); e.target.value = Q.alDist; LSS('qd_aldist', Q.alDist); };
$('qdN').value = Q.n; $('qdN').onchange = e => { Q.n = clamp(Math.round(+e.target.value || 150), 30, 400); e.target.value = Q.n; LSS('qd_n', Q.n); Q.dirty = true; };
$('qdLot').value = Q.lot; $('qdLot').onchange = e => { Q.lot = Math.max(.001, +e.target.value || 100); e.target.value = Q.lot; LSS('qd_lot', Q.lot); Q.lots[Q.sym] = Q.lot; LSS('qd_lots', Q.lots); render(); };
const PARAMS = [['qdThS', 'thS', 'qd_ths', .6, 6], ['qdThM', 'thM', 'qd_thm', .4, 5], ['qdHold', 'hold', 'qd_hold', 2, 20], ['qdMaxZ', 'maxZ', 'qd_maxz', 1, 10], ['qdEmaN', 'emaN', 'qd_ema', 5, 300], ['qdSwL', 'swL', 'qd_swl', 2, 15], ['qdNear', 'near', 'qd_near', 0, 50], ['qdVolTh', 'volTh', 'qd_volth', 1.2, 10], ['qdWImp', 'wImp', 'qd_wimp', 0, 60], ['qdWFr', 'wFr', 'qd_wfr', 0, 60], ['qdWVol', 'wVol', 'qd_wvol', 0, 60], ['qdWDom', 'wDom', 'qd_wdom', 0, 60], ['qdWFlow', 'wFlow', 'qd_wflow', 0, 60], ['qdGap', 'gap', 'qd_gap', 0, 5], ['qdStaleSec', 'staleSec', 'qd_stale', 0, 600]];
const paintParams = () => PARAMS.forEach(([id, k]) => { $(id).value = Q[k]; const l = $(id + 'L'); if (l) l.textContent = Q[k]; });
const applyParams = () => { PARAMS.forEach(([, k, ls]) => LSS(ls, Q[k])); paintParams(); analyze(); htfBuild(); Q.dirty = true; render(); };
PARAMS.forEach(([id, k, , mn, mx]) => { $(id).onchange = e => { let v = +e.target.value; if (!Number.isFinite(v) || e.target.value === '') v = DEF[k]; v = clamp(v, mn, mx); if (!['thS', 'thM', 'near', 'volTh', 'gap'].includes(k)) v = Math.round(v); Q[k] = v; fixTh(); applyParams(); }; });
paintParams();
const PK = { tf: 'qd_tf', n: 'qd_n', maxZ: 'qd_maxz', thS: 'qd_ths', thM: 'qd_thm', hold: 'qd_hold', near: 'qd_near', optMed: 'qd_med', optMid: 'qd_mid', optDom: 'qd_dom', optWall: 'qd_wall', optHtf: 'qd_htf', optSess: 'qd_sess', optBrk: 'qd_brk', optVol: 'qd_vol', volTh: 'qd_volth', src: 'qd_src', emaN: 'qd_ema', swL: 'qd_swl', alDist: 'qd_aldist' };
const PRESETS = {
  scalp: { label: '⚡ Scalp', info: '5m · 100 candle · maks 3 zona · zona ≤ 6 ATR · hold 4 · DOM & Wall aktif', tf: '5m', n: 100, maxZ: 3, thS: 1.6, thM: .9, hold: 4, near: 6, optMed: true, optMid: true, optDom: true, optWall: true, optHtf: true, optSess: false, optBrk: false, optVol: true, volTh: 1.8, src: 'press', alDist: .25 },
  intra: { label: '◐ Intraday', info: '15m · 150 candle · maks 4 zona · zona ≤ 12 ATR · hold 6 · garis sesi aktif', tf: '15m', n: 150, maxZ: 4, thS: 1.8, thM: 1.0, hold: 6, near: 12, optMed: true, optMid: true, optDom: true, optWall: true, optHtf: true, optSess: true, optBrk: false, optVol: true, volTh: 2.0, src: 'ema', emaN: 50, alDist: .3 },
  swing: { label: '◎ Swing', info: '1h · 200 candle · maks 5 zona · semua jarak · hold 8 · DOM/Wall mati, zona tembus tampil', tf: '1h', n: 200, maxZ: 5, thS: 2.0, thM: 1.2, hold: 8, near: 0, optMed: true, optMid: true, optDom: false, optWall: false, optHtf: true, optSess: false, optBrk: true, optVol: true, volTh: 2.2, src: 'hhll', swL: 5, alDist: .5 }
};
const PMATCH = ['tf', 'maxZ', 'thS', 'thM', 'hold', 'near', 'optMed', 'optMid', 'optDom', 'optWall', 'optHtf', 'optSess', 'optBrk', 'optVol', 'volTh'];
function curPreset() { return Object.keys(PRESETS).find(k => PMATCH.every(f => PRESETS[k][f] === Q[f])) || ''; }
function applyPreset(name) {
  const P = PRESETS[name]; if (!P) return; const tfChg = P.tf !== Q.tf;
  Object.keys(P).forEach(k => { if (PK[k]) { Q[k] = P[k]; LSS(PK[k], P[k]); } }); fixTh(); LSS('qd_thm', Q.thM); Q.dir = null; Q.lastDirA = null; Q.sel = null; Q.pan = 0;
  paintParams(); $('qdN').value = Q.n; $('qdSrc').value = Q.src; $('qdAlDist').value = Q.alDist; $('qdLayers').querySelectorAll('button').forEach(b => b.classList.toggle('on', !!Q[b.dataset.k]));
  toast(`${P.label} diterapkan — ${P.info}`, 'info');
  if (tfChg) reload(); else { analyze(); htfBuild(); render(); }
}
$('qdPreSeg').onclick = e => { const b = e.target.closest('button'); if (b) applyPreset(b.dataset.v); };
$('qdSetReset').onclick = () => { Object.assign(Q, DEF); Q.frMode = 'absorb'; LSS('qd_frmode', 'absorb'); $('qdFrMode').value = 'absorb'; fixTh(); applyParams(); };
$('qdReload').onclick = reload;
$('qdSrc').value = Q.src; $('qdSrc').onchange = e => { Q.src = e.target.value; LSS('qd_src', Q.src); Q.dir = null; render(); };
$('qdOfs').value = Q.ofsMode; $('qdOfsV').value = Q.ofsMan; $('qdOfsU').value = Q.ofsU;
$('qdOfs').onchange = e => { Q.ofsMode = e.target.value; LSS('qd_om', Q.ofsMode); Q.ofsS = []; Q.ofsStamp = null; calib(); render(); };
$('qdOfsV').onchange = e => { Q.ofsMan = +e.target.value || 0; LSS('qd_ov', Q.ofsMan); if (Q.ofsMode === 'man') { calib(); render(); } };
$('qdOfsU').onchange = e => { Q.ofsU = e.target.value; LSS('qd_ou', Q.ofsU); if (Q.ofsMode === 'man') { calib(); render(); } };
$('qdTabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; Q.tab = b.dataset.t; syncTabs(); $('qdPane').dataset.h = ''; paintPane(); $('qdPane').scrollTop = 0; };
const pane = $('qdPane');
pane.addEventListener('pointerdown', () => { Q.ptrDown = true; }); addEventListener('pointerup', () => { Q.ptrDown = false; }); addEventListener('pointercancel', () => { Q.ptrDown = false; });
pane.addEventListener('click', e => {
  Q.ptrDown = false; const a = e.target.closest('[data-act]'), v = e.target.closest('#qdVSeg button'), fz = e.target.closest('#qdFSeg button');
  if (fz) { Q.zf = fz.dataset.f; $('qdPane').dataset.h = ''; paintPane(); return; }
  if (v) { Q.view = v.dataset.v; LSS('qd_view', Q.view); $('qdPane').dataset.h = ''; paintPane(); return; }
  if (a) {
    const z = byKey(a.dataset.key);
    if (a.dataset.act === 'plan' && z) { Q.tab = 'ana'; syncTabs(); paintPane(); }
    if (a.dataset.act === 'clrlog') { Q.log = []; LSS('qd_log', Q.log); paintPane(); }
    if (a.dataset.act === 'copy' && z) { const t = `${sideName(z)} ${tierName(z)} ${Q.sym} ${Q.tf}: ${f2(z.bot)}–${f2(z.top)} (50% ${f2(z.mid)}) · skor ${z.score} · tahan ${z.hold}% · diuji ${z.nT}×`; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Level disalin: ' + t, 'info'), () => toast(t, 'info')); }
    if (a.dataset.act === 'focus' && z) { Q.pan = clamp(Q.c.length - z.i - Math.floor(Math.min(Q.n, Q.c.length) / 2), 0, Math.max(0, Q.c.length - Math.min(Q.n, Q.c.length))); Q.dirty = true; $('qdBox').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    return;
  }
  const card = e.target.closest('.qd-zc'); if (card) select(card.dataset.key, false);
});
root.querySelector('.qd-insight').addEventListener('click', e => { const c = e.target.closest('.qd-ncard'); if (c && c.dataset.key) select(c.dataset.key, true); });
$('qdOv').addEventListener('click', e => { if (e.target.closest('[data-act="retry"]')) reload(); });
$('qdLiveBtn').onclick = () => { Q.pan = 0; Q.dirty = true; };
/* interaksi chart: geser, zoom, klik zona */
const cvEl = $('qdCv'), pos = e => { const r = cvEl.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
cvEl.addEventListener('pointerdown', e => { try { cvEl.setPointerCapture(e.pointerId); } catch (x) { } Q.drag = { x: e.clientX, pan: Q.pan, moved: false }; Q.mouse = pos(e); Q.dirty = true; });
cvEl.addEventListener('pointermove', e => { Q.mouse = pos(e); if (Q.drag) { const dx = e.clientX - Q.drag.x; if (Math.abs(dx) > 5) Q.drag.moved = true; if (Q.drag.moved) Q.pan = Math.max(0, Math.round(Q.drag.pan + dx / (Q.cw || 6))); } Q.dirty = true; });
cvEl.addEventListener('pointerup', e => { const dr = Q.drag; Q.drag = null; if (dr && !dr.moved) { const p = pos(e), hits = (Q.hit || []).filter(h => p.x >= h.x0 && p.y >= h.y1 && p.y <= h.y2).sort((a, b) => (a.y2 - a.y1) - (b.y2 - b.y1)); if (hits.length) select(hits[0].z.key, true); else if (Q.sel) select(Q.sel, false); } Q.dirty = true; });
cvEl.addEventListener('pointercancel', () => { Q.drag = null; });
cvEl.addEventListener('pointerleave', () => { if (!Q.drag) { Q.mouse = null; Q.dirty = true; } });
cvEl.addEventListener('wheel', e => { e.preventDefault(); Q.n = clamp(Math.round(Q.n * (e.deltaY > 0 ? 1.12 : .89)), 30, 400); $('qdN').value = Q.n; LSS('qd_n', Q.n); Q.dirty = true; }, { passive: false });
cvEl.addEventListener('dblclick', () => { Q.pan = 0; Q.sel = null; Q.dirty = true; paintPane(); paintInsight(); });
/* ---------- Tambahan v7: simbol & favorit, bantuan, arus transaksi, senyap ---------- */
const DEFSYMS = ['XAUUSDT', 'QQQUSDT', 'XAUTUSDT', 'PAXGUSDT'];
const isGold = () => /^(XAU|PAXG)/.test(Q.sym), pts = v => isGold() ? ` · ${Math.round(v * 100)} poin` : '';
const lot3 = v => !Number.isFinite(v) ? '—' : Math.abs(v) >= 10 ? v.toFixed(1) : Math.abs(v) >= 1 ? v.toFixed(2) : v.toFixed(3);
const hq = k => `<button type="button" class="qd-help" data-h="${k}" aria-label="Bantuan">?</button>`;
function gradeOf(z) { if (z.score >= 76 && z.nT >= 2 && z.held >= 1) return ['TEMBOK', 'W']; if (z.nT === 0) return ['FRESH', 'F']; if (z.hold < 50) return ['RAWAN', 'R']; return ['TERUJI', 'T']; }
const gradeBadge = z => { const g = gradeOf(z); return `<span class="qd-badge g${g[1]}" title="Tembok = skor ≥ 76 & sudah diuji ≥ 2× dan pernah ditahan · Fresh = belum pernah diuji · Rawan = peluang tahan < 50% · Teruji = sisanya">${g[0]}</span>`; };
const zflt = z => Q.zf === 'S' ? z.type === 'S' : Q.zf === 'D' ? z.type === 'D' : Q.zf === 'W' ? gradeOf(z)[1] === 'W' : true;
const fseg = () => `<div class="qd-seg sm qd-fseg" id="qdFSeg">${[['all', 'Semua'], ['S', 'Supply'], ['D', 'Demand'], ['W', 'Tembok']].map(([k, l]) => `<button data-f="${k}" class="${Q.zf === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;

/* --- bantuan "?" --- */
const HELP = {
  pressure: ['Tekanan pasar', 'Perbandingan kekuatan <b style="color:var(--green)">pembeli</b> melawan <b style="color:var(--red)">penjual</b>. Gabungan tiga hal: antrean order di order book (DOM), arus transaksi agresif 20 candle terakhir, dan arus 5 menit terakhir.<br><br>Di atas 55% = buyer dominan, di bawah 45% = seller dominan. Datanya dari bursa Binance, bukan seluruh pasar emas.'],
  nearest: ['Zona terdekat', '<b>Supply</b> = area jual terdekat di atas harga. <b>Demand</b> = area beli terdekat di bawah harga.<br><br>• <b>Skor</b> 0–100 = kekuatan zona.<br>• <b>Tahan</b> = estimasi peluang harga bertahan di zona (bukan jaminan).<br>• <b>Uji</b> = berapa kali harga sudah menyentuh zona.<br>• <b>DOM</b> = jumlah order yang antre di dalam zona.<br><br>Klik kartu untuk menyorot zonanya di chart.'],
  zones: ['Daftar zona & label status', '<b>Kelas</b>: Strong (impuls besar) atau Medium (impuls sedang).<br><b>Status</b>:<br>• <b>TEMBOK</b> — skor ≥ 76, sudah diuji ≥ 2× dan pernah ditahan.<br>• <b>FRESH</b> — belum pernah diuji.<br>• <b>TERUJI</b> — sudah diuji dan masih layak.<br>• <b>RAWAN</b> — peluang tahan di bawah 50%.<br><br>Pakai filter Supply / Demand / Tembok untuk menyaring daftar.'],
  dom: ['DOM (order book)', 'Ringkasan antrean order <b>beli (BID)</b> dan <b>jual (ASK)</b> dari order book Binance sedalam 1000 level. <b>WALL</b> = antrean terbesar. Garis wall juga tampil di chart. Order di DOM bisa ditarik kapan saja, jadi gunakan sebagai konfirmasi, bukan sinyal tunggal.'],
  arus: ['Arus transaksi (tape nyata)', 'Daftar transaksi nyata dari Binance. <b style="color:var(--green)">BUYER</b> = pembeli agresif (membeli di harga ask), <b style="color:var(--red)">SELLER</b> = penjual agresif.<br><br><b>Gelombang</b> menampilkan selisih beli−jual per detik selama 2 menit: di atas garis tengah (hijau) = buyer dominan, di bawah (merah) = seller dominan. Transaksi beruntun searah dalam 0,6 detik digabung jadi satu baris. Ukuran dalam lot sesuai pengaturan “1 lot = … unit”.'],
  sesi: ['Riwayat uji per sesi', 'Menghitung berapa kali tiap zona diuji harga dalam sesi Asia, London, dan New York, beserta hasilnya (✓ ditahan, ✗ tembus). Jam sesi: Asia 07–15, London 15–20, New York 20–07 WIB.'],
  log: ['Log pelacakan live', 'Kejadian yang terekam saat halaman terbuka: harga menyentuh, menahan, atau menembus zona. Tersimpan di browser Anda.'],
  chart: ['Cara membaca chart', '• <b>Kotak merah/hijau</b> = zona Supply/Demand Strong, <b>kotak kuning</b> = Medium.<br>• <b>Garis putus-putus di tengah zona</b> = titik 50%.<br>• <b>Kotak ungu putus-putus</b> = zona dari timeframe lebih tinggi (HTF).<br>• <b>Titik kuning “#1, #2…”</b> = titik harga menguji zona (✓ ditahan, ✗ tembus).<br>• <b>◆ kuning</b> = candle dengan volume tak biasa.<br>• <b>VP</b> = profil volume (POC = harga paling ramai).<br>• <b>EMA</b> = garis tren sesuai periode di pengaturan.<br>• <b>WALL</b> = antrean order terbesar di order book.<br><br>Geser untuk pan, roda mouse untuk zoom, klik zona untuk detail, klik dua kali untuk reset.'],
  formula: ['Rumus kekuatan zona', 'Skor 0–100 dihitung dari lima komponen. Atur <b>bobot</b> masing-masing (impuls, kesegaran, volume, DOM, arus). Konfluensi HTF menambah/mengurangi skor di luar bobot ini.<br><br><b>Perilaku kesegaran</b>:<br>• <i>Absorpsi</i> — makin sering diuji makin lemah (zona “terkuras”).<br>• <i>Akumulasi</i> — makin sering diuji dan ditahan makin kuat.<br><br><b>Jarak minimal antar zona</b> menyaring zona yang berhimpitan (dalam kelipatan ATR); zona Strong didahulukan atas Medium.'],
  volume: ['Volume tak biasa', 'Candle ditandai ◆ bila volumenya ≥ N× rata-rata 20 candle sebelumnya. Di atas 1,5× ambang dianggap ekstrem (bar kuning). Lonjakan volume di zona sering menandakan pertarungan besar di area itu.'],
  follow: ['Mode Follow & sumber arah', 'Mode <b>Follow</b> hanya menggambar satu sisi zona mengikuti arah pasar. Sumber arah: tekanan buyer/seller, harga vs EMA, atau struktur swing (HH/HL vs LH/LL; BOS = harga menembus swing terakhir).'],
  alert: ['Alert zona', 'Memberi tahu (notifikasi dalam dashboard, suara, dan opsional notifikasi browser) saat harga mendekati/masuk zona Strong, saat zona ditahan atau tembus, dan saat Follow berbalik arah.'],
  stale: ['Deteksi senyap', 'Jika tidak ada transaksi baru selama beberapa detik (default 15), tab menampilkan peringatan “senyap”: pasar kemungkinan tutup/jeda, likuiditas sangat tipis, atau koneksi terputus. Otomatis kembali normal begitu transaksi masuk. Isi 0 untuk mematikan.']
};
let helpEl = document.getElementById('qdHelp'); const helpNew = !helpEl;
if (helpNew) { helpEl = document.createElement('div'); helpEl.id = 'qdHelp'; helpEl.className = 'qd-modal'; helpEl.hidden = true;
helpEl.innerHTML = '<div class="qd-mw" role="dialog" aria-modal="true"><div class="qd-mt2"><b id="qdHelpT"></b><button type="button" id="qdHelpX">Paham ✕</button></div><div id="qdHelpB" class="qd-mb2"></div></div>'; document.body.appendChild(helpEl); }
function openHelp(k) { const h = HELP[k]; if (!h) return; helpEl.querySelector('#qdHelpT').textContent = h[0]; helpEl.querySelector('#qdHelpB').innerHTML = h[1]; helpEl.hidden = false; }
if (helpNew) helpEl.addEventListener('click', e => { if (e.target === helpEl || e.target.id === 'qdHelpX') helpEl.hidden = true; });
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.qd-help'); if (b && root.contains(b)) { e.stopPropagation(); e.preventDefault(); openHelp(b.dataset.h); } }, true);

/* --- simbol, favorit, tambah simbol --- */
const symMenu = document.createElement('div'); symMenu.id = 'qdSymMenu' + CFG.sfx; symMenu.className = 'qd-symmenu'; symMenu.hidden = true; document.body.appendChild(symMenu);
function symList() { const all = Array.from(new Set([...DEFSYMS, ...Q.syms])); return all.map((s, i) => [s, i]).sort((a, b) => (Q.fav.includes(b[0]) - Q.fav.includes(a[0])) || (Q.fav.indexOf(a[0]) - Q.fav.indexOf(b[0])) || (a[1] - b[1])).map(x => x[0]); }
function renderSymMenu() {
  symMenu.innerHTML = '<div class="qd-symhead">Pilih instrumen · ★ favorit naik ke atas</div>' + symList().map(s => `<div class="qd-symrow ${s === Q.sym ? 'on' : ''}" data-sym="${s}"><span>${s}</span><span><button type="button" class="qd-star ${Q.fav.includes(s) ? 'on' : ''}" data-star="${s}" title="Jadikan favorit">${Q.fav.includes(s) ? '★' : '☆'}</button>${DEFSYMS.includes(s) ? '' : `<button type="button" class="qd-del" data-del="${s}" title="Hapus simbol">×</button>`}</span></div>`).join('') + '<div class="qd-symrow add" data-add="1">＋ Tambah simbol Binance…</div>';
}
function posSymMenu() { const r = $('qdSymBtn').getBoundingClientRect(); symMenu.style.left = Math.max(8, Math.min(innerWidth - 260, r.left)) + 'px'; symMenu.style.top = (r.bottom + 6) + 'px'; }
function setSymbol(s) { Q.sym = s; Q.heat = []; Q.heatEv = []; Q.hWalls = null; Q.hstp = 0; Q.lastAid = 0; LSS('qd_sym', s); Q.lot = lotFor(s); $('qdLot').value = Q.lot; reload(); }
async function addSymbol() {
  const raw = prompt('Masukkan simbol Binance, mis. BTCUSDT, ETHUSDT, XAUUSDT:'); if (!raw) return; const s = raw.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,20}$/.test(s)) { toast('Format simbol tidak valid', 'S'); return; }
  try { let d = await fj(`${HOSTS.fut.rest}klines?symbol=${s}&interval=1m&limit=2`); if (!Array.isArray(d)) d = await fj(`${HOSTS.spot.rest}klines?symbol=${s}&interval=1m&limit=2`); if (!Array.isArray(d) || !d.length) throw new Error('x'); if (!Q.syms.includes(s) && !DEFSYMS.includes(s)) { Q.syms.push(s); LSS('qd_syms', Q.syms); } setSymbol(s); toast(`Simbol ${s} ditambahkan. Atur “1 lot = … unit” di Pengaturan bila perlu.`, 'info'); }
  catch (e) { toast(`Simbol ${s} tidak ditemukan di Binance`, 'S'); }
}
$('qdSymBtn').onclick = e => { e.stopPropagation(); symMenu.hidden = !symMenu.hidden; if (!symMenu.hidden) { renderSymMenu(); posSymMenu(); } };
symMenu.addEventListener('click', e => {
  e.stopPropagation(); const st = e.target.closest('[data-star]'), dl = e.target.closest('[data-del]'), ad = e.target.closest('[data-add]'), r = e.target.closest('[data-sym]');
  if (st) { const s = st.dataset.star, i = Q.fav.indexOf(s); if (i >= 0) Q.fav.splice(i, 1); else Q.fav.push(s); LSS('qd_fav', Q.fav); renderSymMenu(); paintHead(); return; }
  if (dl) { const s = dl.dataset.del; Q.syms = Q.syms.filter(x => x !== s); Q.fav = Q.fav.filter(x => x !== s); LSS('qd_syms', Q.syms); LSS('qd_fav', Q.fav); renderSymMenu(); if (Q.sym === s) setSymbol(CFG.defSym); return; }
  if (ad) { symMenu.hidden = true; addSymbol(); return; }
  if (r) { symMenu.hidden = true; if (r.dataset.sym !== Q.sym) setSymbol(r.dataset.sym); }
});
document.addEventListener('click', e => { if (!symMenu.hidden && !symMenu.contains(e.target)) symMenu.hidden = true; });
addEventListener('scroll', () => { if (!symMenu.hidden) posSymMenu(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') { helpEl.hidden = true; symMenu.hidden = true; } });

/* --- tape transaksi, gelombang, senyap --- */
function tapeAdd(t, buy, q, px, ct, mode) {
  const L = Q.tape, f = L[0], now = Date.now(), hist = mode === 'hist';
  if (f && f.buy === buy && t - f.t < 600) { f.q += q; f.px = px; f.n++; f.t = t; } else { L.unshift({ t, buy, q, px, n: 1 }); if (L.length > 150) L.pop(); }
  if (Q.cnt.t !== ct) Q.cnt = { t: ct, bq: 0, sq: 0, bn: 0, sn: 0 };
  if (hist && t < ct) return;
  if (buy) { Q.cnt.bq += q; Q.cnt.bn++; if (!hist) Q.waveAcc.b += q; } else { Q.cnt.sq += q; Q.cnt.sn++; if (!hist) Q.waveAcc.s += q; }
  if (!hist) { Q.lastTick = now; Q.tickTs.push(now); }
}
function waveTick() { Q.wave.push({ b: Q.waveAcc.b / Q.lot, s: Q.waveAcc.s / Q.lot }); Q.waveAcc = { b: 0, s: 0 }; if (Q.wave.length > 120) Q.wave.shift(); const lim = Date.now() - 5000; while (Q.tickTs.length && Q.tickTs[0] < lim) Q.tickTs.shift(); }
function staleCheck() {
  if (!Q.started || !Q.c.length) return; const age = (Date.now() - Q.lastTick) / 1000, was = Q.stale; Q.stale = Q.staleSec > 0 && age >= Q.staleSec;
  if (Q.stale && !was) notify(`⏸ Tidak ada tick baru ${Q.sym} selama ${Q.staleSec}+ dtk — pasar mungkin tutup/jeda`, 'info');
  if (!Q.stale && was) notify(`▶ Tick ${Q.sym} masuk lagi — aliran data pulih`, 'info');
}
function paintStale() {
  const el = $('qdStale'); $('qdSymBtn').textContent = `${Q.fav.includes(Q.sym) ? '★ ' : ''}${Q.sym} ▾`; if (!el) return;
  if (Q.stale) { $('qdLive').className = 'qd-live err'; setT('qdLive', '⏸ Senyap'); el.innerHTML = `⏸ Tidak ada tick baru untuk <b>${Q.sym}</b> selama <b>${Math.floor((Date.now() - Q.lastTick) / 1000)} dtk</b> — pasar kemungkinan sedang tutup/jeda, likuiditas sangat tipis, atau koneksi terputus. Chart menampilkan data terakhir dan lanjut otomatis begitu tick masuk. ${hq('stale')}`; el.hidden = false; } else if (!el.hidden) el.hidden = true;
}
function paintArus() {
  const c = Q.cnt, w = Q.wave.slice(-60), b = w.reduce((s, x) => s + x.b, 0), s = w.reduce((q, x) => q + x.s, 0), tot = b + s, bp = tot > 0 ? b / tot * 100 : 50, rate = Q.tickTs.length / 5, net = b - s;
  setT('qaB', `BUYER ${c.bn}× · ${lot3(c.bq / Q.lot)} lot`); setT('qaS', `SELLER ${c.sn}× · ${lot3(c.sq / Q.lot)} lot`); setT('qaRate', `${rate.toFixed(1)} tick/dtk · ${Date.now() - Q.wsTick < 5000 ? 'WebSocket' : 'REST polling'}`);
  setT('qaWT', `▲ BUYER ${bp.toFixed(0)}%`); setT('qaWB', `▼ SELLER ${(100 - bp).toFixed(0)}%`); setT('qaWN', tot === 0 ? 'menunggu tick' : net >= 0 ? `▲ NAIK +${lot3(net)} lot/60s` : `▼ TURUN ${lot3(net)} lot/60s`);
  const dl = (c.bq - c.sq) / Q.lot; setT('qaK1', lot3(b)); setT('qaK2', lot3(s)); setT('qaK3', (dl >= 0 ? '+' : '') + lot3(dl)); $('qaK3').style.color = dl >= 0 ? 'var(--green)' : 'var(--red)'; setT('qaK4', Q.lastTick ? `${Math.max(0, Math.floor((Date.now() - Q.lastTick) / 1000))} dtk lalu` : '—');
  const L = Q.tape.filter(x => x.q / Q.lot >= Q.tapeMin).slice(0, 30), sz = L.map(x => x.q).sort((x, y) => x - y), p80 = sz.length ? sz[Math.floor(sz.length * .8)] : 0;
  setH('qaTape', L.map(x => `<div class="qd-tp ${x.buy ? 'b' : 's'} ${sz.length > 4 && x.q >= p80 ? 'big' : ''}"><span>${wib(x.t, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</span><span>${x.buy ? 'BUYER' : 'SELLER'} @ ${f2(x.px)}</span><span>${x.buy ? '▲' : '▼'} ${lot3(x.q / Q.lot)} lot${x.n > 1 ? ` <small>(${x.n}×)</small>` : ''}</span></div>`).join('') || `<div class="qd-empty">Belum ada transaksi. Sumber: ${Date.now() - Q.wsTick < 5000 ? 'WebSocket' : 'REST polling (WebSocket belum mengirim data)'}. Jika tetap kosong, periksa koneksi ke Binance (jaringan/ISP bisa memblokir) atau pastikan simbol aktif diperdagangkan.</div>`);
}
function drawWave() {
  const cv = $('qdWave'); if (!cv || $('qdArus').hidden) return; const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return; const d = Math.min(ML ? 1.5 : 2, devicePixelRatio || 1);
  if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
  const mid = H / 2, amp = H / 2 - 20, NW = 120, sm = []; Q.wave.forEach((x, i) => { const v = x.b - x.s; sm.push(i ? sm[i - 1] * .6 + v * .4 : v); });
  const mx = Math.max(1e-9, ...sm.map(Math.abs)), sx = (W - 12) / (NW - 1), X = i => W - 8 - (sm.length - 1 - i) * sx, Yv = v => mid - v / mx * amp;
  let g = c.createLinearGradient(0, 0, 0, mid); g.addColorStop(0, 'rgba(45,245,163,.10)'); g.addColorStop(1, 'rgba(45,245,163,0)'); c.fillStyle = g; c.fillRect(0, 0, W, mid);
  g = c.createLinearGradient(0, mid, 0, H); g.addColorStop(0, 'rgba(255,75,110,0)'); g.addColorStop(1, 'rgba(255,75,110,.10)'); c.fillStyle = g; c.fillRect(0, mid, W, mid);
  c.strokeStyle = 'rgba(53,224,255,.45)'; c.lineWidth = 1; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(0, mid); c.lineTo(W, mid); c.stroke(); c.setLineDash([]);
  if (sm.length > 1) {
    const path = () => { c.beginPath(); c.moveTo(X(0), mid); sm.forEach((v, i) => { if (!i) c.lineTo(X(0), Yv(v)); else { const px = X(i - 1), py = Yv(sm[i - 1]), cx = (px + X(i)) / 2; c.quadraticCurveTo(px, py, cx, (py + Yv(v)) / 2); } }); c.lineTo(X(sm.length - 1), Yv(sm[sm.length - 1])); };
    [[0, mid, 'rgba(45,245,163,.5)', '#2df5a3'], [mid, H, 'rgba(255,75,110,.5)', '#ff4b6e']].forEach(([y0, y1, fill, line]) => { c.save(); c.beginPath(); c.rect(0, y0, W, y1 - y0); c.clip(); path(); c.lineTo(X(sm.length - 1), mid); c.closePath(); c.fillStyle = fill; c.fill(); path(); c.strokeStyle = line; c.lineWidth = 2; c.stroke(); c.restore(); });
    const lv = sm[sm.length - 1], hx = X(sm.length - 1), hy = Yv(lv); c.fillStyle = lv >= 0 ? '#2df5a3' : '#ff4b6e'; c.beginPath(); c.arc(hx, hy, 4, 0, 6.2832); c.fill(); c.strokeStyle = lv >= 0 ? 'rgba(45,245,163,.35)' : 'rgba(255,75,110,.35)'; c.lineWidth = 5; c.beginPath(); c.arc(hx, hy, 8, 0, 6.2832); c.stroke();
  }
  c.fillStyle = 'rgba(167,182,220,.7)'; c.font = '9px sans-serif'; c.fillText(`skala ±${lot3(mx)} lot/dtk`, 6, H - 6);
}
$('qdTapeMin').value = String(Q.tapeMin); $('qdTapeMin').onchange = e => { Q.tapeMin = +e.target.value || 0; paintArus(); };
$('qdFrMode').value = Q.frMode; $('qdFrMode').onchange = e => { Q.frMode = e.target.value; LSS('qd_frmode', Q.frMode); render(); };
['qdWImp', 'qdWFr', 'qdWVol', 'qdWDom', 'qdWFlow'].forEach(id => { $(id).oninput = e => { $(id + 'L').textContent = e.target.value; }; });
$('qdNav').onclick = e => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.n, mp = Math.max(0, Q.c.length - Math.min(Q.n, Q.c.length)); if (a === 'left') Q.pan = clamp(Q.pan + 8, 0, mp); else if (a === 'right') Q.pan = clamp(Q.pan - 8, 0, mp); else if (a === 'live') Q.pan = 0; else if (a === 'zin') { Q.n = clamp(Math.round(Q.n * .85), 30, 400); $('qdN').value = Q.n; LSS('qd_n', Q.n); } else if (a === 'zout') { Q.n = clamp(Math.round(Q.n * 1.18), 30, 400); $('qdN').value = Q.n; LSS('qd_n', Q.n); } Q.dirty = true; };
syncTabs();

/* ===== v8: perbaikan feed + analisis lanjutan (sweep, rencana trade, CVD/ABS, PD/OTE, heatmap, berita) ===== */
const TFMS = { '1m': 6e4, '3m': 18e4, '5m': 3e5, '15m': 9e5, '30m': 18e5, '1h': 36e5, '4h': 144e5, '1d': 864e5 };
const FXLS = { fxLiq: 'qd_fxliq', fxCvd: 'qd_fxcvd', fxPd: 'qd_fxpd', fxHeat: 'qd_fxheat', fxPlan: 'qd_fxplan', fxNews: 'qd_fxnews' };

/* --- feed cadangan: REST polling bila WebSocket diblokir / tidak mengirim data --- */
function onPolled(T, p, q, m, hist) {
  const last = Q.c[Q.c.length - 1]; if (!last) return; const pr = p + Q.ofs;
  if (!hist) { Q.px = pr; last.c = pr; if (pr > last.h) last.h = pr; if (pr < last.l) last.l = pr; }
  if (T >= Date.now() - 300000) { Q.flow.push({ t: T, q, buy: !m }); const lim = Date.now() - 300000; while (Q.flow.length && Q.flow[0].t < lim) Q.flow.shift(); }
  tapeAdd(T, !m, q, pr, last.t, hist ? 'hist' : 'live'); Q.dirty = true;
}
async function loadTrades(first) {
  if (Q.trBusy) return; Q.trBusy = true; const tok = Q.tok;
  try {
    const url = `${HOSTS[Q.host].rest}aggTrades?symbol=${Q.sym}&limit=${first || !Q.lastAid ? 200 : 1000}` + (!first && Q.lastAid ? `&fromId=${Q.lastAid + 1}` : '');
    const d = await fj(url); if (tok !== Q.tok || !Array.isArray(d)) return;
    d.forEach(t => { const a = +t.a; if (Q.lastAid && a <= Q.lastAid) return; Q.lastAid = a; onPolled(+t.T, +t.p, +t.q, !!t.m, !!first); });
  } catch (e) { } finally { Q.trBusy = false; }
}
async function pollKl() {
  if (Q.klBusy) return; Q.klBusy = true; const tok = Q.tok;
  try {
    const d = await fj(`${HOSTS[Q.host].rest}klines?symbol=${Q.sym}&interval=${Q.tf}&limit=2`); if (tok !== Q.tok || !Array.isArray(d)) return;
    d.forEach(k => { const row = { t: +k[0], o: +k[1] + Q.ofs, h: +k[2] + Q.ofs, l: +k[3] + Q.ofs, c: +k[4] + Q.ofs, v: +k[5], tb: +k[9] }, last = Q.c[Q.c.length - 1]; if (!last) return; if (row.t === last.t) Q.c[Q.c.length - 1] = row; else if (row.t > last.t) { Q.c.push(row); if (Q.c.length > 1600) Q.c.shift(); Q.needAn = true; } else { const i = Q.c.findIndex(x => x.t === row.t); if (i >= 0) Q.c[i] = row; } });
    Q.px = Q.c[Q.c.length - 1].c; Q.dirty = true;
  } catch (e) { } finally { Q.klBusy = false; }
}

/* --- bendera fitur (chip chart + saklar di tab Analisis) --- */
function setFlag(k, v) {
  Q[k] = v; const L = LAYERS.find(x => x[0] === k); LSS(L ? L[2] : FXLS[k], v);
  $('qdLayers').querySelectorAll('button').forEach(b => { if (b.dataset.k === k) b.classList.toggle('on', v); }); const sw = $('qd_' + k); if (sw) sw.checked = v;
  Q.dirty = true; if (['optMed', 'fxLiq', 'fxCvd', 'fxPd'].includes(k)) analyze(); if (k === 'fxNews') newsTick(); render();
}

/* --- analisis: likuiditas, absorpsi, CVD, premium/discount --- */
function anaCalc(c, A) {
  const n = c.length, out = { liq: { pools: [], sweeps: [], open: [] }, abs: [], cv: null, cvDiv: null, pd: null };
  const sw = Q.sw || swings(c, Q.swL), tol = Q.eqTol * A, L = Q.swL;
  const scan = (lv, from, hs) => { for (let k = Math.max(0, from); k < n; k++) { const x = c[k]; if (hs ? x.h > lv : x.l < lv) return { k, sweep: hs ? x.c <= lv : x.c >= lv, wick: hs ? x.h - lv : lv - x.l }; } return null; };
  const rx = (k, lv, hs) => { let m = hs ? Infinity : -Infinity; for (let j = k; j <= Math.min(n - 1, k + 5); j++) m = hs ? Math.min(m, c[j].l) : Math.max(m, c[j].h); return Number.isFinite(m) ? Math.abs(lv - m) / A : 0; };
  const mk = (arr, type) => { const cl = []; arr.slice(-60).forEach(s => { const f = cl.find(k => Math.abs(k.price - s.p) <= tol); if (f) { f.n++; f.j = s.i; f.price = type === 'EQH' ? Math.max(f.price, s.p) : Math.min(f.price, s.p); } else cl.push({ type, price: s.p, n: 1, i: s.i, j: s.i }); }); return cl.filter(k => k.n >= 2); };
  const pools = [...mk(sw.H, 'EQH'), ...mk(sw.L, 'EQL')];
  pools.forEach(p => { const hs = p.type === 'EQH', r = scan(p.price, p.j + L + 1, hs); p.state = !r ? 'aktif' : r.sweep ? 'sweep' : 'tembus'; if (r) { p.k = r.k; if (r.sweep) out.liq.sweeps.push({ kind: p.type, dir: hs ? 'bear' : 'bull', idx: r.k, level: p.price, n: p.n, wick: r.wick, rx: rx(r.k, p.price, hs) }); } else out.liq.open.push({ type: hs ? 'BSL' : 'SSL', kind: `${p.type} ×${p.n}`, price: p.price, i: p.i }); });
  [['H', true], ['L', false]].forEach(([key, hs]) => sw[key].slice(-30).forEach(s => {
    if (n - s.i > 200) return; const r = scan(s.p, s.i + L + 1, hs), inPool = pools.some(p => Math.abs(p.price - s.p) <= tol);
    if (r && r.sweep && r.wick >= .05 * A && r.k - s.i >= 8 && !out.liq.sweeps.some(x => x.idx === r.k && Math.abs(x.level - s.p) <= tol)) out.liq.sweeps.push({ kind: hs ? 'SWH' : 'SWL', dir: hs ? 'bear' : 'bull', idx: r.k, level: s.p, n: 1, wick: r.wick, rx: rx(r.k, s.p, hs) });
    else if (!r && !inPool) out.liq.open.push({ type: hs ? 'BSL' : 'SSL', kind: hs ? 'SWH' : 'SWL', price: s.p, i: s.i });
  }));
  out.liq.pools = pools; out.liq.sweeps.sort((a, b) => b.idx - a.idx); out.liq.sweeps = out.liq.sweeps.slice(0, 25);
  // CVD + divergensi
  const cv = new Float64Array(n); let s0 = 0; for (let i = 0; i < n; i++) { s0 += 2 * c[i].tb - c[i].v; cv[i] = s0; } out.cv = cv;
  const H = sw.H.slice(-2), Lw = sw.L.slice(-2);
  if (H.length === 2 && n - H[0].i < 220 && H[1].p > H[0].p + .05 * A && cv[H[1].i] < cv[H[0].i]) out.cvDiv = { dir: 'bear', i1: H[0].i, i2: H[1].i };
  else if (Lw.length === 2 && n - Lw[0].i < 220 && Lw[1].p < Lw[0].p - .05 * A && cv[Lw[1].i] > cv[Lw[0].i]) out.cvDiv = { dir: 'bull', i1: Lw[0].i, i2: Lw[1].i };
  // absorpsi: volume tinggi + net agresif satu arah, tapi harga tidak ikut
  for (let i = 21; i < n; i++) {
    if (n - i > 200) continue; const x = c[i], rg = x.h - x.l; if (rg <= 0 || rg > 1.2 * A) continue; const v = volRatio(i); if (v.r < Q.absVol) continue;
    const dr = x.v ? (2 * x.tb - x.v) / x.v : 0, pos = (x.c - x.l) / rg; let dir = null; if (dr <= -.12 && pos >= .5) dir = 'bull'; else if (dr >= .12 && pos <= .5) dir = 'bear'; if (!dir) continue;
    const z = Q.all.find(o => !o.broken && Math.min(o.top, x.h + .2 * A) - Math.max(o.bot, x.l - .2 * A) > 0);
    out.abs.push({ idx: i, dir, vr: v.r, dr, ctx: z ? `${z.type === 'D' ? 'Demand' : 'Supply'} ${f2(z.bot)}–${f2(z.top)}` : '' });
  }
  out.abs = out.abs.slice(-30);
  // premium / discount + OTE
  const N = Math.min(Q.pdN, n); let Hh = -Infinity, Ll = Infinity, ih = 0, il = 0; for (let k = n - N; k < n; k++) { if (c[k].h > Hh) { Hh = c[k].h; ih = k; } if (c[k].l < Ll) { Ll = c[k].l; il = k; } }
  const R = Hh - Ll; if (R > 0) out.pd = { H: Hh, L: Ll, EQ: Ll + R / 2, ih, il, dir: ih > il ? 'bull' : 'bear', ote: ih > il ? [Hh - .79 * R, Hh - .62 * R] : [Ll + .62 * R, Ll + .79 * R], oteSide: ih > il ? 'BUY' : 'SELL' };
  const s1 = out.liq.sweeps[0]; if (s1 && c[s1.idx].t > Q.lastSweepT) { if (Q.lastSweepT && n - s1.idx <= 2) notify(`🧹 Sweep ${s1.dir === 'bear' ? 'BSL (sisi atas disapu)' : 'SSL (sisi bawah disapu)'} @ ${f2(s1.level)} (${s1.kind}) — harga ditutup kembali`, s1.dir === 'bear' ? 'S' : 'D'); Q.lastSweepT = c[s1.idx].t; }
  return out;
}
function pdOk(z) { if (!Q.pdF || !Q.ana || !Q.ana.pd) return true; const prem = z.mid > Q.ana.pd.EQ; return z.type === 'D' ? !prem : prem; }
function zoneExtras(z) {
  const pd = Q.ana && Q.ana.pd; z.pdTag = null; z.ote = false; z.sweeps = z.tests.filter(t => t.sw).length; z.newsOn = false;
  if (pd) { const prem = z.mid > pd.EQ; z.pdTag = prem ? 'PREMIUM' : 'DISCOUNT'; z.pdAligned = z.type === 'D' ? !prem : prem; z.ote = Math.min(z.top, pd.ote[1]) - Math.max(z.bot, pd.ote[0]) > 0; }
  if (Q.fxNews && Q.nws.active) { z.newsOn = true; if (Q.nwDamp) { z.hold = Math.round(z.hold * .8); z.holdSrc += ' · diredam berita (×0,8)'; } }
}

/* --- berita --- */
function newsEvents() {
  let ev = []; try { ev = (window.__CAL ? window.__CAL() : []).map(e => ({ t: e.t * 1000, ccy: String(e.ccy || '').toUpperCase(), title: e.title, imp: e.imp })); } catch (e) { }
  if (!ev.length) try { ev = (window.__NEWS ? window.__NEWS() : []).map(n => { const t = n.time && n.time.toMillis ? n.time.toMillis() : Number(n.time); return { t, ccy: String(n.currency || '').toUpperCase(), title: n.title, imp: n.impact === 'high' ? 3 : n.impact === 'medium' ? 2 : 1 }; }); } catch (e) { }
  const cc = String(Q.nwCcy).split(/[ ,;]+/).map(s => s.trim().toUpperCase()).filter(Boolean);
  return ev.filter(e => e.t > 0 && e.title && e.imp >= Q.nwImp && (!cc.length || cc.includes('ALL') || cc.includes(e.ccy))).sort((a, b) => a.t - b.t);
}
function newsTick() {
  const now = Date.now(), ev = newsEvents(), pre = Q.nwPre * 6e4, post = Q.nwPost * 6e4, act = ev.filter(e => now >= e.t - pre && now <= e.t + post);
  Q.nws = { ev, active: Q.fxNews && act.length > 0, act, next: ev.find(e => e.t > now) || null, recent: ev.filter(e => e.t <= now && now - e.t <= 12 * 36e5).slice(-3) };
  if (Q.fxNews) act.forEach(e => { const k = e.t + e.title; if (!Q.newsSeen[k]) { Q.newsSeen[k] = 1; notify(`📰 ${e.ccy} ${e.title} ${e.t > now ? 'dalam ' + Math.round((e.t - now) / 6e4) + ' mnt' : 'baru rilis'} — zona diberi tanda berita`, 'info'); } });
}
function paintNews() {
  const el = $('qdNews'); if (!el) return; const n = Q.nws;
  if (Q.fxNews && n.active) { const e = n.act[0], d = Math.round((e.t - Date.now()) / 6e4); el.innerHTML = `📰 <b>${e.title}</b> (${e.ccy}) ${d > 0 ? `dalam <b>${d} mnt</b>` : d === 0 ? '<b>sekarang</b>' : `<b>${-d} mnt lalu</b>`} — zona diberi tanda <b>⚠ BERITA</b>${Q.nwDamp ? ' dan peluang tahan diredam 20%' : ''}. Volatilitas bisa merusak zona; pertimbangkan menunggu. ${hq('fxnews')}`; el.hidden = false; } else if (!el.hidden) el.hidden = true;
}

/* --- Margin Rule Guard (membaca konfigurasi tab Risk) + rencana trade --- */
function mgInfo() {
  let cfg = { base: 'balance', pct: 80, buffer: 10, contract: 100, lev: '', price: '', maxLot: '', mode: 'auto', mBal: '', mLots: '' }; try { Object.assign(cfg, JSON.parse(localStorage.getItem('ffx_marginrule') || '{}')); } catch (e) { }
  const a = (window.__FX && window.__FX.account) || {}, N = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(x) ? x : 0; }, manual = cfg.mode === 'manual';
  const bal = manual ? N(cfg.mBal) : N(a.balance), eq = manual ? bal : N(a.equity), st = manual ? bal : N(a.startingBalance), base = cfg.base === 'equity' ? eq : cfg.base === 'start' ? (st || bal) : bal;
  const limit = base * N(cfg.pct) / 100, safeLimit = limit * (1 - Math.min(90, Math.max(0, N(cfg.buffer))) / 100), pos = manual ? [] : (a.positions || []), lots = manual ? N(cfg.mLots) : pos.reduce((s, p) => s + N(p.volume), 0);
  let used = manual ? 0 : N(a.margin); const lev = N(cfg.lev) > 0 ? N(cfg.lev) : N(a.leverage); let price = N(cfg.price); if (!(price > 0)) { const b = N(a.bid), k = N(a.ask); if (b > 0 && k > 0) price = (b + k) / 2; }
  const contract = N(cfg.contract) || 100, formula = lev > 0 && price > 0 ? contract * price / lev : 0, calib = used > 0 && lots > 0 && new Set(pos.map(p => p.symbol)).size === 1 ? used / lots : 0, perLot = calib || formula; if (manual) used = lots * perLot;
  const maxLot = N(cfg.maxLot), capLeft = maxLot > 0 ? Math.max(0, maxLot - lots) : Infinity, fl = x => Math.floor(Math.max(0, x) * 100 + 1e-9) / 100;
  return { ok: limit > 0 && perLot > 0, balance: bal, base, pct: N(cfg.pct), limit, safeLimit, used, lots, perLot, lev, addMax: perLot > 0 ? Math.min(fl((limit - used) / perLot), capLeft) : 0, addSafe: perLot > 0 ? Math.min(fl((safeLimit - used) / perLot), capLeft) : 0 };
}
function planFor(z) {
  if (!z || !Q.atr) return null; const D = z.type === 'D', A = Q.atr, entry = Q.plEntry === 'prox' ? (D ? z.top : z.bot) : z.mid, sl = D ? z.bot - Q.plBuf * A : z.top + Q.plBuf * A, risk = Math.abs(entry - sl); if (!(risk > 0)) return null;
  const sg = D ? 1 : -1, cand = [];
  Q.all.filter(o => !o.broken && o.type !== z.type && (D ? o.bot > entry : o.top < entry)).sort((a, b) => D ? a.bot - b.bot : b.top - a.top).slice(0, 2).forEach(o => cand.push({ label: `Zona ${o.type === 'S' ? 'Supply' : 'Demand'} ${o.tier === 'M' ? 'Medium' : 'Strong'}`, p: D ? o.bot : o.top }));
  const lq = Q.ana && Q.ana.liq.open.filter(o => (D ? o.type === 'BSL' && o.price > entry : o.type === 'SSL' && o.price < entry)).sort((a, b) => D ? a.price - b.price : b.price - a.price)[0]; if (lq) cand.push({ label: `Likuiditas ${lq.type} (${lq.kind})`, p: lq.price });
  cand.push({ label: '2R', p: entry + sg * 2 * risk });
  const tps = cand.map(t => ({ ...t, r: Math.abs(t.p - entry) / risk })).filter(t => t.r >= .8).sort((a, b) => a.r - b.r).filter((t, i, ar) => !i || Math.abs(t.p - ar[i - 1].p) > .1 * A).slice(0, 3);
  const mg = mgInfo(), bal = +Q.plBal > 0 ? +Q.plBal : mg.balance, lossPerLot = risk * Q.lot, warn = [], notes = [];
  let lots = 0, riskUsd = 0; if (bal > 0) { riskUsd = bal * Q.plRisk / 100; lots = Math.floor(riskUsd / lossPerLot * 100 + 1e-9) / 100; } else warn.push('Balance belum tersedia — isi “Balance manual” atau tunggu data EA.');
  let fin = lots, mgS = null; if (isGold() && mg.ok) { const nu = mg.used + lots * mg.perLot; mgS = { status: nu > mg.limit ? 'violation' : nu > mg.safeLimit ? 'warn' : 'ok', newUsed: nu }; if (lots > mg.addSafe) { fin = mg.addSafe; notes.push(`Lot dibatasi Margin Rule Guard: ${lots.toFixed(2)} → ${fin.toFixed(2)}`); } } else if (isGold()) notes.push('Margin Rule Guard belum bisa dihitung (data akun/EA atau leverage belum tersedia).'); else notes.push('Margin Guard hanya untuk simbol emas.');
  if (bal > 0 && lots < .01) warn.push('Risiko terlalu kecil untuk lot minimum 0,01 — naikkan risiko % atau perlebar SL.');
  if (tps[0] && tps[0].r < Q.plRR) warn.push(`RR target pertama ${tps[0].r.toFixed(1)} < minimum ${Q.plRR}.`); if (z.hold < 50) warn.push(`Peluang tahan zona hanya ${z.hold}%.`);
  if (Q.fxPd && z.pdTag && !z.pdAligned) warn.push(`${D ? 'Demand' : 'Supply'} berada di area ${z.pdTag.toLowerCase()} (kontra PD).`); if (z.conf && z.conf.some(x => !x.ok)) warn.push('Zona berada di dalam zona HTF berlawanan.'); if (z.newsOn) warn.push('Ada berita high-impact di sekitar waktu ini.'); if (Q.stale) warn.push('Data live sedang senyap.');
  if (z.inside) notes.push('Harga sedang di dalam zona — entry 50% bisa sudah terlewati.');
  const ract = fin * lossPerLot; return { zkey: z.key, side: D ? 'BUY' : 'SELL', D, entry, sl, risk, tps, bal, lots, fin, riskUsd, ract, rpct: bal > 0 ? ract / bal * 100 : 0, mg, mgS, warn, notes, lossPerLot };
}
function updPlan() { const z = Q.fxPlan && Q.sel ? byKey(Q.sel) : null; Q.plan = z ? planFor(z) : null; }
function planText(p, z) { return `${p.side} ${Q.sym} ${Q.tf} · zona ${sideName(z)} ${tierName(z)} ${f2(z.bot)}–${f2(z.top)} (skor ${z.score}, tahan ${z.hold}%)\nEntry ${f2(p.entry)} · SL ${f2(p.sl)} (${f2(p.risk)} $)\n${p.tps.map((t, i) => `TP${i + 1} ${f2(t.p)} (${t.r.toFixed(1)}R · ${t.label})`).join('\n')}\nLot ${p.fin.toFixed(2)} · risiko ${p.rpct.toFixed(2)}% (${p.ract.toFixed(2)} USD)`; }

/* --- heatmap DOM historis --- */
function niceStep(x) { const e = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1e-9)))); return [1, 2, 5, 10].map(m => m * e).find(v => v >= x) || e * 10; }
function heatWalls(s) {
  const vals = []; for (let j = 0; j < s.n; j++) if (s.v[j] > 0) vals.push(s.v[j]); if (vals.length < 8) { Q.hWalls = null; return; }
  vals.sort((a, b) => a - b); const thr = Math.max(vals[vals.length >> 1] * 3, vals[Math.floor(vals.length * .95)]), cur = new Map(); for (let j = 0; j < s.n; j++) if (s.v[j] >= thr) cur.set(j + s.b0, s.v[j]);
  const prev = Q.hWalls;
  if (prev && prev.ofs === Q.ofs && prev.stp === s.stp) {
    const A = Q.atr || 1; prev.m.forEach((q0, gi) => { const j = gi - s.b0, q1 = j >= 0 && j < s.n ? s.v[j] : 0; if (q1 < q0 * .35) { const price = gi * s.stp + s.stp / 2, touched = Q.hLo <= price + s.stp && Q.hHi >= price - s.stp; Q.heatEv.unshift({ t: s.t, price, qty: q0, side: price < s.mid ? 'BID' : 'ASK', kind: touched ? 'dimakan' : 'ditarik' }); } });
    cur.forEach((q1, gi) => { if (!prev.m.has(gi) && Math.abs(gi * s.stp - s.mid) <= A * 6) Q.heatEv.unshift({ t: s.t, price: gi * s.stp + s.stp / 2, qty: q1, side: gi * s.stp < s.mid ? 'BID' : 'ASK', kind: 'muncul' }); });
    if (Q.heatEv.length > 60) Q.heatEv.length = 60;
  }
  Q.hWalls = { m: cur, ofs: Q.ofs, stp: s.stp };
}
function heatAdd() {
  if (!Q.fxHeat || !Q.bids.length || !Q.asks.length) return; const now = Date.now(); if (Q.heat.length && now - Q.heat[Q.heat.length - 1].t < 3500) return;
  const lo = Q.bids[Q.bids.length - 1][0], hi = Q.asks[Q.asks.length - 1][0]; if (!Q.hstp) Q.hstp = niceStep((hi - lo) / 100);
  const stp = Q.hstp, b0 = Math.floor(lo / stp), n = Math.min(500, Math.floor(hi / stp) - b0 + 2), v = new Float32Array(n), put = arr => arr.forEach(([p, q]) => { const j = Math.floor(p / stp) - b0; if (j >= 0 && j < n) v[j] += q / Q.lot; });
  put(Q.bids); put(Q.asks); const s = { t: now, b0, n, v, ofs: Q.ofs, mid: (Q.bids[0][0] + Q.asks[0][0]) / 2, stp }; heatWalls(s); Q.heat.push(s); if (Q.heat.length > 1500) Q.heat.shift(); Q.hHi = s.mid; Q.hLo = s.mid;
}
function drawHeat(c, g) {
  const { all, start, cw, aw, lo, hi, Y } = g, tf = TFMS[Q.tf] || 9e5, t0 = all[0].t, stp = Q.hstp || 1, colW = 2, NC = Math.ceil(aw / colW), nb = Math.ceil((hi - lo) / stp) + 2, cols = new Map();
  for (const s of Q.heat) { const x = ((s.t - t0) / tf - start) * cw; if (x < -2 || x > aw + 2) continue; const ci = Math.max(0, Math.min(NC - 1, Math.floor(x / colW))); let a = cols.get(ci); if (!a) { a = new Float32Array(nb); cols.set(ci, a); } const sh = Q.ofs - s.ofs; for (let j = 0; j < s.n; j++) { const q = s.v[j]; if (q <= 0) continue; const p = (s.b0 + j) * s.stp + sh; if (p < lo || p > hi) continue; const idx = Math.min(nb - 1, Math.floor((p - lo) / stp)), side = p < s.mid + sh ? 1 : -1; if (q > Math.abs(a[idx])) a[idx] = side * q; } }
  let mx = 0, sum = 0, cnt = 0; cols.forEach(a => { for (let i = 0; i < nb; i++) { const q = Math.abs(a[i]); if (q > 0) { sum += q; cnt++; if (q > mx) mx = q; } } }); if (!cnt) return; const ref = Math.min(mx, sum / cnt * 6) || mx;
  const B = [[], [], [], [], []], A2 = [[], [], [], [], []];
  cols.forEach((a, ci) => { for (let i = 0; i < nb; i++) { const q = a[i]; if (!q) continue; const lv = Math.min(4, Math.floor(Math.pow(Math.min(1, Math.abs(q) / ref), .6) * 5)); (q > 0 ? B : A2)[lv].push(ci * colW, Y(lo + (i + 1) * stp), colW + .5, Math.max(1, Y(lo + i * stp) - Y(lo + (i + 1) * stp) + .5)); } });
  const dw = (bk, rgb) => bk.forEach((arr, lv) => { if (!arr.length) return; c.fillStyle = `rgba(${rgb},${.08 + lv * .1})`; c.beginPath(); for (let i = 0; i < arr.length; i += 4) c.rect(arr[i], arr[i + 1], arr[i + 2], arr[i + 3]); c.fill(); });
  dw(B, '45,245,163'); dw(A2, '255,75,110');
  Q.heatEv.slice(0, 24).forEach(e => { if (e.kind === 'muncul') return; const x = ((e.t - t0) / tf - start) * cw, y = Y(e.price); if (x < 0 || x > aw || e.price < lo || e.price > hi) return; c.fillStyle = e.kind === 'ditarik' ? '#ffd25e' : '#c9d3ff'; c.font = '700 10px sans-serif'; c.fillText(e.kind === 'ditarik' ? '✕' : '●', x - 3, y + 3); });
}

/* --- badge zona --- */
const fxBadges = z => (Q.fxPd && z.pdTag ? ` <span class="qd-badge ${z.pdAligned ? 'gT' : 'gR'}" title="${z.pdAligned ? 'Selaras' : 'Kontra'}: zona ${z.type === 'D' ? 'Demand' : 'Supply'} berada di area ${z.pdTag.toLowerCase()}">${z.pdTag === 'PREMIUM' ? 'PREM' : 'DISC'}${z.pdAligned ? ' ✓' : ' ⚠'}</span>` : '') + (Q.fxPd && z.ote ? ' <span class="qd-badge gW" title="Zona bertumpuk dengan area OTE 62–79%">OTE</span>' : '') + (Q.fxLiq && z.sweeps ? ` <span class="qd-badge gF" title="Wick menembus sisi jauh zona lalu ditutup kembali (sweep)">SWP×${z.sweeps}</span>` : '') + (z.newsOn ? ' <span class="qd-badge gR" title="Ada berita high-impact di sekitar waktu ini">⚠ BERITA</span>' : '');

/* --- panel Analisis --- */
const tm = t => wib(t, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
const off = txt => `<div class="qd-sub">${txt}</div>`;
function paintAna() {
  const A = Q.ana, px = Q.px, atr = Q.atr || 1;
  // 1. likuiditas
  if (!Q.fxLiq) setH('qaLiq', off('Fitur dimatikan.')); else if (!A) setH('qaLiq', off('Menghitung…')); else {
    const L = A.liq, up = L.open.filter(o => o.price > px).sort((a, b) => a.price - b.price)[0], dn = L.open.filter(o => o.price < px).sort((a, b) => b.price - a.price)[0];
    const row = (o, lab, cls) => o ? `<div class="qd-lr ${cls}"><b>${lab}</b><span>${o.kind}</span><span class="mono">${f2(o.price)}</span><span class="qd-sub">${f2(Math.abs(o.price - px))} $${pts(Math.abs(o.price - px))}</span></div>` : `<div class="qd-lr"><b>${lab}</b><span class="qd-sub">tidak ada yang terdeteksi</span></div>`;
    setH('qaLiq', `<div class="qd-sub">Likuiditas terdekat yang <b>belum disapu</b>:</div>${row(up, 'BSL ▲', 'neg')}${row(dn, 'SSL ▼', 'pos')}<div class="qd-sub" style="margin:8px 0 4px">Sweep terakhir (wick menembus lalu ditutup kembali):</div>` + (L.sweeps.length ? `<table class="xt"><tr><th>Waktu</th><th>Jenis</th><th>Level</th><th>Reaksi</th></tr>${L.sweeps.slice(0, 6).map(s => `<tr><td class="mono">${tm(Q.c[s.idx].t)}</td><td><span class="qd-badge ${s.dir === 'bear' ? 'S' : 'D'}">${s.dir === 'bear' ? 'BSL disapu' : 'SSL disapu'}</span><div class="qd-sub">${s.kind}${s.n > 1 ? ' ×' + s.n : ''}</div></td><td class="mono">${f2(s.level)}<div class="qd-sub">wick ${f2(s.wick)} $</div></td><td class="mono">${s.rx.toFixed(1)}× ATR</td></tr>`).join('')}</table>` : off('Belum ada sweep pada data ini.')) + `<div class="qd-sub" style="margin-top:6px">EQH/EQL aktif: ${L.pools.filter(p => p.state === 'aktif').map(p => `${p.type} ×${p.n} @ ${f2(p.price)}`).join(' · ') || '—'}</div>`);
  }
  // 2. rencana trade
  const z = Q.sel ? byKey(Q.sel) : null, p = Q.plan;
  if (!Q.fxPlan) setH('qaPlan', off('Fitur dimatikan.')); else if (!z || !p) setH('qaPlan', off('Pilih zona (klik zona di chart atau kartu di tab Zona) untuk membuat rencana trade.')); else {
    const mg = p.mg, msg = p.mgS ? `<span class="qd-badge ${p.mgS.status === 'ok' ? 'gT' : p.mgS.status === 'warn' ? 'gR' : 'S'}">${p.mgS.status === 'ok' ? 'AMAN' : p.mgS.status === 'warn' ? 'MENDEKATI BATAS' : 'MELANGGAR'}</span>` : '<span class="qd-badge gF">n/a</span>';
    setH('qaPlan', `<div class="qd-plh"><span class="qd-badge ${p.D ? 'D' : 'S'}" style="font-size:12px;padding:3px 10px">${p.side}</span> <span class="qd-sub">${sideName(z)} ${tierName(z)} ${f2(z.bot)}–${f2(z.top)} · skor ${z.score} · tahan ${z.hold}%</span></div>
    <table class="xt"><tr><th>Level</th><th>Harga</th><th>Jarak</th><th>R</th></tr>
    <tr><td><b>ENTRY</b> <span class="qd-sub">${Q.plEntry === 'prox' ? 'tepi dekat' : 'tengah 50%'}</span></td><td class="mono">${f2(p.entry)}</td><td class="mono">—</td><td class="mono">—</td></tr>
    <tr><td><b class="neg">SL</b></td><td class="mono">${f2(p.sl)}</td><td class="mono">${f2(p.risk)} $${pts(p.risk)}</td><td class="mono">−1R</td></tr>
    ${p.tps.map((t, i) => `<tr><td><b class="pos">TP${i + 1}</b> <span class="qd-sub">${t.label}</span></td><td class="mono">${f2(t.p)}</td><td class="mono">${f2(Math.abs(t.p - p.entry))} $</td><td class="mono"><b>${t.r.toFixed(1)}R</b></td></tr>`).join('')}</table>
    <div class="qd-k4" style="margin-top:8px"><div><span>Balance</span><b>${p.bal > 0 ? p.bal.toLocaleString('en-US', { maximumFractionDigits: 0 }) : '—'}</b></div><div><span>Risiko ${Q.plRisk}%</span><b>${p.riskUsd ? p.riskUsd.toFixed(2) : '—'} $</b></div><div><span>Lot hitung</span><b>${p.lots.toFixed(2)}</b></div><div><span>Lot akhir</span><b style="color:var(--gold)">${p.fin.toFixed(2)}</b></div></div>
    <div class="qd-sub" style="margin-top:6px">Risiko aktual ${p.rpct.toFixed(2)}% (${p.ract.toFixed(2)} $) · rugi per lot ${f2(p.lossPerLot)} $ (1 lot = ${Q.lot} unit) · belum termasuk spread/komisi.</div>
    <div class="qd-mgb">Margin Rule Guard ${msg}${isGold() && mg.ok ? `<div class="qd-sub">Margin/lot ≈ ${mg.perLot.toFixed(2)} · terpakai ${mg.used.toFixed(2)} → ${p.mgS ? p.mgS.newUsed.toFixed(2) : '—'} · batas ${mg.limit.toFixed(2)} (aman ${mg.safeLimit.toFixed(2)}) · lot maks aman ${mg.addSafe.toFixed(2)}</div>` : ''}</div>
    ${p.notes.map(n => `<div class="qd-note2">ℹ ${n}</div>`).join('')}${p.warn.map(n => `<div class="qd-note2 w">⚠ ${n}</div>`).join('')}
    <div class="qd-acts"><button class="btn ghost" data-act="copyplan">Salin rencana</button></div>`);
  }
  // 3. CVD & absorpsi
  if (!Q.fxCvd) setH('qaCvd', off('Fitur dimatikan.')); else if (!A) setH('qaCvd', off('Menghitung…')); else {
    const n = Q.c.length, d20 = Q.c.slice(-20).reduce((s, k) => s + 2 * k.tb - k.v, 0) / Q.lot, d5 = Q.c.slice(-5).reduce((s, k) => s + 2 * k.tb - k.v, 0) / Q.lot, dv = A.cvDiv;
    setH('qaCvd', `<div class="qd-k4"><div><span>Delta 5 candle</span><b style="color:${d5 >= 0 ? 'var(--green)' : 'var(--red)'}">${d5 >= 0 ? '+' : ''}${lot3(d5)}</b></div><div><span>Delta 20 candle</span><b style="color:${d20 >= 0 ? 'var(--green)' : 'var(--red)'}">${d20 >= 0 ? '+' : ''}${lot3(d20)}</b></div><div style="grid-column:span 2"><span>Divergensi CVD</span><b>${dv ? (dv.dir === 'bear' ? '<span class="neg">▼ Bearish: harga HH, CVD melemah</span>' : '<span class="pos">▲ Bullish: harga LL, CVD menguat</span>') : '<span class="qd-sub">tidak ada</span>'}</b></div></div>
    <div class="qd-sub" style="margin:8px 0 4px">Absorpsi terakhir (volume tinggi + arus agresif satu arah, harga tidak ikut):</div>` + (A.abs.length ? `<table class="xt"><tr><th>Waktu</th><th>Jenis</th><th>Vol</th><th>Konteks</th></tr>${[...A.abs].reverse().slice(0, 6).map(a => `<tr><td class="mono">${tm(Q.c[a.idx].t)}</td><td><span class="qd-badge ${a.dir === 'bull' ? 'D' : 'S'}">${a.dir === 'bull' ? 'ABS ▲ beli' : 'ABS ▼ jual'}</span></td><td class="mono">${a.vr.toFixed(1)}×</td><td class="qd-sub">${a.ctx || '—'}</td></tr>`).join('')}</table>` : off('Belum ada absorpsi pada data ini.')) + `<div class="note qd-small">ABS ▲ = penjual agresif menekan tapi harga bertahan (potensi dukungan); ABS ▼ = pembeli agresif tapi harga tertahan. Data: volume taker Binance.</div>`);
  }
  // 4. premium / discount
  if (!Q.fxPd) setH('qaPd', off('Fitur dimatikan.')); else if (!A || !A.pd) setH('qaPd', off('Menghitung…')); else {
    const d = A.pd, prem = px > d.EQ, pct = (px - d.L) / (d.H - d.L) * 100, inOte = px >= d.ote[0] && px <= d.ote[1], al = Q.zones.filter(zz => zz.pdAligned).length;
    setH('qaPd', `<div class="qd-k4"><div><span>Range H</span><b>${f2(d.H)}</b></div><div><span>Range L</span><b>${f2(d.L)}</b></div><div><span>EQ 50%</span><b>${f2(d.EQ)}</b></div><div><span>Posisi harga</span><b style="color:${prem ? 'var(--red)' : 'var(--green)'}">${prem ? 'PREMIUM' : 'DISCOUNT'} ${pct.toFixed(0)}%</b></div></div>
    <div class="qd-sub" style="margin-top:6px">Leg ${d.dir === 'bull' ? 'naik' : 'turun'} · OTE ${d.oteSide} <b class="mono">${f2(d.ote[0])} – ${f2(d.ote[1])}</b> ${inOte ? '<span class="qd-badge gW">HARGA DI OTE</span>' : ''}</div>
    <div class="qd-sub">Zona tampil selaras PD (Demand di discount / Supply di premium): <b>${al}</b> dari ${Q.zones.length}${Q.pdF ? ' · filter “saring zona kontra” aktif' : ''}.</div>`);
  }
  // 5. heatmap
  if (!Q.fxHeat) setH('qaHeat', off('Fitur dimatikan. Aktifkan untuk mulai merekam snapshot order book (hanya saat halaman terbuka).')); else {
    const H = Q.heat, mins = H.length > 1 ? (H[H.length - 1].t - H[0].t) / 6e4 : 0, ev = Q.heatEv.filter(e => e.kind !== 'muncul').slice(0, 6);
    setH('qaHeat', `<div class="qd-k4"><div><span>Snapshot</span><b>${H.length}</b></div><div><span>Durasi rekam</span><b>${mins.toFixed(1)} mnt</b></div><div><span>Memori</span><b>${(H.reduce((s, x) => s + x.v.length * 4, 0) / 1024).toFixed(0)} KB</b></div><div><span>Event wall</span><b>${Q.heatEv.length}</b></div></div>
    <div class="qd-sub" style="margin:8px 0 4px">Wall yang hilang: <b>✕ ditarik</b> (hilang saat harga jauh — kemungkinan spoofing / dibatalkan) vs <b>● dimakan</b> (hilang saat harga mengenainya — terisi transaksi).</div><div class="note qd-small">Paling terlihat di TF 5m. Di TF besar rekaman baru berjalan beberapa menit sehingga hanya tampak sebagai pita tipis di tepi kanan chart.</div>` + (ev.length ? `<table class="xt"><tr><th>Waktu</th><th>Sisi</th><th>Harga</th><th>Hasil</th></tr>${ev.map(e => `<tr><td class="mono">${wib(e.t, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</td><td class="${e.side === 'BID' ? 'pos' : 'neg'}">${e.side}</td><td class="mono">${f2(e.price)}<div class="qd-sub">${lot3(e.qty)} lot</div></td><td><b>${e.kind === 'ditarik' ? '✕ ditarik' : '● dimakan'}</b></td></tr>`).join('')}</table>` : off(H.length < 3 ? 'Merekam… tunggu beberapa detik.' : 'Belum ada wall yang hilang.')));
  }
  // 6. berita
  const nw = Q.nws, rel = e => { const d = Math.round((e.t - Date.now()) / 6e4); return d > 0 ? `dalam ${d >= 120 ? Math.round(d / 60) + ' jam' : d + ' mnt'}` : `${-d >= 120 ? Math.round(-d / 60) + ' jam' : -d + ' mnt'} lalu`; };
  if (!Q.fxNews) setH('qaNews', off('Fitur dimatikan.')); else {
    const list = [...nw.recent, ...nw.ev.filter(e => e.t > Date.now()).slice(0, 5)];
    setH('qaNews', `<div class="qd-sub">${nw.active ? '<b style="color:var(--amber)">⚠ Jendela berita AKTIF</b> — zona diberi tanda' + (Q.nwDamp ? ', peluang tahan ×0,8' : '') : 'Tidak ada berita di jendela ±' + Q.nwPre + '/' + Q.nwPost + ' mnt.'}</div>` + (list.length ? `<table class="xt"><tr><th>Event</th><th>Mata uang</th><th>Waktu</th></tr>${list.map(e => `<tr style="${nw.act.includes(e) ? 'background:rgba(255,176,46,.1)' : ''}"><td>${e.title} <span class="qd-badge ${e.imp >= 3 ? 'gR' : 'gF'}">${e.imp >= 3 ? 'HIGH' : 'MED'}</span></td><td class="mono">${e.ccy}</td><td class="mono">${rel(e)}<div class="qd-sub">${tm(e.t)}</div></td></tr>`).join('')}</table>` : off('Tidak ada event kalender sesuai filter. Data diambil dari tab Calendar/News dashboard; pastikan kalender sudah termuat.')));
  }
}

/* --- kontrol baru --- */
const FXN = [['qdEqTol', 'eqTol', 'qd_eqtol', .02, 2, 1], ['qdPlRisk', 'plRisk', 'qd_plrisk', .05, 10, 1], ['qdPlBuf', 'plBuf', 'qd_plbuf', 0, 2, 1], ['qdPlRR', 'plRR', 'qd_plrr', .5, 10, 1], ['qdAbsVol', 'absVol', 'qd_absvol', 1, 8, 1], ['qdPdN', 'pdN', 'qd_pdn', 20, 400, 0], ['qdNwPre', 'nwPre', 'qd_nwpre', 0, 240, 0], ['qdNwPost', 'nwPost', 'qd_nwpost', 0, 240, 0]];
FXN.forEach(([id, k, ls, mn, mx, dec]) => { const el = $(id); el.value = Q[k]; el.onchange = e => { let v = +e.target.value; if (!Number.isFinite(v) || e.target.value === '') v = Q[k]; v = clamp(v, mn, mx); if (!dec) v = Math.round(v); Q[k] = v; e.target.value = v; LSS(ls, v); analyze(); newsTick(); render(); }; });
$('qdPlBal').value = Q.plBal; $('qdPlBal').onchange = e => { Q.plBal = e.target.value.trim(); LSS('qd_plbal', Q.plBal); render(); };
$('qdPlEntry').value = Q.plEntry; $('qdPlEntry').onchange = e => { Q.plEntry = e.target.value; LSS('qd_plentry', Q.plEntry); render(); };
$('qdNwImp').value = String(Q.nwImp); $('qdNwImp').onchange = e => { Q.nwImp = +e.target.value; LSS('qd_nwimp', Q.nwImp); newsTick(); render(); };
$('qdNwCcy').value = Q.nwCcy; $('qdNwCcy').onchange = e => { Q.nwCcy = e.target.value.trim() || 'USD'; LSS('qd_nwccy', Q.nwCcy); newsTick(); render(); };
$('qdNwDamp').checked = !!Q.nwDamp; $('qdNwDamp').onchange = e => { Q.nwDamp = e.target.checked; LSS('qd_nwdamp', Q.nwDamp); render(); };
$('qdPdF').checked = !!Q.pdF; $('qdPdF').onchange = e => { Q.pdF = e.target.checked; LSS('qd_pdf', Q.pdF); render(); };
$('qdHeatClr').onclick = () => { Q.heat = []; Q.heatEv = []; Q.hWalls = null; Q.hstp = 0; Q.dirty = true; paintAna(); toast('Rekaman heatmap dihapus', 'info'); };
Object.keys(FXLS).forEach(k => { const sw = $('qd_' + k); sw.checked = !!Q[k]; sw.onchange = e => setFlag(k, e.target.checked); });
$('qdAna').addEventListener('click', e => { const b = e.target.closest('[data-act="copyplan"]'); if (b && Q.plan) { const z = byKey(Q.plan.zkey); if (z) { const t = planText(Q.plan, z); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Rencana trade disalin', 'info'), () => toast(t, 'info')); } } });
Object.assign(HELP, {
  fxliq: ['Liquidity sweep & EQH/EQL', '<b>EQH / EQL</b> = dua atau lebih swing high/low yang hampir sejajar (toleransi diatur dalam ATR). Di atas EQH menumpuk stop-loss penjual dan buy-stop (<b>BSL</b>); di bawah EQL menumpuk <b>SSL</b>.<br><br><b>Sweep</b> = wick candle menembus level likuiditas lalu candle <u>ditutup kembali</u> di sisi semula — tanda harga “mengambil” likuiditas lalu berbalik. Garis putus-putus = likuiditas yang belum disapu; garis abu-abu = sudah disapu/ditembus. Sweep pada sisi jauh zona ditandai <b>SWP</b> di kartu zona.'],
  fxplan: ['Rencana trade dari zona', 'Klik zona, lalu tab Analisis menampilkan <b>Entry</b> (tengah 50% atau tepi dekat), <b>SL</b> (di luar sisi jauh zona + buffer ATR), dan <b>TP</b> (zona lawan terdekat, likuiditas, atau 2R).<br><br>Lot dihitung dari <b>risiko %</b> × balance (dari EA, atau isi manual) ÷ rugi per lot, lalu dicek terhadap <b>Margin Rule Guard</b> di tab Risk: bila melebihi batas aman, lot otomatis dipangkas. Belum memasukkan spread/komisi. Ini alat bantu hitung, bukan sinyal.'],
  fxcvd: ['CVD & absorpsi', '<b>CVD</b> (cumulative volume delta) = akumulasi selisih volume beli agresif − jual agresif per candle (dari taker volume Binance). Garis oranye di panel bawah chart; batang = delta per candle.<br><br><b>Divergensi</b>: harga membuat high lebih tinggi tapi CVD lebih rendah (bearish) atau sebaliknya (bullish).<br><b>Absorpsi (ABS)</b>: volume tinggi dengan arus agresif satu arah tetapi harga tidak ikut bergerak — ditandai bulatan “A” di chart bila terjadi di zona.'],
  fxpd: ['Premium / Discount & OTE', 'Range diambil dari high–low N candle terakhir. Di atas garis <b>EQ 50%</b> = <b>premium</b> (area jual), di bawahnya = <b>discount</b> (area beli). <b>OTE</b> = area retracement 62–79% dari leg terakhir.<br><br>Zona yang <b>selaras</b> (Demand di discount / Supply di premium) bertanda ✓, yang kontra bertanda ⚠. Aktifkan “saring zona kontra” untuk menyembunyikan zona kontra dari daftar.'],
  fxheat: ['Heatmap DOM historis', 'Merekam snapshot order book setiap ±4 detik dan menggambarnya di belakang candle (hijau = antrean bid, merah = ask; makin terang makin tebal). <b>Hanya merekam saat halaman terbuka</b> dan disimpan di memori browser (tidak permanen).<br><br>Wall yang hilang ditandai: <b>✕ ditarik</b> (hilang saat harga jauh — bisa spoofing atau dibatalkan) dan <b>● dimakan</b> (hilang saat harga mengenainya — terisi transaksi).'],
  fxnews: ['Peredam berita', 'Memakai event kalender dari tab Calendar/News dashboard. Saat ada event berdampak sesuai filter dalam jendela waktu (default 30 mnt sebelum–sesudah), zona diberi tanda <b>⚠ BERITA</b>, strip peringatan muncul, dan (opsional) peluang tahan diturunkan 20% karena zona lebih mudah tertembus saat rilis. Garis kuning di chart menandai waktu rilis.']
});


/* ===== Candle realtime M15 / M30 / H1 (sumber: EA → riwayat EA → Binance) ===== */
const CRTF = [['15m', 'M15', 900000, 'qdCr15'], ['30m', 'M30', 1800000, 'qdCr30'], ['1h', 'H1', 3600000, 'qdCr60'], ['4h', 'H4', 14400000, 'qdCr240']];
const crMode = () => isGold() ? Q.crSrc : 'bn'; Q.crSrc = LSG('qd_crsrc', 'auto'); Q.crInt = String(LSG('qd_crint', '5')); if (!['live', '5', '15', '30', '60', '90', '120'].includes(Q.crInt)) Q.crInt = '5'; Q.crCount = +LSG('qd_crcount', 3) === 5 ? 5 : 3; Q.brkAlert = !!LSG('qd_brkalert', false); Q.brkSeen = {}; Q.cr = {}; Q.crBusy = {};
function eaAcc() { return (window.__FX && window.__FX.account) || null; }
function eaPrice() { const a = eaAcc(); if (!a) return 0; const age = a.priceTime ? Date.now() / 1000 - a.priceTime : 0; if (age > 120) return 0; const b = +a.bid, k = +a.ask; return b > 0 && k > 0 ? (b + k) / 2 : b > 0 ? b : 0; }
function normBar(b) {
  let t, o, h, l, c, v;
  if (Array.isArray(b)) { [t, o, h, l, c, v] = b; }
  else if (b && typeof b === 'object') {
    t = b.t != null ? b.t : (b.time != null ? b.time : (b.timestamp != null ? b.timestamp : b.timeUtc));
    o = b.o != null ? b.o : b.open; h = b.h != null ? b.h : b.high;
    l = b.l != null ? b.l : b.low; c = b.c != null ? b.c : b.close;
    v = b.v != null ? b.v : (b.volume != null ? b.volume : (b.tick_volume != null ? b.tick_volume : b.tickVolume));
  } else return null;
  if (t && typeof t === 'object') {
    if (typeof t.toMillis === 'function') t = t.toMillis();
    else if (typeof t.toDate === 'function') t = t.toDate().getTime();
    else if (Number.isFinite(+t.seconds)) t = +t.seconds * 1000;
  }
  if (typeof t === 'string' && !/^\d+(?:\.\d+)?$/.test(t)) { const parsed = Date.parse(t); t = Number.isFinite(parsed) ? parsed : NaN; }
  t = +t; o = +o; h = +h; l = +l; c = +c; v = +v || 0;
  if (![t, o, h, l, c].every(Number.isFinite) || t <= 0 || o <= 0 || h <= 0 || l <= 0 || c <= 0 || h < l) return null;
  if (t < 1e12) t *= 1000;
  return { t, o, h, l, c, v };
}
function tfMatches(value, label, ms) {
  const s = String(value == null ? '' : value).trim().toUpperCase();
  const aliases = label === 'M15' ? ['M15','15M','15MIN','15MINUTE','PERIOD_M15','15'] : label === 'M30' ? ['M30','30M','30MIN','30MINUTE','PERIOD_M30','30'] : label === 'H1' ? ['H1','1H','60','60M','60MIN','PERIOD_H1'] : ['H4','4H','240','240M','240MIN','PERIOD_H4'];
  return aliases.includes(s) || s === String(ms / 60000);
}
function eaBars(label, ms) {
  const a = eaAcc(); if (!a) return null;
  // Webhook/versi EA tertentu menyimpan bars di root, sebagian di object account.
  const containers = [a.bars, a.account && a.account.bars, a.marketBars, a.ohlc && a.ohlc.bars].filter(x => x && typeof x === 'object');
  for (const B of containers) {
    let raw = null;
    if (Array.isArray(B)) raw = B.filter(b => tfMatches(b && (b.timeframe || b.tf || b.period), label, ms));
    else { const k = Object.keys(B).find(x => tfMatches(x, label, ms)); if (k && Array.isArray(B[k])) raw = B[k]; }
    if (raw) {
      const arr = raw.map(normBar).filter(Boolean).sort((x, y) => x.t - y.t);
      if (arr.length >= 3) return { src: 'ea', bars: arr.slice(-60), ts: +(a.priceTime || a.updatedAtMs || 0) / (+(a.priceTime || a.updatedAtMs || 0) > 1e12 ? 1000 : 1) };
    }
  }
  const mb = (window.__FX && window.__FX.marketBars) || [];
  const hb = mb.filter(b => tfMatches(b.timeframe || b.tf || b.period, label, ms) && /XAU|GOLD/i.test(String(b.symbol || b._symbol || 'XAU')))
    .map(normBar).filter(Boolean).sort((x, y) => x.t - y.t);
  if (hb.length >= 3 && Date.now() - hb[hb.length - 1].t < 3 * ms) return { src: 'ea-hist', bars: hb.slice(-20), ts: 0 };
  return null;
}
function eaRef(label) {
  const a = eaAcc(), t = a && Array.isArray(a.mtf) ? a.mtf.find(x => x.tf === label && x.valid) : null; if (!t) return null;
  const H = t.sell && t.sell.levels ? +t.sell.levels[1] : NaN, L = t.buy && t.buy.levels ? +t.buy.levels[1] : NaN; return Number.isFinite(H) && Number.isFinite(L) && H > L ? { H, L } : null;
}
async function crFetch(tf) {
  if (Q.crBusy[tf]) return; Q.crBusy[tf] = true; const tok = Q.tok;
  try { const d = await fj(`${HOSTS[Q.host].rest}klines?symbol=${Q.sym}&interval=${tf}&limit=20`); if (tok !== Q.tok || !Array.isArray(d)) return; Q.cr[tf] = { t: Date.now(), ofs: Q.ofs, bars: d.map(k => ({ t: +k[0], o: +k[1] + Q.ofs, h: +k[2] + Q.ofs, l: +k[3] + Q.ofs, c: +k[4] + Q.ofs, v: +k[5] })) }; } catch (e) { } finally { Q.crBusy[tf] = false; }
}
function crTick() { if (!act() || Q.domVis === false || crMode() === 'ea') return; const now = Date.now(); CRTF.forEach(([tf]) => { if (!Q.cr[tf] || now - Q.cr[tf].t > crThr()) crFetch(tf); }); }
function crView(tf, label, ms) {
  const mode = crMode(); let pick = mode !== 'bn' ? eaBars(label, ms) : null;
  if (!pick && mode !== 'ea') { const r = Q.cr[tf]; if (r && r.bars.length >= 3) { const sh = Q.ofs - r.ofs; pick = { src: 'bn', bars: r.bars.map(b => ({ t: b.t, v: b.v, o: b.o + sh, h: b.h + sh, l: b.l + sh, c: b.c + sh })), ts: r.t / 1000 }; } }
  if (!pick) { const ref = mode !== 'bn' ? eaRef(label) : null; return ref ? { src: 'ea-ref', ref, price: eaPrice() } : null; }
  let bars = pick.bars; const L = bars[bars.length - 1], lp = pick.src === 'bn' ? (Math.floor(Date.now() / ms) * ms === L.t ? Q.px : 0) : pick.src === 'ea' ? crLive() : 0;
  if (lp > 0) { const n = { t: L.t, v: L.v, o: L.o, h: Math.max(L.h, lp), l: Math.min(L.l, lp), c: lp }; bars = bars.slice(0, -1).concat([n]); }
  return { src: pick.src, bars, ts: pick.ts };
}
function crAnalyze(bars) {
  const n = bars.length, count = Q.crCount || 3; if (n < count) return null; const L = bars[n - 1], c1 = bars[n - 2], c2 = bars[n - 3], refs = bars.slice(Math.max(0,n-count),n-1), rg = bars.slice(-15, -1).map(b => b.h - b.l), A = rg.length ? rg.reduce((s, x) => s + x, 0) / rg.length : (L.h - L.l) || 1;
  const refH = Math.max(...refs.map(b=>b.h)), refL = Math.min(...refs.map(b=>b.l)), range = L.h - L.l, body = Math.abs(L.c - L.o), bodyPct = range > 0 ? body / range * 100 : 0; let st, dist = 0;
  if (L.c > refH) { st = 'UP'; dist = L.c - refH; } else if (L.c < refL) { st = 'DN'; dist = refL - L.c; } else if (L.h > refH) { st = 'FU'; dist = L.h - refH; } else if (L.l < refL) { st = 'FD'; dist = refL - L.l; } else st = 'IN';
  let cl = 'in'; if (c1.c > c2.h) cl = 'up'; else if (c1.c < c2.l) cl = 'dn'; else if (c1.h > c2.h) cl = 'fu'; else if (c1.l < c2.l) cl = 'fd';
  return { L, c1, c2, refH, refL, A, range, bodyPct, upW: L.h - Math.max(L.o, L.c), loW: Math.min(L.o, L.c) - L.l, st, dist, strong: (st === 'UP' || st === 'DN') && dist >= .25 * A && bodyPct >= 55, cl };
}
const CRST = { UP: ['u', '▲', 'BREAKOUT NAIK'], DN: ['d', '▼', 'BREAKOUT TURUN'], FU: ['f', '✕', 'FAKEOUT ATAS'], FD: ['f', '✕', 'FAKEOUT BAWAH'], IN: ['n', '▭', 'DI DALAM RANGE'] };
const CRCL = { up: '✔ C-1 (candle tertutup terakhir) menutup di atas high C-2 → breakout naik terkonfirmasi.', dn: '✔ C-1 menutup di bawah low C-2 → breakout turun terkonfirmasi.', fu: '✕ C-1 menembus atas tapi ditutup kembali → fakeout.', fd: '✕ C-1 menembus bawah tapi ditutup kembali → fakeout.', in: 'C-1 masih di dalam range C-2.' };
function crExplain(r, mode) {
  const F = f2, d = `${F(r.dist)} $ (${(r.dist / r.A).toFixed(1)}× range rata-rata)`, base = mode === 'ref' ? 'level acuan EA' : '2 candle sebelumnya';
  if (r.st === 'UP') return `Harga live ${F(r.L.c)} sudah <b>di atas high ${base}</b> (${F(r.refH)}) sebesar ${d}. ${r.strong ? 'Body besar → dorongan beli kuat.' : 'Penembusan / body masih kecil → belum meyakinkan.'} <b>Valid bila candle ditutup di atas ${F(r.refH)}.</b>`;
  if (r.st === 'DN') return `Harga live ${F(r.L.c)} sudah <b>di bawah low ${base}</b> (${F(r.refL)}) sebesar ${d}. ${r.strong ? 'Body besar → dorongan jual kuat.' : 'Penembusan / body masih kecil → belum meyakinkan.'} <b>Valid bila candle ditutup di bawah ${F(r.refL)}.</b>`;
  if (r.st === 'FU') return `Wick menyentuh ${F(r.L.h)} (di atas high acuan ${F(r.refH)}) tetapi harga kembali ke dalam range → kemungkinan <b>fakeout / sapuan likuiditas</b>. Jangan buru-buru ikut breakout.`;
  if (r.st === 'FD') return `Wick menyentuh ${F(r.L.l)} (di bawah low acuan ${F(r.refL)}) tetapi harga kembali ke dalam range → kemungkinan <b>fakeout / sapuan likuiditas</b>. Jangan buru-buru ikut breakout.`;
  return `Harga masih di dalam range ${base} (${F(r.refL)} – ${F(r.refH)}). <b>Belum ada breakout</b>; tunggu salah satu sisi ditembus.`;
}
const mmss = ms => { const s = Math.floor(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function paintCr() {
  { const srcSel = $('qdCrSrc'); if (srcSel) { srcSel.disabled = !isGold(); srcSel.title = isGold() ? 'Sumber data candle' : 'Pasar non-emas: candle selalu dari Binance (EA hanya mengirim data emas)'; } }
  const lbl = { ea: ['EA', 'var(--green)'], 'ea-hist': ['EA riwayat', 'var(--amber)'], bn: ['Binance', 'var(--cyan)'], 'ea-ref': ['EA level', 'var(--amber)'] }; const srcs = new Set(); let ts = 0;
  CRTF.forEach(([tf, label, ms, id]) => {
    const v = crView(tf, label, ms), chip = $(id + 's'), open = !!Q.crOpen[tf];
    if (!v) { chip.textContent = '—'; chip.style.color = ''; setH(id + 'd', `<div class="qd-sub">${crMode() === 'ea' ? `EA belum mengirim OHLC ${label}.` : `Menunggu data ${label}…`}</div>`); setH(id + 'x', ''); return; }
    srcs.add(v.src); if (v.ts) ts = Math.max(ts, v.ts); chip.textContent = lbl[v.src][0]; chip.style.color = lbl[v.src][1];
    const left = ms - (Date.now() % ms);
    if (v.src === 'ea-ref') {
      const p = v.price, r = p > 0 ? { L: { c: p, h: p, l: p, o: p }, refH: v.ref.H, refL: v.ref.L, A: (v.ref.H - v.ref.L) || 1, dist: p > v.ref.H ? p - v.ref.H : p < v.ref.L ? v.ref.L - p : 0, st: p > v.ref.H ? 'UP' : p < v.ref.L ? 'DN' : 'IN', strong: false } : null, s = r ? CRST[r.st] : CRST.IN;
      setH(id + 'd', r ? `<div class="qd-crs ${s[0]}">${s[1]} ${s[2]}</div><div class="qd-crl"><b>${f2(p)}</b><span>tutup ${mmss(left)}</span></div>` : '<div class="qd-sub">Harga EA belum tersedia.</div>');
      setH(id + 'x', open && r ? `<div class="qd-crx">${crExplain(r, 'ref')}</div><div class="qd-kv3"><span>High acuan</span><b>${f2(v.ref.H)}</b><span>Low acuan</span><b>${f2(v.ref.L)}</b><span>Harga EA</span><b>${f2(p)}</b><span>Tutup dalam</span><b>${mmss(left)}</b></div><div class="qd-sub" style="margin-top:4px">EA belum mengirim candle ${label}; level acuan = high/low 2 candle tertutup terakhir dari EA.</div>` : ''); return;
    }
    const r = crAnalyze(v.bars); if (!r) { setH(id + 'd', `<div class="qd-sub">Menunggu candle ${label}…</div>`); setH(id + 'x', ''); return; } const s = CRST[r.st];
    if (Q.brkAlert && (r.st === 'UP' || r.st === 'DN')) {
      const key = `${label}:${r.L.t}:${r.st}`;
      if (!Q.brkSeen[key]) { Q.brkSeen[key] = true; const msg = `${label} breakout ${r.st === 'UP' ? 'NAIK' : 'TURUN'} · ${f2(r.L.c)}`; toast('⚡ ' + msg, r.st === 'UP' ? 'buy' : 'sell'); if ('Notification' in window && Notification.permission === 'granted') { try { new Notification('Quantum DOM · ' + label, { body: msg }); } catch (_) {} } }
    }
    setH(id + 'd', `<div class="qd-crs ${s[0]}">${s[1]} ${s[2]}${r.strong ? ' · KUAT' : ''}</div><div class="qd-crl"><b>${f2(r.L.c)}</b><span>tutup ${mmss(left)}</span></div>`);
    setH(id + 'x', open ? `<div class="qd-crx">${crExplain(r)}</div><div class="qd-sub">${CRCL[r.cl]}</div><div class="qd-kv3" style="margin-top:6px"><span>Buka</span><b>${f2(r.L.o)}</b><span>Live</span><b>${f2(r.L.c)}</b><span>Tinggi</span><b>${f2(r.L.h)}</b><span>Rendah</span><b>${f2(r.L.l)}</b><span>High acuan (H)</span><b>${f2(r.refH)}</b><span>Low acuan (L)</span><b>${f2(r.refL)}</b><span>Range</span><b>${f2(r.range)} $</b><span>Body</span><b>${r.bodyPct.toFixed(0)}%</b><span>Wick atas/bawah</span><b>${f2(r.upW)} / ${f2(r.loW)}</b><span>Tutup dalam</span><b>${mmss(left)}</b></div>` : '');
  });
  let note = ''; const a = eaAcc();
  if (srcs.has('ea')) note = `✔ Candle dari <b>EA</b>${ts ? ` (snapshot ${Math.max(0, Math.round(Date.now() / 1000 - ts))} dtk lalu)` : ''}; harga live dari bid/ask EA. Refresh panel: ${Q.crInt === 'live' ? 'live' : 'tiap ' + Q.crInt + ' dtk'}.${ts && Date.now() / 1000 - ts > 60 ? ' <b style="color:var(--amber)">⚠ EA belum mengirim data >60 dtk — periksa EA/webhook atau tekan Refresh.</b>' : ''}`;
  else if (srcs.has('ea-hist')) note = 'Candle dari riwayat EA (marketBars) — bukan realtime penuh.';
  else if (srcs.has('bn')) note = `OHLC EA belum terbaca dari dokumen akun — sementara memakai <b>Binance</b> ${Q.ofs ? `dengan offset ${(Q.ofs >= 0 ? '+' : '') + f2(Q.ofs)}` : ''}. Pastikan webhook menyimpan field <code>bars</code> dari payload EA ke dokumen akun Firestore.`;
  else if (srcs.has('ea-ref')) note = 'Memakai level acuan EA (tanpa candle OHLC). Periksa field <code>bars</code> pada dokumen akun Firestore dan pastikan webhook menyimpannya.';
  else note = a ? 'Menunggu data candle…' : 'Data EA belum termuat; memakai Binance bila tersedia.';
  if (!isGold()) note = `Pasar <b>${Q.sym}</b>: candle breakout M15/M30/H1/H4 dari <b>Binance</b> (realtime, harga live dari stream). EA hanya mengirim data emas, jadi sumber EA tidak dipakai di chart ini.`;
  setH('qdCrNote', note);
}
function crThr() { return Q.crInt === 'live' ? (ML ? 6000 : 2500) : Math.max(2500, (+Q.crInt || 5) * 1000); }
function crLive() {
  const p = eaPrice(), a = eaAcc(), pt = a && a.priceTime ? (+a.priceTime > 1e12 ? +a.priceTime / 1000 : +a.priceTime) : 0, age = pt ? Date.now() / 1000 - pt : 999;
  if (Q.px > 0 && Q.wsOk && Date.now() - Q.lastMsg < 5000 && (!p || (age > 3 && Math.abs(Q.px - p) <= Math.max(3, p * 0.001)))) return Q.px;
  return p;
}
function crRefresh(manual) {
  Q.crRefAt = Date.now(); const FX = window.__FX; Object.keys(Q.cr).forEach(k => { if (Q.cr[k]) Q.cr[k].t = 0; });
  const done = () => { Q.lastCr = 0; try { paintCr(); crTick(); } catch (e) { } if (manual) toast('Panel breakout diperbarui'); };
  if (isGold() && FX && FX.refreshAcc) { Promise.resolve(FX.refreshAcc()).then(done, done); } else done();
}
function initCrInt() {
  const sel = $('qdCrInt'), btn = $('qdCrRef'); if (!sel) return; sel.value = Q.crInt;
  sel.onchange = e => {
    Q.crInt = e.target.value; LSS('qd_crint', Q.crInt); const FX = window.__FX;
    if (isGold() && FX && FX.setEco) {
      if (Q.crInt === 'live' && FX.ecoMode !== 'realtime') { FX.setEco('realtime'); toast('Mode Live: akun dibaca realtime dari Firestore (boros kuota)'); }
      else if (Q.crInt !== 'live' && FX.ecoMode === 'realtime') { FX.setEco('eco'); toast('Mode Hemat aktif; panel di-refresh tiap ' + Q.crInt + ' dtk'); }
    }
    crRefresh(false);
  };
  if (btn) btn.onclick = () => crRefresh(true);
  if ($('qdTestBtn')) $('qdTestBtn').onclick = qdTest;
  setInterval(() => { if (!act() || Q.domVis === false || Q.crInt === 'live') return; if (Date.now() - (Q.crRefAt || 0) >= (+Q.crInt || 5) * 1000) crRefresh(false); }, 1000);
}
async function qdTest() {
  const out = $('qdTestOut'), btn = $('qdTestBtn'); if (!out || !btn || btn.disabled) return;
  out.hidden = false; btn.disabled = true; const old = btn.textContent; btn.textContent = 'Menguji…';
  const R = {}, rows = []; let concl = '', eaAge = null;
  const esc = x => String(x).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const draw = () => { out.innerHTML = '<div class="qd-th">Hasil tes koneksi</div>' + rows.map(r => `<div class="qd-tr ${r[1]}"><i></i><b>${r[0]}</b><span>${esc(r[2])}</span><em>${r[3] != null ? r[3] + ' ms' : ''}</em></div>`).join('') + (concl ? `<div class="qd-tc">${concl}</div>` : ''); };
  const add = (n, st, t, ms) => { rows.push([n, st, t, ms == null ? null : ms]); draw(); };
  const timed = async (fn, lim) => { const t0 = performance.now(); try { const v = await Promise.race([fn(), new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), lim))]); return { ok: true, ms: Math.round(performance.now() - t0), v }; } catch (e) { return { ok: false, ms: Math.round(performance.now() - t0), err: String((e && e.message) || e) }; } };
  const getj = async url => { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
  try {
    const net = navigator.connection ? (navigator.connection.effectiveType || '') : '';
    add('Perangkat', navigator.onLine ? 'ok' : 'bad', navigator.onLine ? 'online' + (net ? ' · ' + net : '') + (ML ? ' · mode hemat' : '') : 'tidak ada koneksi internet');
    await Promise.all([['Binance Futures', () => getj(HOSTS.fut.rest + 'time'), 'fut'], ['Binance Spot', () => getj(HOSTS.spot.rest + 'time'), 'spot'], ['Mirror Binance', () => getj('https://data-api.binance.vision/api/v3/time'), 'mir']].map(async ([n, fn, k]) => {
      const r = await timed(fn, 7000); R[k] = r.ok; add(n, r.ok ? (r.ms > 2500 ? 'warn' : 'ok') : 'bad', r.ok ? (r.ms > 2500 ? 'terhubung tetapi lambat' : 'terhubung') : 'gagal: ' + r.err, r.ms);
    }));
    const fresh = !!Q.wsOk && Date.now() - (Q.lastMsg || 0) < 6000;
    add('Stream live', fresh ? 'ok' : 'warn', fresh ? 'data masuk ' + Math.round((Date.now() - Q.lastMsg) / 1000) + ' dtk lalu' : 'belum ada data stream (memakai polling REST)');
    let d = null; try { d = window.__diagProbe ? await window.__diagProbe(true) : null; } catch (e) { }
    if (!d) add('Webhook Vercel', 'warn', 'tes tidak tersedia');
    else if (!d.ok) { R.wh = false; add('Webhook Vercel', 'bad', 'tidak terjangkau: ' + (d.err || 'HTTP ' + d.status), d.ms); }
    else {
      const h = d.h || {}; R.wh = true;
      if (h.breaker) { R.brk = true; add('Webhook Vercel', 'bad', 'menahan sinkron ' + h.breakerSecLeft + ' dtk: ' + (h.lastFailMsg || 'Firestore tidak merespons'), d.ms); }
      else { const failed = h.lastFailAgoSec != null && (h.lastOkAgoSec == null || h.lastFailAgoSec < h.lastOkAgoSec); add('Webhook Vercel', failed ? 'warn' : 'ok', 'sehat' + (h.lastOkAgoSec != null ? ' · terima EA ' + h.lastOkAgoSec + ' dtk lalu' : ' · belum menerima EA sejak aktif') + (failed && h.lastFailMsg ? ' · error terakhir: ' + h.lastFailMsg : ''), d.ms); }
    }
    const a = eaAcc();
    if (!a) add('Data EA', 'bad', 'dokumen akun belum terbaca di dashboard');
    else { const ts = Date.parse(a.receivedAt || a.webhookReceivedAt || '') || 0; eaAge = ts ? (Date.now() - ts) / 1000 : null; R.ea = eaAge != null && eaAge < 180; add('Data EA', eaAge == null ? 'warn' : eaAge < 60 ? 'ok' : eaAge < 180 ? 'warn' : 'bad', eaAge == null ? 'waktu snapshot tidak diketahui' : 'snapshot ' + Math.round(eaAge) + ' dtk lalu'); }
    const bars = a && a.bars && typeof a.bars === 'object' ? a.bars : null, keys = bars ? Object.keys(bars).map(k => k.toUpperCase()) : [], miss = ['M15', 'M30', 'H1', 'H4'].filter(k => !keys.includes(k));
    add('Candle EA', !bars ? 'bad' : miss.length ? 'warn' : 'ok', !bars ? 'EA belum mengirim candle' : miss.length ? 'ada: ' + keys.join(', ') + ' · belum ada: ' + miss.join(', ') + (miss.includes('H4') ? ' (H4 butuh EA terbaru; sementara memakai Binance)' : '') : 'M15, M30, H1, H4 lengkap');
    const binOk = R.fut || R.spot || R.mir, msgs = [];
    if (!navigator.onLine) msgs.push('Perangkat offline.');
    else if (!binOk) msgs.push('Binance tidak terjangkau dari jaringan ini. Coba WiFi atau data seluler lain, ganti DNS, atau VPN.');
    else if (!R.fut) msgs.push('Binance Futures tidak terjangkau, tetapi Spot/mirror aktif: harga dan DOM tetap berjalan lewat fallback.');
    if (R.brk) msgs.push('Sinkron EA terputus karena Firestore menolak write (kemungkinan kuota harian habis; reset sekitar 14.00 WIB atau upgrade Blaze).');
    else if (R.wh === false) msgs.push('Webhook Vercel tidak terjangkau dari perangkat ini.');
    else if (!a || eaAge == null || eaAge >= 180) { const r = window.__diagReason && window.__diagReason(); if (r) msgs.push(r[1]); }
    if (!msgs.length) msgs.push('Semua jalur utama normal.');
    if (!R.ea && binOk) msgs.push('Saran: set Sumber data ke Hanya Binance agar panel candle tetap realtime sampai EA pulih.');
    concl = msgs.map(m => '<div>' + esc(m) + '</div>').join(''); draw();
  } catch (e) { add('Tes', 'bad', 'error: ' + ((e && e.message) || e)); }
  finally { btn.disabled = false; btn.textContent = old; }
}
function crToggle(c) {
  const tf = c.dataset.tf; Q.crOpen[tf] = !Q.crOpen[tf]; c.classList.toggle('open', !!Q.crOpen[tf]); c.setAttribute('aria-expanded', String(!!Q.crOpen[tf]));
  paintCr(); Q.lastCr = 0; try { drawCr(); } catch (e) { }
}
(() => {
  const g = $('qdCrg'); if (!g) return;
  g.addEventListener('click', e => { if (e.target.closest('.qd-help')) return; const c = e.target.closest('.qd-crc[data-tf]'); if (c) crToggle(c); });
  g.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.qd-crc[data-tf]')) { e.preventDefault(); crToggle(e.target); } });
  if (window.IntersectionObserver && $('qdDomx')) new IntersectionObserver(es => { Q.domVis = es[0].isIntersecting; if (Q.domVis) { Q.lastCr = 0; if (act()) { try { paintCr(); } catch (e) { } } } }, { rootMargin: '160px' }).observe($('qdDomx'));
})();
function drawCr() {
  CRTF.forEach(([tf, label, ms, id]) => {
    const cv = $(id); if (!cv) return; const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return; const d = Math.min(ML ? 1.5 : 2, devicePixelRatio || 1);
    if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = 'left';
    const v = crView(tf, label, ms), pulse = .5 + .5 * Math.sin(Date.now() / 300);
    if (!v) { c.fillStyle = '#7384b4'; c.font = '10px sans-serif'; c.textAlign = 'center'; c.fillText('menunggu data…', W / 2, H / 2); return; }
    const top = 10, bot = H - 14, padL = 6, padR = 54, pw = W - padL - padR;
    if (v.src === 'ea-ref') {
      const { H: rh, L: rl } = v.ref, p = v.price || (rh + rl) / 2, lo0 = Math.min(rl, p), hi0 = Math.max(rh, p), pad = (hi0 - lo0) * .2 || 1, Yr = q => bot - (q - (lo0 - pad)) / ((hi0 + pad) - (lo0 - pad)) * (bot - top);
      c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(padL, Yr(rh), pw, Yr(rl) - Yr(rh)); [[rh, '#ffb02e', 'H'], [rl, '#7ce8ff', 'L']].forEach(([q, col, tx]) => { c.strokeStyle = col; c.lineWidth = 1.2; c.setLineDash([5, 3]); c.beginPath(); c.moveTo(padL, Yr(q)); c.lineTo(padL + pw, Yr(q)); c.stroke(); c.setLineDash([]); c.fillStyle = col; c.font = '700 9px sans-serif'; c.fillText(`${tx} ${f2(q)}`, padL + pw + 3, Yr(q) + 3); });
      c.fillStyle = '#ffc94a'; c.beginPath(); c.arc(padL + pw / 2, Yr(p), 4 + pulse * 2, 0, 6.2832); c.fill(); c.fillStyle = '#a7b6dc'; c.font = '9px sans-serif'; c.fillText('level acuan EA', padL, H - 3); return;
    }
    const r = crAnalyze(v.bars); if (!r) return; const cs = v.bars.slice(-(Q.crCount + 1));
    let lo = Math.min(r.refL, r.L.l), hi = Math.max(r.refH, r.L.h); const pad = (hi - lo) * .14 || 1; lo -= pad; hi += pad; const Y = q => bot - (q - lo) / (hi - lo) * (bot - top);
    if (r.st === 'UP') { c.fillStyle = 'rgba(45,245,163,.14)'; c.fillRect(padL, Y(r.L.c), pw, Y(r.refH) - Y(r.L.c)); } else if (r.st === 'DN') { c.fillStyle = 'rgba(255,75,110,.14)'; c.fillRect(padL, Y(r.refL), pw, Y(r.L.c) - Y(r.refL)); }
    [[r.refH, '#ffb02e', 'H'], [r.refL, '#7ce8ff', 'L']].forEach(([q, col, tx]) => { c.strokeStyle = col; c.lineWidth = 1.2; c.setLineDash([5, 3]); c.beginPath(); c.moveTo(padL, Y(q)); c.lineTo(padL + pw, Y(q)); c.stroke(); c.setLineDash([]); c.fillStyle = col; c.font = '700 9px sans-serif'; c.fillText(`${tx} ${f2(q)}`, padL + pw + 3, Y(q) + 3); });
    const bw = Math.min(24, pw / (cs.length * 1.8));
    cs.forEach((k, i) => { const x = padL + pw * (i + .5) / cs.length, up = k.c >= k.o, col = up ? '#2df5a3' : '#ff4b6e', live = i === cs.length - 1; c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, Y(k.h)); c.lineTo(x, Y(k.l)); c.stroke(); const y1 = Y(Math.max(k.o, k.c)), y2 = Y(Math.min(k.o, k.c)); c.globalAlpha = live ? 1 : .8; c.fillRect(x - bw / 2, y1, bw, Math.max(2, y2 - y1)); c.globalAlpha = 1;
      if (live) { c.strokeStyle = `rgba(255,201,74,${.35 + pulse * .6})`; c.lineWidth = 1.5; c.strokeRect(x - bw / 2 - 3, Y(k.h) - 3, bw + 6, Y(k.l) - Y(k.h) + 6); }
      c.fillStyle = live ? '#ffd25e' : '#7384b4'; c.font = '700 9px sans-serif'; c.textAlign = 'center'; c.fillText(live ? 'LIVE' : i ? 'C-1' : 'C-2', x, H - 3); c.textAlign = 'left'; });
    const xl = padL + pw * (cs.length - .5) / cs.length, mk = CRST[r.st];
    if (r.st !== 'IN') { c.fillStyle = r.st === 'UP' ? '#2df5a3' : r.st === 'DN' ? '#ff4b6e' : '#ffb02e'; c.font = '800 13px sans-serif'; c.textAlign = 'center'; c.fillText(mk[1], xl, r.st === 'UP' || r.st === 'FU' ? Math.max(top + 6, Y(r.L.h) - 7) : Math.min(bot - 2, Y(r.L.l) + 15)); c.textAlign = 'left'; }
    const yl = Y(r.L.c); c.strokeStyle = 'rgba(255,201,74,.8)'; c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(padL + pw * 4 / 6, yl); c.lineTo(padL + pw, yl); c.stroke(); c.setLineDash([]); c.fillStyle = '#ffc94a'; c.fillRect(padL + pw + 1, yl - 7, padR - 2, 14); c.fillStyle = '#1c1300'; c.font = '700 9px sans-serif'; c.fillText(f2(r.L.c), padL + pw + 3, yl + 3);
  });
}
initCrInt(); $('qdCrSrc').value = Q.crSrc; $('qdCrSrc').onchange = e => { Q.crSrc = e.target.value; LSS('qd_crsrc', Q.crSrc); Q.cr = {}; paintCr(); };
if ($('qdCrCount')) { $('qdCrCount').value = String(Q.crCount); $('qdCrCount').onchange = e => { Q.crCount = +e.target.value === 5 ? 5 : 3; LSS('qd_crcount', Q.crCount); Q.brkSeen = {}; paintCr(); drawCr(); }; }
if ($('qdBrkAlert')) { $('qdBrkAlert').checked = Q.brkAlert; $('qdBrkAlert').onchange = async e => { Q.brkAlert = e.target.checked; LSS('qd_brkalert', Q.brkAlert); if (Q.brkAlert && 'Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (_) {} } }; }

HELP.candle = ['Candle realtime M15 / M30 / H1', 'Menampilkan <b>3 candle terakhir</b> tiap timeframe: 2 candle tertutup (C-2, C-1) dan 1 candle berjalan (LIVE, berdenyut) untuk melihat breakout lebih awal.<br><br><b>Range acuan</b> = high tertinggi (H) dan low terendah (L) dari 2 candle tertutup. Status: <br>• <b>BREAKOUT NAIK/TURUN</b> — harga live di luar range.<br>• <b>FAKEOUT</b> — wick menembus tapi harga kembali ke dalam range.<br>• <b>DI DALAM RANGE</b> — belum ada breakout.<br><b>KUAT</b> = penembusan ≥ 0,25× range rata-rata dan body ≥ 55%. Breakout baru valid bila candle <u>ditutup</u> di luar range.<br><br><b>Sumber data</b> (otomatis): ① OHLC realtime EA dari field <code>bars</code> pada dokumen akun; ② riwayat EA <code>marketBars</code>; ③ Binance + offset sebagai fallback. Chip di tiap kartu menunjukkan sumber yang dipakai. Agar sumber EA tampil, webhook harus menyimpan field <code>bars</code> yang dikirim EA ke dokumen akun Firestore.'];

/* ===== Likuidasi heatmap + rata-rata posisi whale (ESTIMASI dari data publik Binance Futures) · di atas chart utama ===== */
Q.fxLq = LSG('qd_fxlq', true); Q.fxWh = LSG('qd_fxwh', true); Q.lqOpen = LSG('qd_lqopen', !ML) !== false;
Q.lqWin = ['12h', '24h', '3d', '7d'].includes(LSG('qd_lqwin', '24h')) ? LSG('qd_lqwin', '24h') : '24h';
Q.lqRng = [5, 10, 15].includes(+LSG('qd_lqrng', 10)) ? +LSG('qd_lqrng', 10) : 10;
Q.lqCon = clamp(+LSG('qd_lqcon', 55) || 55, 10, 95);
Q.whBasis = LSG('qd_whbasis', 'win') === 'run' ? 'run' : 'win';
Q.lq = null; Q.lqT = 0; Q.lqBusy = false; Q.lqErr = ''; Q.lqImg = null; Q.lqImgK = ''; Q.lqMy = null; Q.lqRun = null;
const LQW = { '12h': { iv: '5m', ms: 3e5, n: 144 }, '24h': { iv: '5m', ms: 3e5, n: 288 }, '3d': { iv: '15m', ms: 9e5, n: 288 }, '7d': { iv: '30m', ms: 18e5, n: 336 } };
const LQLEV = [[5, .10], [10, .25], [25, .30], [50, .20], [100, .15]], LQMMR = .005, LQNB = 120, LQSTEP = .0025, LQBASE = 'https://fapi.binance.com/';
const LQSTOPS = [[0, [20, 10, 50, 0]], [.2, [70, 30, 140, .55]], [.45, [190, 40, 200, .8]], [.7, [250, 120, 50, .9]], [1, [255, 235, 90, 1]]];
const LQLUT = Array.from({ length: 49 }, (_, k) => { const t = k / 48; for (let i = 1; i < LQSTOPS.length; i++) if (t <= LQSTOPS[i][0]) { const a = LQSTOPS[i - 1], b = LQSTOPS[i], u = (t - a[0]) / (b[0] - a[0]), m = j => a[1][j] + (b[1][j] - a[1][j]) * u; return `rgba(${m(0) | 0},${m(1) | 0},${m(2) | 0},${m(3).toFixed(2)})`; } return 'rgba(255,235,90,1)'; });
const lqCol = t => LQLUT[clamp(Math.round(t * 48), 0, 48)];
const esc2 = s => String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function usd(v) { return '$' + (v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : Math.round(v)); }
const pctTxt = (p, px) => { const d = (p - px) / px * 100; return (d >= 0 ? '+' : '') + d.toFixed(1) + '%'; };
const lqOk = () => !!(Q.lq && Q.lq.ok && Q.lq.sym === Q.sym);
const whNow = () => { if (!lqOk()) return null; if (Q.whBasis === 'run' && Q.lqRun && Q.lqRun.sym === Q.sym && Q.lqRun.wh) return Q.lqRun.wh; return Q.lq.wh; };
/* Hybrid = tampilkan posisi kedua sisi; Follow = hanya posisi searah tren (EMA / HH-LL / tekanan buyer-seller sesuai "Sumber arah" Follow) */
function lqView() { const fol = Q.mode === 'follow' && (Q.dir === 'buy' || Q.dir === 'sell'); const al = fol ? (Q.dir === 'buy' ? 'L' : 'S') : null; return { fol, al, wL: !fol || al === 'L' ? 1 : .28, wS: !fol || al === 'S' ? 1 : .28, showL: !fol || al === 'L', showS: !fol || al === 'S' }; }

/* ---------- ambil & susun deret data ---------- */
function lqSeries(kl, oiA, trA, ms) {
  const C = kl.map(k => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5], q: +k[7], tb: +k[9] })).filter(k => k.h > 0 && k.l > 0);
  const key = t => Math.floor(t / ms) * ms, oiM = {}, trM = {}; let nOi = 0, nTr = 0;
  if (Array.isArray(oiA)) oiA.forEach(r => { const v = +r.sumOpenInterestValue; if (v > 0) { oiM[key(+r.timestamp)] = v; nOi++; } });
  if (Array.isArray(trA)) trA.forEach(r => { const la = +r.longAccount, sa = +r.shortAccount; if (la >= 0 && sa >= 0 && la + sa > 0) { trM[key(+r.timestamp)] = [la / (la + sa), sa / (la + sa)]; nTr++; } });
  const hasOi = nOi >= 10, hasTr = hasOi && nTr >= 10, n = C.length, oi = new Array(n), tr = new Array(n); let po = null, pt = null, miss = 0;
  for (let i = 0; i < n; i++) { const k = key(C[i].t); if (hasOi && oiM[k] != null) po = oiM[k]; else miss++; oi[i] = po; if (hasTr && trM[k] != null) pt = trM[k]; tr[i] = pt; }
  if (hasOi) { const f = oi.find(v => v != null); for (let i = 0; i < n && oi[i] == null; i++) oi[i] = f; }
  return { C, oi, tr, hasOi, hasTr, n, cov: hasOi ? 1 - miss / Math.max(1, n) : 0 };
}
/* ---------- rata-rata entry whale v2: cost-basis berbobot VWAP, filter noise, pengurangan proporsional ---------- */
function whaleCalc(S, px) {
  if (!S.hasTr || S.n < 12) return null;
  const { C, oi, tr, n } = S, bw = px * .0005, sm = (arr, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - 2); j <= i; j++) if (arr[j] != null) { s += arr[j]; c++; } return c ? s / c : null; };
  const side = idx => {
    const lots = new Map(); let sPS = 0, sS = 0, ref = null, adds = 0, subs = 0;
    const shares = tr.map(r => r ? r[idx] : null);
    for (let i = 0; i < n; i++) {
      const sh = sm(shares, i); if (sh == null || oi[i] == null) continue; const W = oi[i] * sh, thr = .0008 * oi[i];
      if (ref == null) { ref = W; continue; }
      if (Math.abs(W - ref) < thr) continue;                                   // abaikan fluktuasi rasio kecil (noise)
      const d = W - ref; ref = W;
      if (d > 0) { const k = C[i], vw = k.v > 0 && k.q > 0 ? k.q / k.v : (k.h + k.l + k.c) / 3, key = Math.round(vw / bw); lots.set(key, (lots.get(key) || 0) + d); sPS += vw * d; sS += d; adds++; }
      else if (sS > 0) { const f = Math.max(0, 1 + d / sS); lots.forEach((v, k) => lots.set(k, v * f)); sPS *= f; sS *= f; subs++; }   // pengurangan proporsional: rata-rata tetap
    }
    if (sS <= 0 || !adds) return null;
    const ks = [...lots.keys()].sort((a, b) => a - b); let acc = 0, p25 = null, p75 = null; const tot = ks.reduce((s, k) => s + lots.get(k), 0);
    ks.forEach(k => { acc += lots.get(k); if (p25 == null && acc >= tot * .25) p25 = k * bw; if (p75 == null && acc >= tot * .75) p75 = k * bw; });
    const conf = clamp(adds / 8, 0, 1) * .6 + S.cov * .4;
    return { avg: sPS / sS, p25, p75, stock: sS, adds, subs, conf, lvl: conf >= .75 ? 'Tinggi' : conf >= .45 ? 'Sedang' : 'Rendah' };
  };
  let last = null; for (let i = n - 1; i >= 0; i--) if (tr[i]) { last = tr[i]; break; }
  return { long: side(0), short: side(1), shL: last ? last[0] : null, shS: last ? last[1] : null };
}
async function lqRunLoad(sym, px) {
  if (Q.lqRun && Q.lqRun.sym === sym && Date.now() - Q.lqRun.t < 300000) return;
  const [kl, oi, tr] = await Promise.all([
    fj(`${LQBASE}fapi/v1/klines?symbol=${sym}&interval=1h&limit=500`),
    fj(`${LQBASE}futures/data/openInterestHist?symbol=${sym}&period=1h&limit=500`).catch(() => null),
    fj(`${LQBASE}futures/data/topLongShortPositionRatio?symbol=${sym}&period=1h&limit=500`).catch(() => null)
  ]);
  if (!Array.isArray(kl)) return; const S = lqSeries(kl, oi, tr, 36e5);
  Q.lqRun = { sym, t: Date.now(), wh: S.hasTr ? whaleCalc(S, px) : null, days: Math.round(S.n / 24) };
}
async function lqLoad() {
  if (Q.lqBusy) return; const w = LQW[Q.lqWin], sym = Q.sym; Q.lqBusy = true; Q.lqT = Date.now(); Q.lqErr = '';
  try {
    const [kl, oi, tr] = await Promise.all([
      fj(`${LQBASE}fapi/v1/klines?symbol=${sym}&interval=${w.iv}&limit=${w.n + 2}`),
      fj(`${LQBASE}futures/data/openInterestHist?symbol=${sym}&period=${w.iv}&limit=${Math.min(500, w.n + 2)}`).catch(() => null),
      fj(`${LQBASE}futures/data/topLongShortPositionRatio?symbol=${sym}&period=${w.iv}&limit=${Math.min(500, w.n + 2)}`).catch(() => null)
    ]);
    if (sym !== Q.sym) return;
    if (!Array.isArray(kl)) throw new Error((kl && kl.msg) || 'simbol tidak ada di Binance Futures');
    const r = lqCalc(kl, oi, tr, w, Q.px || +kl[kl.length - 1][4]); r.sym = sym; r.win = Q.lqWin; r.t = Date.now(); r.stamp = r.t;
    Q.lq = r; if (!r.ok) Q.lqErr = r.msg || 'gagal menghitung';
    if (r.ok && Q.whBasis === 'run') { try { await lqRunLoad(sym, Q.px || r.px); } catch (e) { } }
  } catch (e) { Q.lqErr = String(e && e.message || e).slice(0, 120); Q.lqT = Date.now() - 40000; }
  finally { Q.lqBusy = false; Q.dirty = true; if (Q.lqOpen) paintLq(); }
}
function lqCalc(kl, oiA, trA, w, px) {
  const S = lqSeries(kl, oiA, trA, w.ms), { C, hasOi } = S, n = S.n; let oi = S.oi;
  if (n < 20) return { ok: false, msg: 'Data candle futures tidak cukup' };
  if (!hasOi) { oi = new Array(n); let o = 0; for (let i = 0; i < n; i++) { o = Math.max(0, o * .996 + .08 * C[i].q); oi[i] = o; } }
  const step = px * LQSTEP, pLo = px * (1 - LQSTEP * LQNB / 2), NB = LQNB, Lg = new Float64Array(NB), Sh = new Float64Array(NB), snL = [], snS = [];
  const bin = p => { const b = Math.floor((p - pLo) / step); return b >= 0 && b < NB ? b : -1; }, ctr = b => pLo + (b + .5) * step;
  const open = (typ, amt, fb, lo, hi) => LQLEV.forEach(([Lv, wl]) => { const lp = typ * (1 - 1 / Lv + LQMMR), sp = typ * (1 + 1 / Lv - LQMMR); let b = bin(lp); if (b >= 0 && lp < lo) Lg[b] += amt * fb * wl; b = bin(sp); if (b >= 0 && sp > hi) Sh[b] += amt * (1 - fb) * wl; });
  const k0 = Math.min(12, n);
  for (let i = 0; i < n; i++) {
    const k = C[i], typ = (k.h + k.l + k.c) / 3;
    for (let b = 0; b < NB; b++) { const pc = ctr(b); if (pc >= k.l) Lg[b] = 0; if (pc <= k.h) Sh[b] = 0; }
    if (i === 0) { for (let j = 0; j < k0; j++) { const kj = C[j]; open((kj.h + kj.l + kj.c) / 3, oi[0] / k0, .5, k.l, k.h); } }
    else { const d = oi[i] - oi[i - 1]; if (d < 0 && oi[i - 1] > 0) { const f = oi[i] / oi[i - 1]; for (let b = 0; b < NB; b++) { Lg[b] *= f; Sh[b] *= f; } } else if (d > 0) open(typ, d, k.v > 0 ? clamp(k.tb / k.v, .15, .85) : .5, k.l, k.h); }
    snL.push(Float32Array.from(Lg)); snS.push(Float32Array.from(Sh));
  }
  let gmax = 0; for (let j = 0; j < n; j++) for (let b = 0; b < NB; b++) { const v = Math.max(snL[j][b], snS[j][b]); if (v > gmax) gmax = v; }
  const cl = []; for (let b = 0; b < NB; b++) { const L = Lg[b], Sv = Sh[b], v = Math.max(L, Sv); if (v <= 0) continue; let top = true; for (let j = -2; j <= 2; j++) { if (!j || b + j < 0 || b + j >= NB) continue; if (Math.max(Lg[b + j], Sh[b + j]) > v) { top = false; break; } } if (top) cl.push({ p: ctr(b), v, side: L >= Sv ? 'L' : 'S' }); }
  cl.sort((a, b) => b.v - a.v);
  const cum = [1, 3, 5, 10].map(pc => { const r = pc / 100; let dn = 0, up = 0; for (let b = 0; b < NB; b++) { const c = ctr(b); if (c < px && c >= px * (1 - r)) dn += Lg[b]; if (c > px && c <= px * (1 + r)) up += Sh[b]; } return { pc, dn, up }; });
  let below = 0, above = 0; for (let b = 0; b < NB; b++) { const c = ctr(b); if (c < px) below += Lg[b]; else above += Sh[b]; }
  return { ok: true, C, snL, snS, step, pLo, NB, gmax, px, cl, cum, below, above, wh: whaleCalc(S, px), last: { Lg: Float32Array.from(Lg), Sh: Float32Array.from(Sh) }, proxy: !hasOi, noTr: !S.hasTr, cov: S.cov };
}
function lqTick() {
  if (!Q.started || !Q.c.length || Q.lqBusy) return; if (!(Q.fxLq || Q.fxWh || Q.lqOpen)) return;
  if (Q.lq && Q.lq.sym !== Q.sym) { Q.lq = null; Q.lqImg = null; }
  if (Date.now() - Q.lqT < 60000 && (Q.lq || Q.lqErr)) return; lqLoad();
}

/* ---------- overlay di chart utama ---------- */
function drawLq(c, g) {
  if (!lqOk()) return; const L = Q.lq, V = lqView(), { aw, lo, hi, Y, tag, small } = g;
  if (Q.fxLq) {
    const tops = L.cl.filter(x => x.p >= lo && x.p <= hi).slice(0, small ? 5 : 8), vm = tops.length ? tops[0].v : 1, wmax = aw * .16, bh = Math.max(2, L.step / (hi - lo) * (g.ph || 300));
    tops.forEach((x, i) => { const al = x.side === 'L' ? V.wL : V.wS, y = Y(x.p), w = Math.max(8, x.v / vm * wmax), t = x.v / vm; c.fillStyle = lqCol(.35 + .65 * t); c.globalAlpha = .55 * al; c.fillRect(aw - w, y - bh / 2, w, bh); c.globalAlpha = 1;
      if (i < 4 && al === 1) { c.strokeStyle = 'rgba(253,186,116,.35)'; c.lineWidth = 1; c.setLineDash([1, 4]); c.beginPath(); c.moveTo(0, y); c.lineTo(aw - w, y); c.stroke(); c.setLineDash([]); tag(`LIQ ${x.side === 'L' ? 'long' : 'short'} ${usd(x.v)}`, y - 3, '#fdba74', false, true); } });
  }
  const W = whNow();
  if (Q.fxWh && W) [[W.long, '#4aa8ff', 'WHALE LONG', V.showL], [W.short, '#ff6b8a', 'WHALE SHORT', V.showS]].forEach(([o, col, lab, show]) => {
    if (!o || !show) return; if (o.p25 != null && o.p75 > o.p25) { const y1 = Y(Math.min(hi, o.p75)), y2 = Y(Math.max(lo, o.p25)); if (y2 > y1) { c.fillStyle = col; c.globalAlpha = .08; c.fillRect(0, y1, aw, y2 - y1); c.globalAlpha = 1; } }
    if (o.avg < lo || o.avg > hi) return; const y = Y(o.avg); c.strokeStyle = col; c.lineWidth = 1.2; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(0, y); c.lineTo(aw, y); c.stroke(); c.setLineDash([]); tag(`${lab} ${f2(o.avg)}`, y - 3, col, true, false);
  });
}

/* ---------- panel di atas chart ---------- */
function lqRender(L, W, H) {
  const AXW = 58, NW = W < 520 ? 54 : 84, pw = W - AXW - NW, pt = 8, pb = 18, ph = H - pt - pb, px = Q.px || L.px, R = Q.lqRng / 100, lo = px * (1 - R), hi = px * (1 + R);
  return { AXW, NW, pw, pt, pb, ph, px, lo, hi, Y: p => pt + (hi - p) / (hi - lo) * ph, vmax: L.gmax * (1.05 - .9 * Q.lqCon / 100) || 1 };
}
function drawLqMap() {
  const L = Q.lq, el = $('qdLqCv'), box = $('qdLqBox'); if (!el || !box || !lqOk()) return;
  const W = box.clientWidth || 600, H = box.clientHeight || 300, d = Math.min(ML ? 1.5 : 2, devicePixelRatio || 1), V = lqView();
  if (el.width !== Math.round(W * d) || el.height !== Math.round(H * d)) { el.width = Math.round(W * d); el.height = Math.round(H * d); }
  const c = el.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  const G = lqRender(L, W, H), { AXW, NW, pw, pt, ph, px, lo, hi, Y, vmax } = G, n = L.C.length, cw = pw / n, Yl = p => (hi - p) / (hi - lo) * ph, WH = whNow();
  const key = [W, H, Q.lqCon, Q.lqRng, L.stamp, Math.round(px / (px * .001)), V.wL, V.wS].join('|');
  if (!Q.lqImg || Q.lqImgK !== key) {
    const off = document.createElement('canvas'); off.width = Math.max(1, Math.round(pw * d)); off.height = Math.max(1, Math.round(ph * d)); const o = off.getContext('2d'); o.setTransform(d, 0, 0, d, 0, 0);
    for (let j = 0; j < n; j++) { const a = L.snL[j], b2 = L.snS[j]; for (let b = 0; b < L.NB; b++) { const v = Math.max(a[b] * V.wL, b2[b] * V.wS); if (v <= 0) continue; const t = v / vmax; if (t < .03) continue; const p0 = L.pLo + b * L.step, y2 = Yl(p0), y1 = Yl(p0 + L.step); if (y2 < 0 || y1 > ph) continue; o.fillStyle = lqCol(t); o.fillRect(j * cw, y1, cw + .6, Math.max(1, y2 - y1) + .4); } }
    Q.lqImg = off; Q.lqImgK = key;
  }
  c.fillStyle = '#070807'; c.fillRect(0, 0, W, H); c.drawImage(Q.lqImg, 0, 0, Q.lqImg.width, Q.lqImg.height, 0, pt, pw, ph);
  c.font = '9.5px sans-serif'; c.fillStyle = 'rgba(167,182,220,.8)'; c.strokeStyle = 'rgba(130,165,255,.08)'; c.lineWidth = 1;
  for (let i = 0; i <= 5; i++) { const p = hi - (hi - lo) * i / 5, y = Math.round(Y(p)) + .5; c.beginPath(); c.moveTo(0, y); c.lineTo(pw, y); c.stroke(); c.fillText(f2(p), pw + NW + 4, y + 3); }
  const up = 'rgba(45,245,163,.95)', dn = 'rgba(255,75,110,.95)';
  if (cw >= 2.2) L.C.forEach((k, j) => { const x = j * cw + cw / 2, col = k.c >= k.o ? up : dn; c.strokeStyle = col; c.fillStyle = col; c.beginPath(); c.moveTo(x, Y(k.h)); c.lineTo(x, Y(k.l)); c.stroke(); const y1 = Y(Math.max(k.o, k.c)), y2 = Y(Math.min(k.o, k.c)); c.fillRect(x - cw * .32, y1, Math.max(1, cw * .64), Math.max(1, y2 - y1)); });
  else { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.2; c.beginPath(); L.C.forEach((k, j) => { const x = j * cw + cw / 2; j ? c.lineTo(x, Y(k.c)) : c.moveTo(x, Y(k.c)); }); c.stroke(); }
  const occ = []; const put = (txt, y, col) => { let yy = y; for (const dy of [0, 12, -12, 24, -24]) { if (!occ.some(o => Math.abs(o - (y + dy)) < 11)) { yy = y + dy; occ.push(yy); break; } } c.font = '700 9.5px sans-serif'; const w = c.measureText(txt).width + 8; c.fillStyle = 'rgba(5,8,5,.82)'; c.fillRect(pw - w - 2, yy - 9, w, 12); c.fillStyle = col; c.textAlign = 'right'; c.fillText(txt, pw - 6, yy); c.textAlign = 'left'; };
  L.cl.filter(x => x.p > lo && x.p < hi && (x.side === 'L' ? V.showL : V.showS)).slice(0, 5).forEach(x => { const y = Y(x.p); c.strokeStyle = 'rgba(253,186,116,.4)'; c.setLineDash([1, 4]); c.beginPath(); c.moveTo(0, y); c.lineTo(pw, y); c.stroke(); c.setLineDash([]); put(`${usd(x.v)} · ${pctTxt(x.p, px)}`, y - 3, '#fdba74'); });
  if (Q.fxWh && WH) [[WH.long, '#4aa8ff', 'WHALE LONG', V.showL], [WH.short, '#ff6b8a', 'WHALE SHORT', V.showS]].forEach(([o, col, lab, show]) => {
    if (!o || !show) return; if (o.p25 != null && o.p75 > o.p25) { const y1 = Y(Math.min(hi, o.p75)), y2 = Y(Math.max(lo, o.p25)); if (y2 > y1) { c.fillStyle = col; c.globalAlpha = .12; c.fillRect(0, y1, pw, y2 - y1); c.globalAlpha = 1; } }
    if (o.avg < lo || o.avg > hi) return; const y = Y(o.avg); c.strokeStyle = col; c.lineWidth = 1.3; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(0, y); c.lineTo(pw, y); c.stroke(); c.setLineDash([]); c.font = '700 9.5px sans-serif'; const t = `${lab} ${f2(o.avg)}`, w = c.measureText(t).width + 8; c.fillStyle = 'rgba(5,8,5,.85)'; c.fillRect(2, y - 9, w, 12); c.fillStyle = col; c.fillText(t, 6, y);
  });
  { const y = Y(px); c.strokeStyle = 'rgba(255,201,74,.9)'; c.lineWidth = 1; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(0, y); c.lineTo(pw + NW, y); c.stroke(); c.setLineDash([]); c.fillStyle = '#ffc94a'; c.fillRect(pw + NW, y - 8, AXW, 14); c.fillStyle = '#1a1200'; c.font = '700 10px sans-serif'; c.fillText(f2(px), pw + NW + 4, y + 3); }
  { c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(pw, pt, NW, ph); let mx = 0; for (let b = 0; b < L.NB; b++) mx = Math.max(mx, L.last.Lg[b] * V.wL + L.last.Sh[b] * V.wS); mx = mx || 1;
    for (let b = 0; b < L.NB; b++) { const v = L.last.Lg[b] * V.wL + L.last.Sh[b] * V.wS; if (v <= 0) continue; const p0 = L.pLo + b * L.step; if (p0 + L.step < lo || p0 > hi) continue; const y1 = Y(p0 + L.step), y2 = Y(p0), w = v / mx * (NW - 6); c.fillStyle = lqCol(clamp(v / vmax, .1, 1)); c.fillRect(pw + 2, y1, w, Math.max(1, y2 - y1 - .5)); }
    c.fillStyle = 'rgba(167,182,220,.7)'; c.font = '8.5px sans-serif'; c.fillText('SEKARANG', pw + 4, pt + 9); }
  c.fillStyle = 'rgba(167,182,220,.7)'; c.font = '9px sans-serif'; const tf = t => wib(t, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }); c.fillText(tf(L.C[0].t), 2, H - 5); c.textAlign = 'right'; c.fillText(tf(L.C[n - 1].t), pw - 2, H - 5); c.textAlign = 'left';
  const hv = $('qdLqHv');
  if (Q.lqMy != null && Q.lqMy > pt && Q.lqMy < pt + ph) { const p = hi - (Q.lqMy - pt) / ph * (hi - lo), b = Math.floor((p - L.pLo) / L.step), lv = b >= 0 && b < L.NB ? L.last.Lg[b] : 0, sv = b >= 0 && b < L.NB ? L.last.Sh[b] : 0; c.strokeStyle = 'rgba(255,255,255,.35)'; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(0, Q.lqMy); c.lineTo(pw + NW, Q.lqMy); c.stroke(); c.setLineDash([]); if (hv) hv.textContent = `${f2(p)} (${pctTxt(p, px)}) · likuidasi long ${usd(lv)} · short ${usd(sv)}`; }
  const sc = $('qdLqScale'); if (sc) sc.textContent = `Skala warna per level 0,25%: paling redup ≈ ${usd(vmax * .03)}, paling terang ≈ ${usd(vmax)}`;
}
function lqSumHTML() {
  const L = Q.lq, px = Q.px || L.px, A = Q.atr || px * .003, W = whNow(), V = lqView();
  const cell = (t, v, s, cls) => `<div class="${cls || ''}"><span>${t}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  const pnl = (v, long) => { const r = (long ? px - v : v - px) / v * 100; return `${r >= 0 ? 'profit' : 'floating loss'} ${r >= 0 ? '+' : ''}${r.toFixed(2)}%`; };
  const wcell = (o, long) => { const lab = long ? 'Whale AVG LONG' : 'Whale AVG SHORT', cls = long ? 'wl' : 'ws'; if (!o) return cell(lab, '—', W ? 'tidak ada penambahan posisi pada jendela ini' : 'data top trader tidak tersedia', cls);
    return cell(lab + (V.fol ? ' · searah tren' : ''), f2(o.avg), `${pctTxt(o.avg, px)} · ${pnl(o.avg, long)}<span class="lx"><br>zona inti 50%: ${f2(o.p25)}–${f2(o.p75)}<br>${o.adds} penambahan</span> · keyakinan <b>${o.lvl}</b>`, cls); };
  const lb = L.cl.filter(x => x.side === 'L' && x.p < px)[0], sa = L.cl.filter(x => x.side === 'S' && x.p > px)[0], cards = [];
  if (V.showL) cards.push(wcell(W && W.long, true)); if (V.showS) cards.push(wcell(W && W.short, false));
  cards.push(cell('Top trader (rasio posisi)', W && W.shL != null ? `${(W.shL * 100).toFixed(0)}% long · ${(W.shS * 100).toFixed(0)}% short` : '—', W && W.shL != null ? (W.shL > .55 ? 'condong long' : W.shL < .45 ? 'condong short' : 'seimbang') : 'rasio tidak tersedia'));
  cards.push(cell('Cluster LONG terbesar (bawah)', lb ? f2(lb.p) : '—', lb ? `${usd(lb.v)} · ${pctTxt(lb.p, px)} · ${(Math.abs(lb.p - px) / A).toFixed(1)} ATR${V.fol ? (V.al === 'L' ? '<span class="lx"><br>risiko untuk posisi searah tren</span>' : '<span class="lx"><br>target bila tren turun</span>') : ''}` : 'tidak ada', 'lb'));
  cards.push(cell('Cluster SHORT terbesar (atas)', sa ? f2(sa.p) : '—', sa ? `${usd(sa.v)} · ${pctTxt(sa.p, px)} · ${(Math.abs(sa.p - px) / A).toFixed(1)} ATR${V.fol ? (V.al === 'S' ? '<span class="lx"><br>risiko untuk posisi searah tren</span>' : '<span class="lx"><br>target bila tren naik</span>') : ''}` : 'tidak ada', 'sa'));
  cards.push(cell('Total estimasi ±15%', `${usd(L.below)} ↓ · ${usd(L.above)} ↑`, 'long di bawah · short di atas'));
  const rows = L.cum.map(r => `<tr><td>±${r.pc}%</td><td class="neg">${usd(r.dn)}</td><td class="pos">${usd(r.up)}</td></tr>`).join('');
  const basis = Q.whBasis === 'run' ? `Basis <b>posisi berjalan</b> (riwayat 1 jam ≈ ${Q.lqRun && Q.lqRun.sym === Q.sym ? Q.lqRun.days + ' hari' : 'memuat…'}): stok whale dibangun dari awal riwayat, penutupan mengurangi stok secara proporsional.` : `Basis <b>arus jendela ${Q.lqWin.toUpperCase()}</b>: hanya penambahan posisi dalam jendela yang dihitung.`;
  return `<div class="qd-lqk">${cards.join('')}</div>
  <div class="qd-lqd qd-fonly"><div class="qd-fh2">Skenario likuidasi jika harga bergerak &amp; cara hitung</div><table class="qd-lqt"><thead><tr><th>Jika harga bergerak</th><th>Turun: long terlikuidasi</th><th>Naik: short terlikuidasi</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="qd-sub" style="margin-top:6px">Total berjalan dari harga ${f2(px)}. Likuidasi: kenaikan open interest per candle × campuran leverage 5–100×, level hilang saat wick menembusnya. Whale: nilai posisi top trader Binance (OI × rasio posisi, dihaluskan 3 periode) → tiap kenaikan di atas ambang noise 0,08% OI dicatat sebagai lot di harga VWAP candle itu; penurunan mengurangi semua lot proporsional. AVG = rata-rata tertimbang lot; zona inti = persentil 25–75. ${basis}</div></div>`;
}
function lqHead() {
  const V = lqView(), m = $('qdLqMode'); if (!m) return;
  m.className = 'qd-lqmode ' + (V.fol ? (Q.dir === 'buy' ? 'buy' : 'sell') : '');
  m.title = '';
  m.textContent = V.fol ? `Follow ${Q.dir === 'buy' ? '▲ BUY' : '▼ SELL'} — hanya posisi whale ${Q.dir === 'buy' ? 'LONG' : 'SHORT'} · ${Q.dirWhy || ''}` : (Q.mode === 'follow' ? 'Follow: menunggu arah tren…' : 'Hybrid — posisi whale LONG & SHORT'); m.title = m.textContent;
}
function paintLq() {
  const st = $('qdLqSt'); if (!st || !Q.lqOpen) return; if (!Q.lq && !Q.lqBusy && !Q.lqErr) lqLoad(); lqHead();
  let msg;
  if (Q.lqBusy && !lqOk()) msg = '<div class="qd-spin" style="display:inline-block;vertical-align:middle;margin-right:8px"></div>Memuat open interest & rasio top trader Binance Futures…';
  else if (!lqOk()) msg = `<b style="color:var(--red)">Data likuidasi tidak tersedia</b> — ${esc2(Q.lqErr || (Q.lq && Q.lq.msg) || 'simbol ini tidak ada di Binance Futures / diblokir jaringan')}. <button class="btn ghost" id="qdLqRetry" style="padding:3px 9px;font-size:10.5px">Coba lagi</button>`;
  else { const L = Q.lq, ago = Math.round((Date.now() - L.t) / 1000); msg = `Pembaruan ${ago} dtk lalu (tiap 60 dtk)${L.proxy ? ' · <b style="color:var(--amber)">OI historis tidak tersedia → memakai proksi volume (kurang akurat)</b>' : ''}${L.noTr ? ' · <b style="color:var(--amber)">rasio top trader tidak tersedia → garis whale mati</b>' : ''}`; }
  setH('qdLqSt', msg); { const el = $('qdLqSt'); if (el) el.title = el.textContent; }
  if (lqOk()) { drawLqMap(); setH('qdLqSum', lqSumHTML()); } else { const el = $('qdLqCv'); if (el) { const c = el.getContext('2d'); c && c.clearRect(0, 0, el.width, el.height); } setH('qdLqSum', ''); }
}
(function lqBind() {
  const win = $('qdLqWin'), rng = $('qdLqRng'), con = $('qdLqCon'), wh = $('qdLqWh'), ref = $('qdLqRef'), box = $('qdLqBox'), bas = $('qdLqBasis'), tg = $('qdLqTg'), body = $('qdLq'); if (!win) return;
  const syncWin = () => win.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === Q.lqWin)), syncOpen = () => { body.hidden = !Q.lqOpen; tg.textContent = Q.lqOpen ? 'Sembunyikan ▴' : 'Tampilkan ▾'; tg.setAttribute('aria-expanded', String(Q.lqOpen)); };
  syncWin(); syncOpen();
  tg.onclick = () => { Q.lqOpen = !Q.lqOpen; LSS('qd_lqopen', Q.lqOpen); syncOpen(); Q.lqImg = null; if (Q.lqOpen) { lqTick(); paintLq(); } };
  win.onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.v === Q.lqWin) return; Q.lqWin = b.dataset.v; LSS('qd_lqwin', Q.lqWin); syncWin(); Q.lq = null; Q.lqImg = null; Q.lqT = 0; Q.lqErr = ''; lqLoad(); paintLq(); };
  rng.value = Q.lqRng; rng.onchange = e => { Q.lqRng = +e.target.value; LSS('qd_lqrng', Q.lqRng); Q.lqImg = null; paintLq(); };
  con.value = Q.lqCon; con.oninput = e => { Q.lqCon = +e.target.value; LSS('qd_lqcon', Q.lqCon); Q.lqImg = null; drawLqMap(); };
  bas.value = Q.whBasis; bas.onchange = e => { Q.whBasis = e.target.value === 'run' ? 'run' : 'win'; LSS('qd_whbasis', Q.whBasis); Q.lqRun = null; Q.lqT = 0; Q.lqErr = ''; lqLoad(); paintLq(); Q.dirty = true; };
  wh.checked = Q.fxWh; wh.onchange = e => setFlag('fxWh', e.target.checked);
  ref.onclick = () => { Q.lqT = 0; Q.lqErr = ''; Q.lqImg = null; Q.lqRun = null; lqLoad(); paintLq(); };
  $('qdLqSt').addEventListener('click', e => { if (e.target.id === 'qdLqRetry') { Q.lqT = 0; Q.lqErr = ''; lqLoad(); paintLq(); } });
  box.addEventListener('pointermove', e => { const r = box.getBoundingClientRect(); Q.lqMy = e.clientY - r.top; if (lqOk()) drawLqMap(); });
  box.addEventListener('pointerleave', () => { Q.lqMy = null; const hv = $('qdLqHv'); if (hv) hv.textContent = ''; if (lqOk()) drawLqMap(); });
})();

/* ===== Preset model entry: iFVG / FVG (sweep liquidity → MSS/CHoCH → FVG/iFVG + Fibonacci) ===== */
Q.fv = null; Q.preSaved = LSG('qd_presaved', null);
const fvOn = () => !!(CFG.preset && CFG.preset() === 'fvg');
const fvSet = () => Object.assign({ n: 60, minFvg: .25, brk: 3, entry: 'ce', fib: true, auto: true }, CFG.fvSet ? CFG.fvSet() : {});
const FV_PRE = ['optZ', 'optMid', 'optMed', 'optBrk', 'fxLiq', 'fxPd', 'fxPlan'];
function applyPreset(p, auto) {
  const hide = p === 'fvg' && auto !== false;
  if (hide) { if (!Q.preSaved) { Q.preSaved = {}; FV_PRE.forEach(k => { Q.preSaved[k] = !!Q[k]; }); LSS('qd_presaved', Q.preSaved); } FV_PRE.forEach(k => { if (Q[k]) setFlag(k, false); }); }
  else if (Q.preSaved) { const s = Q.preSaved; Q.preSaved = null; LSS('qd_presaved', null); FV_PRE.forEach(k => { if (k in s && !!Q[k] !== !!s[k]) setFlag(k, !!s[k]); }); }
  Q.dirty = true; fvUpdate(); render();
}
function fvUpdate() { try { Q.fvFull = fvCalc(); } catch (e) { console.error('qdom fv', e); Q.fvFull = null; } Q.fv = fvOn() ? Q.fvFull : null; Q.dirty = true; }

function fvCalc() {
  const P = fvSet(), A = Q.atr, c = Q.c.slice(0, -1), n = c.length; if (!A || n < 25) return null;
  const N = clamp(Math.round(+P.n) || 60, 20, 100), i0 = Math.max(0, n - N), px = Q.px || c[n - 1].c, tol = (Q.eqTol || .15) * A, buf = (Q.plBuf != null ? Q.plBuf : .15) * A, B = clamp(Math.round(+P.brk) || 3, 2, 8), minG = P.minFvg * A;
  const piv = L => { const H = [], Lw = []; for (let i = Math.max(L, i0 - 12); i <= n - 1 - L; i++) { let ph = true, pl = true; for (let j = 1; j <= L && (ph || pl); j++) { if (!(c[i].h > c[i - j].h && c[i].h >= c[i + j].h)) ph = false; if (!(c[i].l < c[i - j].l && c[i].l <= c[i + j].l)) pl = false; } if (ph) H.push({ i, p: c[i].h }); if (pl) Lw.push({ i, p: c[i].l }); } return { H, L: Lw }; };
  const mn = piv(2), mj = piv(5);
  const brkH = x => { for (let k = x.i + 1; k < n; k++) if (c[k].h > x.p) return k; return -1; }, brkL = x => { for (let k = x.i + 1; k < n; k++) if (c[k].l < x.p) return k; return -1; };
  const maxH = (a, b) => { let m = -Infinity; for (let i = Math.max(0, a); i <= b; i++) if (c[i].h > m) m = c[i].h; return m; }, minL = (a, b) => { let m = Infinity; for (let i = Math.max(0, a); i <= b; i++) if (c[i].l < m) m = c[i].l; return m; };
  const HI = mn.H.map(x => ({ ...x, big: mj.H.some(y => y.i === x.i), ext: x.p >= maxH(i0, x.i) - 1e-9, eq: mn.H.some(y => y !== x && Math.abs(y.p - x.p) <= tol), brk: brkH(x) }));
  const LO = mn.L.map(x => ({ ...x, big: mj.L.some(y => y.i === x.i), ext: x.p <= minL(i0, x.i) + 1e-9, eq: mn.L.some(y => y !== x && Math.abs(y.p - x.p) <= tol), brk: brkL(x) }));
  // ---- 1. sapuan likuiditas: wick menembus swing lalu candle yang sama menutup kembali ----
  const sweeps = [];
  HI.forEach(x => { const k = x.brk; if (k < i0 || k < 0 || x.i < i0 - 12) return; if (c[k].c < x.p) sweeps.push({ side: 'BSL', D: false, k, p: x.p, pi: x.i, ext: c[k].h, kind: x.big || x.ext ? 'HRL' : 'LRL', eq: x.eq }); });
  LO.forEach(x => { const k = x.brk; if (k < i0 || k < 0 || x.i < i0 - 12) return; if (c[k].c > x.p) sweeps.push({ side: 'SSL', D: true, k, p: x.p, pi: x.i, ext: c[k].l, kind: x.big || x.ext ? 'HRL' : 'LRL', eq: x.eq }); });
  const uniq = {}; sweeps.forEach(s => { const key = s.k + s.side, o = uniq[key]; if (!o || (s.kind === 'HRL' && o.kind !== 'HRL') || (s.kind === o.kind && (s.D ? s.p < o.p : s.p > o.p))) uniq[key] = s; });
  // ---- FVG (3 candle) ----
  const gaps = D => { const out = []; for (let i = Math.max(1, i0 - 5); i <= n - 2; i++) { const a = c[i - 1], b = c[i + 1]; if (D) { if (b.l > a.h && b.l - a.h >= minG) out.push({ i, top: b.l, bot: a.h, D: true }); } else if (a.l > b.h && a.l - b.h >= minG) out.push({ i, top: a.l, bot: b.h, D: false }); } return out.map(g => ({ ...g, ce: (g.top + g.bot) / 2, size: g.top - g.bot })); };
  const bull = gaps(true), bear = gaps(false);
  const avgV = (a, b) => { let s = 0, m = 0; for (let i = Math.max(0, a); i < b; i++) { s += c[i].v; m++; } return m ? s / m : 0; };
  const trend = sigTrend();
  const build = sw => {
    const D = sw.D, k = sw.k, want = D ? 1 : -1, age = n - 1 - k, ext = sw.ext, A_ = A;
    // ---- 2. MSS / CHoCH: close menembus pivot lawan terakhir sebelum sapuan ----
    const refs = (D ? mn.H : mn.L).filter(x => x.i < k && x.i >= k - 30); let ref = refs.length ? refs[refs.length - 1] : null;
    if (!ref) { let bi = -1, bp = D ? -Infinity : Infinity; for (let j = Math.max(0, k - 6); j < k; j++) if (D ? c[j].h > bp : c[j].l < bp) { bp = D ? c[j].h : c[j].l; bi = j; } if (bi < 0) return null; ref = { i: bi, p: bp }; }
    let mi = -1; for (let j = k; j <= Math.min(n - 1, k + 25); j++) if (D ? c[j].c > ref.p : c[j].c < ref.p) { mi = j; break; }
    const body = mi >= 0 ? Math.abs(c[mi].c - c[mi].o) : 0, disp = mi >= 0 && (body >= .9 * A_ || c[mi].h - c[mi].l >= 1.4 * A_), mss = mi >= 0 ? { i: mi, ref, type: disp ? 'MSS' : 'CHoCH' } : null;
    // ---- leg & Fibonacci ----
    const legLow = minL(k, n - 1), legHigh = maxH(k, n - 1); let lo_ = D ? Math.min(legLow, ext) : legLow, hi_ = D ? legHigh : Math.max(legHigh, ext);
    const R = hi_ - lo_; if (!(R >= A_)) return null;
    const retr = p => D ? (hi_ - p) / R : (p - lo_) / R, atLvl = r => D ? hi_ - r * R : lo_ + r * R;
    const ote = D ? [atLvl(.79), atLvl(.618)] : [atLvl(.618), atLvl(.79)];
    const fib = { D, lo: lo_, hi: hi_, R, ote, lv: [.5, .618, .705, .786].map(r => ({ r, p: atLvl(r) })) };
    const ovl = g => Math.max(0, Math.min(g.top, ote[1]) - Math.max(g.bot, ote[0])) / g.size;
    // ---- invalid / selesai ----
    const post = mi >= 0 ? (D ? minL(mi + 1 > n - 1 ? n - 1 : mi + 1, n - 1) : maxH(mi + 1 > n - 1 ? n - 1 : mi + 1, n - 1)) : null;
    const slBreak = D ? (px < ext - .05 * A_ || (mi >= 0 && mi + 1 <= n - 1 && post < ext - .05 * A_)) : (px > ext + .05 * A_ || (mi >= 0 && mi + 1 <= n - 1 && post > ext + .05 * A_));
    // ---- 3. FVG entry (standar) dan iFVG (inversi) ----
    const cands = [];
    (D ? bull : bear).filter(g => g.i - 1 >= k).forEach(g => {
      let through = false, deep = 0; for (let x = g.i + 2; x < n; x++) { if (D ? c[x].c < g.bot : c[x].c > g.top) { through = true; break; } deep = Math.max(deep, D ? g.top - c[x].l : c[x].h - g.bot); }
      if (through || (D ? px < g.bot : px > g.top)) return; const fill = clamp(deep / g.size, 0, 1);
      cands.push({ ...g, model: 'FVG', fill, ovl: ovl(g), cr: retr(g.ce), inv: null });
    });
    (D ? bear : bull).forEach(g => {
      if (g.i + 2 > n - 1) return; for (let x = g.i + 2; x < k; x++) if (D ? c[x].c > g.top : c[x].c < g.bot) return;      // sudah terinversi sebelum sapuan
      let m = -1, full = false; for (let x = Math.max(k, g.i + 2); x < n; x++) { const cl = c[x].c; if (!(D ? cl > g.bot : cl < g.top)) continue; let hb = D ? -Infinity : Infinity; for (let y = x - B; y < x; y++) { if (y < 0) continue; hb = D ? Math.max(hb, c[y].h) : Math.min(hb, c[y].l); } if (D ? cl > hb : cl < hb) { m = x; full = D ? cl > g.top : cl < g.bot; break; } }
      if (m < 0) return; for (let x = m + 1; x < n; x++) if (D ? c[x].c < g.bot : c[x].c > g.top) return;           // zona gagal bertahan
      if (D ? px < g.bot : px > g.top) return; let deep = 0; for (let x = m + 1; x < n; x++) deep = Math.max(deep, D ? g.top - c[x].l : c[x].h - g.bot);
      cands.push({ ...g, D, model: 'iFVG', inv: full ? 'full' : 'part', mi: m, fill: clamp(deep / g.size, 0, 1), ovl: ovl(g), cr: retr(g.ce) });
    });
    const cs = g => (g.ovl > 0 ? 2 + g.ovl : 0) + (g.cr >= .5 ? 1 : 0) + (g.model === 'iFVG' ? (g.inv === 'full' ? 2 : 1) : 0) + (g.size >= .5 * A_ ? 1 : 0) - g.fill * .5 + g.i * 1e-4;
    const IFR = 3, fresh = cands.filter(g => g.model === 'iFVG' && g.mi >= n - IFR), std = cands.filter(g => g.model === 'FVG'), poolE = fresh.length ? fresh : (std.length ? std : cands);
    poolE.sort((a, b) => cs(b) - cs(a)); const ef = poolE[0] || null, isI = !!ef && ef.model === 'iFVG', iAge = isI ? n - 1 - ef.mi : null;
    const structOk = !!mss || !!(ef && ef.model === 'iFVG');
    // ---- target likuiditas swing (SSL/BSL belum tersapu) ----
    const entry = ef ? (isI ? c[ef.mi].c : (P.entry === 'edge' ? (D ? ef.top : ef.bot) : ef.ce)) : (structOk ? atLvl(.705) : px);
    let sl = D ? lo_ - buf : hi_ + buf; if (isI) { const zs = D ? ef.bot - buf : ef.top + buf; if (Math.abs(entry - zs) >= .6 * A_) sl = zs; }
    const risk = Math.abs(entry - sl);
    const pool = (D ? HI : LO).filter(x => x.brk < 0 && (D ? x.p > entry : x.p < entry)).sort((a, b) => D ? a.p - b.p : b.p - a.p);
    const tg = []; pool.forEach(x => { if (tg.length < 2 && Math.abs(x.p - entry) >= (tg.length ? 1.3 : 1) * risk) tg.push({ p: x.p, i: x.i, label: `${D ? 'BSL' : 'SSL'} swing${x.big || x.ext ? ' (HRL)' : x.eq ? ' (EQ)' : ' (LRL)'}`, kind: x.big || x.ext ? 'HRL' : 'LRL' }); });
    let fallback = false; if (!tg.length && risk > 0) { fallback = true; tg.push({ p: entry + want * 2 * risk, i: n - 1, label: '2R (tidak ada swing target)', kind: 'none' }); }
    const tps = tg.map(t => ({ ...t, r: risk > 0 ? Math.abs(t.p - entry) / risk : 0 })); const rr = tps[0] ? tps[0].r : 0;
    // ---- hambatan di jalur ke target: LRLR vs HRLR ----
    let obst = 0; if (tps[0] && ef) { const a = Math.min(entry, tps[0].p), b = Math.max(entry, tps[0].p); (D ? bear : bull).forEach(g => { if (g.top > a && g.bot < b && g.i > k) obst++; }); (D ? HI : LO).forEach(x => { if (x.brk < 0 && x.p > a && x.p < b && x.p !== tps[0].p) obst++; }); }
    const legBr = (() => { let s = 0, m = 0; for (let x = k; x < n; x++) { const rg = c[x].h - c[x].l; if (rg > 0) { s += Math.abs(c[x].c - c[x].o) / rg; m++; } } return m ? s / m : 0; })();
    const run = obst <= 1 && legBr >= .45 ? 'LRLR' : 'HRLR';
    // ---- state ----
    const done = tps[0] && (D ? px >= tps[0].p : px <= tps[0].p), dist = ef ? (D ? (px > ef.top ? px - ef.top : px < ef.bot ? ef.bot - px : 0) : (px < ef.bot ? ef.bot - px : px > ef.top ? px - ef.top : 0)) : null;
    const slHit = D ? px <= sl : px >= sl, chase = isI ? Math.abs(px - entry) : 0;
    let state = slBreak || slHit ? 'invalid' : done ? 'done' : !structOk ? 'sweep' : !ef ? 'mss' : isI ? (iAge <= IFR - 1 && chase <= .8 * A_ ? 'trigger' : 'late') : dist <= .3 * A_ ? 'zone' : 'wait';
    // ---- skor ----
    const R_ = [], add = (key, l, max, p, st, txt, need) => R_.push({ k: key, l, max, pts: clamp(p, 0, max), st, txt, need: need || '' });
    const sv = c[k].v, av = avgV(k - 20, k), volOk = av > 0 && sv / av >= Math.max(1.3, (Q.volTh || 2) * .7);
    add('sweep', 'Liquidity sweep', 20, (sw.kind === 'HRL' ? 20 : 13) + (sw.eq ? 3 : 0), sw.kind === 'HRL' ? 'ok' : 'warn', `${sw.side} di ${f2(sw.p)} disapu ${age} candle lalu — wick ${f2(ext)} lalu menutup kembali (${sw.kind === 'HRL' ? 'HRL: swing mayor/ekstrem' : 'LRL: swing minor'}${sw.eq ? ' · EQ ' + (D ? 'EQL' : 'EQH') : ''}) · vol ${av > 0 ? (sv / av).toFixed(1) + '×' : '—'}`, '');
    if (tps[0]) add('target', 'Target likuiditas', 10, fallback ? 3 : rr >= 2 ? 10 : rr >= 1.5 ? 7 : 4, fallback ? 'warn' : rr >= 2 ? 'ok' : 'warn', fallback ? 'Tidak ada swing belum-tersapu di arah target — memakai 2R' : `TP1 ${tps[0].label} ${f2(tps[0].p)} (${rr.toFixed(1)}R)${tps[1] ? ' · TP2 ' + tps[1].label + ' ' + f2(tps[1].p) + ' (' + tps[1].r.toFixed(1) + 'R)' : ''}`, `RR ke target baru ${rr.toFixed(1)}R`);
    else add('target', 'Target likuiditas', 10, 0, 'na', 'Belum ada entry sehingga target belum dihitung', '');
    add('mss', 'MSS / CHoCH', 18, mss ? (mss.type === 'MSS' ? 18 : 11) : (ef && ef.model === 'iFVG' ? 14 : 0), mss ? (mss.type === 'MSS' ? 'ok' : 'warn') : (ef && ef.model === 'iFVG' ? 'ok' : 'bad'),
      mss ? `${mss.type} ${D ? 'naik' : 'turun'}: close ${f2(c[mss.i].c)} menembus ${D ? 'swing high' : 'swing low'} ${f2(ref.p)} ${mss.i - k} candle setelah sapuan${disp ? ' dengan displacement' : ' (tanpa displacement kuat)'}` : (ef && ef.model === 'iFVG' ? 'Struktur dikonfirmasi oleh inversi iFVG' : `Belum ada close yang menembus ${D ? 'swing high' : 'swing low'} ${f2(ref.p)}`), `Tunggu close ${D ? 'di atas' : 'di bawah'} ${f2(ref.p)} (MSS/CHoCH)`);
    if (ef) add('fvg', ef.model === 'iFVG' ? 'iFVG entry' : 'FVG entry', 18, 10 + (ef.size >= .5 * A_ ? 4 : 0) + (ef.fill <= .5 ? 4 : 0), ef.fill <= .5 ? 'ok' : 'warn', `${ef.model} ${D ? 'bullish' : 'bearish'} ${f2(ef.bot)}–${f2(ef.top)} (CE ${f2(ef.ce)}, ${(ef.size / A_).toFixed(2)} ATR) · ${ef.model === 'iFVG' ? 'FVG ' + (D ? 'bearish' : 'bullish') + ' TERINVERSI — entry langsung di close ' + f2(entry) + ' (tanpa retest), SL ' + f2(sl) : 'terisi ' + (ef.fill * 100).toFixed(0) + '% — entry di retest zona'}`, 'Belum ada FVG belum-termitigasi di arah setup');
    else add('fvg', 'FVG entry', 18, 0, 'bad', 'Belum ada FVG searah yang belum termitigasi setelah sapuan', `Tunggu FVG ${D ? 'bullish' : 'bearish'} (min ${P.minFvg} ATR)`);
    if (ef && ef.model === 'iFVG') add('ifvg', 'Inversi iFVG', 10, ef.inv === 'full' ? 10 : 6, ef.inv === 'full' ? 'ok' : 'warn', `Close body ${ef.inv === 'full' ? (D ? 'di atas' : 'di bawah') + ' seluruh zona' : 'masuk ke dalam zona'} lalu menembus high/low ${B} candle sebelumnya · ${iAge === 0 ? 'BARU terbentuk di candle yang baru close' : iAge + ' candle lalu'} (candle ke-${ef.mi - k} setelah sapuan)${state === 'late' ? ' · KEDALUWARSA / harga sudah menjauh' : ''}`, '');
    else add('ifvg', 'Inversi iFVG', 10, 0, 'na', 'Tidak ada inversi iFVG — memakai FVG standar (opsional)', '');
    if (ef) { const ok = ef.ovl >= .5 ? 12 : ef.ovl > 0 ? 9 : ef.cr >= .5 && ef.cr <= .9 ? 6 : ef.cr >= .5 ? 4 : 0; add('fib', 'Fibonacci', 12, ok, ef.ovl > 0 ? 'ok' : ef.cr >= .5 ? 'warn' : 'bad', `CE zona di retracement ${(ef.cr * 100).toFixed(1)}% dari leg ${f2(lo_)}→${f2(hi_)} · ${ef.ovl > 0 ? 'bertumpuk OTE 61,8–78,6% (' + (ef.ovl * 100).toFixed(0) + '% FVG)' : ef.cr >= .5 ? (D ? 'area discount' : 'area premium') + ', di luar OTE' : (D ? 'area premium' : 'area discount') + ' — kurang ideal'}`, `Fibo: zona belum di OTE / ${D ? 'discount' : 'premium'}`); }
    else add('fib', 'Fibonacci', 12, 0, 'na', `OTE ${f2(ote[0])}–${f2(ote[1])} (menunggu FVG)`, '');
    add('path', 'Jalur ke target', 6, run === 'LRLR' ? 6 : obst <= 2 ? 3 : 0, run === 'LRLR' ? 'ok' : 'warn', ef && tps[0] ? `${run === 'LRLR' ? 'LRLR — jalur rendah hambatan' : 'HRLR — jalur tinggi hambatan'}: ${obst} hambatan (FVG lawan / swing) menuju TP1, kualitas candle leg ${(legBr * 100).toFixed(0)}%` : 'Menunggu entry', 'Jalur ke target banyak hambatan (HRLR)');
    const tAl = trend.ema === want || trend.st === want, tCt = trend.ema === -want && trend.st === -want, fol = Q.mode === 'follow' && Q.dir ? (Q.dir === (D ? 'buy' : 'sell')) : null;
    add('trend', 'Tren & volume sapuan', 6, (fol === true || (fol == null && tAl) ? 3 : 0) + (volOk ? 3 : 0), (fol === false || tCt) ? 'bad' : (fol === true || tAl) ? 'ok' : 'warn', `${fol != null ? 'Follow ' + (Q.dir === 'buy' ? 'BUY' : 'SELL') + (fol ? ' searah' : ' BERLAWANAN') : [trend.emaTxt, trend.stTxt].filter(Boolean).join(' · ') || 'tren belum jelas'} · volume sapuan ${volOk ? 'tinggi' : 'biasa'}`, 'Tren belum searah / volume sapuan biasa');
    const app = R_.filter(r => r.st !== 'na'), mx = app.reduce((s, r) => s + r.max, 0), score = Math.round(clamp(app.reduce((s, r) => s + r.pts, 0) / mx * 100, 0, 100));
    const flags = []; if (fallback) flags.push({ st: 'warn', block: false, txt: 'Tidak ada swing SSL/BSL belum-tersapu sebagai target — TP memakai 2R.' }); if (tps[0] && rr < Q.plRR) flags.push({ st: 'warn', block: true, txt: `RR TP1 ${rr.toFixed(1)}R < minimum ${Q.plRR}R.` }); if (fol === false) flags.push({ st: 'warn', block: false, txt: `Setup ${D ? 'BUY' : 'SELL'} berlawanan dengan arah Follow ${Q.dir === 'buy' ? 'BUY' : 'SELL'}.` });
    const aPlus = score >= 80 && ef && ef.ovl > 0 && rr >= 2 && ((mss && mss.type === 'MSS') || (ef.model === 'iFVG' && ef.inv === 'full'));
    const grade = aPlus ? 'A+' : (structOk && ef && score >= 60 && (!tps[0] || rr >= (Q.plRR || 1.5))) ? 'MEDIUM' : 'HIGH';
    return { D, side: D ? 'BUY' : 'SELL', k, age, sw, mss, ref, ef, isI, iAge, chase, prov: !ef, grade, fib, entry, sl, risk, tps, rr, run, obst, state, score, rows: R_, flags, aPlus: !!aPlus, structOk, key: (D ? 'B' : 'S') + (ef ? ef.model : 'x') + k, dist, model: ef ? ef.model : 'FVG' };
  };
  const all = Object.values(uniq).map(build).filter(Boolean), alive = all.filter(s => s.state !== 'invalid' && s.state !== 'done');
  const pr = { trigger: 4, zone: 3, wait: 2, mss: 1, late: .5, sweep: 0 }; alive.sort((a, b) => (pr[b.state] - pr[a.state]) || (b.score - a.score) || (b.k - a.k));
  const fol = Q.mode === 'follow' && (Q.dir === 'buy' || Q.dir === 'sell'), pick = fol ? alive.filter(s => s.D === (Q.dir === 'buy')) : alive, show = []; [true, false].forEach(d => { const s = pick.find(x => x.D === d); if (s) show.push(s); });
  const best = [...pick][0] || null;
  const open = { H: HI.filter(x => x.brk < 0 && x.p > px).sort((a, b) => a.p - b.p)[0] || null, L: LO.filter(x => x.brk < 0 && x.p < px).sort((a, b) => b.p - a.p)[0] || null };
  return { t: Date.now(), n: N, nCand: n, tf: Q.tf, all, sweeps: Object.values(uniq).length, alive, show, best, dead: all.length - alive.length, open, fol, P };
}
function fvExtent() { const arr = (fvOn() && Q.fv ? Q.fv.show : []).slice(); if (Q.fvPinS) arr.push(Q.fvPinS); if (!arr.length) return null; let lo = Infinity, hi = -Infinity; arr.forEach(s => { [s.sl, s.entry, s.tps[0] && s.tps[0].p, s.ef && s.ef.top, s.ef && s.ef.bot].forEach(v => { if (v == null || !isFinite(v)) return; lo = Math.min(lo, v); hi = Math.max(hi, v); }); }); return isFinite(lo) ? { lo, hi } : null; }

/* ---------- gambar di chart utama ---------- */
function drawFv(c, g) {
  const F = Q.fv, arr = (fvOn() && F ? F.show : []).slice(); if (Q.fvPinS && !arr.some(x => x.key === Q.fvPinS.key)) arr.push(Q.fvPinS); if (!arr.length) return; const P = fvSet(), { X, Y, aw, lo, hi, cw, tag } = g, cx = i => Math.max(0, X(i) + cw / 2), vis = p => p >= lo - 1e-9 && p <= hi + 1e-9;
  const lbl = (txt, x, y, col, al) => { c.font = '700 9.5px sans-serif'; const w = c.measureText(txt).width + 6, xx = al === 'r' ? x - w : al === 'c' ? x - w / 2 : x; c.fillStyle = 'rgba(5,10,24,.85)'; c.fillRect(xx, y - 9, w, 12); c.fillStyle = col; c.textAlign = 'left'; c.fillText(txt, xx + 3, y); };
  const hl = (x1, x2, y, col, dash, w) => { c.strokeStyle = col; c.lineWidth = w || 1; c.setLineDash(dash || []); c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); c.stroke(); c.setLineDash([]); };
  arr.forEach(s => {
    c.globalAlpha = ['late', 'invalid', 'done'].includes(s.state) ? .5 : 1; const col = s.D ? '#2df5a3' : '#ff4b6e', gold = '#ffc94a', ef = s.ef, xs = cx(s.k);
    // Fibonacci leg + OTE
    if (P.fib && s.fib) { const f = s.fib, x0 = Math.max(0, X(s.k)); if (vis(f.ote[0]) || vis(f.ote[1])) { const y1 = Y(Math.min(hi, f.ote[1])), y2 = Y(Math.max(lo, f.ote[0])); c.fillStyle = 'rgba(53,224,255,.08)'; c.fillRect(x0, y1, aw - x0, Math.max(1, y2 - y1)); }
      f.lv.forEach(v => { if (!vis(v.p)) return; hl(x0, aw, Y(v.p), 'rgba(53,224,255,.38)', [2, 3], 1); lbl(v.r === .5 ? 'EQ .5' : String(v.r), aw - 2, Y(v.p) - 2, 'rgba(124,232,255,.9)', 'r'); }); }
    // garis sapuan: dari swing ke candle sapu + penanda
    if (vis(s.sw.p)) { hl(cx(s.sw.pi), xs, Y(s.sw.p), gold, [4, 3], 1.2); }
    { const y = Y(s.sw.ext); c.fillStyle = gold; c.beginPath(); c.arc(xs, y, 3.2, 0, 6.3); c.fill(); lbl(`${s.sw.side} grab · ${s.sw.kind}`, xs + 6, y + (s.D ? 14 : -4), gold, 'l'); }
    // MSS / CHoCH
    if (s.mss && s.ref) { const y = Y(s.ref.p); if (vis(s.ref.p)) { hl(cx(s.ref.i), cx(s.mss.i), y, '#7ce8ff', [], 1.4); lbl(s.mss.type, (cx(s.ref.i) + cx(s.mss.i)) / 2, y + (s.D ? -4 : 13), '#7ce8ff', 'c'); } }
    // target
    s.tps.forEach((t, i) => { if (!vis(t.p)) return; const y = Y(t.p); hl(cx(t.i), aw, y, i ? 'rgba(45,245,163,.55)' : '#2df5a3', [6, 3], 1.2); tag(`TP${i + 1} ★ ${t.label} ${f2(t.p)} · ${t.r.toFixed(1)}R`, y - 3, '#2df5a3', true, true); });
    // zona entry (FVG / iFVG)
    if (ef) { const y1 = Y(ef.top), y2 = Y(ef.bot), h = Math.max(3, y2 - y1), x0 = Math.max(0, X(ef.i - 1)), inv = ef.model === 'iFVG', ac = s.aPlus ? gold : (inv ? '#ff9f43' : col);
      c.fillStyle = s.D ? 'rgba(45,245,163,.15)' : 'rgba(255,75,110,.15)'; c.fillRect(x0, y1, aw - x0, h); c.strokeStyle = ac; c.lineWidth = s.aPlus ? 1.8 : 1.2; c.setLineDash(inv ? [2, 2] : [5, 3]); c.strokeRect(x0 + .5, y1 + .5, aw - x0 - 1, h - 1); c.setLineDash([]);
      const yc = Y(ef.ce); hl(x0, aw, yc, ac, [1, 3], 1); lbl(`${ef.model} ${s.side} · ${s.aPlus ? 'A+' : 'MEDIUM'} · ${s.score}${s.state === 'trigger' ? ' · ENTRY SEKARANG' : s.state === 'late' ? ' · KEDALUWARSA' : s.state === 'invalid' ? ' · INVALID (SL kena)' : s.state === 'done' ? ' · TP1 TERCAPAI' : ''}`, x0 + 4, y1 + 11, ac, 'l');
      if (inv) { const mx = cx(ef.mi), my = Y(s.entry); c.strokeStyle = gold; c.lineWidth = 1.6; c.beginPath(); c.arc(mx, my, 5, 0, 6.3); c.stroke(); lbl('iFVG ✓', mx + 8, my - 6, gold, 'l'); } }
    // entry & SL
    if (ef || s.state === 'mss') { if (vis(s.entry)) { const y = Y(s.entry); hl(Math.max(0, X(ef ? ef.i - 1 : s.k)), aw, y, col, [], 1.4); tag(`ENTRY ${f2(s.entry)}${ef ? '' : (s.structOk ? ' · limit OTE' : ' · early')} · ${s.grade}`, y - 3, col, true, true); } }
    if (vis(s.sl)) { const y = Y(s.sl); hl(Math.max(0, X(s.k)), aw, y, '#ff4b6e', [3, 3], 1.1); tag(`SL ${f2(s.sl)}`, y + 11, '#ff4b6e', true, true); }
    c.globalAlpha = 1;
  });
  { const t = `${arr.some(s => s.ef && s.ef.model === 'iFVG') ? 'iFVG/FVG' : 'FVG'} · ${Q.tf} · lookback ${(F || Q.fvFull || { n: fvSet().n }).n}${Q.fvPinS && !(fvOn() && F && F.show.length) ? ' · hasil pencarian' : ''}`; c.font = '700 10px sans-serif'; const w = c.measureText(t).width + 12; c.fillStyle = 'rgba(255,201,74,.14)'; c.fillRect(aw - w - 4, 4, w, 16); c.fillStyle = '#ffc94a'; c.textAlign = 'left'; c.fillText(t, aw - w + 2, 16); }
}

/* ---------- rencana trade & sinyal untuk preset FVG ---------- */
function planFv(s) {
  const D = s.D, A = Q.atr, entry = s.entry, sl = s.sl, risk = Math.abs(entry - sl); if (!(risk > 0)) return null;
  const tps = s.tps.map(t => ({ label: t.label, p: t.p, r: Math.abs(t.p - entry) / risk })), mg = mgInfo(), bal = +Q.plBal > 0 ? +Q.plBal : mg.balance, lossPerLot = risk * Q.lot, warn = [], notes = [];
  let lots = 0, riskUsd = 0; if (bal > 0) { riskUsd = bal * Q.plRisk / 100; lots = Math.floor(riskUsd / lossPerLot * 100 + 1e-9) / 100; } else warn.push('Balance belum tersedia — isi “Balance manual” atau tunggu data EA.');
  let fin = lots, mgS = null; if (isGold() && mg.ok) { const nu = mg.used + lots * mg.perLot; mgS = { status: nu > mg.limit ? 'violation' : nu > mg.safeLimit ? 'warn' : 'ok', newUsed: nu }; if (lots > mg.addSafe) { fin = mg.addSafe; notes.push(`Lot dibatasi Margin Rule Guard: ${lots.toFixed(2)} → ${fin.toFixed(2)}`); } }
  const ract = fin * lossPerLot; return { zkey: s.key, side: s.side, D, entry, sl, risk, tps, bal, lots, fin, riskUsd, ract, rpct: bal > 0 ? ract / bal * 100 : 0, mg, mgS, warn, notes, lossPerLot, src: 'fv', entryTxt: !s.ef ? (s.structOk ? 'entry limit di retracement 70,5% leg (FVG belum terbentuk) · SL di luar ekstrem sapuan' : 'entry market early setelah sapuan (belum ada MSS) — HIGH RISK · SL di luar ekstrem sapuan') : s.isI ? `entry langsung di close candle inversi iFVG (tanpa retest) · SL di luar sisi jauh zona iFVG + buffer ATR` : `entry ${fvSet().entry === 'edge' ? 'tepi' : 'CE 50%'} FVG saat retest · SL di luar ekstrem sapuan + buffer ATR` };
}
function fvText(S) { const s = S.fv, p = S.plan; if (!s || !p) return ''; return `${p.side} ${Q.sym} ${Q.tf} · ${s.ef ? s.ef.model : 'FVG'} ${s.grade === 'A+' ? 'A+' : s.grade === 'MEDIUM' ? 'MEDIUM RISK' : 'HIGH RISK'} (skor ${s.score})\nSapuan ${s.sw.side} ${f2(s.sw.p)} (${s.sw.kind}) · ${s.mss ? s.mss.type : (s.isI ? 'iFVG' : 'tanpa MSS')} · zona ${s.ef ? f2(s.ef.bot) + '–' + f2(s.ef.top) : '—'}\nEntry ${f2(p.entry)} · SL ${f2(p.sl)} (${f2(p.risk)} $)\n${p.tps.map((t, i) => `TP${i + 1} ${f2(t.p)} (${t.r.toFixed(1)}R · ${t.label})`).join('\n')}\nLot ${p.fin.toFixed(2)} · risiko ${p.rpct.toFixed(2)}% (${p.ract.toFixed(2)} USD)`; }
function sigCalcFv() {
  const now = Date.now(), px = Q.px, A = Q.atr, S = { sym: Q.sym, tf: Q.tf, px, atr: A, t: now, state: 'LOAD', side: null, score: 0, rows: [], flags: [], need: [], plan: null, zone: null, zinfo: null, pos: sigPos(), why: '', min: CFG.sigMin(), run: 0, preset: 'fvg', chips: [], fv: null };
  if (!px || !A || !Q.c.length) { S.why = 'Memuat data harga…'; return S; }
  if (Q.stale) { S.state = 'PAUSE'; S.why = `Tidak ada tick baru ${Q.sym} selama ${Math.floor((now - Q.lastTick) / 1000)} dtk — pasar kemungkinan tutup/jeda atau koneksi terputus. Sinyal dibekukan.`; return S; }
  const F = Q.fv; if (!F) { S.why = 'Menganalisis struktur (butuh ≥ 25 candle tertutup)…'; return S; }
  const s = F.best, modeTxt = F.fol ? `Follow ${Q.dir === 'buy' ? 'BUY' : 'SELL'} (${Q.dirWhy || 'tren'})` : 'Hybrid (long & short)';
  if (!s) { S.state = 'WAIT'; const o = F.open; S.why = `Belum ada sapuan likuiditas valid dalam ${F.n} candle terakhir — mode ${modeTxt}. ${o.H || o.L ? `Likuiditas terdekat: ${o.H ? 'BSL ' + f2(o.H.p) + ' (+' + ((o.H.p - px) / A).toFixed(1) + ' ATR)' : ''}${o.H && o.L ? ' · ' : ''}${o.L ? 'SSL ' + f2(o.L.p) + ' (−' + ((px - o.L.p) / A).toFixed(1) + ' ATR)' : ''}.` : ''}${F.dead ? ` (${F.dead} setup lama sudah invalid/selesai)` : ''}`; return S; }
  S.fv = s; S.side = s.side; S.model = s.model; S.rows = s.rows; S.score = s.score; S.key = s.key; S.zinfo = s.ef ? `${s.model} ${s.D ? 'bullish' : 'bearish'} ${f2(s.ef.bot)}–${f2(s.ef.top)}` : `${s.sw.side} grab ${f2(s.sw.p)} (${s.sw.kind})`; S.dA = s.dist != null ? s.dist / A : 99;
  S.chips = [`Sapuan ${s.sw.side} ${s.sw.kind}`, s.isI ? `iFVG ${s.iAge === 0 ? 'BARU' : s.iAge + ' candle lalu'} · tanpa retest` : (s.mss ? s.mss.type : 'tanpa MSS'), `Fibo ${s.ef ? (s.ef.ovl > 0 ? 'OTE ✓' : (s.ef.cr * 100).toFixed(0) + '%') : '—'}`, s.run, modeTxt];
  const Fg = S.flags; s.flags.forEach(f => Fg.push(f));
  if (Q.fxNews && Q.nws && Q.nws.active && Q.nws.act[0]) { const e = Q.nws.act[0], d = Math.round((e.t - now) / 6e4); Fg.push({ st: 'bad', block: true, txt: `Jendela berita ${e.ccy} “${e.title}” ${d > 0 ? 'dalam ' + d + ' mnt' : d === 0 ? 'sekarang' : -d + ' mnt lalu'} — volatilitas tinggi, tunggu reda.` }); }
  if (s.isI && s.state === 'trigger' && s.chase > .5 * A) Fg.push({ st: 'info', block: false, txt: `Harga sudah bergerak ${f2(s.chase)} dari close inversi (${f2(s.entry)}) — entry/SL dihitung dari close inversi.` });
  if (s.ef) { S.plan = planFv(s); const p = S.plan; if (p) { if (p.mgS && p.mgS.status === 'violation') Fg.push({ st: 'bad', block: true, txt: 'Lot rencana melanggar Margin Rule Guard — kurangi lot.' }); else if (p.mgS && p.mgS.status === 'warn') Fg.push({ st: 'warn', block: false, txt: 'Lot rencana mendekati batas Margin Rule Guard.' }); if (p.bal > 0 && p.lots < .01) Fg.push({ st: 'warn', block: false, txt: 'Risiko % terlalu kecil untuk lot minimum 0,01.' }); } }
  if (S.pos && S.pos.n) { const same = S.pos.side === s.side; Fg.push({ st: same ? 'info' : 'warn', block: false, txt: same ? `Sudah ada posisi EA searah: ${S.pos.side} ${lot3(S.pos.side === 'BUY' ? S.pos.buy : S.pos.sell)} lot (floating ${S.pos.pl >= 0 ? '+' : ''}${S.pos.pl.toFixed(2)} $) — hindari menumpuk berlebihan.` : (S.pos.side === 'BUY' || S.pos.side === 'SELL') ? `Ada posisi EA ${S.pos.side} yang BERLAWANAN dengan sinyal ${s.side}.` : 'Ada posisi EA hedge.' }); }
  if (lqOk()) { const WH = whNow(), o = s.D ? WH && WH.long : WH && WH.short; if (o && s.ef && s.ef.top >= o.p25 - .2 * A && s.ef.bot <= o.p75 + .2 * A) Fg.push({ st: 'info', block: false, txt: `Zona entry bertumpuk area entry whale ${s.D ? 'LONG' : 'SHORT'} (${f2(o.p25)}–${f2(o.p75)}).` }); }
  const blockers = Fg.filter(f => f.block), MIN = S.min, key = s.key, pv = Q.sigPrev, near = s.state === 'zone' || s.state === 'trigger';
  const holdOn = pv && pv.state === 'READY' && pv.key === key && S.score >= MIN - 8 && (s.state === 'zone' || s.state === 'trigger' || (!s.isI && s.dist != null && s.dist <= .5 * A)) && !blockers.length;
  const cand = ((S.score >= MIN && near && s.structOk && !!s.ef) || holdOn) && !blockers.length;
  Q.sigRun = cand ? (Q.sigRun && Q.sigRun.key === key ? { key, n: Q.sigRun.n + 1 } : { key, n: 1 }) : null; S.run = Q.sigRun ? Q.sigRun.n : 0; S.grade = s.aPlus ? 'A+' : 'MEDIUM';
  if (cand && (S.run >= 3 || holdOn || s.state === 'trigger')) S.state = 'READY'; else if (cand) { S.state = 'WATCH'; S.confirming = true; }
  else if (s.state === 'wait' || s.state === 'zone' || s.state === 'trigger' || s.state === 'late') S.state = 'WATCH'; else S.state = s.state === 'mss' || s.state === 'sweep' ? 'APPROACH' : 'WAIT';
  const miss = s.rows.filter(r => (r.st === 'bad' || r.st === 'warn') && r.need).sort((a, b) => (b.max - b.pts) - (a.max - a.pts)).slice(0, 4); S.need = miss.map(r => r.need); blockers.forEach(b => S.need.unshift(b.txt));
  if (s.state === 'late') S.need.unshift('iFVG sudah kedaluwarsa / harga menjauh dari close inversi — tidak dikejar, tunggu setup baru'); if (s.state === 'trigger' && S.score < MIN) S.need.unshift(`Skor ${S.score} < ${MIN} — iFVG terbentuk tapi konfluensi belum cukup`); if (s.state === 'wait' && s.ef) S.need.unshift(`Tunggu retrace ke ${s.ef.model} ${f2(s.ef.bot)}–${f2(s.ef.top)} (kini ${(s.dist / A).toFixed(2)} ATR)`);
  const okN = s.rows.filter(r => r.st === 'ok').length, valid = s.rows.filter(r => r.st !== 'na').length, stTxt = { sweep: 'sapuan terjadi, menunggu MSS/CHoCH', mss: 'struktur bergeser, menunggu FVG/iFVG', wait: 'FVG valid (sweep + MSS) — menunggu retest ke zona', zone: 'harga di zona FVG (retest)', trigger: s.iAge === 0 ? 'iFVG BARU terbentuk di candle yang baru close — entry langsung, tanpa retest' : `iFVG terbentuk ${s.iAge} candle lalu — masih segar, entry langsung`, late: 'iFVG kedaluwarsa (lebih dari 3 candle / harga sudah menjauh)' }[s.state];
  S.why = S.state === 'READY' ? `${s.model} ${s.aPlus ? 'A+' : 'MEDIUM RISK'} ${s.side}: ${okN}/${valid} faktor mendukung · skor ${S.score} (min ${MIN}) · ${stTxt}.` : S.state === 'WATCH' && S.confirming ? `Syarat terpenuhi — mengonfirmasi ${S.run}/3 dtk agar tidak sinyal palsu sesaat…` : `${s.side} ${s.model}: ${stTxt} · skor ${S.score} (siap bila ≥ ${MIN}) · ${s.run}.`;
  return S;
}

/* ===== Cari setup manual (BUY / SELL) + Scalping agresif TF 1m ===== */
Q.sres = { open: false, dir: 'BUY', grade: 'all' }; Q.fvPin = null; Q.fvPinS = null; Q.fvFull = Q.fvFull || null;
Q.scalp = LSG('qd_scalp', false) === true; Q.scalpPrev = LSG('qd_scalpprev', '15m');
const SGRD = { 'A+': 'A+', MEDIUM: 'MEDIUM', HIGH: 'HIGH RISK' }, SRK = { 'A+': 0, MEDIUM: 1, HIGH: 2 }, SPR = { trigger: 0, zone: 1, wait: 2, mss: 3, sweep: 4, late: 5 };
const STX = { trigger: 'iFVG INSTAN — entry langsung', zone: 'harga di zona retest', wait: 'menunggu retest ke zona', mss: 'menunggu FVG (entry limit OTE)', sweep: 'early entry setelah sapuan (belum MSS)', late: 'iFVG kedaluwarsa' };
const eh = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function srchList(dir) { const F = Q.fvFull; if (!F) return []; const D = dir === 'BUY'; const seen = {}; return F.alive.filter(s => s.D === D).sort((a, b) => SRK[a.grade] - SRK[b.grade] || SPR[a.state] - SPR[b.state] || b.score - a.score || b.k - a.k).filter(s => { const key = s.ef ? s.ef.model + s.ef.i : 'x' + s.k; if (seen[key]) return false; seen[key] = 1; return true; }); }
function srchCnt(dir) { const l = srchList(dir), o = { 'A+': 0, MEDIUM: 0, HIGH: 0, n: l.length }; l.forEach(s => { o[s.grade]++; }); o.best = o['A+'] ? 'A+' : o.MEDIUM ? 'MEDIUM' : o.HIGH ? 'HIGH' : null; return o; }
function srchRow(s) {
  const p = planFv(s), f = f2, tp = p && p.tps[0] ? `TP1 ${f(p.tps[0].p)} (${p.tps[0].r.toFixed(1)}R)` : 'TP —', tp2 = p && p.tps[1] ? ` · TP2 ${f(p.tps[1].p)} (${p.tps[1].r.toFixed(1)}R)` : '';
  const why = [`Sapuan ${s.sw.side} ${s.sw.kind}`, s.mss ? s.mss.type : (s.isI ? 'iFVG' : 'tanpa MSS'), s.ef ? (s.ef.ovl > 0 ? 'Fibo OTE ✓' : `Fibo ${(s.ef.cr * 100).toFixed(0)}%`) : 'tanpa FVG', s.run, `skor ${s.score}`].join(' · ');
  const miss = s.rows.filter(r => (r.st === 'bad' || r.st === 'warn') && r.need).slice(0, 2).map(r => r.need).concat(s.flags.filter(x => x.st !== 'info').map(x => x.txt)).slice(0, 3);
  const zone = s.ef ? ` · zona ${f(s.ef.bot)}–${f(s.ef.top)}` : '';
  return `<div class="qd-srr g${s.grade === 'A+' ? 'A' : s.grade === 'MEDIUM' ? 'M' : 'H'}" data-k="${s.k}" data-d="${s.D ? 1 : 0}">
    <div class="qd-srt"><span class="qd-sg">${SGRD[s.grade]}</span><b>${s.side} · ${s.ef ? s.ef.model : 'FVG'}${s.prov ? ' (awal)' : ''}</b><span class="qd-sst">${STX[s.state] || s.state}</span></div>
    <div class="qd-srp">${p ? `Entry <b>${f(p.entry)}</b> · SL <b class="neg">${f(p.sl)}</b> · <b class="pos">${tp}</b>${tp2} · lot <b>${p.bal > 0 ? p.fin.toFixed(2) : '—'}</b>` : 'Rencana belum bisa dihitung'}${zone}</div>
    <div class="qd-srw">${eh(why)}</div>${miss.length ? `<div class="qd-srm">⚠ ${miss.map(eh).join(' · ')}</div>` : ''}
    <div class="qd-sra"><button type="button" data-a="pin">${Q.fvPin && Q.fvPin.k === s.k && Q.fvPin.D === s.D ? '✓ Tergambar' : 'Gambar di chart'}</button><button type="button" data-a="copy">Salin rencana</button></div></div>`;
}
function srchPanel() {
  const box = $('qdSRes'); if (!box) return; box.hidden = !Q.sres.open; if (!Q.sres.open) return;
  const F = Q.fvFull, dir = Q.sres.dir, list = srchList(dir), cnt = srchCnt(dir), sel = Q.sres.grade, shown = sel === 'all' ? list : list.filter(s => s.grade === sel);
  let h = `<div class="qd-srh"><b>🔍 Hasil cari setup ${dir}</b><span>${Q.tf} · lookback ${F ? F.n : fvSet().n} candle · ${cnt.n} setup${Q.scalp ? ' · ⚡ scalping agresif' : ''}</span><div class="qd-sdr"><button type="button" data-dir="BUY" class="${dir === 'BUY' ? 'on' : ''}">BUY ▲</button><button type="button" data-dir="SELL" class="${dir === 'SELL' ? 'on' : ''}">SELL ▼</button></div><button type="button" data-a="close" class="qd-sx" aria-label="Tutup">✕</button></div>
  <div class="qd-srf">${[['all', 'Semua', cnt.n], ['A+', 'A+', cnt['A+']], ['MEDIUM', 'Medium risk', cnt.MEDIUM], ['HIGH', 'High risk', cnt.HIGH]].map(([v, l, n]) => `<button type="button" data-g="${v}" class="${sel === v ? 'on' : ''}">${l} <i>${n}</i></button>`).join('')}</div>`;
  if (!F) h += '<div class="qd-sub" style="padding:10px">Menunggu data candle…</div>';
  else if (!shown.length) { const o = F.open; h += `<div class="qd-srempty">Belum ada setup ${dir} ${sel === 'all' ? '' : '(' + SGRD[sel] + ') '}dalam ${F.n} candle terakhir di ${Q.tf}.<br>${o.H || o.L ? 'Likuiditas terdekat yang belum tersapu: ' + (o.H ? `BSL ${f2(o.H.p)}` : '') + (o.H && o.L ? ' · ' : '') + (o.L ? `SSL ${f2(o.L.p)}` : '') + '. ' : ''}Setup muncul setelah harga <b>sweep</b> likuiditas${dir === 'BUY' ? ' SSL (swing low)' : ' BSL (swing high)'}. Coba perbesar lookback di bar preset${Q.tf !== '1m' ? ', atau aktifkan <b>⚡ Scalping agresif</b> untuk mencari di TF 1 menit' : ''}.</div>`; }
  else h += `<div class="qd-srl">${shown.map(srchRow).join('')}</div>`;
  h += '<div class="qd-srn">A+ = sweep + MSS/iFVG penuh + OTE + RR ≥ 2 · Medium = struktur &amp; entry lengkap, skor ≥ 60 · High risk = konfluensi kurang atau entry awal (sebelum MSS/FVG). Pencarian tidak mengikuti filter Follow/Hybrid dan tidak dibatasi skor minimum sinyal.</div>';
  const sc0 = box.querySelector('.qd-srl'), top = sc0 ? sc0.scrollTop : 0; setH('qdSRes', h); const sc1 = box.querySelector('.qd-srl'); if (sc1 && top) sc1.scrollTop = top;
}
function srchPaint() {
  const b = $('qdSrBuy'), s = $('qdSrSell'), pin = $('qdSrPin'), ck = $('qdScalpCk'), sc = $('qdScalp'); if (!b) return;
  [[b, 'BUY'], [s, 'SELL']].forEach(([el, d]) => { const c = srchCnt(d), t = c.best ? ({ 'A+': 'A+', MEDIUM: 'M', HIGH: 'H' })[c.best] : ''; const i = el.querySelector('i'), txt = c.n ? `${t}·${c.n}` : '0'; if (i.textContent !== txt) i.textContent = txt; el.dataset.best = c.best || ''; el.classList.toggle('on', Q.sres.open && Q.sres.dir === d); });
  if (pin) pin.hidden = !Q.fvPin; if (ck) ck.checked = Q.scalp; if (sc) sc.classList.toggle('on', Q.scalp);
}
function srchTick() {
  if (Q.scalp && Q.tf !== '1m') { Q.scalp = false; LSS('qd_scalp', false); }
  if (Q.fvPin) { if (Q.fvPin.tf !== Q.tf) { Q.fvPin = null; Q.fvPinS = null; } else { const F = Q.fvFull, s = F && F.all.find(x => x.D === Q.fvPin.D && x.k === Q.fvPin.k); Q.fvPinS = s || null; if (!s && F) { Q.fvPin = null; } } }
  srchPaint(); srchPanel();
}
function scalpSet(on) {
  if (on === Q.scalp) return;
  if (on) { if (Q.tf !== '1m') { Q.scalpPrev = Q.tf; LSS('qd_scalpprev', Q.scalpPrev); Q.tf = '1m'; LSS('qd_tf', '1m'); reload(); } Q.scalp = true; }
  else { Q.scalp = false; if (Q.tf === '1m' && Q.scalpPrev && Q.scalpPrev !== '1m') { Q.tf = Q.scalpPrev; LSS('qd_tf', Q.tf); reload(); } }
  LSS('qd_scalp', Q.scalp); Q.fvPin = null; Q.fvPinS = null; Q.dirty = true; fvUpdate(); srchTick();
}
function srchOpen(dir) { if (Q.sres.open && Q.sres.dir === dir) Q.sres.open = false; else { Q.sres.open = true; Q.sres.dir = dir; } fvUpdate(); srchTick(); }
(function srchBind() {
  const b = $('qdSrBuy'), s = $('qdSrSell'), pin = $('qdSrPin'), ck = $('qdScalpCk'), box = $('qdSRes'); if (!b) return;
  b.onclick = () => srchOpen('BUY'); s.onclick = () => srchOpen('SELL');
  pin.onclick = () => { Q.fvPin = null; Q.fvPinS = null; Q.dirty = true; srchTick(); };
  ck.onchange = e => scalpSet(e.target.checked);
  box.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.dir) { Q.sres.dir = t.dataset.dir; srchTick(); return; }
    if (t.dataset.g) { Q.sres.grade = t.dataset.g; srchTick(); return; }
    if (t.dataset.a === 'close') { Q.sres.open = false; srchTick(); return; }
    const row = t.closest('.qd-srr'); if (!row) return; const k = +row.dataset.k, D = row.dataset.d === '1', st = Q.fvFull && Q.fvFull.all.find(x => x.k === k && x.D === D); if (!st) return;
    if (t.dataset.a === 'pin') { Q.fvPin = { k, D, tf: Q.tf }; Q.fvPinS = st; Q.pan = 0; Q.dirty = true; srchTick(); const cc = root.querySelector('#qdBox'); if (cc && cc.scrollIntoView) cc.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    else if (t.dataset.a === 'copy') { const txt = fvText({ fv: st, plan: planFv(st) }); (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Rencana trade disalin', 'info'), () => toast(txt, 'info')); }
  });
})();

/* ===== Mode fokus (per instance): seluruh detail satu pair dalam layar penuh ===== */
Q.focus = false; Q.fPh = null; Q.fTab = null; Q.lqWasClosed = false;
function focusEnter(host) {
  if (Q.focus) return; Q.focus = true; Q.fTab = Q.tab; Q.tab = 'zona';
  const ph = document.createComment('qdfocus-root'); root.parentNode.insertBefore(ph, root); Q.fPh = ph; host.appendChild(root); root.classList.add('qd-focus');
  const mv = (id, dest) => { const el = $(id), p = document.createComment('ph-' + id); el.parentNode.insertBefore(p, el); Q['ph_' + id] = p; $(dest).appendChild(el); el.hidden = false; };
  mv('qdPane', 'qdFz'); mv('qdArus', 'qdFa'); mv('qdAna', 'qdFn');
  $('qdFsig').hidden = false; $('qdFgrid').hidden = false; $('qdPane').dataset.h = '';
  if (!Q.lqOpen) { Q.lqWasClosed = true; Q.lqOpen = true; $('qdLq').hidden = false; Q.lqImg = null; lqTick(); }
  Q.dirty = true; render(); focusPaint();
}
function focusExit() {
  if (!Q.focus) return; Q.focus = false; root.classList.remove('qd-focus');
  ['qdPane', 'qdArus', 'qdAna'].forEach(id => { const el = $(id), p = Q['ph_' + id]; if (p && p.parentNode) { p.parentNode.insertBefore(el, p); p.remove(); } Q['ph_' + id] = null; });
  $('qdFsig').hidden = true; $('qdFgrid').hidden = true; Q.tab = Q.fTab || 'zona'; syncTabs(); $('qdPane').dataset.h = '';
  if (Q.fPh && Q.fPh.parentNode) { Q.fPh.parentNode.insertBefore(root, Q.fPh); Q.fPh.remove(); } Q.fPh = null;
  if (Q.lqWasClosed) { Q.lqWasClosed = false; Q.lqOpen = LSG('qd_lqopen', !ML) !== false; $('qdLq').hidden = !Q.lqOpen; Q.lqImg = null; }
  Q.dirty = true; render();
}
function focusPaint() { if (!Q.focus) return; setH('qdFs', paneSesi()); setH('qdFl', paneLog()); paintArus(); paintAna(); }

/* ===== Tab Analisis: kartu akordeon — default tertutup, klik judul untuk membuka pengaturan ===== */
(function anaAcc() {
  const pane = $('qdAna'); if (!pane) return; let saved = LSG('qd_anaacc', {}); if (!saved || typeof saved !== 'object') saved = {};
  pane.querySelectorAll('.qd-as').forEach((card, i) => {
    const head = card.querySelector('.qd-ash'); if (!head || head.querySelector('.qd-ach')) return;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'qd-ach'; head.insertBefore(btn, head.firstChild);
    const set = open => { card.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); btn.setAttribute('aria-label', open ? 'Tutup pengaturan' : 'Buka pengaturan'); btn.textContent = open ? '▾' : '▸'; };
    set(!!saved[i]);
    head.addEventListener('click', e => { if (e.target.closest('.qd-swt,.qd-help')) return; const o = !card.classList.contains('open'); set(o); saved[i] = o; LSS('qd_anaacc', saved); });
  });
})();

/* ===== Sinyal realtime: mesin skor konfluensi per instance (dibaca panel "Sinyal Realtime" di atas) ===== */
let API = null; Q.sig = null; Q.sigRun = null; Q.sigPrev = null; Q.sigAt = 0;
function sigPos() {
  if (!isGold()) return null; const a = eaAcc(); if (!a || !Array.isArray(a.positions)) return null;
  const ps = a.positions.filter(p => /XAU|GOLD/i.test(String(p.symbol || ''))), o = { n: ps.length, buy: 0, sell: 0, pl: 0 };
  ps.forEach(p => { const v = +p.volume || 0, sell = /sell/i.test(String(p.type)) || +p.type === 1; if (sell) o.sell += v; else o.buy += v; o.pl += +p.profit || 0; });
  o.side = o.buy > o.sell ? 'BUY' : o.sell > o.buy ? 'SELL' : (o.n ? 'HEDGE' : null); return o;
}
function sigBreakouts() {
  const out = {};
  CRTF.forEach(([tf, label, ms]) => {
    try { const v = crView(tf, label, ms); if (!v || !v.bars) return; const r = crAnalyze(v.bars); if (r) out[label] = { st: r.st, strong: r.strong, dist: r.dist, refH: r.refH, refL: r.refL, px: r.L.c, src: v.src }; } catch (e) { }
  });
  return out;
}
function sigTrend() {
  const px = Q.px, A = Q.atr || 1, m = .1 * A, o = { ema: 0, st: 0, emaTxt: '', stTxt: '' };
  if (Q.emaV != null) { o.ema = px > Q.emaV + m ? 1 : px < Q.emaV - m ? -1 : 0; o.emaTxt = `harga ${o.ema > 0 ? 'di atas' : o.ema < 0 ? 'di bawah' : 'menempel'} EMA${Q.emaN} (${f2(Q.emaV)})`; }
  const sw = Q.sw;
  if (sw && sw.H.length >= 2 && sw.L.length >= 2) {
    const H = sw.H.slice(-2), L = sw.L.slice(-2);
    if (H[1].p > H[0].p && L[1].p > L[0].p) { o.st = 1; o.stTxt = 'struktur HH + HL (naik)'; } else if (H[1].p < H[0].p && L[1].p < L[0].p) { o.st = -1; o.stTxt = 'struktur LH + LL (turun)'; } else o.stTxt = 'struktur campuran';
    if (px > H[1].p + m) { o.st = 1; o.stTxt = `BOS naik (tembus swing high ${f2(H[1].p)})`; } else if (px < L[1].p - m) { o.st = -1; o.stTxt = `BOS turun (tembus swing low ${f2(L[1].p)})`; }
  }
  return o;
}
function sigCalc() {
  const now = Date.now(), px = Q.px, A = Q.atr, S = { sym: Q.sym, tf: Q.tf, px, atr: A, t: now, state: 'LOAD', side: null, score: 0, rows: [], flags: [], need: [], plan: null, zone: null, zinfo: null, pos: sigPos(), why: '', min: CFG.sigMin(), run: 0 };
  if (!px || !A || !Q.c.length) { S.why = 'Memuat data harga & zona…'; return S; }
  if (Q.stale) { S.state = 'PAUSE'; S.why = `Tidak ada tick baru ${Q.sym} selama ${Math.floor((now - Q.lastTick) / 1000)} dtk — pasar kemungkinan tutup/jeda atau koneksi terputus. Sinyal dibekukan.`; return S; }
  const zs = Q.zones || [], byDist = [...zs].sort((a, b) => (b.inside - a.inside) || (a.dist - b.dist) || (b.score - a.score)), z = byDist.find(x => x.inside || x.dist <= 3 * A) || null;
  if (!z) {
    S.state = 'WAIT'; const nz = byDist[0];
    S.why = nz ? `Zona terdekat ${nz.type === 'D' ? 'Demand' : 'Supply'} ${nz.tier === 'M' ? 'Medium' : 'Strong'} ${f2(nz.bot)}–${f2(nz.top)} berjarak ${f2(nz.dist)} (${(nz.dist / A).toFixed(1)} ATR) — belum cukup dekat untuk setup.` : (Q.mode === 'follow' ? `Mode Follow (${Q.dir === 'buy' ? 'BUY' : 'SELL'}): belum ada zona searah yang aktif.` : 'Belum ada zona Supply/Demand aktif yang lolos filter.');
    return S;
  }
  const D = z.type === 'D', side = D ? 'BUY' : 'SELL', dA = z.dist / A, n = Q.c.length, R = [];
  S.side = side; S.zone = z; S.zinfo = `${D ? 'Demand' : 'Supply'} ${z.tier === 'M' ? 'Medium' : 'Strong'} ${f2(z.bot)}–${f2(z.top)}`;
  const add = (k, l, max, p, st, txt, need) => R.push({ k, l, max, pts: clamp(p, 0, max), st, txt, need: need || '' });
  const pa = v => v == null ? '—' : (D ? v : 100 - v).toFixed(0) + '%', sgn = v => (v >= 0 ? '+' : '') + lot3(v);
  // 1 · kualitas zona
  add('zone', 'Kualitas zona', 20, z.score / 100 * 20, z.score >= 65 ? 'ok' : z.score >= 45 ? 'warn' : 'bad',
    `${S.zinfo} · skor ${z.score}/100 · peluang tahan ${z.hold}% · diuji ${z.nT}× (${z.held} ditahan)${z.nT === 0 ? ' · FRESH' : ''}${z.tier === 'M' ? ' · Medium' : ''}`, `Skor zona baru ${z.score} (butuh ≥ 65)`);
  // 2 · posisi harga terhadap zona
  add('price', 'Posisi harga', 15, z.inside ? 15 : dA <= .15 ? 12 : dA <= .35 ? 8 : dA <= 1 ? 3 : 0, z.inside || dA <= .35 ? 'ok' : dA <= 1 ? 'warn' : 'bad',
    z.inside ? `Harga ${f2(px)} sedang di dalam zona` : `Harga ${f2(px)} berjarak ${f2(z.dist)}${pts(z.dist)} (${dA.toFixed(2)} ATR) dari tepi zona`, `Tunggu harga masuk / ≤ 0,35 ATR dari zona (kini ${dA.toFixed(2)} ATR)`);
  // 3 · tekanan buyer / seller
  const St = Q.str, al = St ? (D ? St.buyer : St.seller) : null;
  if (al == null) add('press', 'Tekanan pasar', 12, 0, 'na', 'Data tekanan belum tersedia', '');
  else add('press', 'Tekanan pasar', 12, clamp((al - 45) / 20, 0, 1) * 12, al >= 58 ? 'ok' : al >= 50 ? 'warn' : 'bad',
    `${D ? 'Buyer' : 'Seller'} ${al.toFixed(0)}% — DOM ${pa(St.dom)} · taker 20 candle ${pa(St.fc)} · arus 5 mnt ${pa(St.fl)}`, `Tunggu tekanan ${D ? 'buyer' : 'seller'} ≥ 58% (kini ${al.toFixed(0)}%)`);
  // 4 · order flow: delta, CVD, absorpsi
  const A_ = Q.ana, d5 = Q.c.slice(-5).reduce((s, k) => s + 2 * k.tb - k.v, 0) / Q.lot, d20 = Q.c.slice(-20).reduce((s, k) => s + 2 * k.tb - k.v, 0) / Q.lot, want = D ? 1 : -1;
  let fp = 0; const ft = [];
  if (Math.sign(d5) === want) { fp += 4; ft.push(`delta 5 candle ${sgn(d5)} lot`); } else ft.push(`delta 5 candle ${sgn(d5)} lot (berlawanan)`);
  if (Math.sign(d20) === want) { fp += 3; ft.push(`delta 20 candle ${sgn(d20)} lot`); } else ft.push(`delta 20 candle ${sgn(d20)} lot (berlawanan)`);
  if (A_ && A_.cvDiv) { if (A_.cvDiv.dir === (D ? 'bull' : 'bear')) { fp += 3; ft.push(`divergensi CVD ${D ? 'bullish' : 'bearish'}`); } else ft.push(`divergensi CVD ${D ? 'bearish' : 'bullish'} (berlawanan)`); }
  const ab = A_ && A_.abs.filter(a => a.dir === (D ? 'bull' : 'bear') && n - 1 - a.idx <= 8).slice(-1)[0];
  if (ab) { fp += 4; ft.push(`absorpsi ${D ? 'bullish' : 'bearish'} ${n - 1 - ab.idx} candle lalu (vol ${ab.vr.toFixed(1)}×${ab.ctx ? ' di ' + ab.ctx : ''})`); }
  add('flow', 'Order flow (delta · CVD · absorpsi)', 12, fp, fp >= 7 ? 'ok' : fp >= 3 ? 'warn' : 'bad', ft.join(' · '), `Butuh delta ${D ? 'beli' : 'jual'} searah atau absorpsi di zona`);
  // 5 · sapuan likuiditas
  const sw = A_ && A_.liq.sweeps.find(s => n - 1 - s.idx <= 10 && s.dir === (D ? 'bull' : 'bear'));
  add('sweep', 'Liquidity sweep', 10, sw ? 10 : 0, sw ? 'ok' : 'na', sw ? `${D ? 'SSL' : 'BSL'} (${sw.kind}) @ ${f2(sw.level)} disapu ${n - 1 - sw.idx} candle lalu lalu ditutup kembali${sw.rx ? ' · reaksi ' + sw.rx.toFixed(1) + ' ATR' : ''}` : 'Belum ada sapuan likuiditas searah dalam 10 candle (opsional — menambah keyakinan)', '');
  // 6 · konfirmasi breakout multi timeframe (panel M15/M30/H1/H4)
  const B = sigBreakouts(), BW = { M15: 4, M30: 3, H1: 4, H4: 4 }; let bp = 0, bw = 0; const bt = [];
  Object.keys(BW).forEach(lab => {
    const b = B[lab]; if (!b) return; const w = BW[lab]; bw += w; let v = 0, tx;
    if (b.st === (D ? 'UP' : 'DN')) { v = 1; tx = `${lab} breakout ${D ? 'naik' : 'turun'}${b.strong ? ' KUAT' : ''}`; }
    else if (b.st === (D ? 'FD' : 'FU')) { v = .7; tx = `${lab} fakeout ${D ? 'bawah' : 'atas'} (sapuan → mendukung ${side})`; }
    else if (b.st === (D ? 'DN' : 'UP')) { v = -1; tx = `${lab} breakout ${D ? 'turun' : 'naik'} (MELAWAN ${side})`; }
    else if (b.st === (D ? 'FU' : 'FD')) { v = -.3; tx = `${lab} fakeout ${D ? 'atas' : 'bawah'}`; }
    else tx = `${lab} di dalam range`;
    bp += w * v; bt.push(tx);
  });
  if (!bw) add('brk', 'Konfirmasi breakout M15–H4', 15, 0, 'na', 'Data candle panel breakout belum tersedia', '');
  else add('brk', 'Konfirmasi breakout M15–H4', 15, clamp(bp / bw, 0, 1) * 15, bp / bw >= .4 ? 'ok' : bp / bw > -.2 ? 'warn' : 'bad', bt.join(' · '), `Tunggu M15/M30 breakout ${D ? 'naik' : 'turun'} atau fakeout sapuan`);
  // 7 · struktur & EMA
  const T = sigTrend(); let tp = 0; const tt = [];
  if (T.emaTxt) { if (T.ema === want) tp += 4; tt.push(T.emaTxt + (T.ema === want ? '' : T.ema === 0 ? '' : ' (berlawanan)')); }
  if (T.stTxt) { if (T.st === want) tp += 4; tt.push(T.stTxt + (T.st === want || T.st === 0 ? '' : ' (berlawanan)')); }
  add('trend', 'Struktur & EMA', 8, tp, tp >= 8 ? 'ok' : tp >= 4 ? 'warn' : 'bad', tt.join(' · ') || 'Data struktur belum cukup', `Struktur/EMA belum searah ${side}`);
  // 8 · konfluensi HTF, premium/discount, OTE
  let hp = 0; const ht = [];
  if (z.conf && z.conf.length) {
    const ok = z.conf.filter(x => x.ok), bad = z.conf.filter(x => !x.ok);
    if (ok.length) { hp += 4; ht.push('bertumpuk zona ' + ok.map(x => TFL[x.tf] + (x.tier === 'S' ? ' Strong' : ' Medium')).join(' + ')); }
    if (bad.length) ht.push('di dalam zona HTF berlawanan: ' + bad.map(x => TFL[x.tf]).join(', '));
  } else ht.push('belum ada konfluensi zona HTF');
  if (z.pdTag) { if (z.pdAligned) { hp += 2; ht.push(`area ${z.pdTag.toLowerCase()} (selaras)`); } else ht.push(`area ${z.pdTag.toLowerCase()} (kontra)`); if (z.ote) { hp += 2; ht.push('masuk OTE 62–79%'); } }
  add('conf', 'Konfluensi HTF · Premium/Discount', 8, hp, hp >= 6 ? 'ok' : hp >= 2 ? 'warn' : 'bad', ht.join(' · '), 'Belum ada konfluensi HTF / premium-discount');
  // hambatan & peringatan
  const F = S.flags; let pen = 0;
  if (Q.fxNews && Q.nws && Q.nws.active && Q.nws.act[0]) { const e = Q.nws.act[0], d = Math.round((e.t - now) / 6e4); pen += 10; F.push({ st: 'bad', block: true, txt: `Jendela berita ${e.ccy} “${e.title}” ${d > 0 ? 'dalam ' + d + ' mnt' : d === 0 ? 'sekarang' : -d + ' mnt lalu'} — volatilitas tinggi, tunggu reda.` }); }
  if (z.conf && z.conf.some(x => !x.ok)) { pen += 6; F.push({ st: 'warn', block: false, txt: 'Zona berada di dalam zona HTF berlawanan — rawan tertembus.' }); }
  if (z.hold < 50) F.push({ st: 'warn', block: false, txt: `Peluang tahan zona hanya ${z.hold}% (kategori rawan).` });
  if (Q.mode === 'follow') F.push({ st: 'info', block: false, txt: `Mode Follow aktif: hanya zona ${Q.dir === 'buy' ? 'Demand (BUY)' : 'Supply (SELL)'} yang dinilai — ${Q.dirWhy}.` });
  let plan = null; try { plan = planFor(z); } catch (e) { plan = null; }
  if (plan) {
    S.plan = plan;
    if (plan.tps[0] && plan.tps[0].r < Q.plRR) F.push({ st: 'warn', block: true, txt: `RR TP1 hanya ${plan.tps[0].r.toFixed(1)}R < minimum ${Q.plRR}R — entry belum layak.` });
    if (plan.mgS && plan.mgS.status === 'violation') F.push({ st: 'bad', block: true, txt: 'Lot rencana melanggar Margin Rule Guard — kurangi lot.' });
    else if (plan.mgS && plan.mgS.status === 'warn') F.push({ st: 'warn', block: false, txt: 'Lot rencana mendekati batas Margin Rule Guard.' });
    if (plan.bal > 0 && plan.lots < .01) F.push({ st: 'warn', block: false, txt: 'Risiko % terlalu kecil untuk lot minimum 0,01.' });
  }
  if (S.pos && S.pos.n) {
    if (S.pos.side === side) F.push({ st: 'info', block: false, txt: `Sudah ada posisi EA searah: ${S.pos.side} ${lot3(S.pos.side === 'BUY' ? S.pos.buy : S.pos.sell)} lot (floating ${S.pos.pl >= 0 ? '+' : ''}${S.pos.pl.toFixed(2)} $) — hindari menumpuk berlebihan.` });
    else if (S.pos.side === 'BUY' || S.pos.side === 'SELL') F.push({ st: 'warn', block: false, txt: `Ada posisi EA ${S.pos.side} ${lot3(S.pos.side === 'BUY' ? S.pos.buy : S.pos.sell)} lot yang BERLAWANAN dengan sinyal ${side}.` });
  }
  if (lqOk()) {
    const LQ = Q.lq, WH = whNow(), wl = WH && WH.long, ws = WH && WH.short, nearW = o => o && Math.abs(px - o.avg) <= .6 * A, inBand = o => o && o.p25 != null && px >= o.p25 - .2 * A && px <= o.p75 + .2 * A;
    if (D && wl && (nearW(wl) || inBand(wl))) F.push({ st: 'info', block: false, txt: `Harga di area entry whale LONG (rata-rata ${f2(wl.avg)}, zona inti ${f2(wl.p25)}–${f2(wl.p75)}) — area yang biasanya dipertahankan whale.` });
    if (!D && ws && (nearW(ws) || inBand(ws))) F.push({ st: 'info', block: false, txt: `Harga di area entry whale SHORT (rata-rata ${f2(ws.avg)}, zona inti ${f2(ws.p25)}–${f2(ws.p75)}) — area yang biasanya dipertahankan whale.` });
    if (WH && WH.shL != null && Math.abs(WH.shL - .5) >= .08) { const wl_ = WH.shL > .5; F.push({ st: (wl_ === D) ? 'info' : 'warn', block: false, txt: `Top trader Binance condong ${wl_ ? 'LONG' : 'SHORT'} (${(Math.max(WH.shL, WH.shS) * 100).toFixed(0)}%)${wl_ === D ? ' — searah sinyal.' : ' — berlawanan dengan sinyal ' + side + '.'}` }); }
    const tg = LQ.cl.filter(x => D ? (x.side === 'S' && x.p > px) : (x.side === 'L' && x.p < px)).sort((a, b) => b.v - a.v)[0];
    if (tg) F.push({ st: 'info', block: false, txt: `Cluster likuidasi ${D ? 'short' : 'long'} terbesar ${usd(tg.v)} di ${f2(tg.p)} (${(Math.abs(tg.p - px) / A).toFixed(1)} ATR) — magnet harga ke arah ${D ? 'atas' : 'bawah'}.` });
  }
  // skor akhir & keputusan
  const total = Math.round(clamp(R.reduce((s, r) => s + r.pts, 0) - pen, 0, 100)), blockers = F.filter(f => f.block), near = z.inside || dA <= .35, MIN = S.min;
  S.rows = R; S.score = total; S.dA = dA;
  const key = side + z.key, pv = Q.sigPrev, holdOn = pv && pv.state === 'READY' && pv.key === key && total >= MIN - 8 && dA <= .5 && !blockers.length;
  const cand = ((total >= MIN && near) || holdOn) && !blockers.length;
  Q.sigRun = cand ? (Q.sigRun && Q.sigRun.key === key ? { key, n: Q.sigRun.n + 1 } : { key, n: 1 }) : null; S.run = Q.sigRun ? Q.sigRun.n : 0;
  if (cand && (S.run >= 3 || holdOn)) S.state = 'READY';
  else if (cand) { S.state = 'WATCH'; S.confirming = true; }
  else if (total >= Math.max(40, MIN - 20) && dA <= 1) S.state = 'WATCH';
  else S.state = dA <= 3 ? 'APPROACH' : 'WAIT';
  S.key = key;
  const miss = R.filter(r => (r.st === 'bad' || r.st === 'warn') && r.need).sort((a, b) => (b.max - b.pts) - (a.max - a.pts)).slice(0, 4);
  S.need = miss.map(r => r.need); blockers.forEach(b => S.need.unshift(b.txt));
  const okN = R.filter(r => r.st === 'ok').length, valid = R.filter(r => r.st !== 'na').length;
  S.why = S.state === 'READY' ? `${okN} dari ${valid} faktor mendukung ${side} · skor ${total}/${MIN} minimum · ${z.inside ? 'harga di dalam zona' : 'harga ' + dA.toFixed(2) + ' ATR dari zona'}.`
    : S.state === 'WATCH' ? (S.confirming ? `Syarat terpenuhi — mengonfirmasi ${S.run}/3 dtk agar tidak sinyal palsu sesaat…` : `${okN} dari ${valid} faktor mendukung ${side}; skor ${total} (siap bila ≥ ${MIN}) — pantau, belum layak entry.`)
      : S.state === 'APPROACH' ? `Harga mendekati ${S.zinfo} (${dA.toFixed(1)} ATR). Siapkan rencana; belum ada konfirmasi.` : `Setup ${side} lemah / jauh dari zona (skor ${total}).`;
  return S;
}
function sigUpdate() {
  fvUpdate(); try { srchTick(); } catch (e) { console.error('qdom srch', e); }
  const S = fvOn() ? sigCalcFv() : sigCalc(), pv = Q.sigPrev; Q.sig = S; Q.sigAt = Date.now();
  const rdy = S.state === 'READY', wasRdy = pv && pv.state === 'READY';
  if (rdy && (!wasRdy || pv.key !== S.key)) { if (CFG.onEvent) CFG.onEvent(API, 'ready', S); }
  else if (!rdy && wasRdy) { if (CFG.onEvent) CFG.onEvent(API, 'end', S, pv); }
  else if (S.state === 'WATCH' && !S.confirming && (!pv || pv.state === 'APPROACH' || pv.state === 'WAIT' || pv.state === 'LOAD') && S.key) { if (CFG.onEvent) CFG.onEvent(API, 'watch', S); }
  if (!pv || pv.state !== S.state || pv.key !== S.key) Q.sigPrev = { state: S.state, key: S.key, score: S.score, t: S.t }; else Q.sigPrev.score = S.score;
  if (CFG.onSig) CFG.onSig(API);
}

setInterval(() => {
  const on = act(); if (on && !Q.started) { if (!Q.startAt) Q.startAt = Date.now() + CFG.delay; if (Date.now() >= Q.startAt) { Q.started = true; load(); } }
  if (!Q.started || !Q.c.length) { if (on) paintHead(); return; }
  Q.tick++; const now = Date.now(); if (!on && ML && Q.tick % 5) return;
  if ((!Q.ws || now - Q.lastMsg > 20000) && now - Q.wsTry > 6000) openWs();
  if (on && now - Q.lastDepth > (ML ? 4000 : 2500)) pollDepth();
  if (now - Q.htfT > 120000) loadHtf();
  calib(); if (Q.needAn || Q.tick % 3 === 0) analyze();
  const nT = Date.now(); if (nT - Q.wsTick > 5000 && nT - Q.lastPoll > 2000) { Q.lastPoll = nT; loadTrades(false); } if (nT - Q.wsKl > 6000 && nT - Q.lastKl > 3000) { Q.lastKl = nT; pollKl(); }
  if (Q.px) { Q.hHi = Math.max(Q.hHi, Q.px); Q.hLo = Math.min(Q.hLo, Q.px); } newsTick(); crTick();
  staleCheck(); waveTick(); rescore(); track(); if (Q.str) { Q.hist.push(Q.str.buyer); if (Q.hist.length > 300) Q.hist.shift(); } alertCheck();
  if (on) { render(); try { sigUpdate(); } catch (e) { console.error('qdom sig', e); } try { lqTick(); } catch (e) { console.error('qdom lq', e); } }
}, 1000);
(function loop(ts) { if (act() && Q.dirty && ts - Q.lastDraw > (ML ? 130 : 80)) { Q.dirty = false; Q.lastDraw = ts; try { draw(); } catch (e) { console.error('qdom draw', e); } } if (act() && Q.domVis !== false && ts - (Q.lastCr || 0) > (ML ? 220 : 80)) { Q.lastCr = ts; try { drawCr(); } catch (e) { } } if (act() && Q.tab === 'arus' && ts - (Q.lastWave || 0) > 60) { Q.lastWave = ts; try { drawWave(); } catch (e) { } } requestAnimationFrame(loop); })(0);
if (window.ResizeObserver) new ResizeObserver(() => { Q.dirty = true; }).observe($('qdBox'));
addEventListener('resize', () => { Q.dirty = true; });
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => { if (b.dataset.view === 'qdom') setTimeout(() => { if (!Q.started) { Q.started = true; load(); } Q.dirty = true; if (Q.c.length) render(); else paintHead(); }, 40 + CFG.delay); }));
paintHead();
API = {
  Q, cfg: CFG, root, f2, toast, beep,
  focusEnter, focusExit, applyPreset, refresh() { fvUpdate(); try { sigUpdate(); } catch (e) { } Q.dirty = true; },
  focusZone() { const S = Q.sig; if (!S || !S.zone) return; if (Q.sel !== S.zone.key) select(S.zone.key, false); Q.pan = 0; Q.dirty = true; },
  copyPlan() { const S = Q.sig; if (!S || !S.plan || (!S.zone && !S.fv)) return; const t = S.fv ? fvText(S) : planText(S.plan, S.zone); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Rencana trade disalin', 'info'), () => toast(t, 'info')); }
};
return API;

}

/* ---------- Bootstrap: dua instance + kontrol panel atas ---------- */
const hosts = [$q('qdInstA'), $q('qdInstB')];
const CFGS = [
  { sfx: '', ls: 'qd_', defSym: 'XAUUSDT', delay: 0 },
  { sfx: '_b', ls: 'qd2_', defSym: 'QQQUSDT', delay: 900 }
];
hosts.forEach((h, i) => { h.appendChild(TPL.content.cloneNode(true)); const no = h.querySelector('.qi-no'); if (no) no.textContent = i + 1; });
CFGS.forEach((c, i) => { c.root = hosts[i]; c.idx = i; c.sigMin = () => SIG.min; c.preset = () => SIG.preset; c.fvSet = () => SIG.fv; c.onSig = schedulePaint; c.onEvent = onEvent; });
SIG.insts = CFGS.map(c => { try { return QDInit(c); } catch (e) { console.error('qdom init #' + (c.idx + 1), e); return null; } }).filter(Boolean);

const duo = $q('qdDuo'), minEl = $q('qsMin'), nEl = $q('qsNotif'), sEl = $q('qsSnd'), lay = $q('qsLay');
function applyLay() { duo.classList.toggle('stack', SIG.lay === 'stack'); lay.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === SIG.lay)); try { window.dispatchEvent(new Event('resize')); } catch (e) { } }
lay.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; SIG.lay = b.dataset.v; SS('qs_lay', SIG.lay); applyLay(); });
minEl.value = SIG.min; minEl.onchange = e => { SIG.min = Math.min(95, Math.max(40, Math.round(+e.target.value || 70))); e.target.value = SIG.min; SS('qs_min', SIG.min); };
nEl.checked = SIG.notif; nEl.onchange = e => { SIG.notif = e.target.checked; SS('qs_notif', SIG.notif); if (SIG.notif && window.Notification && Notification.permission === 'default') { try { Notification.requestPermission(); } catch (x) { } } };
sEl.checked = SIG.snd; sEl.onchange = e => { SIG.snd = e.target.checked; SS('qs_snd', SIG.snd); if (SIG.snd && SIG.insts[0]) SIG.insts[0].beep(); };
$q('qsClr').onclick = e => { SIG.ev = []; SS('qs_ev', SIG.ev); schedulePaint(); };
$q('qsGrid').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const c = b.closest('.qs-card'), api = SIG.insts[+c.dataset.i]; if (!api) return;
  if (b.dataset.act === 'focus') openFocus(+c.dataset.i);
  else if (b.dataset.act === 'chart') api.root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  else if (b.dataset.act === 'zone') { api.focusZone(); const cc = api.root.querySelector('.qd-chartcard'); if (cc) cc.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  else if (b.dataset.act === 'copy') api.copyPlan();
});
$q('qsGrid').addEventListener('toggle', e => { const d = e.target; if (d && d.classList && d.classList.contains('qs-det')) SIG.open[+d.dataset.i] = d.open; }, true);

/* ---------- Preset model entry & sinyal ---------- */
window.__QDI = SIG.insts;
const DESC = {
  default: '<b>Default</b> — model saat ini: zona Supply/Demand + konfirmasi breakout M15–H4 + volume/likuiditas. Skor 100 poin dari 8 faktor: kualitas zona (20), posisi harga (15), tekanan buyer/seller (12), order flow (12), sapuan likuiditas (10), breakout M15–H4 (15), struktur &amp; EMA (8), konfluensi HTF/Premium-Discount (8). <b>SIAP</b> bila skor ≥ batas, harga di/dekat zona (≤ 0,35 ATR), RR ≥ minimum, tanpa jendela berita, margin aman, bertahan ≥ 3 detik. <b>Hybrid</b> = zona kedua sisi, <b>Follow</b> = hanya searah tren.',
  fvg: '<b>iFVG / FVG</b> — (1) harga <b>wajib sweep/grab likuiditas</b> dalam satu candle: wick menembus swing lalu close kembali (<b>HRL</b> = swing mayor/ekstrem, <b>LRL</b> = swing minor, EQH/EQL = bonus). (2) <b>Target</b> = swing SSL/BSL berikutnya yang belum tersapu. (3) <b>MSS/CHoCH</b> setelah sapuan. (4) <b>FVG</b> valid (sweep + MSS) → entry saat <b>retest</b> ke zona. <b>iFVG</b> (FVG lawan di-close-body tembus + menembus high/low beberapa candle sebelumnya) → <b>sinyal instan</b> begitu candle inversi close: entry, SL, TP langsung dihitung, <b>tanpa menunggu retest</b>. (5) <b>Fibonacci</b>: zona bertumpuk OTE 61,8–78,6% → <b>A+</b>, di discount/premium saja → <b>Medium risk</b>. Mesin menganalisa 20–100 candle ke belakang; chart menggambar sapuan, MSS/CHoCH, FVG/iFVG, Fibo, SL dan TP otomatis. <b>Hybrid</b> = long &amp; short, <b>Follow</b> = hanya searah tren (EMA / HH-LL / tekanan sesuai Sumber arah).'
};
const pre = $q('qsPre'), pset = $q('qsPset'), modeB = $q('qsMode');
function paintPreset() { pre.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.p === SIG.preset)); const pd = $q('qsPdesc'); if (!pd.children.length) pd.innerHTML = Object.keys(DESC).map(k => `<div data-p="${k}">${DESC[k]}</div>`).join(''); [...pd.children].forEach(d => d.classList.toggle('on', d.dataset.p === SIG.preset)); pset.classList.toggle('off', SIG.preset !== 'fvg'); }
function setPreset(p) { SIG.preset = p; SS('qs_preset', p); paintPreset(); SIG.insts.forEach(a => { a.applyPreset(p, SIG.fv.auto); a.refresh(); }); schedulePaint(); }
function fvChanged() { SS('qs_fv', SIG.fv); SIG.insts.forEach(a => a.refresh()); schedulePaint(); }
pre.onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.p !== SIG.preset) setPreset(b.dataset.p); };
const fN = $q('qsFvN'), fM = $q('qsFvMin'), fB = $q('qsFvBrk'), fE = $q('qsFvEnt'), fF = $q('qsFvFib'), fA = $q('qsFvAuto');
fN.value = SIG.fv.n; $q('qsFvNv').textContent = SIG.fv.n; fM.value = String(SIG.fv.minFvg); fB.value = String(SIG.fv.brk); fE.value = SIG.fv.entry; fF.checked = !!SIG.fv.fib; fA.checked = SIG.fv.auto !== false;
fN.oninput = e => { SIG.fv.n = +e.target.value; $q('qsFvNv').textContent = SIG.fv.n; fvChanged(); };
fM.onchange = e => { SIG.fv.minFvg = +e.target.value; fvChanged(); }; fB.onchange = e => { SIG.fv.brk = +e.target.value; fvChanged(); };
fE.onchange = e => { SIG.fv.entry = e.target.value; fvChanged(); }; fF.onchange = e => { SIG.fv.fib = e.target.checked; fvChanged(); };
fA.onchange = e => { SIG.fv.auto = e.target.checked; SS('qs_fv', SIG.fv); if (SIG.preset === 'fvg') SIG.insts.forEach(a => { a.applyPreset('fvg', SIG.fv.auto); a.refresh(); }); };
modeB.onclick = e => { const b = e.target.closest('button'); if (!b) return; SIG.insts.forEach(a => { const t = a.root.querySelector('#qdModeSeg button[data-v="' + b.dataset.v + '"]'); if (t) t.click(); a.refresh(); }); schedulePaint(); };
function syncMode() { modeB.querySelectorAll('button').forEach(b => b.classList.toggle('on', SIG.insts.length && SIG.insts.every(a => a.Q.mode === b.dataset.v))); }
paintPreset(); if (SIG.preset === 'fvg') SIG.insts.forEach(a => { a.applyPreset('fvg', SIG.fv.auto); });

/* ---------- overlay Mode Fokus ---------- */
(() => {
  const fo = document.createElement('div'); fo.id = 'qdFocus'; fo.className = 'qd-fo'; fo.hidden = true; fo.setAttribute('role', 'dialog'); fo.setAttribute('aria-modal', 'true'); fo.setAttribute('aria-label', 'Mode fokus pair');
  fo.innerHTML = '<div class="qd-fotop"><span class="qd-fotag">🎯 MODE FOKUS</span><div class="qd-fot" id="qdFoT"></div><span id="qdFoB" class="qs-badge LOAD">—</span><span class="qd-fohint">Layout dikunci — tampilan tidak bergeser saat sinyal/notifikasi baru masuk · tekan Esc untuk menutup</span><button type="button" class="qd-fox" id="qdFoX" aria-label="Tutup mode fokus">✕ Tutup</button></div><div class="qd-fobody"><div id="qdFoHost"></div></div>';
  document.body.appendChild(fo);
  $q('qdFoX').onclick = closeFocus;
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && SIG.focus != null) { const h = $q('qdHelp'); if (h && !h.hidden) return; closeFocus(); } });
  SIG.insts.forEach((api, i) => { const b = api.root.querySelector('#qdFocusBtn'); if (b) b.onclick = () => (SIG.focus === i ? closeFocus() : openFocus(i)); });
  SIG.insts.forEach(api => { const fs = api.root.querySelector('#qdFsig'); if (fs) fs.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; if (b.dataset.act === 'zone') api.focusZone(); else if (b.dataset.act === 'copy') api.copyPlan(); }); });
})();
applyLay(); paintTop();
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => { if (b.dataset.view === 'qdom') setTimeout(schedulePaint, 60); }));
setInterval(() => { if (VIEW.classList.contains('active') && !document.hidden) schedulePaint(); }, 1000);
})();
