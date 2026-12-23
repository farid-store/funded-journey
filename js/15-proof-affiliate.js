
(function(){
  'use strict';
  const qs = new URLSearchParams(location.search);
  const compact = qs.get('gbc') || qs.get('p');
  const legacyRaw = qs.get('verify');
  if(!compact && !legacyRaw) return;

  const PARTNERS_REST_URL = 'https://firestore.googleapis.com/v1/projects/funded-journey/databases/(default)/documents/config/partners';

  const esc = v => String(v ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  const safeUrl = u => {
    const s = String(u || '').trim();
    return /^https?:\/\//i.test(s) ? s : '';
  };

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

  function normKey(s){
    const k = String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const alias = {
      wmt: 'wemastertrade',
      ftm: 'fundedtradermarkets',
      gft: 'goatfundedtrader',
      tft: 'thefundedtrader',
      fivepercent: 'the5ers',
      fivepercentonline: 'the5ers',
      '5ers': 'the5ers',
      alphafunded: 'alphatraderfirm',
      acgmarkets: 'alphacapitalgroup'
    };
    return alias[k] || k;
  }

  function decodeProofMeta(){
    if(compact){
      try {
        const parts = compact.split('~');
        parts.pop();
        if(parts[0] === 'C' && parts.length >= 11) return { type: 'CERT', firm: parts[3] || '' };
        if(parts[0] === 'L' && parts.length >= 7) return { type: 'LIFE', firm: '' };
        if(parts[0] === 'P' && parts.length >= 14){
          const fm = parts[14] && parts[14] !== '-' ? parts[14] : '';
          return { type: 'PNL', firm: fm };
        }
      } catch(e){}
    } else if(legacyRaw){
      try {
        const pad = legacyRaw.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((legacyRaw.length + 3) % 4);
        const bin = atob(pad);
        const obj = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
        return { type: obj?.t || 'PNL', firm: obj?.fm || obj?.firm || obj?.broker || '' };
      } catch(e){}
    }
    return { type: 'PNL', firm: '' };
  }

  function normalizeSlots(raw){
    const arr = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' ? Object.values(raw) : []);
    return arr
      .map(s => ({
        id: String(s?.id || '').trim(),
        name: String(s?.name || '').trim(),
        group: String(s?.group || '').toLowerCase() === 'broker' ? 'broker' : 'prop',
        url: safeUrl(s?.url),
        code: String(s?.code || '').trim(),
        tagline: String(s?.tagline || '').trim(),
        logo: safeUrl(s?.logo)
      }))
      .filter(s => s.name && s.url);
  }

  async function fetchPartners(){
    try {
      const res = await fetch(PARTNERS_REST_URL, { cache: 'no-store' });
      if(res.ok){
        const j = await res.json();
        const slots = normalizeSlots(fromFsVal(j?.fields?.slots));
        if(slots.length) return slots;
      } else {
        console.warn('[GBC Affiliate] Firestore REST HTTP', res.status);
      }
    } catch(e){
      console.warn('[GBC Affiliate] Gagal fetch Firestore REST:', e);
    }
    try {
      const fb = window.firebase;
      if(fb && Array.isArray(fb.apps) && fb.apps.length > 0 && typeof fb.firestore === 'function'){
        const snap = await fb.firestore().collection('config').doc('partners').get();
        if(snap.exists){
          const slots = normalizeSlots(snap.data()?.slots);
          if(slots.length) return slots;
        }
      }
    } catch(e){}
    return [];
  }

  function matchSlot(firmName, slots){
    const q = normKey(firmName);
    if(!q || q === 'goldenbreakterminal' || q === 'notspecified' || q === 'tidakterdeteksi') return null;
    const exact = slots.find(s => normKey(s.name) === q);
    if(exact) return exact;
    return slots.find(s => {
      const sk = normKey(s.name);
      return sk.length >= 3 && (q.includes(sk) || sk.includes(q));
    }) || null;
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

  function injectStyles(){
    if(document.getElementById('gbc-aff-css')) return;
    const st = document.createElement('style');
    st.id = 'gbc-aff-css';
    st.textContent = `
      #gbcAffRoot{
        position:fixed !important;inset:0 !important;
        z-index:2147483647 !important;
        pointer-events:none !important;
        font-family:"DM Sans","Inter",system-ui,sans-serif;
      }
      /* ===== Expanded Dock (Default Terbuka) ===== */
      #gbcAffDock{
        position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));
        transform:translateX(-50%) translateY(0) scale(1);
        width:min(680px,calc(100vw - 24px));
        display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;
        padding:12px 15px;border-radius:14px;
        background:rgba(20,23,27,.97);
        border:1px solid rgba(197,164,109,.44);
        box-shadow:0 18px 48px rgba(0,0,0,.68),inset 0 1px 0 rgba(242,239,232,.07);
        color:#F2EFE8;box-sizing:border-box;
        pointer-events:auto;
        transition:opacity .22s ease,transform .24s cubic-bezier(.2,.8,.2,1);
      }
      #gbcAffRoot.minimized #gbcAffDock{
        opacity:0;pointer-events:none;
        transform:translateX(-50%) translateY(18px) scale(.96);
      }
      .gbc-aff-info{min-width:0;flex:1 1 200px;display:flex;flex-direction:column;gap:2px}
      .gbc-aff-kicker{font:700 9.5px "JetBrains Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:#C5A46D}
      .gbc-aff-title{font:700 13.5px/1.3 "DM Sans","Inter",sans-serif;color:#F2EFE8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .gbc-aff-sub{font:500 11px/1.35 "DM Sans","Inter",sans-serif;color:#A5A7A8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .gbc-aff-acts{display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:0 0 auto}
      .gbc-aff-btn{
        display:inline-flex;align-items:center;justify-content:center;gap:7px;
        min-height:40px;padding:0 16px;border-radius:10px;border:1px solid transparent;
        font:700 12.5px "DM Sans","Inter",sans-serif;text-decoration:none;cursor:pointer;
        transition:filter .15s ease,transform .12s ease,border-color .15s ease;white-space:nowrap;
      }
      .gbc-aff-btn:active{transform:scale(.98)}
      .gbc-aff-btn.primary{
        background:linear-gradient(135deg,#EFE2BC,#C5A46D 55%,#A88446);
        color:#101214;
      }
      .gbc-aff-btn.primary:hover{filter:brightness(1.06)}
      .gbc-aff-btn.secondary{
        background:#1C2024;color:#F2EFE8;border-color:rgba(197,164,109,.38);
      }
      .gbc-aff-btn.secondary:hover{border-color:#C5A46D}
      .gbc-aff-code{
        display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 11px;
        border-radius:10px;border:1px dashed rgba(197,164,109,.5);
        background:rgba(197,164,109,.09);color:#EFE2BC;
        font:700 11.5px "JetBrains Mono",monospace;cursor:pointer;
      }
      .gbc-aff-code:hover{background:rgba(197,164,109,.16)}
      .gbc-aff-close{
        width:32px;height:32px;border-radius:8px;border:1px solid rgba(242,239,232,.14);
        background:transparent;color:#A5A7A8;font-size:15px;cursor:pointer;
        display:grid;place-items:center;flex:none;
      }
      .gbc-aff-close:hover{color:#F2EFE8;border-color:rgba(242,239,232,.3)}

      /* ===== Minimized Bubble (Mirip Live Chat di Pojok Kanan Bawah) ===== */
      #gbcAffBubble{
        position:fixed;
        right:calc(16px + env(safe-area-inset-right,0px));
        bottom:calc(16px + env(safe-area-inset-bottom,0px));
        display:inline-flex;align-items:center;gap:10px;
        min-height:48px;padding:7px 14px 7px 9px;
        border-radius:999px;
        background:linear-gradient(145deg,#1C2024,#101214);
        border:1px solid rgba(197,164,109,.55);
        box-shadow:0 14px 36px rgba(0,0,0,.65),0 0 0 1px rgba(197,164,109,.12);
        color:#F2EFE8;cursor:pointer;
        opacity:0;pointer-events:none;
        transform:translateY(14px) scale(.9);
        transition:opacity .22s ease,transform .26s cubic-bezier(.2,.9,.3,1.15),border-color .15s ease;
      }
      #gbcAffRoot.minimized #gbcAffBubble{
        opacity:1;pointer-events:auto;
        transform:translateY(0) scale(1);
      }
      #gbcAffBubble:hover{border-color:#EFE2BC}
      #gbcAffBubble:active{transform:scale(.96)}
      .gbc-bub-ico{
        position:relative;width:32px;height:32px;border-radius:50%;flex:none;
        display:grid;place-items:center;
        background:linear-gradient(135deg,#EFE2BC,#C5A46D 60%,#9B783C);
        color:#101214;
      }
      .gbc-bub-ico::after{
        content:"";position:absolute;inset:-3px;border-radius:50%;
        border:1.5px solid rgba(197,164,109,.55);
        animation:gbcAffPulse 2.4s ease-out infinite;
      }
      .gbc-bub-txt{display:flex;flex-direction:column;align-items:flex-start;line-height:1.15;padding-right:2px}
      .gbc-bub-txt b{font:700 12.5px "DM Sans","Inter",sans-serif;color:#F2EFE8;white-space:nowrap}
      .gbc-bub-txt small{font:600 10px "JetBrains Mono",monospace;color:#C5A46D;white-space:nowrap;margin-top:2px}
      .gbc-bub-badge{
        position:absolute;top:-8px;right:10px;
        padding:2px 7px;border-radius:999px;
        background:linear-gradient(135deg,#EFE2BC,#C5A46D);
        color:#101214;
        font:800 9px/1.2 "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase;
        box-shadow:0 4px 12px rgba(0,0,0,.45);
        border:1px solid #101214;
      }
      @keyframes gbcAffPulse{
        0%{transform:scale(1);opacity:.75}
        75%{transform:scale(1.36);opacity:0}
        100%{transform:scale(1.36);opacity:0}
      }

      /* ===== Modal Picker ===== */
      #gbcAffModal{
        position:fixed;inset:0;background:rgba(8,10,12,.84);
        display:flex;align-items:center;justify-content:center;padding:16px;
        pointer-events:auto;
      }
      #gbcAffModal[hidden]{display:none !important;pointer-events:none !important}
      .gbc-aff-sheet{
        width:min(480px,100%);max-height:82vh;display:flex;flex-direction:column;
        border-radius:16px;background:#14171B;border:1px solid rgba(197,164,109,.38);
        box-shadow:0 24px 70px rgba(0,0,0,.75);overflow:hidden;color:#F2EFE8;
      }
      .gbc-aff-sh{
        display:flex;align-items:center;justify-content:space-between;gap:12px;
        padding:14px 16px;border-bottom:1px solid rgba(242,239,232,.09);background:#1C2024;
      }
      .gbc-aff-sh b{font-size:14.5px;color:#EFE2BC}
      .gbc-aff-sh small{display:block;font-size:11px;color:#A5A7A8;margin-top:2px}
      .gbc-aff-list{padding:12px;overflow:auto;display:grid;gap:8px}
      .gbc-aff-row{
        display:flex;align-items:center;justify-content:space-between;gap:10px;
        padding:11px 12px;border-radius:11px;background:#1C2024;
        border:1px solid rgba(242,239,232,.09);
      }
      .gbc-aff-row:hover{border-color:rgba(197,164,109,.45)}
      .gbc-aff-rinfo{min-width:0;flex:1}
      .gbc-aff-rinfo b{display:block;font-size:13.5px;color:#F2EFE8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .gbc-aff-rinfo small{display:block;font-size:11px;color:#A5A7A8;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .gbc-aff-racts{display:flex;align-items:center;gap:6px;flex:none}
      @media(max-width:600px){
        #gbcAffDock{bottom:calc(10px + env(safe-area-inset-bottom,0px));padding:10px 12px;gap:8px}
        .gbc-aff-acts{width:100%}
        .gbc-aff-btn{flex:1 1 auto;min-height:42px;padding:0 12px;font-size:12px}
        .gbc-aff-code{min-height:42px}
        .gbc-aff-close{position:absolute;top:8px;right:8px;width:28px;height:28px}
        .gbc-aff-info{padding-right:32px}
        #gbcAffBubble{right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px))}
      }
      @media(prefers-reduced-motion:reduce){
        .gbc-bub-ico::after{animation:none}
        #gbcAffDock,#gbcAffBubble{transition:none}
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  let rootEl = null;
  let modalEl = null;
  let observer = null;

  function ensureOnTop(){
    if(!document.body || !rootEl) return;
    if(!document.body.contains(rootEl) || document.body.lastElementChild !== rootEl){
      document.body.appendChild(rootEl);
    }
  }

  function setMinimized(min){
    if(!rootEl) return;
    rootEl.classList.toggle('minimized', !!min);
    const bub = rootEl.querySelector('#gbcAffBubble');
    if(bub) bub.setAttribute('aria-expanded', min ? 'false' : 'true');
  }

  function openPicker(title, subtitle, items){
    if(!rootEl) return;
    if(!modalEl){
      modalEl = document.createElement('div');
      modalEl.id = 'gbcAffModal';
      modalEl.hidden = true;
      modalEl.addEventListener('click', e => {
        if(e.target === modalEl || e.target.closest('[data-aff-close]')) modalEl.hidden = true;
      });
      document.addEventListener('keydown', e => { if(e.key === 'Escape' && modalEl) modalEl.hidden = true; });
      rootEl.appendChild(modalEl);
    }
    modalEl.innerHTML = `
      <div class="gbc-aff-sheet" role="dialog" aria-modal="true">
        <div class="gbc-aff-sh">
          <div><b>${esc(title)}</b><small>${esc(subtitle)}</small></div>
          <button type="button" class="gbc-aff-close" data-aff-close aria-label="Tutup">✕</button>
        </div>
        <div class="gbc-aff-list">
          ${items.map(s => `
            <div class="gbc-aff-row">
              <div class="gbc-aff-rinfo">
                <b>${esc(s.name)}</b>
                <small>${esc(s.tagline || (s.group === 'broker' ? 'Official Broker Partner' : 'Official Prop Firm Partner'))}</small>
              </div>
              <div class="gbc-aff-racts">
                ${s.code ? `<button type="button" class="gbc-aff-code" data-aff-copy="${esc(s.code)}" style="min-height:34px;padding:0 9px;font-size:10.5px">${esc(s.code)}</button>` : ''}
                <a class="gbc-aff-btn primary" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer sponsored" style="min-height:34px;padding:0 12px;font-size:11.5px">Buka ↗</a>
              </div>
            </div>
          `).join('')}
        </div>
      </div>`;
    modalEl.querySelectorAll('[data-aff-copy]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const code = btn.dataset.affCopy || '';
        if(await copyText(code)){
          const old = btn.textContent;
          btn.textContent = 'Tersalin ✓';
          setTimeout(() => { btn.textContent = old; }, 1600);
        }
      });
    });
    modalEl.hidden = false;
  }

  function renderWidget(meta, slots){
    if(!slots.length) return;
    injectStyles();

    const props = slots.filter(s => s.group === 'prop');
    const brokers = slots.filter(s => s.group === 'broker');
    const matched = matchSlot(meta.firm, slots);

    let dockHtml = '';
    let bubTitle = 'Partner Resmi';
    let bubSub = 'Klik untuk buka';
    let bubBadge = 'VIP LINK';
    let hasPromoCode = false;

    if(matched){
      const isBroker = matched.group === 'broker';
      const btnLabel = isBroker ? 'Gunakan Broker' : 'Gunakan Propfirm';
      const kicker = isBroker ? 'VERIFIED BROKER PARTNER' : 'VERIFIED PROP FIRM PARTNER';
      hasPromoCode = !!matched.code;
      bubTitle = btnLabel;
      bubSub = matched.name;
      bubBadge = hasPromoCode ? 'DISKON' : 'VIP LINK';

      dockHtml = `
        <div class="gbc-aff-info">
          <span class="gbc-aff-kicker">${kicker}</span>
          <span class="gbc-aff-title">${esc(matched.name)}</span>
          <span class="gbc-aff-sub">${esc(matched.tagline || (isBroker ? 'Daftar akun trading dengan broker yang sama' : 'Mulai akun challenge di prop firm yang sama'))}</span>
        </div>
        <div class="gbc-aff-acts">
          ${matched.code ? `<button type="button" class="gbc-aff-code" id="gbcAffCopyBtn" title="Salin kode promo">KODE: ${esc(matched.code)}</button>` : ''}
          <a class="gbc-aff-btn primary" href="${esc(matched.url)}" target="_blank" rel="noopener noreferrer sponsored">${btnLabel} ↗</a>
          <button type="button" class="gbc-aff-close" id="gbcAffMin" title="Perkecil ke pojok" aria-label="Perkecil">✕</button>
        </div>`;
    } else {
      const isPropOnly = meta.type === 'LIFE' || meta.type === 'CERT';
      const showProp = props.length > 0;
      const showBroker = !isPropOnly && brokers.length > 0;
      if(!showProp && !showBroker) return;

      const activeList = isPropOnly ? props : [...props, ...brokers];
      hasPromoCode = activeList.some(s => !!s.code);
      bubTitle = showProp && !showBroker ? 'Gunakan Propfirm' : (showBroker && !showProp ? 'Gunakan Broker' : 'Partner Resmi');
      bubSub = hasPromoCode ? 'Tersedia kode promo' : `${activeList.length} partner terverifikasi`;
      bubBadge = hasPromoCode ? 'DISKON' : 'PROMO';

      const title = isPropOnly ? 'Rekomendasi Prop Firm Resmi' : 'Platform Trading Golden Break';
      const sub = isPropOnly ? `${props.length} pilihan prop firm terverifikasi` : 'Gunakan prop firm atau broker partner resmi';

      dockHtml = `
        <div class="gbc-aff-info">
          <span class="gbc-aff-kicker">GOLDEN BREAK PARTNERS</span>
          <span class="gbc-aff-title">${esc(title)}</span>
          <span class="gbc-aff-sub">${esc(sub)}</span>
        </div>
        <div class="gbc-aff-acts">
          ${showProp ? (props.length === 1
            ? `<a class="gbc-aff-btn primary" href="${esc(props[0].url)}" target="_blank" rel="noopener noreferrer sponsored">Gunakan Propfirm ↗</a>`
            : `<button type="button" class="gbc-aff-btn primary" id="gbcAffPickProp">Gunakan Propfirm</button>`) : ''}
          ${showBroker ? (brokers.length === 1
            ? `<a class="gbc-aff-btn ${showProp ? 'secondary' : 'primary'}" href="${esc(brokers[0].url)}" target="_blank" rel="noopener noreferrer sponsored">Gunakan Broker ↗</a>`
            : `<button type="button" class="gbc-aff-btn ${showProp ? 'secondary' : 'primary'}" id="gbcAffPickBroker">Gunakan Broker</button>`) : ''}
          <button type="button" class="gbc-aff-close" id="gbcAffMin" title="Perkecil ke pojok" aria-label="Perkecil">✕</button>
        </div>`;
    }

    // Ikon vektor tag/diskon tajam (tanpa emoji)
    const icoSvg = hasPromoCode
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>`
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L15 8.5L22 9.5L17 14.5L18.2 21.5L12 18.2L5.8 21.5L7 14.5L2 9.5L9 8.5L12 2Z"/></svg>`;

    document.getElementById('gbcAffRoot')?.remove();
    const root = document.createElement('div');
    root.id = 'gbcAffRoot';
    root.innerHTML = `
      <aside id="gbcAffDock" role="region" aria-label="Partner Resmi">${dockHtml}</aside>
      <button type="button" id="gbcAffBubble" aria-expanded="true" aria-label="Buka info partner">
        <span class="gbc-bub-badge">${esc(bubBadge)}</span>
        <span class="gbc-bub-ico">${icoSvg}</span>
        <span class="gbc-bub-txt">
          <b>${esc(bubTitle)}</b>
          <small>${esc(bubSub)}</small>
        </span>
      </button>`;

    root.querySelector('#gbcAffMin')?.addEventListener('click', () => setMinimized(true));
    root.querySelector('#gbcAffBubble')?.addEventListener('click', () => setMinimized(false));

    const cpBtn = root.querySelector('#gbcAffCopyBtn');
    if(cpBtn && matched?.code){
      cpBtn.addEventListener('click', async () => {
        if(await copyText(matched.code)){
          cpBtn.textContent = 'Tersalin ✓';
          setTimeout(() => { cpBtn.textContent = `KODE: ${matched.code}`; }, 1600);
        }
      });
    }

    root.querySelector('#gbcAffPickProp')?.addEventListener('click', () => {
      openPicker('Pilih Prop Firm Partner', 'Link pendaftaran resmi Golden Break Capital', props);
    });
    root.querySelector('#gbcAffPickBroker')?.addEventListener('click', () => {
      openPicker('Pilih Broker Partner', 'Link pendaftaran akun live partner resmi', brokers);
    });

    rootEl = root;
    modalEl = null;
    ensureOnTop();

    if(!observer && document.body){
      observer = new MutationObserver(() => ensureOnTop());
      observer.observe(document.body, { childList: true });
      setTimeout(() => ensureOnTop(), 400);
      setTimeout(() => ensureOnTop(), 1500);
    }
  }

  async function init(){
    const meta = decodeProofMeta();
    const slots = await fetchPartners();
    if(slots.length) renderWidget(meta, slots);
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
