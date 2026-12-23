
/* FaridFX Partner & Promo — kartu/banner link IB/afiliasi (5 broker + 5 prop firm), bisa diedit langsung di dashboard */
(function(){
'use strict';
const $ = id => document.getElementById(id);
const KEY = 'ffx_partners_v1';            // cache lokal (hanya untuk tampil cepat/offline)
const API = (new URLSearchParams(location.search).get('api') || 'https://funded-journey-nu.vercel.app').replace(/\/+$/, '');
const EP = API + '/api/webhook';
const OWNER_HINT = 'ffx_pt_ownerhint', SKEY = 'ffx_pt_key';
const urlOwner = new URLSearchParams(location.search).get('owner') === '1';
const getKey = () => { try { return sessionStorage.getItem(SKEY) || ''; } catch(e){ return ''; } };
const hasHint = () => { try { return urlOwner || !!localStorage.getItem(OWNER_HINT); } catch(e){ return urlOwner; } };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
if(window.__IC && window.__IC.icons){ Object.assign(window.__IC.icons, {
  external:'<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  copy:'<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  link:'<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  plus:'<path d="M5 12h14"/><path d="M12 5v14"/>' }); }
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${(window.__IC && window.__IC.icons[n]) || ''}</svg>`;
const ACC = ['#ffd25e','#35e0ff','#9a7bff','#39d98a','#ff8a9a'];
const blank = (g, i) => ({ id:g + (i + 1), group:g, name:'', url:'', tagline:'', code:'', logo:'', clicks:0 });
const defaults = () => ({ note:'Tautan di bawah adalah link afiliasi/IB. Anda tidak membayar lebih mahal; saya dapat komisi bila Anda mendaftar lewat link ini. Trading mengandung risiko kerugian — bukan saran finansial.',
  slots:[...Array(5)].map((_, i) => blank('broker', i)).concat([...Array(5)].map((_, i) => blank('prop', i))) });
function load(){
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if(d && Array.isArray(d.slots)){ const base = defaults(); base.slots.forEach((s, i) => { const o = d.slots.find(x => x && x.id === s.id); if(o) Object.assign(s, { name:String(o.name || ''), url:String(o.url || ''), tagline:String(o.tagline || ''), code:String(o.code || ''), logo:String(o.logo || ''), clicks:+o.clicks || 0 }); }); if(typeof d.note === 'string' && d.note.trim()) base.note = d.note; return base; } } catch(e){}
  return defaults();
}
let S = load(), edit = false, dirty = false, busy = false;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} };
function safeUrl(u){
  u = String(u || '').trim(); if(!u) return '';
  if(!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
  try { const x = new URL(u); return (x.protocol === 'https:' || x.protocol === 'http:') ? x.href : ''; } catch(e){ return ''; }
}
const safeLogo = u => { u = String(u || '').trim(); return /^(https:\/\/|data:image\/(png|jpeg|webp|svg\+xml|gif);)/i.test(u) ? u : ''; };
const filled = s => s.name.trim() && safeUrl(s.url);
const accent = (g, i) => ACC[(g === 'prop' ? i + 2 : i) % ACC.length];
function logo(s, i){
  const l = safeLogo(s.logo), a = accent(s.group, i), ini = (s.name.trim()[0] || '?').toUpperCase();
  return l ? `<span class="pt-logo"><img src="${esc(l)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.innerHTML='${esc(ini)}'"></span>` : `<span class="pt-logo" style="--a:${a}">${esc(ini)}</span>`;
}
function card(s, i){
  const url = safeUrl(s.url);
  return `<article class="pt-card" style="--a:${accent(s.group, i)}">
    <div class="pt-top">${logo(s, i)}<div class="pt-id"><b>${esc(s.name)}</b><small>${s.group === 'broker' ? 'Broker' : 'Prop Firm'}</small></div></div>
    <p class="pt-tag">${esc(s.tagline) || 'Daftar lewat link partner saya.'}</p>
    ${s.code ? `<div class="pt-code"><span>Kode promo</span><b>${esc(s.code)}</b><button type="button" class="pt-copy" data-copy="${esc(s.code)}" aria-label="Salin kode ${esc(s.code)}">${ic('copy')}</button></div>` : ''}
    <a class="btn primary pt-cta" href="${esc(url)}" target="_blank" rel="noopener noreferrer sponsored nofollow" data-pt="${s.id}">Buka link ${ic('external')}</a>
  </article>`;
}
function editCard(s, i){
  const bad = s.url.trim() && !safeUrl(s.url);
  return `<article class="pt-card pt-edit" style="--a:${accent(s.group, i)}">
    <div class="pt-top">${logo(s, i)}<div class="pt-id"><b>${esc(s.group === 'broker' ? 'Broker' : 'Prop Firm')} #${(i % 5) + 1}</b><small>${s.clicks ? s.clicks + ' klik (perangkat ini)' : 'belum ada klik'}</small></div></div>
    <label>Nama<input data-f="name" data-id="${s.id}" value="${esc(s.name)}" maxlength="40" placeholder="mis. nama broker/prop firm" autocomplete="off"></label>
    <label>Link afiliasi / IB<input data-f="url" data-id="${s.id}" value="${esc(s.url)}" inputmode="url" placeholder="https://…" autocomplete="off" class="${bad ? 'bad' : ''}"></label>
    ${bad ? '<small class="pt-err">Link tidak valid — gunakan alamat http(s).</small>' : ''}
    <label>Keunggulan singkat<input data-f="tagline" data-id="${s.id}" value="${esc(s.tagline)}" maxlength="90" placeholder="mis. Spread rendah · rebate · payout cepat" autocomplete="off"></label>
    <div class="pt-row"><label>Kode promo<input data-f="code" data-id="${s.id}" value="${esc(s.code)}" maxlength="24" placeholder="opsional" autocomplete="off"></label>
    <label>URL logo<input data-f="logo" data-id="${s.id}" value="${esc(s.logo)}" inputmode="url" placeholder="https://… (opsional)" autocomplete="off"></label></div>
    <button type="button" class="btn ghost pt-clear" data-clear="${s.id}">Kosongkan slot</button>
  </article>`;
}
function section(group, title){
  const list = S.slots.map((s, i) => [s, i]).filter(([s]) => s.group === group);
  const shown = edit ? list : list.filter(([s]) => filled(s));
  const n = list.filter(([s]) => filled(s)).length;
  return `<div class="pt-sec"><h3>${title} <span class="pt-count">${n}/5</span></h3>${shown.length ? `<div class="pt-grid">${shown.map(([s, i]) => edit ? editCard(s, i) : card(s, i)).join('')}</div>` : '<div class="pt-empty">Belum ada partner. Tekan <b>Atur Partner</b> untuk menambahkan link Anda.</div>'}</div>`;
}
function paint(){
  const host = $('ptBody'); if(!host) return;
  const f = document.activeElement, keep = f && f.dataset && f.dataset.f ? { id:f.dataset.id, f:f.dataset.f, a:f.selectionStart, b:f.selectionEnd } : null;
  const owner = !!getKey();
  if(!owner) edit = false;
  $('ptOwnerBar').hidden = !(owner || hasHint());
  $('ptLogin').hidden = owner;
  $('ptOwnerBtns').hidden = !owner;
  $('ptEditBtn').innerHTML = edit ? ic('check') + ' Selesai' : ic('pencil') + ' Atur Partner';
  $('ptEditBtn').classList.toggle('primary', edit);
  $('ptPublish').disabled = busy || !dirty;
  $('ptPublish').innerHTML = ic('share') + (dirty ? ' Publikasikan' : ' Tersimpan');
  $('ptTools').hidden = !(owner && edit);
  $('ptNote').textContent = S.note;
  host.innerHTML = section('broker', 'Broker rekomendasi') + section('prop', 'Prop firm rekomendasi');
  if(keep){ const el = host.querySelector(`[data-id="${keep.id}"][data-f="${keep.f}"]`); if(el){ el.focus(); try { el.setSelectionRange(keep.a, keep.b); } catch(e){} } }
  strip();
}
function strip(){
  const host = $('ptStrip'); if(!host) return;
  const items = S.slots.map((s, i) => [s, i]).filter(([s]) => filled(s));
  if(!items.length){ host.hidden = true; host.innerHTML = ''; return; }
  host.hidden = false;
  host.innerHTML = `<div class="pt-strip-h"><span>${ic('link')} Partner pilihan</span><button type="button" class="pt-all" data-jump-partner>Lihat semua</button></div><div class="pt-chips">${items.map(([s, i]) => `<a class="pt-chip" style="--a:${accent(s.group, i)}" href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer sponsored nofollow" data-pt="${s.id}">${logo(s, i)}<span><b>${esc(s.name)}</b><small>${esc(s.tagline) || (s.group === 'broker' ? 'Broker' : 'Prop Firm')}</small></span>${ic('external')}</a>`).join('')}</div>`;
}
function toast(m){ try { window.__FX?.toast?.(m); } catch(e){} }
let t = 0; const later = () => { dirty = true; clearTimeout(t); t = setTimeout(() => { save(); strip(); const p = $('ptPublish'); if(p){ p.disabled = busy; p.innerHTML = ic('share') + ' Publikasikan'; } status('Ada perubahan yang belum dipublikasikan.', 'warn'); }, 250); };
function status(msg, kind){ const el = $('ptStatus'); if(!el) return; el.hidden = !msg; el.textContent = msg || ''; el.className = 'pt-status ' + (kind || ''); }
function wire(){
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-pt]'); if(a){ const s = S.slots.find(x => x.id === a.dataset.pt); if(s){ s.clicks = (s.clicks || 0) + 1; save(); } return; }
    const c = e.target.closest('[data-copy]'); if(c){ const v = c.dataset.copy; (navigator.clipboard?.writeText(v) || Promise.reject()).then(() => toast('Kode promo disalin: ' + v)).catch(() => { const ta = document.createElement('textarea'); ta.value = v; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('Kode promo disalin: ' + v); } catch(x){} ta.remove(); }); return; }
    const cl = e.target.closest('[data-clear]'); if(cl){ const s = S.slots.find(x => x.id === cl.dataset.clear); if(s && getKey() && confirm('Kosongkan slot ini?')){ Object.assign(s, { name:'', url:'', tagline:'', code:'', logo:'', clicks:0 }); save(); dirty = true; paint(); status('Ada perubahan yang belum dipublikasikan.', 'warn'); } return; }
    if(e.target.closest('[data-jump-partner]')) document.querySelector('.tab[data-view="partner"]')?.click();
  });
  $('ptEditBtn').onclick = () => { if(!getKey()) return; edit = !edit; paint(); };
  $('ptLoginBtn').onclick = login;
  $('ptKey').addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); login(); } });
  $('ptLogout').onclick = () => { try { sessionStorage.removeItem(SKEY); } catch(e){} edit = false; status('Anda keluar dari mode pemilik.', ''); remote(); paint(); };
  $('ptPublish').onclick = publish;
  $('ptBody').addEventListener('input', e => {
    const el = e.target; if(!getKey() || !el.dataset || !el.dataset.f) return; const s = S.slots.find(x => x.id === el.dataset.id); if(!s) return;
    s[el.dataset.f] = el.value;
    if(el.dataset.f === 'url'){ const bad = el.value.trim() && !safeUrl(el.value); el.classList.toggle('bad', !!bad); const card = el.closest('.pt-edit'); let er = card.querySelector('.pt-err'); if(bad && !er){ er = document.createElement('small'); er.className = 'pt-err'; er.textContent = 'Link tidak valid — gunakan alamat http(s).'; el.closest('label').after(er); } else if(!bad && er) er.remove(); }
    if(el.dataset.f === 'name' || el.dataset.f === 'logo'){ const lg = el.closest('.pt-edit')?.querySelector('.pt-logo'); if(lg){ const i = S.slots.indexOf(s); lg.outerHTML = logo(s, i); } }
    later();
  });
  $('ptNoteEdit').addEventListener('input', e => { if(!getKey()) return; S.note = e.target.value; $('ptNote').textContent = S.note; later(); });
  $('ptExport').onclick = () => { $('ptIO').value = JSON.stringify({ note:S.note, slots:S.slots.map(({ clicks, ...r }) => r) }, null, 1); $('ptIOWrap').hidden = false; $('ptIO').focus(); $('ptIO').select(); };
  $('ptImport').onclick = () => { $('ptIO').value = ''; $('ptIOWrap').hidden = false; $('ptIO').focus(); };
  $('ptIOApply').onclick = () => { try { const d = JSON.parse($('ptIO').value); if(!d || !Array.isArray(d.slots)) throw 0; const base = defaults(); base.slots.forEach(s => { const o = d.slots.find(x => x && x.id === s.id); if(o) Object.assign(s, { name:String(o.name || ''), url:String(o.url || ''), tagline:String(o.tagline || ''), code:String(o.code || ''), logo:String(o.logo || ''), clicks:0 }); }); if(d.note) base.note = String(d.note); S = base; save(); dirty = true; $('ptIOWrap').hidden = true; paint(); status('Diimpor. Tekan Publikasikan untuk menayangkan.', 'warn'); toast('Data partner diimpor.'); } catch(e){ toast('Format JSON tidak valid.'); } };
  $('ptIOClose').onclick = () => { $('ptIOWrap').hidden = true; };
  $('ptNoteEdit').value = S.note;
}
function norm(d){
  const base = defaults();
  if(d && Array.isArray(d.slots)) base.slots.forEach(s => { const o = d.slots.find(x => x && x.id === s.id); if(o) Object.assign(s, { name:String(o.name || ''), url:String(o.url || ''), tagline:String(o.tagline || ''), code:String(o.code || ''), logo:String(o.logo || ''), clicks:(S.slots.find(x => x.id === s.id) || {}).clicks || 0 }); });
  if(d && typeof d.note === 'string' && d.note.trim()) base.note = d.note;
  return base;
}
async function remote(){
  try {
    const r = await fetch(EP + '?partners=1', { cache:'no-store' }); if(!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if(j && j.partners && !dirty){ S = norm(j.partners); save(); $('ptNoteEdit').value = S.note; paint(); }
  } catch(e){ console.warn('partners: gagal baca server, pakai cache lokal —', e && e.message); }
}
async function post(body){
  const r = await fetch(EP, { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(body) });
  let j = {}; try { j = await r.json(); } catch(e){}
  return { status:r.status, j };
}
async function login(){
  const k = $('ptKey').value.trim(); if(!k){ status('Masukkan kunci pemilik.', 'warn'); return; }
  busy = true; status('Memeriksa kunci…', '');
  try {
    const { status:st, j } = await post({ action:'partners:auth', key:k });
    if(st === 200 && j.ok){ try { sessionStorage.setItem(SKEY, k); localStorage.setItem(OWNER_HINT, '1'); } catch(e){} $('ptKey').value = ''; status('Mode pemilik aktif untuk sesi ini.', 'ok'); }
    else if(st === 503) status('Server belum dikonfigurasi: isi PARTNERS_ADMIN_KEY di Vercel lalu deploy ulang webhook.', 'bad');
    else if(st === 401) status('Kunci pemilik salah.', 'bad');
    else status('Gagal menghubungi server (' + st + '). Pastikan webhook versi terbaru sudah di-deploy.', 'bad');
  } catch(e){ status('Tidak bisa terhubung ke server webhook.', 'bad'); }
  busy = false; paint();
}
async function publish(){
  const k = getKey(); if(!k || busy) return;
  busy = true; paint(); status('Menyimpan ke server…', '');
  try {
    const { status:st, j } = await post({ action:'partners:save', key:k, note:S.note, slots:S.slots.map(({ clicks, ...r }) => r) });
    if(st === 200 && j.ok){ S = norm(j.partners); dirty = false; save(); $('ptNoteEdit').value = S.note; status('Dipublikasikan. Semua pengunjung akan melihat perubahan ini.', 'ok'); }
    else if(st === 401){ try { sessionStorage.removeItem(SKEY); } catch(e){} status('Kunci tidak berlaku lagi. Masuk ulang.', 'bad'); }
    else status('Gagal menyimpan (' + st + '). Data tetap ada di perangkat ini.', 'bad');
  } catch(e){ status('Tidak bisa terhubung ke server webhook. Data tetap ada di perangkat ini.', 'bad'); }
  busy = false; paint();
}
function init(){ if(!$('ptBody')) return; wire(); paint(); remote(); }
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

