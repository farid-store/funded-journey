
(function(){
  if(window.__GBC_PAYOUT_INIT) return;
  window.__GBC_PAYOUT_INIT = true;

  const STORE_KEY = 'gbc_payouts_v1';
  const FS_COL = 'gbcPublic';
  const FS_DOC = 'payoutRegistry';
  const PROOF_BASE = /^https:/i.test(location.protocol) && !/localhost|127\.0\.0\.1/i.test(location.hostname)
    ? (location.origin + location.pathname.replace(/index\.html$/i, ''))
    : 'https://funded-journey-nu.vercel.app/';

  const NETS = {
    T: { code:'T', name:'TRC20 (TRON)', token:'USDT', evm:false, exp:h => `https://tronscan.org/#/transaction/${h}` },
    B: { code:'B', name:'BEP20 (BSC)', token:'USDT', evm:true, rpc:'https://bsc-rpc.publicnode.com', exp:h => `https://bscscan.com/tx/${h}` },
    E: { code:'E', name:'ERC20 (Ethereum)', token:'USDT', evm:true, rpc:'https://ethereum-rpc.publicnode.com', exp:h => `https://etherscan.io/tx/${h}` },
    A: { code:'A', name:'Arbitrum One', token:'USDC', evm:true, rpc:'https://arbitrum-one-rpc.publicnode.com', exp:h => `https://arbiscan.io/tx/${h}` },
    P: { code:'P', name:'Polygon', token:'USDC', evm:true, rpc:'https://polygon-bor-rpc.publicnode.com', exp:h => `https://polygonscan.com/tx/${h}` },
    S: { code:'S', name:'Base', token:'USDC', evm:true, rpc:'https://base-rpc.publicnode.com', exp:h => `https://basescan.org/tx/${h}` },
    X: { code:'X', name:'Bitcoin (BTC)', token:'BTC', evm:false, exp:h => `https://mempool.space/tx/${h}` },
    M: { code:'M', name:'Bank / Rise / Manual', token:'USD', evm:false, exp:() => '' }
  };

  const normId = v => String(v ?? '').trim().toLowerCase();
  const normTx = v => String(v ?? '').trim().toLowerCase().replace(/^0x/, '');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  const cleanSeg = (v, max = 22) => String(v ?? '').replace(/[~|\r\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) || '-';
  const cleanNum = (v, dec = 2) => Number.isFinite(Number(v)) ? Number(Number(v).toFixed(dec)).toString() : '0';
  const urlSeg = s => encodeURIComponent(s).replace(/%20/g, '+');

  function proofHash(str){
    let h = 0x811c9dc5;
    const s = 'GBC::FARID_SIDDIQ::2026::' + str;
    for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, '0').slice(0, 6);
  }
  function compactWibDate(){
    const d = new Date(Date.now() + 7 * 3600000);
    const p2 = v => String(v).padStart(2, '0');
    return String(d.getUTCFullYear()).slice(-2) + p2(d.getUTCMonth() + 1) + p2(d.getUTCDate());
  }

  function sanitizeRecord(r){
    const net = NETS[r?.net] ? r.net : 'M';
    const rawId = String(r?.accountId ?? '').trim();
    const rawLogin = String(r?.login ?? '').trim() || rawId;
    const rawLabel = String(r?.accountLabel ?? '').trim() || (rawLogin ? `Account ${rawLogin}` : 'Trading Account');
    const rawFirm = String(r?.firm ?? '').trim();
    return {
      id: String(r?.id || ('pp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6))),
      accountId: rawId || rawLogin,
      login: rawLogin,
      accountLabel: rawLabel,
      firm: rawFirm,
      txHash: String(r?.txHash ?? '').trim(),
      net,
      amount: Number(Number(r?.amount || 0).toFixed(2)),
      token: String(r?.token || NETS[net]?.token || 'USDT').trim().toUpperCase(),
      cur: String(r?.cur || 'USD').trim().toUpperCase(),
      date: String(r?.date || '').trim(),
      note: String(r?.note || '').trim(),
      auto: !!r?.auto,
      ts: Number(r?.ts) || Date.now()
    };
  }

  /* ---------- Anti-Duplikasi: dedupe berdasarkan ID dan TX Hash ---------- */
  function dedupeItems(arr){
    const byId = new Map();
    const byTx = new Map();
    const sorted = (Array.isArray(arr) ? arr : [])
      .filter(r => r && Number(r.amount) > 0)
      .map(sanitizeRecord)
      .sort((a, b) => (b.ts || 0) - (a.ts || 0));

    const out = [];
    for(const item of sorted){
      if(byId.has(item.id)) continue;
      const txKey = normTx(item.txHash);
      if(txKey && txKey.length >= 16){
        const existing = byTx.get(txKey);
        if(existing){
          // Lengkapi metadata firm/label jika entri lama lebih lengkap
          if(!existing.firm && item.firm) existing.firm = item.firm;
          if(!existing.note && item.note) existing.note = item.note;
          continue;
        }
        byTx.set(txKey, item);
      }
      byId.set(item.id, item);
      out.push(item);
    }
    return out;
  }

  let memCache = null;

  function loadAll(){
    if(Array.isArray(memCache)) return memCache.slice();
    try {
      const arr = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      memCache = dedupeItems(arr);
    } catch(e){ memCache = []; }
    return memCache.slice();
  }

  function notifyApp(){
    try { window.__MR2?._reset?.(); window.__MR2?.tick?.(); } catch(e){}
    try { document.dispatchEvent(new CustomEvent('gbc:payout-updated')); } catch(e){}
    try { renderPayoutList(); } catch(e){}
  }

  function saveLocal(arr){
    memCache = dedupeItems(arr);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(memCache)); } catch(e){}
    notifyApp();
  }

  /* ---------- Firestore Adapter Aman (Modular __GBC_FS / Compat SDK) ---------- */
  let _fsCache = null;
  function getFsAdapter(){
    if(_fsCache) return _fsCache;
    const m = window.__GBC_FS;
    if(m && m.db && m.doc && m.getDoc && m.setDoc){
      _fsCache = {
        read: async () => {
          const snap = await m.getDoc(m.doc(m.db, FS_COL, FS_DOC));
          const exists = typeof snap.exists === 'function' ? snap.exists() : !!snap.exists;
          return exists ? (snap.data() || null) : null;
        },
        write: async payload => { await m.setDoc(m.doc(m.db, FS_COL, FS_DOC), payload, { merge: true }); }
      };
      return _fsCache;
    }
    try {
      const fb = window.firebase;
      if(fb && Array.isArray(fb.apps) && fb.apps.length > 0 && typeof fb.firestore === 'function'){
        const db = fb.firestore();
        if(db && typeof db.collection === 'function'){
          _fsCache = {
            read: async () => {
              const snap = await db.collection(FS_COL).doc(FS_DOC).get();
              return snap.exists ? (snap.data() || null) : null;
            },
            write: async payload => { await db.collection(FS_COL).doc(FS_DOC).set(payload, { merge: true }); }
          };
          return _fsCache;
        }
      }
    } catch(e){}
    return null;
  }

  function setCloudBadge(text, ok){
    const b = document.getElementById('ppCloudBadge');
    if(!b) return;
    b.textContent = text;
    b.style.color = ok === true ? 'var(--green)' : (ok === false ? 'var(--amber)' : 'var(--muted)');
  }

  async function pullFromCloud(silent = true){
    const fs = getFsAdapter();
    if(!fs){ setCloudBadge('Local Only', false); return { ok: false, reason: 'no-fs' }; }
    try {
      const docData = await fs.read();
      if(docData && Array.isArray(docData.items)){
        const clean = dedupeItems(docData.items);
        saveLocal(clean);
        setCloudBadge(`☁ Cloud (${clean.length})`, true);
        if(!silent) setStatus('ok', `✔ Sinkron ${clean.length} payout dari Firestore.`);
        return { ok: true, count: clean.length };
      }
      const local = loadAll();
      setCloudBadge(local.length ? '☁ Belum Upload' : '☁ Cloud Siap', local.length ? false : true);
      if(!silent && local.length) return await pushToCloud(local, false);
      if(!silent) setStatus('', 'Cloud Firestore terhubung, belum ada data payout.');
      return { ok: true, count: 0 };
    } catch(err){
      setCloudBadge('☁ Gagal Baca', false);
      if(!silent) setStatus('warn', `Gagal membaca Firestore (${err.code || err.message || 'error'}). Memakai cache lokal.`);
      return { ok: false, err };
    }
  }

  async function pushToCloud(arr, silent = false){
    const fs = getFsAdapter();
    const clean = dedupeItems(arr);
    if(!fs){
      setCloudBadge('Local Only', false);
      if(!silent) setStatus('warn', 'Tersimpan lokal. Koneksi Firestore belum aktif.');
      return { ok: false, reason: 'no-fs' };
    }
    try {
      await fs.write({ items: clean, updatedAt: Date.now() });
      setCloudBadge(`☁ Synced (${clean.length})`, true);
      if(!silent) setStatus('ok', `✔ Tersimpan ke Firestore (${clean.length} payout). Desktop, HP & QR Proof otomatis sinkron!`);
      return { ok: true };
    } catch(err){
      setCloudBadge('☁ Perlu Login Admin', false);
      const isDenied = /permission|denied|unauth/i.test(String(err?.code || err?.message || ''));
      if(!silent){
        setStatus('warn', isDenied
          ? 'Tersimpan lokal, tapi Firestore menolak tulis: login dulu memakai akun admin (Google/Email) lalu klik "☁ Sync Cloud".'
          : `Tersimpan lokal. Gagal kirim ke Firestore: ${err.message || err.code || 'error'}`);
      }
      return { ok: false, err };
    }
  }

  /* ---------- Query Akun & Global Lifetime ---------- */
  function matchAccount(rec, ids){
    const rawList = (Array.isArray(ids) ? ids : [ids]).map(normId).filter(v => v && v !== '—' && v !== '-');
    if(!rawList.length) return false;
    const recVals = [normId(rec.accountId), normId(rec.login), normId(rec.accountLabel)].filter(Boolean);
    for(const a of rawList){ if(recVals.includes(a)) return true; }
    const digits = s => (String(s).match(/\d{4,}/g) || []);
    const qDig = new Set(rawList.flatMap(digits));
    if(qDig.size){
      for(const rv of recVals){
        for(const d of digits(rv)){ if(qDig.has(d)) return true; }
      }
    }
    return false;
  }

  function listForAccount(ids){
    return loadAll()
      .filter(r => matchAccount(r, ids))
      .sort((a, b) => (b.ts || 0) - (a.ts || 0));
  }

  function summaryForAccount(ids){
    const items = listForAccount(ids);
    if(!items.length) return null;
    const total = items.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const latest = items[0];
    const initial = items[items.length - 1];
    const net = NETS[latest.net] || NETS.M;
    return {
      total,
      count: items.length,
      latest,
      initial,
      txHash: latest.txHash || initial.txHash || '',
      initialTxHash: initial.txHash || '',
      netCode: net.code,
      netName: net.name,
      token: latest.token || net.token,
      explorerUrl: latest.txHash && net.exp ? net.exp(latest.txHash) : '',
      items,
      sig: `${total.toFixed(2)}:${items.length}:${latest.txHash}:${initial.txHash}:${latest.net}`
    };
  }

  function summaryLifetime(){
    const items = loadAll().sort((a, b) => (b.ts || 0) - (a.ts || 0));
    const total = items.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const firmMap = new Map();
    const accSet = new Set();
    items.forEach(r => {
      const fName = (r.firm || '').trim() || 'Prop Firm';
      const cur = firmMap.get(fName) || { firm: fName, total: 0, count: 0 };
      cur.total += Number(r.amount) || 0;
      cur.count += 1;
      firmMap.set(fName, cur);
      const aKey = normId(r.login || r.accountId || r.accountLabel);
      if(aKey) accSet.add(aKey);
    });
    const firms = [...firmMap.values()].sort((a, b) => b.total - a.total);
    return { total, count: items.length, accountCount: accSet.size, firms, items };
  }

  function buildLifetimeProofUrl(){
    const life = summaryLifetime();
    const trader = document.getElementById('mrTraderName')?.value?.trim() || 'Farid Siddiq';
    const fields = [
      'L',
      cleanSeg(trader, 22),
      cleanNum(life.total, 2),
      String(life.count || 0),
      String(Math.max(1, life.firms.length)),
      String(Math.max(1, life.accountCount)),
      compactWibDate()
    ];
    const sig = proofHash(fields.join('~'));
    return `${PROOF_BASE}?gbc=${[...fields, sig].map(urlSeg).join('~')}`;
  }

  /* ---------- On-Chain TX Lookup ---------- */
  async function rpcCall(rpcUrl, method, params){
    const res = await fetch(rpcUrl, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
    });
    if(!res.ok) throw new Error('RPC HTTP ' + res.status);
    const j = await res.json();
    if(j.error) throw new Error(j.error.message || 'RPC error');
    return j.result;
  }
  function hexToBigInt(hex){ return (!hex || hex === '0x') ? 0n : BigInt(hex); }
  function formatUnits(bi, dec){
    const d = Math.max(0, Math.min(30, Number(dec) || 0));
    const s = bi.toString().padStart(d + 1, '0');
    const whole = s.slice(0, s.length - d) || '0';
    const frac = d ? s.slice(s.length - d).replace(/0+$/, '') : '';
    return Number(frac ? `${whole}.${frac.slice(0, 6)}` : whole);
  }
  function decodeAbiStr(hex){
    if(!hex || hex === '0x') return '';
    const clean = hex.slice(2);
    const toAscii = h => {
      let out = '';
      for(let i = 0; i < h.length; i += 2){
        const c = parseInt(h.slice(i, i + 2), 16);
        if(c >= 32 && c <= 126) out += String.fromCharCode(c);
      }
      return out.trim();
    };
    if(clean.length >= 128){
      const len = parseInt(clean.slice(64, 128), 16);
      if(len > 0 && len <= 32) return toAscii(clean.slice(128, 128 + len * 2));
    }
    return toAscii(clean);
  }
  async function lookupEvm(netCode, rawHash){
    const cfg = NETS[netCode];
    const hash = rawHash.startsWith('0x') ? rawHash : ('0x' + rawHash);
    const receipt = await rpcCall(cfg.rpc, 'eth_getTransactionReceipt', [hash]);
    if(!receipt) return null;
    const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
    const tLogs = (receipt.logs || []).filter(l => l.topics && l.topics[0]?.toLowerCase() === TRANSFER_TOPIC && l.data && l.data !== '0x');
    let amount = null, token = cfg.token, isStable = false;
    if(tLogs.length){
      let bestLog = tLogs[0], bestVal = hexToBigInt(tLogs[0].data);
      for(let i = 1; i < tLogs.length; i++){
        const v = hexToBigInt(tLogs[i].data);
        if(v > bestVal){ bestVal = v; bestLog = tLogs[i]; }
      }
      let dec = netCode === 'B' ? 18 : 6;
      try {
        const decHex = await rpcCall(cfg.rpc, 'eth_call', [{ to: bestLog.address, data: '0x313ce567' }, 'latest']);
        const parsed = parseInt(decHex, 16);
        if(Number.isFinite(parsed) && parsed >= 0 && parsed <= 24) dec = parsed;
      } catch(e){}
      try {
        const symHex = await rpcCall(cfg.rpc, 'eth_call', [{ to: bestLog.address, data: '0x95d89b41' }, 'latest']);
        const sym = decodeAbiStr(symHex);
        if(sym) token = sym.toUpperCase();
      } catch(e){}
      amount = formatUnits(bestVal, dec);
      isStable = /USD|DAI|FDUSD|TUSD/i.test(token);
    } else {
      const tx = await rpcCall(cfg.rpc, 'eth_getTransactionByHash', [hash]);
      if(tx && tx.value){
        amount = formatUnits(hexToBigInt(tx.value), 18);
        token = netCode === 'B' ? 'BNB' : (netCode === 'P' ? 'POL' : 'ETH');
      }
    }
    let ts = Date.now();
    try {
      if(receipt.blockNumber){
        const blk = await rpcCall(cfg.rpc, 'eth_getBlockByNumber', [receipt.blockNumber, false]);
        if(blk && blk.timestamp) ts = parseInt(blk.timestamp, 16) * 1000;
      }
    } catch(e){}
    return { ok: true, net: netCode, txHash: hash, amount, token, isStable, ts };
  }
  async function lookupTron(rawHash){
    const hash = rawHash.replace(/^0x/i, '');
    const res = await fetch(`https://apilist.tronscanapi.com/api/transaction-info?hash=${encodeURIComponent(hash)}`);
    if(!res.ok) return null;
    const d = await res.json();
    if(!d || (!d.hash && !d.contractRet)) return null;
    let amount = null, token = 'USDT', isStable = false;
    const t20 = Array.isArray(d.trc20TransferInfo) && d.trc20TransferInfo.length ? d.trc20TransferInfo : null;
    if(t20){
      const best = t20.reduce((a, b) => (Number(b.quant || 0) > Number(a.quant || 0) ? b : a), t20[0]);
      const dec = Number(best.decimals ?? 6);
      amount = formatUnits(BigInt(String(best.quant || '0').replace(/\D/g, '') || '0'), dec);
      token = String(best.symbol || 'USDT').toUpperCase();
      isStable = /USD|DAI/i.test(token);
    } else if(d.contractData && d.contractData.amount != null){
      amount = Number(d.contractData.amount) / 1e6; token = 'TRX';
    }
    return { ok: true, net: 'T', txHash: d.hash || hash, amount, token, isStable, ts: Number(d.timestamp) || Date.now() };
  }
  async function lookupBtc(rawHash){
    const hash = rawHash.replace(/^0x/i, '');
    const res = await fetch(`https://mempool.space/api/tx/${encodeURIComponent(hash)}`);
    if(!res.ok) return null;
    const d = await res.json();
    if(!d || !d.txid) return null;
    const maxSats = (d.vout || []).reduce((m, o) => Math.max(m, Number(o.value || 0)), 0);
    return { ok: true, net: 'X', txHash: d.txid, amount: Number((maxSats / 1e8).toFixed(6)), token: 'BTC', isStable: false, ts: d.status?.block_time ? d.status.block_time * 1000 : Date.now() };
  }
  async function lookupTx(rawInput, chosenNet){
    const clean = String(rawInput || '').trim();
    if(!clean) throw new Error('Masukkan TX Hash terlebih dahulu.');
    const isEvmHash = /^0x[0-9a-fA-F]{64}$/.test(clean);
    const isHex64 = /^[0-9a-fA-F]{64}$/.test(clean);
    if(chosenNet === 'M') return { ok: false, manual: true, msg: 'Mode Manual / Bank dipilih — isi nominal payout secara manual.' };
    if(chosenNet === 'T') return (await lookupTron(clean)) || { ok: false, msg: 'TX tidak ditemukan di TRON (TRC20).' };
    if(chosenNet === 'X') return (await lookupBtc(clean)) || { ok: false, msg: 'TX tidak ditemukan di jaringan Bitcoin.' };
    if(NETS[chosenNet]?.evm) return (await lookupEvm(chosenNet, clean)) || { ok: false, msg: `TX tidak ditemukan di ${NETS[chosenNet].name}.` };
    if(isEvmHash){
      for(const code of ['A', 'B', 'E', 'P', 'S']){
        try { const r = await lookupEvm(code, clean); if(r && r.ok) return r; } catch(e){}
      }
      return { ok: false, msg: 'TX EVM tidak ditemukan otomatis — pilih jaringan atau isi nominal manual.' };
    }
    if(isHex64){
      try { const r = await lookupTron(clean); if(r && r.ok) return r; } catch(e){}
      try { const r = await lookupBtc(clean); if(r && r.ok) return r; } catch(e){}
      return { ok: false, msg: 'TX tidak ditemukan di TRON maupun Bitcoin — isi nominal manual.' };
    }
    return { ok: false, msg: 'Format bukan TX hash standar — Anda tetap bisa simpan manual.' };
  }

  /* ---------- UI Tab Wallet (#view-wallet) ---------- */
  let lastMainSig = '';
  let editingId = null;
  let isSaving = false;

  function readMainAccounts(){
    const mainSel = document.getElementById('accountSelect');
    const opts = [];
    if(mainSel && mainSel.options.length){
      [...mainSel.options].forEach(o => {
        if(o.value) opts.push({ id: o.value, label: o.textContent.trim() || o.value });
      });
    }
    const curLogin = document.getElementById('accLogin')?.textContent?.trim();
    if(!opts.length && curLogin && curLogin !== '—'){
      opts.push({ id: curLogin, label: `MT5 ${curLogin}` });
    }
    return opts;
  }

  function syncAccountOptions(selEl, force = false){
    if(!selEl) return;
    const baseOpts = readMainAccounts();
    const sig = baseOpts.map(o => `${o.id}::${o.label}`).join('|');
    if(!force && sig === lastMainSig && selEl.options.length > 0) return;
    lastMainSig = sig;

    const prevVal = selEl.value;
    const allOpts = [
      ...baseOpts,
      { id: '__ALL__', label: '📊 Semua Akun & Prop Firm (Lihat Semua)' },
      { id: '__MANUAL__', label: '+ Tambah Akun / Prop Firm Lain (Manual)' }
    ];
    selEl.innerHTML = allOpts.map(o => `<option value="${esc(o.id)}">${esc(o.label)}</option>`).join('');

    const mainVal = document.getElementById('accountSelect')?.value || '';
    if(prevVal && allOpts.some(o => o.id === prevVal)){
      selEl.value = prevVal;
    } else if(mainVal && allOpts.some(o => o.id === mainVal)){
      selEl.value = mainVal;
    } else if(baseOpts.length){
      selEl.value = baseOpts[0].id;
    } else {
      selEl.value = '__ALL__';
    }
  }

  function setStatus(kind, msg){
    const st = document.getElementById('ppStatus');
    if(!st) return;
    if(!msg){ st.hidden = true; return; }
    st.hidden = false;
    st.className = 'pp-status ' + (kind || '');
    st.textContent = msg;
  }

  function renderPayoutList(){
    const sel = document.getElementById('ppAccSelect');
    const listEl = document.getElementById('ppList');
    const sumEl = document.getElementById('ppSum');
    const lifeBox = document.getElementById('ppLifeBox');
    if(!sel || !listEl || !sumEl) return;

    const life = summaryLifetime();
    if(lifeBox){
      const firmsHtml = life.firms.length
        ? `<div class="pp-firms">${life.firms.map(f => `<span class="pp-fchip">${esc(f.firm)} <small>(${f.count}×)</small> <b>$${f.total.toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 })}</b></span>`).join('')}</div>`
        : '';
      lifeBox.innerHTML = `
        <div class="pp-life-top">
          <div>
            <span class="pp-life-k">🏆 Lifetime All-Time Reward · All Accounts &amp; Prop Firms</span>
            <strong class="pp-life-val">$${life.total.toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 })}</strong>
            <span class="pp-life-sub">${life.count} Verified Payouts · ${life.accountCount} Accounts · ${life.firms.length} Prop Firms</span>
          </div>
          <div class="pp-life-acts">
            <button type="button" class="btn primary" id="ppOpenLifeProof" ${life.count ? '' : 'disabled'}>🏆 Buka Lifetime Proof &amp; PNG 3:4</button>
            <button type="button" class="btn" id="ppCopyLifeLink" ${life.count ? '' : 'disabled'}>🔗 Salin Link Lifetime</button>
          </div>
        </div>
        ${firmsHtml}
      `;
      const btnOpen = document.getElementById('ppOpenLifeProof');
      const btnCopy = document.getElementById('ppCopyLifeLink');
      if(btnOpen) btnOpen.onclick = () => window.open(buildLifetimeProofUrl(), '_blank', 'noopener');
      if(btnCopy) btnCopy.onclick = async () => {
        const url = buildLifetimeProofUrl();
        try { await navigator.clipboard?.writeText(url); } catch(e){}
        btnCopy.textContent = '✔ Link Tersalin';
        setTimeout(() => { btnCopy.textContent = '🔗 Salin Link Lifetime'; }, 2000);
      };
    }

    const accId = sel.value;
    const showAll = !accId || accId === '__ALL__' || accId === '__MANUAL__';
    const curLogin = document.getElementById('accLogin')?.textContent?.trim();
    const mainId = document.getElementById('accountSelect')?.value;
    const lookupIds = accId === mainId ? [accId, curLogin] : [accId];
    const items = showAll ? life.items : listForAccount(lookupIds);
    const total = items.reduce((s, r) => s + (Number(r.amount) || 0), 0);

    sumEl.innerHTML = `
      <div class="pp-sum-i"><small>${showAll ? 'Total Semua Payout' : 'All-Time Reward Akun Ini'}</small><b class="pos">$${total.toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 })}</b></div>
      <div class="pp-sum-i"><small>Jumlah Payout Tercatat</small><b>${items.length}× transaksi</b></div>
      <div class="pp-sum-i"><small>Status Sertifikat &amp; Web Proof</small><b style="color:${items.length ? 'var(--gold)' : 'var(--muted)'}">${items.length ? '✔ Otomatis Akumulasi' : 'Belum ada payout'}</b></div>
    `;

    if(!items.length){
      listEl.innerHTML = '<div class="pp-empty">Belum ada payout proof untuk pilihan ini. Tambahkan TX Hash &amp; nominal di atas — payout berkali-kali di akun yang sama otomatis dijumlahkan.</div>';
      return;
    }

    listEl.innerHTML = items.map((r, idx) => {
      const net = NETS[r.net] || NETS.M;
      const url = r.txHash && net.exp ? net.exp(r.txHash) : '';
      const shortTx = r.txHash && r.txHash.length > 26 ? `${r.txHash.slice(0, 12)}...${r.txHash.slice(-10)}` : (r.txHash || 'Manual Reference');
      const numLabel = `#${items.length - idx}`;
      const titleName = r.accountLabel || (r.login ? `Account #${r.login}` : r.accountId) || 'Trading Account';
      return `<div class="pp-item${editingId === r.id ? ' editing' : ''}">
        <div class="pp-item-l">
          <div class="pp-item-top">
            <b>${numLabel} · ${esc(titleName)}</b>
            ${r.firm ? `<span class="pp-net firm">${esc(r.firm)}</span>` : ''}
            <span class="pp-net">${esc(net.name)}</span>
            ${r.token ? `<span class="pp-net tok">${esc(r.token)}</span>` : ''}
          </div>
          ${url ? `<a class="pp-txlink" href="${esc(url)}" target="_blank" rel="noopener noreferrer">↗ ${esc(shortTx)}</a>` : `<div class="pp-sub" style="font-family:var(--fm)">Ref: ${esc(shortTx)}</div>`}
          <div class="pp-sub">${esc(r.date || '—')}${r.note ? ' · ' + esc(r.note) : ''}${r.auto ? ' · On-Chain Verified' : ' · Manual Entry'}</div>
        </div>
        <div class="pp-amt">+$${Number(r.amount || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 })}<small>${esc(r.cur || 'USD')}</small></div>
        <div class="pp-row-acts">
          <button type="button" class="pp-edit" data-ppedit="${esc(r.id)}" title="Edit nama / detail payout">✎</button>
          <button type="button" class="pp-del" data-ppdel="${esc(r.id)}" title="Hapus payout proof">✕</button>
        </div>
      </div>`;
    }).join('');
  }

  function mountWalletPanel(){
    const walletView = document.getElementById('view-wallet');
    if(!walletView) return;
    document.querySelectorAll('#gbcPayoutPanel').forEach(n => n.remove());

    const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    const panel = document.createElement('div');
    panel.id = 'gbcPayoutPanel';
    panel.className = 'card panel pp-panel';
    panel.innerHTML = `
      <div class="pp-head">
        <div>
          <h3>🧾 Payout &amp; Lifetime Reward Registry (Firestore Sync)</h3>
          <p>Payout berkali-kali di akun yang sama otomatis dijumlahkan tanpa duplikasi. Gunakan tombol <b>✎</b> di tiap baris jika ingin memperbaiki nama akun / Prop Firm tanpa menambah data baru.</p>
        </div>
        <div class="pp-head-r">
          <button type="button" class="btn" id="ppSyncCloudBtn">☁ Sync Cloud</button>
          <span class="pp-badge-ok" id="ppCloudBadge">☁ Menghubungkan…</span>
        </div>
      </div>

      <div id="ppLifeBox" class="pp-life"></div>

      <div id="ppEditBar" class="pp-editbar" hidden>
        <span id="ppEditText">Mode Edit Payout</span>
        <button type="button" class="btn" id="ppCancelEdit" style="min-height:28px;padding:0 10px;font-size:11px">Batal Edit</button>
      </div>

      <div class="pp-form">
        <label class="span2">Pilih Akun Trading
          <select id="ppAccSelect" class="sel"></select>
        </label>
        <label>Nama Prop Firm / Broker
          <input id="ppFirm" type="text" class="sel" maxlength="32" placeholder="mis. FundingPips / FTMO">
        </label>
        <label>Tanggal Payout
          <input id="ppDate" type="date" class="sel" value="${today}">
        </label>

        <div id="ppManualRow" class="pp-manual-row" hidden>
          <label>Nomor Login / ID Akun Manual
            <input id="ppManualLogin" type="text" class="sel" placeholder="mis. 51209881">
          </label>
          <label>Nama / Label Akun
            <input id="ppManualLabel" type="text" class="sel" placeholder="mis. Funded 25K Phase Live">
          </label>
        </div>

        <label class="span4">TX Hash / Transaction ID
          <div class="pp-txrow">
            <input id="ppTx" type="text" class="sel" autocomplete="off" placeholder="Tempel TX Hash (mis. 0x... atau 64 karakter TRC20/BTC)">
            <button type="button" class="btn" id="ppFetchBtn">🔍 Cek On-Chain</button>
          </div>
        </label>

        <label>Jaringan Blockchain / Metode
          <select id="ppNet" class="sel">
            <option value="AUTO">Auto-Detect (TRC20 / EVM / BTC)</option>
            <option value="A">Arbitrum One</option>
            <option value="T">TRC20 (TRON · USDT)</option>
            <option value="B">BEP20 (BSC · USDT/USDC)</option>
            <option value="E">ERC20 (Ethereum)</option>
            <option value="P">Polygon</option>
            <option value="S">Base</option>
            <option value="X">Bitcoin (BTC)</option>
            <option value="M">Bank / Rise / Manual</option>
          </select>
        </label>
        <label>Total Payout (USD)
          <input id="ppAmount" type="number" step="0.01" min="0" class="sel" placeholder="mis. 297.00">
        </label>
        <label>Token / Aset
          <input id="ppToken" type="text" class="sel" value="USDC" placeholder="USDT / USDC / USD">
        </label>
        <label>Catatan (opsional)
          <input id="ppNote" type="text" class="sel" maxlength="60" placeholder="mis. Payout #1">
        </label>

        <div class="pp-save-row">
          <button type="button" class="btn primary" id="ppSaveBtn">+ Simpan Payout Proof &amp; Sync Cloud</button>
        </div>
      </div>

      <div id="ppStatus" class="pp-status" hidden></div>
      <div id="ppSum" class="pp-sum"></div>
      <div id="ppList" class="pp-list"></div>
    `;
    walletView.appendChild(panel);

    const selAcc = document.getElementById('ppAccSelect');
    const inFirm = document.getElementById('ppFirm');
    const manRow = document.getElementById('ppManualRow');
    const inManLogin = document.getElementById('ppManualLogin');
    const inManLabel = document.getElementById('ppManualLabel');
    const selNet = document.getElementById('ppNet');
    const inTx = document.getElementById('ppTx');
    const inAmt = document.getElementById('ppAmount');
    const inTok = document.getElementById('ppToken');
    const inDate = document.getElementById('ppDate');
    const inNote = document.getElementById('ppNote');
    const btnFetch = document.getElementById('ppFetchBtn');
    const btnSave = document.getElementById('ppSaveBtn');
    const btnSync = document.getElementById('ppSyncCloudBtn');
    const editBar = document.getElementById('ppEditBar');
    const editTxt = document.getElementById('ppEditText');
    const btnCancelEdit = document.getElementById('ppCancelEdit');
    let lastAutoMeta = null;

    function autofillFirmIfEmpty(){
      if(inFirm.value.trim()) return;
      const customFirm = document.getElementById('mrFirmName')?.value?.trim();
      const broker = document.getElementById('accBroker')?.textContent?.trim();
      const guess = customFirm || (broker && broker !== '—' ? broker : '');
      if(guess) inFirm.value = guess;
    }

    function exitEditMode(clearFields = true){
      editingId = null;
      editBar.hidden = true;
      btnSave.textContent = '+ Simpan Payout Proof & Sync Cloud';
      if(clearFields){
        inTx.value = ''; inAmt.value = ''; inNote.value = '';
        inManLogin.value = ''; inManLabel.value = '';
        lastAutoMeta = null;
      }
      renderPayoutList();
    }

    syncAccountOptions(selAcc, true);
    autofillFirmIfEmpty();
    renderPayoutList();

    btnCancelEdit.onclick = () => {
      exitEditMode(true);
      manRow.hidden = selAcc.value !== '__MANUAL__';
      setStatus('', '');
    };

    selAcc.onchange = () => {
      manRow.hidden = selAcc.value !== '__MANUAL__';
      autofillFirmIfEmpty();
      renderPayoutList();
    };

    btnSync.onclick = async () => {
      if(isSaving) return;
      btnSync.disabled = true; btnSync.textContent = '⏳ Sync…';
      try {
        const fs = getFsAdapter();
        if(!fs){ setStatus('warn', 'Koneksi Firestore belum siap. Coba reload halaman.'); return; }
        const cloud = await fs.read();
        const local = loadAll();
        const cloudItems = Array.isArray(cloud?.items) ? cloud.items : [];
        const merged = dedupeItems([...local, ...cloudItems]);
        saveLocal(merged);
        if(merged.length !== cloudItems.length || JSON.stringify(merged) !== JSON.stringify(dedupeItems(cloudItems))){
          await pushToCloud(merged, false);
        } else {
          setCloudBadge(`☁ Synced (${merged.length})`, true);
          setStatus('ok', `✔ Sinkronisasi selesai (${merged.length} payout bersih tanpa duplikasi).`);
        }
      } catch(err){
        setStatus('warn', `Gagal sinkron Firestore: ${err.message || err.code || 'error'}`);
      } finally {
        btnSync.disabled = false; btnSync.textContent = '☁ Sync Cloud';
      }
    };

    async function doLookup(){
      const hash = inTx.value.trim();
      if(!hash){ setStatus('warn', 'Tempel TX Hash terlebih dahulu untuk pengecekan otomatis.'); return; }
      btnFetch.disabled = true; btnFetch.textContent = '⏳ Memeriksa…';
      setStatus('', 'Menghubungi blockchain explorer / RPC publik…');
      try {
        const res = await lookupTx(hash, selNet.value);
        if(res && res.ok){
          lastAutoMeta = res;
          selNet.value = res.net;
          if(res.token) inTok.value = res.token;
          if(res.ts) inDate.value = new Date(res.ts + 7 * 3600000).toISOString().slice(0, 10);
          if(res.amount != null && res.isStable){
            inAmt.value = Number(res.amount).toFixed(2);
            setStatus('ok', `✔ TX terverifikasi di ${NETS[res.net].name}: ${res.amount.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${res.token}. Nominal USD terisi otomatis.`);
          } else if(res.amount != null){
            setStatus('warn', `✔ TX ditemukan di ${NETS[res.net].name}: ${res.amount} ${res.token}. Silakan isi nominal USD secara manual.`);
          } else {
            setStatus('warn', `✔ TX ditemukan di ${NETS[res.net].name}, silakan isi nominal USD secara manual.`);
          }
        } else {
          lastAutoMeta = null;
          setStatus('warn', res?.msg || 'TX tidak ditemukan otomatis — Anda tetap bisa isi nominal manual.');
        }
      } catch(err){
        lastAutoMeta = null;
        setStatus('warn', `Gagal membaca on-chain (${err.message || 'koneksi dibatasi'}). Silakan isi nominal manual.`);
      } finally {
        btnFetch.disabled = false; btnFetch.textContent = '🔍 Cek On-Chain';
      }
    }

    btnFetch.onclick = doLookup;
    inTx.addEventListener('paste', () => {
      setTimeout(() => {
        const v = inTx.value.trim();
        if(/^0x[0-9a-fA-F]{64}$/.test(v) || /^[0-9a-fA-F]{64}$/.test(v)) doLookup();
      }, 60);
    });

    btnSave.onclick = async () => {
      if(isSaving) return;

      let accId = selAcc.value;
      let curLogin = '', accLabel = '';
      if(accId === '__ALL__'){
        setStatus('bad', 'Pilih akun spesifik atau "+ Tambah Akun / Prop Firm Lain (Manual)" sebelum menyimpan.');
        return;
      }
      if(accId === '__MANUAL__'){
        const ml = inManLogin.value.trim();
        const lb = inManLabel.value.trim();
        if(!ml && !lb){ setStatus('bad', 'Isi Nomor Login atau Nama / Label Akun terlebih dahulu.'); return; }
        accId = ml || lb;
        curLogin = ml || lb;
        accLabel = lb ? (ml && !lb.includes(ml) ? `${lb} (${ml})` : lb) : `Account ${ml}`;
      } else {
        if(!accId){ setStatus('bad', 'Pilih akun trading terlebih dahulu.'); return; }
        const mainSel = document.getElementById('accountSelect');
        const activeLogin = mainSel && mainSel.value === accId ? (document.getElementById('accLogin')?.textContent?.trim() || '') : '';
        curLogin = activeLogin && activeLogin !== '—' ? activeLogin : accId;
        const optTxt = selAcc.options[selAcc.selectedIndex]?.textContent?.trim() || '';
        accLabel = optTxt && !optTxt.startsWith('Menunggu') ? optTxt : `MT5 ${curLogin}`;
      }

      const amt = parseFloat(inAmt.value);
      if(!Number.isFinite(amt) || amt <= 0){ setStatus('bad', 'Isi Total Payout ($) yang valid (lebih dari 0).'); return; }

      const tx = inTx.value.trim();
      const txKey = normTx(tx);
      const all = loadAll();

      // Cegah duplikasi TX Hash yang sama (kecuali sedang mengedit item itu sendiri)
      if(txKey && txKey.length >= 16){
        const dup = all.find(r => r.id !== editingId && normTx(r.txHash) === txKey);
        if(dup){
          setStatus('warn', `TX Hash ini sudah tercatat di "${dup.accountLabel}" ($${dup.amount}). Klik tombol ✎ pada baris tersebut jika ingin mengedit namanya/nominalnya.`);
          return;
        }
      }

      let net = selNet.value;
      if(net === 'AUTO'){
        if(/^0x[0-9a-fA-F]{64}$/.test(tx)) net = 'A';
        else if(/^[0-9a-fA-F]{64}$/.test(tx)) net = 'T';
        else net = 'M';
      }

      isSaving = true;
      btnSave.disabled = true;
      btnSave.textContent = '⏳ Menyimpan…';

      try {
        const existing = editingId ? all.find(r => r.id === editingId) : null;
        const record = sanitizeRecord({
          id: existing ? existing.id : ('pp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
          accountId: accId,
          login: curLogin,
          accountLabel: accLabel,
          firm: inFirm.value.trim() || existing?.firm || 'Prop Firm',
          txHash: tx,
          net,
          amount: Number(amt.toFixed(2)),
          token: (inTok.value || NETS[net]?.token || 'USDT').trim().toUpperCase(),
          cur: 'USD',
          date: inDate.value || today,
          note: inNote.value.trim(),
          auto: existing ? existing.auto : !!(lastAutoMeta && lastAutoMeta.txHash && normTx(lastAutoMeta.txHash) === txKey),
          ts: existing ? existing.ts : Date.now()
        });

        const next = existing
          ? all.map(r => (r.id === existing.id ? record : r))
          : [record, ...all];

        saveLocal(next);
        exitEditMode(true);
        manRow.hidden = selAcc.value !== '__MANUAL__';
        await pushToCloud(next, false);
      } finally {
        isSaving = false;
        btnSave.disabled = false;
        btnSave.textContent = editingId ? '✔ Simpan Perubahan & Sync Cloud' : '+ Simpan Payout Proof & Sync Cloud';
      }
    };

    panel.addEventListener('click', async e => {
      const editBtn = e.target.closest('[data-ppedit]');
      if(editBtn){
        const id = editBtn.getAttribute('data-ppedit');
        const rec = loadAll().find(r => r.id === id);
        if(!rec) return;
        editingId = rec.id;
        // Pilih akun di dropdown; jika tidak ada (akun manual/lama), otomatis pindah ke mode Manual
        const hasOpt = [...selAcc.options].some(o => o.value === rec.accountId);
        if(hasOpt){
          selAcc.value = rec.accountId;
          manRow.hidden = true;
        } else {
          selAcc.value = '__MANUAL__';
          manRow.hidden = false;
          inManLogin.value = rec.login || rec.accountId || '';
          inManLabel.value = rec.accountLabel || '';
        }
        inFirm.value = rec.firm || '';
        inDate.value = rec.date || today;
        inTx.value = rec.txHash || '';
        selNet.value = NETS[rec.net] ? rec.net : 'M';
        inAmt.value = Number(rec.amount || 0).toFixed(2);
        inTok.value = rec.token || 'USDC';
        inNote.value = rec.note || '';
        editBar.hidden = false;
        editTxt.textContent = `✎ Mengedit: ${rec.accountLabel} ($${Number(rec.amount).toFixed(2)})`;
        btnSave.textContent = '✔ Simpan Perubahan & Sync Cloud';
        renderPayoutList();
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }

      const delBtn = e.target.closest('[data-ppdel]');
      if(delBtn){
        if(isSaving) return;
        const id = delBtn.getAttribute('data-ppdel');
        if(editingId === id) exitEditMode(true);
        const next = loadAll().filter(r => r.id !== id);
        saveLocal(next);
        await pushToCloud(next, false);
      }
    });

    document.addEventListener('change', e => {
      if(e.target && e.target.id === 'accountSelect'){
        syncAccountOptions(selAcc, true);
        renderPayoutList();
      }
    });
    document.addEventListener('click', e => {
      if(e.target.closest('.tab[data-view="wallet"]')){
        setTimeout(() => { syncAccountOptions(selAcc); autofillFirmIfEmpty(); renderPayoutList(); }, 80);
      }
    });
    setInterval(() => {
      syncAccountOptions(selAcc, false);
    }, 2500);
  }

  function bootstrapCloud(){
    let tries = 0;
    const poll = setInterval(() => {
      tries++;
      if(getFsAdapter()){ clearInterval(poll); pullFromCloud(true); }
      else if(tries >= 40){ clearInterval(poll); setCloudBadge('Local Only', false); }
    }, 300);
  }

  window.__GBC_PAYOUT = { loadAll, listForAccount, summaryForAccount, summaryLifetime, buildLifetimeProofUrl, pullFromCloud, pushToCloud, NETS };
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', () => { mountWalletPanel(); bootstrapCloud(); });
  } else {
    mountWalletPanel();
    bootstrapCloud();
  }
})();
