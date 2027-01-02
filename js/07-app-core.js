
(() => {
  // ================= FIREBASE CONFIG =================
  let firebaseConfig = {
  apiKey: "AIzaSyBgg7ej9CMfb3XbVJynMvZ80mwEzmOv2VA",
  authDomain: "funded-journey.firebaseapp.com",
  projectId: "funded-journey",
  storageBucket: "funded-journey.firebasestorage.app",
  messagingSenderId: "754781112163",
  appId: "1:754781112163:web:cc9c398d8ad5e303b4f556",
  measurementId: "G-WBLPS7B1VM"
  };
  const params = new URLSearchParams(location.search);
  if (params.get('fb')) {
    try { firebaseConfig = JSON.parse(atob(params.get('fb'))); } catch(e) { console.warn('fb param invalid', e); }
  }

  const STALE_SEC = 45, OFFLINE_SEC = 120; // EA sync tiap ~20 dtk
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = (n,d=2) => Number(n ?? 0).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
  const money = n => { const v=Number(n||0), sign=v<0?'-':''; return sign+'$'+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); };
  const pct = n => num(n,1)+'%';
  const date = e => e ? new Date(Number(e)*1000).toLocaleString('id-ID',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'}) : '—';
  const dur = sec => { let s=Math.max(0,Math.round(Number(sec||0))), d=Math.floor(s/86400); s%=86400; let h=Math.floor(s/3600); s%=3600; let m=Math.floor(s/60); return (d?d+'h ':'')+(h?h+'j ':'')+(m?m+'m ':'')+Math.floor(s%60)+'d'; };
  const fmtMin = m => { m = Math.max(0, Math.round(m)); return `${Math.floor(m/60)}j ${String(m%60).padStart(2,'0')}m`; };
  const typeTag = t => `<span class="tag ${String(t).includes('buy')?'buy':String(t).includes('sell')?'sell':'neutral'}">${esc(String(t||'—').replaceAll('_',' '))}</span>`;
  const valClass = n => Number(n||0)>=0?'pos':'neg';
  const ymd = d => d.toISOString().slice(0,10);
  function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),1800)}

  // ===== util v5 =====
  const tms = t => { t = Number(t||0); return t && t < 1e12 ? t*1000 : t; };
  const cw = (id, def) => Math.max(300, Math.round(($(id) && $(id).clientWidth) || def));
  // render ulang hanya jika HTML berubah -> tidak ada kedipan tabel/kartu
  function memoHTML(ids){
    const d = Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');
    ids.forEach(id => { const e=$(id); if(!e || e.__memo) return; e.__memo=1; let last;
      Object.defineProperty(e,'innerHTML',{configurable:true,get(){return d.get.call(this)},set(v){ if(v===last) return; last=v; d.set.call(this,v); }}); });
  }
  memoHTML(['positionsTable','ordersTable','historyTable','overviewPos','overviewOrders','overviewHistory','accountKpis','performanceMetrics','guardMini','trendBadgeWrap','sessionInfoWrap','newsInfoWrap','eaStrip','analyticsStats','qualityInfo','riskTable','exposureTable','accountInfo','accountsTable','alertsBox','equityChart','resultChart','balanceCurveChart','drawdownChart','portfolioStats','commandsTable','calGrid','calSummary','newsList','walletKpis','walletsListWrap','walletTxTable','payoutChart','sigLog','calibBody','lvPanel','fiboPot','fiboActive','sigSummary','sigCards','mtfCards','diagBanner','integrityCard','covBox','questBoard']);

  // ================= API server (kontrol & admin, dilindungi PIN) =================
  const API_BASE = (params.get('api') || 'https://funded-journey-nu.vercel.app').replace(/\/+$/, '');
  let adminPin = sessionStorage.getItem('faridfx_pin') || '';
  function askPin(){
    if (adminPin) return true;
    const p = window.prompt('Masukkan PIN kontrol dashboard:');
    if (!p) return false;
    adminPin = p.trim(); sessionStorage.setItem('faridfx_pin', adminPin);
    return true;
  }
  async function callApi(body){
    if (!askPin()) throw new Error('PIN dibatalkan');
    let r, j = {};
    try {
      r = await fetch(API_BASE + '/api/commands', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ ...body, pin: adminPin }) });
      j = await r.json().catch(() => ({}));
    } catch(e){ throw new Error('server tidak terjangkau (' + e.message + ')'); }
    if (r.status === 401) { adminPin = ''; sessionStorage.removeItem('faridfx_pin'); throw new Error('PIN salah'); }
    if (!r.ok || j.ok === false) throw new Error(j.error || ('HTTP ' + r.status));
    return j;
  }
  const todayKey = () => currentAccount?.serverDay || ymd(new Date());
  const marginOk = a => Number(a?.margin || 0) > 0 && a?.marginLevel != null;
  const profitPctOf = a => a?.profitPct != null ? Number(a.profitPct)
    : (Number(a?.startingBalance) > 0 ? (Number(a.equity || 0) - Number(a.startingBalance)) / Number(a.startingBalance) * 100 : null);
  function calcStats(){
    const h = historyCache, fb = (currentAccount && currentAccount.stats) || {};
    if (!h.length) return { ...fb };
    let net=0, gp=0, gl=0, w=0, l=0, vol=0, minT=Infinity, maxT=0;
    h.forEach(t => {
      const n = Number(t.netProfit || 0); net += n; vol += Number(t.volume || 0);
      if (n > 0) { gp += n; w++; } else if (n < 0) { gl += -n; l++; }
      const ct = Number(t.closeTime || 0); if (ct) { minT = Math.min(minT, ct); maxT = Math.max(maxT, ct); }
    });
    return { netProfit: net, winRate: w / h.length * 100, profitFactor: gl > 0 ? gp / gl : gp, avgWin: w ? gp / w : 0, avgLoss: l ? gl / l : 0,
             totalTrades: h.length, totalVolume: vol, periodDays: maxT > minT ? Math.max(1, Math.round((maxT - minT) / 86400)) : 1 };
  }

  // ================= FIREBASE INIT =================
  let app, db;
  try {
    app = firebase.apps && firebase.apps.length ? firebase.app() : firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
  } catch(e) {
    $('state').innerHTML = `<h2>Firebase config belum valid</h2><p>Cek <code>firebaseConfig</code> di dalam file ini. Error: ${esc(e.message)}</p>`;
  }

  // ================= STATE =================
  // ---- diagnosa & ketahanan koneksi ----
  const diag = { auth: 'menunggu…', accounts: null, error: null, docMissing: false, lastSnap: 0 };
  function onListenError(what, err){
    console.error(what, err);
    diag.error = what + ': ' + (err && err.code ? err.code + ' ' : '') + ((err && err.message) || err);
    const hint = err && err.code === 'permission-denied'
      ? 'Login dengan email terverifikasi dan pastikan Admin telah memberi level akses MT5. Akun tanpa hak akses tidak ditampilkan.' : 'Cek koneksi internet dan firebaseConfig.';
    const st = $('state');
    if (st && st.style.display !== 'none') st.innerHTML = `<h2>Gagal membaca ${esc(what)}</h2><p>${esc((err && err.message) || String(err))}<br><br>${hint}</p>`;
    if (window.__FXUI) window.__FXUI.diagChanged();
  }
  function normalizeAccount(a, useCurve){
    if (a.account && typeof a.account === 'object') Object.keys(a.account).forEach(k => { if (a[k] == null) a[k] = a.account[k]; });
    ['balance','equity','margin','marginFree','marginLevel','floatingProfit','credit','startingBalance','dayStartBalance','bid','ask'].forEach(k => {
      if (a[k] != null && typeof a[k] !== 'number') { const n = Number(String(a[k]).replace(/[^0-9.eE+-]/g, '')); if (Number.isFinite(n)) a[k] = n; }
    });
    if (!Number.isFinite(a.balance)) {
      const last = useCurve ? equityCurveCache[equityCurveCache.length - 1] : null;
      if (Number.isFinite(a.equity) && Number.isFinite(a.floatingProfit)) { a.balance = a.equity - a.floatingProfit; a._balanceSrc = 'equity - floating'; }
      else if (last && Number.isFinite(Number(last.balance))) { a.balance = Number(last.balance); a._balanceSrc = 'equityCurve'; }
    }
    return a;
  }

  // ================= SNAPSHOT GUARD =================
  // Penyebab umum "balance/equity berkedip ke angka lain": ada penulis ke-2 (EA lama / terminal lain / payload tes)
  // yang menulis ke dokumen akun yang sama. Guard mengelompokkan snapshot per "sumber" (login|server|broker|currency|leverage|versi EA
  // + level balance), memilih sumber dominan, dan MENGABAIKAN snapshot dari sumber lain. Semua keputusan dicatat utk Diagnosa.
  const GW = 8, guards = {};
  const verNum = v => { const m = String(v||'').match(/(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : 0; };
  const sameSrc = (x,y) => x.fp === y.fp && ((!Number.isFinite(x.bal) && !Number.isFinite(y.bal)) || Math.abs(x.bal - y.bal) <= Math.max(1, 0.12*Math.abs(y.bal)));
  const pinKey = id => 'fx_pin_' + id;
  function getG(id){ return guards[id] || (guards[id] = { obs:[], log:[], rejected:0, stable:null, clusters:[], lastUpd:0, seq:0 }); }
  function guardSnapshot(id, a){
    const g = getG(id);
    const upd = a.updatedAt && a.updatedAt.toMillis ? a.updatedAt.toMillis() : 0;
    const cur = { fp:[a.login,a.server,a.company,a.currency,a.leverage,a.eaVersion].map(v => v==null?'':String(v)).join('|'), bal:Number(a.balance), eq:Number(a.equity), upd, ver:a.eaVersion||'', at:Date.now(), seq:++g.seq };
    const log = (ok, why) => { g.log.unshift({ t:Date.now(), ok, why, bal:cur.bal, eq:cur.eq, fp:cur.fp, ver:cur.ver, upd }); if (g.log.length > 60) g.log.pop(); if (!ok) g.rejected++; return ok; };
    if (upd && g.lastUpd && upd < g.lastUpd - 500) return log(false, 'basi / urutan terbalik (updatedAt lebih lama dari yang sudah diterima)');
    g.obs.push(cur); if (g.obs.length > GW) g.obs.shift();
    const cl = [];
    g.obs.forEach(o => { let c = cl.find(c => sameSrc(c.rep, o)); if (!c) { c = { rep:o, n:0, first:o.seq }; cl.push(c); } c.n++; c.rep = o; });
    g.clusters = cl;
    let pick = null;
    const pin = localStorage.getItem(pinKey(id));
    if (pin) pick = cl.find(c => c.rep.fp === pin) || null;
    if (!pick) {
      const k = g.obs.slice(-3);                                           // 3 snapshot berturut-turut dari sumber yang sama = perubahan nyata (mis. deposit)
      if (k.length === 3 && k.every(o => sameSrc(k[0], o))) pick = cl.find(c => sameSrc(c.rep, k[0]));
    }
    if (!pick) cl.forEach(c => {
      if (!pick) { pick = c; return; }
      const dv = verNum(c.rep.ver) - verNum(pick.rep.ver);
      if (c.n > pick.n || (c.n === pick.n && (dv > 0 || (dv === 0 && c.first < pick.first)))) pick = c;
    });
    g.stable = pick.rep;
    if (sameSrc(pick.rep, cur)) { if (upd) g.lastUpd = Math.max(g.lastUpd, upd); return log(true, ''); }
    return log(false, 'sumber lain terdeteksi (' + (cur.fp !== pick.rep.fp ? 'identitas/EA berbeda' : 'level balance berbeda') + ') — diabaikan');
  }
  function guardInfo(){
    const g = getG(currentAccountId), cl = g.clusters || [];
    return { multi: cl.length > 1, clusters: cl.map(c => ({ fp:c.rep.fp, ver:c.rep.ver, bal:c.rep.bal, eq:c.rep.eq, n:c.n, active: g.stable && c.rep.fp === g.stable.fp && sameSrc(c.rep, g.stable) })), log: g.log, rejected: g.rejected, pinned: localStorage.getItem(pinKey(currentAccountId)) || '' };
  }
  function guardPin(fp){ if (!currentAccountId) return; if (fp) localStorage.setItem(pinKey(currentAccountId), fp); else localStorage.removeItem(pinKey(currentAccountId)); const g = getG(currentAccountId); g.obs = []; g.clusters = []; toast(fp ? 'Sumber dipin — snapshot lain diabaikan' : 'Pin dilepas'); }
  let curveDropped = 0;
  function cleanCurve(rows){
    const n = rows.length; curveDropped = 0; if (n < 5) return rows;
    const med = a => { a.sort((x,y) => x-y); return a.length ? a[a.length>>1] : NaN; }, out = [];
    for (let i = 0; i < n; i++) {
      const bs = [], es = [];
      for (let j = Math.max(0,i-4); j < Math.min(n,i+5); j++) { const b = Number(rows[j].balance), e = Number(rows[j].equity); if (Number.isFinite(b)) bs.push(b); if (Number.isFinite(e)) es.push(e); }
      const mb = med(bs), me = med(es), b = Number(rows[i].balance), e = Number(rows[i].equity);
      const bad = (Number.isFinite(mb) && Number.isFinite(b) && Math.abs(b-mb) > Math.max(1,Math.abs(mb)*0.12)) || (Number.isFinite(me) && Number.isFinite(e) && Math.abs(e-me) > Math.max(1,Math.abs(me)*0.30));
      if (!bad) out.push(rows[i]);
    }
    curveDropped = n - out.length; return out;
  }
  function waitAuth(ms){
    return new Promise(res => {
      let done = false; const fin = () => { if (!done) { done = true; res(); } };
      try {
        const au = firebase.auth();
        let asked = false;
        au.onAuthStateChanged(u => {
          if (u) { diag.auth = u.isAnonymous ? '✅ anonim OK' : '✅ login OK'; fin(); return; }
          // Login anonim hanya bila belum ada sesi, agar akun Google/email tidak tertimpa.
          if (asked || done) return; asked = true;
          au.signInAnonymously().catch(e => { diag.auth = 'tidak aktif (' + (e.code || e.message) + ') — OK jika rules allow read'; fin(); });
        });
      } catch (e) { diag.auth = 'SDK auth tidak tersedia'; fin(); }
      setTimeout(() => { if (!done) diag.auth = 'timeout — lanjut tanpa login'; fin(); }, ms || 4000);
    });
  }

  const ACCOUNT_OWNER_EMAIL = 'farid04siddiq@gmail.com';
  const MEMBER_ACCESS_TIERS = ['NONE', 'MEMBER', 'VERIFIED', 'VVIP'];
  const ACCOUNT_TIER_RANK = { MEMBER:1, VERIFIED:2, VVIP:3 };
  const allowedAccountTiers = tier => Object.keys(ACCOUNT_TIER_RANK)
    .filter(accountTier => (ACCOUNT_TIER_RANK[tier] || 0) >= ACCOUNT_TIER_RANK[accountTier]);
  let accountAccess = { ready:false, allowed:false, owner:false, accessTier:'NONE', uid:'' };
  let memberAccessUnsub = null;

  async function loadAccountAccess(){
    const user = firebase.auth().currentUser;
    accountAccess = { ready:true, allowed:false, owner:false, accessTier:'NONE', uid:'' };
    if (!user || user.isAnonymous || !user.email || !user.emailVerified) {
      diag.auth = user && !user.isAnonymous ? 'email belum terverifikasi' : 'login email diperlukan';
      return false;
    }
    const isOwner = String(user.email).toLowerCase() === ACCOUNT_OWNER_EMAIL;
    if (isOwner) {
      accountAccess = { ready:true, allowed:true, owner:true, accessTier:'VVIP', uid:user.uid };
      diag.auth = 'owner terverifikasi';
      return true;
    }
    try {
      const token = await user.getIdToken(true);
      const response = await fetch('/api/license', {
        method:'POST', credentials:'same-origin', cache:'no-store',
        headers:{ 'Content-Type':'application/json', Authorization:'Bearer '+token },
        body:JSON.stringify({ action:'member:touch', newSession:false })
      });
      const data = await response.json().catch(()=>({}));
      if (!response.ok || data.ok !== true) throw new Error(data.error || ('HTTP '+response.status));
      const profile = await db.collection('gbcRegisteredMembers').doc(user.uid).get();
      const rawTier = profile.exists ? String(profile.data().accessTier || 'NONE').toUpperCase() : 'NONE';
      const accessTier = MEMBER_ACCESS_TIERS.includes(rawTier) ? rawTier : 'NONE';
      accountAccess = { ready:true, allowed:accessTier!=='NONE', owner:false, accessTier, uid:user.uid };
      diag.auth = accessTier!=='NONE' ? ('member tier '+accessTier) : 'akses MT5 belum diberikan';
      return accessTier!=='NONE';
    } catch(error) {
      accountAccess = { ready:true, allowed:false, owner:false, accessTier:'NONE', uid:'' };
      diag.auth = 'akses akun ditolak';
      console.warn('MT5 access profile could not be loaded:', error && error.message || error);
      return false;
    }
  }

  function watchMemberAccess(uid){
    if(memberAccessUnsub){ try{memberAccessUnsub();}catch(_){} memberAccessUnsub=null; }
    if(!uid || accountAccess.owner) return;
    memberAccessUnsub = db.collection('gbcRegisteredMembers').doc(uid).onSnapshot(doc => {
      const rawTier = doc.exists ? String((doc.data()||{}).accessTier || 'NONE').toUpperCase() : 'NONE';
      const next = MEMBER_ACCESS_TIERS.includes(rawTier) ? rawTier : 'NONE';
      if(next === accountAccess.accessTier) return;
      accountAccess.accessTier = next;
      accountAccess.allowed = next !== 'NONE';
      accountsMeta = {};
      currentAccountId = null; currentAccount = null; selSig = '';
      clearAccountListeners();
      if(accountsUnsub){ try{accountsUnsub();}catch(_){} accountsUnsub=null; }
      accountsUnsub = listenAccounts();
    }, error => console.warn('Member access-level listener:', error && error.message || error));
  }
  let accountsMeta = {};
  let currentAccountId = null;
  let currentAccount = null;
  let historyCache = [];
  // OHLC historis yang ditulis webhook dari payload chartBars EA.
  let marketBarsCache = [];
  let dailyPnlMap = new Map();
  let equityCurveCache = [];
  let newsCache = [];
  let commandsCache = [];
  let calendarMonth = new Date();
  let activeUnsubs = [];
  let receivedAt = 0;
  let notifiedKeys = new Set();

  // ================= MODE HEMAT FIRESTORE =================
  // Masalah: listener realtime membaca ulang data besar tiap dibuka (history 4000 dok + equityCurve 1000 + signals 600)
  // dan menerima SETIAP snapshot EA (tiap ~30 dtk = ribuan baca/hari). Mode hemat:
  //  - dokumen akun & daftar akun: polling berkala (bukan realtime) dan BERHENTI saat tab tersembunyi
  //  - history / equityCurve / signals / dailyPnl: cache di browser + hanya baca dokumen BARU (inkremental)
  //  - news dibatasi 60 dokumen terbaru
  const ECO = (() => {
    const LV = { realtime: { doc: 0, list: 0, slow: 0 }, eco: { doc: 30000, list: 120000, slow: 120000 }, ultra: { doc: 90000, list: 300000, slow: 300000 } };
    let mode = localStorage.getItem('fx_eco'); if (!LV[mode]) mode = 'eco';
    const pollers = new Set();
    let sessionReads = 0;
    const dayKey = () => 'fx_reads_' + new Date().toISOString().slice(0, 10);
    const count = (n, min) => { n = Math.max(Number(n) || 0, min || 0); if (!n) return; sessionReads += n; try { localStorage.setItem(dayKey(), String((Number(localStorage.getItem(dayKey())) || 0) + n)); } catch (e) { /* abaikan */ } };
    const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;

    function rt(ref, onData, onErr){ return ref.onSnapshot(s => { count(s.docChanges ? s.docChanges().length : 1); onData(s); }, onErr); }

    // watch: realtime bila mode 'realtime', selain itu polling get() (ref boleh fungsi agar query bisa dibangun ulang tiap poll)
    function watch(ref, kind, onData, onErr, tag){
      const ms = LV[mode][kind];
      if (!ms) return rt(typeof ref === 'function' ? ref() : ref, onData, onErr);
      let stopped = false, timer = null, busy = null;
      const p = { tag: tag || kind, ms, last: 0, tick };
      function tick(){
        if (stopped) return Promise.resolve();
        if (busy) return busy;
        busy = (async () => {
          try {
            const s = await (typeof ref === 'function' ? ref() : ref).get();
            if (stopped) return;
            p.last = Date.now(); count(s.size != null ? s.size : 1, 1); onData(s);
          } catch (e) {
            if (!stopped) { stopped = true; clearTimeout(timer); pollers.delete(p); if (onErr) onErr(e); }
          } finally { busy = null; }
        })();
        return busy;
      }
      const loop = async () => { if (stopped) return; if (!document.hidden) await tick(); if (!stopped) timer = setTimeout(loop, ms); };
      pollers.add(p); loop();
      return () => { stopped = true; clearTimeout(timer); pollers.delete(p); };
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pollers.forEach(p => { if (Date.now() - p.last > p.ms * 0.8) p.tick(); }); });
    function refreshNow(tag){ return Promise.all([...pollers].filter(p => !tag || p.tag === tag).map(p => p.tick())); }

    // ---- cache lokal ----
    const ck = (kind, id) => 'fx_c_' + kind + '_' + id;
    const cget = (kind, id) => { try { const j = JSON.parse(localStorage.getItem(ck(kind, id)) || 'null'); return j && j.v === 1 ? j : null; } catch (e) { return null; } };
    const cset = (kind, id, obj) => { try { localStorage.setItem(ck(kind, id), JSON.stringify({ v: 1, ...obj })); } catch (e) { /* kuota penuh: abaikan */ } };
    function clearCache(id){ ['hist', 'daily', 'curve', 'sig'].forEach(k => { try { localStorage.removeItem(ck(k, id)); } catch (e) { /* abaikan */ } }); }

    // ---- koleksi inkremental: cache + hanya dokumen baru (field numerik waktu) ----
    function incr(o){
      const c = cget(o.kind, o.id), rows = new Map((c && c.rows) || []);
      let numeric = true, first = true, stop = null;
      const val = d => Number(d && d[o.field]);
      const lastOf = () => { let m = 0; rows.forEach(d => { const t = val(d); if (t > m) m = t; }); return m; };
      const emit = () => {
        const arr = [...rows.values()].sort((a, b) => o.dir === 'desc' ? val(b) - val(a) : val(a) - val(b));
        o.apply((o.dir === 'desc' ? arr.slice(0, o.init) : arr.slice(-o.init)).map(x => ({ ...x })));
      };
      if (rows.size) { emit(); first = false; }
      const q = () => {
        const last = rows.size ? lastOf() : 0;
        if (last) return o.col.where(o.field, '>=', last).orderBy(o.field, o.dir);
        return o.dir === 'desc' ? o.col.orderBy(o.field, 'desc').limit(o.init) : o.col.orderBy(o.field, 'asc').limitToLast(o.init);
      };
      stop = watch(q, 'slow', s => {
        let changed = false;
        s.docs.forEach(d => {
          const x = d.data();
          if (!Number.isFinite(val(x))) numeric = false;
          const prev = rows.get(d.id);
          if (!prev || JSON.stringify(prev) !== JSON.stringify(x)) changed = true;
          rows.set(d.id, x);
        });
        if (!numeric) { emit(); if (stop) stop(); return; }          // field waktu bukan angka: jangan polling berulang (bisa boros)
        if (changed || first) { first = false; cset(o.kind, o.id, { rows: [...rows.entries()].slice(-5000) }); emit(); }
      }, o.onErr, o.tag);
      return stop;
    }

    const acc = id => db.collection('accounts').doc(id);
    function history(id, apply, onErr){
      const col = acc(id).collection('history');
      if (mode === 'realtime') return rt(col.orderBy('closeTime', 'desc').limit(4000), s => apply(s.docs.map(d => d.data())), onErr);
      return incr({ col, field: 'closeTime', dir: 'desc', init: 4000, kind: 'hist', id, apply, onErr, tag: 'history' });
    }
    function curve(id, apply, onErr){
      const col = acc(id).collection('equityCurve');
      if (mode === 'realtime') return rt(col.orderBy('ts', 'asc').limitToLast(1000), s => apply(s.docs.map(d => d.data())), onErr);
      return incr({ col, field: 'ts', dir: 'asc', init: 1000, kind: 'curve', id, apply, onErr, tag: 'curve' });
    }
    function signals(id, apply, onErr){
      const col = acc(id).collection('signals');
      if (mode === 'realtime') return rt(col.orderBy('ts', 'desc').limit(600), s => apply(s.docs.map(d => d.data())), onErr);
      return incr({ col, field: 'ts', dir: 'desc', init: 300, kind: 'sig', id, apply, onErr, tag: 'signals' });
    }
    function daily(id, apply, onErr){
      const col = acc(id).collection('dailyPnl');
      if (mode === 'realtime') return rt(col.orderBy('date', 'asc'), s => { const m = new Map(); s.forEach(d => m.set(d.id, d.data())); apply(m); }, onErr);
      const c = cget('daily', id), m = new Map((c && c.rows) || []);
      let first = true;
      if (m.size) { apply(new Map(m)); first = false; }
      const q = () => {
        const ds = [...m.values()].map(x => x && x.date).filter(v => v != null && v !== '').sort(cmp);
        return ds.length >= 10 ? col.orderBy('date', 'asc').where('date', '>=', ds[ds.length - 8]) : col.orderBy('date', 'asc');
      };
      return watch(q, 'slow', s => {
        let changed = false;
        s.docs.forEach(d => { const x = d.data(), prev = m.get(d.id); if (!prev || JSON.stringify(prev) !== JSON.stringify(x)) changed = true; m.set(d.id, x); });
        if (changed || first) { first = false; cset('daily', id, { rows: [...m.entries()] }); apply(new Map(m)); }
      }, onErr, 'daily');
    }
    function news(id, apply, onErr){
      const col = acc(id).collection('newsEvents');
      if (mode === 'realtime') return rt(col.orderBy('time', 'asc'), s => apply(s.docs.map(d => ({ id: d.id, ...d.data() }))), onErr);
      return rt(col.orderBy('time', 'desc').limit(60), s => apply(s.docs.map(d => ({ id: d.id, ...d.data() })).reverse()), onErr);
    }

    const info = () => ({ mode, poll_akun_detik: LV[mode].doc / 1000, poll_data_lain_detik: LV[mode].slow / 1000, reads_sesi_ini: sessionReads, reads_hari_ini_browser_ini: Number(localStorage.getItem(dayKey())) || 0 });
    const label = () => mode === 'eco' ? '🌿 Hemat 30s' : mode === 'ultra' ? '🌿 Ultra 90s' : '⚡ Realtime';
    function paint(){
      const b = $('ecoBtn'), r = $('ecoReads');
      if (b) b.textContent = label();
      if (r) { const i = info(); r.textContent = '≈' + i.reads_sesi_ini + ' baca sesi · ' + i.reads_hari_ini_browser_ini + ' hari ini'; }
    }
    const api = {
      get mode(){ return mode; }, info, watch, history, curve, signals, daily, news, refreshNow, clearCache, paint,
      pollSec: () => LV[mode].doc / 1000,
      onChange: null,
      setMode(m){ if (!LV[m] || m === mode) return; mode = m; localStorage.setItem('fx_eco', m); paint(); if (api.onChange) api.onChange(); },
      bindUi(){
        const b = $('ecoBtn'), f = $('ecoFullBtn');
        if (b) b.onclick = () => {
          const order = ['eco', 'ultra', 'realtime'], next = order[(order.indexOf(mode) + 1) % order.length];
          api.setMode(next);
          toast(next === 'realtime' ? 'Mode Realtime: boros kuota Firestore' : next === 'eco' ? 'Mode Hemat: akun diperbarui tiap 30 dtk, data lain tiap 2 mnt, berhenti saat tab disembunyikan' : 'Mode Ultra: akun tiap 90 dtk, data lain tiap 5 mnt');
        };
        if (f) f.onclick = () => {
          if (!currentAccountId) return;
          if (!confirm('Hapus cache lokal & muat ulang SEMUA riwayat dari Firestore?\nIni membaca ribuan dokumen sekali (boros kuota). Lanjutkan?')) return;
          clearCache(currentAccountId); selectAccount(currentAccountId); toast('Cache dihapus, sinkron penuh dimulai');
        };
        paint(); setInterval(paint, 2000);
      },
    };
    return api;
  })();
  let accountsUnsub = null;

  function clearAccountListeners(){ activeUnsubs.forEach(u=>{try{u()}catch(e){}}); activeUnsubs=[]; }

  let selSig = '';
  function listenAccounts(){
    if (!accountAccess.ready || !accountAccess.allowed) {
      const state = $('state');
      if (state) {
        state.style.display='block';
        state.innerHTML = '<h2>Akses akun MT5 belum tersedia</h2><p>Login menggunakan email terverifikasi. Jika sudah login, minta Owner menetapkan Member Tier pada Admin Dashboard.</p>';
      }
      diag.accounts = 0;
      if (window.__FXUI) window.__FXUI.diagChanged();
      return null;
    }
    const accountQuery = accountAccess.owner
      ? db.collection('accounts')
      : db.collection('accounts').where('minimumAccessTier', 'in', allowedAccountTiers(accountAccess.accessTier));
    return ECO.watch(accountQuery, 'list', snap => {
    snap.docChanges().forEach(ch => {
      const id = ch.doc.id;
      if (ch.type === 'removed') { delete accountsMeta[id]; if (id === currentAccountId) { currentAccountId = null; currentAccount = null; clearAccountListeners(); } return; }
      if (id === currentAccountId && accountsMeta[id]) return;     // akun aktif diumpan lewat listener dokumennya (sudah lewat guard)
      const raw = normalizeAccount(ch.doc.data(), false);
      if (guardSnapshot(id, raw) || !accountsMeta[id]) accountsMeta[id] = raw;
    });
    const ids = Object.keys(accountsMeta);
    diag.accounts = ids.length; diag.error = null;
    if (!ids.length) { const st = $('state'); if (st.style.display !== 'none') st.innerHTML = '<h2>Menunggu akun dari EA…</h2><p>Belum ada akun di Firestore. EA belum mengirim snapshot: cek <code>InpWebhookSecret</code>, whitelist WebRequest, dan tab Experts di MT5. Tekan <b>🩺 Diagnosa</b> untuk rincian.</p>'; }
    const sel = $('accountSelect'), prev = sel.value;
    const sig = ids.map(id => id + ':' + (accountsMeta[id].accountLabel || '')).join('|');
    if (sig !== selSig) {                                           // dropdown dibangun ulang HANYA bila daftar akun berubah (anti-kedip)
      selSig = sig;
      sel.innerHTML = ids.length ? '' : '<option value="">Belum ada akun</option>';
      ids.forEach(id => { const opt = document.createElement('option'); opt.value = id; opt.textContent = `${accountsMeta[id].accountLabel || ('MT5 ' + id)} (${id})`; sel.appendChild(opt); });
    }
    if (ids.length) {
      const stamp = id => {
        const value = accountsMeta[id] && accountsMeta[id].updatedAt;
        if (value && typeof value.toMillis === 'function') return value.toMillis();
        if (value && typeof value.toDate === 'function') return value.toDate().getTime();
        if (value && typeof value.seconds === 'number') return value.seconds * 1000;
        if (value instanceof Date) return value.getTime();
        const numeric = Number(value);
        if (Number.isFinite(numeric) && numeric > 0) return numeric < 1e12 ? numeric * 1000 : numeric;
        const parsed = Date.parse(value || '');
        return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
      };
      const now = Date.now();
      const ranked = ids.slice().sort((a,b) => {
        const ta = stamp(a), tb = stamp(b);
        const liveA = ta > 0 && (now - ta) <= STALE_SEC * 1000;
        const liveB = tb > 0 && (now - tb) <= STALE_SEC * 1000;
        if (liveA !== liveB) return liveA ? -1 : 1;
        if (ta && tb && ta !== tb) return tb - ta;
        if (ta !== tb) return ta ? -1 : 1;
        return a.localeCompare(b);
      });
      const pick = ranked[0];
      sel.value = pick;
      if (pick !== currentAccountId) selectAccount(pick);
    }
    renderAccountsTable();
    if (window.__FXUI) window.__FXUI.diagChanged();
  }, err => { onListenError('daftar akun', err); setTimeout(listenAccounts, 4000); }); }

  const accountSelector = $('accountSelect'); if (accountSelector) { accountSelector.style.display = 'none'; accountSelector.setAttribute('aria-hidden','true'); }

  function selectAccount(id){
    if (!id) return;
    currentAccountId = id;
    clearAccountListeners();
    historyCache = []; overviewHistoryExpanded = false; marketBarsCache = []; dailyPnlMap = new Map(); equityCurveCache = []; newsCache = []; commandsCache = [];
    currentAccount = null; receivedAt = 0; histLimit = 300;           // jangan menampilkan data akun lama pada akun baru
    { const st = $('state'), ct = $('content'); if (st) { st.style.display = 'block'; st.innerHTML = '<h2>Memuat akun ' + esc(id) + '…</h2><p>Menunggu snapshot terbaru dari EA.</p>'; } if (ct) ct.style.display = document.body.classList.contains('g-toolpage') ? 'block' : 'none'; }
    if (window.__FXUI) window.__FXUI.update();

    activeUnsubs.push(ECO.watch(db.collection('accounts').doc(id), 'doc', doc => {
      if (!doc.exists) { diag.docMissing = true; return; }
      const raw = normalizeAccount(doc.data(), true);
      diag.docMissing = false; diag.lastSnap = Date.now();
      if (!guardSnapshot(id, raw)) { if (window.__FXUI) window.__FXUI.diagChanged(); return; }
      currentAccount = raw; accountsMeta[id] = raw;
      receivedAt = raw.updatedAt?.toMillis ? raw.updatedAt.toMillis() : Date.now();
      $('state').style.display='none'; $('content').style.display='block';
      renderAll();
    }, err => { onListenError('dokumen akun', err); setTimeout(() => { if (currentAccountId === id) selectAccount(id); }, 4000); }, 'account'));

    activeUnsubs.push(ECO.history(id, rows => {
      historyCache = rows;
      renderAll();
    }, err => console.warn('history listener', err)));

    activeUnsubs.push(ECO.daily(id, m => {
      dailyPnlMap = m;
      renderAll();
    }, err => console.warn('dailyPnl listener', err)));

    activeUnsubs.push(ECO.curve(id, rows => {
      equityCurveCache = cleanCurve(rows);
      renderAll();
    }, err => console.warn('equityCurve listener', err)));

    activeUnsubs.push(ECO.news(id, rows => {
      newsCache = rows;
      renderNews();
      renderAlerts();
    }, err => console.warn('news listener', err)));

    // Ambil candle OHLC yang disimpan webhook di accounts/{login}/marketBars.
    // Query dibatasi agar P/L Card tidak membaca seluruh koleksi tanpa batas.
    activeUnsubs.push(ECO.watch(
      () => db.collection('accounts').doc(id).collection('marketBars').orderBy('time', 'desc').limit(60),
      'slow',
      snap => {
        marketBarsCache = snap.docs.map(d => ({ id: d.id, ...d.data() }))
          .filter(b => Number(b.time) > 0 && [b.open,b.high,b.low,b.close].every(v => Number.isFinite(Number(v))))
          .sort((a,b) => Number(a.time) - Number(b.time));
        renderAll();
      },
      err => console.warn('marketBars OHLC listener', err),
      'marketBars'
    ));

    activeUnsubs.push(db.collection('accounts').doc(id).collection('commands').orderBy('createdAt','desc').limit(15).onSnapshot(snap => {
      commandsCache = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderCommands();
    }, err => console.warn('commands listener', err)));
  }

  // ---- Diagnosis penyebab Stale/Terputus: probe /api/webhook?health=1 (maks 1x / 30 dtk) ----
  const DIAG = { at: 0, busy: false, res: null };
  async function diagProbe(force){
    if (DIAG.busy || (!force && Date.now() - DIAG.at < 30000)) return DIAG.res;
    DIAG.busy = true; const t0 = performance.now(), ac = new AbortController(), tm = setTimeout(() => ac.abort(), 6000);
    const base = (new URLSearchParams(location.search).get('api') || 'https://funded-journey-nu.vercel.app').replace(/\/+$/, '');
    try { const r = await fetch(base + '/api/webhook?health=1&_=' + Date.now(), { signal: ac.signal, cache: 'no-store' }); const j = await r.json(); DIAG.res = { ok: !!(r.ok && j && j.ok), ms: Math.round(performance.now() - t0), h: j, status: r.status }; }
    catch (e) { DIAG.res = { ok: false, ms: Math.round(performance.now() - t0), err: String((e && e.name) || e) }; }
    finally { clearTimeout(tm); DIAG.busy = false; DIAG.at = Date.now(); }
    return DIAG.res;
  }
  function diagReason(){
    if (!navigator.onLine) return ['perangkat offline', 'Perangkat ini tidak punya koneksi internet.'];
    const d = DIAG.res; if (!d) return null;
    if (!d.ok) return ['webhook tak terjangkau', 'Webhook Vercel tidak bisa dihubungi (' + (d.err || 'HTTP ' + d.status) + '). Cek deployment/domain Vercel.'];
    const h = d.h || {};
    if (h.breaker) return ['Firestore menolak', 'Webhook menahan sinkron: Firestore tidak merespons (kemungkinan kuota write harian habis). Reset sekitar 14.00 WIB atau upgrade ke Blaze.'];
    if (h.lastFailAgoSec != null && (h.lastOkAgoSec == null || h.lastFailAgoSec < h.lastOkAgoSec)) return ['webhook error', 'Webhook gagal ' + h.lastFailAgoSec + ' dtk lalu: ' + (h.lastFailMsg || 'tidak diketahui')];
    if (h.lastOkAgoSec == null) return ['EA belum kirim', 'Webhook sehat tetapi belum menerima kiriman EA sejak instance ini aktif. Cek MT5 (tab Experts, whitelist URL, secret, tombol SYNC).'];
    if (h.lastOkAgoSec > 150) return ['EA diam', 'Webhook sehat, terakhir menerima EA ' + h.lastOkAgoSec + ' dtk lalu. Cek terminal MT5 (online? AutoTrading? SYNC aktif?).'];
    return ['dashboard belum baca', 'Webhook menerima EA (' + h.lastOkAgoSec + ' dtk lalu) tetapi dashboard belum membaca dokumen akun. Cek mode Hemat/Refresh & koneksi Firestore.'];
  }
  window.__diagProbe = diagProbe; window.__diagReason = diagReason;
  function setStatus(){
    const age = receivedAt ? (Date.now()-receivedAt)/1000 : Infinity;
    const dot=$('dot'), label=$('status'), sub=$('statusSub');
    dot.className='dot'; sub.title='';
    const why = () => { diagProbe(false); const r = diagReason(); if (r) sub.title = r[1]; return r ? ' \u00b7 ' + r[0] : ''; };
    if(!receivedAt){dot.classList.add('offline');label.textContent='Menunggu data';sub.textContent='Belum ada snapshot'+why()}
    else if(age<=STALE_SEC+ECO.pollSec()){dot.classList.add('live');label.textContent='Live';sub.textContent='Update '+Math.round(age)+'d lalu'}
    else if(age<=OFFLINE_SEC+ECO.pollSec()){dot.classList.add('warn');label.textContent='Stale';sub.textContent='Update '+Math.round(age)+'d lalu'+why()}
    else {dot.classList.add('offline');label.textContent='Terputus';sub.textContent='Update '+Math.round(age)+'d lalu'+why()}
  }
  setInterval(setStatus, 1000);
  setInterval(() => { if (currentAccount && !document.hidden) renderPositions(); }, 1000); // live min-hold countdown

  // ================= MASTER RENDER =================
  let renderTimer = null;
  function renderAll(){ if (renderTimer) return; renderTimer = setTimeout(() => { renderTimer = null; renderAllNow(); }, 60); }
  function renderAllNow(){
    if (!currentAccount) return;
      window.__FX_RECAP_DATA = { account: currentAccount, history: historyCache, daily: dailyPnlMap };
      window.dispatchEvent(new CustomEvent('fx-recap-sync'));
    renderEaStrip();
    renderOverview();
    renderPositions();
    renderOrders();
    renderHistoryTab();
    renderAnalytics();
    renderCalendar();
    renderPortfolio();
    renderRisk();
    renderMarginGuard();
    renderAccountInfo();
    renderAccountsTable();
    renderAlerts();
    renderCommands();
    setStatus();
    try { if (window.__FXUI) window.__FXUI.update(); } catch (e) { console.warn('ui', e); }
  }

  // ================= EA STATUS STRIP (v4.14 fields) =================
  function renderEaStrip(){
    const a = currentAccount;
    const pills = [];

    pills.push(pill('EA', a.eaEnabled ? 'ON' : 'OFF (paused)', a.eaEnabled ? 'on' : 'off'));
    pills.push(pill('SYNC', a.syncEnabled ? 'ON' : 'OFF', a.syncEnabled ? 'on' : 'off'));

    if (a.trendEnabled) {
      const d = Number(a.trendDir||0);
      const cls = d>0 ? 'on' : d<0 ? 'danger' : 'warn';
      const txt = d>0 ? `UP ${num(a.trendAbovePct,0)}%` : d<0 ? `DOWN ${num(a.trendBelowPct,0)}%` : 'NETRAL';
      pills.push(pill('TREND ' + (a.trendTF||''), txt, cls));
    }

    if (a.sessionNow) pills.push(pill('SESI', a.sessionNow.replace(/^Sesi:\s*/,''), 'off'));

    if (a.newsBlackout) pills.push(pill('NEWS', 'BLACKOUT', 'danger'));
    else if (a.nextNewsTime) {
      const mins = Math.round((Number(a.nextNewsTime) - Date.now()/1000) / 60);
      if (mins > 0 && mins < 720) pills.push(pill('NEWS', `${fmtMin(mins)} lagi`, mins <= 30 ? 'warn' : 'off'));
    }

    if (a.lockout) pills.push(pill('LOCKOUT', 'AKTIF', 'danger'));
    else if (a.lossGuardTriggered) pills.push(pill('LOSS GUARD', 'TERPICU', 'warn'));

    if (a.minHoldGuardOn) pills.push(pill('MIN-HOLD', `${a.minHoldSeconds||0}s`, 'off'));

    $('eaStrip').innerHTML = pills.join('');
  }

  function pill(k, v, cls){
    return `<span class="pill2 ${cls}"><span class="dotmini"></span><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></span>`;
  }

  let webhookHealth = {ok:null, at:0, service:''};
  async function probeWebhookHealth(){
    try {
      const r = await fetch(EP, { method:'GET', cache:'no-store' });
      const j = await r.json();
      webhookHealth = { ok: !!(r.ok && j && j.ok === true), at: Date.now(), service: j?.service || '' };
    } catch (e) {
      webhookHealth = { ok:false, at:Date.now(), service:'' };
    }
    if (currentAccount) renderOverview();
  }
  probeWebhookHealth();
  setInterval(probeWebhookHealth, 15000);

  let overviewHistoryExpanded = false;
  const overviewHistoryToggle = $('overviewHistoryToggle');
  if (overviewHistoryToggle && !overviewHistoryToggle.dataset.bound) {
    overviewHistoryToggle.dataset.bound = '1';
    overviewHistoryToggle.addEventListener('click', () => {
      overviewHistoryExpanded = !overviewHistoryExpanded;
      renderOverview();
    });
  }

  function renderOverview(){
    const a=currentAccount, p=a.positions||[], o=a.pendingOrders||[], s=calcStats();
    $('accLogin').textContent=a.login??'—'; $('accServer').textContent=a.server??'—';
    $('accCompany').textContent=a.company??'—'; $('accCurrency').textContent=a.currency??'—';
    $('accLev').textContent=a.leverage?'1:'+a.leverage:'—';
    $('lastSnapshot').textContent = receivedAt ? new Date(receivedAt).toLocaleString('id-ID',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'}) : '—';

    const snapAgeSec = receivedAt ? Math.max(0, (Date.now() - Number(receivedAt))/1000) : Infinity;
    const syncState = snapAgeSec <= 20 ? ['LIVE','buy'] : snapAgeSec <= 60 ? ['STALE','medium'] : ['OFFLINE','sell'];
    const syncEl = $('liveSyncState');
    if (syncEl) { syncEl.textContent = syncState[0]; syncEl.className = 'tag ' + (syncState[1] === 'buy' ? 'buy' : syncState[1] === 'sell' ? 'sell' : 'medium'); }
    const snapText = receivedAt ? new Date(receivedAt).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'medium'}) : 'Belum ada snapshot';
    const lastCmd = (commandsCache || []).slice().sort((x,y) => {
      const tx=x.createdAt?.toMillis ? x.createdAt.toMillis() : Number(x.createdAt||0);
      const ty=y.createdAt?.toMillis ? y.createdAt.toMillis() : Number(y.createdAt||0); return ty-tx;
    })[0];
    if ($('liveSyncMetrics')) $('liveSyncMetrics').innerHTML = [
      ['Sumber data',a.dataSource === 'mt5_ea' ? 'MT5 EA' : 'EA → Webhook → Firestore'],
      ['Snapshot terakhir',snapText],
      ['Umur snapshot',Number.isFinite(snapAgeSec) ? Math.round(snapAgeSec)+' detik' : '—'],
      ['Webhook',webhookHealth.ok === true ? 'HTTP OK · ' + (webhookHealth.service || 'endpoint aktif') : webhookHealth.ok === false ? 'Tidak terjangkau' : 'Memeriksa endpoint…'],
      ['Versi EA',a.eaVersion ? 'v' + a.eaVersion : 'Belum dikirim']
    ].map(x=>`<div class="info"><small>${x[0]}</small><b>${esc(x[1])}</b></div>`).join('');
    if ($('liveCommandState')) $('liveCommandState').textContent = lastCmd
      ? `Perintah terakhir: ${lastCmd.action || '—'} · ${lastCmd.status || 'pending'} · ${lastCmd.message || 'menunggu acknowledgement EA'}`
      : 'Belum ada perintah remote yang tercatat.';
    const maxFlOn = a.maxFloatingLossEnabled === true && Number(a.maxFloatingLossPct||0)>0;
    if ($('liveMaxFLState')) { $('liveMaxFLState').textContent = maxFlOn ? 'AKTIF DI EA' : (a.maxFloatingLossEnabled === false ? 'NONAKTIF DI EA' : 'BELUM DIKIRIM EA'); $('liveMaxFLState').className = 'tag ' + (maxFlOn ? 'buy' : 'neutral'); }
    if ($('liveMaxFLMetrics')) $('liveMaxFLMetrics').innerHTML = [
      ['Max FL',a.maxFloatingLossPct!=null ? pct(a.maxFloatingLossPct) : 'Belum dikirim'],
      ['Buffer slippage',a.floatingLossSlippageBufferPct!=null ? pct(a.floatingLossSlippageBufferPct) : 'Belum dikirim'],
      ['Batas efektif',a.maxFloatingLossEffectivePct!=null ? pct(a.maxFloatingLossEffectivePct) : 'Belum dikirim'],
      ['Baseline',a.maxFloatingLossBaseline!=null ? money(a.maxFloatingLossBaseline) : 'Belum dikirim'],
      ['Auto-close',a.maxFloatingLossAutoClose===true ? 'Aktif' : (a.maxFloatingLossAutoClose===false ? 'Nonaktif' : 'Belum dikirim')],
      ['Cek posisi',a.maxFloatingLossCheckAgeSec!=null ? (Number(a.maxFloatingLossCheckAgeSec)>0 ? '≤ '+a.maxFloatingLossCheckAgeSec+' detik' : 'Semua umur') : 'Belum dikirim']
    ].map(x=>`<div class="info"><small>${x[0]}</small><b>${esc(x[1])}</b></div>`).join('');
    if ($('liveMaxFLNote')) $('liveMaxFLNote').textContent = maxFlOn
      ? `Baseline: ${a.maxFloatingLossBaselineSource || 'sesuai EA'}. Buffer adalah percentage points. Nilai ini read-only dari snapshot live.`
      : 'Belum dapat dipastikan aktif: kompilasi dan pasang EA versi Max FL, lalu tunggu snapshot baru. Pengaturan Backtest tidak mengubah input EA.';

    $('accountKpis').innerHTML=[
      ['Balance',money(a.balance),'','Account balance'],
      ['Equity',money(a.equity),valClass((a.equity??0)-(a.balance??0)),'Balance + floating P/L'],
      ['Floating P/L',money(a.floatingProfit),valClass(a.floatingProfit),'Current unrealized result'],
      ['Free Margin',money(a.marginFree),'','Available margin'],
      ['Margin Level',marginOk(a)?pct(a.marginLevel):'—','',marginOk(a)?'MT5 margin level':'Tidak ada posisi terbuka'],
      ['Profit vs Modal',profitPctOf(a)!=null?(profitPctOf(a)>=0?'+':'')+pct(profitPctOf(a)):'—',(profitPctOf(a)??0)>=0?'pos':'neg','Target '+(a.profitTargetPct!=null?pct(a.profitTargetPct):'—')]
    ].map(x=>`<div class="card kpi tilt"><div class="label">${x[0]}</div><div class="value ${x[2]}">${x[1]}</div><div class="sub">${x[3]}</div></div>`).join('');

    $('periodLabel').textContent = s.periodDays ? `${s.periodDays} hari` : 'periode EA';
    $('performanceMetrics').innerHTML=[
      ['Net Profit',money(s.netProfit),valClass(s.netProfit)],
      ['Win Rate',pct(s.winRate), ''],
      ['Profit Factor',num(s.profitFactor), ''],
      ['Avg Win',money(s.avgWin),'pos'],
      ['Avg Loss','-'+money(s.avgLoss).replace('-',''),'neg'],
      ['Trades',num(s.totalTrades,0), '']
    ].map(x=>`<div class="metric"><label>${x[0]}</label><strong class="${x[2]}">${x[1]}</strong></div>`).join('');

    renderTrendBadge(a);
    renderGuardMini(a);

    if ($('overviewPos')) $('overviewPos').innerHTML = positionTable(p.slice(0,8), false, false);
    if ($('overviewOrders')) $('overviewOrders').innerHTML = orderTable(o.slice(0,8));
    const recentHistory = [...historyCache].sort((x,y)=>Number(y.closeTime||0)-Number(x.closeTime||0));
    const overviewHistoryRows = overviewHistoryExpanded ? recentHistory : recentHistory.slice(0,10);
    if ($('overviewHistory')) $('overviewHistory').innerHTML = historyRowsTable(overviewHistoryRows);
    const historyCount = $('overviewHistoryCount');
    if (historyCount) historyCount.textContent = historyCache.length.toLocaleString('id-ID') + ' trade' + (overviewHistoryExpanded ? ' · semua dimuat' : ' · 10 terbaru');
    const historyToggle = $('overviewHistoryToggle');
    if (historyToggle) {
      historyToggle.style.display = recentHistory.length > 10 ? '' : 'none';
      historyToggle.textContent = overviewHistoryExpanded ? 'Tampilkan 10 terbaru' : 'Tampilkan semua (' + recentHistory.length.toLocaleString('id-ID') + ')';
      historyToggle.setAttribute('aria-expanded', overviewHistoryExpanded ? 'true' : 'false');
    }
    drawEquity(a);
  }

  function renderTrendBadge(a){
    $('trendTFLabel').textContent = a.trendEnabled ? ('TF ' + (a.trendTF||'—')) : 'nonaktif';
    if (!a.trendEnabled) {
      $('trendBadgeWrap').innerHTML = '<p style="color:var(--faint);font-size:11px">Filter trend AO nonaktif di EA.</p>';
    } else {
      const d = Number(a.trendDir||0);
      const cls = d>0?'up':d<0?'down':'flat';
      const icon = d>0?'▲':d<0?'▼':'●';
      const txt = d>0?'UP':d<0?'DOWN':'NETRAL';
      const above = Number(a.trendAbovePct||0), below = Number(a.trendBelowPct||0);
      $('trendBadgeWrap').innerHTML = `
        <div class="trend-badge ${cls}">
          <div class="dirbox">${icon}</div>
          <div><div class="tt">Trend AO: ${txt}</div><div class="ts">Dominasi AO 20-30 candle terakhir</div></div>
        </div>
        <div class="trend-bar"><i style="width:${above}%"></i></div>
        <div style="display:flex;justify-content:space-between;font-size:9.5px;color:var(--faint);margin-top:4px">
          <span>${num(below,0)}% di bawah 0</span><span>${num(above,0)}% di atas 0</span>
        </div>`;
    }
    const sesTxt = a.sessionNow || 'Data sesi belum tersedia dari EA';
    $('sessionInfoWrap').innerHTML = `<div class="info"><small>Sesi Trading</small><b>${esc(sesTxt)}</b></div>`;
    let newsTxt = 'News filter nonaktif';
    if (a.newsBlackout) newsTxt = '⚠ Jendela blackout AKTIF: ' + (a.nextNews || 'event penting');
    else if (a.nextNewsTime) {
      const mins = Math.round((Number(a.nextNewsTime) - Date.now()/1000)/60);
      newsTxt = mins > 0 ? `${esc(a.nextNews||'Event')} — ${fmtMin(mins)} lagi` : 'Tidak ada event terjadwal';
    } else if (a.nextNews===''||a.nextNews==null) newsTxt = 'Tidak ada event high-impact dlm 12 jam ke depan';
    $('newsInfoWrap').innerHTML = `<div class="info"><small>News Terdekat</small><b>${esc(newsTxt)}</b></div>`;
  }

  function renderGuardMini(a){
    const dPct = Number(a.dailyLossPct||0), dLim = Number(a.dailyLossLimitPct||0);
    const oPct = Number(a.overallLossPct||0), oLim = Number(a.overallLossLimitPct||0);
    const dUse = dLim>0 ? dPct/dLim*100 : 0, oUse = oLim>0 ? oPct/oLim*100 : 0;
    const rows = [
      ['Daily', dPct, dLim, dUse, a.dailyRoomMoney],
      ['Overall', oPct, oLim, oUse, a.overallRoomMoney],
    ];
    $('guardMini').innerHTML = rows.map(r => `
      <div style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:5px">
          <span class="strong">${r[0]}</span><span class="mono">${num(r[1],2)}% / ${num(r[2],1)}%${r[4]!=null?' · sisa '+money(r[4]):''}</span>
        </div>
        <div class="riskbar"><i style="width:${Math.min(100,r[3])}%;background:${r[3]>=90?'var(--red)':r[3]>=70?'var(--amber)':'var(--green)'}"></i></div>
      </div>`).join('') +
      `<div style="font-size:10.5px;color:${a.lockout?'var(--red)':a.lossGuardTriggered?'var(--amber)':'var(--faint)'}">${a.lockout?'⚠ LOCKOUT aktif — posisi/order baru langsung ditutup':a.lossGuardTriggered?'⚠ Loss guard terpicu — reentry & order remote diblokir':'Status aman, tidak ada guard aktif'}</div>`;
  }

  function minHoldFrac(p){
    const need = Number(currentAccount?.minHoldSeconds || 0);
    if (!currentAccount?.minHoldGuardOn || !need) return null;
    const held = Number(p.heldSeconds || 0) + (Date.now()/1000 - (receivedAt/1000 || Date.now()/1000));
    const frac = Math.max(0, Math.min(1, held / need));
    return { frac, remain: Math.max(0, Math.round(need - held)) };
  }

  function positionTable(rows, full, withActions){
    const head = `<thead><tr><th>Symbol</th><th>Type</th><th>Volume</th><th>Open</th><th>Current</th><th>SL</th><th>TP</th><th>Floating P/L</th><th>Risk</th><th>Min-Hold</th>${full?'<th>Open Time</th><th>Ticket</th><th>Comment</th>':''}${withActions?'<th>Aksi</th>':''}</tr></thead>`;
    const cols = (full?13:10) + (withActions?1:0);
    if(!rows.length) return head+'<tbody><tr><td class="empty" colspan="'+cols+'">Tidak ada posisi berjalan.</td></tr></tbody>';
    return head+'<tbody>'+rows.map(p=>{
      const mh = minHoldFrac(p);
      const mhCell = mh ? (mh.frac>=1 ? '<span class="tag buy">lolos</span>' : `<span class="mh-bar"><i style="width:${mh.frac*100}%"></i></span><span class="mono" style="font-size:9.5px">${mh.remain}s</span>`) : '<span style="color:var(--faint)">—</span>';
      return `<tr>
      <td class="strong">${esc(p.symbol)}</td><td>${typeTag(p.type)}</td><td class="mono">${num(p.volume)}</td>
      <td class="mono">${esc(p.priceOpen)}</td><td class="mono">${esc(p.priceCurrent)}</td><td class="mono">${p.sl?esc(p.sl):'<span class=\"neg\">kosong</span>'}</td><td class="mono">${p.tp?esc(p.tp):'—'}</td>
      <td class="mono ${valClass(p.profit)}">${money(p.profit)}</td>
      <td class="mono">${p.riskMoney?money(p.riskMoney)+' ('+pct(p.riskPct)+')':'—'}</td>
      <td>${mhCell}</td>
      ${full?`<td class="mono">${date(p.openTime)}</td><td class="mono">${esc(p.ticket)}</td><td>${esc(p.comment||'—')}</td>`:''}
      ${withActions?`<td><button class="btn danger" data-close-ticket="${esc(p.ticket)}" style="padding:5px 9px;font-size:10px">Close</button></td>`:''}
      </tr>`;
    }).join('')+'</tbody>';
  }

  function orderTable(rows){
    const head='<thead><tr><th>Symbol</th><th>Type</th><th>Volume</th><th>Price</th><th>SL</th><th>TP</th><th>Setup</th><th>Expiration</th><th>Ticket</th></tr></thead>';
    if(!rows.length) return head+'<tbody><tr><td class="empty" colspan="9">Tidak ada pending order.</td></tr></tbody>';
    return head+'<tbody>'+rows.map(o=>`<tr><td class="strong">${esc(o.symbol)}</td><td>${typeTag(o.type)}</td><td class="mono">${num(o.volume)}</td><td class="mono">${esc(o.price)}</td><td class="mono">${o.sl?esc(o.sl):'—'}</td><td class="mono">${o.tp?esc(o.tp):'—'}</td><td class="mono">${date(o.timeSetup)}</td><td class="mono">${o.timeExpiration?date(o.timeExpiration):'—'}</td><td class="mono">${esc(o.ticket)}</td></tr>`).join('')+'</tbody>';
  }

  function historyRowsTable(rows){
    const head='<thead><tr><th>Symbol</th><th>Type</th><th>Volume</th><th>Open</th><th>Close</th><th>Open Time</th><th>Close Time</th><th>Duration</th><th>Gross</th><th>Swap</th><th>Commission</th><th>Net</th><th>Ticket</th></tr></thead>';
    if(!rows.length) return head+'<tbody><tr><td class="empty" colspan="13">Tidak ada trade history.</td></tr></tbody>';
    return head+'<tbody>'+rows.map(t=>`<tr><td class="strong">${esc(t.symbol)}</td><td>${typeTag(t.type)}</td><td class="mono">${num(t.volume)}</td><td class="mono">${esc(t.openPrice)}</td><td class="mono">${esc(t.closePrice)}</td><td class="mono">${date(t.openTime)}</td><td class="mono">${date(t.closeTime)}</td><td class="mono">${dur(t.durationSec)}</td><td class="mono ${valClass(t.profit)}">${money(t.profit)}</td><td class="mono">${money(t.swap)}</td><td class="mono">${money(t.commission)}</td><td class="mono ${valClass(t.netProfit)}">${money(t.netProfit)}</td><td class="mono">${esc(t.ticket)}</td></tr>`).join('')+'</tbody>';
  }

  function renderPositions(){ if (!currentAccount) return; if (armedEl && $('positionsTable').contains(armedEl)) return; $('positionsTable').innerHTML = positionTable(filteredPositions(), true, true); }
  function filteredPositions(){
    const q=($('posSearch')?.value||'').toLowerCase(), f=$('posFilter')?.value||'all';
    return (currentAccount?.positions||[]).filter(p=>(f==='all'||p.type===f)&&(!q||[p.symbol,p.ticket,p.comment,p.type].join(' ').toLowerCase().includes(q)));
  }
  function renderOrders(){ $('ordersTable').innerHTML = orderTable(filteredOrders()); }
  function filteredOrders(){
    const q=($('ordSearch')?.value||'').toLowerCase();
    return (currentAccount?.pendingOrders||[]).filter(o=>!q||[o.symbol,o.ticket,o.type,o.comment].join(' ').toLowerCase().includes(q));
  }
  let histLimit = 300;
  function renderHistoryTab(){
    const rows = filteredHistory();
    $('historyTable').innerHTML = historyRowsTable(rows.slice(0,histLimit));
    const mb = $('histMore'); if (mb) { mb.style.display = rows.length > histLimit ? 'flex' : 'none'; mb.firstElementChild.textContent = `Tampilkan ${Math.min(300, rows.length-histLimit)} lagi (${rows.length-histLimit} tersisa)`; }
    const hc = $('histCount'); if (hc) hc.textContent = `${rows.length} trade` + (rows.length !== historyCache.length ? ` (terfilter dari ${historyCache.length})` : '');
  }
  $('histMore')?.addEventListener('click', () => { histLimit += 300; renderHistoryTab(); });
  function filteredHistory(){
    const q=($('histSearch')?.value||'').toLowerCase(), f=$('histResult')?.value||'all';
    return historyCache.filter(t=>(f==='all'||(f==='win'?Number(t.netProfit)>0:Number(t.netProfit)<0))&&(!q||[t.symbol,t.ticket,t.type].join(' ').toLowerCase().includes(q)));
  }
  ['posSearch','posFilter','ordSearch','histSearch','histResult'].forEach(id=>$(id)?.addEventListener('input',()=>{ if(id.startsWith('pos'))renderPositions(); else if(id.startsWith('ord'))renderOrders(); else renderHistoryTab(); }));

  // ================= CONTROL TAB =================
  function sendCommand(action, params){
    if (!currentAccountId) { toast('Pilih akun dulu'); return; }
    params = params || [];
    if (action === 'open_order' && currentAccount &&
        currentAccount.maxFloatingLossEnabled === true &&
        Number(currentAccount.maxFloatingLossPct || 0) > 0) {
      const dir = String(params[0] || '');
      const lot = Number(params[1] || 0);
      const sl = Number(params[2] || 0);
      const entry = dir === 'buy' ? Number(currentAccount.ask || 0) : Number(currentAccount.bid || 0);
      const baseline = Number(currentAccount.maxFloatingLossBaseline || 0);
      const effectivePct = Number(currentAccount.maxFloatingLossEffectivePct ??
        Math.max(0, Number(currentAccount.maxFloatingLossPct || 0) - Number(currentAccount.floatingLossSlippageBufferPct || 0)));
      if (!(sl > 0)) { toast('Order ditolak di web: Max FL aktif, Stop Loss wajib diisi.'); return; }
      if (!(entry > 0) || !(lot > 0) || !(baseline > 0)) { toast('Order ditolak di web: snapshot harga/baseline EA belum lengkap. Tunggu sinkronisasi EA.'); return; }
      if ((dir === 'buy' && sl >= entry) || (dir === 'sell' && sl <= entry)) { toast('Order ditolak di web: posisi SL tidak valid terhadap entry.'); return; }
      const tickSize = Number(currentAccount.tickSize || 0), tickValueLoss = Number(currentAccount.tickValueLoss || 0);
      let riskMoney = -1;
      if (tickSize > 0 && tickValueLoss > 0) riskMoney = Math.abs(entry - sl) / tickSize * tickValueLoss * lot;
      else if (Number(currentAccount.contractSize || 0) > 0 && String(currentAccount.currency || '').toUpperCase() === 'USD') riskMoney = Math.abs(entry - sl) * Number(currentAccount.contractSize) * lot;
      if (!(riskMoney >= 0)) { toast('Order ditahan di web: spesifikasi tick/contract belum tersedia untuk estimasi risiko. EA tetap menjadi validator final.'); return; }
      const allowed = baseline * effectivePct / 100;
      if (riskMoney > allowed + 1e-8) { toast(`Order ditolak di web: estimasi risiko ${money(riskMoney)} > batas Max FL efektif ${money(allowed)} (${pct(effectivePct)}).`); return; }
    }
    callApi({ accountId: currentAccountId, action, params })
      .then(() => toast(`Perintah "${action}" terkirim — EA mengambilnya dlm ±5 detik.`))
      .catch(e => toast('Gagal kirim perintah: ' + e.message));
  }

  let armedEl = null, armedTimer = null;
  function armOrFire(el, fireFn){
    if (armedEl === el) {
      clearTimeout(armedTimer);
      el.textContent = el.dataset.orig; el.style.background = ''; el.style.borderColor = ''; el.style.color = '';
      armedEl = null;
      fireFn();
      return;
    }
    if (armedEl) { armedEl.textContent = armedEl.dataset.orig; armedEl.style.background=''; armedEl.style.borderColor=''; armedEl.style.color=''; }
    el.dataset.orig = el.dataset.orig || el.textContent;
    el.textContent = '⚠ Yakin? Klik lagi';
    el.style.background = 'var(--amber-soft)'; el.style.borderColor = 'var(--amber)'; el.style.color = '#ffe1a8';
    armedEl = el;
    armedTimer = setTimeout(() => {
      el.textContent = el.dataset.orig; el.style.background=''; el.style.borderColor=''; el.style.color='';
      armedEl = null;
    }, 4000);
  }

  document.querySelectorAll('[data-cmd]').forEach(btn => {
    btn.addEventListener('click', () => armOrFire(btn, () => sendCommand(btn.dataset.cmd)));
  });
  $('ctlEaOff').addEventListener('click', () => sendCommand('ea_off')); // panic-pause langsung
  $('ctlEaOn').addEventListener('click', () => armOrFire($('ctlEaOn'), () => sendCommand('ea_on')));
  $('ctlSyncOn').addEventListener('click', () => sendCommand('sync_on'));
  $('ctlSyncOff').addEventListener('click', () => sendCommand('sync_off'));
  $('ctlBuy').addEventListener('click', () => sendCommand('open_order', ['buy', $('ctlLot').value || '0.01', $('ctlSL').value || '0', $('ctlTP').value || '0']));
  $('ctlSell').addEventListener('click', () => sendCommand('open_order', ['sell', $('ctlLot').value || '0.01', $('ctlSL').value || '0', $('ctlTP').value || '0']));

  $('positionsTable').addEventListener('click', e => {
    const btn = e.target.closest('[data-close-ticket]');
    if (!btn) return;
    armOrFire(btn, () => sendCommand('close_ticket', [btn.dataset.closeTicket]));
  });

  function renderCommands(){
    const wrap = $('commandsTable');
    if (!wrap) return;
    const head = '<thead><tr><th>Waktu</th><th>Perintah</th><th>Status</th><th>Keterangan</th></tr></thead>';
    if (!commandsCache.length) { wrap.innerHTML = head + '<tbody><tr><td class="empty" colspan="4">Belum ada perintah dikirim.</td></tr></tbody>'; $('controlPip').style.display='none'; return; }
    const rows = commandsCache.map(c => {
      const t = c.createdAt?.toMillis ? new Date(c.createdAt.toMillis()).toLocaleString('id-ID') : '—';
      const badge = c.status==='done' ? '<span class="tag buy">done</span>' : c.status==='error' ? '<span class="tag sell">error</span>' : c.status==='expired' ? '<span class="tag neutral">expired</span>' : c.status==='sent' ? '<span class="tag medium">dikirim</span>' : '<span class="tag medium">pending</span>';
      const paramsTxt = (c.params && c.params.length) ? ` (${esc(c.params.join(', '))})` : '';
      return `<tr><td class="mono">${t}</td><td class="strong">${esc(c.action)}${paramsTxt}</td><td>${badge}</td><td>${esc(c.message||'—')}</td></tr>`;
    }).join('');
    wrap.innerHTML = head + '<tbody>' + rows + '</tbody>';
    $('controlPip').style.display = commandsCache.some(c=>c.status==='pending'||c.status==='sent') ? 'block' : 'none';
  }

  function renderAnalytics(){
    const h=historyCache, s=calcStats();
    const wins=h.filter(x=>Number(x.netProfit)>0), losses=h.filter(x=>Number(x.netProfit)<0);
    const avgDur=h.length?h.reduce((a,x)=>a+Number(x.durationSec||0),0)/h.length:0;
    const best=h.length?Math.max(...h.map(x=>Number(x.netProfit||0))):0, worst=h.length?Math.min(...h.map(x=>Number(x.netProfit||0))):0;
    $('analyticsStats').innerHTML=[
      ['Closed Trades',num(h.length,0)],['Wins',num(wins.length,0)],['Losses',num(losses.length,0)],
      ['Win Rate',pct(h.length?wins.length/h.length*100:s.winRate)],['Best Trade',money(best)],['Worst Trade',money(worst)],
      ['Avg Trade',money(h.length?h.reduce((a,x)=>a+Number(x.netProfit||0),0)/h.length:s.netProfit)],['Avg Duration',dur(avgDur)]
    ].map(x=>`<div class="statbox"><label>${x[0]}</label><strong>${x[1]}</strong></div>`).join('');

    const w=wins.length, l=losses.length, total=w+l;
    $('resultChart').innerHTML = total ? (()=>{
      const r=78, c=2*Math.PI*r, wp=w/total*c;
      return `<svg viewBox="0 0 260 260"><circle cx="130" cy="130" r="${r}" fill="none" stroke="var(--surface3)" stroke-width="22"/>
        <circle cx="130" cy="130" r="${r}" fill="none" stroke="var(--green)" stroke-width="22" stroke-dasharray="${wp} ${c-wp}" transform="rotate(-90 130 130)"/>
        <circle cx="130" cy="130" r="49" fill="var(--surface)"/>
        <text x="130" y="125" text-anchor="middle" fill="var(--text)" font-size="24" font-family="JetBrains Mono">${pct(w/total*100)}</text>
        <text x="130" y="145" text-anchor="middle" fill="var(--faint)" font-size="10">WIN RATE</text>
        <text x="55" y="238" fill="var(--green)" font-size="10">● ${w} Wins</text><text x="155" y="238" fill="var(--red)" font-size="10">● ${l} Losses</text></svg>`;
    })() : '<div class="chart-empty">Belum ada closed trade</div>';

    const rr = losses.length&&wins.length ? (wins.reduce((a,x)=>a+Number(x.netProfit),0)/wins.length)/(losses.reduce((a,x)=>a+Math.abs(Number(x.netProfit)),0)/losses.length) : 0;
    $('qualityInfo').innerHTML=[
      ['Expectancy / trade',money(h.length?h.reduce((a,x)=>a+Number(x.netProfit||0),0)/h.length:Number(s.netProfit||0)/(Number(s.totalTrades)||1))],
      ['Average R proxy',num(rr)+'x'],['Average Win',money(s.avgWin)],['Average Loss',money(s.avgLoss)],
      ['Profit Factor',num(s.profitFactor)],['Total Volume',num(s.totalVolume)+' lot']
    ].map(x=>`<div class="info"><small>${x[0]}</small><b>${x[1]}</b></div>`).join('');
  }


  function drawEquity(a){
    if (window.__FXEQ) { try { return window.__FXEQ(a); } catch (e) { console.warn('eq', e); } }
    const pts = equityCurveCache.slice(-240);
    if (pts.length < 2) return drawEquityStatic(a);
    const w=cw('equityChart',700), h=260, padL=46, padR=14, padT=22, padB=24;
    const all = pts.flatMap(p => [Number(p.balance), Number(p.equity)]).concat([Number(a.balance||0), Number(a.equity||0)]).filter(Number.isFinite);
    const vmin = Math.min(...all), vmax = Math.max(...all), span = Math.max(vmax - vmin, 1e-6);
    const x = i => padL + i/(pts.length-1)*(w-padL-padR), y = v => padT + (1-(v-vmin)/span)*(h-padT-padB);
    const line = k => pts.map((p,i) => `${x(i)},${y(Number(p[k]))}`).join(' ');
    const last = pts.length - 1;
    $('equityChart').innerHTML = `<svg viewBox="0 0 ${w} ${h}">
      <line x1="${padL}" y1="${y(vmax)}" x2="${w-padR}" y2="${y(vmax)}" stroke="var(--line)" opacity=".6"/>
      <line x1="${padL}" y1="${y(vmin)}" x2="${w-padR}" y2="${y(vmin)}" stroke="var(--line)" opacity=".6"/>
      <polyline points="${line('balance')}" fill="none" stroke="var(--faint)" stroke-width="1.6" stroke-dasharray="5 5"/>
      <polyline points="${line('equity')}" fill="none" stroke="var(--gold)" stroke-width="2.6"/>
      <circle cx="${x(last)}" cy="${y(Number(pts[last].equity))}" r="4.5" fill="var(--gold)"/>
      <text x="${padL}" y="14" fill="var(--faint)" font-size="10">Balance ${money(a.balance)} · max ${money(vmax)}</text>
      <text x="${w-padR-130}" y="14" fill="var(--gold)" font-size="10">Equity ${money(a.equity)}</text>
      <text x="${padL}" y="${h-6}" fill="var(--faint)" font-size="10">min ${money(vmin)}</text>
    </svg>`;
  }

  function drawEquityStatic(a){
    const bal=Number(a.balance||0), eq=Number(a.equity||0), max=Math.max(Math.abs(bal),Math.abs(eq),1), min=Math.min(0,bal,eq), span=Math.max(max-min,1);
    const y=v=>235-(v-min)/span*190;
    $('equityChart').innerHTML=`<svg viewBox="0 0 700 260">
      <line x1="40" y1="${y(0)}" x2="680" y2="${y(0)}" stroke="var(--line)" />
      <line x1="40" y1="45" x2="680" y2="45" stroke="var(--line)" opacity=".5"/>
      <line x1="40" y1="140" x2="680" y2="140" stroke="var(--line)" opacity=".5"/>
      <polyline points="40,${y(bal)} 680,${y(bal)}" fill="none" stroke="var(--faint)" stroke-width="1.5" stroke-dasharray="5 5"/>
      <polyline points="40,${y(eq)} 200,${y(eq)} 390,${y(eq)} 540,${y(eq)} 680,${y(eq)}" fill="none" stroke="var(--gold)" stroke-width="3"/>
      <circle cx="680" cy="${y(eq)}" r="5" fill="var(--gold)"/>
      <text x="45" y="25" fill="var(--faint)" font-size="10">Balance ${money(bal)}</text>
      <text x="560" y="25" fill="var(--gold)" font-size="10">Equity ${money(eq)}</text>
    </svg>`;
  }

  // ===== peta harian: gabungan history (lengkap per trade) + dailyPnl (total harian dari server) =====
  let _dm=null,_dmH=null,_dmD=null,_dmO=null;
  const dayKeyOf = sec => new Date((Number(sec)+Number(currentAccount?.serverGmtOffset||0)*3600)*1000).toISOString().slice(0,10);
  function dayMap(){
    const off = Number(currentAccount?.serverGmtOffset||0);
    if (_dm && _dmH===historyCache && _dmD===dailyPnlMap && _dmO===off) return _dm;
    const m = new Map();
    historyCache.forEach(t => { const k = t.day || dayKeyOf(t.closeTime); let o = m.get(k); if(!o){ o={pnl:0,trades:0,wins:0,losses:0,vol:0,src:'history'}; m.set(k,o); } const n=Number(t.netProfit||0); o.pnl+=n; o.trades++; if(n>0)o.wins++; else if(n<0)o.losses++; o.vol+=Number(t.volume||0); });
    dailyPnlMap.forEach((v,k) => { const h=m.get(k), dt=Number(v.trades||0); if(!h || dt>h.trades) m.set(k,{pnl:Number(v.pnl||0),trades:dt,wins:Number(v.wins||0),losses:Number(v.losses||0),vol:0,src:'daily'}); });
    _dm=m; _dmH=historyCache; _dmD=dailyPnlMap; _dmO=off; return m;
  }
  function tradingDaysCount(){ const st=new Set(); historyCache.forEach(t => { const ot=Number(t.openTime||0); st.add(ot ? dayKeyOf(ot) : (t.day||dayKeyOf(t.closeTime))); }); return st.size || Number(currentAccount?.tradingDays||0); }
  function coverage(){
    const a=currentAccount||{}, dm=dayMap(), dates=[...dm.keys()].sort();
    const bal=Number(a.balance), start=Number(a.startingBalance ?? a.initialBalance);
    let total=0; dm.forEach(o=>{ total+=o.pnl; });
    const recStart = Number.isFinite(bal) ? bal-total : NaN;
    const gap = (Number.isFinite(recStart) && Number.isFinite(start) && start>0) ? recStart-start : null;
    let first=0; historyCache.forEach(t=>{ const ot=Number(t.openTime||t.closeTime||0); if(ot && (!first||ot<first)) first=ot; });
    const tol = Math.max(5,(Number.isFinite(start)?start:0)*0.01);
    return { trades:historyCache.length, days:dates.length, first, firstDay:dates[0]||null, lastDay:dates[dates.length-1]||null, total, recStart, start, gap, tol, ok: gap!=null && Math.abs(gap)<=tol, dailyDocs:dailyPnlMap.size, curveDropped };
  }

  // ================= PNL CALENDAR =================
  function renderCalendar(){
    const m = calendarMonth, dm = dayMap();
    $('calMonthLabel').textContent = m.toLocaleDateString('id-ID',{month:'long',year:'numeric'});
    const year=m.getFullYear(), month=m.getMonth();
    const first = new Date(Date.UTC(year,month,1));
    const startWeekday = (first.getUTCDay()+6)%7;
    const daysInMonth = new Date(Date.UTC(year,month+1,0)).getUTCDate();
    const todayStr = todayKey();
    let html = ['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(d=>`<div class="cal-head">${d}</div>`).join('') + `<div class="cal-head cal-wk">Minggu</div>`;
    let cells = [];
    for (let i=0;i<startWeekday;i++) cells.push(null);
    for (let d=1; d<=daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    let mTot=0, mTr=0, mW=0, mL=0, best=null, worst=null;
    for (let row=0; row<cells.length/7; row++){
      let weekTotal = 0, weekHas = false, rowHtml = '';
      for (let col=0; col<7; col++){
        const d = cells[row*7+col];
        if (d===null){ rowHtml += `<div class="cal-cell empty-day"></div>`; continue; }
        const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
        const agg = dm.get(dateStr), isToday = dateStr===todayStr;
        if (agg){
          const p = Number(agg.pnl||0); weekTotal += p; weekHas = true; mTot += p; mTr += agg.trades;
          if (p>0) mW++; else if (p<0) mL++;
          if (!best || p>best.p) best={d:dateStr,p}; if (!worst || p<worst.p) worst={d:dateStr,p};
          rowHtml += `<div class="cal-cell has-data ${p>=0?'pos-day':'neg-day'} ${agg.src==='daily'?'est':''} ${isToday?'today':''}" data-date="${dateStr}" title="${dateStr}: ${money(p)} (${agg.trades} trades)${agg.src==='daily'?' — rincian trade belum tersimpan':''}">
            <div class="d">${d}</div><div class="p">${money(p)}</div><div class="t">${agg.trades} trades · ${agg.wins}W/${agg.losses}L</div></div>`;
        } else rowHtml += `<div class="cal-cell ${isToday?'today':''}"><div class="d">${d}</div></div>`;
      }
      rowHtml += `<div class="cal-cell cal-week"><label>Total</label><div class="p ${weekHas?valClass(weekTotal):''}">${weekHas?money(weekTotal):'—'}</div></div>`;
      html += rowHtml;
    }
    $('calGrid').innerHTML = html;
    $('calSummary').innerHTML = `<span>Net bulan ini<b class="${valClass(mTot)}">${money(mTot)}</b></span><span>Trade<b>${mTr}</b></span><span>Hari profit<b class="pos">${mW}</b></span><span>Hari loss<b class="neg">${mL}</b></span>`
      + (best ? `<span>Hari terbaik<b class="pos">${money(best.p)}</b> ${best.d.slice(8)}</span>` : '') + (worst && worst.p<0 ? `<span>Hari terburuk<b class="neg">${money(worst.p)}</b> ${worst.d.slice(8)}</span>` : '')
      + `<span>Total hari tercatat<b>${dm.size}</b></span>`;
  }
  $('calGrid').addEventListener('click', e => { const c = e.target.closest('.cal-cell.has-data'); if (c) openDayModal(c.dataset.date); });
  $('calPrev').onclick = () => { calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth()-1, 1); renderCalendar(); };
  $('calNext').onclick = () => { calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth()+1, 1); renderCalendar(); };

  function openDayModal(dateStr){
    const trades = historyCache.filter(t => (t.day || dayKeyOf(t.closeTime)) === dateStr);
    const agg = dayMap().get(dateStr) || {pnl:0,trades:trades.length,wins:0,losses:0};
    $('dayModalTitle').textContent = `${dateStr} · ${money(agg.pnl)} · ${agg.trades} trades`;
    $('dayModalBody').innerHTML = trades.length
      ? `<div class="table-scroll" style="max-height:50vh"><table>${historyRowsTable(trades.sort((a,b)=>a.closeTime-b.closeTime))}</table></div>`
      : `<div class="diag-hint">Rincian transaksi hari ini belum tersimpan di Firestore (hanya total harian dari server). Lengkapi history lewat <b>Diagnosa → Melengkapi history</b>.</div>`;
    $('dayModalOverlay').classList.add('show');
  }

  $('dayModalClose').onclick = () => $('dayModalOverlay').classList.remove('show');
  $('dayModalOverlay').addEventListener('click', e => { if (e.target===$('dayModalOverlay')) $('dayModalOverlay').classList.remove('show'); });

  // ================= PORTFOLIO =================
  // Kurva direkonstruksi MUNDUR dari balance sekarang: saldo-awal-terlihat = balance - total P/L yang tercatat.
  // Bila history belum lengkap, bagian sebelum data tercatat digambar putus-putus (dari modal acuan EA).
  function buildBalanceCurve(){
    const dm = dayMap(), dates = [...dm.keys()].sort(), a = currentAccount || {};
    const nowBal = Number(a.balance), start = Number(a.startingBalance ?? a.initialBalance), cov = coverage();
    let total = 0; dates.forEach(d => { total += dm.get(d).pnl; });
    const base = Number.isFinite(nowBal) ? nowBal - total : (Number.isFinite(start) ? start : 0);
    const pts = [];
    if (dates.length && cov.gap != null && !cov.ok) pts.push({ date:'awal', balance:start, gap:true });
    let cum = base; pts.push({ date: dates[0] || todayKey(), balance: base });
    dates.forEach(d => { cum += dm.get(d).pnl; pts.push({ date:d, balance:cum }); });
    if (Number.isFinite(nowBal)) { const last = pts[pts.length-1]; if (last.date === todayKey() || last.date === dates[dates.length-1]) last.balance = nowBal; else pts.push({ date: todayKey(), balance: nowBal }); }
    return pts;
  }

  function renderPortfolio(){
    const a = currentAccount || {}, curve = buildBalanceCurve(), cov = coverage();
    const start = cov.start > 0 ? cov.start : curve[0].balance;
    const latest = Number.isFinite(Number(a.balance)) ? Number(a.balance) : curve[curve.length-1].balance;
    const netAllTime = latest - start;
    let peak = -Infinity, maxDD = 0, curDD = 0;
    curve.forEach(p => { if (p.gap) return; peak = Math.max(peak, p.balance); const dd = peak>0 ? (peak-p.balance)/peak*100 : 0; maxDD = Math.max(maxDD, dd); curDD = dd; });
    $('portfolioRange').textContent = curve.length>1 ? `${(curve.find(p=>!p.gap)||curve[0]).date} → ${curve[curve.length-1].date}` : '—';
    $('portfolioStats').innerHTML = [
      ['Modal acuan (EA)', money(start)],
      ['Equity sekarang', money(a.equity ?? latest)],
      ['Net P/L all-time', money(netAllTime)],
      ['Return all-time', pct(start?netAllTime/start*100:0)],
      ['Drawdown sekarang', pct(curDD)],
      ['Max drawdown', pct(maxDD)],
      ['Hari trading', num(tradingDaysCount(),0)],
      ['Trade tertutup', num(historyCache.length,0)],
    ].map(x=>`<div class="statbox"><label>${x[0]}</label><strong class="${x[0].includes('P/L')||x[0].includes('Return')?valClass(netAllTime):x[0].includes('rawdown')?'neg':''}">${x[1]}</strong></div>`).join('');
    if (curve.length < 2){
      $('balanceCurveChart').innerHTML = '<div class="chart-empty">Belum cukup data harian — kurva terbentuk setelah history tersinkron. Lihat Diagnosa → Melengkapi history.</div>';
      $('drawdownChart').innerHTML = '<div class="chart-empty">—</div>';
      return;
    }
    const w=cw('balanceCurveChart',1180),h=300,padL=62,padR=20,padT=24,padB=30;
    const vals = curve.map(p=>p.balance);
    const vmin = Math.min(...vals), vmax = Math.max(...vals), vspan = Math.max(vmax-vmin,1);
    const x = i => padL + i/(curve.length-1)*(w-padL-padR);
    const y = v => padT + (1-(v-vmin)/vspan)*(h-padT-padB);
    const gi = curve[0].gap ? 1 : 0;
    const solid = curve.slice(gi).map((p,i)=>`${x(i+gi)},${y(p.balance)}`).join(' ');
    const areaPts = `${x(gi)},${y(vmin)} ${solid} ${x(curve.length-1)},${y(vmin)}`;
    const dash = gi ? `<polyline points="${x(0)},${y(curve[0].balance)} ${x(1)},${y(curve[1].balance)}" fill="none" stroke="var(--amber)" stroke-width="2" stroke-dasharray="6 5"/><text x="${x(0)+6}" y="${y(curve[0].balance)-8}" fill="var(--amber)" font-size="10">riwayat sebelum sinkronisasi belum ada</text>` : '';
    $('balanceCurveChart').innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
      <defs><linearGradient id="bcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffc94a" stop-opacity=".28"/><stop offset="100%" stop-color="#ffc94a" stop-opacity="0"/></linearGradient></defs>
      <line x1="${padL}" y1="${y(vmax)}" x2="${w-padR}" y2="${y(vmax)}" stroke="var(--line)"/><line x1="${padL}" y1="${y(vmin)}" x2="${w-padR}" y2="${y(vmin)}" stroke="var(--line)"/>
      <polygon points="${areaPts}" fill="url(#bcg)"/><polyline points="${solid}" fill="none" stroke="var(--gold)" stroke-width="2.4"/>${dash}
      <text x="6" y="${y(vmax)+4}" fill="var(--faint)" font-size="10">${money(vmax)}</text><text x="6" y="${y(vmin)+4}" fill="var(--faint)" font-size="10">${money(vmin)}</text>
      <text x="${w-padR-100}" y="16" fill="var(--gold)" font-size="11">Now: ${money(vals[vals.length-1])}</text></svg>`;
    peak = -Infinity;
    const ddSeries = curve.map(p => { if (p.gap) return 0; peak = Math.max(peak, p.balance); return peak>0 ? (peak-p.balance)/peak*100 : 0; });
    const ddmax = Math.max(...ddSeries,1), yd = v => padT + (v/ddmax)*(160-padT);
    const ddPts = ddSeries.map((v,i)=>`${x(i)},${yd(v)}`).join(' ');
    $('drawdownChart').innerHTML = `<svg viewBox="0 0 ${w} 190" width="${w}" height="190">
      <defs><linearGradient id="ddg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff4b6e" stop-opacity="0"/><stop offset="100%" stop-color="#ff4b6e" stop-opacity=".3"/></linearGradient></defs>
      <polygon points="${x(0)},${padT} ${ddPts} ${x(ddSeries.length-1)},${padT}" fill="url(#ddg)"/><polyline points="${ddPts}" fill="none" stroke="var(--red)" stroke-width="2"/>
      <text x="${padL}" y="14" fill="var(--faint)" font-size="10">Max DD ${pct(ddmax)}</text></svg>`;
  }

  // ================= MARGIN RULE GUARD (batas lot agar tidak melanggar margin rule prop firm) =================
  const MG_KEY = 'ffx_marginrule';
  const MG_DEF = { base:'balance', pct:80, buffer:10, contract:100, lev:'', price:'', maxLot:'', plan:'', mode:'auto', mBal:'', mLots:'' };
  function mgLoad(){ try { return Object.assign({}, MG_DEF, JSON.parse(localStorage.getItem(MG_KEY) || '{}')); } catch(e){ return Object.assign({}, MG_DEF); } }
  function mgSave(c){ try { localStorage.setItem(MG_KEY, JSON.stringify(c)); } catch(e){} }
  const mgN = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : 0; };
  const mgFloor = x => Math.floor(Math.max(0, x) * 100 + 1e-9) / 100;
  function mgCalc(a, cfg){
    cfg = cfg || mgLoad(); a = a || {};
    const manual = cfg.mode === 'manual';
    const pos = manual ? [] : (a.positions || []);
    const bal = manual ? mgN(cfg.mBal) : mgN(a.balance), eq = manual ? bal : mgN(a.equity), st = manual ? bal : mgN(a.startingBalance);
    const base = cfg.base === 'equity' ? eq : cfg.base === 'start' ? (st || bal) : bal;
    const pctLim = mgN(cfg.pct), buf = Math.min(90, Math.max(0, mgN(cfg.buffer)));
    const limit = base * pctLim / 100, safeLimit = limit * (1 - buf / 100);
    let used = manual ? 0 : mgN(a.margin);
    const lots = manual ? mgN(cfg.mLots) : pos.reduce((s, p) => s + mgN(p.volume), 0);
    const lev = mgN(cfg.lev) > 0 ? mgN(cfg.lev) : mgN(a.leverage);
    let price = mgN(cfg.price), priceSrc = 'manual';
    if (!(price > 0)) {
      const b = mgN(a.bid), k = mgN(a.ask);
      if (b > 0 && k > 0) { price = (b + k) / 2; priceSrc = 'bid/ask EA'; }
      else { const pc = pos.map(p => mgN(p.priceCurrent)).filter(v => v > 0); if (pc.length) { price = pc.reduce((x, y) => x + y, 0) / pc.length; priceSrc = 'harga posisi'; } else priceSrc = '—'; }
    }
    const contract = mgN(cfg.contract) || 100;
    const formula = (lev > 0 && price > 0) ? contract * price / lev : 0;
    const syms = new Set(pos.map(p => p.symbol));
    const calib = (used > 0 && lots > 0 && syms.size === 1) ? used / lots : 0;
    const perLot = calib || formula;
    if (manual) used = lots * perLot;
    const src = calib ? 'kalibrasi dari margin aktual EA' : (formula ? `rumus · harga ${priceSrc}` : '—');
    const maxLot = mgN(cfg.maxLot);
    const capLeft = maxLot > 0 ? Math.max(0, maxLot - lots) : Infinity;
    const head = limit - used, safeHead = safeLimit - used;
    const addMax = perLot > 0 ? Math.min(mgFloor(head / perLot), capLeft) : 0;
    const addSafe = perLot > 0 ? Math.min(mgFloor(safeHead / perLot), capLeft) : 0;
    const usage = limit > 0 ? used / limit * 100 : 0;
    let status = 'ok';
    if (limit > 0 && (used > limit + 1e-9 || (maxLot > 0 && lots > maxLot + 1e-9))) status = 'violation';
    else if (limit > 0 && (used > safeLimit + 1e-9 || addSafe <= 0)) status = 'warn';
    return { base, manual, baseLabel: manual ? 'Balance (manual)' : cfg.base === 'equity' ? 'Equity' : cfg.base === 'start' ? 'Modal awal' : 'Balance', pctLim, buf, limit, safeLimit, used, lots, perLot, src, calib: !!calib, formula, price, lev, contract, head, safeHead, addMax, addSafe, maxLot, usage, status, ok: limit > 0 && perLot > 0 };
  }
  function mgInit(){
    if (!$('mgBase') || mgInit.done) return; mgInit.done = true;
    const cfg = mgLoad();
    const map = { mgBase:'base', mgPct:'pct', mgBuffer:'buffer', mgMaxLot:'maxLot', mgContract:'contract', mgLev:'lev', mgPrice:'price', mgPlan:'plan', mgMode:'mode', mgMBal:'mBal', mgMLots:'mLots' };
    Object.keys(map).forEach(id => {
      const el = $(id); el.value = cfg[map[id]] ?? '';
      const on = () => { const c = mgLoad(); c[map[id]] = el.value; mgSave(c); renderMarginGuard(); try { renderAlerts(); } catch(e){} };
      el.addEventListener('input', on); el.addEventListener('change', on);
    });
  }
  setTimeout(() => { try { renderMarginGuard(); } catch(e){} }, 0);
  function renderMarginGuard(){
    mgInit();
    const box = $('mgBox'); if (!box) return;
    const cfg = mgLoad(); box.dataset.mode = cfg.mode === 'manual' ? 'manual' : 'auto';
    const a = (typeof currentAccount !== 'undefined' && currentAccount) ? currentAccount : null;
    if (!a && cfg.mode !== 'manual') { $('mgVerdict').textContent = 'MENUNGGU EA'; $('mgVerdict').className = 'tag'; $('mgBarHint').textContent = 'EA belum terhubung. Ganti "Sumber data" ke Manual di panel kanan untuk menghitung dengan balance yang kamu isi sendiri.'; return; }
    const r = mgCalc(a, cfg);
    const lot = v => num(v, 2), fmt = v => (Number.isFinite(v) ? lot(v) : '—');
    const stTxt = { ok:'AMAN', warn:'MEPET', violation:'MELANGGAR' }[r.status], stCls = { ok:'buy', warn:'warn', violation:'sell' }[r.status];
    const v = $('mgVerdict'); v.textContent = r.ok ? stTxt : 'ISI PARAMETER'; v.className = 'tag ' + (r.ok ? stCls : '');
    $('mgAddSafe').textContent = r.ok ? lot(r.addSafe) + ' lot' : '—';
    $('mgAddSafeSub').textContent = r.ok ? `sisa ${money(Math.max(0, r.safeHead))} · buffer ${num(r.buf, 0)}%` : 'butuh balance, leverage, dan harga';
    $('mgAddMax').textContent = r.ok ? lot(r.addMax) + ' lot' : '—';
    $('mgAddMaxSub').textContent = r.ok ? `sisa ${money(Math.max(0, r.head))} sampai batas` : '—';
    $('mgUsage').textContent = r.limit > 0 ? `${money(r.used)} / ${money(r.limit)} (${num(r.usage, 1)}%)` : '—';
    const bar = $('mgBar'); bar.style.width = Math.max(0, Math.min(100, r.usage)) + '%';
    bar.style.background = r.status === 'violation' ? 'var(--red)' : r.status === 'warn' ? 'var(--amber)' : 'var(--green)';
    $('mgBarHint').textContent = !r.ok ? (cfg.mode === 'manual' ? 'Isi balance, leverage, dan harga acuan di panel kanan.' : 'Lengkapi parameter di sebelah kanan untuk menghitung batas lot.')
      : r.status === 'violation' ? 'Margin melebihi batas rule — kurangi posisi sekarang untuk menghindari pelanggaran.'
      : r.status === 'warn' ? 'Mendekati batas rule — hindari menambah posisi.'
      : `Masih ada ruang ${money(Math.max(0, r.head))} sebelum menyentuh batas rule.`;
    const m = [
      [r.baseLabel + ' aktual', money(r.base), ''],
      ['Batas margin rule', money(r.limit), ''],
      ['Margin terpakai', money(r.used), r.status === 'violation' ? 'neg' : ''],
      ['Total lot terbuka', lot(r.lots), ''],
      ['Margin per 1 lot', r.perLot > 0 ? money(r.perLot) : '—', ''],
      ['Total lot maks dari nol', r.ok ? lot(Math.min(mgFloor(r.limit / r.perLot), r.maxLot > 0 ? r.maxLot : Infinity)) : '—', '']
    ];
    $('mgMetrics').innerHTML = m.map(x => `<div class="metric"><label>${x[0]}</label><strong class="${x[2]}">${x[1]}</strong></div>`).join('');
    // simulasi lot
    const plan = mgN(cfg.plan), out = $('mgSimOut');
    if (!(plan > 0)) { out.className = 'mg-sim-out'; out.textContent = 'Isi lot untuk melihat apakah aman.'; }
    else if (!r.ok) { out.className = 'mg-sim-out'; out.textContent = 'Parameter belum lengkap.'; }
    else {
      const nu = r.used + plan * r.perLot, nUse = nu / r.limit * 100, nBase = nu / r.base * 100, tot = r.lots + plan;
      const over = nu > r.limit + 1e-9 || (r.maxLot > 0 && tot > r.maxLot + 1e-9), tight = !over && nu > r.safeLimit + 1e-9;
      out.className = 'mg-sim-out ' + (over ? 'bad' : tight ? 'mid' : 'good');
      out.innerHTML = `<b>${over ? 'MELANGGAR RULE' : tight ? 'MEPET — di atas buffer' : 'AMAN'}</b> · margin jadi ${money(nu)} (${num(nUse, 1)}% dari batas · ${num(nBase, 1)}% dari ${esc(r.baseLabel.toLowerCase())}) · total ${lot(tot)} lot`;
    }
    // tabel skenario
    if (r.ok) {
      const rows = [50, 75, 90, 100].map(t => { const tm = r.limit * t / 100, tl = mgFloor(tm / r.perLot), ad = Math.max(0, mgFloor((tm - r.used) / r.perLot)); return `<tr><td>${t}% batas</td><td class="mono">${money(tm)}</td><td class="mono">${lot(tl)}</td><td class="mono ${ad > 0 ? 'pos' : 'neg'}">${ad > 0 ? '+' + lot(ad) : '0.00'}</td></tr>`; }).join('');
      $('mgTable').innerHTML = `<thead><tr><th>Skenario</th><th>Margin</th><th>Total lot</th><th>Tambahan</th></tr></thead><tbody>${rows}</tbody>`;
    } else $('mgTable').innerHTML = '<tbody><tr><td class="empty" style="color:var(--faint)">Belum ada data untuk skenario.</td></tr></tbody>';
    $('mgNote').textContent = r.perLot > 0 ? `Margin per lot: ${money(r.perLot)} (${r.src}). Contract ${num(r.contract, 0)} · leverage 1:${num(r.lev, 0)}. Estimasi — margin broker bisa sedikit berbeda; akun non-USD paling akurat memakai kalibrasi dari posisi terbuka.` : 'Margin per lot belum bisa dihitung.';
  }

  // ================= RISK MONITOR (fields langsung dari EA v4.14, fallback ke hitung lokal) =================
  function renderRisk(){
    const a = currentAccount, p = a.positions||[];
    const ml = Number(a.marginLevel||0);
    const mOk = marginOk(a);
    $('marginLevel').textContent = mOk ? pct(ml) : '—';
    const bar = mOk ? Math.max(0,Math.min(100, ml/500*100)) : 0; $('marginBar').style.width=bar+'%';
    $('marginBar').style.background = !mOk?'var(--faint)':ml<100?'var(--red)':ml<200?'var(--amber)':'var(--green)';
    $('marginHint').textContent = !mOk?'Tidak ada posisi terbuka — margin level tidak berlaku.':ml<100?'Margin level sangat rendah — risiko tinggi.':ml<200?'Margin level perlu diperhatikan.':'Margin level saat ini berada di area relatif aman.';

    const hasEaFields = a.dailyLossPct != null && a.dailyRoomMoney != null;
    let dailyPct, dailyLimitPct, dailyRoom, overallPct, overallLimitPct, overallRoom;

    if (hasEaFields) {
      dailyPct = Number(a.dailyLossPct||0); dailyLimitPct = Number(a.dailyLossLimitPct||0); dailyRoom = Number(a.dailyRoomMoney||0);
      overallPct = Number(a.overallLossPct||0); overallLimitPct = Number(a.overallLossLimitPct||0); overallRoom = Number(a.overallRoomMoney||0);
    } else {
      const todayStr = todayKey();
      const todayAgg = dayMap().get(todayStr) || {pnl:0};
      const todayPnl = Number(todayAgg.pnl||0) + Number(a.floatingProfit||0);
      const dayStartBal = Number(a.dayStartBalance || a.balance || 1);
      dailyLimitPct = Number(a.dailyLossLimitPct||5);
      const dailyLimitAmt = dayStartBal * dailyLimitPct/100;
      dailyRoom = dailyLimitAmt + Math.min(todayPnl,0);
      dailyPct = dailyLimitAmt>0 ? Math.max(0,-todayPnl)/dailyLimitAmt*dailyLimitPct : 0;

      const startBal = Number(a.startingBalance || a.balance || 1);
      const overallPnl = Number(a.equity||0) - startBal;
      overallLimitPct = Number(a.overallLossLimitPct||10);
      const overallLimitAmt = startBal * overallLimitPct/100;
      overallRoom = overallLimitAmt + Math.min(overallPnl,0);
      overallPct = overallLimitAmt>0 ? Math.max(0,-overallPnl)/overallLimitAmt*overallLimitPct : 0;
    }

    const dUse = dailyLimitPct>0 ? dailyPct/dailyLimitPct*100 : 0;
    const oUse = overallLimitPct>0 ? overallPct/overallLimitPct*100 : 0;

    $('dailyLimitPctLabel').textContent = `limit ${num(dailyLimitPct,1)}%`;
    $('dailyLossUsage').innerHTML = `<span class="${dailyPct>0?'neg':'pos'}">${num(dailyPct,2)}%</span> <span style="color:var(--faint);font-size:10px"> · sisa ${money(Math.max(dailyRoom,0))}</span>`;
    $('dailyLossBar').style.width = Math.min(100,dUse)+'%';
    $('dailyLossBar').style.background = dUse>=90?'var(--red)':dUse>=70?'var(--amber)':'var(--green)';
    $('dailyLossHint').textContent = `${pct(dUse)} dari daily loss limit terpakai`;

    $('overallLimitPctLabel').textContent = `limit ${num(overallLimitPct,1)}%`;
    $('overallLossUsage').innerHTML = `<span class="${overallPct>0?'neg':'pos'}">${num(overallPct,2)}%</span> <span style="color:var(--faint);font-size:10px"> · sisa ${money(Math.max(overallRoom,0))}</span>`;
    $('overallLossBar').style.width = Math.min(100,oUse)+'%';
    $('overallLossBar').style.background = oUse>=90?'var(--red)':oUse>=70?'var(--amber)':'var(--green)';
    $('overallLossHint').textContent = `${pct(oUse)} dari overall loss limit terpakai`;

    $('riskTargetLabel').textContent = pct(Number(a.riskPerPositionPct||1)) + ' per posisi';
    const head='<thead><tr><th>Symbol</th><th>Type</th><th>Volume</th><th>SL Distance Risk</th><th>Risk %</th><th>Status</th></tr></thead>';
    $('riskTable').innerHTML = p.length ? head+'<tbody>'+p.map(x=>{
      const over = Number(x.riskPct||0) > Number(a.riskPerPositionPct||1)*1.5;
      return `<tr><td class="strong">${esc(x.symbol)}</td><td>${typeTag(x.type)}</td><td class="mono">${num(x.volume)}</td><td class="mono">${x.riskMoney?money(x.riskMoney):'No SL'}</td><td class="mono">${x.riskMoney?pct(x.riskPct):'—'}</td><td>${x.riskMoney?(over?'<span class="neg">Over target</span>':'<span class="pos">OK</span>'):'<span class="warn">Tanpa SL</span>'}</td></tr>`;
    }).join('')+'</tbody>' : head+'<tbody><tr><td class="empty" colspan="6">Tidak ada posisi berjalan.</td></tr></tbody>';

    if (a.openRiskMoney != null) {
      const totalRisk = Number(a.openRiskMoney||0);
      $('riskTargetLabel').textContent += ` · Total risiko terbuka ${money(totalRisk)}`;
    }

    const exp = a.exposure||[];
    const eqNow = Number(a.equity||1);
    const ehead='<thead><tr><th>Symbol</th><th>Positions</th><th>Net Volume</th><th>Notional</th><th>% of Equity</th><th>Floating P/L</th></tr></thead>';
    $('exposureTable').innerHTML = exp.length ? ehead+'<tbody>'+exp.map(x=>`<tr><td class="strong">${esc(x.symbol)}</td><td class="mono">${x.count}</td><td class="mono">${num(x.volume)}</td><td class="mono">${money(x.notional)}</td><td class="mono">${pct(x.notional/eqNow*100)}</td><td class="mono ${valClass(x.profit)}">${money(x.profit)}</td></tr>`).join('')+'</tbody>' : ehead+'<tbody><tr><td class="empty" colspan="6">Tidak ada exposure aktif.</td></tr></tbody>';
  }

  function renderAccountInfo(){
    const a = currentAccount;
    const rows=[['Login',a.login],['Name',a.name],['Company / Broker',a.company],['Server',a.server],['Currency',a.currency],['Leverage',a.leverage?'1:'+a.leverage:'—'],['Balance',money(a.balance)],['Equity',money(a.equity)],['Margin',money(a.margin)],['Free Margin',money(a.marginFree)],['Margin Level',a.marginLevel!=null?pct(a.marginLevel):'—'],['Credit',money(a.credit)],['Floating Profit',money(a.floatingProfit)],['Starting Balance',money(a.startingBalance ?? a.initialBalance)],['Day Start Balance',money(a.dayStartBalance)],['Pip Size',a.pipSize?num(a.pipSize,5):'—'],['EA Enabled',a.eaEnabled?'Ya':'Tidak'],['Sync Enabled',a.syncEnabled?'Ya':'Tidak']];
    $('accountInfo').innerHTML = rows.map(x=>`<div class="info"><small>${x[0]}</small><b>${esc(x[1])}</b></div>`).join('');
  }

  function renderAccountsTable(){
    const ids = Object.keys(accountsMeta);
    const head = '<thead><tr><th>Account</th><th>Login</th><th>Balance</th><th>Equity</th><th>Floating</th><th>Open Pos</th><th>EA</th><th>Status</th></tr></thead>';
    if (!ids.length){ $('accountsTable').innerHTML = head+'<tbody><tr><td class="empty" colspan="8">Belum ada akun terhubung.</td></tr></tbody>'; return; }
    $('accountsTable').innerHTML = head+'<tbody>'+ids.map(id=>{
      const a=accountsMeta[id];
      const age = a.updatedAt?.toMillis ? (Date.now()-a.updatedAt.toMillis())/1000 : Infinity;
      const st = age<=STALE_SEC?'<span class="pos">● Live</span>':age<=OFFLINE_SEC?'<span class="warn">● Stale</span>':'<span class="neg">● Offline</span>';
      const eaBadge = a.eaEnabled ? '<span class="tag buy">on</span>' : '<span class="tag neutral">off</span>';
      return `<tr style="${id===currentAccountId?'background:rgba(240,198,110,.04)':''}"><td class="strong">${esc(a.accountLabel||('MT5 '+id))}</td><td class="mono">${esc(id)}</td><td class="mono">${money(a.balance)}</td><td class="mono">${money(a.equity)}</td><td class="mono ${valClass(a.floatingProfit)}">${money(a.floatingProfit)}</td><td class="mono">${(a.positions||[]).length}</td><td>${eaBadge}</td><td>${st}</td></tr>`;
    }).join('')+'</tbody>';
  }

  // ================= NEWS / CALENDAR FILTER =================
  window.__NEWS = () => newsCache;
  function renderNews(){
    if (!newsCache.length){ $('newsList').innerHTML = '<p style="color:var(--faint);font-size:11px;padding:14px 0">Belum ada event tercatat.</p>'; return; }
    const now = Date.now();
    $('newsList').innerHTML = newsCache.map(n=>{
      const t = n.time?.toMillis ? n.time.toMillis() : Number(n.time);
      const upcoming = t > now;
      return `<div class="news-item"><div class="left"><span class="t">${esc(n.title)} <span class="tag ${n.impact}">${esc(n.impact)}</span></span><span class="m">${new Date(t).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})} · ${esc(n.currency||'—')} ${upcoming?'· akan datang':'· sudah lewat'}</span></div><button class="del" data-id="${n.id}">✕</button></div>`;
    }).join('');
    $('newsList').querySelectorAll('.del').forEach(b => b.onclick = () => {
      db.collection('accounts').doc(currentAccountId).collection('newsEvents').doc(b.dataset.id).delete().then(()=>toast('Event dihapus'));
    });
  }
  $('newsForm').addEventListener('submit', e => {
    e.preventDefault();
    if (!currentAccountId) return;
    const time = new Date($('newsTime').value).getTime();
    db.collection('accounts').doc(currentAccountId).collection('newsEvents').add({
      title: $('newsTitle').value.trim(),
      time,
      impact: $('newsImpact').value,
      currency: $('newsCurrency').value.trim().toUpperCase(),
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    }).then(()=>{ e.target.reset(); toast('Event ditambahkan'); });
  });

  // ================= ALERTS (gabungan: perhitungan lokal + status EA v4.14) =================
  function renderAlerts(){
    if (!currentAccount) return;
    const a = currentAccount;
    const alerts = [];

    if (a.eaEnabled === false) alerts.push({level:'warn', key:'eaoff', text:'<b>EA sedang dipause</b> — SL/TP/BE/trailing/reentry tidak berjalan.'});
    if (a.lockout) alerts.push({level:'danger', key:'lockout', text:'<b>LOCKOUT aktif</b> — posisi/order baru akan langsung ditutup EA.'});
    else if (a.lossGuardTriggered) alerts.push({level:'warn', key:'guardtrig', text:'Loss guard terpicu — reentry & order remote diblokir.'});
    if (a.newsBlackout) alerts.push({level:'warn', key:'newsblk', text:`Jendela news blackout aktif: <b>${esc(a.nextNews||'event')}</b>.`});

    const dPct = Number(a.dailyLossPct ?? 0), dLim = Number(a.dailyLossLimitPct ?? 0);
    const oPct = Number(a.overallLossPct ?? 0), oLim = Number(a.overallLossLimitPct ?? 0);
    const dUse = dLim>0 ? dPct/dLim*100 : 0, oUse = oLim>0 ? oPct/oLim*100 : 0;
    if (dUse>=90) alerts.push({level:'danger', key:'daily90', text:`<b>Daily loss limit hampir tercapai</b> — ${pct(dUse)} terpakai.`});
    else if (dUse>=70) alerts.push({level:'warn', key:'daily70', text:`Daily loss limit sudah ${pct(dUse)} terpakai.`});
    if (oUse>=90) alerts.push({level:'danger', key:'overall90', text:`<b>Overall loss limit hampir tercapai</b> — ${pct(oUse)} terpakai.`});
    else if (oUse>=70) alerts.push({level:'warn', key:'overall70', text:`Overall loss limit sudah ${pct(oUse)} terpakai.`});
    if (marginOk(a) && a.marginLevel<120) alerts.push({level:'danger', key:'margin', text:`<b>Margin level rendah</b> — ${pct(a.marginLevel)}.`});
    try { if (Number(a.margin) > 0) { const g = mgCalc(a, Object.assign(mgLoad(), {mode:'auto'})); if (g.ok && g.status==='violation') alerts.push({level:'danger', key:'mgviol', text:`<b>MARGIN RULE terlampaui</b> — margin ${money(g.used)} melebihi batas ${money(g.limit)} (${pct(g.usage)} dari batas). Kurangi posisi segera.`}); else if (g.ok && g.status==='warn') alerts.push({level:'warn', key:'mgwarn', text:`<b>Margin rule mepet</b> — ${pct(g.usage)} dari batas; sisa ruang aman ${num(g.addSafe)} lot.`}); } } catch(e){}
    (a.positions||[]).forEach(p=>{ if (!p.sl || Number(p.sl)===0) alerts.push({level:'warn', key:'nosl'+p.ticket, text:`Posisi ${esc(p.symbol)} #${p.ticket} tidak memiliki Stop Loss.`}); });

    const now = Date.now();
    newsCache.forEach(n=>{
      const t = n.time?.toMillis ? n.time.toMillis() : Number(n.time);
      const mins = (t-now)/60000;
      if (n.impact==='high' && mins>0 && mins<=30) alerts.push({level:'warn', key:'news'+n.id, text:`Event high-impact <b>${esc(n.title)}</b> dalam ${Math.round(mins)} menit.`});
    });

    $('alertsBox').innerHTML = alerts.map(x=>`<div class="alert ${x.level}">⚠ ${x.text}</div>`).join('');
    const NT = window.Notification;   // iOS Safari / in-app browser tidak punya Notification -> dulu melempar ReferenceError & menghentikan seluruh render
    if (NT && NT.permission==='granted'){
      alerts.forEach(x=>{ if(!notifiedKeys.has(x.key)){ notifiedKeys.add(x.key); try{ new NT('Golden Break Alert', {body: x.text.replace(/<[^>]+>/g,'')}); }catch(e){} } });
    }
  }

  // ================= TABS =================
  document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{
    document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));
    document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+b.dataset.view));
    renderAll();   // grafik di tab tersembunyi diukur ulang saat tab dibuka
  });
  let _rz; window.addEventListener('resize', () => { clearTimeout(_rz); _rz = setTimeout(renderAll, 180); });
  document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{
    document.querySelector(`.tab[data-view="${b.dataset.jump}"]`)?.click();
  });

  // ================= TOP ACTIONS =================
  $('refreshBtn').onclick = () => {
    if (ECO.mode === 'realtime') { toast('Mode realtime: data sudah live, tampilan disegarkan'); renderAll(); return; }
    toast('Menarik data terbaru dari Firestore…');
    ECO.refreshNow().then(() => { toast('Data diperbarui'); renderAll(); ECO.paint(); });
  };
  ECO.bindUi();
  $('exportBtn').onclick = () => {
    const rows = historyCache; if(!rows.length){toast('Belum ada history');return}
    const cols=['ticket','symbol','type','volume','openPrice','closePrice','openTime','closeTime','durationSec','profit','swap','commission','netProfit'];
    const csv=[cols.join(','),...rows.map(r=>cols.map(c=>`"${String(r[c]??'').replaceAll('"','""')}"`).join(','))].join('\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='goldenbreak-trade-history.csv';a.click();URL.revokeObjectURL(a.href);
  };

  // ================= LIMITS MODAL =================
  $('limitsBtn').onclick = () => {
    if (!currentAccount) return;
    $('cfgLabel').value = currentAccount.accountLabel || '';
    $('cfgStartBal').value = currentAccount.startingBalance ?? currentAccount.initialBalance ?? '';
    $('cfgDaily').value = currentAccount.dailyLossLimitPct ?? 3;
    $('cfgOverall').value = currentAccount.overallLossLimitPct ?? 5;
    $('cfgRiskPos').value = currentAccount.riskPerPositionPct ?? 1;
    $('limitsModalOverlay').classList.add('show');
  };
  $('limitsModalClose').onclick = () => $('limitsModalOverlay').classList.remove('show');
  $('limitsModalOverlay').addEventListener('click', e => { if (e.target===$('limitsModalOverlay')) $('limitsModalOverlay').classList.remove('show'); });
  $('limitsForm').addEventListener('submit', e => { e.preventDefault(); $('limitsModalOverlay').classList.remove('show'); });

  // ================= PAYOUT WALLET (live crypto tracking) =================
  // UI admin state is granted only after the server validates the signed owner session.
  // URL flags such as ?admin=1 are presentation hints, never proof of authorization.
  let isAdmin = false;
  const USDT_CONTRACTS = {
    eth: { contract:'0xdAC17F958D2ee523a2206206994597C13D831ec', decimals:6, chainId:1, txUrl: h=>`https://etherscan.io/tx/${h}` },
    bnb: { contract:'0x55d398326f99059fF775485246999027B3197955', decimals:18, txUrl: h=>`https://bscscan.com/tx/${h}` },
  };
  const ETHERSCAN_V2_BASE = 'https://api.etherscan.io/v2/api';
  const TRON_USDT_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
  const BSC_RPC_ENDPOINTS = ['https://bsc-dataseed.binance.org/', 'https://rpc.ankr.com/bsc'];
  const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

  let walletsConfig = [];
  let walletResults = [];
  let walletLastFetch = 0;
  let cryptoPrices = {};
  let walletConfigError = null;

  function applyAdminVisibility(){
    document.querySelectorAll('.admin-only').forEach(el => el.style.display = isAdmin ? 'inline-flex' : 'none');
  }

  async function verifyOwnerSession(){
    isAdmin = false;
    applyAdminVisibility();
    try {
      const response = await fetch('/api/license?action=admin:session', {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store'
      });
      const data = await response.json().catch(() => null);
      isAdmin = !!(response.ok && data && data.authenticated === true && data.role === 'owner');
    } catch (error) {
      isAdmin = false;
      console.warn('Owner session verification failed:', error && error.message || error);
    }
    applyAdminVisibility();
    renderWalletsAdminList();
  }

  async function rpcCall(url, method, p){
    const r = await fetch(url, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ jsonrpc:'2.0', id:1, method, params:p }) });
    const d = await r.json();
    if (d.error) throw new Error(d.error.message || 'RPC error');
    return d.result;
  }
  async function rpcCallWithFallback(method, p){
    let lastErr;
    for (const url of BSC_RPC_ENDPOINTS){ try { return await rpcCall(url, method, p); } catch(e){ lastErr = e; } }
    throw lastErr;
  }
  const hexToBigInt = hex => (!hex || hex === '0x') ? 0n : BigInt(hex);
  const padAddress = addr => addr.toLowerCase().replace('0x','').padStart(64,'0');

  async function fetchBTC(w){
    const r = await fetch(`https://blockstream.info/api/address/${w.address}`);
    if (!r.ok) throw new Error('blockstream ' + r.status);
    const d = await r.json();
    const sats = (d.chain_stats.funded_txo_sum - d.chain_stats.spent_txo_sum) + ((d.mempool_stats?.funded_txo_sum||0) - (d.mempool_stats?.spent_txo_sum||0));
    const balance = sats / 1e8;
    const txr = await fetch(`https://blockstream.info/api/address/${w.address}/txs`);
    const txd = txr.ok ? await txr.json() : [];
    const txs = txd.slice(0, 25).filter(t => t.vout.some(o => o.scriptpubkey_address === w.address)).map(t => {
      const inSum = t.vout.filter(o => o.scriptpubkey_address === w.address).reduce((a,o) => a + o.value, 0) / 1e8;
      return { network:'btc', label:w.label, amount:inSum, symbol:'BTC', time:t.status.block_time || Math.floor(Date.now()/1000), txid:t.txid, url:`https://blockstream.info/tx/${t.txid}` };
    });
    return { balance, symbol:'BTC', txs };
  }

  async function fetchTronUSDT(w){
    const r = await fetch(`https://api.trongrid.io/v1/accounts/${w.address}`);
    if (!r.ok) throw new Error('trongrid ' + r.status);
    const d = await r.json();
    let balance = 0;
    const acc = d.data && d.data[0];
    if (acc && acc.trc20) acc.trc20.forEach(tok => { if (tok[TRON_USDT_CONTRACT]) balance = Number(tok[TRON_USDT_CONTRACT]) / 1e6; });
    const txr = await fetch(`https://api.trongrid.io/v1/accounts/${w.address}/transactions/trc20?contract_address=${TRON_USDT_CONTRACT}&limit=25&only_confirmed=true`);
    const txd = txr.ok ? await txr.json() : {data:[]};
    const txs = (txd.data||[]).filter(t => t.to === w.address).map(t => ({
      network:'usdt-trc20', label:w.label, amount:Number(t.value)/1e6, symbol:'USDT',
      time:Math.floor(t.block_timestamp/1000), txid:t.transaction_id, url:`https://tronscan.org/#/transaction/${t.transaction_id}`
    }));
    return { balance, symbol:'USDT', txs };
  }

  async function fetchEvmUSDT(w){
    const cfg = USDT_CONTRACTS.eth;
    if (!w.apiKey) throw new Error('API key Etherscan diperlukan untuk ERC20');
    const base = `${ETHERSCAN_V2_BASE}?chainid=${cfg.chainId}&apikey=${w.apiKey}`;
    const balR = await fetch(`${base}&module=account&action=tokenbalance&contractaddress=${cfg.contract}&address=${w.address}&tag=latest`);
    const balD = await balR.json();
    if (!/^\d+$/.test(String(balD.result))) throw new Error(balD.result || balD.message || 'Respons Etherscan tidak valid (cek API key)');
    const balance = Number(balD.result) / Math.pow(10, cfg.decimals);
    const txR = await fetch(`${base}&module=account&action=tokentx&contractaddress=${cfg.contract}&address=${w.address}&sort=desc&page=1&offset=25`);
    const txD = await txR.json();
    const txs = (Array.isArray(txD.result) ? txD.result : []).filter(t => t.to.toLowerCase() === w.address.toLowerCase()).map(t => ({
      network:'usdt-erc20', label:w.label, amount:Number(t.value)/Math.pow(10,cfg.decimals), symbol:'USDT',
      time:Number(t.timeStamp), txid:t.hash, url:cfg.txUrl(t.hash)
    }));
    return { balance, symbol:'USDT', txs };
  }

  async function fetchBscUSDT(w){
    const cfg = USDT_CONTRACTS.bnb;
    const data = '0x70a08231' + padAddress(w.address);
    const balHex = await rpcCallWithFallback('eth_call', [{ to: cfg.contract, data }, 'latest']);
    const balance = Number(hexToBigInt(balHex)) / Math.pow(10, cfg.decimals);
    let txs = [];
    try {
      const latestHex = await rpcCallWithFallback('eth_blockNumber', []);
      const latest = parseInt(latestHex, 16);
      const RANGE = 5000;
      const fromBlock = '0x' + Math.max(0, latest - RANGE).toString(16);
      const logs = await rpcCallWithFallback('eth_getLogs', [{ fromBlock, toBlock:'latest', address: cfg.contract, topics: [TRANSFER_TOPIC, null, '0x' + padAddress(w.address)] }]);
      const recentLogs = logs.slice(-25).reverse();
      for (const log of recentLogs){
        const amount = Number(hexToBigInt(log.data)) / Math.pow(10, cfg.decimals);
        let time = Math.floor(Date.now()/1000);
        try { const block = await rpcCallWithFallback('eth_getBlockByNumber', [log.blockNumber, false]); time = parseInt(block.timestamp, 16); } catch(e){}
        txs.push({ network:'usdt-bep20', label:w.label, amount, symbol:'USDT', time, txid:log.transactionHash, url:cfg.txUrl(log.transactionHash) });
      }
    } catch(e){ console.warn('bsc getLogs gagal (best-effort, saldo tetap akurat)', e.message); }
    return { balance, symbol:'USDT', txs, limitedHistory:true };
  }

  async function fetchWalletData(w){
    try{
      if (w.network === 'btc') return await fetchBTC(w);
      if (w.network === 'usdt-trc20') return await fetchTronUSDT(w);
      if (w.network === 'usdt-erc20') return await fetchEvmUSDT(w);
      if (w.network === 'usdt-bep20') return await fetchBscUSDT(w);
      return null;
    } catch(e){ console.warn('wallet fetch failed', w.label, e.message); return null; }
  }

  async function fetchCryptoPrices(){
    try{
      const r = await fetch('https://api.coinbase.com/v2/prices/BTC-USD/spot');
      const d = await r.json();
      const amt = Number(d?.data?.amount);
      cryptoPrices = Number.isFinite(amt) ? { bitcoin: { usd: amt } } : {};
    } catch(e){ console.warn('price fetch failed', e); }
  }

  function priceFor(symbol){
    if (symbol === 'USDT') return 1;
    if (symbol === 'BTC') return cryptoPrices.bitcoin?.usd || 0;
    return 0;
  }

  function watchWalletConfig(){
    db.collection('payoutWallets').doc('config').onSnapshot(doc => {
      walletConfigError = null;
      walletsConfig = (doc.exists && doc.data().wallets) || [];
      renderWalletsAdminList();
      refreshWallets();
    }, err => {
      console.warn('wallet config listener', err.code || err.message);
      walletConfigError = err.code === 'permission-denied'
        ? 'Firestore belum mengizinkan akses ke collection "payoutWallets". Tambahkan rule read/write untuk collection ini di Firebase Console → Firestore Database → Rules, lalu Publish.'
        : ('Gagal memuat konfigurasi wallet: ' + err.message);
      renderWalletView();
    });
  }

  async function refreshWallets(){
    if (!$('walletKpis')) return;
    if (!walletsConfig.length){ walletResults = []; renderWalletView(); return; }
    const results = await Promise.all(walletsConfig.map(async w => ({ wallet:w, data: await fetchWalletData(w) })));
    walletResults = results;
    walletLastFetch = Date.now();
    await fetchCryptoPrices();
    renderWalletView();
  }

  function renderWalletView(){
    if (!$('walletKpis')) return;
    if (walletConfigError){
      $('walletKpis').innerHTML = `<div class="card kpi" style="grid-column:1/-1"><div class="label">Konfigurasi Wallet</div><div class="value neg" style="font-size:13px;line-height:1.5">${esc(walletConfigError)}</div></div>`;
      $('walletsListWrap').innerHTML = '';
      $('walletTxTable').innerHTML = '';
      $('payoutChart').innerHTML = '<div class="chart-empty">Tidak bisa memuat data — lihat pesan di atas.</div>';
      $('walletLastUpdate').textContent = '—';
      return;
    }
    const validResults = walletResults.filter(r => r.data);
    const totalUsd = validResults.reduce((a,r) => a + r.data.balance * priceFor(r.data.symbol), 0);
    const allTxs = validResults.flatMap(r => r.data.txs.map(t => ({ ...t, usd: t.amount * priceFor(t.symbol) })));
    allTxs.sort((a,b) => b.time - a.time);
    const totalReceived = allTxs.reduce((a,t) => a + t.usd, 0);

    $('walletKpis').innerHTML = [
      ['Total Saldo Wallet', money(totalUsd), '', 'Estimasi USD, live dari blockchain'],
      ['Total Payout Diterima', money(totalReceived), 'pos', 'Akumulasi transaksi masuk yang tercatat'],
      ['Wallet Terhubung', String(walletsConfig.length), '', 'Jumlah alamat yang dipantau'],
      ['Transaksi Masuk', String(allTxs.length), '', 'Tercatat di seluruh wallet'],
    ].map(x => `<div class="card kpi tilt"><div class="label">${x[0]}</div><div class="value ${x[2]}">${x[1]}</div><div class="sub">${x[3]}</div></div>`).join('');

    $('walletsListWrap').innerHTML = walletsConfig.length ? walletsConfig.map(w => {
      const res = walletResults.find(r => r.wallet.id === w.id);
      const d = res && res.data;
      const net = w.network.startsWith('usdt-') ? w.network.split('-')[1] : w.network;
      const badgeClass = net==='trc20' ? 'trx' : net==='erc20' ? 'eth' : net==='bep20' ? 'bnb' : 'btc';
      const badgeText = net==='trc20' ? 'TRX' : net==='erc20' ? 'ETH' : net==='bep20' ? 'BNB' : 'BTC';
      return `<div class="wallet-card">
        <div class="net"><div class="net-badge ${badgeClass}">${badgeText}</div>
          <div><div class="strong" style="font-size:12px">${esc(w.label)}${net==='bep20' ? ' <span style="color:var(--faint);font-weight:400;font-size:9px">(riwayat tx: beberapa jam terakhir)</span>' : ''}</div>
          <div class="mono" style="font-size:10px;color:var(--faint)">${esc(w.address.slice(0,8))}…${esc(w.address.slice(-6))}<button class="addr-copy" data-copy="${esc(w.address)}">⧉ copy</button></div></div>
        </div>
        <div style="text-align:right">
          <div class="mono strong">${d ? num(d.balance, d.symbol==='BTC'?6:2) + ' ' + d.symbol : (res ? 'gagal memuat' : 'memuat…')}</div>
          <div class="sub" style="font-size:10px">${d ? money(d.balance * priceFor(d.symbol)) : ''}</div>
        </div>
      </div>`;
    }).join('') : '<p style="color:var(--faint);font-size:11px">Belum ada wallet terhubung.' + (isAdmin ? ' Klik ⚙ Kelola Wallet untuk menambahkan.' : '') + '</p>';

    const thead = '<thead><tr><th>Waktu</th><th>Wallet</th><th>Network</th><th>Jumlah</th><th>Nilai USD</th><th>Tx</th></tr></thead>';
    $('walletTxTable').innerHTML = allTxs.length ? thead + '<tbody>' + allTxs.slice(0,40).map(t => `<tr>
      <td class="mono">${new Date(t.time*1000).toLocaleString('id-ID',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</td>
      <td class="strong">${esc(t.label)}</td>
      <td>${esc(t.network.replace('usdt-','USDT ').toUpperCase())}</td>
      <td class="mono pos">+${num(t.amount, t.symbol==='BTC'?6:2)} ${t.symbol}</td>
      <td class="mono">${money(t.usd)}</td>
      <td><a href="${t.url}" target="_blank" rel="noopener" style="color:var(--blue)">↗ lihat</a></td>
    </tr>`).join('') + '</tbody>' : thead + '<tbody><tr><td class="empty" colspan="6">Belum ada transaksi masuk tercatat.</td></tr></tbody>';

    drawPayoutChart(allTxs);
    $('walletLastUpdate').textContent = walletLastFetch ? new Date(walletLastFetch).toLocaleTimeString('id-ID') : '—';
  }

  function drawPayoutChart(txsDesc){
    const txsAsc = [...txsDesc].sort((a,b) => a.time - b.time);
    if (!txsAsc.length){ $('payoutChart').innerHTML = '<div class="chart-empty">Belum ada data payout.</div>'; return; }
    let cum = 0; const pts = txsAsc.map(t => { cum += t.usd; return { v: cum }; });
    const w=cw('payoutChart',700),h=260,padL=45,padR=15,padT=15,padB=25;
    const vmax = Math.max(...pts.map(p=>p.v), 1);
    const x = i => padL + i/(Math.max(pts.length-1,1))*(w-padL-padR);
    const y = v => padT + (1-v/vmax)*(h-padT-padB);
    const line = pts.map((p,i) => `${x(i)},${y(p.v)}`).join(' ');
    const area = `${x(0)},${y(0)} ${line} ${x(pts.length-1)},${y(0)}`;
    $('payoutChart').innerHTML = `<svg viewBox="0 0 ${w} ${h}">
      <defs><linearGradient id="pcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--green)" stop-opacity=".25"/><stop offset="100%" stop-color="var(--green)" stop-opacity="0"/></linearGradient></defs>
      <polygon points="${area}" fill="url(#pcg)"/>
      <polyline points="${line}" fill="none" stroke="var(--green)" stroke-width="2.4"/>
      <text x="${padL}" y="16" fill="var(--faint)" font-size="10">Total: ${money(cum)}</text>
    </svg>`;
  }

  function renderWalletsAdminList(){
    if (!isAdmin || !$('walletAdminList')) return;
    $('walletAdminList').innerHTML = walletsConfig.length ? walletsConfig.map((w,i) => `
      <div class="news-item"><div class="left"><span class="t">${esc(w.label)} · ${esc(w.network)}</span><span class="m mono">${esc(w.address)}</span></div>
      <button class="del" data-wallet-del="${i}">✕</button></div>`).join('') : '<p style="color:var(--faint);font-size:11px">Belum ada wallet.</p>';
  }

  $('walletSettingsBtn')?.addEventListener('click', () => $('walletModalOverlay').classList.add('show'));
  $('walletModalClose')?.addEventListener('click', () => $('walletModalOverlay').classList.remove('show'));
  $('walletModalOverlay')?.addEventListener('click', e => { if (e.target === $('walletModalOverlay')) $('walletModalOverlay').classList.remove('show'); });

  async function saveWallets(list, okMsg){
    try { await callApi({ action: 'save_wallets', wallets: list }); toast(okMsg); return true; }
    catch(err){ toast('Gagal menyimpan: ' + err.message); return false; }
  }
  $('walletAddForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.target;
    const w = { id: 'w_' + Date.now(), label: $('wLabel').value.trim(), network: $('wNetwork').value, address: $('wAddress').value.trim(), apiKey: $('wApiKey').value.trim() || null };
    if (await saveWallets([...walletsConfig, w], 'Wallet ditambahkan')) form.reset();
  });

  $('walletAdminList')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-wallet-del]');
    if (!btn) return;
    saveWallets(walletsConfig.filter((_,i) => i !== Number(btn.dataset.walletDel)), 'Wallet dihapus');
  });

  $('walletRefreshBtn')?.addEventListener('click', () => { toast('Memuat data wallet…'); refreshWallets(); });

  document.addEventListener('click', e => {
    const c = e.target.closest('[data-copy]');
    if (!c) return;
    navigator.clipboard?.writeText(c.dataset.copy).then(() => toast('Address disalin')).catch(()=>{});
  });

  window.__FX = {
    get account(){ return currentAccount; }, get accountId(){ return currentAccountId; }, get history(){ return historyCache; },
    get marketBars(){ return marketBarsCache; },
    get daily(){ return dayMap(); }, get curve(){ return equityCurveCache; }, get news(){ return newsCache; }, get commands(){ return commandsCache; },
    get accountsMeta(){ return accountsMeta; }, get calendarMonth(){ return calendarMonth; }, get diag(){ return diag; }, get db(){ return db; }, refreshAcc(){ return ECO.refreshNow('doc'); }, get ecoMode(){ return ECO.mode; }, setEco(m){ ECO.setMode(m); },
    // Ambil candle OHLC (marketBars) untuk rentang waktu tertentu — dipakai Kartu P/L & Sertifikat per-trade.
    async fetchBarsRange(fromSec, toSec){
      if(!db || !currentAccountId) return [];
      const ref = db.collection('accounts').doc(currentAccountId).collection('marketBars');
      const f0 = Math.floor(fromSec), t0 = Math.ceil(toSec), rows = s => s.docs.map(d => ({ id:d.id, ...d.data() }));
      const attempts = [
        () => ref.where('time','>=',f0).where('time','<=',t0).orderBy('time','asc').limit(500).get(),
        () => ref.where('time','>=',f0).where('time','<=',t0).orderBy('time','asc').limit(250).get(),
        () => ref.orderBy('time','desc').limit(250).get()          // sama dengan listener lama (pasti diizinkan rules)
      ];
      let lastErr = null;
      for(const run of attempts){
        try { const out = rows(await run()); if(out.length || run === attempts[attempts.length-1]) return out; }
        catch(e){ lastErr = e; console.warn('fetchBarsRange percobaan gagal:', e && (e.code || e.message)); }
      }
      if(lastErr) throw lastErr;
      return [];
    },
        toast, get receivedAt(){ return receivedAt; },
    stats: calcStats, balanceCurve: buildBalanceCurve, marginOk, profitPctOf, dayMap, coverage, tradingDays: tradingDaysCount, guard: guardInfo, guardPin, get tms(){ return tms; }, get eco(){ return ECO; },
    walletInfo(){ return walletResults.filter(r => r.data).map(r => ({ label: r.wallet.label, net: r.wallet.network, usd: r.data.balance * priceFor(r.data.symbol) })); },
    fmt: { money, pct, num, esc, date, dur, valClass },
  };
  applyAdminVisibility();
  verifyOwnerSession();
  ECO.onChange = () => { try { if (accountsUnsub) accountsUnsub(); } catch (e) { /* abaikan */ } accountsUnsub = listenAccounts(); if (currentAccountId) selectAccount(currentAccountId); };
  waitAuth(4000).then(async () => {
    await loadAccountAccess();
    accountsUnsub = listenAccounts();
    if (!accountAccess.owner) watchMemberAccess(accountAccess.uid);
    watchWalletConfig();
  });
  window.addEventListener('gbc-auth-returned', async () => {
    await loadAccountAccess();
    if (accountsUnsub) { try{accountsUnsub();}catch(_){} }
    accountsMeta = {}; currentAccountId = null; currentAccount = null; selSig = '';
    accountsUnsub = listenAccounts();
    watchMemberAccess(accountAccess.uid);
  });
  setInterval(refreshWallets, 60000);
})();

