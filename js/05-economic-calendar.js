
/* FaridFX Kalender Ekonomi — agenda berita lengkap di Overview (dari kalender MT5 via EA + event manual) */
(function(){
'use strict';
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const API = (new URLSearchParams(location.search).get('api') || 'https://funded-journey-nu.vercel.app').replace(/\/+$/, '');
const EP = API + '/api/webhook';
const FKEY = 'ffx_cal_filter';
const DAYS = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'], MON = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
let F = { imp:'med', range:'week', ccy:'all' };
try { Object.assign(F, JSON.parse(localStorage.getItem(FKEY) || '{}')); } catch(e){}
let remote = [], updatedAt = null, state = 'idle', lastFetch = 0, lastAcc = '', lastSig = '', timer = 0;
const fx = () => window.__FX || {};
const pad = v => String(v).padStart(2, '0');
function wib(sec){ const d = new Date((sec + 7*3600)*1000); return { key:`${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`, label:`${DAYS[d.getUTCDay()]}, ${pad(d.getUTCDate())} ${MON[d.getUTCMonth()]}`, time:`${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` }; }
function cd(sec){
  const d = sec - Math.floor(Date.now()/1000), a = Math.abs(d);
  if(d <= 0) return a < 900 ? 'baru rilis' : 'selesai';
  const h = Math.floor(a/3600), m = Math.floor(a%3600/60), s = a%60;
  if(h >= 48) return `${Math.floor(h/24)} hari lagi`;
  if(h >= 1) return `${h}j ${m}m lagi`;
  return `${m}m ${pad(s)}d lagi`;
}
function val(v, u){
  if(v === undefined || v === null) return '—';
  const x = Number(v); if(!Number.isFinite(x)) return '—';
  const s = Math.abs(x) >= 1000 ? x.toLocaleString('en-US', { maximumFractionDigits:2 }) : String(+x.toFixed(3));
  return s + (u || '');
}
function manual(){
  try { return (window.__NEWS ? window.__NEWS() : []).map(n => { const t = n.time && n.time.toMillis ? n.time.toMillis() : Number(n.time); return { id:'m_' + n.id, t:Math.floor(t/1000), ccy:String(n.currency || '').toUpperCase(), title:n.title, imp:n.impact === 'high' ? 3 : (n.impact === 'medium' ? 2 : 1), u:'', manual:true }; }).filter(e => e.t > 0); } catch(e){ return []; }
}
const allEvents = () => [...remote, ...manual()].sort((a, b) => a.t - b.t); window.__CAL = () => allEvents();
function filtered(list){
  const now = Math.floor(Date.now()/1000), today = wib(now).key;
  return list.filter(e => {
    if(F.imp === 'high' && e.imp < 3) return false;
    if(F.imp === 'med' && e.imp < 2) return false;
    if(F.ccy !== 'all' && e.ccy !== F.ccy) return false;
    if(F.range === 'today') return wib(e.t).key === today;
    if(F.range === '3d') return e.t <= now + 3*86400;
    return true;
  });
}
async function load(force){
  const id = fx().accountId; if(!id){ return; }
  if(!force && id === lastAcc && Date.now() - lastFetch < 170000) return;
  lastAcc = id; lastFetch = Date.now(); if(!remote.length) state = 'loading';
  try {
    const authUser = window.firebase && firebase.auth ? firebase.auth().currentUser : null;
    if (!authUser || authUser.isAnonymous || !authUser.emailVerified) throw new Error('Login dengan email terverifikasi diperlukan.');
    const token = await authUser.getIdToken();
    const r = await fetch(EP + '?calendar=1&acc=' + encodeURIComponent(id), {
      cache:'no-store',
      headers: { Authorization: 'Bearer ' + token }
    });
    if(!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    remote = Array.isArray(j.events) ? j.events.filter(e => e && e.t > 0 && e.title) : []; updatedAt = j.updatedAt || null;
    state = remote.length ? 'ok' : 'empty';
  } catch(e){ if(!remote.length) state = 'error'; }
  lastSig = ''; paint();
}
function segs(){
  const mk = (k, opts) => `<div class="cal-seg" role="group" data-k="${k}">${opts.map(([v, l]) => `<button type="button" class="${F[k] === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const ccys = [...new Set(allEvents().map(e => e.ccy).filter(Boolean))].sort();
  return mk('imp', [['all','Semua'], ['med','Medium+'], ['high','High']]) + mk('range', [['today','Hari ini'], ['3d','3 hari'], ['week','7 hari']]) + (ccys.length > 1 ? mk('ccy', [['all','Semua mata uang'], ...ccys.map(c => [c, c])]) : '');
}
function hero(list){
  const now = Math.floor(Date.now()/1000), a = fx().account || {};
  const next = list.find(e => e.t > now && e.imp >= 2) || list.find(e => e.t > now);
  const black = !!a.newsBlackout;
  const state_ = black ? ['bad', 'Blackout EA aktif', 'Hindari membuka posisi baru sampai jendela berita selesai.'] : ['ok', 'Tidak ada blackout', 'EA tidak sedang menahan entry karena berita.'];
  if(!next) return `<div class="cal-hero"><div class="cal-next"><small>BERIKUTNYA</small><b>Tidak ada event terjadwal</b></div><div class="cal-guard ${state_[0]}"><b>${state_[1]}</b><small>${state_[2]}</small></div></div>`;
  const w = wib(next.t);
  return `<div class="cal-hero"><div class="cal-next i${next.imp}"><small>BERIKUTNYA · ${w.label} ${w.time} WIB</small><b>${esc(next.title)}</b><div class="cal-next-m"><span class="cal-ccy">${esc(next.ccy)}</span>${impBars(next.imp)}<span class="cal-cd" data-cd="${next.t}">${cd(next.t)}</span></div></div><div class="cal-guard ${state_[0]}"><b>${state_[1]}</b><small>${state_[2]}</small></div></div>`;
}
const impBars = n => `<span class="cal-imp i${n}" title="${n === 3 ? 'High' : n === 2 ? 'Medium' : 'Low'}" aria-label="Dampak ${n === 3 ? 'tinggi' : n === 2 ? 'sedang' : 'rendah'}"><i></i><i></i><i></i></span>`;
function rows(list){
  const now = Math.floor(Date.now()/1000), todayKey = wib(now).key, tomKey = wib(now + 86400).key; let day = '', out = '';
  list.forEach(e => {
    const w = wib(e.t);
    if(w.key !== day){ day = w.key; out += `<div class="cal-day"><b>${w.key === todayKey ? 'Hari ini' : (w.key === tomKey ? 'Besok' : w.label)}</b>${w.key === todayKey || w.key === tomKey ? `<span>${w.label}</span>` : ''}</div>`; }
    const past = e.t <= now, hasA = e.a !== undefined, dir = hasA && e.f !== undefined ? (e.a > e.f ? 'up' : (e.a < e.f ? 'down' : 'eq')) : '';
    out += `<div class="cal-row i${e.imp}${past ? ' past' : ''}${!past && e.t - now < 3600 ? ' soon' : ''}"><div class="cal-time"><b>${w.time}</b><small data-cd="${e.t}">${cd(e.t)}</small></div>
      <div class="cal-main"><div class="cal-line"><span class="cal-ccy">${esc(e.ccy || '—')}</span>${impBars(e.imp)}${e.manual ? '<span class="cal-tag">manual</span>' : ''}</div><div class="cal-title">${esc(e.title)}</div></div>
      ${(e.a === undefined && e.f === undefined && e.p === undefined) ? '' : `<div class="cal-vals"><span class="${dir ? 'a-' + dir : ''}"><small>Aktual</small><b>${hasA ? val(e.a, e.u) : '—'}</b></span><span><small>Forecast</small><b>${val(e.f, e.u)}</b></span><span><small>Sebelumnya</small><b>${val(e.p, e.u)}</b></span></div>`}</div>`;
  });
  return out;
}
function paint(){
  const host = $('calBody'); if(!host) return;
  const list = filtered(allEvents()), n = allEvents().length;
  const age = updatedAt ? Math.max(0, Math.round((Date.now() - updatedAt)/60000)) : null;
  $('calMeta').textContent = remote.length ? `Kalender MT5 · diperbarui ${age === null ? '—' : (age < 1 ? 'baru saja' : age + ' mnt lalu')}` : (manual().length ? 'Event manual' : 'Menunggu data');
  $('calFilters').innerHTML = segs();
  let body;
  if(state === 'loading' && !n) body = '<div class="cal-empty">Memuat kalender…</div>';
  else if(!n) body = state === 'error' ? '<div class="cal-empty"><b>Gagal memuat kalender dari server.</b><span>Pastikan webhook versi terbaru sudah di-deploy, lalu muat ulang.</span></div>' : '<div class="cal-empty"><b>Kalender belum diterima dari EA.</b><span>Pasang EA versi terbaru (<code>InpShareCalendar = true</code>) dan deploy webhook terbaru. Event manual juga dapat ditambah di tab News.</span><button class="btn ghost" data-jump="news" type="button">Buka tab News</button></div>';
  else body = hero(list.length ? list : allEvents()) + (list.length ? `<div class="cal-list">${rows(list)}</div>` : '<div class="cal-empty"><b>Tidak ada event pada filter ini.</b><span>Ubah filter dampak, rentang waktu, atau mata uang.</span></div>');
  host.innerHTML = body;
}
function tickCd(){ document.querySelectorAll('#ovCalCard [data-cd]').forEach(el => { el.textContent = cd(+el.dataset.cd); }); }
function tick(){
  const card = $('ovCalCard'); if(!card) return;
  const ov = $('view-overview'); if(!ov || !ov.classList.contains('active') || document.hidden) return;
  load(false);
  const sig = [remote.length, manual().length, F.imp, F.range, F.ccy, state, updatedAt, !!(fx().account || {}).newsBlackout, Math.floor(Date.now()/60000)].join('|');
  if(sig !== lastSig){ lastSig = sig; paint(); } else tickCd();
}
document.addEventListener('click', e => {
  const b = e.target.closest('#calFilters .cal-seg button'); if(!b) return;
  F[b.parentNode.dataset.k] = b.dataset.v; try { localStorage.setItem(FKEY, JSON.stringify(F)); } catch(x){} lastSig = ''; paint();
});
function init(){
  if(!$('ovCalCard')) return; paint(); timer = setInterval(tick, 1000); setTimeout(tick, 600);
  document.querySelector('.tab[data-view="overview"]')?.addEventListener('click', () => { lastSig = ''; setTimeout(tick, 80); });
}
window.__CAL = { reload:() => load(true) };
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

