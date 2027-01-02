(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const modal = $('licenseModal'), form = $('licenseForm'), input = $('licenseKey'), status = $('licenseStatus'), submit = $('licenseSubmit');
  const open = () => { modal.classList.add('open'); status.textContent=''; setTimeout(() => input.focus(), 60); };
  window.GBCOpenLicenseEntry = () => { requestForm.hidden=true; open(); };
  if(new URLSearchParams(location.search).get('license')==='1')window.GBCOpenLicenseEntry();
  const requestForm=$('licenseRequestForm');
  async function refreshOverviewGate(){
    try{
      const user=await window.GBCLicense.currentUser();
      const locked=!user||user.isAnonymous;
      $('overviewLock').hidden=!locked;
      $('gbTvWidget').closest('.gb-visual').classList.toggle('is-locked',locked);
      $('overviewLogin').textContent=locked?'LOGIN UNTUK FULL AKSES ↗':'OPEN LICENSE ACCESS ↗';
    }catch(_){
      $('overviewLock').hidden=false;
      $('gbTvWidget').closest('.gb-visual').classList.add('is-locked');
    }
  }
  async function loginGoogle(intent='license-request'){
    try{
      sessionStorage.setItem('gbc_after_google_login',intent);
      const user=await window.GBCLicense.signInGoogle();
      if(!user)return; // mode redirect: halaman akan dimuat ulang
      sessionStorage.removeItem('gbc_after_google_login');
      await refreshOverviewGate();
      if(intent==='license-request'){requestForm.hidden=false;await populateRequestEmail();}
      else open();
    }catch(e){alert(e.message||'Login Google gagal.');}
  }
  async function handleHeaderAccess(){
    const user=await window.GBCLicense.currentUser().catch(()=>null);
    if(user&&!user.isAnonymous){open();return;}
    loginGoogle('account-login');
  }
  $('overviewLogin')?.addEventListener('click',handleHeaderAccess);
  $('openLicense')?.addEventListener('click',handleHeaderAccess);
  $('requestEmailLogin')?.addEventListener('click',()=>loginGoogle('license-request'));
  refreshOverviewGate();
  window.addEventListener('gbc-auth-returned',refreshOverviewGate);
  const auth=firebase.auth();
  auth.onAuthStateChanged(refreshOverviewGate);
  async function populateRequestEmail(){
    const loginButton=$('requestEmailLogin');
    try{
      const user=await window.GBCLicense.currentUser();
      if(!user||user.isAnonymous){
        $('requestEmail').value='';
        $('requestEmail').placeholder='Login Google untuk mengisi email';
        if(loginButton)loginButton.hidden=false;
        $('requestStatus').textContent='Login dengan Google untuk mengisi email dan mengirim request.';
        return false;
      }
      $('requestEmail').value=user.email||'';
      $('requestEmail').placeholder='Email akun Google';
      if(loginButton)loginButton.hidden=true;
      if(!$('requestFullName').value)$('requestFullName').value=user.displayName||'';
      $('requestStatus').textContent='Email diambil dari akun Google dan tidak dapat diubah.';
      return true;
    }catch(e){
      if(loginButton)loginButton.hidden=false;
      $('requestStatus').textContent='Login dengan Google untuk melanjutkan.';
      return false;
    }
  }
  $('openRequestForm')?.addEventListener('click',async()=>{
    requestForm.hidden=!requestForm.hidden;
    if(!requestForm.hidden)await populateRequestEmail();
  });
  const authReturnIntent=sessionStorage.getItem('gbc_after_google_login');
  if(authReturnIntent){
    sessionStorage.removeItem('gbc_after_google_login');
    if(authReturnIntent==='license-request'){
      requestForm.hidden=false;
      populateRequestEmail();
    }
  }
  requestForm?.addEventListener('submit',async e=>{
    e.preventDefault();
    const button=$('sendLicenseRequest');button.disabled=true;button.textContent='SENDING REQUEST…';
    const out=$('requestStatus');out.className='gb-form-status';out.textContent='Mengirim request ke admin…';
    try{
      const signedIn=await window.GBCLicense.currentUser();
      if(!signedIn||signedIn.isAnonymous)throw new Error('Login Google diperlukan sebelum mengirim request.');
      const result=await window.GBCLicense.requestLicense({
        fullName:$('requestFullName').value.trim(),
        broker:$('requestBroker').value.trim(),
        whatsappNumber:$('requestWhatsapp').value.trim(),
        accountId:$('requestAccountId').value.trim()
      });
      out.className='gb-form-status ok';
      out.textContent='Request berhasil dikirim. Admin akan meninjau pengajuan Anda.';
      requestForm.reset();$('requestEmail').value='';
    }catch(err){out.className='gb-form-status error';out.textContent=err.message||'Request gagal dikirim.';}
    finally{button.disabled=false;button.textContent='KIRIM REQUEST ↗';}
  });
  const close = () => modal.classList.remove('open');
  ['openLicense','heroAccess','accessBottom'].forEach(id => $(id)?.addEventListener('click', async () => {
    try {
      const state = await window.GBCLicense.session();
      if (state.valid) { location.href='/terminal.html'; return; }
    } catch (_) {}
    open();
  }));
  $('closeLicense').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') close(); });
  input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z0-9-]/g,''); });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const key = input.value.trim();
    if (!key) return;
    submit.disabled = true;
    submit.textContent = 'VERIFYING LICENSE…';
    status.className = 'gb-form-status';
    status.textContent = 'Memeriksa lisensi ke server…';
    try {
      const result = await window.GBCLicense.verify(key);
      status.className = 'gb-form-status ok';
      status.textContent = 'Lisensi aktif. Membuka terminal…';
      input.value = '';
      location.href = '/terminal.html';
    } catch (err) {
      status.className = 'gb-form-status error';
      status.textContent = err.message || 'Verifikasi lisensi gagal.';
      submit.disabled = false;
      submit.innerHTML = 'VERIFY & ENTER TERMINAL <span aria-hidden="true">↗</span>';
    }
  });



  function initPartnerCarousel(){
    const stage=$('gbPartnerStage'),track=$('gbPartnerTrack'),count=$('gbPartnerCount');
    if(!stage||!track)return;
    let items=[],active=0,timer=null,paused=false;
    const safeUrl=value=>{try{let raw=String(value||'').trim();if(!/^[a-z][a-z0-9+.-]*:/i.test(raw))raw='https://'+raw;const u=new URL(raw);return /^https?:$/.test(u.protocol)?u.href:'#';}catch(_){return '#';}};
    const safeImage=value=>/^data:image\/(png|jpeg|webp|gif|svg\+xml);/i.test(String(value||''))?String(value):safeUrl(value);
    const render=(direction=0)=>{
      if(!items.length)return;
      track.innerHTML='';
      for(let slot=-2;slot<=2;slot++){
        const item=items[(active+slot+items.length)%items.length];
        const card=document.createElement('a');
        card.className='gb-partner-card';card.dataset.slot=String(slot);
        card.href=safeUrl(item.url);card.target='_blank';card.rel='sponsored noopener noreferrer nofollow';
        card.setAttribute('aria-label','Kunjungi '+String(item.name||'partner'));
        const logo=document.createElement('span');logo.className='gb-partner-logo';
        if(item.logo&&safeImage(item.logo)!=='#'){const img=document.createElement('img');img.src=safeImage(item.logo);img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>{logo.textContent=String(item.name||'G').slice(0,1).toUpperCase();};logo.appendChild(img);}
        else logo.textContent=String(item.name||'G').slice(0,1).toUpperCase();
        const kind=document.createElement('span');kind.className='gb-partner-kind';kind.textContent=item.group==='prop'?'PROP FIRM':'BROKER';
        const name=document.createElement('strong');name.textContent=String(item.name||'Trading Partner');
        const desc=document.createElement('small');desc.textContent=String(item.tagline||'Official Golden Break Capital partner');
        card.append(logo,kind,name,desc);
        track.appendChild(card);
        if(direction){
          const mobile=window.matchMedia('(max-width:700px)').matches;
          const offset=mobile?180:115;
          const transformFor=position=>{
            const distance=Math.abs(position);
            const sign=position<0?-1:1;
            const scale=distance===0?1:distance===1?(mobile ? .82 : .84):(mobile ? .58 : .66);
            const shift=distance===0?0:distance*offset;
            return 'translateX(calc(-50% '+(shift===0?'':(sign<0?'- ':'+ ')+shift+'%')+')) scale('+scale+')';
          };
          const appearance=position=>position===0?{opacity:1,filter:'blur(0px) brightness(1)'}:position===1||position===-1?{opacity:.62,filter:'blur(1.5px) brightness(.72)'}:{opacity:.26,filter:'blur(3px) brightness(.48)'};
          const fromSlot=slot-direction;
          const from=appearance(fromSlot),to=appearance(slot);
          card.animate([
            {transform:transformFor(fromSlot),opacity:from.opacity,filter:from.filter},
            {transform:getComputedStyle(card).transform,opacity:to.opacity,filter:to.filter}
          ],{duration:760,easing:'cubic-bezier(.2,.72,.2,1)',fill:'both'});
        }
        card.addEventListener('click',event=>{if(slot!==0){event.preventDefault();active=(active+slot+items.length)%items.length;render(slot>0?1:-1);restart();}});
      }
      if(count)count.textContent=String(active+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0');
    };
    const stop=()=>{if(timer){clearInterval(timer);timer=null;}};
    const restart=()=>{stop();if(items.length>1&&!paused&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)timer=setInterval(()=>{active=(active+1)%items.length;render(1);},3600);};
    const move=delta=>{active=(active+delta+items.length)%items.length;render(delta>0?1:-1);restart();};
    $('gbPartnerPrev')?.addEventListener('click',()=>move(-1));
    $('gbPartnerNext')?.addEventListener('click',()=>move(1));
    stage.addEventListener('mouseenter',()=>{paused=true;stop();});
    stage.addEventListener('mouseleave',()=>{paused=false;restart();});
    stage.addEventListener('focusin',()=>{paused=true;stop();});
    stage.addEventListener('focusout',event=>{if(!stage.contains(event.relatedTarget)){paused=false;restart();}});
    const api=(new URLSearchParams(location.search).get('api')||'https://funded-journey-nu.vercel.app').replace(/\/+$/,'');
    fetch(api+'/api/webhook?partners=1',{credentials:'omit',cache:'no-store'})
      .then(response=>response.ok?response.json():null)
      .then(data=>{
        const slots=data&&data.partners&&Array.isArray(data.partners.slots)?data.partners.slots:[];
        items=slots.filter(item=>item&&String(item.name||'').trim()&&safeUrl(item.url)!=='#').slice(0,10);
        if(!items.length){stage.closest('.gb-partner-section')?.setAttribute('hidden','');return;}
        render();restart();
      }).catch(()=>{stage.closest('.gb-partner-section')?.setAttribute('hidden','');});
    window.addEventListener('pagehide',stop,{once:true});
  }

  async function loadPublicContent(){
    try {
      const data = await window.GBCLicense.publicSettings();
      if (data.landing) {
        $('landingEyebrow').textContent = data.landing.eyebrow;
        $('landingHeadline').textContent = data.landing.headline;
        $('landingSubheadline').textContent = data.landing.subheadline;
        $('landingDescription').textContent = data.landing.description;
        $('heroAccess').textContent = data.landing.ctaLabel;
        $('accessBottom').textContent = data.landing.ctaLabel;
        $('openLicense').textContent = 'LICENSE ACCESS ↗';
      }
      if (Array.isArray(data.features) && data.features.length) {
        $('featureGrid').innerHTML = data.features.slice(0,12).map((f,i) =>
          '<article class="gb-feature"><div class="gb-index">'+String(i+1).padStart(2,'0')+' / PLATFORM</div><h3>'+escapeHtml(f.title)+'</h3><p>'+escapeHtml(f.description)+'</p></article>'
        ).join('');
      }
      if (Array.isArray(data.plans) && data.plans.length) {
        $('planGrid').innerHTML = data.plans.map(p =>
          '<div class="gb-plan"><b>'+escapeHtml(p.name)+'</b><p>'+escapeHtml(p.description||'Golden Break Terminal access')+'</p><small>'+(p.durationDays ? p.durationDays+' DAYS' : 'NO EXPIRY')+'</small></div>'
        ).join('');
      }
      if (data.announcement && data.announcement.enabled && (data.announcement.title || data.announcement.body)) {
        $('announcement').hidden=false;
        $('announcementTitle').textContent=data.announcement.title;
        $('announcementBody').textContent=data.announcement.body;
      }
      if (data.landing && data.landing.supportUrl) {
        $('supportLink').href=data.landing.supportUrl;
        $('supportLink').hidden=false;
        $('modalSupport').href=data.landing.supportUrl;
        $('modalSupport').hidden=false;
      }
      if (data.globalEnabled === false || data.maintenance === true) {
        $('heroAccess').disabled=true;
        $('accessBottom').disabled=true;
        $('openLicense').disabled=true;
        $('heroAccess').textContent='ACCESS TEMPORARILY UNAVAILABLE';
      }
    } catch (_) {}
  }
  function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

  $('year').textContent = new Date().getFullYear();
  loadPublicContent();
  initPartnerCarousel();
  window.GBCLicense.session().then(state => {
    if (state.valid) {
      $('heroAccess').textContent='OPEN FULL TERMINAL ↗';
      $('openLicense').textContent='OPEN TERMINAL ↗';
    }
  }).catch(() => {});

  // Live landing preview: TradingView supplies market candles; account figures come
  // from the same licensed MT5 -> webhook -> Firestore pipeline as Account Dashboard.
  function initLiveAccountPreview(){
    let activeSymbol='', accountUnsub=null, historyUnsub=null, accountsUnsub=null, memberAccessUnsub=null, db=null, freshnessTimer=null;
    let currentAccountId='', currentAccount=null, historyRows=new Map(), sessionTimer=null;
    const $id=id=>document.getElementById(id);
    const MEMBER_ACCESS_TIERS=['NONE','MEMBER','VERIFIED','VVIP'];
    const TIER_RANK={MEMBER:1,VERIFIED:2,VVIP:3};
    const allowedAccountTiers=tier=>Object.keys(TIER_RANK).filter(accountTier=>(TIER_RANK[tier]||0)>=(TIER_RANK[accountTier]||4));
    const tvMap = raw => {
      const s=String(raw||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
      if(!s)return {symbol:'OANDA:XAUUSD',label:'XAUUSD'};
      if(/^(XAU|GOLD)/.test(s))return {symbol:'OANDA:XAUUSD',label:'XAUUSD'};
      if(/^(US100|NAS100|USTEC|NASDAQ|NASDAQ100|NDX)/.test(s))return {symbol:'CAPITALCOM:US100',label:'US100 / NASDAQ'};
      if(/^(US30|DJ30|DJI|DOW30)/.test(s))return {symbol:'CAPITALCOM:US30',label:'US30'};
      if(/^(US500|SPX500|SP500|SPX)/.test(s))return {symbol:'CAPITALCOM:US500',label:'US500 / S&P 500'};
      if(/^XAG/.test(s))return {symbol:'OANDA:XAGUSD',label:'XAGUSD'};
      if(/^BTC/.test(s))return {symbol:'BINANCE:BTCUSDT',label:'BTCUSD'};
      if(/^ETH/.test(s))return {symbol:'BINANCE:ETHUSDT',label:'ETHUSD'};
      if(/^[A-Z]{6}$/.test(s))return {symbol:'OANDA:'+s,label:s};
      return {symbol:'OANDA:XAUUSD',label:'XAUUSD'};
    };
    function mountChart(symbol){
      if(!symbol||symbol===activeSymbol)return;
      activeSymbol=symbol;
      const host=$id('gbTvWidget'); if(!host)return;
      host.innerHTML='';
      const widget=document.createElement('div'); widget.className='tradingview-widget-container'; widget.style.width='100%'; widget.style.height='100%';
      const inner=document.createElement('div'); inner.className='tradingview-widget-container__widget'; inner.style.width='100%'; inner.style.height='100%';
      const script=document.createElement('script'); script.type='text/javascript'; script.async=true;
      script.src='https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
      script.textContent=JSON.stringify({
        autosize:true,symbol,interval:'15',timezone:'Asia/Jakarta',theme:'dark',style:'1',locale:'en',
        backgroundColor:'rgba(9, 11, 15, 1)',gridColor:'rgba(217, 182, 111, 0.08)',
        hide_top_toolbar:false,hide_legend:false,save_image:false,allow_symbol_change:false,
        calendar:false,studies:[],support_host:'https://www.tradingview.com'
      });
      widget.appendChild(inner); widget.appendChild(script); host.appendChild(widget);
    }
    function dominantSymbol(){
      const counts=new Map();
      for(const t of historyRows.values()){
        const s=String(t.symbol||'').trim(); if(!s)continue;
        const k=s.toUpperCase(); const v=counts.get(k)||{count:0,last:0,raw:s};
        v.count++; v.last=Math.max(v.last,Number(t.closeTime||0)); counts.set(k,v);
      }
      if(!counts.size && currentAccount && Array.isArray(currentAccount.positions)){
        currentAccount.positions.forEach(p=>{const s=String(p.symbol||'').trim().toUpperCase();if(s){const v=counts.get(s)||{count:0,last:0,raw:s};v.count+=1;counts.set(s,v);}});
      }
      const best=[...counts.values()].sort((a,b)=>b.count-a.count||b.last-a.last)[0];
      return best?tvMap(best.raw):{symbol:'OANDA:XAUUSD',label:'XAUUSD'};
    }
    const currency = a => String(a&&a.currency||'USD').toUpperCase();
    function money(value,a){
      const n=Number(value); if(!Number.isFinite(n))return '—';
      const cur=currency(a);
      try{return new Intl.NumberFormat('en-US',{style:'currency',currency:cur,maximumFractionDigits:2}).format(n);}
      catch(_){return n.toLocaleString('en-US',{maximumFractionDigits:2})+' '+cur;}
    }
    function setValue(id,value,cls){
      const el=$id(id);if(!el)return;el.textContent=value;
      el.classList.remove('positive','negative');if(cls)el.classList.add(cls);
    }
    function updatedMs(a){
      const u=a&&a.updatedAt;
      if(u&&typeof u.toMillis==='function')return u.toMillis();
      if(u&&typeof u.toDate==='function')return u.toDate().getTime();
      if(u&&typeof u.seconds==='number')return u.seconds*1000;
      if(u instanceof Date)return u.getTime();
      const n=Number(u);
      if(Number.isFinite(n)&&n>0)return n<1e12?n*1000:n;
      const parsed=Date.parse(u||'');
      return Number.isFinite(parsed)&&parsed>0?parsed:0;
    }
    function paint(){
      const a=currentAccount;if(!a)return;
      const h=[...historyRows.values()].sort((x,y)=>Number(y.closeTime||0)-Number(x.closeTime||0));
      const wins=h.filter(t=>Number(t.netProfit)>0),losses=h.filter(t=>Number(t.netProfit)<0);
      const net=h.reduce((sum,t)=>sum+Number(t.netProfit||0),0);
      const avgWin=wins.length?wins.reduce((sum,t)=>sum+Number(t.netProfit||0),0)/wins.length:0;
      const avgLoss=losses.length?Math.abs(losses.reduce((sum,t)=>sum+Number(t.netProfit||0),0)/losses.length):0;
      const rrRows=h.map(t=>{
        const direct=Number(t.rr??t.rMultiple??t.riskReward??t.riskRewardRatio);
        if(Number.isFinite(direct)&&direct!==0)return direct;
        const risk=Number(t.riskMoney??t.riskAmount);
        return risk>0?Number(t.netProfit||0)/risk:null;
      }).filter(Number.isFinite);
      const rr=rrRows.length?rrRows.reduce((s,v)=>s+v,0)/rrRows.length:null;
      const payoff=avgLoss>0?avgWin/avgLoss:null;
      const selected=dominantSymbol();
      mountChart(selected.symbol);
      const label=$id('landingSymbol');if(label)label.textContent='MARKET STRUCTURE / '+selected.label;
      const age=updatedMs(a)?Math.max(0,(Date.now()-updatedMs(a))/1000):Infinity;
      const state=age<=45?'LIVE':age<=120?'STALE':'OFFLINE';
      const accountName=a.accountLabel||a.name||('MT5 '+String(a.login||currentAccountId).slice(-4));
      const accountLabel=$id('landingAccountLabel');if(accountLabel)accountLabel.textContent='ACCOUNT INTEL / '+accountName+' · '+state;
      const dataStatus=$id('landingDataStatus');if(dataStatus)dataStatus.textContent='MT5 SNAPSHOT '+state+' · TRADINGVIEW MARKET FEED REALTIME';
      setValue('liveBalance',money(a.balance,a));
      setValue('liveEquity',money(a.equity,a));
      setValue('liveFloating',money(a.floatingProfit,a),Number(a.floatingProfit)>=0?'positive':'negative');
      setValue('liveNetPnl',money(net,a),net>=0?'positive':'negative');
      setValue('liveWinRate',h.length?(wins.length/h.length*100).toFixed(1)+'%':'—');
      const rrLabel=$id('liveRrLabel');if(rrLabel)rrLabel.textContent=rr!==null?'AVG RR':'PAYOFF RATIO';
      setValue('liveAvgRR',rr!==null?rr.toFixed(2)+'R':payoff!==null?payoff.toFixed(2)+'x':'—');
      setValue('liveAvgTrade',money(h.length?net/h.length:0,a),net>=0?'positive':'negative');
      setValue('liveTotalTrades',h.length.toLocaleString('en-US'));
      setValue('liveWinLoss',wins.length+' / '+losses.length);
    }
    function stop(clearData){
      [accountUnsub,historyUnsub,accountsUnsub,memberAccessUnsub].forEach(fn=>{try{if(fn)fn();}catch(_){}});
      accountUnsub=historyUnsub=accountsUnsub=memberAccessUnsub=null;
      if(sessionTimer){clearInterval(sessionTimer);sessionTimer=null;}
      if(freshnessTimer){clearInterval(freshnessTimer);freshnessTimer=null;}
      if(clearData){
        currentAccountId='';currentAccount=null;historyRows.clear();
        ['liveBalance','liveEquity','liveFloating','liveNetPnl','liveWinRate','liveAvgRR','liveAvgTrade','liveTotalTrades','liveWinLoss'].forEach(id=>setValue(id,'—'));
        const label=$id('landingAccountLabel');if(label)label.textContent='ACCOUNT INTEL / LICENSE REQUIRED';
        const status=$id('landingDataStatus');if(status)status.textContent='LICENSE EXPIRED · ACCOUNT DATA HIDDEN';
      }
    }
    function loadHistory(id){
      if(historyUnsub){historyUnsub();historyUnsub=null;}
      historyRows=new Map();
      try{
        const cached=JSON.parse(localStorage.getItem('fx_c_hist_'+id)||'null');
        if(cached&&cached.v===1&&Array.isArray(cached.rows))cached.rows.forEach(pair=>{if(Array.isArray(pair)&&pair.length===2)historyRows.set(pair[0],pair[1]);});
      }catch(_){}
      paint();
      const col=db.collection('accounts').doc(id).collection('history');
      const lastClose=Math.max(0,...[...historyRows.values()].map(t=>Number(t.closeTime||0)));
      let query=col.orderBy('closeTime','desc').limit(4000);
      if(lastClose>0)query=col.where('closeTime','>=',lastClose).orderBy('closeTime','desc').limit(300);
      historyUnsub=query.onSnapshot(snap=>{
        snap.docChanges().forEach(change=>{
          if(change.type==='removed')historyRows.delete(change.doc.id);
          else historyRows.set(change.doc.id,change.doc.data());
        });
        const all=[...historyRows.entries()].sort((a,b)=>Number(b[1].closeTime||0)-Number(a[1].closeTime||0)).slice(0,5000);
        historyRows=new Map(all);
        try{localStorage.setItem('fx_c_hist_'+id,JSON.stringify({v:1,rows:[...historyRows.entries()]}));}catch(_){}
        paint();
      },err=>{const status=$id('landingDataStatus');if(status)status.textContent='HISTORY FEED UNAVAILABLE · '+(err.code||'READ ERROR');});
    }
    function selectAccount(id){
      if(!id||id===currentAccountId)return;
      currentAccountId=id;currentAccount=null;
      if(accountUnsub){accountUnsub();accountUnsub=null;}
      if(historyUnsub){historyUnsub();historyUnsub=null;}
      historyRows=new Map();
      accountUnsub=db.collection('accounts').doc(id).onSnapshot(doc=>{
        if(!doc.exists)return;
        currentAccount=doc.data()||{};
        paint();
      },err=>{const status=$id('landingDataStatus');if(status)status.textContent='ACCOUNT FEED UNAVAILABLE · '+(err.code||'READ ERROR');});
      loadHistory(id);
    }
    function chooseAccount(docs){
      const rows=docs.map(doc=>({id:doc.id,data:doc.data()||{}}));
      if(!rows.length){const label=$id('landingAccountLabel');if(label)label.textContent='ACCOUNT INTEL / NO MT5 ACCOUNT';const status=$id('landingDataStatus');if(status)status.textContent='NO MT5 ACCOUNT SNAPSHOT FOUND';return;}
      const now=Date.now();
      rows.sort((x,y)=>{
        const ax=updatedMs(x.data),ay=updatedMs(y.data);
        const liveX=ax>0&&(now-ax)<=45000?0:1,liveY=ay>0&&(now-ay)<=45000?0:1;
        if(liveX!==liveY)return liveX-liveY;
        if(ax&&ay&&ax!==ay)return ay-ax;
        if(ax!==ay)return ax?-1:1;
        return x.id.localeCompare(y.id);
      });
      const best=rows[0];
      selectAccount(best.id);
    }
    async function connect(){
      try{
        const state=await window.GBCLicense.session();
        if(!state||state.valid!==true){const label=$id('landingAccountLabel');if(label)label.textContent='ACCOUNT INTEL / LICENSE REQUIRED';return;}
        if(!window.firebase||!firebase.firestore)throw new Error('Firestore SDK unavailable');
        db=firebase.firestore();
        const user=await window.GBCLicense.currentUser();
        if(!user||user.isAnonymous||!user.email||!user.emailVerified)throw new Error('Verified Firebase login required');
        let accountQuery=db.collection('accounts');
        const isOwner=String(user.email).toLowerCase()==='farid04siddiq@gmail.com';
        if(!isOwner){
          const token=await user.getIdToken(true);
          const touch=await fetch('/api/license',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({action:'member:touch',newSession:false})});
          const touchData=await touch.json().catch(()=>({}));
          if(!touch.ok||touchData.ok!==true)throw new Error(touchData.error||'Member profile unavailable');
          const profile=await db.collection('gbcRegisteredMembers').doc(user.uid).get();
          const rawTier=profile.exists?String(profile.data().accessTier||'NONE').toUpperCase():'NONE';
          const accessTier=MEMBER_ACCESS_TIERS.includes(rawTier)?rawTier:'NONE';
          if(accessTier==='NONE')throw new Error('MT5 member tier has not been assigned');
          accountQuery=accountQuery.where('minimumAccessTier','in',allowedAccountTiers(accessTier));
          memberAccessUnsub=db.collection('gbcRegisteredMembers').doc(user.uid).onSnapshot(doc=>{
            const nextRaw=doc.exists?String((doc.data()||{}).accessTier||'NONE').toUpperCase():'NONE';
            const next=MEMBER_ACCESS_TIERS.includes(nextRaw)?nextRaw:'NONE';
            if(next!==accessTier){stop(true);if(next!=='NONE')connect();}
          },()=>{stop(true);});
        }
        accountsUnsub=accountQuery.onSnapshot(snap=>chooseAccount(snap.docs),err=>{
          const status=$id('landingDataStatus');if(status)status.textContent='ACCOUNT LIST UNAVAILABLE · '+(err.code||'READ ERROR');
        });
        freshnessTimer=setInterval(paint,5000);
        sessionTimer=setInterval(async()=>{
          try{const latest=await window.GBCLicense.session();if(!latest||latest.valid!==true)stop(true);}
          catch(_){stop(true);}
        },90000);
      }catch(err){
        const label=$id('landingAccountLabel');if(label)label.textContent='ACCOUNT INTEL / LICENSE REQUIRED';
        const status=$id('landingDataStatus');if(status)status.textContent='MT5 MEMBER ACCESS REQUIRED · '+String(err&&err.message||'SIGN IN TO VIEW').toUpperCase();
      }
    }
    mountChart('OANDA:XAUUSD');
    connect();
    window.addEventListener('pagehide',()=>stop(false),{once:true});
  }
  initLiveAccountPreview();

})();
