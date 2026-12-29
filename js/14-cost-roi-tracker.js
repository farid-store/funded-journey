/* FaridFX Trading Cost & ROI Tracker — modal, profit/loss, net P/L, withdrawal, ROI & ROE (Command Intel · modul 08) */
(() => {
'use strict';
const $ = id => document.getElementById(id);
if (!$('croBody')) return;
const KEY = 'ffx_cost_roi_v1';
const API = (new URLSearchParams(location.search).get('api') || 'https://funded-journey-nu.vercel.app').replace(/\/+$/, '');
const EP = API + '/api/webhook';
const OWNER_KEY = 'ffx_pt_key', OWNER_HINT = 'ffx_pt_ownerhint';
const pk = () => { try { return sessionStorage.getItem(OWNER_KEY) || ''; } catch (e) { return ''; } };
const MON = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const ST = {
  funded:{t:'Funded',k:'ok'}, passed:{t:'Lulus Challenge',k:'ok'}, active:{t:'Aktif',k:'ok'},
  purchased:{t:'Dibeli',k:'info'}, unset:{t:'Belum diisi',k:'warn'}, breached:{t:'Breached',k:'bad'}
};
const ST_ORDER = ['funded','passed','active','purchased','unset','breached'];
const ST_COLOR = {funded:'#2df5a3',passed:'#7dffb3',active:'#35e0ff',purchased:'#5aa8ff',unset:'#7384b4',breached:'#ff4b6e'};
const FIRM_COLORS = {
  'FTMO':'#35e0ff','FundedNext':'#5aa8ff','FundingPips':'#ffc94a','The 5%ers':'#2df5a3',
  'Alpha Capital Group':'#a98bff','Alpha Trader Firm':'#ff8aa0','Blue Guardian':'#5aa8ff',
  'WeMasterTrade':'#ffc94a','Goat Funded Trader':'#2df5a3','Propanium':'#ff8aa0',
  'Topstep':'#7ce8ff','E8 Markets':'#ffb02e','FunderPro':'#35e0ff','Audacity Capital':'#ffc94a',
  'Funded Trading Plus':'#5aa8ff','The Funded Trader':'#2df5a3','MyFundedFX':'#ff8aa0',
  'City Traders Imperium':'#a98bff','Take Profit Trader':'#7ce8ff','TradeDay':'#ffb02e',
  'Maven Trading':'#35e0ff','Instant Funding':'#ffc94a','Lux Trading Firm':'#5aa8ff',
  'Aqua Funded':'#22d3ee','BrightFunded':'#f59e0b','Finotive Funding':'#a78bfa',
  'For Traders':'#34d399','Apex Trader Funding':'#fb7185','Tradeify':'#60a5fa',
  'Bulenox':'#f97316','TickTickTrader':'#2dd4bf','OneUp Trader':'#c084fc',
  'Earn2Trade':'#facc15','FXIFY':'#38bdf8','Funding Traders':'#4ade80',
  'Fundora':'#f472b6','QT Funded':'#818cf8','Top One Trader':'#fbbf24',
  'FundedHive':'#14b8a6','The Trading Pit':'#93c5fd','Fintokei':'#c4b5fd',
  'RebelsFunding':'#fb7185','DNA Funded':'#2dd4bf','Hola Prime':'#f59e0b',
  'Trade The Pool':'#60a5fa','MyFundedFutures':'#a3e635','TakeProfitTrader':'#7ce8ff'
};
// Satu nama kanonis per firm. Alias lama dinormalisasi agar opsi, ringkasan, dan histori tidak terpecah.
const FIRM_ALIASES = {
  'goat funded':'Goat Funded Trader',
  'goat funded trader':'Goat Funded Trader',
  'alphatraderfirm (alphafunded)':'Alpha Trader Firm',
  'alpha trader firm':'Alpha Trader Firm',
  'alpha trader firm (alphafunded)':'Alpha Trader Firm',
  'the5ers':'The 5%ers',
  '5ers':'The 5%ers',
  'bright funded':'BrightFunded',
  'brightfunded':'BrightFunded',
  'aqua funded':'Aqua Funded',
  'finotive':'Finotive Funding',
  'finotive funding':'Finotive Funding',
  'for trader':'For Traders',
  'for traders':'For Traders',
  'takeprofittrader':'Take Profit Trader',
  'funded next':'FundedNext',
  'fundednext futures':'FundedNext',
  'alpha capital':'Alpha Capital Group'
};
function canonicalFirm(value) {
  const raw = String(value || '').trim();
  if (!raw) return raw;
  const alias = FIRM_ALIASES[raw.toLowerCase()];
  if (alias) return alias;
  const match = Object.keys(FIRM_COLORS).find(k => k.toLowerCase() === raw.toLowerCase());
  return match || raw;
}
const PROP_FIRM_OPTIONS = [...new Set(Object.keys(FIRM_COLORS).concat(['Custom / Lainnya']).map(canonicalFirm))].sort((a,b)=>a.localeCompare(b));
const PALETTE = ['#35e0ff','#5aa8ff','#ffc94a','#2df5a3','#a98bff','#ff8aa0','#ffb02e','#7ce8ff'];

const SEED = {
  v:1, fx:16500,
  rows:[
    {id:'s01',firm:'FundedNext',plan:'Stellar Lite 2-Step',size:10000,qty:1,cost:44.99,status:'active',date:'2026-08-18',note:'Aktif / Berhasil dibeli (18 Agustus 2026)',profit:0,loss:0},
    {id:'s02',firm:'FundedNext',plan:'Stellar Lite 2-Step',size:10000,qty:1,cost:44.99,status:'active',date:'2026-08-06',note:'Aktif / Berhasil dibeli (6 Agustus 2026)',profit:0,loss:0},
    {id:'s03',firm:'Blue Guardian',plan:'Trading Evaluation (1 Step Nano)',size:10000,qty:1,cost:29,status:'purchased',date:'2026-09-23',note:'Berhasil dibeli / Checkout (23 September 2026)',profit:0,loss:0},
    {id:'s04',firm:'Blue Guardian',plan:'Trading Evaluation (Inst Starter)',size:5000,qty:1,cost:11,status:'breached',date:'',note:'Breached (15 Oktober 2026)',profit:0,loss:0},
    {id:'s05',firm:'WeMasterTrade',plan:'Customize Instant - FreeSwap',size:25000,qty:1,cost:120.38,status:'active',date:'2026-09-02',note:'Aktif (2 September 2026)',profit:0,loss:0},
    {id:'s06',firm:'Goat Funded Trader',plan:'Start Goat (Instant)',size:1000,qty:1,cost:1,status:'active',date:'2026-08-18',note:'Aktif / Pesanan selesai (18 Agustus 2026)',profit:0,loss:0},
    {id:'s07',firm:'Goat Funded Trader',plan:'2 Step Standar',size:5000,qty:2,cost:20,status:'unset',date:'',note:'$10 masing-masing',profit:0,loss:0},
    {id:'s08',firm:'Goat Funded Trader',plan:'2 Step Goat',size:8000,qty:1,cost:35,status:'unset',date:'',note:'',profit:0,loss:0},
    {id:'s09',firm:'Goat Funded Trader',plan:'Instant Hero / Instant 5K',size:5000,qty:2,cost:50,status:'unset',date:'',note:'$25 masing-masing',profit:0,loss:0},
    {id:'s10',firm:'AlphaTraderFirm (AlphaFunded)',plan:'Funded Instant',size:5000,qty:2,cost:20,status:'unset',date:'',note:'$10 masing-masing',profit:0,loss:0},
    {id:'s11',firm:'Propanium',plan:'Starter',size:1000,qty:11,cost:11,status:'unset',date:'',note:'$1 masing-masing',profit:0,loss:0},
    {id:'s12',firm:'Propanium',plan:'2 Step',size:2500,qty:6,cost:30,status:'unset',date:'',note:'$5 masing-masing',profit:0,loss:0},
    {id:'s13',firm:'Propanium',plan:'Flash 1 Step',size:10000,qty:2,cost:60,status:'unset',date:'',note:'$30 masing-masing',profit:0,loss:0}
  ],
  wd:[]
};

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => { const x = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : Number(v); return Number.isFinite(x) ? x : 0; };
const grp = (x, d) => Math.abs(x).toLocaleString('en-US', {minimumFractionDigits:d, maximumFractionDigits:d});
const usd = (v, signed) => { const x = num(v); return (x < 0 ? '−' : (signed && x > 0 ? '+' : '')) + '$' + grp(x, 2); };
const idr = v => (num(v) < 0 ? '−' : '') + 'Rp ' + Math.round(Math.abs(num(v))).toLocaleString('id-ID');
const pct = (v, signed) => v == null ? '—' : (v < 0 ? '−' : (signed && v > 0 ? '+' : '')) + Math.abs(v).toFixed(2) + '%';
const tone = v => v > 0 ? 'var(--green)' : v < 0 ? 'var(--red)' : 'var(--muted)';
const fmtDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `${+m[3]} ${MON[+m[2]-1]} ${m[1]}` : '—'; };
const fmtAx = v => '$' + (Math.abs(v) >= 100 ? Math.round(v) : +v.toFixed(2)).toLocaleString('en-US');
const uid = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clone = o => JSON.parse(JSON.stringify(o));


const ownerOK = () => !!pk();

let S = load();
const U = {q:'', reveal:false};
function load(){ try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && Array.isArray(j.rows) && Array.isArray(j.wd)) { j.rows = j.rows.map(({login, ...r}) => ({...r, firm:canonicalFirm(r.firm)})); j.wd = j.wd.map(w => ({...w, firm:canonicalFirm(w.firm)})); if (j.fx == null) j.fx = SEED.fx; j.rev = Number(j.rev) || 0; j.dirty = !!j.dirty; return j; } } catch (e) {} const s0 = clone(SEED); s0.rows = s0.rows.map(r => ({...r, firm:canonicalFirm(r.firm)})); s0.rev = 0; s0.dirty = false; return s0; }
function persist(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function save(){ S.dirty = true; persist(); schedSync(); }

/* ---------- sinkron Firestore (lewat /api/webhook, dijaga kunci pemilik) ---------- */
let syncing = false, again = false, syncT = null;
const SK = {ok:'ok', warn:'warn', bad:'bad', info:'info'};
function setSync(txt, k){ const el = $('croSync'); if (el) { el.textContent = txt; el.className = 'intel-status ' + (SK[k] || ''); el.title = txt; } }

/* ---------- akses pemilik langsung dari ROI Tracker ---------- */
function ensureOwnerUnlock(){
  let overlay = $('croOwnerUnlock');
  if (overlay) return overlay;
  const style = document.createElement('style');
  style.id = 'cro-owner-unlock-style';
  style.textContent = `
    #croOwnerUnlock{position:fixed;inset:0;z-index:100000;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(5,8,12,.82);backdrop-filter:blur(8px)}
    #croOwnerUnlock.is-open{display:flex}
    #croOwnerUnlock .cro-owner-dialog{width:min(420px,100%);padding:22px;background:var(--panel,var(--bg1,#15191e));color:var(--text,#f2efe8);border:1px solid var(--line2,rgba(197,164,109,.28));border-radius:14px;box-shadow:0 24px 80px rgba(0,0,0,.48)}
    #croOwnerUnlock h3{margin:0;font:700 17px var(--fh,Georgia,serif);letter-spacing:.02em}
    #croOwnerUnlock p{margin:7px 0 16px;color:var(--muted,#a5a7a8);font-size:12px;line-height:1.55}
    #croOwnerUnlock label{display:grid;gap:7px;color:var(--muted,#a5a7a8);font-size:11px}
    #croOwnerUnlock input{width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid var(--line2,rgba(197,164,109,.28));border-radius:8px;background:var(--bg0,#0d1013);color:var(--text,#f2efe8);font:inherit}
    #croOwnerUnlock .cro-owner-status{min-height:18px;margin-top:10px;color:var(--muted,#a5a7a8);font-size:11px}
    #croOwnerUnlock .cro-owner-status.bad{color:var(--red,#ef6270)}
    #croOwnerUnlock .cro-owner-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
  `;
  document.head.appendChild(style);
  overlay = document.createElement('div');
  overlay.id = 'croOwnerUnlock';
  overlay.innerHTML = `
    <form class="cro-owner-dialog" role="dialog" aria-modal="true" aria-labelledby="croOwnerUnlockTitle">
      <h3 id="croOwnerUnlockTitle">🔒 Akses Pemilik ROI Tracker</h3>
      <p>Masukkan kunci pemilik yang sama dengan akses Partner untuk mengaktifkan pengelolaan akun, withdrawal, sinkronisasi, dan ekspor.</p>
      <label>Kunci Pemilik
        <input id="croOwnerUnlockKey" type="password" autocomplete="current-password" required placeholder="Masukkan kunci pemilik">
      </label>
      <div id="croOwnerUnlockStatus" class="cro-owner-status" role="status"></div>
      <div class="cro-owner-actions">
        <button type="button" class="btn ghost" data-cro-unlock-close>Batal</button>
        <button type="submit" class="btn primary" id="croOwnerUnlockSubmit">Masuk</button>
      </div>
    </form>`;
  document.body.appendChild(overlay);
  const close = () => { overlay.classList.remove('is-open'); overlay.setAttribute('aria-hidden','true'); };
  overlay.addEventListener('click', e => {
    if (e.target === overlay || e.target.closest('[data-cro-unlock-close]')) close();
  });
  overlay.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault();
    const input = $('croOwnerUnlockKey'), status = $('croOwnerUnlockStatus'), submit = $('croOwnerUnlockSubmit');
    const key = String(input.value || '').trim();
    if (!key) { input.focus(); return; }
    submit.disabled = true; status.className = 'cro-owner-status'; status.textContent = 'Memeriksa kunci pemilik…';
    try {
      const r = await api({action:'partners:auth', key});
      if (r.st === 200 && r.j && r.j.ok) {
        try { sessionStorage.setItem(OWNER_KEY, key); localStorage.setItem(OWNER_HINT, '1'); } catch (err) {}
        input.value = ''; close(); render(); await sync();
      } else {
        status.className = 'cro-owner-status bad';
        status.textContent = r.st === 401 ? 'Kunci pemilik salah.' : r.st === 503 ? 'PARTNERS_ADMIN_KEY belum dikonfigurasi di server.' : 'Gagal login (' + r.st + '). Coba lagi.';
      }
    } catch (err) {
      status.className = 'cro-owner-status bad'; status.textContent = 'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.';
    } finally { submit.disabled = false; }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  return overlay;
}
function mountOwnerLock(){
  const fxLabel = document.querySelector('#croTools .cro-fx');
  if (!fxLabel) return;
  let button = $('croOwnerLock');
  if (!button) {
    button = document.createElement('button');
    button.id = 'croOwnerLock'; button.type = 'button'; button.className = 'btn ghost';
    button.style.cssText = 'min-width:36px;padding:6px 10px;line-height:1';
    button.setAttribute('aria-label','Login kunci pemilik');
    button.title = 'Masukkan kunci pemilik';
    fxLabel.insertAdjacentElement('afterend', button);
  }
  if (!button.__croOwnerLockBound) {
    button.__croOwnerLockBound = true;
    button.addEventListener('click', () => {
      if (ownerOK()) {
        try {
          sessionStorage.removeItem(OWNER_KEY);
          localStorage.removeItem(OWNER_HINT);
        } catch (e) {}
        setSync('Sesi pemilik terkunci', 'warn');
        render();
        return;
      }
      const modal = ensureOwnerUnlock();
      modal.classList.add('is-open'); modal.setAttribute('aria-hidden','false');
      $('croOwnerUnlockStatus').textContent = '';
      $('croOwnerUnlockKey').focus();
    });
  }
  ensureOwnerUnlock();
}
function syncOwnerControls(ok){
  const tools = $('croTools'), lock = $('croOwnerLock');
  if (tools) {
    tools.hidden = false;
    tools.querySelectorAll('button:not(#croOwnerLock), input').forEach(el => {
      el.disabled = !ok;
      if (!ok) el.setAttribute('aria-disabled','true'); else el.removeAttribute('aria-disabled');
    });
  }
  if (lock) {
    lock.textContent = ok ? '🔓' : '🔒';
    lock.disabled = false;
    lock.title = ok ? 'Kunci sesi pemilik' : 'Buka akses dengan kunci pemilik';
    lock.setAttribute('aria-label', lock.title);
    lock.setAttribute('aria-pressed', String(ok));
  }
  const message = $('croLock')?.querySelector('p');
  if (message) message.textContent = 'Tracker terkunci. Klik ikon gembok di samping kurs USD→IDR, lalu masukkan kunci pemilik untuk mengaktifkan fitur.';
  const partnerLink = $('croLock')?.querySelector('[data-cro="goto-partner"]');
  if (partnerLink) partnerLink.hidden = true;
}
async function api(body){
  const r = await fetch(EP, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
  let j = {}; try { j = await r.json(); } catch (e) {}
  return {st:r.status, j};
}
function adopt(d){ S.rows = (d.rows || []).map(({login, ...r}) => r); S.wd = d.wd; if (d.fx != null) S.fx = d.fx; S.rev = d.rev; S.dirty = false; persist(); render(); }
function schedSync(){ clearTimeout(syncT); syncT = setTimeout(sync, 900); }
async function sync(){
  if (!ownerOK()) return;
  if (!pk()) { setSync(S.dirty ? 'Lokal · belum tersinkron' : 'Lokal · login kunci di tab Partner', 'warn'); return; }
  if (syncing) { again = true; return; }
  syncing = true; setSync('Menyinkronkan…', 'info');
  const finish = r => {
    if (r.j && r.j.ok) { S.rev = r.j.rev; S.dirty = false; persist(); setSync('✓ Tersinkron ' + new Date().toLocaleTimeString('id-ID', {hour:'2-digit', minute:'2-digit'}), 'ok'); return true; }
    if (r.st === 401 || r.st === 503) {
      try { sessionStorage.removeItem(OWNER_KEY); } catch (e) {}
      setSync(r.st === 401 ? 'Kunci pemilik salah / kedaluwarsa' : 'Server: PARTNERS_ADMIN_KEY belum diisi', 'bad');
      render();
    } else setSync('Gagal sinkron · tersimpan lokal', 'bad');
    return false;
  };
  const push = base => api({action:'costroi:save', key:pk(), baseRev:base, rows:S.rows, wd:S.wd, fx:S.fx});
  try {
    let srv = null, r;
    if (S.dirty && S.rev > 0) { r = await push(S.rev); if (r.st !== 409) { finish(r); return; } srv = r.j.data; }
    else { const L = await api({action:'costroi:load', key:pk()}); if (L.st === 401) { finish(L); return; } if (!L.j.ok) throw new Error('load'); srv = L.j.data; }
    if (srv) {
      if (!S.dirty) { if (S.rev !== srv.rev) adopt(srv); setSync('✓ Tersinkron ' + new Date().toLocaleTimeString('id-ID', {hour:'2-digit', minute:'2-digit'}), 'ok'); return; }
      if (S.rev !== srv.rev && confirm('Data di Firestore berbeda dari perubahan lokal.\n\nOK = pakai data Firestore (perubahan lokal dibuang)\nBatal = timpa Firestore dengan data lokal')) { adopt(srv); setSync('✓ Dimuat dari Firestore', 'ok'); return; }
    }
    finish(await push(srv ? srv.rev : 0));
  } catch (e) { setSync('Offline · tersimpan lokal', 'bad'); }
  finally { syncing = false; if (again) { again = false; schedSync(); } }
}

/* ---------- perhitungan ---------- */
function compute(){
  const rows = S.rows.map(r => {
    const qty = Math.max(1, Math.round(num(r.qty)) || 1), size = num(r.size), cost = num(r.cost), profit = num(r.profit), loss = Math.abs(num(r.loss));
    return Object.assign({}, r, {qty, size, cost, profit, loss, fund:size * qty, net:profit - loss, status:ST[r.status] ? r.status : 'unset'});
  });
  const firms = new Map();
  const g = name => { name = String(name || '').trim() || '—'; if (!firms.has(name)) firms.set(name, {name, units:0, fund:0, cost:0, profit:0, loss:0, net:0, wd:0}); return firms.get(name); };
  rows.forEach(r => { const f = g(r.firm); f.units += r.qty; f.fund += r.fund; f.cost += r.cost; f.profit += r.profit; f.loss += r.loss; f.net += r.net; });
  const wds = S.wd.map(w => Object.assign({}, w, {amount:num(w.amount)}));
  wds.forEach(w => { g(w.firm).wd += w.amount; });
  const list = [...firms.values()];
  list.forEach((f, i) => { f.color = FIRM_COLORS[f.name] || PALETTE[i % PALETTE.length]; f.cash = f.wd - f.cost; f.roi = f.cost ? f.cash / f.cost * 100 : null; f.roe = f.fund ? f.net / f.fund * 100 : null; f.perK = f.fund ? f.cost / f.fund * 1000 : null; });
  const sum = k => list.reduce((a, f) => a + f[k], 0);
  const T = {units:sum('units'), fund:sum('fund'), cost:sum('cost'), profit:sum('profit'), loss:sum('loss'), net:sum('net'), wd:sum('wd')};
  T.cash = T.wd - T.cost; T.roi = T.cost ? T.cash / T.cost * 100 : null; T.roe = T.fund ? T.net / T.fund * 100 : null;
  T.payback = T.cost ? T.wd / T.cost * 100 : 0; T.perK = T.fund ? T.cost / T.fund * 1000 : 0;
  const st = {};
  rows.forEach(r => { const o = st[r.status] || (st[r.status] = {units:0, cost:0}); o.units += r.qty; o.cost += r.cost; });
  return {rows, list, wds, T, st};
}

/* ---------- util chart ---------- */
function niceMax(max){
  if (!(max > 0)) return 4;
  const raw = max * 1.1 / 4, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const k = [1,1.25,1.5,2,2.5,3,4,5,6,7.5,10].find(k => k * mag >= raw - 1e-9);
  return k * mag * 4;
}
const empty = msg => `<div class="cro-empty">${msg}</div>`;
function axis(W, H, L, R, Tp, B, ymax){
  let s = '';
  for (let i = 0; i <= 4; i++) {
    const y = Tp + (1 - i / 4) * (H - Tp - B);
    s += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" style="stroke:var(--line);stroke-width:1${i ? ';stroke-dasharray:3 4' : ''}"/><text x="${L - 8}" y="${y + 3}" text-anchor="end">${fmtAx(ymax / 4 * i)}</text>`;
  }
  return s;
}

/* ---------- renderer ---------- */
function kpi(label, value, sub, ac, color, extra){
  return `<div class="intel-card cro-kpi" style="--ac:${ac}"><small>${label}</small><strong style="color:${color || 'var(--text)'}">${value}</strong><p>${sub}</p>${extra || ''}</div>`;
}
function renderKpis(D){
  const {T, st} = D, fx = num(S.fx);
  const alt = v => fx > 0 ? `<span class="alt">≈ ${idr(v * fx)}</span>` : '';
  const pb = Math.max(0, Math.min(100, T.payback));
  const meter = `<div class="intel-meter"><i style="width:${pb}%;background:${T.payback >= 100 ? 'var(--green)' : T.payback >= 50 ? 'var(--amber)' : 'var(--cyan)'}"></i></div>`;
  const act = (st.active ? st.active.units : 0) + (st.funded ? st.funded.units : 0) + (st.passed ? st.passed.units : 0), br = st.breached ? st.breached.units : 0;
  $('croKpis').innerHTML = [
    kpi('Total Modal', usd(T.cost), `${T.units} unit akun · funding ${usd(T.fund)}`, 'var(--amber)', 'var(--amber)', alt(T.cost)),
    kpi('Total Profit', usd(T.profit), 'Akumulasi profit trading', 'var(--green)', T.profit > 0 ? 'var(--green)' : 'var(--muted)'),
    kpi('Total Loss', T.loss ? '−' + usd(T.loss) : usd(0), 'Akumulasi loss trading', 'var(--red)', T.loss > 0 ? 'var(--red)' : 'var(--muted)'),
    kpi('Net Profit / Loss', usd(T.net, true), 'Profit − Loss (hasil trading)', 'var(--cyan)', tone(T.net), alt(T.net)),
    kpi('Total Withdrawal', usd(T.wd), `${D.wds.length} penarikan tercatat`, 'var(--blue)', 'var(--blue)', alt(T.wd)),
    kpi('Net Cash', usd(T.cash, true), 'Withdrawal − Modal (uang riil)', 'var(--purple)', tone(T.cash), alt(T.cash)),
    kpi('ROI Realisasi', pct(T.roi, true), 'Net cash ÷ total modal', 'var(--green)', T.roi == null ? 'var(--muted)' : tone(T.roi)),
    kpi('ROE Trading', pct(T.roe, true), 'Net P/L ÷ total funding akun', 'var(--cyan)', T.roe == null ? 'var(--muted)' : tone(T.roe)),
    kpi('Break-even', pct(T.payback), T.payback >= 100 ? 'Modal sudah kembali' : `Sisa ${usd(Math.max(0, T.cost - T.wd))} untuk impas`, 'var(--gold)', T.payback >= 100 ? 'var(--green)' : 'var(--text)', meter),
    kpi('Biaya / $1K Funding', usd(T.perK), `${act} aktif · ${br} breached dari ${T.units} unit`, 'var(--amber)')
  ].join('');
}
function renderFlow(D){
  const T = D.T;
  const items = [['Modal', -T.cost, 'var(--amber)'], ['Profit', T.profit, 'var(--green)'], ['Loss', -T.loss, 'var(--red)'], ['Net P/L', T.net, T.net >= 0 ? 'var(--green)' : 'var(--red)'], ['Withdrawal', T.wd, 'var(--blue)'], ['Net Cash', T.cash, T.cash >= 0 ? 'var(--cyan)' : 'var(--red)']];
  const max = Math.max(1, ...items.map(i => Math.abs(i[1])));
  $('croFlow').innerHTML = items.map(([l, v, c]) => {
    const w = Math.abs(v) / max * 50;
    return `<div class="cro-row"><div class="lb">${l}</div><div class="cro-track div"><i style="background:${c};${v >= 0 ? 'left:50%' : 'right:50%'};width:${w}%"></i></div><div class="vl" style="color:${v === 0 ? 'var(--muted)' : c}">${usd(v, l !== 'Modal' && l !== 'Loss')}</div></div>`;
  }).join('') + `<p class="cro-note">Bar kiri = pengeluaran / kerugian, bar kanan = pemasukan. Net Cash negatif berarti total modal belum kembali.</p>`;
}
function renderInsights(D){
  const {T, list, st} = D, out = [];
  const top = [...list].sort((a, b) => b.cost - a.cost)[0];
  if (top && T.cost) out.push(['var(--amber)', `Pengeluaran terbesar: <b>${esc(top.name)}</b> ${usd(top.cost)} (${(top.cost / T.cost * 100).toFixed(1)}% dari total modal).`]);
  const pk = list.filter(f => f.perK != null && f.fund > 0).sort((a, b) => a.perK - b.perK);
  if (pk.length > 1) out.push(['var(--green)', `Biaya per $1K funding termurah: <b>${esc(pk[0].name)}</b> (${usd(pk[0].perK)}); termahal: <b>${esc(pk[pk.length - 1].name)}</b> (${usd(pk[pk.length - 1].perK)}). Rata-rata portofolio ${usd(T.perK)}.`]);
  if (st.breached && T.cost) out.push(['var(--red)', `Modal di akun breached: <b>${usd(st.breached.cost)}</b> (${(st.breached.cost / T.cost * 100).toFixed(1)}% dari total modal) — dihitung sebagai biaya hangus.`]);
  if (T.cost) out.push([T.wd >= T.cost ? 'var(--green)' : 'var(--cyan)', T.wd >= T.cost ? `Break-even tercapai: withdrawal ${usd(T.wd)} melampaui total modal ${usd(T.cost)}.` : `Butuh withdrawal <b>${usd(T.cost - T.wd)}</b> lagi untuk break-even (${T.payback.toFixed(1)}% tercapai).`]);
  const un = st.unset ? st.unset.units : 0;
  if (un) out.push(['var(--faint)', `${un} unit belum punya status. Ubah di Ledger agar breakdown status akurat.`]);
  if (!T.profit && !T.loss && !T.wd) out.push(['var(--amber)', 'Profit, loss, dan withdrawal belum diisi, jadi ROI & ROE masih menunjukkan hasil dari modal saja. Isi di Ledger dan Log Withdrawal.']);
  $('croInsights').innerHTML = out.map(([c, t]) => `<div style="--ac:${c}">${t}</div>`).join('');
}
function renderDonut(D){
  const items = D.list.filter(f => f.cost > 0).sort((a, b) => b.cost - a.cost), T = D.T;
  if (!items.length) { $('croDonut').innerHTML = empty('Belum ada data modal.'); return; }
  const R = 70, C = 2 * Math.PI * R; let off = 0;
  const segs = items.map(f => {
    const len = f.cost / T.cost * C, gap = items.length > 1 ? Math.min(2.5, len * 0.3) : 0;
    const s = `<circle cx="100" cy="100" r="${R}" fill="none" stroke="${f.color}" stroke-width="26" stroke-dasharray="${Math.max(0, len - gap)} ${C - Math.max(0, len - gap)}" stroke-dashoffset="${-off}" transform="rotate(-90 100 100)"><title>${esc(f.name)}: ${usd(f.cost)} (${(f.cost / T.cost * 100).toFixed(1)}%)</title></circle>`;
    off += len; return s;
  }).join('');
  const svg = `<svg class="cro-svg" viewBox="0 0 200 200" style="max-width:210px" role="img" aria-label="Alokasi modal per prop firm"><circle cx="100" cy="100" r="${R}" fill="none" style="stroke:var(--line)" stroke-width="26"/>${segs}<text x="100" y="94" text-anchor="middle" class="cap">TOTAL MODAL</text><text x="100" y="114" text-anchor="middle" class="big">${usd(T.cost)}</text></svg>`;
  const leg = items.map(f => `<div><i style="background:${f.color}"></i><span title="${esc(f.name)}">${esc(f.name)}</span><b>${usd(f.cost)}</b><em>${(f.cost / T.cost * 100).toFixed(1)}%</em></div>`).join('');
  $('croDonut').innerHTML = `<div class="cro-donut">${svg}<div class="cro-leg">${leg}</div></div>`;
}
function renderPerK(D){
  const items = D.list.filter(f => f.perK != null && f.fund > 0).sort((a, b) => a.perK - b.perK);
  if (!items.length) { $('croPerK').innerHTML = empty('Belum ada data funding.'); return; }
  const max = Math.max(...items.map(f => f.perK), D.T.perK), avg = D.T.perK / max * 100;
  $('croPerK').innerHTML = items.map(f => `<div class="cro-row"><div class="lb" title="${esc(f.name)}"><i style="background:${f.color}"></i>${esc(f.name)}</div><div class="cro-track"><i style="left:0;width:${f.perK / max * 100}%;background:${f.color}"></i><b style="left:${avg}%"></b></div><div class="vl">${usd(f.perK)}</div></div>`).join('') +
    `<p class="cro-note">Rata-rata portofolio <b style="color:var(--text)">${usd(D.T.perK)}</b> per $1K funding. Makin kecil makin murah, tetapi aturan drawdown & profit target tiap firm berbeda.</p>`;
}
function renderTimeline(D){
  const by = {}; let undated = 0, undUnits = 0;
  D.rows.forEach(r => { if (/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) by[r.date] = (by[r.date] || 0) + r.cost; else { undated += r.cost; undUnits += r.qty; } });
  const ds = Object.keys(by).sort();
  if (!ds.length) { $('croTimeline').innerHTML = empty('Belum ada tanggal pada akun. Isi kolom Tanggal di Ledger.'); return; }
  let cum = 0; const pts = ds.map(d => ({d, t:Date.parse(d + 'T00:00:00Z'), add:by[d], cum:(cum += by[d])}));
  const W = 640, H = 260, L = 54, R = 22, Tp = 26, B = 34, pw = W - L - R, ph = H - Tp - B, ymax = niceMax(cum);
  const t0 = pts[0].t, span = pts[pts.length - 1].t - t0;
  const X = t => pts.length === 1 || !span ? L + pw / 2 : L + (t - t0) / span * pw, Y = v => Tp + (1 - v / ymax) * ph;
  let line = `M${X(pts[0].t)},${Y(0)}`; pts.forEach(p => { line += ` H${X(p.t)} V${Y(p.cum)}`; });
  const area = line + ` V${Y(0)} H${X(pts[0].t)} Z`;
  let lastX = -99;
  const dots = pts.map(p => {
    const x = X(p.t), y = Y(p.cum); let lab = '';
    if (x - lastX >= 52) { lab = `<text x="${x}" y="${H - 12}" text-anchor="middle">${+p.d.slice(8)} ${MON[+p.d.slice(5, 7) - 1]}</text>`; lastX = x; }
    return `<circle cx="${x}" cy="${y}" r="4.5" style="fill:var(--amber);stroke:var(--surface);stroke-width:2"><title>${fmtDate(p.d)}: +${usd(p.add)} → kumulatif ${usd(p.cum)}</title></circle><text class="vlab" x="${x}" y="${y - 10}" text-anchor="middle">${usd(p.cum)}</text>${lab}`;
  }).join('');
  $('croTimeline').innerHTML = `<svg class="cro-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Akumulasi modal"><defs><linearGradient id="croGA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb02e" stop-opacity=".38"/><stop offset="1" stop-color="#ffb02e" stop-opacity=".02"/></linearGradient></defs>${axis(W, H, L, R, Tp, B, ymax)}<path d="${area}" fill="url(#croGA)"/><path d="${line}" fill="none" style="stroke:var(--amber);stroke-width:2.2" stroke-linejoin="round"/>${dots}</svg>` +
    (undated ? `<p class="cro-note">${undUnits} unit senilai ${usd(undated)} belum punya tanggal sehingga tidak masuk kurva.</p>` : '');
}
function renderStatus(D){
  const {st, T} = D, keys = ST_ORDER.filter(k => st[k]);
  if (!keys.length) { $('croStatus').innerHTML = empty('Belum ada akun.'); return; }
  const stack = keys.map(k => `<i style="width:${st[k].units / T.units * 100}%;background:${ST_COLOR[k]}" title="${ST[k].t}: ${st[k].units} unit"></i>`).join('');
  const rowsH = keys.map(k => `<div class="cro-st"><span class="intel-status ${ST[k].k}">${ST[k].t}</span><span class="u">${st[k].units} unit · ${(st[k].units / T.units * 100).toFixed(1)}%</span><span class="u">${T.cost ? (st[k].cost / T.cost * 100).toFixed(1) : '0.0'}% modal</span><span class="c">${usd(st[k].cost)}</span></div>`).join('');
  const br = st.breached ? st.breached.units : 0;
  $('croStatus').innerHTML = `<div class="cro-stack">${stack}</div>${rowsH}<p class="cro-note">Breach rate: <b style="color:var(--text)">${(br / T.units * 100).toFixed(1)}%</b> (${br} dari ${T.units} unit). Unit “Belum diisi” ikut dihitung di penyebut.</p>`;
}
function renderPayback(D){
  const T = D.T, by = {};
  D.wds.forEach(w => { const m = String(w.date || '').slice(0, 7); if (/^\d{4}-\d{2}$/.test(m)) by[m] = (by[m] || 0) + w.amount; });
  const ks = Object.keys(by).sort();
  if (!ks.length) { $('croPayback').innerHTML = empty(`Belum ada withdrawal tercatat.<br>Tambahkan lewat tombol “💸 Withdrawal”. Target break-even: ${usd(T.cost)}.`); return; }
  const now = new Date(), nowK = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0'), end = ks[ks.length - 1] > nowK ? ks[ks.length - 1] : nowK;
  const months = []; let [y, m] = ks[0].split('-').map(Number);
  for (;;) { const k = y + '-' + String(m).padStart(2, '0'); months.push(k); if (k >= end || months.length >= 36) break; if (++m > 12) { m = 1; y++; } }
  let c = 0; const monthly = months.map(k => by[k] || 0), cumA = monthly.map(v => (c += v));
  const W = 640, H = 260, L = 54, R = 22, Tp = 26, B = 34, pw = W - L - R, ph = H - Tp - B, ymax = niceMax(Math.max(T.cost, cumA[cumA.length - 1], ...monthly));
  const n = months.length, Xc = i => L + (i + .5) * pw / n, Y = v => Tp + (1 - v / ymax) * ph, bw = Math.min(34, pw / n * .55);
  const bars = months.map((k, i) => monthly[i] ? `<rect x="${Xc(i) - bw / 2}" y="${Y(monthly[i])}" width="${bw}" height="${Y(0) - Y(monthly[i])}" rx="3" style="fill:var(--cyan);opacity:.85"><title>${MON[+k.slice(5) - 1]} ${k.slice(0, 4)}: ${usd(monthly[i])}</title></rect>` : '').join('');
  const step = Math.ceil(n / 8), xl = months.map((k, i) => i % step === 0 ? `<text x="${Xc(i)}" y="${H - 12}" text-anchor="middle">${MON[+k.slice(5) - 1]} ${k.slice(2, 4)}</text>` : '').join('');
  const cl = cumA.map((v, i) => `${i ? 'L' : 'M'}${Xc(i)},${Y(v)}`).join(' ');
  const cd = cumA.map((v, i) => `<circle cx="${Xc(i)}" cy="${Y(v)}" r="3.5" style="fill:var(--green);stroke:var(--surface);stroke-width:1.5"><title>Kumulatif ${usd(v)}</title></circle>`).join('');
  const be = Y(T.cost);
  $('croPayback').innerHTML = `<svg class="cro-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Payback withdrawal">${axis(W, H, L, R, Tp, B, ymax)}${bars}<line x1="${L}" x2="${W - R}" y1="${be}" y2="${be}" style="stroke:var(--amber);stroke-width:1.6" stroke-dasharray="6 5"/><text x="${W - R}" y="${be - 6}" text-anchor="end" style="fill:var(--amber);font-weight:700">Break-even ${usd(T.cost)}</text><path d="${cl}" fill="none" style="stroke:var(--green);stroke-width:2.2" stroke-linejoin="round"/>${cd}${xl}</svg><div class="cro-lg"><span><i style="background:var(--cyan)"></i>Withdrawal bulanan</span><span><i style="background:var(--green)"></i>Kumulatif</span><span><i style="background:var(--amber)"></i>Total modal</span></div>`;
}
function renderWdLog(D){
  $('croWdSum').textContent = `${D.wds.length} entri · total ${usd(D.T.wd)}`;
  if (!D.wds.length) { $('croWdLog').innerHTML = empty('Belum ada withdrawal.'); return; }
  const rows = [...D.wds].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  $('croWdLog').innerHTML = `<div class="table-scroll" style="max-height:300px"><table class="cro-table" style="min-width:560px"><thead><tr><th>Tanggal</th><th>Firm</th><th class="n">Jumlah</th><th>Catatan</th><th></th></tr></thead><tbody>${rows.map(w => `<tr><td><input class="cro-in" type="date" data-wid="${esc(w.id)}" data-wf="date" value="${esc(w.date || '')}"></td><td><input class="cro-in" list="croFirmList" data-wid="${esc(w.id)}" data-wf="firm" value="${esc(w.firm || '')}"></td><td class="n"><input class="cro-in num" type="number" min="0" step="any" style="min-width:90px;color:var(--green)" data-wid="${esc(w.id)}" data-wf="amount" value="${w.amount}"></td><td><input class="cro-in" data-wid="${esc(w.id)}" data-wf="note" value="${esc(w.note || '')}"></td><td><button class="cro-x" data-cro="del-wd" data-id="${esc(w.id)}" title="Hapus" type="button">✕</button></td></tr>`).join('')}</tbody></table></div>`;
}
function renderFirmTable(D){
  const rows = [...D.list].sort((a, b) => b.cost - a.cost), T = D.T, c = v => `style="color:${tone(v)}"`;
  const body = rows.map(f => `<tr><td><span class="firm"><i style="background:${f.color}"></i>${esc(f.name)}</span></td><td class="n">${f.units}</td><td class="n">${usd(f.fund)}</td><td class="n">${usd(f.cost)}</td><td class="n">${T.cost ? (f.cost / T.cost * 100).toFixed(1) : '0.0'}%</td><td class="n">${usd(f.profit)}</td><td class="n">${f.loss ? '−' + usd(f.loss) : usd(0)}</td><td class="n" ${c(f.net)}>${usd(f.net, true)}</td><td class="n">${usd(f.wd)}</td><td class="n" ${c(f.cash)}>${usd(f.cash, true)}</td><td class="n" ${c(f.roi || 0)}>${pct(f.roi, true)}</td><td class="n" ${c(f.roe || 0)}>${pct(f.roe, true)}</td></tr>`).join('');
  $('croFirmTable').innerHTML = `<table class="cro-table" style="min-width:1040px"><thead><tr><th>Prop Firm</th><th class="n">Unit</th><th class="n">Funding</th><th class="n">Modal</th><th class="n">% Modal</th><th class="n">Profit</th><th class="n">Loss</th><th class="n">Net P/L</th><th class="n">Withdrawal</th><th class="n">Net Cash</th><th class="n">ROI</th><th class="n">ROE</th></tr></thead><tbody>${body}</tbody><tfoot><tr><td>TOTAL</td><td class="n">${T.units}</td><td class="n">${usd(T.fund)}</td><td class="n">${usd(T.cost)}</td><td class="n">100%</td><td class="n">${usd(T.profit)}</td><td class="n">${T.loss ? '−' + usd(T.loss) : usd(0)}</td><td class="n" ${c(T.net)}>${usd(T.net, true)}</td><td class="n">${usd(T.wd)}</td><td class="n" ${c(T.cash)}>${usd(T.cash, true)}</td><td class="n" ${c(T.roi || 0)}>${pct(T.roi, true)}</td><td class="n" ${c(T.roe || 0)}>${pct(T.roe, true)}</td></tr></tfoot></table>`;
}
function renderLedger(D){
  const old = $('croLedger').querySelector('.table-scroll'), top = old ? old.scrollTop : 0, left = old ? old.scrollLeft : 0;
  const q = U.q.trim().toLowerCase();
  const firmColor = {}; D.list.forEach(f => firmColor[f.name] = f.color);
  const rows = D.rows.filter(r => !q || [r.firm, r.plan, r.note, ST[r.status].t].join(' ').toLowerCase().includes(q));
  const t = (r, f) => `<input class="cro-in" data-id="${esc(r.id)}" data-f="${f}" value="${esc(r[f] ?? '')}">`;
  const nn = (r, f, w) => `<input class="cro-in num" type="number" min="0" step="any" style="min-width:${w || 72}px" data-id="${esc(r.id)}" data-f="${f}" value="${r[f]}">`;
  const body = rows.map(r => `<tr>
    <td><span class="firm" style="min-width:130px"><i style="background:${firmColor[String(r.firm || '').trim() || '—'] || 'var(--muted)'}"></i>${t(r, 'firm')}</span></td>
    <td style="min-width:170px">${t(r, 'plan')}</td>
    <td class="n">${nn(r, 'size', 80)}</td><td class="n">${nn(r, 'qty', 46)}</td>
    <td class="n">${nn(r, 'cost', 78)}</td>
    <td><select class="cro-in sel" data-id="${esc(r.id)}" data-f="status">${ST_ORDER.map(k => `<option value="${k}"${r.status === k ? ' selected' : ''}>${ST[k].t}</option>`).join('')}</select></td>
    <td><input class="cro-in" type="date" data-id="${esc(r.id)}" data-f="date" value="${esc(r.date || '')}"></td>
    <td class="n">${nn(r, 'profit', 78)}</td><td class="n">${nn(r, 'loss', 78)}</td>
    <td class="n" style="color:${tone(r.net)}">${usd(r.net, true)}</td>
    <td class="n" style="color:${tone(r.net)}">${r.fund ? pct(r.net / r.fund * 100, true) : '—'}</td>
    <td style="min-width:170px">${t(r, 'note')}</td>
    <td><button class="cro-x" data-cro="del-row" data-id="${esc(r.id)}" title="Hapus akun" type="button">✕</button></td></tr>`).join('');
  $('croLedger').innerHTML = `<div class="table-scroll" style="max-height:620px"><table class="cro-table" style="min-width:1450px"><thead><tr><th>Prop Firm</th><th>Paket</th><th class="n">Ukuran</th><th class="n">Unit</th><th class="n">Modal (USD)</th><th>Status</th><th>Tanggal</th><th class="n">Profit</th><th class="n">Loss</th><th class="n">Net P/L</th><th class="n">ROE</th><th>Catatan</th><th></th></tr></thead><tbody>${body || '<tr><td colspan="13" style="text-align:center;color:var(--faint);padding:22px">Tidak ada akun yang cocok.</td></tr>'}</tbody></table></div>`;
  const sc = $('croLedger').querySelector('.table-scroll'); if (sc) { sc.scrollTop = top; sc.scrollLeft = left; }
}
function render(){
  const ok = ownerOK();
  $('croLock').hidden = ok; $('croBody').hidden = !ok;
  $('croTools').hidden = false;
  syncOwnerControls(ok);
  if (!ok) return;
  const D = compute();
  const fx = $('croFx'); if (fx && document.activeElement !== fx) fx.value = S.fx || '';
  $('croFirmList').innerHTML = [...new Set([...PROP_FIRM_OPTIONS, ...D.list.map(f => f.name)])].map(f => `<option value="${esc(f)}"></option>`).join('');
  renderKpis(D); renderFlow(D); renderInsights(D); renderDonut(D); renderPerK(D); renderTimeline(D); renderStatus(D); renderPayback(D); renderWdLog(D); renderFirmTable(D); renderLedger(D);
}

/* ---------- interaksi ---------- */
function download(name, text, type){
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], {type}));
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
}
const csvc = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
function exportCsv(){
  const D = compute();
  const a = [['Prop Firm','Paket','Ukuran Akun','Unit','Modal Total (USD)','Status','Tanggal','Profit','Loss','Net P/L','Catatan']].concat(D.rows.map(r => [r.firm, r.plan, r.size, r.qty, r.cost, ST[r.status].t, r.date, r.profit, r.loss, r.net, r.note]));
  a.push([]); a.push(['Withdrawal','Tanggal','Prop Firm','Jumlah (USD)','Catatan']);
  D.wds.forEach(w => a.push(['', w.date, w.firm, w.amount, w.note]));
  a.push([]); a.push(['TOTAL','Modal',D.T.cost,'Profit',D.T.profit,'Loss',D.T.loss,'Net P/L',D.T.net,'Withdrawal',D.T.wd,'Net Cash',D.T.cash,'ROI %',D.T.roi == null ? '' : D.T.roi.toFixed(2),'ROE %',D.T.roe == null ? '' : D.T.roe.toFixed(2)]);
  download('trading-cost-roi-' + new Date().toISOString().slice(0, 10) + '.csv', '\ufeff' + a.map(r => r.map(csvc).join(',')).join('\n'), 'text/csv;charset=utf-8');
}
function toggle(id, other){ const el = $(id), show = el.hidden; el.hidden = !show; if (other) $(other).hidden = true; if (show) el.scrollIntoView({behavior:'smooth', block:'nearest'}); }
function saveAcc(){
  const firm = canonicalFirm($('croFFirm').value.trim()), cost = num($('croFCost').value);
  if (!firm) { $('croFFirm').focus(); return; }
  S.rows.push({id:uid(), firm, plan:$('croFPlan').value.trim(), size:num($('croFSize').value), qty:Math.max(1, Math.round(num($('croFQty').value)) || 1), cost, status:$('croFStatus').value, date:$('croFDate').value, note:$('croFNote').value.trim(), profit:0, loss:0});
  ['croFFirm','croFPlan','croFSize','croFCost','croFDate','croFNote'].forEach(i => $(i).value = ''); $('croFQty').value = 1;
  save(); render();
}
function saveWd(){
  const amt = num($('croWAmt').value);
  if (!(amt > 0)) { $('croWAmt').focus(); return; }
  S.wd.push({id:uid(), date:$('croWDate').value || new Date().toISOString().slice(0, 10), firm:canonicalFirm($('croWFirm').value.trim()), amount:amt, note:$('croWNote').value.trim()});
  ['croWAmt','croWNote','croWFirm'].forEach(i => $(i).value = ''); save(); render();
}
$('croFStatus').innerHTML = ST_ORDER.map(k => `<option value="${k}"${k === 'purchased' ? ' selected' : ''}>${ST[k].t}</option>`).join('');
$('croWDate').value = new Date().toISOString().slice(0, 10);
/* ---------- ROI PNG: terintegrasi theme/cert-config.js & theme/cert-engine.js (slot ROI) ---------- */
let roiPreviewBlob = null, roiPreviewUrl = '', roiCurrentSize = 'portrait', roiCurrentW = 1080, roiCurrentH = 1350, roiCurrencyMode = 'usd', roiRenderSeq = 0;
const ROI_SIZES = {
  landscape:{w:1600,h:900,label:'Landscape · 16:9 (YouTube / Discord)'},
  square:{w:1080,h:1080,label:'Square · 1:1 (Instagram post)'},
  portrait:{w:1080,h:1350,label:'Portrait · 4:5 (Instagram feed)'},
  story:{w:1080,h:1920,label:'Story · 9:16 (IG / TikTok / Status)'},
  report:{w:1600,h:1200,label:'Report · 4:3 (detail lebih banyak)'},
  custom:{w:1200,h:1200,label:'Custom size'}
};
function ensureRoiPreview(){
  if(document.getElementById('croPngPreview')) return;
  const style=document.createElement('style');
  style.textContent=`#croPngPreview{position:fixed;inset:0;z-index:99999;background:rgba(10,12,14,.88);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:18px}#croPngPreview[hidden]{display:none!important}.cro-png-dialog{width:min(1180px,100%);max-height:96vh;display:flex;flex-direction:column;background:var(--surface,#16191D);border:1px solid rgba(197,164,109,.35);border-radius:18px;overflow:hidden;box-shadow:0 25px 90px rgba(0,0,0,.65);min-width:0}.cro-png-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 18px;border-bottom:1px solid var(--line,rgba(242,239,232,.09));flex-shrink:0}.cro-png-head h3{margin:0;color:var(--text,#F2EFE8);font-size:16px}.cro-png-head p{margin:4px 0 0;color:var(--muted,#A5A7A8);font-size:12px;line-height:1.5}.cro-png-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 16px;border-bottom:1px solid var(--line,rgba(242,239,232,.09));flex-shrink:0}.cro-png-actions button,.cro-png-actions select,.cro-png-actions input{box-sizing:border-box;min-height:38px;border:1px solid var(--line2,rgba(242,239,232,.15));border-radius:9px;padding:8px 11px;background:var(--surface2,#1C2024);color:var(--text,#F2EFE8);font:600 12px inherit;max-width:100%}.cro-png-actions button{cursor:pointer}.cro-png-actions .gold{background:var(--gold,#C5A46D);color:var(--on-gold,#101214);border-color:transparent}.cro-png-size{display:flex;align-items:center;gap:7px;flex-wrap:wrap;color:var(--muted,#A5A7A8);font-size:12px}.cro-png-size select{min-width:210px}.cro-png-custom{display:none;align-items:center;gap:5px}.cro-png-custom.show{display:flex}.cro-png-custom input{width:82px}.cro-png-stage{padding:18px;overflow:auto;display:flex;align-items:flex-start;justify-content:center;background:var(--bg0,#101214);min-height:0}.cro-png-stage img{display:block;width:auto;height:auto;max-width:100%;max-height:calc(96vh - 190px);object-fit:contain;border-radius:8px;box-shadow:0 8px 36px rgba(0,0,0,.5)}.cro-png-close{font-size:22px!important;padding:3px 11px!important;min-width:38px}@media(max-width:650px){#croPngPreview{padding:5px}.cro-png-dialog{max-height:98vh;border-radius:12px}.cro-png-head{padding:11px}.cro-png-actions{padding:9px;gap:6px}.cro-png-actions button{flex:1}.cro-png-size{width:100%}.cro-png-size select{flex:1;min-width:0;width:100%}.cro-png-custom{width:100%}.cro-png-custom input{flex:1;min-width:0;width:50px}.cro-png-stage{padding:8px}.cro-png-stage img{max-height:calc(98vh - 235px)}}`;
  document.head.appendChild(style);
  const wrap=document.createElement('div');wrap.id='croPngPreview';wrap.hidden=true;
  wrap.innerHTML=`<section class="cro-png-dialog" role="dialog" aria-modal="true" aria-labelledby="croPngTitle"><header class="cro-png-head"><div><h3 id="croPngTitle">ROI Portfolio Card · Preview</h3><p>Ubah format untuk platform tujuan. Layout akan disusun ulang otomatis agar teks tidak bertumpuk.</p></div><button class="cro-png-close" data-cro-preview="close" aria-label="Tutup preview">×</button></header><div class="cro-png-actions"><label class="cro-png-size">Ukuran kartu <select id="croPngSize">${Object.entries(ROI_SIZES).map(([k,v])=>`<option value="${k}" ${k==='portrait'?'selected':''}>${v.label} · ${v.w}×${v.h}</option>`).join('')}</select></label><label class="cro-png-size">Mata uang <select id="croPngCurrency"><option value="usd" selected>USD ($)</option><option value="idr">IDR (Rp)</option><option value="both">USD + IDR</option></select></label><div id="croPngCustom" class="cro-png-custom"><input id="croPngW" type="number" min="600" max="2400" step="10" value="1200" aria-label="Lebar gambar"> × <input id="croPngH" type="number" min="600" max="3000" step="10" value="1200" aria-label="Tinggi gambar"> px <button data-cro-preview="apply-size">Terapkan</button></div><button class="gold" data-cro-preview="download">⬇ Download PNG</button><button data-cro-preview="share">↗ Bagikan</button><button data-cro-preview="close">Tutup</button></div><div class="cro-png-stage"><img id="croPngImage" alt="Preview kartu ROI Golden Break Terminal"></div></section>`;
  wrap.addEventListener('click',e=>{if(e.target===wrap||e.target.closest('[data-cro-preview="close"]'))closeRoiPreview();else if(e.target.closest('[data-cro-preview="download"]'))downloadRoiPreview();else if(e.target.closest('[data-cro-preview="share"]'))shareRoiPreview();else if(e.target.closest('[data-cro-preview="apply-size"]')){const w=clampInt($('croPngW').value,600,2400,1200),h=clampInt($('croPngH').value,600,3000,1200);$('croPngW').value=w;$('croPngH').value=h;roiCurrentSize='custom';renderRoiPng(w,h);}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeRoiPreview()});document.body.appendChild(wrap);
  $('croPngSize').addEventListener('change',()=>{roiCurrentSize=$('croPngSize').value;const custom=roiCurrentSize==='custom';$('croPngCustom').classList.toggle('show',custom);if(!custom){const z=ROI_SIZES[roiCurrentSize];renderRoiPng(z.w,z.h);}});
  $('croPngCurrency').addEventListener('change',()=>{roiCurrencyMode=$('croPngCurrency').value;renderRoiPng(roiCurrentW,roiCurrentH);});
}
function clampInt(v,min,max,fallback){const n=Math.round(Number(v));return Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;}
function closeRoiPreview(){const el=document.getElementById('croPngPreview');if(el)el.hidden=true;document.documentElement.style.overflow='';}
function downloadRoiPreview(){if(!roiPreviewBlob)return;const a=document.createElement('a');a.href=URL.createObjectURL(roiPreviewBlob);a.download=`golden-break-roi-${roiCurrentSize}-${new Date().toISOString().slice(0,10)}.png`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);}
async function shareRoiPreview(){if(!roiPreviewBlob)return;const file=new File([roiPreviewBlob],`golden-break-roi-${roiCurrentSize}-${new Date().toISOString().slice(0,10)}.png`,{type:'image/png'});try{if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'Golden Break Terminal — ROI Portfolio',text:'Portfolio snapshot Trading Cost & ROI Tracker'});return;}}catch(e){if(e?.name==='AbortError')return;}downloadRoiPreview();}

/* ---------- kartu PNG portrait: desain soft ---------- */
function drawRoiSoft(ctx,W,H,d){
  const {T,firms,wds,money,fx,mode}=d;
  const C={card:'#171B21',head:'#1D2229',line:'rgba(236,232,223,.08)',gold:'#C9AE78',gold2:'#E4D3A8',text:'#ECE8DF',mut:'#A2A7B0',faint:'#737984',green:'#72C6A1',red:'#E08580'};
  const SERIF='"Playfair Display",Georgia,serif',SANS='"DM Sans",Inter,system-ui,sans-serif';
  const k=Math.min(W/1080,H/1920);
  const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#14171D');bg.addColorStop(1,'#0C0E12');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  const gl=ctx.createRadialGradient(W*.85,0,0,W*.85,0,W*.8);gl.addColorStop(0,'rgba(201,174,120,.13)');gl.addColorStop(1,'rgba(201,174,120,0)');ctx.fillStyle=gl;ctx.fillRect(0,0,W,H);
  ctx.save();ctx.translate((W-1080*k)/2,(H-1920*k)/2);ctx.scale(k,k);
  const box=(x,y,w,h,r,fill,stroke)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();}};
  const tx=(t,x,y,size,color,o={})=>{const {w='500',a='left',max=2000,font=SANS}=o;let z=size;t=String(t);ctx.font=`${w} ${z}px ${font}`;while(z>10&&ctx.measureText(t).width>max){z-=.5;ctx.font=`${w} ${z}px ${font}`;}ctx.fillStyle=color;ctx.textAlign=a;ctx.textBaseline='alphabetic';ctx.fillText(t,x,y,max);};
  const rule=(x1,y,x2)=>{ctx.fillStyle=C.line;ctx.fillRect(x1,y,x2-x1,1.5);};
  const tone=v=>v==null||!v?C.mut:v>0?C.green:C.red;
  const L=48,R=1032,CW=R-L;

  // header
  box(L,52,100,100,24,'rgba(201,174,120,.12)','rgba(201,174,120,.45)');tx('GB',L+50,118,46,C.gold2,{w:'700',a:'center',font:SERIF});
  tx('Trading Cost & ROI',172,100,44,C.text,{w:'700',font:SERIF,max:560});tx('GOLDEN BREAK CAPITAL',172,138,19,C.gold,{w:'600'});
  tx(new Date().toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'}),R,100,22,C.text,{a:'right'});tx('Portfolio Report',R,134,18,C.faint,{a:'right'});
  rule(L,184,R);

  // performa
  box(L,212,CW,286,26,C.card,C.line);
  tx('PERFORMA PORTOFOLIO',84,260,17,C.gold,{w:'700'});
  [['ROI Realisasi',T.roi,'Net cash ÷ modal',84],['ROE Trading',T.roe,'Net P/L ÷ total funding',576]].forEach(([n,v,sub,x])=>{tx(n,x,306,21,C.mut);tx(pct(v,true),x,380,70,tone(v),{w:'700',max:420});tx(sub,x,414,18,C.faint);});
  ctx.fillStyle=C.line;ctx.fillRect(540,290,1.5,124);
  tx('Payback',84,450,18,C.mut);tx(`Withdrawal setara ${pct(T.payback)} dari modal`,996,450,18,C.text,{a:'right'});
  box(84,464,912,10,5,'rgba(236,232,223,.09)');const pw=912*Math.max(0,Math.min(100,T.payback||0))/100;if(pw>0)box(84,464,Math.max(10,pw),10,5,C.gold);

  // ringkasan 4 x 2
  const wdAcc=new Set(wds.map(w=>w.firm)).size;
  [['Total Modal',money(T.cost),C.gold2],['Total Withdrawal',money(T.wd),C.text],['Total Profit',money(T.profit),T.profit?C.green:C.mut],['Total Loss',money(T.loss),T.loss?C.red:C.mut],
   ['Net Trading P/L',money(T.net,true),tone(T.net)],['Net Cash',money(T.cash,true),tone(T.cash)],['Unit Akun',T.units,C.text],['Akun dengan WD',wdAcc,C.text]]
  .forEach(([n,v,c],i)=>{const w=(CW-42)/4,x=L+(i%4)*(w+14),y=518+Math.floor(i/4)*120;box(x,y,w,106,18,C.card,C.line);tx(n,x+20,y+40,17,C.mut,{max:w-36});tx(v,x+20,y+80,27,c,{w:'700',max:w-36});});

  // judul kartu tabel
  const panel=(y,h,title,info)=>{box(L,y,CW,h,26,C.card,C.line);box(84,y+28,4,24,2,C.gold);tx(title,102,y+48,24,C.text,{w:'700'});tx(info,996,y+47,18,C.faint,{a:'right'});};

  // prop firm
  const n=Math.min(7,firms.length),more=firms.length-n,fy=766,fh=120+Math.max(1,n)*64+(more?42:8);
  panel(fy,fh,'Prop Firm Portfolio',`${firms.length} firm tercatat`);
  box(64,fy+72,952,40,10,C.head);
  const col=[430,556,678,810];
  tx('Prop Firm',100,fy+98,16,C.gold,{w:'600'});['Modal','Profit','Loss','Net P/L'].forEach((h,i)=>tx(h,col[i],fy+98,16,C.gold,{w:'600',a:'right'}));tx('ROI',920,fy+98,16,C.gold,{w:'600',a:'center'});
  if(!n)tx('Belum ada data akun.',100,fy+154,19,C.mut);
  firms.slice(0,n).forEach((f,i)=>{const y=fy+120+i*64;box(84,y+15,5,34,3,f.color||C.gold);
    tx(f.name,102,y+40,21,C.text,{w:'700',max:178});
    tx(money(f.cost),col[0],y+39,18,C.text,{a:'right',max:142});tx(money(f.profit),col[1],y+39,18,f.profit?C.green:C.faint,{a:'right',max:116});
    tx(money(f.loss),col[2],y+39,18,f.loss?C.red:C.faint,{a:'right',max:112});tx(money(f.net,true),col[3],y+39,18,tone(f.net),{w:'600',a:'right',max:122});
    const c=tone(f.roi);box(848,y+15,144,34,17,c+'18',c+'55');tx(pct(f.roi,true),920,y+39,18,c,{w:'700',a:'center',max:128});
    if(i<n-1)rule(84,y+63,996);});
  if(more)tx(`+ ${more} firm lainnya tidak ditampilkan pada format ini`,84,fy+fh-18,17,C.faint);

  // withdrawal
  const wy=fy+fh+22,fit=Math.max(1,Math.floor((1782-wy-120-42)/58)),m=Math.min(wds.length,fit),rest=wds.length-m,wh=120+Math.max(1,m)*58+(rest?42:8);
  panel(wy,wh,'Withdrawal History',`${wds.length} transaksi · ${wdAcc} akun terkait`);
  box(64,wy+72,952,40,10,C.head);
  [['Tanggal',100],['Prop Firm',290],['Keterangan',560]].forEach(([h,x])=>tx(h,x,wy+98,16,C.gold,{w:'600'}));tx('Nominal',996,wy+98,16,C.gold,{w:'600',a:'right'});
  if(!m)tx('Belum ada withdrawal yang dicatat.',100,wy+154,19,C.mut);
  wds.slice(0,m).forEach((w,i)=>{const y=wy+120+i*58;tx(fmtDate(w.date),100,y+37,19,C.mut,{max:170});tx(w.firm||'—',290,y+37,20,C.text,{w:'600',max:250});tx(w.note||'Withdrawal',560,y+37,19,C.mut,{max:200});
    tx(money(w.amount),996,y+37,23,C.gold2,{w:'700',a:'right',max:210});if(i<m-1)rule(84,y+57,996);});
  if(rest)tx(`+ ${rest} transaksi lainnya ada di tracker`,84,wy+wh-18,17,C.faint);

  // footer
  rule(L,1806,R);tx('GOLDEN BREAK CAPITAL',L,1848,19,C.gold,{w:'700'});
  tx('Data bersumber dari tracker, bukan laporan resmi prop firm.',L,1880,17,C.faint,{max:720});
  if(mode!=='usd'){tx('Kurs USD/IDR',R,1848,16,C.faint,{a:'right'});tx('Rp '+Math.round(fx).toLocaleString('id-ID'),R,1880,20,C.text,{w:'600',a:'right'});}
  ctx.restore();
}
function roiFinish(canvas,seq,W,H){
  return new Promise(resolve=>canvas.toBlob(blob=>{
    if(seq!==roiRenderSeq){resolve(false);return;}
    if(!blob){alert('Gagal membuat PNG. Coba browser terbaru.');resolve(false);return;}
    roiPreviewBlob=blob;
    if(roiPreviewUrl)URL.revokeObjectURL(roiPreviewUrl);
    roiPreviewUrl=URL.createObjectURL(blob);
    const img=$('croPngImage');img.src=roiPreviewUrl;img.style.aspectRatio=`${W}/${H}`;
    resolve(true);
  },'image/png'));
}
async function renderRoiPng(W,H){
  roiCurrentW=W;roiCurrentH=H;
  const seq=++roiRenderSeq;
  const D=compute(),T=D.T,firms=(D.list||[]).slice().sort((a,b)=>Math.abs(b.cost||0)-Math.abs(a.cost||0)),wds=(D.wds||[]).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const ctx=canvas.getContext('2d');if(!ctx){alert('Browser tidak mendukung pembuatan gambar.');return;}
  try{await Promise.race([Promise.all(['700 28px "Playfair Display"','700 24px "DM Sans"','600 16px "DM Sans"','500 14px "DM Sans"','700 24px Inter','600 16px "JetBrains Mono"','500 14px "JetBrains Mono"'].map(f=>document.fonts.load(f))),new Promise(r=>setTimeout(r,1800))]);}catch(e){}
  if(seq!==roiRenderSeq)return false;

  const eng=window.GBC_CERT_ENGINE;
  const theme=eng&&typeof eng.getTheme==='function'?eng.getTheme('ROI'):{
    brand:{monogram:'GB',name:'GOLDEN BREAK CAPITAL'},
    plateText:'ROI AUDIT',
    palette:{bgTop:'#161A1E',bgMid:'#101214',bgBottom:'#0C0E10',surface:'#1C2024',surfaceAlt:'#14171B',border:'rgba(197,164,109,0.26)',borderSoft:'rgba(242,239,232,0.10)',goldLight:'#EFE2BC',goldMid:'#C5A46D',goldDark:'#8C6B32',textMain:'#F2EFE8',textMuted:'#A5A7A8',textFaint:'#74787D',positive:'#34D399',negative:'#EF6270',glowColor:'rgba(197,164,109,0.10)'},
    fonts:{headline:'"Playfair Display",Georgia,serif',body:'"DM Sans","Inter",system-ui,sans-serif',display:'"DM Sans","Inter",sans-serif',mono:'"JetBrains Mono",ui-monospace,monospace'}
  };
  const PAL=theme.palette,FNT=theme.fonts,BRD=theme.brand||{monogram:'GB',name:'GOLDEN BREAK CAPITAL'};
  const HD=FNT.headline,UI=FNT.body,MN=FNT.mono;
  const C={bg:PAL.bgMid,bgTop:PAL.bgTop,bgBot:PAL.bgBottom,card:PAL.surface,card2:PAL.surfaceAlt,line:PAL.borderSoft,border:PAL.border,text:PAL.textMain,mut:PAL.textMuted,faint:PAL.textFaint,gold:PAL.goldMid,goldLight:PAL.goldLight,goldDark:PAL.goldDark,green:PAL.positive,red:PAL.negative,blue:'#78A4E8'};

  const wide=W/H>1.3,squareish=!wide&&H/W<1.12,s=wide?Math.min(W/1400,H/800):W/1080,pad=Math.round((wide?48:56)*s),gap=Math.round(12*s);
  const sc=v=>v==null?C.mut:v>=0?C.green:C.red;
  const roiIdr=(v,signed=false)=>{const value=num(v)*num(S.fx);return (value<0?'−':signed&&value>0?'+':'')+'Rp '+Math.round(Math.abs(value)).toLocaleString('id-ID');};
  const roiMoney=(v,signed=false)=>roiCurrencyMode==='idr'?roiIdr(v,signed):roiCurrencyMode==='both'?`${usd(v,signed)} · ${roiIdr(v,signed)}`:usd(v,signed);
  if(H/W>=1.5){drawRoiSoft(ctx,W,H,{T,firms,wds,money:roiMoney,fx:num(S.fx),mode:roiCurrencyMode});return roiFinish(canvas,seq,W,H);}

  const rr=(x,y,w,h,r,fill,stroke,lw)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw||Math.max(1,s);ctx.stroke();}};
  const tx=(t,x,y,size,color,weight='500',align='left',maxW=Infinity,family=UI)=>{ctx.save();ctx.font=`${weight} ${Math.max(9,Math.round(size))}px ${family}`;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='alphabetic';let str=String(t??'—');if(maxW<Infinity){while(str.length>1&&ctx.measureText(str).width>maxW)str=str.slice(0,-2).trimEnd()+'…';}ctx.fillText(str,x,y);ctx.restore();};
  const mw=(t,size,weight='500',family=UI)=>{ctx.save();ctx.font=`${weight} ${Math.round(size)}px ${family}`;const w=ctx.measureText(String(t)).width;ctx.restore();return w;};
  const txFit=(t,x,y,size,color,weight='500',align='left',maxW=Infinity,family=UI,minSize=8)=>{let fit=Math.max(Math.round(minSize),Math.round(size));ctx.save();while(fit>Math.round(minSize)){ctx.font=`${weight} ${fit}px ${family}`;if(ctx.measureText(String(t??'—')).width<=maxW)break;fit--;}ctx.restore();tx(t,x,y,fit,color,weight,align,maxW,family);};
  const hline=(x1,x2,y,col)=>{ctx.save();ctx.strokeStyle=col||C.line;ctx.lineWidth=Math.max(1,s);ctx.beginPath();ctx.moveTo(x1,y+.5);ctx.lineTo(x2,y+.5);ctx.stroke();ctx.restore();};
  const drawMoneyCell=(value,x,y,rowH,size,color,weight,width,signed=false)=>{if(roiCurrencyMode==='both'){txFit(usd(value,signed),x,y+rowH*.42,size*.78,color,weight,'right',width,MN,8*s);txFit(roiIdr(value,signed),x,y+rowH*.82,size*.78,color,weight,'right',width,MN,8*s);}else{txFit(roiMoney(value,signed),x,y+rowH*.64,size,color,weight,'right',width,MN,8*s);}};
  const dateText=new Date().toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'});
  const wdFirms=(D.rows||[]).filter(r=>(D.wds||[]).some(w=>String(w.firm||'').trim().toLowerCase()===String(r.firm||'').trim().toLowerCase())).length;

  // ---- latar & opsional bgImage dari theme/cert-config.js
  const bgG=ctx.createLinearGradient(0,0,W,H);bgG.addColorStop(0,C.bgTop);bgG.addColorStop(.52,C.bg);bgG.addColorStop(1,C.bgBot);
  ctx.fillStyle=bgG;ctx.fillRect(0,0,W,H);
  if(theme.bgImage&&eng&&typeof eng.loadImage==='function'){
    const bgImg=await eng.loadImage(theme.bgImage);
    if(seq!==roiRenderSeq)return false;
    if(bgImg){
      const r=Math.max(W/bgImg.naturalWidth,H/bgImg.naturalHeight),dw=bgImg.naturalWidth*r,dh=bgImg.naturalHeight*r;
      ctx.save();ctx.globalAlpha=Number(theme.bgImageOpacity)||0.16;ctx.drawImage(bgImg,(W-dw)/2,(H-dh)/2,dw,dh);ctx.restore();
    }
  }
  let g=ctx.createRadialGradient(W*.92,-H*.05,0,W*.92,-H*.05,Math.max(W,H)*.75);g.addColorStop(0,PAL.glowColor||'rgba(197,164,109,.12)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  g=ctx.createLinearGradient(0,0,W,0);g.addColorStop(0,'rgba(197,164,109,0)');g.addColorStop(.5,C.gold);g.addColorStop(1,'rgba(197,164,109,0)');ctx.fillStyle=g;ctx.fillRect(0,0,W,Math.max(2,3*s));
  // Bingkai tipis editorial
  rr(Math.round(16*s),Math.round(16*s),W-Math.round(32*s),H-Math.round(32*s),Math.round(18*s),null,C.border,Math.max(1,1.2*s));

  // ---- geometri kolom
  const leftW=wide?Math.round((W-pad*2)*.37):W-pad*2, rx=wide?pad+leftW+Math.round(30*s):pad, rw=wide?W-pad-rx:W-pad*2;
  const footH=Math.round(46*s), footTop=H-pad*.55-footH;

  // ---- header + Piala Akrilik / PNG dari theme/cert-engine.js
  let y=pad; const mk=Math.round(50*s);
  const embW=Math.round((wide?52:60)*s), embH=Math.round((wide?66:76)*s);
  const hasEngEmblem=!!(eng&&typeof eng.drawEmblem==='function'&&theme.emblemMode!=='none');
  const titleMaxW=leftW-mk-Math.round(24*s)-(hasEngEmblem?embW+Math.round(14*s):0);

  g=ctx.createLinearGradient(pad,y,pad+mk,y+mk);g.addColorStop(0,C.goldLight);g.addColorStop(1,C.goldDark);rr(pad,y,mk,mk,Math.round(13*s),g);
  tx(BRD.monogram||'GB',pad+mk/2,y+mk*.65,mk*.40,C.bg,'800','center',Infinity,HD);
  tx('Trading Cost & ROI',pad+mk+Math.round(16*s),y+mk*.46,(wide?29:33)*s,C.text,'700','left',titleMaxW,HD);
  tx(`${BRD.name||'GOLDEN BREAK CAPITAL'}  ·  ${dateText}`,pad+mk+Math.round(16*s),y+mk*.46+Math.round(24*s),13.5*s,C.mut,'500','left',titleMaxW,MN);

  if(hasEngEmblem){
    await eng.drawEmblem(ctx,{
      cx:pad+leftW-embW/2,
      cy:y+mk*.50,
      w:embW,
      h:embH,
      type:'ROI',
      plateText:theme.plateText||'ROI AUDIT'
    });
    if(seq!==roiRenderSeq)return false;
  }

  y+=mk+Math.round(30*s);

  // ---- hero ROI
  const heroH=Math.round((wide?262:squareish?236:244)*s),heroW=leftW;
  g=ctx.createLinearGradient(pad,y,pad+heroW,y+heroH);g.addColorStop(0,'rgba(197,164,109,.14)');g.addColorStop(1,C.card2);rr(pad,y,heroW,heroH,Math.round(18*s),g,C.border,Math.max(1,1.2*s));
  const hp=Math.round(26*s),roiCol=T.roi==null?C.text:sc(T.roi);
  tx('ROI REALISASI',pad+hp,y+Math.round(40*s),13.5*s,C.gold,'700','left',Infinity,MN);
  tx(pct(T.roi,true),pad+hp,y+Math.round((wide?106:118)*s),(wide?58:70)*s,roiCol,'700','left',heroW*(wide?.9:.5)-hp,MN);
  tx('Net cash ÷ modal',pad+hp,y+Math.round((wide?132:148)*s),13.5*s,C.faint,'500');
  if(wide){hline(pad+hp,pad+heroW-hp,y+Math.round(152*s),C.line);tx('ROE trading',pad+hp,y+Math.round(180*s),14.5*s,C.mut,'600');tx(pct(T.roe,true),pad+heroW-hp,y+Math.round(180*s),20*s,T.roe==null?C.text:sc(T.roe),'700','right',heroW*.45,MN);}
  else{const bx=pad+heroW*.55;ctx.save();ctx.strokeStyle=C.line;ctx.lineWidth=Math.max(1,s);ctx.beginPath();ctx.moveTo(bx,y+hp*.9);ctx.lineTo(bx,y+Math.round(160*s));ctx.stroke();ctx.restore();
    tx('ROE TRADING',bx+hp,y+Math.round(40*s),13.5*s,C.gold,'700','left',Infinity,MN);tx(pct(T.roe,true),bx+hp,y+Math.round(118*s),44*s,T.roe==null?C.text:sc(T.roe),'700','left',heroW*.45-hp*2,MN);tx('Net P/L ÷ funding',bx+hp,y+Math.round(148*s),13.5*s,C.faint,'500');}
  const pbH=Math.max(5,Math.round(7*s)),pbY=y+heroH-Math.round(30*s),pbW=heroW-hp*2,pb=Math.max(0,Math.min(100,Number(T.payback)||0));
  tx('Payback',pad+hp,pbY-Math.round(12*s),13.5*s,C.mut,'600');tx(`Withdrawal setara ${pct(T.payback)} dari modal`,pad+heroW-hp,pbY-Math.round(12*s),13.5*s,pb>=100?C.green:C.goldLight,'600','right',pbW*.75);
  rr(pad+hp,pbY,pbW,pbH,pbH/2,C.line);if(pb>0)rr(pad+hp,pbY,Math.max(pbH,pbW*pb/100),pbH,pbH/2,pb>=100?C.green:C.gold);
  y+=heroH+gap*1.4;

  // ---- grid metrik
  const metrics=[
    ['Total modal',roiMoney(T.cost),C.gold,'Biaya akun & paket'],['Total withdrawal',roiMoney(T.wd),C.blue,'Payout diterima'],
    ['Total profit',roiMoney(T.profit,true),C.green,'Profit tercatat'],['Total loss',roiMoney(T.loss),C.red,'Loss tercatat'],
    ['Net trading P/L',roiMoney(T.net,true),sc(T.net),'Profit − loss'],['Net cash',roiMoney(T.cash,true),sc(T.cash),'Withdrawal − modal'],
    ['Jumlah unit akun',String(T.units),C.text,'Total unit dari akun tercatat'],['Akun dengan WD',String(wdFirms),C.blue,'Akun yang punya payout']
  ];
  const cols=wide?2:4,rowsN=Math.ceil(metrics.length/cols),cw=(leftW-gap*(cols-1))/cols;
  const gridBottom=wide?footTop-gap:null;
  let ch=wide?Math.max(58*s,Math.min(92*s,((gridBottom-y)-gap*(rowsN-1))/rowsN)):Math.round((squareish?86:98)*s);
  const vs=Math.min(wide?21*s:23*s,cw*.115);
  metrics.forEach((m,i)=>{const x=pad+(i%cols)*(cw+gap),cy=y+Math.floor(i/cols)*(ch+gap);rr(x,cy,cw,ch,Math.round(13*s),C.card,C.line);
    ctx.save();ctx.fillStyle=m[2];ctx.globalAlpha=.9;ctx.beginPath();ctx.roundRect(x+Math.round(14*s),cy+Math.round(14*s),Math.max(3,3*s),Math.round(15*s),2);ctx.fill();ctx.restore();
    tx(m[0],x+Math.round(26*s),cy+Math.round(27*s),13.5*s,C.mut,'600','left',cw-34*s);
    const roomy=ch>=84*s;txFit(m[1],x+Math.round(16*s),roomy?cy+ch*.64:cy+ch-Math.round(15*s),vs,m[2]===C.text?C.text:m[2],'700','left',cw-30*s,MN,8*s);
    if(roomy)tx(m[3],x+Math.round(16*s),cy+ch-Math.round(13*s),11.5*s,C.faint,'500','left',cw-30*s);});
  if(!wide)y+=rowsN*(ch+gap)+Math.round(14*s);

  // ---- tabel (kolom kanan pada mode wide; kolom penuh pada mode lain)
  let ty=wide?pad:y;
  const tableBottom=footTop-Math.round(14*s),availT=tableBottom-ty;
  const secTitle=(title,sub,x,w,yy)=>{tx(title,x,yy,17*s,C.text,'700','left',w*.6,HD);tx(sub,x+w,yy,12.5*s,C.faint,'500','right',w*.45,MN);hline(x,x+w,yy+Math.round(12*s));return yy+Math.round(32*s);};
  const noteBar=(msg,x,w,yy,col)=>{const h=Math.round(30*s);rr(x,yy,w,h,Math.round(8*s),col+'18',col+'44');tx(msg,x+Math.round(12*s),yy+h*.66,13*s,col,'600','left',w-24*s);return yy+h+gap;};
  const titleH=Math.round(32*s),noteH=Math.round(42*s),gapSec=Math.round(26*s);
  const rowF=wide?Math.round(38*s):Math.round(70*s), rowW=wide?Math.round(34*s):Math.round(46*s);
  const capF=wide?14:(H/W>1.6?9:6),capW=wide?9:(H/W>1.6?10:7),firmHead=wide?Math.round(26*s):0;
  const needF=titleH+firmHead+rowF*Math.max(1,Math.min(firms.length,capF))+(firms.length>capF?noteH:0),needW=wds.length?titleH+rowW*Math.max(1,Math.min(wds.length,capW)):0;
  const minF=titleH+firmHead+rowF*Math.min(2,Math.max(1,firms.length))+noteH,wdMin=wds.length?titleH+rowW*Math.min(Math.min(wds.length,capW),3):0;
  const firmBudget=(needF+needW+gapSec<=availT)?needF:Math.max(minF,Math.min(needF,availT-gapSec-wdMin));
  const maxFirmRows=Math.max(1,Math.floor((firmBudget-titleH-firmHead-(firms.length>capF?noteH:Math.round(8*s)))/rowF));
  const fRows=firms.slice(0,Math.min(firms.length,maxFirmRows,capF)),hidF=firms.length-fRows.length;
  ty=secTitle('Prop firm breakdown',`${firms.length} firm tercatat`,rx,rw,ty+Math.round(14*s));
  if(!firms.length){tx('Belum ada akun yang dicatat.',rx,ty+Math.round(10*s),15*s,C.mut,'500');ty+=Math.round(34*s);}
  else if(wide){
    const cx=[.345,.475,.605,.735,.88,1].map(f=>rx+rw*f),heads=['Firm / paket','Modal','Profit','Loss','Net P/L','ROI'];
    heads.forEach((h,i)=>tx(h,i?cx[i]:rx+Math.round(14*s),ty,11.5*s,C.faint,'600',i?'right':'left',Infinity,MN));
    ty+=Math.round(12*s);
    fRows.forEach((f,i)=>{const ry=ty,rh=rowF-4*s;rr(rx,ry,rw,rh,Math.round(9*s),i%2?C.card2:C.card);ctx.save();ctx.fillStyle=f.color||C.gold;ctx.beginPath();ctx.roundRect(rx+Math.round(6*s),ry+rh*.22,Math.max(3,3*s),rh*.56,2);ctx.fill();ctx.restore();
      const by=ry+rh*.64;tx(f.name+(f.plan?' · '+f.plan:''),rx+Math.round(18*s),by,14.5*s,C.text,'600','left',rw*.345-60*s);
      drawMoneyCell(f.cost,cx[1]-8*s,ry,rh,13.5*s,C.mut,'500',rw*.13);drawMoneyCell(f.profit||0,cx[2]-8*s,ry,rh,13.5*s,C.green,'500',rw*.13,true);drawMoneyCell(f.loss||0,cx[3]-8*s,ry,rh,13.5*s,C.red,'500',rw*.13);
      drawMoneyCell(f.net,cx[4]-8*s,ry,rh,13.5*s,sc(f.net),'600',rw*.14,true);tx(pct(f.roi,true),cx[5]-12*s,by,13.5*s,sc(f.roi),'700','right',rw*.12,MN);ty+=rowF;});
  } else {
    fRows.forEach((f,i)=>{const rh=rowF-8*s;rr(rx,ty,rw,rh,Math.round(12*s),i%2?C.card2:C.card,C.line);ctx.save();ctx.fillStyle=f.color||C.gold;ctx.beginPath();ctx.roundRect(rx+Math.round(10*s),ty+rh*.2,Math.max(3,4*s),rh*.6,2);ctx.fill();ctx.restore();
      const lx=rx+Math.round(26*s);tx(f.name+(f.plan?' · '+f.plan:''),lx,ty+rh*.42,18*s,C.text,'700','left',rw*.62);
      txFit(`Modal ${roiMoney(f.cost)}   ·   Net ${roiMoney(f.net,true)}`,lx,ty+rh*.76,14*s,sc(f.net),'500','left',rw*.66,MN,8*s);
      const roiT=`ROI ${pct(f.roi,true)}`,cwid=mw(roiT,15*s,'700',MN)+Math.round(26*s),chx=rx+rw-cwid-Math.round(14*s),chh=Math.round(30*s),chy=ty+(rh-chh)/2,cc=sc(f.roi);
      rr(chx,chy,cwid,chh,chh/2,cc+'22',cc+'66');tx(roiT,chx+cwid/2,chy+chh*.67,15*s,cc,'700','center',cwid,MN);ty+=rowF;});
  }
  if(hidF>0)ty=noteBar(`+ ${hidF} firm lainnya tidak ditampilkan pada format ini`,rx,rw,ty+Math.round(2*s),C.gold);
  ty+=gapSec*.55;

  // ---- withdrawal
  if(tableBottom-ty>titleH+rowW+noteH*.6){
    ty=secTitle('Withdrawal history',`${wds.length} transaksi  ·  ${wdFirms} akun terkait`,rx,rw,ty+Math.round(6*s));
    const maxW=Math.max(1,Math.floor((tableBottom-ty-(wds.length>1?noteH*.8:0))/rowW)),list=wds.slice(0,Math.min(wds.length,maxW,capW));
    if(!list.length)tx('Belum ada withdrawal yang dicatat.',rx,ty+Math.round(10*s),15*s,C.mut,'500');
    list.forEach((w,i)=>{const rh=rowW-4*s;rr(rx,ty,rw,rh,Math.round(9*s),i%2?C.card2:C.card);const by=ty+rh*.64,fs=14*s;
      tx(fmtDate(w.date),rx+Math.round(14*s),by,fs,C.mut,'500','left',rw*.2,MN);tx(w.firm||'—',rx+rw*(wide?.2:.22),by,fs,C.text,'600','left',rw*(wide?.3:.3));
      if(rw>600*s)tx(w.note||'Withdrawal',rx+rw*(wide?.52:.55),by,fs*.95,C.faint,'500','left',rw*.22);
      txFit(roiMoney(w.amount),rx+rw-Math.round(14*s),by,fs*1.05,C.blue,'700','right',rw*.22,MN,8*s);ty+=rowW;});
    if(wds.length>list.length)noteBar(`+ ${wds.length-list.length} transaksi lainnya ada di tracker`,rx,rw,ty+Math.round(2*s),C.blue);
  }

  // ---- footer
  const fy=H-pad*.55-Math.round(8*s);hline(pad,W-pad,footTop+Math.round(6*s),C.border);
  const footerNote=`${BRD.name||'GOLDEN BREAK CAPITAL'}  ·  Ringkasan berdasarkan data tracker, bukan laporan resmi prop firm${roiCurrencyMode==='usd'?'':` · FX $1 = Rp ${Math.round(num(S.fx)).toLocaleString('id-ID')}`}`;
  txFit(footerNote,pad,fy-Math.round(2*s),12*s,C.faint,'500','left',(W-pad*2)*.76,MN,8*s);
  tx(`${W} × ${H} px`,W-pad,fy-Math.round(2*s),12*s,C.faint,'600','right',(W-pad*2)*.2,MN);

  return roiFinish(canvas,seq,W,H);
}
async function sharePng(){
  ensureRoiPreview();roiCurrentSize='story';$('croPngSize').value='story';$('croPngCustom').classList.remove('show');
  const z=ROI_SIZES.story;await renderRoiPng(z.w,z.h);$('croPngPreview').hidden=false;document.documentElement.style.overflow='hidden';
}
   
document.addEventListener('click', e => {
  const b = e.target.closest('[data-cro]'); if (!b || !$('croBody')) return;
  const a = b.dataset.cro, id = b.dataset.id;
  if (a === 'toggle-acc') toggle('croFormAcc', 'croFormWd');
  else if (a === 'toggle-wd') toggle('croFormWd', 'croFormAcc');
  else if (a === 'save-acc') saveAcc();
  else if (a === 'save-wd') saveWd();
  else if (a === 'share-png') { sharePng().catch(err => { console.error('ROI share PNG', err); alert('Gagal membuat kartu PNG. Silakan coba lagi.'); }); }
  else if (a === 'csv') exportCsv();
  else if (a === 'sync') { clearTimeout(syncT); sync(); }
  else if (a === 'backup') download('trading-cost-roi-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(S, null, 2), 'application/json');
  else if (a === 'import') $('croImport').click();
  else if (a === 'reset') { if (confirm('Reset ke data awal? Profit, loss, dan withdrawal akan hilang (dan ikut terhapus di Firestore).')) { const rv = S.rev; S = clone(SEED); S.rev = rv; S.dirty = true; save(); render(); } }
  else if (a === 'del-row') { const r = S.rows.find(x => x.id === id); if (r && confirm(`Hapus akun ${r.firm} · ${r.plan}?`)) { S.rows = S.rows.filter(x => x.id !== id); save(); render(); } }
  else if (a === 'del-wd') { if (confirm('Hapus entri withdrawal ini?')) { S.wd = S.wd.filter(x => x.id !== id); save(); render(); } }
  else if (a === 'goto-partner') document.querySelector('.tab[data-view="partner"]')?.click();
  else if (a === 'jump') $('costRoiTracker')?.scrollIntoView({behavior:'smooth', block:'start'});
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'croFx') { S.fx = Math.max(0, num(el.value)); save(); render(); return; }
  if (el.id === 'croImport') {
    const f = el.files && el.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => { try { const j = JSON.parse(rd.result); if (!j || !Array.isArray(j.rows) || !Array.isArray(j.wd)) throw 0; j.rows.forEach(r => { if (!r.id) r.id = uid(); }); j.wd.forEach(w => { if (!w.id) w.id = uid(); }); S = {v:1, fx:j.fx == null ? S.fx : j.fx, rows:j.rows, wd:j.wd, rev:S.rev, dirty:true}; save(); render(); } catch (err) { alert('File backup tidak valid.'); } el.value = ''; };
    rd.readAsText(f); return;
  }
  if (el.dataset && el.dataset.wid) { const w = S.wd.find(x => x.id === el.dataset.wid); if (!w) return; w[el.dataset.wf] = el.dataset.wf === 'amount' ? Math.max(0, num(el.value)) : el.value; save(); render(); return; }
  if (!el.dataset || !el.dataset.f || !el.dataset.id) return;
  const r = S.rows.find(x => x.id === el.dataset.id); if (!r) return;
  const f = el.dataset.f;
  r[f] = ['size','qty','cost','profit','loss'].includes(f) ? (f === 'qty' ? Math.max(1, Math.round(num(el.value)) || 1) : Math.max(0, num(el.value))) : el.value;
  save(); render();
});
document.addEventListener('input', e => { if (e.target.id === 'croSearch') { U.q = e.target.value; if (!$('croBody').hidden) renderLedger(compute()); } });
document.querySelector('.tab[data-view="intel"]')?.addEventListener('click', () => setTimeout(() => { render(); sync(); }, 90));
window.addEventListener('online', () => sync());
setInterval(() => { if (document.getElementById('view-intel')?.classList.contains('active') && !S.dirty) sync(); }, 90000);
window.addEventListener('storage', e => { if (e.key === KEY) { S = load(); render(); } });
mountOwnerLock();
render(); sync();
})();
