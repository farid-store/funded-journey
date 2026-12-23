
/* FaridFX tema: Citadel (asli) · Professional Soft (terang) · Graphite Pro (gelap netral) */
(function(){
'use strict';
const KEY = 'ffx_theme', THEMES = ['citadel','soft','graphite','emerald'];
const META = { citadel:'#04060d', soft:'#f2f4f8', graphite:'#0d0f13', emerald:'#04090b' };
const NAMES = { citadel:'Citadel (tampilan asli)', soft:'Professional Soft (terang)', graphite:'Graphite Pro (gelap netral)', emerald:'Emerald Glass (kaca gelap teal)' };
const LABEL = { citadel:'Citadel', soft:'Soft', graphite:'Graphite', emerald:'Emerald' };
const get = () => { try { const t = localStorage.getItem(KEY); return THEMES.includes(t) ? t : 'graphite'; } catch(e){ return 'graphite'; } };
// teks bertema game -> padanan profesional (disimpan asli agar bisa dikembalikan)
const RELABEL = [
  ['.brand .sub > span:first-child', null, 'Trading Dashboard'],
  ['.bar.hp > span', null, 'Overall'], ['.bar.sh > span', null, 'Daily'], ['.bar.xp > span', null, 'Target'],
];
function relabel(pro){
  RELABEL.forEach(([sel, , txt]) => document.querySelectorAll(sel).forEach(el => { if(el.dataset.orig === undefined) el.dataset.orig = el.textContent; el.textContent = pro ? txt : el.dataset.orig; }));
  const t = { '.bar.hp':['Sisa ruang overall loss limit','Overall loss limit'], '.bar.sh':['Sisa ruang daily loss limit','Daily loss limit'], '.bar.xp':['Progres profit menuju target','Progres menuju target'] };
  Object.entries(t).forEach(([s, v]) => { const el = document.querySelector(s); if(el){ if(el.dataset.origTitle === undefined) el.dataset.origTitle = el.title; el.title = pro ? v[1] : el.dataset.origTitle; } });
  document.querySelectorAll('.section-head h2').forEach(h => { if(/Quest Board/i.test(h.dataset.orig || h.textContent)){ if(h.dataset.orig === undefined){ h.dataset.orig = h.textContent; const p = h.parentNode.querySelector('p'); if(p) p.dataset.orig = p.textContent; } h.textContent = pro ? 'Checklist Disiplin' : h.dataset.orig; const p = h.parentNode.querySelector('p'); if(p) p.textContent = pro ? 'Pemeriksaan disiplin berdasarkan data akun (ambang acuan, bukan aturan firm).' : p.dataset.orig; } });
  const f = document.querySelector('.footer'); if(f){ if(f.dataset.orig === undefined) f.dataset.orig = f.textContent; f.textContent = f.dataset.orig; }
  document.title = 'Golden Break Terminal';
}
const HERO = {
  control:['Status Kontrol','Status EA, sinkronisasi, loss guard, dan news. Hijau = aman, merah = perlu perhatian.'],
  positions:['Posisi Berjalan','Posisi terbuka beserta floating P/L masing-masing.'],
  orders:['Order Tertunda','Pending order beserta ukuran lot.'],
  history:['Riwayat Trade','Trade tertutup terbaru. Hijau = profit, merah = loss.'],
  analytics:['Statistik Performa','Perbandingan menang vs kalah, profit factor, dan win rate.'],
  calendar:['Kalender PnL','Hasil harian bulan ini. Hijau = profit, merah = loss.'],
  portfolio:['Pertumbuhan Saldo','Balance 14 hari terakhir beserta drawdown.'],
  risk:['Manajemen Risiko','Pemakaian limit harian dan overall. Merah = mendekati limit.'],
  news:['Berita Ekonomi','Event berdampak tinggi yang akan datang.'],
  accounts:['Akun','Daftar akun beserta equity dan status koneksi.'],
  mtf:['Tren Multi-Timeframe','Kekuatan tren M5–D1 berdasarkan AO. Hijau = UP, merah = DOWN.'],
  sig:['Sinyal','Skor konfluens per timeframe. Hijau/merah = trigger BUY/SELL, biru/ungu = watch.'],
  wallet:['Wallet Payout','Saldo tiap wallet payout, dihitung langsung dari blockchain.'],
  intel:['Intelijen Data',null]
};
function heroText(pro){
  document.querySelectorAll('.hero[data-scene]').forEach(h => {
    const m = HERO[h.dataset.scene]; if(!m) return; const b = h.querySelector('.hero-info b'), sp = h.querySelector('.hero-info span'); if(!b) return;
    if(b.dataset.orig === undefined){ b.dataset.orig = b.textContent; if(sp) sp.dataset.orig = sp.textContent; }
    b.textContent = pro ? m[0] : b.dataset.orig; if(sp && m[1]) sp.textContent = pro ? m[1] : sp.dataset.orig;
  });
}
const PRO_ICON = { control:'sliders', positions:'candle', portfolio:'trend', history:'clock' };
function navIcons(pro){
  const I = window.__IC && window.__IC.icons; if(!I) return;
  Object.entries(PRO_ICON).forEach(([v, name]) => { const svg = document.querySelector(`.tab[data-view="${v}"] .tico svg`); if(!svg) return; if(svg.dataset.orig === undefined) svg.dataset.orig = svg.innerHTML; svg.innerHTML = pro ? (I[name] || svg.dataset.orig) : svg.dataset.orig; });
}
const QMAP = [['Jaga HP ≥ 50%', 'Sisa limit overall ≥ 50%'], ['Win streak 3', 'Rangkaian profit 3']];
let qObs = null;
function questText(pro){
  const host = document.getElementById('questBoard'); if(!host) return;
  const w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT); let n;
  while((n = w.nextNode())){ QMAP.forEach(([a, b]) => { const from = pro ? a : b, to = pro ? b : a; if(n.nodeValue.includes(from)) n.nodeValue = n.nodeValue.replace(from, to); }); }
  if(pro && !qObs){ qObs = new MutationObserver(() => { qObs.disconnect(); questText(true); qObs.observe(host, { childList:true, subtree:true }); }); qObs.observe(host, { childList:true, subtree:true }); }
  if(!pro && qObs){ qObs.disconnect(); qObs = null; }
}
function apply(t, persist){
  const root = document.documentElement; if(root.dataset.origTitle === undefined) root.dataset.origTitle = document.title;
  root.dataset.theme = t; if(t === 'citadel') delete root.dataset.pro; else root.dataset.pro = '1';
  if(persist){ try { localStorage.setItem(KEY, t); } catch(e){} }
  let m = document.querySelector('meta[name="theme-color"]'); if(!m){ m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); } m.content = META[t];
  document.querySelectorAll('.theme-sw button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.t === t)));
  relabel(t !== 'citadel'); questText(t !== 'citadel'); heroText(t !== 'citadel'); navIcons(t !== 'citadel');
  window.dispatchEvent(new CustomEvent('ffx-theme', { detail:t }));
}
function build(){
  const host = document.querySelector('.top-actions'); if(!host || host.querySelector('.theme-sw')) return;
  const sw = document.createElement('div'); sw.className = 'theme-sw'; sw.setAttribute('role', 'radiogroup'); sw.setAttribute('aria-label', 'Tema tampilan');
  sw.innerHTML = THEMES.map(t => `<button type="button" role="radio" data-t="${t}" aria-checked="false" title="${NAMES[t]}" aria-label="${NAMES[t]}"><i class="sw ${t}"></i><span class="l">${LABEL[t]}</span></button>`).join('');
  sw.addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if(b) apply(b.dataset.t, true); });
  const anchor = host.querySelector('#fxBtn'); host.insertBefore(sw, anchor || host.querySelector('.spacer')?.nextSibling || null);
}
function init(){ build(); apply(get(), false); }
if(!document.querySelector('link[href*="family=Inter"]')){ const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap'; document.head.appendChild(l); }
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
window.__THEME = { apply, get };
})();

