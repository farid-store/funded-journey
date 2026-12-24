
(function(){
  const qs = new URLSearchParams(location.search);
  const compact = qs.get('gbc') || qs.get('p');
  const legacyRaw = qs.get('verify');
  const legacySig = qs.get('sig') || '';
  if(!compact && !legacyRaw) return;

  document.documentElement.classList.add('gbc-proof-mode');

  if(!document.getElementById('gbc-proof-lock-css')){
    const st = document.createElement('style');
    st.id = 'gbc-proof-lock-css';
    st.textContent = `
      html.gbc-proof-mode .app,
      html.gbc-proof-mode .world,
      html.gbc-proof-mode .toast,
      html.gbc-proof-mode .modal-overlay { display:none !important; }
      html.gbc-proof-mode,
      html.gbc-proof-mode body {
        margin:0 !important; padding:0 !important;
        width:100% !important; height:100% !important;
        overflow:hidden !important; background:#101214 !important;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  const FS_REST_URL = 'https://firestore.googleapis.com/v1/projects/funded-journey/databases/(default)/documents/gbcPublic/payoutRegistry';

  const NET_META = {
    T: { name:'TRC20 (TRON)', host:'tronscan.org', token:'USDT', evm:false, exp:h => `https://tronscan.org/#/transaction/${h}` },
    B: { name:'BEP20 (BSC)', host:'bscscan.com', token:'USDT', evm:true, exp:h => `https://bscscan.com/tx/${h}` },
    E: { name:'ERC20 (Ethereum)', host:'etherscan.io', token:'USDT', evm:true, exp:h => `https://etherscan.io/tx/${h}` },
    A: { name:'Arbitrum One', host:'arbiscan.io', token:'USDC', evm:true, exp:h => `https://arbiscan.io/tx/${h}` },
    P: { name:'Polygon', host:'polygonscan.com', token:'USDC', evm:true, exp:h => `https://polygonscan.com/tx/${h}` },
    S: { name:'Base', host:'basescan.org', token:'USDC', evm:true, exp:h => `https://basescan.org/tx/${h}` },
    X: { name:'Bitcoin (BTC)', host:'mempool.space', token:'BTC', evm:false, exp:h => `https://mempool.space/tx/${h}` },
    M: { name:'Bank / Manual', host:'', token:'USD', evm:false, exp:() => '' }
  };

  function hashFull(str){
    let h = 0x811c9dc5;
    const s = 'GBC::FARID_SIDDIQ::2026::' + str;
    for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, '0');
  }
  function decB64(b64){
    const pad = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
    const bin = atob(pad);
    return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
  }
  const esc = v => String(v ?? '—').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  const normId = v => String(v ?? '').trim().toLowerCase();
  const clipTx = (h, a = 10, b = 8) => {
    const s = String(h || '').trim();
    return s.length > a + b + 3 ? `${s.slice(0, a)}...${s.slice(-b)}` : s;
  };
  const fmtMoney = (val, cur = 'USD', signed = false) => {
    const num = Number(val);
    if(!Number.isFinite(num)) return String(val || '—');
    const sym = cur === 'EUR' ? '€' : cur === 'GBP' ? '£' : cur === 'IDR' ? 'Rp ' : '$';
    const abs = Math.abs(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (num < 0 ? '-' : (signed && num > 0 ? '+' : '')) + sym + abs;
  };
  const fmtDate = code => {
    const s = String(code || '');
    if(s.length === 10) return `${s.slice(4,6)}/${s.slice(2,4)}/20${s.slice(0,2)} ${s.slice(6,8)}:${s.slice(8,10)} WIB`;
    if(s.length === 6) return `${s.slice(4,6)}/${s.slice(2,4)}/20${s.slice(0,2)}`;
    return s || '—';
  };

  /* ---------- Auto-Loader QR Generator (Dijamin Muncul di Web & PNG) ---------- */
  let _qrLibPromise = null;
  function loadScriptOnce(src){
    return new Promise(resolve => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve(typeof window.qrcode === 'function');
      s.onerror = () => resolve(false);
      (document.head || document.documentElement).appendChild(s);
    });
  }
  function ensureQrLib(){
    if(typeof window.qrcode === 'function') return Promise.resolve(window.qrcode);
    if(_qrLibPromise) return _qrLibPromise;
    _qrLibPromise = (async () => {
      const urls = [
        'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js',
        'https://unpkg.com/qrcode-generator@1.4.4/qrcode.min.js'
      ];
      for(const u of urls){
        const ok = await loadScriptOnce(u);
        if(ok && typeof window.qrcode === 'function') return window.qrcode;
      }
      return null;
    })();
    return _qrLibPromise;
  }

  function loadCorsImage(src){
    return new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function drawQrMatrixOnCanvas(ctx, qr, ox, oy, drawSize){
    const cnt = qr.getModuleCount();
    const cell = drawSize / cnt;
    ctx.fillStyle = '#101214';
    for(let r = 0; r < cnt; r++){
      const y0 = Math.floor(oy + r * cell);
      const y1 = Math.ceil(oy + (r + 1) * cell);
      for(let c = 0; c < cnt; c++){
        if(!qr.isDark(r, c)) continue;
        const x0 = Math.floor(ox + c * cell);
        const x1 = Math.ceil(ox + (c + 1) * cell);
        ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
      }
    }
  }

  async function buildQrDataUrl(url, size = 220){
    const qrFn = await ensureQrLib();
    if(qrFn){
      try {
        const qr = qrFn(0, 'L');
        qr.addData(String(url));
        qr.make();
        const cv = document.createElement('canvas');
        cv.width = size; cv.height = size;
        const c = cv.getContext('2d');
        c.fillStyle = '#ffffff';
        c.fillRect(0, 0, size, size);
        const pad = Math.round(size * 0.065);
        drawQrMatrixOnCanvas(c, qr, pad, pad, size - pad * 2);
        return cv.toDataURL('image/png');
      } catch(e){}
    }
    return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=2&ecc=L&data=${encodeURIComponent(String(url))}`;
  }

  /* ---------- Parser Firestore REST (1x baca publik) ---------- */
  function fromFsVal(v){
    if(!v || typeof v !== 'object') return null;
    if('stringValue' in v) return v.stringValue;
    if('integerValue' in v) return Number(v.integerValue);
    if('doubleValue' in v) return Number(v.doubleValue);
    if('booleanValue' in v) return !!v.booleanValue;
    if('nullValue' in v) return null;
    if('arrayValue' in v) return (v.arrayValue.values || []).map(fromFsVal);
    if('mapValue' in v){
      const o = {};
      const f = v.mapValue.fields || {};
      Object.keys(f).forEach(k => { o[k] = fromFsVal(f[k]); });
      return o;
    }
    return null;
  }

  async function fetchCloudPayouts(){
    try {
      const res = await fetch(FS_REST_URL, { cache: 'no-store' });
      if(res.ok){
        const j = await res.json();
        const items = fromFsVal(j?.fields?.items);
        if(Array.isArray(items)) return items;
      }
    } catch(e){}
    try {
      const fb = window.firebase;
      if(fb && Array.isArray(fb.apps) && fb.apps.length > 0 && typeof fb.firestore === 'function'){
        const snap = await fb.firestore().collection('gbcPublic').doc('payoutRegistry').get();
        if(snap.exists && Array.isArray(snap.data()?.items)) return snap.data().items;
      }
    } catch(e){}
    try {
      const local = JSON.parse(localStorage.getItem('gbc_payouts_v1') || '[]');
      if(Array.isArray(local)) return local;
    } catch(e){}
    return [];
  }

  function matchAccountItem(rec, accId){
    const q = normId(accId);
    if(!q || q === '—' || q === '-') return false;
    const vals = [normId(rec.accountId), normId(rec.login), normId(rec.accountLabel)].filter(Boolean);
    if(vals.includes(q)) return true;
    const digits = s => (String(s).match(/\d{4,}/g) || []);
    const qDig = new Set(digits(q));
    if(qDig.size){
      for(const rv of vals){
        for(const d of digits(rv)){ if(qDig.has(d)) return true; }
      }
    }
    return false;
  }

  function normalizePayoutItem(r){
    const nm = NET_META[r.net] || NET_META.M;
    const rawTx = String(r.txHash || '').trim();
    const txHash = rawTx && rawTx !== '-' ? (nm.evm && !/^0x/i.test(rawTx) ? '0x' + rawTx : rawTx) : '';
    return {
      id: r.id || '',
      accountId: r.accountId || '',
      login: r.login || r.accountId || '',
      accountLabel: r.accountLabel || r.accountId || '',
      firm: r.firm || '',
      amountNum: Number(r.amount) || 0,
      amount: fmtMoney(Number(r.amount) || 0, 'USD'),
      netCode: r.net || 'M',
      netName: nm.name,
      host: nm.host,
      token: r.token || nm.token,
      txHash,
      explorerUrl: txHash && nm.exp ? nm.exp(txHash) : '',
      date: r.date || '—',
      note: r.note || '',
      ts: Number(r.ts) || 0
    };
  }

  /* ---------- Decode Parameter URL ---------- */
  let data = null, valid = false, sigShown = 'INVALID', dbCheckState = 'pending', dbCheckReason = 'Menunggu pemeriksaan database.';
  if(compact){
    try {
      const parts = compact.split('~');
      const sig = (parts.pop() || '').toLowerCase();
      const body = parts.join('~');
      const expected = hashFull(body).slice(0, 6);
      valid = sig.length === 6 && sig === expected;
      sigShown = sig.toUpperCase() || 'NONE';

      if(parts[0] === 'C' && parts.length >= 11){
        const [, lg, tr, fm, stRaw, eqRaw, tg, wr, ct, dt, cur, pAmt, pCnt, pNet, pTx, pTok] = parts;
        const st = Number(stRaw), eq = Number(eqRaw), prof = eq - st;
        const pct = st ? (prof / st * 100) : 0;
        const tgNum = Number(tg) || 10;
        let po = null, poList = [];
        if(pAmt && Number(pAmt) > 0){
          const nm = NET_META[pNet] || NET_META.M;
          const cleanTx = pTx && pTx !== '-' ? (nm.evm && !/^0x/i.test(pTx) ? '0x' + pTx : pTx) : '';
          po = {
            totalNum: Number(pAmt),
            amount: fmtMoney(Number(pAmt), 'USD'),
            count: Number(pCnt) || 1,
            netName: nm.name,
            host: nm.host,
            token: pTok && pTok !== '-' ? pTok : nm.token,
            txHash: cleanTx,
            explorerUrl: cleanTx && nm.exp ? nm.exp(cleanTx) : ''
          };
          poList = [{
            amountNum: Number(pAmt), amount: po.amount, netName: po.netName, host: po.host,
            token: po.token, txHash: po.txHash, explorerUrl: po.explorerUrl,
            date: fmtDate(dt), note: 'Verified On-Chain', firm: fm, login: lg, ts: Date.now()
          }];
        }
        data = {
          t: 'CERT',
          id: `GBC-${lg.replace(/[^a-z0-9]/gi, '')}-20${dt}`,
          tr, fm, lg, cur: cur || 'USD',
          np: fmtMoney(prof, cur, true),
          sb: fmtMoney(st, cur),
          eq: fmtMoney(eq, cur),
          pct, tgNum,
          rt: `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`,
          tg: `${tg}%`,
          wr: `${wr}%`,
          ct,
          dt: fmtDate(dt),
          gn: prof >= 0 ? 1 : 0,
          po,
          poList,
          cloudSynced: false
        };
      } else if(parts[0] === 'L' && parts.length >= 7){
        const [, tr, totRaw, cntRaw, firmCntRaw, accCntRaw, dt] = parts;
        const tot = Number(totRaw) || 0;
        data = {
          t: 'LIFE',
          id: `GBC-LIFE-20${dt}`,
          tr,
          fm: `${Number(firmCntRaw) || 1} Prop Firms`,
          lg: `${Number(accCntRaw) || 1} Accounts`,
          cur: 'USD',
          dt: fmtDate(dt),
          gn: 1,
          life: {
            totalNum: tot,
            amount: fmtMoney(tot, 'USD'),
            count: Number(cntRaw) || 0,
            firmCount: Number(firmCntRaw) || 1,
            accountCount: Number(accCntRaw) || 1,
            firms: []
          },
          poList: [],
          cloudSynced: false
        };
} else if(parts[0] === 'P' && parts.length >= 14){
        const [, id, lg, tr, sy, sd, vl, netRaw, en, ex, sl, tp, dt, cur, fmRaw] = parts;
        const net = Number(netRaw);
        const fmClean = String(fmRaw || '').trim();
        data = {
          t: 'PNL', id, lg, tr,
          fm: (fmClean && fmClean !== '-') ? fmClean : 'Golden Break Terminal',
          cur: cur || 'USD',
          sy, sd: sd === 'S' ? 'SELL' : 'BUY', vl,
          np: fmtMoney(net, cur, true),
          gn: net >= 0 ? 1 : 0,
          en: en === '-' ? 'Tidak tercatat' : en,
          ex: ex === '-' ? 'Tidak tercatat' : ex,
          sl: sl === '-' ? 'Tidak tercatat' : sl,
          tp: tp === '-' ? 'Tidak tercatat' : tp,
          dt: fmtDate(dt),
          poList: []
        };
      }
    } catch(e){ valid = false; }
  } else if(legacyRaw){
    try {
      const expected = hashFull(legacyRaw);
      valid = legacySig.toLowerCase() === expected;
      sigShown = legacySig.slice(0, 6).toUpperCase() || 'LEGACY';
      data = JSON.parse(decB64(legacyRaw));
      if(data && data.gn == null) data.gn = 1;
      if(data && !data.poList) data.poList = [];
    } catch(e){ valid = false; }
  }

  const checksumValid = valid;
  valid = false;
  const isCert = data && data.t === 'CERT';
  const isLife = data && data.t === 'LIFE';
  const certType = isLife ? 'LIFE' : (isCert ? 'CERT' : 'PNL');
  const progPct = isCert && data?.tgNum > 0 ? Math.min(100, Math.max(0, (data.pct / data.tgNum) * 100)) : 100;

  function getActivePlateText(){
    if(isLife) return 'LIFETIME';
    if(isCert) return data?.po ? 'PAYOUT' : 'ACHIEVEMENT';
    return 'AUDITED';
  }

  function getActiveTheme(){
    if(window.GBC_CERT_ENGINE && typeof window.GBC_CERT_ENGINE.getTheme === 'function'){
      return window.GBC_CERT_ENGINE.getTheme(certType);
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
        display: '"DM Sans","Inter",sans-serif',
        mono: '"JetBrains Mono",ui-monospace,monospace',
        signature: '"Great Vibes","Playfair Display",cursive'
      }
    };
  }

  async function copyText(str){
    try { if(navigator.clipboard?.writeText){ await navigator.clipboard.writeText(str); return true; } } catch(e){}
    try {
      const ta = document.createElement('textarea');
      ta.value = str;
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch(e){ return false; }
  }

  // Embed portable verification metadata in PNG tEXt chunks. The website remains the authority:
  // imported metadata is only a lookup hint; /api/proof-verify rechecks the original proof against Firestore.
  function gbcPngCrc32(bytes){
    let crc=0xffffffff;
    for(let i=0;i<bytes.length;i++){crc^=bytes[i];for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    return (crc^0xffffffff)>>>0;
  }
  function gbcPngChunk(type,data){
    const enc=new TextEncoder(), t=enc.encode(type), out=new Uint8Array(12+data.length);
    const view=new DataView(out.buffer);view.setUint32(0,data.length);
    out.set(t,4);out.set(data,8);view.setUint32(8+data.length,gbcPngCrc32(out.subarray(4,8+data.length)));
    return out;
  }
  async function gbcEmbedProofMetadata(blob){
    const entries={
      GBC_VERIFICATION_URL:location.href,
      GBC_ISSUER:'Golden Break Capital',
      GBC_FORMAT:'GBC-PROOF-METADATA-1',
      GBC_PROOF_TYPE:certType,
      GBC_PROOF_ID:String(data&&data.id||''),
      GBC_CHECKSUM:String(sigShown||''),
      GBC_DATABASE_STATUS:valid?'VERIFIED':'NOT VERIFIED',
      GBC_PROOF_DATA:JSON.stringify(data||{})
    };
    const bytes=new Uint8Array(await blob.arrayBuffer());
    const sig=[137,80,78,71,13,10,26,10];
    if(bytes.length<20||!sig.every((v,i)=>bytes[i]===v))return blob;
    const enc=new TextEncoder(), chunks=[];let offset=8;
    while(offset+12<=bytes.length){
      const len=new DataView(bytes.buffer,bytes.byteOffset+offset,4).getUint32(0);
      const end=offset+12+len;if(end>bytes.length)break;
      const type=new TextDecoder().decode(bytes.subarray(offset+4,offset+8));
      if(type==='IEND')break;
      chunks.push(bytes.slice(offset,end));offset=end;
    }
    const metadata=Object.entries(entries).map(([k,v])=>gbcPngChunk('tEXt',enc.encode(k+'\\0'+String(v))));
    const iend=bytes.slice(offset);
    return new Blob([bytes.slice(0,8),...chunks,...metadata,iend],{type:'image/png'});
  }

  /* ===== HD 3:4 PNG EXPORTER (1200 x 1600) · Terhubung Penuh ke theme/cert-engine.js ===== */
  async function exportProofPng34(){
    try { if(document.fonts && document.fonts.ready) await document.fonts.ready; } catch(e){}
    const qrFn = await ensureQrLib();
    const theme = getActiveTheme();
    const PAL = theme.palette;
    const FNT = theme.fonts;
    const BRD = theme.brand || { monogram: 'GB', name: 'GOLDEN BREAK CAPITAL', registryLabel: 'OFFICIAL VERIFICATION REGISTRY' };

    const W = 1200, H = 1600;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const x = cv.getContext('2d');

    const SERIF = FNT.headline;
    const SANS  = FNT.body;
    const DISP  = FNT.display;
    const MONO  = FNT.mono;
    const SIGN  = FNT.signature;

    const rr = (rx, ry, rw, rh, rad) => {
      const r = Math.min(rad, rw / 2, rh / 2);
      x.beginPath();
      x.moveTo(rx + r, ry);
      x.arcTo(rx + rw, ry, rx + rw, ry + rh, r);
      x.arcTo(rx + rw, ry + rh, rx, ry + rh, r);
      x.arcTo(rx, ry + rh, rx, ry, r);
      x.arcTo(rx, ry, rx + rw, ry, r);
      x.closePath();
    };
    const T = (str, tx, ty, o = {}) => {
      x.save();
      const size = o.size || 24, weight = o.weight || 600, fam = o.family || SANS;
      x.font = `${o.italic ? 'italic ' : ''}${weight} ${size}px ${fam}`;
      let txt = String(str ?? '—');
      if(o.max && x.measureText(txt).width > o.max){
        const scale = Math.max(0.6, o.max / x.measureText(txt).width);
        x.font = `${o.italic ? 'italic ' : ''}${weight} ${Math.round(size * scale)}px ${fam}`;
        if(x.measureText(txt).width > o.max){
          while(txt.length > 3 && x.measureText(txt + '...').width > o.max) txt = txt.slice(0, -1);
          txt += '...';
        }
      }
      x.fillStyle = o.color || PAL.textMain;
      x.textAlign = o.align || 'left';
      x.textBaseline = 'alphabetic';
      x.fillText(txt, tx, ty);
      x.restore();
    };
    const gGold = (x0, y0, x1, y1) => {
      const g = x.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, PAL.goldLight);
      g.addColorStop(0.5, PAL.goldMid);
      g.addColorStop(1, PAL.goldDark);
      return g;
    };

    const drawCenterQr = async (url, cx, topY, boxSize) => {
      const rx = Math.round(cx - boxSize / 2);
      const ry = Math.round(topY);
      const pad = 12;

      x.save();
      x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 18; x.shadowOffsetY = 6;
      rr(rx, ry, boxSize, boxSize, 14);
      x.fillStyle = '#ffffff'; x.fill();
      x.shadowColor = 'transparent';
      x.strokeStyle = PAL.goldMid; x.lineWidth = 2; x.stroke();

      let drawn = false;
      if(qrFn){
        try {
          const qr = qrFn(0, 'L');
          qr.addData(String(url));
          qr.make();
          drawQrMatrixOnCanvas(x, qr, rx + pad, ry + pad, boxSize - pad * 2);
          drawn = true;
        } catch(e){}
      }
      if(!drawn){
        const fallbackUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=1&ecc=L&data=${encodeURIComponent(String(url))}`;
        const img = await loadCorsImage(fallbackUrl);
        if(img){
          try {
            x.imageSmoothingEnabled = false;
            x.drawImage(img, rx + pad, ry + pad, boxSize - pad * 2, boxSize - pad * 2);
            drawn = true;
          } catch(e){}
        }
      }
      if(!drawn){
        T('QR OFFLINE', cx, ry + boxSize / 2 + 6, { size: 15, weight: 700, color: '#101214', align: 'center', family: MONO });
      }
      x.restore();
      return ry + boxSize;
    };

    // 1. Latar & Bingkai Editorial dari theme/cert-engine.js
    if(window.GBC_CERT_ENGINE){
      await window.GBC_CERT_ENGINE.drawCanvasFrame(x, W, H, { type: certType, valid });
    } else {
      x.fillStyle = PAL.bgMid; x.fillRect(0, 0, W, H);
    }

    const P = 84, CW = W - P * 2;

    // 2. Brand Header
    rr(P, 86, 56, 56, 13);
    x.fillStyle = gGold(P, 86, P + 56, 142); x.fill();
    T(BRD.monogram || 'GB', P + 28, 124, { size: 25, weight: 800, color: PAL.bgMid, align: 'center', family: SERIF });
    T(BRD.name || 'GOLDEN BREAK CAPITAL', P + 72, 110, { size: 21, weight: 700, color: PAL.goldLight, family: DISP });
    T(BRD.registryLabel || 'OFFICIAL VERIFICATION REGISTRY', P + 72, 134, { size: 13.5, weight: 600, color: PAL.textFaint, family: MONO });

    const stTxt = valid ? `VERIFIED · 0x${sigShown}` : 'INVALID RECORD';
    const stW = 280, stX = W - P - stW, stY = 92;
    rr(stX, stY, stW, 44, 99);
    x.fillStyle = valid ? 'rgba(52,211,153,.11)' : 'rgba(239,98,112,.14)'; x.fill();
    x.strokeStyle = valid ? 'rgba(52,211,153,.38)' : 'rgba(239,98,112,.48)'; x.lineWidth = 1.3; x.stroke();
    x.beginPath(); x.arc(stX + 24, stY + 22, 5.2, 0, Math.PI * 2);
    x.fillStyle = valid ? PAL.positive : PAL.negative; x.fill();
    T(stTxt, stX + stW - 20, stY + 28, { size: 14.5, weight: 700, color: valid ? PAL.positive : PAL.negative, align: 'right', family: MONO });

    x.strokeStyle = PAL.border; x.lineWidth = 1.1;
    x.beginPath(); x.moveTo(P, 168); x.lineTo(W - P, 168); x.stroke();

    // 3. Judul Sertifikat + Piala Akrilik / PNG
    const h1 = isLife
      ? 'Certificate of Lifetime Rewards'
      : (isCert ? (data.po ? 'Certificate of Achievement & Payout' : 'Certificate of Target Achievement') : 'Verified Trade Performance Proof');
    const eyebrow = isLife
      ? 'ALL-TIME CUMULATIVE PAYOUT CREDENTIAL'
      : (isCert ? 'OFFICIAL PERFORMANCE CREDENTIAL' : 'AUDITED EXECUTION RECORD');
    T(eyebrow, P, 214, { size: 13.5, weight: 700, color: PAL.goldMid, family: MONO, max: CW - 186 });
    T(h1, P, 268, { size: 44, weight: 700, color: PAL.goldLight, family: SERIF, max: CW - 186 });
    T(isLife ? 'AWARDED TO' : (isCert ? 'PRESENTED TO' : 'RECORDED EXECUTION'), P, 314, { size: 12.5, weight: 700, color: PAL.textFaint, family: MONO });
    T(isCert || isLife ? data.tr : `${data.sy} · ${data.sd}`, P, 366, { size: 43, weight: 700, color: PAL.textMain, family: SANS, max: CW - 186 });
    const subM = isLife
      ? `${data.life.count} Verified Payouts  ·  ${data.life.accountCount} Accounts  ·  ${data.life.firmCount} Prop Firms`
      : `${data.fm}  ·  Account #${data.lg}`;
    T(subM, P, 402, { size: 17.5, weight: 500, color: PAL.textMuted, family: MONO, max: CW - 186 });

    if(window.GBC_CERT_ENGINE){
      await window.GBC_CERT_ENGINE.drawEmblem(x, {
        cx: W - P - 78,
        cy: 300,
        w: 156,
        h: 198,
        type: certType,
        plateText: getActivePlateText()
      });
    }

    const sigTop = 1230;
    let curY = 438;

    // 4. Konten Utama (LIFE vs CERT/PNL)
    if(isLife){
      const heroH = 190;
      rr(P, curY, CW, heroH, 18);
      const pbg = x.createLinearGradient(P, curY, P + CW, curY + heroH);
      pbg.addColorStop(0, PAL.surface); pbg.addColorStop(1, PAL.surfaceAlt);
      x.fillStyle = pbg; x.fill();
      x.strokeStyle = 'rgba(52,211,153,.36)'; x.lineWidth = 1.5; x.stroke();
      T('LIFETIME ALL-TIME REWARD (ALL PROP FIRMS)', P + 28, curY + 42, { size: 13.5, weight: 700, color: PAL.positive, family: MONO });
      T(data.life.amount, P + 28, curY + 118, { size: 64, weight: 700, color: PAL.positive, family: MONO, max: CW - 56 });
      T(`${data.life.count}× Verified Payouts across ${data.life.firmCount} Prop Firms & ${data.life.accountCount} Trading Accounts`, P + 28, curY + 162, {
        size: 16.5, weight: 500, color: PAL.textMuted, family: MONO, max: CW - 56
      });
      curY += heroH + 26;

      T('VERIFIED ON-CHAIN PAYOUT LEDGER', P, curY + 10, { size: 13.5, weight: 700, color: PAL.goldMid, family: MONO });
      T('Scan QR di bawah untuk daftar penuh & link Explorer', W - P, curY + 10, { size: 13, weight: 500, color: PAL.textFaint, align: 'right', family: MONO });

      const listY = curY + 26;
      const showItems = (data.poList || []).slice(0, 5);
      const moreCnt = Math.max(0, (data.poList || []).length - showItems.length);
      const boxH = Math.min(486, sigTop - listY - 28);
      rr(P, listY, CW, boxH, 16);
      x.fillStyle = PAL.surfaceAlt; x.fill();
      x.strokeStyle = PAL.borderSoft; x.lineWidth = 1.2; x.stroke();

      if(showItems.length){
        const totalRows = showItems.length + (moreCnt > 0 ? 1 : 0);
        const rh = boxH / totalRows;
        showItems.forEach((it, idx) => {
          const ry0 = listY + idx * rh;
          if(idx > 0){
            x.strokeStyle = PAL.borderSoft; x.lineWidth = 1;
            x.beginPath(); x.moveTo(P + 20, ry0); x.lineTo(W - P - 20, ry0); x.stroke();
          }
          const title = `${it.firm || 'Prop Firm'} · #${it.login || it.accountId}`;
          T(title, P + 24, ry0 + rh * 0.42, { size: 18, weight: 700, color: PAL.textMain, max: CW * 0.56 });
          const txTxt = it.txHash ? `${it.netName} · ${clipTx(it.txHash, 10, 8)}` : `${it.netName} · ${it.date}`;
          T(txTxt, P + 24, ry0 + rh * 0.76, { size: 15, weight: 500, color: PAL.positive, family: MONO, max: CW * 0.62 });
          T(`+${it.amount}`, W - P - 24, ry0 + rh * 0.44, { size: 22, weight: 700, color: PAL.positive, align: 'right', family: MONO });
          T(`${it.date} · ${it.token}`, W - P - 24, ry0 + rh * 0.76, { size: 13.5, weight: 500, color: PAL.textFaint, align: 'right', family: MONO });
        });
        if(moreCnt > 0){
          const ry0 = listY + showItems.length * rh;
          x.strokeStyle = PAL.borderSoft; x.lineWidth = 1;
          x.beginPath(); x.moveTo(P + 20, ry0); x.lineTo(W - P - 20, ry0); x.stroke();
          T(`+ ${moreCnt} transaksi payout lainnya — Scan QR di bawah untuk melihat seluruh TX Hash`, W / 2, ry0 + rh * 0.58, {
            size: 14.5, weight: 600, color: PAL.goldLight, align: 'center', family: MONO
          });
        }
      } else {
        T('Scan QR di bawah untuk memuat daftar transaksi on-chain terbaru.', W / 2, listY + boxH / 2 + 6, {
          size: 16.5, weight: 500, color: PAL.textMuted, align: 'center'
        });
      }
    } else {
      if(data.po){
        const hasTx = (data.poList && data.poList.some(it => it.txHash)) || !!data.po.txHash;
        const poH = hasTx ? 216 : 134;
        rr(P, curY, CW, poH, 18);
        const pbg = x.createLinearGradient(P, curY, P + CW, curY + poH);
        pbg.addColorStop(0, PAL.surface); pbg.addColorStop(1, PAL.surfaceAlt);
        x.fillStyle = pbg; x.fill();
        x.strokeStyle = 'rgba(52,211,153,.34)'; x.lineWidth = 1.4; x.stroke();

        T('ACCOUNT ALL-TIME REWARD (ON-CHAIN VERIFIED)', P + 26, curY + 38, { size: 13, weight: 700, color: PAL.positive, family: MONO });
        T(data.po.amount, P + 26, curY + 96, { size: 48, weight: 700, color: PAL.positive, family: MONO, max: CW * 0.52 });

        const pillW = 248, pillX = P + CW - 26 - pillW;
        rr(pillX, curY + 22, pillW, 38, 99);
        x.fillStyle = 'rgba(52,211,153,.10)'; x.fill();
        x.strokeStyle = 'rgba(52,211,153,.34)'; x.lineWidth = 1.2; x.stroke();
        x.beginPath(); x.arc(pillX + 22, curY + 41, 4.8, 0, Math.PI * 2); x.fillStyle = PAL.positive; x.fill();
        T(data.po.explorerUrl ? 'ON-CHAIN SETTLED' : 'PAYOUT RECORDED', pillX + pillW - 18, curY + 47, { size: 13, weight: 700, color: PAL.positive, align: 'right', family: MONO });
        T(`${data.po.count}× Payout · ${data.po.netName} (${data.po.token})`, P + CW - 26, curY + 92, { size: 16, weight: 600, color: PAL.textMuted, align: 'right', family: MONO, max: CW * 0.48 });

        if(hasTx){
          const txY = curY + 124;
          rr(P + 24, txY, CW - 48, 66, 12);
          x.fillStyle = PAL.bgMid; x.fill();
          x.strokeStyle = PAL.borderSoft; x.lineWidth = 1.2; x.stroke();
          const firstTx = (data.poList?.[0]?.txHash) || data.po.txHash || '';
          const moreTx = Math.max(0, (data.poList?.length || data.po.count || 1) - 1);
          T('LATEST TX', P + 42, txY + 40, { size: 12.5, weight: 700, color: PAL.textFaint, family: MONO });
          T(clipTx(firstTx, 13, 10), P + 148, txY + 41, { size: 20.5, weight: 600, color: PAL.positive, family: MONO, max: CW - 440 });
          const rightTx = moreTx > 0 ? `+${moreTx} TX lain · Scan QR` : (data.po.host ? `↗ ${data.po.host}` : 'Verified');
          T(rightTx, P + CW - 42, txY + 40, { size: 14, weight: 600, color: moreTx > 0 ? PAL.goldLight : PAL.textMuted, align: 'right', family: MONO });
        }
        curY += poH + 22;
      }

      const kpiH = data.po ? 136 : 162, kpiGap = 18, kpiW = (CW - kpiGap * 2) / 3;
      const kpis = isCert ? [
        ['NET PROFIT', data.np, `Start ${data.sb}`, data.gn ? PAL.positive : PAL.negative, false],
        ['ACHIEVED RETURN', data.rt, `Target ${data.tg} passed`, PAL.goldLight, true],
        ['WIN RATE', data.wr, `${data.ct} closed trades`, PAL.textMain, false]
      ] : [
        ['NET P/L', data.np, `${data.sy} · ${data.sd}`, data.gn ? PAL.positive : PAL.negative, false],
        ['ENTRY → EXIT', `${data.en} → ${data.ex}`, `Volume ${data.vl} lot`, PAL.goldLight, false],
        ['RISK LEVELS', `SL ${data.sl}`, `TP ${data.tp}`, PAL.textMain, false]
      ];
      kpis.forEach(([lbl, val, sub, col, showBar], i) => {
        const kx = P + i * (kpiW + kpiGap);
        rr(kx, curY, kpiW, kpiH, 16);
        x.fillStyle = PAL.surface; x.fill();
        x.strokeStyle = PAL.borderSoft; x.lineWidth = 1.2; x.stroke();
        rr(kx + 22, curY + 1, kpiW - 44, 3, 2); x.fillStyle = col; x.fill();
        T(lbl, kx + 22, curY + 34, { size: 12.5, weight: 700, color: PAL.textMuted, family: MONO, max: kpiW - 44 });
        T(val, kx + 22, curY + (data.po ? 82 : 94), { size: 30, weight: 700, color: col, family: MONO, max: kpiW - 44 });
        if(showBar){
          const by = curY + (data.po ? 95 : 112);
          rr(kx + 22, by, kpiW - 44, 5.5, 4); x.fillStyle = PAL.borderSoft; x.fill();
          rr(kx + 22, by, Math.max(14, (kpiW - 44) * (progPct / 100)), 5.5, 4); x.fillStyle = PAL.positive; x.fill();
          T(sub, kx + 22, by + 24, { size: 13.5, weight: 500, color: PAL.textFaint, max: kpiW - 44 });
        } else {
          T(sub, kx + 22, curY + (data.po ? 114 : 134), { size: 14, weight: 500, color: PAL.textFaint, max: kpiW - 44 });
        }
      });
      curY += kpiH + 30;

      const rows = isCert ? [
        ['Account Holder', data.tr],
        ['Prop Firm / Broker', data.fm],
        ['Account Login', `#${data.lg}`],
        ['Starting Balance', data.sb],
        ['Verified Equity', data.eq],
        ['Execution', `${data.ct} trades · ${data.wr} WR`]
      ] : [
        ['Account Holder', data.tr],
        ['Account Login', `#${data.lg}`],
        ['Instrument', `${data.sy} · ${data.sd}`],
        ['Volume', `${data.vl} lot`],
        ['Entry / Exit', `${data.en} / ${data.ex}`],
        ['SL / TP', `${data.sl} / ${data.tp}`]
      ];
      T(isCert ? 'AUDITED ACCOUNT SPECIFICATIONS' : 'EXECUTION & AUDIT DETAILS', P, curY, { size: 13, weight: 700, color: PAL.goldMid, family: MONO });
      T(`Issued ${data.dt}`, W - P, curY, { size: 13.5, weight: 500, color: PAL.textFaint, align: 'right', family: MONO });

      const ledY = curY + 16;
      const ledH = Math.min(340, Math.max(226, sigTop - ledY - 28));
      rr(P, ledY, CW, ledH, 16);
      x.fillStyle = PAL.surfaceAlt; x.fill();
      x.strokeStyle = PAL.borderSoft; x.lineWidth = 1.2; x.stroke();

      const rowCnt = Math.ceil(rows.length / 2), cellW = CW / 2, cellH = ledH / rowCnt;
      x.strokeStyle = PAL.borderSoft; x.lineWidth = 1;
      x.beginPath(); x.moveTo(P + cellW, ledY + 14); x.lineTo(P + cellW, ledY + ledH - 14); x.stroke();
      for(let r = 1; r < rowCnt; r++){
        x.beginPath(); x.moveTo(P + 16, ledY + r * cellH); x.lineTo(P + CW - 16, ledY + r * cellH); x.stroke();
      }
      rows.forEach(([k, v], i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const rx0 = P + col * cellW, ry0 = ledY + row * cellH;
        T(k, rx0 + 22, ry0 + cellH * 0.39, { size: 14, weight: 500, color: PAL.textMuted, max: cellW - 44 });
        T(v, rx0 + 22, ry0 + cellH * 0.76, { size: 19.5, weight: 700, color: PAL.textMain, family: MONO, max: cellW - 44 });
      });
    }

    // 5. FOOTER 3 KOLOM: KIRI (TTD CEO) · TENGAH (QR CODE) · KANAN (DETAIL CERT/AKUN)
    x.strokeStyle = PAL.border; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(P, sigTop); x.lineTo(W - P, sigTop); x.stroke();

    T('Farid Siddiq', P + 4, sigTop + 102, { size: 56, weight: 400, color: PAL.goldLight, family: SIGN, max: 320 });
    const sigL = x.createLinearGradient(P, 0, P + 310, 0);
    sigL.addColorStop(0, PAL.goldMid); sigL.addColorStop(1, 'rgba(197,164,109,0)');
    x.strokeStyle = sigL; x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(P, sigTop + 120); x.lineTo(P + 310, sigTop + 120); x.stroke();
    T('FARID SIDDIQ', P, sigTop + 150, { size: 15.5, weight: 700, color: PAL.goldMid, family: DISP });
    T('CEO · Golden Break Capital', P, sigTop + 174, { size: 14, weight: 500, color: PAL.textMuted });

    const qrEnd = await drawCenterQr(location.href, W / 2, sigTop + 22, 178);
    T('SCAN TO VERIFY', W / 2, qrEnd + 22, { size: 12, weight: 700, color: PAL.goldMid, align: 'center', family: MONO });

    const regW = 368, regH = 166, regX = W - P - regW, regY = sigTop + 26;
    rr(regX, regY, regW, regH, 14);
    x.fillStyle = PAL.surface; x.fill();
    x.strokeStyle = PAL.border; x.lineWidth = 1.2; x.stroke();
    [
      ['STATUS', valid ? 'VERIFIED' : (dbCheckState === 'pending' ? 'CHECKING' : 'NOT VERIFIED'), valid ? PAL.positive : PAL.negative],
      [isLife ? 'PROOF ID' : (isCert ? 'CERT ID' : 'TICKET'), isCert || isLife ? data.id : '#' + data.id, PAL.textMain],
      [isLife ? 'SCOPE' : 'ACCOUNT', isLife ? `${data.life.firmCount} Firms` : `#${data.lg}`, PAL.textMain],
      ['ISSUED', data.dt, PAL.textMain],
      ['CHECKSUM', `0x${sigShown}`, PAL.goldLight]
    ].forEach(([rk, rv, rc], idx) => {
      const yy = regY + 32 + idx * 29;
      T(rk, regX + 18, yy, { size: 12.5, weight: 600, color: PAL.textFaint, family: MONO });
      T(rv, regX + regW - 18, yy, { size: 13.5, weight: 700, color: rc, align: 'right', family: MONO, max: regW - 122 });
    });

    T('Golden Break Capital · Official Verification Proof · funded-journey-nu.vercel.app', W / 2, 1516, {
      size: 12.5, weight: 500, color: PAL.textFaint, align: 'center', family: MONO
    });

    const fname = `GBC-Proof-${String(data.id || 'Record').replace(/[^a-z0-9_-]/gi, '')}-3x4.png`;
    return new Promise(resolve => {
      if(cv.toBlob){
        cv.toBlob(async rawBlob => {
          if(!rawBlob){ resolve(false); return; }
          try{
            const blob=await gbcEmbedProofMetadata(rawBlob);
            const url=URL.createObjectURL(blob);
            const a=document.createElement('a');a.href=url;a.download=fname;
            document.body.appendChild(a);a.click();a.remove();
            setTimeout(()=>URL.revokeObjectURL(url),5000);resolve(true);
          }catch(err){console.warn('[GBC proof metadata]',err);resolve(false);}
        },'image/png');
      } else {
        const a=document.createElement('a');
        a.href=cv.toDataURL('image/png');a.download=fname;
        document.body.appendChild(a);a.click();a.remove();resolve(true);
      }
    });
  }

  /* ===== SHADOW DOM CSS (Editorial Quiet Luxury · Sinkron dengan theme/cert-config.js) ===== */
  const SHADOW_CSS = `
    :host {
      position: fixed; inset: 0; z-index: 2147483640;
      display: block; overflow-y: auto; overflow-x: hidden;
      -webkit-overflow-scrolling: touch;
      background:
        radial-gradient(680px 360px at 50% -8%, rgba(197,164,109,.10), transparent 68%),
        var(--cert-bg-mid, #101214);
      color: var(--cert-text, #F2EFE8);
      font-family: var(--cert-fb, "DM Sans", "Inter", system-ui, sans-serif);
      font-size: 13px; line-height: 1.48;
      -webkit-font-smoothing: antialiased;
    }
    *, *::before, *::after { box-sizing: border-box; }

    .nav {
      position: sticky; top: 0; z-index: 10;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: max(10px, env(safe-area-inset-top)) clamp(14px, 3vw, 28px) 10px;
      background: rgba(16, 18, 20, .90);
      backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
      border-bottom: 1px solid rgba(242, 239, 232, .08);
    }
    .nav-l { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .mark {
      width: 30px; height: 30px; border-radius: 8px; flex: none;
      background: linear-gradient(145deg, var(--cert-gold-light, #EFE2BC), var(--cert-gold-dark, #8C6B32));
      color: var(--cert-bg-mid, #101214); font: 700 13px/1 var(--cert-fh, "Playfair Display", serif);
      display: grid; place-items: center;
    }
    .nav-t { min-width: 0; }
    .nav-t b { display: block; font: 700 11.5px/1.25 var(--cert-fb, sans-serif); letter-spacing: .12em; color: var(--cert-gold-light, #EFE2BC); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .nav-t small { display: block; font-size: 10.5px; color: var(--cert-muted, #A5A7A8); }
    .nav-btn {
      min-height: 34px; padding: 0 12px; border-radius: 8px; cursor: pointer; flex: none;
      border: 1px solid rgba(242, 239, 232, .14); background: rgba(242, 239, 232, .04);
      color: var(--cert-text, #F2EFE8); font: 600 12px/1 inherit; transition: border-color .15s, color .15s;
    }
    .nav-btn:hover { border-color: var(--cert-gold, #C5A46D); color: var(--cert-gold-light, #EFE2BC); }

    .shell {
      width: 100%; max-width: 520px; margin: 0 auto;
      padding: 20px 14px calc(44px + env(safe-area-inset-bottom, 0px));
      display: flex; flex-direction: column; gap: 12px;
    }

    .card {
      position: relative; width: 100%; border-radius: 16px;
      border: 1px solid rgba(197, 164, 109, .38);
      background: linear-gradient(170deg, var(--cert-bg-top, #161A1E) 0%, var(--cert-bg-mid, #101214) 55%, var(--cert-bg-bot, #0C0E10) 100%);
      box-shadow: 0 24px 64px rgba(0, 0, 0, .58), inset 0 1px 0 rgba(242, 239, 232, .05);
      overflow: hidden;
    }
    .card.bad { border-color: rgba(239, 98, 112, .55); }
    .topline { height: 2.5px; background: linear-gradient(90deg, var(--cert-gold-dark, #8C6B32), var(--cert-gold-light, #EFE2BC) 50%, var(--cert-gold-dark, #8C6B32)); }
    .card.bad .topline { background: linear-gradient(90deg, #9f1239, var(--cert-neg, #EF6270) 50%, #9f1239); }

    .inner {
      margin: 8px; padding: 18px 18px 16px; border-radius: 10px;
      border: 1px solid var(--cert-border, rgba(197, 164, 109, .22));
      display: flex; flex-direction: column; gap: 15px;
    }

    .head {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding-bottom: 11px; border-bottom: 1px solid rgba(242, 239, 232, .08);
    }
    .issuer { font: 700 9.5px/1.2 var(--cert-fm, monospace); letter-spacing: .14em; color: var(--cert-gold, #C5A46D); text-transform: uppercase; }
    .badge {
      display: inline-flex; align-items: center; gap: 6px; flex: none;
      padding: 3.5px 9px; border-radius: 999px;
      font: 700 10px/1.2 var(--cert-fm, monospace); letter-spacing: .05em;
      background: rgba(52, 211, 153, .11); color: var(--cert-pos, #34D399); border: 1px solid rgba(52, 211, 153, .34);
    }
    .badge i { width: 6px; height: 6px; border-radius: 50%; background: var(--cert-pos, #34D399); }
    .badge.bad { background: rgba(239, 98, 112, .12); color: var(--cert-neg, #EF6270); border-color: rgba(239, 98, 112, .40); }
    .badge.bad i { background: var(--cert-neg, #EF6270); }
    .badge.checking { background: rgba(197,164,109,.10); color: var(--cert-gold-light, #EFE2BC); border-color: rgba(197,164,109,.34); }
    .badge.checking i { background: var(--cert-gold, #C5A46D); }

    .hero { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
    .hero-l { min-width: 0; flex: 1 1 auto; }
    .h1 { margin: 0; font: 700 22px/1.18 var(--cert-fh, "Playfair Display", Georgia, serif); color: var(--cert-gold-light, #EFE2BC); }
    .for { margin: 8px 0 2px; font: 700 9.5px/1.2 var(--cert-fm, monospace); letter-spacing: .12em; text-transform: uppercase; color: var(--cert-faint, #74787D); }
    .name { margin: 0; font: 700 21px/1.2 var(--cert-fb, sans-serif); color: var(--cert-text, #F2EFE8); letter-spacing: -.015em; overflow-wrap: anywhere; }
    .submeta { margin-top: 5px; font: 500 11.5px/1.35 var(--cert-fm, monospace); color: var(--cert-muted, #A5A7A8); overflow-wrap: anywhere; }

    .emblem-slot {
      width: 78px; height: 98px; flex: none;
      display: grid; place-items: center;
    }
    .emblem-img {
      width: 100%; height: 100%; object-fit: contain; display: block;
      filter: drop-shadow(0 8px 16px rgba(0, 0, 0, .52));
    }

    .payout {
      display: flex; flex-direction: column; gap: 10px;
      padding: 13px 14px; border-radius: 11px;
      border: 1px solid rgba(52, 211, 153, .30);
      background: linear-gradient(165deg, var(--cert-surface, #1C2024), #131619);
    }
    .pay-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
    .pay-amt small { display: block; font: 700 9px/1.2 var(--cert-fm, monospace); letter-spacing: .12em; color: var(--cert-pos, #34D399); text-transform: uppercase; }
    .pay-amt strong {
      display: block; margin-top: 3px;
      font: 700 26px/1.1 var(--cert-fm, monospace); font-variant-numeric: tabular-nums;
      color: var(--cert-pos, #34D399); letter-spacing: -.02em;
    }
    .pay-meta { text-align: right; }
    .pay-net {
      display: inline-block; padding: 3px 8px; border-radius: 6px;
      font: 700 10px/1.2 var(--cert-fm, monospace);
      background: rgba(52, 211, 153, .10); color: var(--cert-pos, #34D399); border: 1px solid rgba(52, 211, 153, .28);
    }
    .pay-sub { display: block; margin-top: 4px; font: 500 10.5px/1.2 var(--cert-fm, monospace); color: var(--cert-muted, #A5A7A8); }

    .firms { display: flex; flex-wrap: wrap; gap: 6px; }
    .fchip {
      padding: 4px 8px; border-radius: 7px; font: 600 10.5px var(--cert-fm, monospace);
      background: rgba(242, 239, 232, .04); border: 1px solid rgba(242, 239, 232, .09); color: var(--cert-text, #F2EFE8);
    }
    .fchip b { color: var(--cert-pos, #34D399); }

    .cd-btn {
      width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding: 9px 11px; border-radius: 8px; cursor: pointer;
      border: 1px solid rgba(242, 239, 232, .10); background: var(--cert-bg-mid, #101214);
      color: var(--cert-text, #F2EFE8); font: 600 11.5px/1.2 inherit;
      transition: border-color .15s, background .15s, color .15s;
    }
    .cd-btn:hover { border-color: var(--cert-gold, #C5A46D); color: var(--cert-gold-light, #EFE2BC); }
    .cd-btn-l { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .cd-pill {
      padding: 2px 7px; border-radius: 999px; font: 700 10px var(--cert-fm, monospace);
      background: rgba(52, 211, 153, .12); color: var(--cert-pos, #34D399);
    }
    .cd-chev { font: 700 15px/1 var(--cert-fm, monospace); color: var(--cert-gold, #C5A46D); transition: transform .18s ease; }
    .cd-btn[aria-expanded="true"] .cd-chev { transform: rotate(90deg); }

    .tx-list { display: flex; flex-direction: column; gap: 7px; margin-top: 2px; }
    .tx-list[hidden] { display: none; }
    .tx-card {
      display: flex; flex-direction: column; gap: 6px;
      padding: 9px 11px; border-radius: 9px;
      background: var(--cert-bg-mid, #101214); border: 1px solid rgba(242, 239, 232, .08);
    }
    .tx-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .tx-meta { font: 600 11px/1.3 inherit; color: var(--cert-text, #F2EFE8); min-width: 0; overflow-wrap: anywhere; }
    .tx-meta small { color: var(--cert-faint, #74787D); font-weight: 500; margin-left: 5px; font-family: var(--cert-fm, monospace); font-size: 10px; }
    .tx-amt { font: 700 13px/1 var(--cert-fm, monospace); color: var(--cert-pos, #34D399); flex: none; }
    .tx-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; }
    .tx-l { display: flex; align-items: center; gap: 7px; min-width: 0; flex: 1 1 auto; }
    .tx-nettag {
      flex: none; padding: 2px 6px; border-radius: 5px;
      font: 700 9px/1.1 var(--cert-fm, monospace);
      background: rgba(242, 239, 232, .06); color: var(--cert-muted, #A5A7A8);
    }
    .tx-link {
      display: inline-flex; align-items: center; gap: 5px; min-width: 0;
      font: 600 11.5px/1.3 var(--cert-fm, monospace); color: var(--cert-pos, #34D399); text-decoration: none;
    }
    .tx-link span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .tx-link:hover { color: var(--cert-gold-light, #EFE2BC); text-decoration: underline; }
    .tx-link svg { width: 11px; height: 11px; flex: none; opacity: .85; }
    .tx-plain { font: 600 11.5px/1.3 var(--cert-fm, monospace); color: var(--cert-muted, #A5A7A8); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .tx-cp {
      width: 26px; height: 26px; padding: 0; flex: none; border-radius: 6px;
      border: 1px solid rgba(242, 239, 232, .12); background: rgba(242, 239, 232, .04);
      color: var(--cert-muted, #A5A7A8); display: grid; place-items: center; cursor: pointer;
    }
    .tx-cp:hover { border-color: var(--cert-gold, #C5A46D); color: var(--cert-gold-light, #EFE2BC); }
    .tx-cp.ok { border-color: rgba(52, 211, 153, .5); color: var(--cert-pos, #34D399); background: rgba(52, 211, 153, .12); }
    .tx-cp svg { width: 13px; height: 13px; display: block; }

    .kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    .kpi {
      position: relative; padding: 11px 10px 9px; border-radius: 10px;
      background: var(--cert-surface, #1C2024); border: 1px solid rgba(242, 239, 232, .08); min-width: 0;
    }
    .kpi::before { content: ""; position: absolute; left: 10px; right: 10px; top: 0; height: 2px; border-radius: 0 0 2px 2px; background: var(--ka, var(--cert-gold, #C5A46D)); }
    .kpi small { display: block; font: 700 8.5px/1.2 var(--cert-fm, monospace); letter-spacing: .09em; color: var(--cert-muted, #A5A7A8); text-transform: uppercase; }
    .kpi strong { display: block; margin-top: 5px; font: 700 15px/1.15 var(--cert-fm, monospace); font-variant-numeric: tabular-nums; color: var(--ka, var(--cert-text, #F2EFE8)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .kpi span { display: block; margin-top: 3px; font-size: 9.5px; color: var(--cert-faint, #74787D); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .prog { height: 3.5px; border-radius: 99px; background: rgba(242, 239, 232, .10); overflow: hidden; margin-top: 5px; }
    .prog i { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, var(--cert-pos, #34D399), var(--cert-gold-light, #EFE2BC)); }

    .specs {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
      border: 1px solid rgba(242, 239, 232, .08); border-radius: 10px;
      background: #14171B; overflow: hidden;
    }
    .srow { padding: 8px 11px; border-bottom: 1px solid rgba(242, 239, 232, .06); min-width: 0; }
    .srow:nth-child(odd) { border-right: 1px solid rgba(242, 239, 232, .06); }
    .srow:nth-last-child(-n+2) { border-bottom: 0; }
    .srow small { display: block; font-size: 9.5px; color: var(--cert-muted, #A5A7A8); }
    .srow b { display: block; margin-top: 2px; font: 600 11.5px/1.3 var(--cert-fm, monospace); font-variant-numeric: tabular-nums; color: var(--cert-text, #F2EFE8); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    /* Footer 3 Kolom: TTD CEO (kiri) · QR (tengah) · Detail Cert (kanan) */
    .auth {
      display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      align-items: end; gap: 10px;
      padding-top: 12px; border-top: 1px solid var(--cert-border, rgba(197, 164, 109, .22));
    }
    .sign { min-width: 0; }
    .calli { font: 400 28px/1.05 "Great Vibes", var(--cert-fh, serif), cursive; color: var(--cert-gold-light, #EFE2BC); white-space: nowrap; }
    .sline { width: 124px; max-width: 100%; height: 1px; margin: 2px 0 5px; background: linear-gradient(90deg, var(--cert-gold, #C5A46D), transparent); }
    .sign b { display: block; font: 700 9.5px/1.2 var(--cert-fb, sans-serif); letter-spacing: .12em; color: var(--cert-gold, #C5A46D); }
    .sign span { display: block; font-size: 9px; color: var(--cert-faint, #74787D); margin-top: 1px; }

    .qr-mid { display: flex; flex-direction: column; align-items: center; gap: 4px; flex: none; }
    .qr-box {
      width: 68px; height: 68px; padding: 4px; border-radius: 8px;
      background: #ffffff; border: 1.5px solid var(--cert-gold, #C5A46D);
      box-shadow: 0 6px 16px rgba(0, 0, 0, .42);
      display: grid; place-items: center; overflow: hidden;
    }
    .qr-img { width: 100%; height: 100%; display: block; image-rendering: pixelated; }
    .qr-mid span {
      font: 700 7.5px/1 var(--cert-fm, monospace); letter-spacing: .1em;
      color: var(--cert-gold, #C5A46D); text-transform: uppercase;
    }

    .reg { text-align: right; font: 500 9px/1.55 var(--cert-fm, monospace); color: var(--cert-faint, #74787D); min-width: 0; }
    .reg div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .reg b { color: var(--cert-text, #F2EFE8); font-weight: 600; }

    .actions { display: grid; grid-template-columns: 1.5fr 1fr; gap: 8px; }
    .btn {
      min-height: 44px; padding: 0 14px; border-radius: 10px; cursor: pointer;
      border: 1px solid rgba(197, 164, 109, .38); background: rgba(197, 164, 109, .08);
      color: var(--cert-gold-light, #EFE2BC); font: 600 12.5px/1 inherit;
      display: inline-flex; align-items: center; justify-content: center; gap: 7px;
      transition: filter .15s, background .15s;
    }
    .btn:hover { background: rgba(197, 164, 109, .16); }
    .btn:disabled { opacity: .6; cursor: wait; }
    .btn.pri { background: linear-gradient(135deg, var(--cert-gold-light, #EFE2BC), var(--cert-gold, #C5A46D)); color: var(--cert-bg-mid, #101214); border: 0; font-weight: 700; }
    .btn.pri:hover { filter: brightness(1.06); }
    .btn svg { width: 15px; height: 15px; flex: none; }

    .legal { margin: 0; text-align: center; font-size: 10.5px; color: var(--cert-faint, #74787D); line-height: 1.5; }

    @media (max-width: 440px) {
      .inner { margin: 6px; padding: 14px 13px; gap: 12px; }
      .h1 { font-size: 19px; }
      .name { font-size: 18px; }
      .emblem-slot { width: 62px; height: 78px; }
      .kpi strong { font-size: 13.5px; }
      .pay-meta { text-align: left; }
      .specs { grid-template-columns: 1fr; }
      .srow { border-right: 0 !important; border-bottom: 1px solid rgba(242, 239, 232, .06) !important; }
      .srow:last-child { border-bottom: 0 !important; }
      .auth { grid-template-columns: minmax(0, 1fr) auto; align-items: center; }
      .reg {
        grid-column: 1 / -1; text-align: left;
        display: flex; flex-wrap: wrap; gap: 4px 12px;
        padding-top: 8px; border-top: 1px dashed rgba(242, 239, 232, .10);
      }
      .actions { grid-template-columns: 1fr; }
    }
  `;

  const icClip = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
  const icOk = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
  const icExt = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
  const icDown = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;

  let cachedQrSrc = '';
  let cachedEmblemSrc = '';
  let cachedEmblemKey = '';

  async function renderLiveQr(sr){
    const img = sr.getElementById('gpMidQr');
    if(!img) return;
    if(!cachedQrSrc) cachedQrSrc = await buildQrDataUrl(location.href, 220);
    if(img.src !== cachedQrSrc) img.src = cachedQrSrc;
  }

  async function renderLiveEmblem(sr){
    const img = sr.getElementById('gpHeroEmblem');
    if(!img || !window.GBC_CERT_ENGINE) return;
    try { if(document.fonts && document.fonts.ready) await document.fonts.ready; } catch(e){}
    const plateText = getActivePlateText();
    const key = `${certType}:${plateText}`;
    if(!cachedEmblemSrc || cachedEmblemKey !== key){
      cachedEmblemSrc = await window.GBC_CERT_ENGINE.renderEmblemDataURL({
        type: certType,
        plateText,
        pixelW: 320,
        pixelH: 400
      });
      cachedEmblemKey = key;
    }
    if(img.src !== cachedEmblemSrc) img.src = cachedEmblemSrc;
  }

  function buildPayoutRowsHtml(items, showFirm){
    if(!items || !items.length){
      return `<div class="tx-card"><div class="tx-meta">Memuat detail riwayat payout on-chain…</div></div>`;
    }
    return items.map((it, idx) => {
      const num = items.length - idx;
      const headLbl = showFirm
        ? `#${num} · ${esc(it.firm || 'Prop Firm')} (#${esc(it.login || it.accountId || '—')})`
        : `Payout #${num}${it.note ? ' · ' + esc(it.note) : ''}`;
      return `
        <div class="tx-card">
          <div class="tx-head">
            <div class="tx-meta">${headLbl}<small>${esc(it.date)}</small></div>
            <div class="tx-amt">+${esc(it.amount)}</div>
          </div>
          <div class="tx-row">
            <div class="tx-l">
              <span class="tx-nettag">${esc(it.token)} · ${esc(it.netName.split(' ')[0])}</span>
              ${it.txHash
                ? (it.explorerUrl
                  ? `<a class="tx-link" href="${esc(it.explorerUrl)}" target="_blank" rel="noopener noreferrer" title="Cek di ${esc(it.host || 'Explorer')}"><span>${esc(clipTx(it.txHash))}</span>${icExt}</a>`
                  : `<span class="tx-plain" title="${esc(it.txHash)}">${esc(clipTx(it.txHash))}</span>`)
                : `<span class="tx-plain">Manual Verified</span>`}
            </div>
            ${it.txHash ? `<button type="button" class="tx-cp" data-copytx="${esc(it.txHash)}" title="Salin TX Hash" aria-label="Salin TX Hash">${icClip}</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  function buildPayoutSectionHtml(expanded){
    if(isLife){
      const lf = data.life;
      const firmsHtml = lf.firms && lf.firms.length
        ? `<div class="firms">${lf.firms.map(f => `<span class="fchip">${esc(f.firm)} (${f.count}×) <b>${esc(fmtMoney(f.total, 'USD'))}</b></span>`).join('')}</div>`
        : '';
      return `
        <section class="payout" id="gpPayoutSec">
          <div class="pay-top">
            <div class="pay-amt">
              <small>Lifetime All-Time Reward</small>
              <strong>${esc(lf.amount)}</strong>
            </div>
            <div class="pay-meta">
              <span class="pay-net">${esc(lf.firmCount)} Prop Firms</span>
              <span class="pay-sub">${esc(lf.count)}× Payout · ${esc(lf.accountCount)} Accounts</span>
            </div>
          </div>
          ${firmsHtml}
          <button type="button" class="cd-btn" id="gpCheckDetail" aria-expanded="${expanded ? 'true' : 'false'}">
            <span class="cd-btn-l"><span>Check Detail</span><span class="cd-pill">${esc(data.poList.length || lf.count)} Payouts · TX Hash</span></span>
            <span class="cd-chev">›</span>
          </button>
          <div class="tx-list" id="gpTxList" ${expanded ? '' : 'hidden'}>
            ${buildPayoutRowsHtml(data.poList, true)}
          </div>
        </section>
      `;
    }

    if(!data.po) return '';
    const cnt = data.poList.length || data.po.count || 1;
    return `
      <section class="payout" id="gpPayoutSec">
        <div class="pay-top">
          <div class="pay-amt">
            <small>Total Payout · Account All-Time Reward</small>
            <strong>${esc(data.po.amount)}</strong>
          </div>
          <div class="pay-meta">
            <span class="pay-net">${esc(data.po.netName)}</span>
            <span class="pay-sub">${esc(cnt)}× Payout · ${esc(data.po.token)}</span>
          </div>
        </div>
        <button type="button" class="cd-btn" id="gpCheckDetail" aria-expanded="${expanded ? 'true' : 'false'}">
          <span class="cd-btn-l"><span>Check Detail</span><span class="cd-pill">${esc(cnt)} Payout · TX Hash</span></span>
          <span class="cd-chev">›</span>
        </button>
        <div class="tx-list" id="gpTxList" ${expanded ? '' : 'hidden'}>
          ${buildPayoutRowsHtml(data.poList, false)}
        </div>
      </section>
    `;
  }

  function buildBodyHtml(expanded){
    if(!data){
      return `<article class="card bad"><div class="topline"></div><div class="inner"><b>Data verifikasi tidak valid atau tautan QR terpotong.</b></div></article>`;
    }

    const PAL = getActiveTheme().palette;
    const kpisHtml = isLife ? '' : (isCert ? `
      <div class="kpis">
        <div class="kpi" style="--ka:${data.gn ? PAL.positive : PAL.negative}">
          <small>Net Profit</small>
          <strong>${esc(data.np)}</strong>
          <span>Start ${esc(data.sb)}</span>
        </div>
        <div class="kpi" style="--ka:${PAL.goldLight}">
          <small>Return</small>
          <strong>${esc(data.rt)}</strong>
          <div class="prog"><i style="width:${progPct.toFixed(0)}%"></i></div>
          <span>Target ${esc(data.tg)}</span>
        </div>
        <div class="kpi" style="--ka:${PAL.textMain}">
          <small>Win Rate</small>
          <strong>${esc(data.wr)}</strong>
          <span>${esc(data.ct)} trades</span>
        </div>
      </div>
    ` : `
      <div class="kpis">
        <div class="kpi" style="--ka:${data.gn ? PAL.positive : PAL.negative}">
          <small>Net P/L</small>
          <strong>${esc(data.np)}</strong>
          <span>${esc(data.sy)} · ${esc(data.sd)}</span>
        </div>
        <div class="kpi" style="--ka:${PAL.goldLight}">
          <small>Entry / Exit</small>
          <strong>${esc(data.ex)}</strong>
          <span>In ${esc(data.en)}</span>
        </div>
        <div class="kpi" style="--ka:${PAL.textMain}">
          <small>Volume</small>
          <strong>${esc(data.vl)} lot</strong>
          <span>SL ${esc(data.sl)}</span>
        </div>
      </div>
    `);

    const specs = isLife ? [
      ['Trader Name', data.tr],
      ['Total Payouts', `${data.life.count} Verified`],
      ['Prop Firms', `${data.life.firmCount} Firms`],
      ['Accounts', `${data.life.accountCount} Accounts`]
    ] : (isCert ? [
      ['Prop Firm / Broker', data.fm],
      ['Account Login', `#${data.lg}`],
      ['Starting Balance', data.sb],
      ['Verified Equity', data.eq]
    ] : [
      ['Account Holder', data.tr],
      ['Account Login', `#${data.lg}`],
      ['Entry / Exit', `${data.en} / ${data.ex}`],
      ['SL / TP', `${data.sl} / ${data.tp}`]
    ]);

    return `
      <article class="card ${valid ? '' : (dbCheckState === 'pending' ? 'checking' : 'bad')}">
        <div class="topline"></div>
        <div class="inner">
          <div class="head">
            <span class="issuer">${isLife ? 'Lifetime Reward Proof' : (isCert ? (data.po ? 'Achievement &amp; Payout Proof' : 'Target Achievement Proof') : 'Audited Execution Proof')}</span>
            <span class="badge ${valid ? '' : (dbCheckState === 'pending' ? 'checking' : 'bad')}"><i></i>${valid ? 'VERIFIED' : (dbCheckState === 'pending' ? 'CHECKING' : 'NOT VERIFIED')}</span>
          </div>

          <div class="hero">
            <div class="hero-l">
              <h1 class="h1">${isLife ? 'Certificate of Lifetime Rewards' : (isCert ? (data.po ? 'Certificate of Achievement &amp; Payout' : 'Certificate of Target Achievement') : 'Verified Trade Performance')}</h1>
              <div class="for">${isLife ? 'Awarded to' : (isCert ? 'Presented to' : 'Recorded execution')}</div>
              <div class="name">${esc(isCert || isLife ? data.tr : `${data.sy} · ${data.sd}`)}</div>
              <div class="submeta">${isLife ? `${esc(data.life.firmCount)} Prop Firms · ${esc(data.life.accountCount)} Accounts` : `${esc(data.fm)} · #${esc(data.lg)}`}</div>
            </div>
            <div class="emblem-slot">
              <img id="gpHeroEmblem" class="emblem-img" alt="Award Trophy" ${cachedEmblemSrc ? `src="${esc(cachedEmblemSrc)}"` : ''} />
            </div>
          </div>

          <div id="gpPayoutHost">${buildPayoutSectionHtml(expanded)}</div>
          ${kpisHtml}

          <div class="specs">
            ${specs.map(([k, v]) => `<div class="srow"><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}
          </div>

          <div class="auth">
            <div class="sign">
              <div class="calli">Farid Siddiq</div>
              <div class="sline"></div>
              <b>FARID SIDDIQ</b>
              <span>CEO · Golden Break</span>
            </div>
            <div class="qr-mid">
              <div class="qr-box"><img id="gpMidQr" class="qr-img" alt="QR Verification" ${cachedQrSrc ? `src="${esc(cachedQrSrc)}"` : ''} /></div>
              <span>SCAN VERIFY</span>
            </div>
            <div class="reg">
              <div>${isLife ? 'ID' : (isCert ? 'CERT' : 'TICKET')} <b>${esc(isCert || isLife ? data.id : '#' + data.id)}</b></div>
              <div>ISSUED <b>${esc(data.dt)}</b></div>
              <div>SIG <b>0x${esc(sigShown)}</b></div>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  let detailExpanded = false;

  function bindPayoutEvents(sr){
    const btnDetail = sr.getElementById('gpCheckDetail');
    const listBox = sr.getElementById('gpTxList');
    if(btnDetail && listBox){
      btnDetail.onclick = () => {
        detailExpanded = !detailExpanded;
        btnDetail.setAttribute('aria-expanded', detailExpanded ? 'true' : 'false');
        listBox.hidden = !detailExpanded;
      };
    }
    sr.querySelectorAll('[data-copytx]').forEach(btn => {
      let resetT = 0;
      btn.onclick = async () => {
        const tx = btn.getAttribute('data-copytx') || '';
        const ok = await copyText(tx);
        if(ok){
          btn.innerHTML = icOk;
          btn.classList.add('ok');
          clearTimeout(resetT);
          resetT = setTimeout(() => {
            btn.innerHTML = icClip;
            btn.classList.remove('ok');
          }, 1800);
        }
      };
    });
  }

  async function hydrateFromFirestore(sr){
    if(!data || (!isCert && !isLife)) return;
    const rawItems = await fetchCloudPayouts();
    if(!rawItems.length) return;

    if(isCert){
      const matched = rawItems
        .filter(r => matchAccountItem(r, data.lg))
        .map(normalizePayoutItem)
        .sort((a, b) => b.ts - a.ts);

      if(matched.length){
        const total = matched.reduce((s, r) => s + r.amountNum, 0);
        const latest = matched[0];
        data.poList = matched;
        data.po = {
          totalNum: total,
          amount: fmtMoney(total, 'USD'),
          count: matched.length,
          netName: latest.netName,
          host: latest.host,
          token: latest.token,
          txHash: latest.txHash,
          explorerUrl: latest.explorerUrl
        };
        data.cloudSynced = true;
        const host = sr.getElementById('gpPayoutHost');
        if(host){
          host.innerHTML = buildPayoutSectionHtml(detailExpanded);
          bindPayoutEvents(sr);
        }
        renderLiveEmblem(sr);
      }
    } else if(isLife){
      const all = rawItems.map(normalizePayoutItem).sort((a, b) => b.ts - a.ts);
      if(all.length){
        const total = all.reduce((s, r) => s + r.amountNum, 0);
        const firmMap = new Map();
        const accSet = new Set();
        all.forEach(r => {
          const fn = (r.firm || '').trim() || 'Prop Firm';
          const cur = firmMap.get(fn) || { firm: fn, total: 0, count: 0 };
          cur.total += r.amountNum; cur.count += 1;
          firmMap.set(fn, cur);
          const ak = normId(r.login || r.accountId || r.accountLabel);
          if(ak) accSet.add(ak);
        });
        const firms = [...firmMap.values()].sort((a, b) => b.total - a.total);
        data.poList = all;
        data.life = {
          totalNum: total,
          amount: fmtMoney(total, 'USD'),
          count: all.length,
          firmCount: Math.max(1, firms.length),
          accountCount: Math.max(1, accSet.size),
          firms
        };
        data.cloudSynced = true;
        const cardWrap = sr.getElementById('gpCardWrap');
        if(cardWrap){
          cardWrap.innerHTML = buildBodyHtml(detailExpanded);
          bindPayoutEvents(sr);
          renderLiveQr(sr);
          renderLiveEmblem(sr);
        }
      }
    }
  }


  async function verifyProofAgainstDatabase(sr){
    if(!data || !checksumValid){ dbCheckState='failed'; dbCheckReason='Checksum URL tidak valid.'; refreshProofCard(sr); return; }
    dbCheckState='pending'; dbCheckReason='Mencocokkan checksum dan rekaman database…'; refreshProofCard(sr);
    try{
      const response=await fetch('/api/proof-verify',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:location.href})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok || !result.ok) throw new Error(result.error || 'Layanan verifikasi tidak tersedia.');
      valid=result.verified===true && result.checksumValid===true && result.databaseMatched===true;
      dbCheckState=valid?'verified':'failed';
      dbCheckReason=String(result.reason || (valid?'Checksum dan database cocok.':'Data tidak cocok dengan database.'));
    }catch(error){
      valid=false; dbCheckState='failed'; dbCheckReason=error.message || 'Database tidak dapat diverifikasi.';
    }
    refreshProofCard(sr);
  }
  function refreshProofCard(sr){
    const wrap=sr && sr.getElementById('gpCardWrap');
    if(wrap){ wrap.innerHTML=buildBodyHtml(detailExpanded); bindPayoutEvents(sr); renderLiveQr(sr); renderLiveEmblem(sr); }
    const legal=sr && sr.querySelector('.legal');
    if(legal) legal.textContent='STATUS DATABASE: '+dbCheckReason+' Proof hanya berstatus VERIFIED jika checksum URL dan data sumber sama-sama cocok.';
  }

  function mount(){
    const old = document.getElementById('gbcProofPortal');
    if(old){
      if(old.dataset.v === '6.0') return;
      old.remove();
    }
    const oldCss = document.getElementById('gbc-proof-portal-css');
    if(oldCss) oldCss.remove();

    if(!document.querySelector('link[href*="Playfair+Display"]')){
      const fl = document.createElement('link'); fl.rel = 'stylesheet';
      fl.href = 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap';
      document.head.appendChild(fl);
    }

    const host = document.createElement('div');
    host.id = 'gbcProofPortal';
    host.dataset.v = '6.0';
    if(window.GBC_CERT_ENGINE){
      window.GBC_CERT_ENGINE.applyHtmlThemeVars(host, certType);
    }
    const sr = host.attachShadow({ mode: 'open' });
    const BRD = getActiveTheme().brand || { monogram: 'GB', name: 'GOLDEN BREAK CAPITAL', registryLabel: 'OFFICIAL VERIFICATION REGISTRY' };

    sr.innerHTML = `
      <style>${SHADOW_CSS}</style>
      <header class="nav">
        <div class="nav-l">
          <div class="mark">${esc(BRD.monogram || 'GB')}</div>
          <div class="nav-t">
            <b>${esc(BRD.name || 'GOLDEN BREAK CAPITAL')}</b>
            <small>${esc(BRD.registryLabel || 'Official Verification Registry')}</small>
          </div>
        </div>
        <button type="button" class="nav-btn" id="gpNavClose">← Terminal</button>
      </header>
      <main class="shell">
        <div id="gpCardWrap">${buildBodyHtml(detailExpanded)}</div>
        <div class="actions">
          ${data ? `<button type="button" class="btn pri" id="gpExportPng">${icDown} Unduh Proof 3:4 (PNG)</button>` : ''}
          <button type="button" class="btn" id="gpCopy">Salin Link</button>
        </div>
        <p class="legal">Verifikasi resmi Golden Break Terminal. Klik <b>Check Detail ›</b> untuk melihat seluruh daftar payout &amp; alamat TX Blockchain Explorer.</p>
      </main>
    `;
    document.body.appendChild(host);

    bindPayoutEvents(sr);
    renderLiveQr(sr);
    renderLiveEmblem(sr);

    const closePortal = () => {
      host.remove();
      document.documentElement.classList.remove('gbc-proof-mode');
      history.replaceState({}, '', location.pathname);
    };
    sr.getElementById('gpNavClose').onclick = closePortal;

    const btnCopy = sr.getElementById('gpCopy');
    btnCopy.onclick = async () => {
      const ok = await copyText(location.href);
      btnCopy.textContent = ok ? '✔ Tersalin' : 'Gagal Salin';
      setTimeout(() => { btnCopy.textContent = 'Salin Link'; }, 1800);
    };

    const btnExp = sr.getElementById('gpExportPng');
    if(btnExp && data){
      btnExp.onclick = async () => {
        btnExp.disabled = true;
        const orig = btnExp.innerHTML;
        btnExp.textContent = 'Merender PNG 3:4...';
        try { await exportProofPng34(); } finally {
          btnExp.disabled = false;
          btnExp.innerHTML = orig;
        }
      };
    }

    verifyProofAgainstDatabase(sr);
    hydrateFromFirestore(sr);
  }

  if(document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);
  window.addEventListener('load', mount);
})();
