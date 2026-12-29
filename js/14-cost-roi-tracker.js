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
const ST_COLOR = {
  funded:'#6FA889',
  passed:'#89B69E',
  active:'#6EA2A6',
  purchased:'#7D9BB8',
  unset:'#737A86',
  breached:'#CE7474'
};
const FIRM_COLORS = {
  'FTMO':'#6EA2A6','FundedNext':'#7D9BB8','FundingPips':'#C4B08B','The 5%ers':'#6FA889',
  'Alpha Capital Group':'#9B8FB8','Alpha Trader Firm':'#C47B84','Blue Guardian':'#7D9BB8',
  'WeMasterTrade':'#C4B08B','Goat Funded Trader':'#6FA889','Propanium':'#C47B84',
  'Topstep':'#84A8B8','E8 Markets':'#C4A574','FunderPro':'#6EA2A6','Audacity Capital':'#C4B08B',
  'Funded Trading Plus':'#7D9BB8','The Funded Trader':'#6FA889','MyFundedFX':'#C47B84',
  'City Traders Imperium':'#9B8FB8','Take Profit Trader':'#84A8B8','TradeDay':'#C4A574',
  'Maven Trading':'#6EA2A6','Instant Funding':'#C4B08B','Lux Trading Firm':'#7D9BB8',
  'Aqua Funded':'#6EA2A6','BrightFunded':'#C4A574','Finotive Funding':'#9B8FB8',
  'For Traders':'#6FA889','Apex Trader Funding':'#C47B84','Tradeify':'#7D9BB8',
  'Bulenox':'#B88672','TickTickTrader':'#739E9B','OneUp Trader':'#9B8FB8',
  'Earn2Trade':'#BFA97E','FXIFY':'#7D9BB8','Funding Traders':'#7EA88F',
  'Fundora':'#B88496','QT Funded':'#8994B8','Top One Trader':'#C4A574',
  'FundedHive':'#6B9992','The Trading Pit':'#899CB0','Fintokei':'#A399B8',
  'RebelsFunding':'#C47B84','DNA Funded':'#739E9B','Hola Prime':'#C4A574',
  'Trade The Pool':'#7D9BB8','MyFundedFutures':'#95A37B','TakeProfitTrader':'#84A8B8'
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
const PALETTE = ['#C4B08B','#7D9BB8','#6FA889','#C47B84','#9B8FB8','#6EA2A6','#B88672','#95A37B'];

/* ---------- tema warna calm / quiet luxury (scoped khusus modul ROI Tracker) ---------- */
function ensureCalmTheme(){
  if (document.getElementById('cro-calm-theme')) return;
  const style = document.createElement('style');
  style.id = 'cro-calm-theme';
  style.textContent = `
    #costRoiTracker, #croBody, #croTools, #croLock {
      --bg0: #0E1013;
      --bg1: #13161B;
      --surface: #171A20;
      --surface2: #1C2027;
      --panel: #171A20;
      --line: rgba(255, 255, 255, 0.075);
      --line2: rgba(196, 176, 139, 0.22);
      --text: #EAE6DE;
      --muted: #969BA5;
      --faint: #6D737F;
      --gold: #C4B08B;
      --amber: #C4A574;
      --green: #6FA889;
      --red: #CE7474;
      --cyan: #6EA2A6;
      --blue: #7D9BB8;
      --purple: #9B8FB8;
      --on-gold: #111317;
    }
    #costRoiTracker .intel-card,
    #croBody .intel-card,
    #croBody .cro-kpi {
      background: linear-gradient(180deg, #191D24 0%, #15181E 100%);
      border-color: rgba(255, 255, 255, 0.075);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
    }
    #croBody .cro-kpi::before,
    #croBody .cro-kpi::after {
      opacity: 0.68;
    }
    #croBody .cro-kpi strong,
    #croBody .cro-table td.n,
    #croBody .cro-row .vl {
      font-variant-numeric: tabular-nums;
    }
    #croBody .cro-kpi small,
    #croBody .cro-kpi p,
    #croBody .cro-note,
    #croBody .cro-empty {
      color: var(--muted);
    }
    #croBody .cro-kpi .alt {
      color: var(--faint);
    }
    #croBody .intel-meter {
      background: rgba(255, 255, 255, 0.06);
    }
    #croBody .cro-track {
      background: rgba(255, 255, 255, 0.055);
    }
    #croBody .cro-stack {
      background: rgba(255, 255, 255, 0.06);
    }
    #croBody .cro-table thead th {
      color: #A69372;
      background: #14171D;
      border-bottom-color: rgba(196, 176, 139, 0.16);
    }
    #croBody .cro-table tbody td,
    #croBody .cro-table tfoot td {
      border-color: rgba(255, 255, 255, 0.055);
    }
    #croBody .cro-table tbody tr:hover {
      background: rgba(196, 176, 139, 0.045);
    }
    #croBody .cro-table tfoot td {
      background: rgba(196, 176, 139, 0.05);
      color: var(--text);
    }
    #croBody .cro-in,
    #croTools input,
    #croTools select {
      background: #111419;
      border-color: rgba(255, 255, 255, 0.09);
      color: var(--text);
    }
    #croBody .cro-in:focus,
    #croTools input:focus,
    #croTools select:focus {
      border-color: rgba(196, 176, 139, 0.45);
      box-shadow: 0 0 0 2px rgba(196, 176, 139, 0.12);
      outline: none;
    }
    #croBody .cro-x {
      color: var(--faint);
    }
    #croBody .cro-x:hover {
      color: var(--red);
      background: rgba(206, 116, 116, 0.12);
    }
    #costRoiTracker .intel-status.ok,
    #croBody .intel-status.ok,
    #croTools .intel-status.ok {
      color: #82B89A;
      background: rgba(111, 168, 137, 0.12);
      border-color: rgba(111, 168, 137, 0.28);
    }
    #costRoiTracker .intel-status.bad,
    #croBody .intel-status.bad,
    #croTools .intel-status.bad {
      color: #D98888;
      background: rgba(206, 116, 116, 0.12);
      border-color: rgba(206, 116, 116, 0.28);
    }
    #costRoiTracker .intel-status.warn,
    #croBody .intel-status.warn,
    #croTools .intel-status.warn {
      color: #D4B98C;
      background: rgba(196, 165, 116, 0.12);
      border-color: rgba(196, 165, 116, 0.26);
    }
    #costRoiTracker .intel-status.info,
    #croBody .intel-status.info,
    #croTools .intel-status.info {
      color: #93AEC9;
      background: rgba(125, 155, 184, 0.12);
      border-color: rgba(125, 155, 184, 0.26);
    }
    #croBody .cro-svg text {
      fill: var(--muted);
    }
    #croBody .cro-svg .big {
      fill: var(--text);
    }
    #croBody .cro-svg .cap {
      fill: var(--faint);
    }
    #croBody .cro-svg .vlab {
      fill: #D8C7A8;
    }
    #croBody #croInsights > div {
      background: rgba(255, 255, 255, 0.025);
      border-color: rgba(255, 255, 255, 0.06);
    }
  `;
  document.head.appendChild(style);
}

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
    #croOwnerUnlock{position:fixed;inset:0;z-index:100000;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(10,12,16,.80);backdrop-filter:blur(10px)}
    #croOwnerUnlock.is-open{display:flex}
    #croOwnerUnlock .cro-owner-dialog{width:min(420px,100%);padding:22px;background:#171A20;color:#EAE6DE;border:1px solid rgba(196,176,139,.22);border-radius:14px;box-shadow:0 24px 64px rgba(0,0,0,.52)}
    #croOwnerUnlock h3{margin:0;color:#EAE6DE;font:700 17px var(--fh,"Playfair Display",Georgia,serif);letter-spacing:.02em}
    #croOwnerUnlock p{margin:7px 0 16px;color:#969BA5;font-size:12px;line-height:1.55}
    #croOwnerUnlock label{display:grid;gap:7px;color:#969BA5;font-size:11px}
    #croOwnerUnlock input{width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid rgba(255,255,255,.10);border-radius:8px;background:#101318;color:#EAE6DE;font:inherit;transition:border-color .18s ease}
    #croOwnerUnlock input:focus{outline:none;border-color:rgba(196,176,139,.48)}
    #croOwnerUnlock .cro-owner-status{min-height:18px;margin-top:10px;color:#969BA5;font-size:11px}
    #croOwnerUnlock .cro-owner-status.bad{color:#CE7474}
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
  const meter = `<div class="intel-meter"><i style="width:${pb}%;background:${T.payback >= 100 ? 'var(--green)' : T.payback >= 50 ? 'var(--gold)' : 'var(--amber)'}"></i></div>`;
  const act = (st.active ? st.active.units : 0) + (st.funded ? st.funded.units : 0) + (st.passed ? st.passed.units : 0), br = st.breached ? st.breached.units : 0;
  $('croKpis').innerHTML = [
    kpi('Total Modal', usd(T.cost), `${T.units} unit akun · funding ${usd(T.fund)}`, 'var(--gold)', 'var(--gold)', alt(T.cost)),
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
    return `<circle cx="${x}" cy="${y}" r="4.5" style="fill:var(--gold);stroke:var(--surface);stroke-width:2"><title>${fmtDate(p.d)}: +${usd(p.add)} → kumulatif ${usd(p.cum)}</title></circle><text class="vlab" x="${x}" y="${y - 10}" text-anchor="middle">${usd(p.cum)}</text>${lab}`;
  }).join('');
  $('croTimeline').innerHTML = `<svg class="cro-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Akumulasi modal"><defs><linearGradient id="croGA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C4B08B" stop-opacity=".24"/><stop offset="1" stop-color="#C4B08B" stop-opacity=".01"/></linearGradient></defs>${axis(W, H, L, R, Tp, B, ymax)}<path d="${area}" fill="url(#croGA)"/><path d="${line}" fill="none" style="stroke:var(--gold);stroke-width:2" stroke-linejoin="round"/>${dots}</svg>` +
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
  const bars = months.map((k, i) => monthly[i] ? `<rect x="${Xc(i) - bw / 2}" y="${Y(monthly[i])}" width="${bw}" height="${Y(0) - Y(monthly[i])}" rx="3" style="fill:var(--blue);opacity:.78"><title>${MON[+k.slice(5) - 1]} ${k.slice(0, 4)}: ${usd(monthly[i])}</title></rect>` : '').join('');
  const step = Math.ceil(n / 8), xl = months.map((k, i) => i % step === 0 ? `<text x="${Xc(i)}" y="${H - 12}" text-anchor="middle">${MON[+k.slice(5) - 1]} ${k.slice(2, 4)}</text>` : '').join('');
  const cl = cumA.map((v, i) => `${i ? 'L' : 'M'}${Xc(i)},${Y(v)}`).join(' ');
  const cd = cumA.map((v, i) => `<circle cx="${Xc(i)}" cy="${Y(v)}" r="3.5" style="fill:var(--green);stroke:var(--surface);stroke-width:1.5"><title>Kumulatif ${usd(v)}</title></circle>`).join('');
  const be = Y(T.cost);
  $('croPayback').innerHTML = `<svg class="cro-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Payback withdrawal">${axis(W, H, L, R, Tp, B, ymax)}${bars}<line x1="${L}" x2="${W - R}" y1="${be}" y2="${be}" style="stroke:var(--gold);stroke-width:1.5" stroke-dasharray="6 5"/><text x="${W - R}" y="${be - 6}" text-anchor="end" style="fill:var(--gold);font-weight:700">Break-even ${usd(T.cost)}</text><path d="${cl}" fill="none" style="stroke:var(--green);stroke-width:2.2" stroke-linejoin="round"/>${cd}${xl}</svg><div class="cro-lg"><span><i style="background:var(--blue)"></i>Withdrawal bulanan</span><span><i style="background:var(--green)"></i>Kumulatif</span><span><i style="background:var(--gold)"></i>Total modal</span></div>`;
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
  style.textContent=`#croPngPreview{position:fixed;inset:0;z-index:99999;background:rgba(10,12,16,.86);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:18px}#croPngPreview[hidden]{display:none!important}.cro-png-dialog{width:min(1180px,100%);max-height:96vh;display:flex;flex-direction:column;background:#15181E;border:1px solid rgba(196,176,139,.22);border-radius:16px;overflow:hidden;box-shadow:0 24px 72px rgba(0,0,0,.60);min-width:0}.cro-png-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 18px;border-bottom:1px solid rgba(255,255,255,.075);flex-shrink:0}.cro-png-head h3{margin:0;color:#EAE6DE;font-size:16px}.cro-png-head p{margin:4px 0 0;color:#969BA5;font-size:12px;line-height:1.5}.cro-png-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.075);flex-shrink:0;background:#12151A}.cro-png-actions button,.cro-png-actions select,.cro-png-actions input{box-sizing:border-box;min-height:38px;border:1px solid rgba(255,255,255,.10);border-radius:9px;padding:8px 11px;background:#1A1E25;color:#EAE6DE;font:600 12px inherit;max-width:100%}.cro-png-actions button{cursor:pointer;transition:background .15s ease,border-color .15s ease}.cro-png-actions button:hover{border-color:rgba(196,176,139,.35)}.cro-png-actions .gold{background:#C4B08B;color:#111317;border-color:transparent}.cro-png-actions .gold:hover{background:#D3C09D}.cro-png-size{display:flex;align-items:center;gap:7px;flex-wrap:wrap;color:#969BA5;font-size:12px}.cro-png-size select{min-width:210px}.cro-png-custom{display:none;align-items:center;gap:5px}.cro-png-custom.show{display:flex}.cro-png-custom input{width:82px}.cro-png-stage{padding:18px;overflow:auto;display:flex;align-items:flex-start;justify-content:center;background:#0E1013;min-height:0}.cro-png-stage img{display:block;width:auto;height:auto;max-width:100%;max-height:calc(96vh - 190px);object-fit:contain;border-radius:8px;box-shadow:0 12px 40px rgba(0,0,0,.48)}.cro-png-close{font-size:22px!important;padding:3px 11px!important;min-width:38px}@media(max-width:650px){#croPngPreview{padding:5px}.cro-png-dialog{max-height:98vh;border-radius:12px}.cro-png-head{padding:11px}.cro-png-actions{padding:9px;gap:6px}.cro-png-actions button{flex:1}.cro-png-size{width:100%}.cro-png-size select{flex:1;min-width:0;width:100%}.cro-png-custom{width:100%}.cro-png-custom input{flex:1;min-width:0;width:50px}.cro-png-stage{padding:8px}.cro-png-stage img{max-height:calc(98vh - 235px)}}`;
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

/* ---------- kartu PNG: gaya calm / quiet luxury + layout kolom presisi semua rasio + market candlestick OHLC ---------- */
function drawRoiCard(ctx,W,H,d){
  const {T,firms,wds,money,fx,mode}=d;
  const C={
    bg0:'#0E1013',
    bg1:'#13161B',
    gold:'#C4B08B',
    goldLight:'#D8C7A8',
    goldDim:'#A69372',
    text:'#EAE6DE',
    mut:'#969BA5',
    dim:'#6B717D',
    red:'#CE7474',
    green:'#6FA889',
    line:'rgba(255,255,255,.075)',
    lineGold:'rgba(196,176,139,.22)',
    soft:'rgba(255,255,255,.055)',
    card:'#171A20',
    cardTop:'#1A1E25'
  };
  const SER='"Playfair Display",Georgia,serif',SAN='"DM Sans",Inter,system-ui,sans-serif',MONF='"JetBrains Mono",ui-monospace,monospace';
  const aspect=W/H;
  const isWide=aspect>=1.45;
  const isReport=aspect>=1.15 && aspect<1.45;
  const twoCol=isWide || isReport;

  // Viewport virtual adaptif agar proporsi tipografi & kolom konsisten di seluruh rasio
  let vw,vh;
  if(isWide){
    vh=Math.max(760,Math.min(860,1440/aspect));
    vw=vh*aspect;
  }else if(isReport){
    vw=1280;
    vh=vw/aspect;
    if(vh<860){vh=860;vw=vh*aspect;}
  }else if(aspect>=0.88){
    vw=1040;
    vh=vw/aspect;
  }else if(aspect>=0.68){
    vw=920;
    vh=vw/aspect;
  }else{
    vw=760;
    vh=vw/aspect;
  }

  const k=W/vw;ctx.save();ctx.scale(k,k);
  const rr=(x,y,w,h,q,fill,st)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,q);if(fill){ctx.fillStyle=fill;ctx.fill();}if(st){ctx.strokeStyle=st;ctx.lineWidth=1;ctx.stroke();}};
  const lg=(x1,y1,x2,y2,...s)=>{const g=ctx.createLinearGradient(x1,y1,x2,y2);s.forEach((c,i)=>g.addColorStop(i/(s.length-1),c));return g;};
  const tx=(t,x,y,z,col,w=500,a='left',max=4000,f=SAN)=>{
    t=String(t);
    ctx.font=`${w} ${z}px ${f}`;
    while(z>7 && ctx.measureText(t).width>max){z-=.25;ctx.font=`${w} ${z}px ${f}`;}
    ctx.fillStyle=col;ctx.textAlign=a;ctx.textBaseline='alphabetic';
    ctx.fillText(t,x,y,max);
    return Math.min(max,ctx.measureText(t).width);
  };
  const txEllip=(t,x,y,z,col,w=500,a='left',max=4000,f=SAN)=>{
    let s=String(t);
    ctx.font=`${w} ${z}px ${f}`;
    if(ctx.measureText(s).width>max){
      while(s.length>1 && ctx.measureText(s+'…').width>max) s=s.slice(0,-1);
      s=s.trimEnd()+'…';
    }
    ctx.fillStyle=col;ctx.textAlign=a;ctx.textBaseline='alphabetic';
    ctx.fillText(s,x,y);
    return ctx.measureText(s).width;
  };
  const line=(x1,y1,x2,y2,col=C.soft,lw=1)=>{ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
  const splitMoney=(v,signed)=>{
    const fullStr=money(v,signed);
    if(mode==='both' && fullStr.includes(' · ')){
      const parts=fullStr.split(' · ');
      return {main:parts[0],sub:parts[1]};
    }
    return {main:fullStr,sub:''};
  };

  const ICON={
    coins:'M4 6c0-4 12-4 12 0s-12 4-12 0v10c0 4 12 4 12 0V6 M4 11c0 4 12 4 12 0 M18 10c4 1 4 3 0 4v5c-1 1-2 1-3 1',
    wallet:'M3 6h15v3 M3 6v13h18V9H5 M16 14h2',
    up:'M4 20v-5 M10 20v-8 M16 20V9 M3 10l6-5 4 3 8-6 M16 2h5v5',
    down:'M4 4v16 M10 9v11 M16 13v7 M3 4l7 7 3-3 8 8',
    scale:'M12 3v18 M7 21h10 M4 7h16 M4 7l-3 7h6z M20 7l-3 7h6z',
    cash:'M2 6h20v12H2z M12 9a3 3 0 1 0 .1 0 M6 9v.1 M18 15v.1',
    users:'M9 4a4 4 0 1 0 .1 0 M2 21c0-9 14-9 14 0 M17 5a3 3 0 0 1 0 6 M18 14c3 1 4 3 4 6',
    check:'M12 2a10 10 0 1 0 .1 0 M7 12l3 3 7-7',
    cal:'M4 5h16v16H4z M4 10h16 M8 2v5 M16 2v5 M8 14h.1 M12 14h.1 M16 14h.1',
    hist:'M4 8a9 9 0 1 1-1 5 M3 3v5h5 M12 7v5l3 2',
    swap:'M4 8h16l-4-4 M20 16H4l4 4',
    img:'M3 4h18v16H3z M8 9h.1 M4 18l5-5 4 4 3-3 4 4',
    plus:'M12 2a10 10 0 1 0 .1 0 M12 7v10 M7 12h10'
  };
  const ico=(n,x,y,z,col=C.goldDim)=>{ctx.save();ctx.translate(x,y);ctx.scale(z/24,z/24);ctx.strokeStyle=col;ctx.lineWidth=1.8;ctx.lineCap=ctx.lineJoin='round';ctx.stroke(new Path2D(ICON[n]));ctx.restore();};

  // ---- ilustrasi candlestick OHLC market realistis (wick, body, pullback, EMA, volume, price level)
  const drawMarketCandles=(cx,cy,cw,ch,fadeLeft)=>{
    const ohlc=[
      // [open, high, low, close, vol] — struktur market: akumulasi -> sweep -> BOS -> pullback -> ekspansi
      [22,27,17,25,0.34],[25,29,21,23,0.28],[23,28,19,27,0.40],[27,30,15,19,0.58],
      [19,32,17,31,0.78],[31,38,28,36,0.62],[36,39,31,33,0.36],[33,36,29,31,0.30],
      [31,44,30,42,0.74],[42,50,40,48,0.80],[48,52,44,46,0.42],[46,48,39,41,0.45],
      [41,55,40,54,0.86],[54,62,51,60,0.76],[60,64,55,57,0.46],[57,61,53,59,0.40],
      [59,70,57,68,0.82],[68,77,65,75,0.90],[75,79,68,70,0.52],[70,84,69,82,0.88],
      [82,91,79,89,0.94],[89,96,86,93,0.84]
    ];
    ctx.save();
    ctx.beginPath();ctx.rect(cx,cy,cw,ch);ctx.clip();

    const padT=8,padB=Math.max(12,ch*.18),padL=6,padR=10;
    const plotW=cw-padL-padR,plotH=ch-padT-padB;
    const pMin=10,pMax=100;
    const mapY=p=>cy+padT+(1-(p-pMin)/(pMax-pMin))*plotH;
    const step=plotW/ohlc.length;
    const bodyW=Math.max(3.6,Math.min(8.5,step*.58));
    const intensity=fadeLeft?0.78:1;

    // grid harga horizontal tipis
    ctx.save();
    ctx.setLineDash([3,4]);
    [25,48,71,92].forEach(lvl=>{
      const gy=mapY(lvl);
      line(cx+padL,gy,cx+cw-padR,gy,`rgba(255,255,255,${(0.045*intensity).toFixed(3)})`,1);
    });
    ctx.restore();

    // zona demand / FVG halus
    const zTop=mapY(54),zBot=mapY(41);
    ctx.fillStyle=`rgba(196,176,139,${(0.04*intensity).toFixed(3)})`;
    ctx.fillRect(cx+padL+step*11.5,zTop,plotW-step*11.5,zBot-zTop);

    // histogram volume di dasar chart
    const volBase=cy+ch-2,volMaxH=Math.max(10,padB*.82);
    ohlc.forEach((d,i)=>{
      const bull=d[3]>=d[0],vx=cx+padL+(i+.5)*step-bodyW*.42,vhBar=d[4]*volMaxH;
      ctx.fillStyle=bull?`rgba(111,168,137,${(0.16*intensity).toFixed(3)})`:`rgba(206,116,116,${(0.13*intensity).toFixed(3)})`;
      ctx.fillRect(vx,volBase-vhBar,bodyW*.84,vhBar);
    });

    // hitung EMA 5-periode dari close untuk kurva moving average realistis
    const emaPts=[];
    let ema=ohlc[0][3];
    const alphaEma=2/(5+1);
    ohlc.forEach((d,i)=>{
      ema=i===0?d[3]:d[3]*alphaEma+ema*(1-alphaEma);
      emaPts.push({x:cx+padL+(i+.5)*step,y:mapY(ema)});
    });

    // area lembut di bawah EMA
    ctx.beginPath();
    ctx.moveTo(emaPts[0].x,volBase);
    ctx.lineTo(emaPts[0].x,emaPts[0].y);
    for(let i=1;i<emaPts.length;i++){
      const mx=(emaPts[i-1].x+emaPts[i].x)/2,my=(emaPts[i-1].y+emaPts[i].y)/2;
      ctx.quadraticCurveTo(emaPts[i-1].x,emaPts[i-1].y,mx,my);
    }
    const lastEma=emaPts[emaPts.length-1];
    ctx.lineTo(lastEma.x,lastEma.y);
    ctx.lineTo(lastEma.x,volBase);
    ctx.closePath();
    ctx.fillStyle=lg(0,cy+padT,0,volBase,`rgba(196,176,139,${(0.08*intensity).toFixed(3)})`,'rgba(196,176,139,0)');
    ctx.fill();

    // garis EMA halus
    ctx.beginPath();
    ctx.moveTo(emaPts[0].x,emaPts[0].y);
    for(let i=1;i<emaPts.length;i++){
      const mx=(emaPts[i-1].x+emaPts[i].x)/2,my=(emaPts[i-1].y+emaPts[i].y)/2;
      ctx.quadraticCurveTo(emaPts[i-1].x,emaPts[i-1].y,mx,my);
    }
    ctx.lineTo(lastEma.x,lastEma.y);
    ctx.strokeStyle=`rgba(196,176,139,${(0.46*intensity).toFixed(3)})`;
    ctx.lineWidth=1.35;
    ctx.stroke();

    // candle OHLC: wick atas/bawah terpisah dari body agar tidak menembus isi body
    ohlc.forEach((d,i)=>{
      const [o,hi,lo,cl]=d;
      const bull=cl>=o;
      const xC=cx+padL+(i+.5)*step;
      const yH=mapY(hi),yL=mapY(lo),yO=mapY(o),yC=mapY(cl);
      const topB=Math.min(yO,yC),botB=Math.max(yO,yC),bH=Math.max(2.2,botB-topB);
      const wickCol=bull?`rgba(130,184,154,${(0.74*intensity).toFixed(3)})`:`rgba(206,116,116,${(0.68*intensity).toFixed(3)})`;
      const fillCol=bull?`rgba(111,168,137,${(0.44*intensity).toFixed(3)})`:`rgba(206,116,116,${(0.34*intensity).toFixed(3)})`;
      const edgeCol=bull?`rgba(138,194,162,${(0.84*intensity).toFixed(3)})`:`rgba(218,132,132,${(0.78*intensity).toFixed(3)})`;

      if(yH<topB) line(xC,yH,xC,topB,wickCol,1.1);
      if(yL>botB) line(xC,botB,xC,yL,wickCol,1.1);
      ctx.beginPath();
      ctx.roundRect(xC-bodyW/2,topB,bodyW,bH,1.2);
      ctx.fillStyle=fillCol;ctx.fill();
      ctx.strokeStyle=edgeCol;ctx.lineWidth=0.9;ctx.stroke();
    });

    // garis level harga close terakhir + titik fokus
    const last=ohlc[ohlc.length-1],lastX=cx+padL+(ohlc.length-.5)*step,lastY=mapY(last[3]);
    ctx.save();
    ctx.setLineDash([2.5,3]);
    line(cx+padL,lastY,cx+cw-2,lastY,`rgba(130,184,154,${(0.34*intensity).toFixed(3)})`,1);
    ctx.restore();
    ctx.beginPath();ctx.arc(lastX,lastY,4.5,0,Math.PI*2);ctx.fillStyle=`rgba(111,168,137,${(0.24*intensity).toFixed(3)})`;ctx.fill();
    ctx.beginPath();ctx.arc(lastX,lastY,2.1,0,Math.PI*2);ctx.fillStyle=`rgba(146,204,172,${(0.92*intensity).toFixed(3)})`;ctx.fill();

    // gradien fade halus di sisi kiri jika berada di belakang teks pada kartu sempit
    if(fadeLeft){
      ctx.fillStyle=lg(cx,0,cx+cw*.46,0,'rgba(24,27,33,.94)','rgba(24,27,33,.52)','rgba(24,27,33,0)');
      ctx.fillRect(cx,cy,cw*.48,ch);
    }
    ctx.restore();
  };

  // latar matte dark charcoal + ambient subtle
  ctx.fillStyle=lg(0,0,0,vh,C.bg0,'#111419',C.bg1);ctx.fillRect(0,0,vw,vh);
  const amb=ctx.createRadialGradient(vw*.85,0,20,vw*.85,0,vw*.72);
  amb.addColorStop(0,'rgba(196,176,139,.055)');amb.addColorStop(1,'rgba(14,16,19,0)');
  ctx.fillStyle=amb;ctx.fillRect(0,0,vw,vh);

  const P=twoCol?24:22,gap=twoCol?16:15,full=vw-P*2;

  // ---- header (kolom kiri & kanan dihitung dinamis agar tidak pernah bertabrakan)
  const logoX=P,logoY=22,logoS=54;
  rr(logoX,logoY,logoS,logoS,12,'#14171D','rgba(196,176,139,.34)');
  rr(logoX+5,logoY+5,logoS-10,logoS-10,8,lg(logoX+5,logoY+5,logoX+logoS-5,logoY+logoS-5,'rgba(196,176,139,.16)','rgba(196,176,139,.05)'),'rgba(196,176,139,.18)');
  tx('GB',logoX+logoS/2,logoY+36,24,C.goldLight,700,'center',40,SER);

  const auditCx=vw-P-30,div2X=auditCx-42,dateColW=146,dateX=div2X-dateColW-10,div1X=dateX-16;
  const titleX=logoX+logoS+14,titleMaxW=Math.max(180,div1X-titleX-16);
  tx('Trading Cost & ROI',titleX,44,23,C.text,700,'left',titleMaxW,SER);
  ctx.letterSpacing='2px';tx('GOLDEN BREAK CAPITAL',titleX,61,9.6,C.gold,600,'left',titleMaxW);
  tx('TRADE  •  PERFORM  •  GROW',titleX,74,7.8,C.dim,500,'left',titleMaxW);ctx.letterSpacing='0px';

  [div1X,div2X].forEach(x=>line(x,28,x,70,'rgba(255,255,255,.08)'));
  ico('cal',dateX,40,16.5,C.goldDim);
  tx(new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}),dateX+24,48,11,C.text,600,'left',dateColW-24);
  tx('Portfolio Report',dateX+24,62,9.5,C.mut,500,'left',dateColW-24);

  // cap ROI AUDIT minimalis matte
  ctx.save();ctx.strokeStyle='rgba(196,176,139,.26)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(auditCx,49,26,0,Math.PI*2);ctx.stroke();ctx.restore();
  for(const side of[-1,1])for(let i=0;i<7;i++){const a=Math.PI/2+side*(.5+i*.32),x=auditCx+Math.cos(a)*26,y=49+Math.sin(a)*26;ctx.save();ctx.translate(x,y);ctx.rotate(a+side*1.15);ctx.fillStyle='rgba(196,176,139,.48)';ctx.beginPath();ctx.ellipse(0,0,4.2,1.6,0,0,7);ctx.fill();ctx.restore();}
  tx('ROI',auditCx,47,11,C.goldLight,700,'center',36,SER);tx('AUDIT',auditCx,60,9,C.goldDim,600,'center',38,SAN);

  const card=(x,y,w,h)=>rr(x,y,w,h,12,lg(x,y,x,y+h,C.cardTop,C.card),C.line);
  const ribbon=(x,y,title,icon)=>{
    ctx.font=`700 10.8px ${SAN}`;
    const tw=ctx.measureText(title).width+(icon?48:34);
    ctx.save();ctx.beginPath();
    ctx.moveTo(x,y+12);ctx.quadraticCurveTo(x,y,x+12,y);
    ctx.lineTo(x+tw+14,y);ctx.lineTo(x+tw,y+26);ctx.lineTo(x,y+26);ctx.closePath();
    ctx.fillStyle='rgba(196,176,139,.10)';ctx.fill();
    ctx.strokeStyle='rgba(196,176,139,.22)';ctx.lineWidth=1;ctx.stroke();
    ctx.restore();
    if(icon)ico(icon,x+14,y+6.5,12.5,C.gold);
    ctx.letterSpacing='0.6px';
    tx(title,x+(icon?33:14),y+17,10.8,C.goldLight,700);
    ctx.letterSpacing='0px';
  };

  // ---- performa + market candlestick chart
  const perf=(x,y,w,h)=>{
    card(x,y,w,h);
    ribbon(x,y,'PORTFOLIO PERFORMANCE');

    const footLineY=y+h-54;
    const dedicatedChart=w>=680;

    if(dedicatedChart){
      // 3 zona bersih: ROI (33%) | ROE (31%) | Market Candlestick Chart (36%)
      const col1X=x+22;
      const divX=x+Math.round(w*0.335);
      const col2X=divX+22;
      const chartX=x+Math.round(w*0.635);
      const chartW=x+w-14-chartX;
      const chartY=y+14,chartH=footLineY-chartY-10;

      // bingkai halus untuk zona chart market
      rr(chartX,chartY,chartW,chartH,8,'rgba(14,16,19,.45)','rgba(255,255,255,.045)');
      drawMarketCandles(chartX+4,chartY+4,chartW-8,chartH-8,false);

      const valSize=Math.min(44,Math.max(30,w*0.052));
      const labelY=y+54,valY=y+54+(footLineY-y-82)*0.56;
      const col1Max=divX-col1X-18,col2Max=chartX-col2X-18;

      [['ROI REALISASI',T.roi,'Net cash ÷ modal',col1X,col1Max],['ROE TRADING',T.roe,'Net P/L ÷ funding',col2X,col2Max]].forEach(([n,v,sub,bx,mw])=>{
        tx(n,bx,labelY,10.5,C.mut,700);
        const hasVal=v!=null;
        const s=hasVal?pct(v).replace('%',''):'—';
        const col=!hasVal?C.mut:(v<0?C.red:C.green);
        const u=tx(s,bx,valY,valSize,col,800,'left',mw-(hasVal?26:0));
        if(hasVal) tx('%',bx+u+3,valY,valSize*.64,col,700);
        tx(sub,bx,valY+22,10.5,C.dim,500,'left',mw);
      });
      line(divX,y+44,divX,footLineY-14,'rgba(255,255,255,.075)');
    }else{
      // mode compact 2-kolom (Landscape / Report): candlestick tampil elegan di latar kanan dengan fade mask
      const chartW=Math.round(w*0.54),chartX=x+w-chartW-10,chartY=y+26,chartH=footLineY-chartY-8;
      drawMarketCandles(chartX,chartY,chartW,chartH,true);

      const mid=x+w*0.5;
      const col1X=x+20,col2X=mid+20,mw=w*0.5-36;
      const valSize=Math.min(40,Math.max(28,w*0.068));
      const labelY=y+54,valY=y+54+(footLineY-y-82)*0.56;

      [['ROI REALISASI',T.roi,'Net cash ÷ modal',col1X],['ROE TRADING',T.roe,'Net P/L ÷ funding',col2X]].forEach(([n,v,sub,bx])=>{
        tx(n,bx,labelY,10.5,C.mut,700);
        const hasVal=v!=null;
        const s=hasVal?pct(v).replace('%',''):'—';
        const col=!hasVal?C.mut:(v<0?C.red:C.green);
        const u=tx(s,bx,valY,valSize,col,800,'left',mw-(hasVal?24:0));
        if(hasVal) tx('%',bx+u+3,valY,valSize*.64,col,700);
        tx(sub,bx,valY+22,10.5,C.dim,500,'left',mw);
      });
      line(mid,y+44,mid,footLineY-14,'rgba(255,255,255,.075)');
    }

    // bagian payback bawah
    line(x+18,footLineY,x+w-18,footLineY,'rgba(255,255,255,.06)');
    tx('Payback',x+22,y+h-31,10.8,C.text,600);
    tx(`Withdrawal setara ${pct(T.payback)} dari modal`,x+w-22,y+h-31,10.5,C.mut,500,'right',w*.68);
    rr(x+22,y+h-19,w-44,6,3,'rgba(255,255,255,.065)');
    const pw=(w-44)*Math.max(0,Math.min(100,T.payback||0))/100;
    if(pw>0)rr(x+22,y+h-19,Math.max(8,pw),6,3,lg(x+22,0,x+22+Math.max(8,pw),0,C.goldDim,C.goldLight));
  };

  // ---- 8 ringkasan KPI (adaptif: 2×4 di kolom sempit, 4×2 di layout lebar)
  const wdAcc=new Set(wds.map(w=>w.firm)).size;
  const kpi=(x,y,w,h)=>{
    const cols=w<660?2:4,rows=8/cols,g=10;
    const cw=(w-g*(cols-1))/cols,ch=(h-g*(rows-1))/rows;
    const items=[
      ['coins','Total Modal',T.cost,false,C.goldLight,C.goldDim,false],
      ['wallet','Total Withdrawal',T.wd,false,C.text,C.goldDim,false],
      ['up','Total Profit',T.profit,false,C.green,C.green,false],
      ['down','Total Loss',T.loss,false,C.red,C.red,false],
      ['scale','Net Trading P/L',T.net,true,T.net<0?C.red:C.green,C.goldDim,false],
      ['cash','Net Cash',T.cash,true,T.cash<0?C.red:C.green,C.goldDim,false],
      ['users','Jumlah Unit Akun',T.units,false,C.text,C.goldDim,true],
      ['check','Akun dengan WD',wdAcc,false,C.text,C.goldDim,true]
    ];
    items.forEach(([ic,label,raw,signed,col,icCol,isInt],i)=>{
      const bx=x+(i%cols)*(cw+g),by=y+Math.floor(i/cols)*(ch+g);
      card(bx,by,cw,ch);
      const padX=13,topY=by+Math.max(12,ch*.19);
      ico(ic,bx+padX,topY,14.5,icCol);
      txEllip(label,bx+padX+21,topY+11,10,C.mut,500,'left',cw-padX*2-22);
      if(isInt){
        tx(String(raw),bx+padX,by+ch-Math.max(14,ch*.18),20,col,700,'left',cw-padX*2,SER);
      }else{
        const m=splitMoney(raw,signed);
        if(m.sub){
          tx(m.main,bx+padX,by+ch-Math.max(24,ch*.29),14.5,col,700,'left',cw-padX*2,SAN);
          tx(m.sub,bx+padX,by+ch-Math.max(10,ch*.11),9.8,C.mut,500,'left',cw-padX*2,MONF);
        }else{
          tx(m.main,bx+padX,by+ch-Math.max(15,ch*.20),cols===2?16.5:14.5,col,700,'left',cw-padX*2,SAN);
        }
      }
    });
  };

  // ---- tabel prop firm (grid kolom terukur ketat + gutter 12px agar tidak pernah bertumpuk)
  const table=(x,y,w,h)=>{
    card(x,y,w,h);
    ribbon(x,y,'PROP FIRM PORTFOLIO');
    tx(`${firms.length} firm tercatat`,x+w-18,y+18,10.5,C.mut,500,'right');

    const innerL=x+18,innerR=x+w-18,innerW=w-36,colGap=12;
    const roiColW=Math.max(88,Math.min(110,Math.round(innerW*0.165)));
    const numColW=Math.floor((innerW-roiColW-colGap*4)*0.22);
    const firmColW=Math.max(120,innerW-roiColW-numColW*3-colGap*4);

    const xFirm=innerL;
    const xProfitR=xFirm+firmColW+colGap+numColW;
    const xLossR=xProfitR+colGap+numColW;
    const xNetR=xLossR+colGap+numColW;
    const xRoiL=innerR-roiColW;

    const headY=y+50,sepY=y+61;
    tx('Prop Firm',xFirm,headY,10.2,C.goldDim,600,'left',firmColW);
    tx('Profit',xProfitR,headY,10.2,C.goldDim,600,'right',numColW);
    tx('Loss',xLossR,headY,10.2,C.goldDim,600,'right',numColW);
    tx('Net P/L',xNetR,headY,10.2,C.goldDim,600,'right',numColW);
    tx('ROI',innerR-roiColW/2,headY,10.2,C.goldDim,600,'center',roiColW);
    line(x+14,sepY,x+w-14,sepY,C.soft);

    const footNoteH=30;
    const availH=h-(sepY-y)-6;
    const minRowH=mode==='both'?48:44;
    let n=Math.min(firms.length,Math.floor(availH/minRowH));
    if(n<firms.length) n=Math.max(1,Math.floor((availH-footNoteH)/minRowH));
    const hasMore=n<firms.length;
    const bodyH=availH-(hasMore?footNoteH:0);
    const rh=Math.min(58,bodyH/Math.max(1,n));

    if(!firms.length){
      tx('Belum ada data akun.',xFirm,sepY+30,11,C.mut);
    }

    const drawNumCell=(val,signed,col,rightX,midY)=>{
      const m=splitMoney(val,signed);
      if(m.sub){
        tx(m.main,rightX,midY-2,10.5,col,600,'right',numColW);
        tx(m.sub,rightX,midY+11,8.8,C.mut,500,'right',numColW,MONF);
      }else{
        tx(m.main,rightX,midY+4,11,col,600,'right',numColW);
      }
    };

    firms.slice(0,n).forEach((f,i)=>{
      const ry=sepY+i*rh,midY=ry+rh/2;
      rr(xFirm,midY-14,4,28,2,f.color||C.goldDim);
      const nameX=xFirm+13,nameMax=firmColW-14;
      txEllip(f.name,nameX,midY-2,12,C.text,600,'left',nameMax);
      const modalStr=splitMoney(f.cost,false);
      tx(`Modal: ${modalStr.main}`,nameX,midY+13,9.6,C.mut,500,'left',nameMax);

      drawNumCell(f.profit,false,f.profit?C.green:C.dim,xProfitR,midY);
      drawNumCell(f.loss,false,f.loss?C.red:C.dim,xLossR,midY);
      drawNumCell(f.net,true,f.net<0?C.red:(f.net>0?C.green:C.mut),xNetR,midY);

      const hasRoi=f.roi!=null;
      const roiLabel=hasRoi?`ROI ${pct(f.roi)}`:'ROI —';
      const pillBg=!hasRoi?'rgba(150,155,165,.10)':(f.roi<0?'rgba(206,116,116,.12)':'rgba(111,168,137,.12)');
      const pillBr=!hasRoi?'rgba(150,155,165,.24)':(f.roi<0?'rgba(206,116,116,.34)':'rgba(111,168,137,.34)');
      const pillCol=!hasRoi?C.mut:(f.roi<0?C.red:C.green);
      const pillW=roiColW-2;
      rr(xRoiL+2,midY-10.5,pillW,21,10.5,pillBg,pillBr);
      tx(roiLabel,xRoiL+2+pillW/2,midY+3.5,9.6,pillCol,600,'center',pillW-12);

      if(i<n-1 || hasMore) line(x+14,ry+rh,x+w-14,ry+rh,C.soft);
    });

    if(hasMore){
      ico('plus',xFirm,y+h-23,11.5,C.goldDim);
      tx(`+ ${firms.length-n} firm lainnya tidak ditampilkan pada format ini`,xFirm+18,y+h-13,9.8,C.mut,500,'left',innerW-20);
    }
  };

  // ---- withdrawal history (grid kolom terukur dengan gutter 12px)
  const wdRows=Math.max(1,Math.min(wds.length,3));
  const wdH=72+wdRows*(mode==='both'?42:36)+(wds.length>3?22:0);
  const wdBox=(x,y,w,h)=>{
    card(x,y,w,h);
    ribbon(x,y,'WITHDRAWAL HISTORY','hist');
    tx(`${wds.length} transaksi  •  ${wdAcc} akun terkait`,x+w-18,y+18,10.5,C.mut,500,'right',w*.45);

    const innerL=x+18,innerR=x+w-18,innerW=w-36,colGap=12;
    const wDate=Math.max(108,Math.min(156,Math.round(innerW*0.23)));
    const wAmt=Math.max(104,Math.min(164,Math.round(innerW*0.24)));
    const remW=Math.max(120,innerW-wDate-wAmt-colGap*3);
    const wFirm=Math.round(remW*0.52),wNote=remW-wFirm;

    const xDate=innerL,xFirm=xDate+wDate+colGap,xNote=xFirm+wFirm+colGap;
    const headY=y+50,sepY=y+61;
    tx('Tanggal',xDate,headY,10,C.mut,600,'left',wDate);
    tx('Prop Firm',xFirm,headY,10,C.mut,600,'left',wFirm);
    tx('Keterangan',xNote,headY,10,C.mut,600,'left',wNote);
    tx('Nominal',innerR,headY,10,C.mut,600,'right',wAmt);
    line(x+14,sepY,x+w-14,sepY,C.soft);

    const rowStep=mode==='both'?42:36;
    const availH=h-(sepY-y)-8;
    let n=Math.max(1,Math.min(wds.length,Math.floor(availH/rowStep)));
    if(n<wds.length) n=Math.max(1,Math.floor((availH-20)/rowStep));

    if(!wds.length){
      tx('Belum ada withdrawal yang dicatat.',xDate,sepY+26,11,C.mut);
    }
    wds.slice(0,n).forEach((v,i)=>{
      const ry=sepY+i*rowStep,midY=ry+rowStep/2;
      ico('cal',xDate,midY-6,12,C.goldDim);
      tx(fmtDate(v.date),xDate+18,midY+4,10.8,C.text,500,'left',wDate-18);
      txEllip(v.firm||'—',xFirm,midY+4,10.8,C.text,500,'left',wFirm);
      txEllip(v.note||'Withdrawal',xNote,midY+4,10.5,C.mut,500,'left',wNote);
      const m=splitMoney(v.amount,false);
      if(m.sub){
        tx(m.main,innerR,midY-1,12,C.goldLight,700,'right',wAmt);
        tx(m.sub,innerR,midY+12,9,C.mut,500,'right',wAmt,MONF);
      }else{
        tx(m.main,innerR,midY+4,12.5,C.goldLight,700,'right',wAmt);
      }
      if(i<n-1) line(x+14,ry+rowStep,x+w-14,ry+rowStep,C.soft);
    });
    if(n<wds.length){
      tx(`+ ${wds.length-n} transaksi lainnya ada di tracker`,xDate,y+h-11,9.8,C.mut);
    }
  };

  // ---- orkestrasi layout untuk seluruh rasio
  const top=94,foot=vh-60,bot=foot-14,avail=bot-top;
  if(isWide){
    // 16:9 Landscape: Kiri = Perf + 2×4 KPI | Kanan = Prop Firm Table + Withdrawal
    const lw=Math.round((full-gap)*0.455),rx=P+lw+gap,rw=full-lw-gap;
    const perfH=Math.round(Math.min(230,Math.max(198,avail*0.35)));
    perf(P,top,lw,perfH);
    kpi(P,top+perfH+gap,lw,avail-perfH-gap);
    const wdClamp=Math.min(wdH,Math.round(avail*0.32));
    table(rx,top,rw,avail-wdClamp-gap);
    wdBox(rx,bot-wdClamp,rw,wdClamp);
  }else if(isReport){
    // 4:3 Report: Kiri = Perf + 2×4 KPI + Withdrawal | Kanan = Full-height Prop Firm Table
    const lw=Math.round((full-gap)*0.445),rx=P+lw+gap,rw=full-lw-gap;
    const perfH=216,wdClamp=Math.min(wdH,204);
    const kpiH=avail-perfH-wdClamp-gap*2;
    perf(P,top,lw,perfH);
    kpi(P,top+perfH+gap,lw,kpiH);
    wdBox(P,bot-wdClamp,lw,wdClamp);
    table(rx,top,rw,avail);
  }else{
    // 1:1 Square, 4:5 Portrait, 9:16 Story: 1 kolom lega (Perf -> 4×2 KPI -> Table -> Withdrawal)
    const perfH=aspect>=0.88?198:(aspect>=0.68?212:226);
    const kpiH=mode==='both'?186:168;
    const wdClamp=Math.min(wdH,aspect>=0.88?156:214);
    perf(P,top,full,perfH);
    kpi(P,top+perfH+gap,full,kpiH);
    const tableY=top+perfH+kpiH+gap*2;
    const tableH=Math.max(200,bot-wdClamp-gap-tableY);
    table(P,tableY,full,tableH);
    wdBox(P,bot-wdClamp,full,wdClamp);
  }

  // ---- footer matte bersih
  ctx.fillStyle='#0C0E11';ctx.fillRect(0,foot,vw,60);line(0,foot,vw,foot,'rgba(255,255,255,.075)');
  const resBlockW=116,fxBlockW=mode!=='usd'?118:0;
  const metaStartX=vw-P-resBlockW-(fxBlockW?fxBlockW+14:0);
  const footMaxW=Math.max(180,metaStartX-P-20);

  ctx.letterSpacing='2px';tx('GOLDEN BREAK CAPITAL',P,foot+25,10.5,C.gold,700,'left',footMaxW);ctx.letterSpacing='0px';
  tx('Data ini bersumber dari tracker, bukan laporan resmi prop firm.',P,foot+41,9,C.dim,'italic 400','left',footMaxW);

  const meta=(mx,mw,ic,a,b)=>{
    line(mx-10,foot+14,mx-10,foot+46,'rgba(255,255,255,.08)');
    ico(ic,mx,foot+22,15,C.goldDim);
    tx(a,mx+21,foot+26,8.5,C.mut,500,'left',mw-22);
    tx(b,mx+21,foot+41,10.6,C.text,600,'left',mw-22);
  };
  if(mode!=='usd') meta(metaStartX,fxBlockW,'swap','Kurs USD/IDR','Rp '+Math.round(fx).toLocaleString('id-ID'));
  meta(vw-P-resBlockW,resBlockW,'img','Resolusi',`${W} × ${H} px`);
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
    palette:{bgTop:'#13161B',bgMid:'#0E1013',bgBottom:'#0C0E11',surface:'#171A20',surfaceAlt:'#13161B',border:'rgba(196,176,139,0.22)',borderSoft:'rgba(255,255,255,0.075)',goldLight:'#D8C7A8',goldMid:'#C4B08B',goldDark:'#A69372',textMain:'#EAE6DE',textMuted:'#969BA5',textFaint:'#6B717D',positive:'#6FA889',negative:'#CE7474',glowColor:'rgba(196,176,139,0.05)'},
    fonts:{headline:'"Playfair Display",Georgia,serif',body:'"DM Sans","Inter",system-ui,sans-serif',display:'"DM Sans","Inter",sans-serif',mono:'"JetBrains Mono",ui-monospace,monospace'}
  };
  const PAL=theme.palette,FNT=theme.fonts,BRD=theme.brand||{monogram:'GB',name:'GOLDEN BREAK CAPITAL'};
  const HD=FNT.headline,UI=FNT.body,MN=FNT.mono;
  const C={bg:PAL.bgMid,bgTop:PAL.bgTop,bgBot:PAL.bgBottom,card:PAL.surface,card2:PAL.surfaceAlt,line:PAL.borderSoft,border:PAL.border,text:PAL.textMain,mut:PAL.textMuted,faint:PAL.textFaint,gold:PAL.goldMid,goldLight:PAL.goldLight,goldDark:PAL.goldDark,green:PAL.positive,red:PAL.negative,blue:'#7D9BB8'};

  const wide=W/H>1.3,squareish=!wide&&H/W<1.12,s=wide?Math.min(W/1400,H/800):W/1080,pad=Math.round((wide?48:56)*s),gap=Math.round(12*s);
  const sc=v=>v==null?C.mut:v>=0?C.green:C.red;
  const roiIdr=(v,signed=false)=>{const value=num(v)*num(S.fx);return (value<0?'−':signed&&value>0?'+':'')+'Rp '+Math.round(Math.abs(value)).toLocaleString('id-ID');};
  const roiMoney=(v,signed=false)=>roiCurrencyMode==='idr'?roiIdr(v,signed):roiCurrencyMode==='both'?`${usd(v,signed)} · ${roiIdr(v,signed)}`:usd(v,signed);
  drawRoiCard(ctx,W,H,{T,firms,wds,money:roiMoney,fx:num(S.fx),mode:roiCurrencyMode});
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
ensureCalmTheme();
mountOwnerLock();
render(); sync();
})();
