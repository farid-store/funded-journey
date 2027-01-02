(function(){
'use strict';
const $=id=>document.getElementById(id), state={data:{firms:[],challenges:[],partnerChallenges:[],partners:[],promos:[],bestSeller:[],articles:[],news:[],reviews:[],rules:[],payouts:[],redFlags:[],blocked:[],portalSettings:{showPartnerOnlyToggle:true}},tab:'overview',market:'all',selected:new Set(),query:'',sort:'price',partnerOnly:false,activePartnerId:'',bestSellerCarousels:{}};
const esc=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const val=(x,...keys)=>{for(const k of keys)if(x&&x[k]!==undefined&&x[k]!==''&&x[k]!==null)return x[k];return '—'};
const money=v=>{const n=Number(String(v||'').replace(/[^0-9.]/g,''));return Number.isFinite(n)&&n?('$'+n.toLocaleString('en-US')):v||'—'};
const marketName=m=>({'Forex & CFD':'Forex & CFD','Futures':'Futures','Crypto Spot':'Crypto Spot','Perps':'Perps'}[m]||m||'—');
function go(tab,updateUrl=true){if(!document.getElementById('panel-'+tab))tab='overview';state.tab=tab;const labels={bestSeller:'BEST SELLER',verify:'FIRM VERIFICATION',rules:'RULES & RESTRICTIONS',payouts:'PAYOUT INTELLIGENCE',redflags:'RISK MONITOR',news:'NEWS',reviews:'TRADER REVIEWS',knowledge:'KNOWLEDGE CENTER',blocked:'ACCESS STATUS',newsletter:'NEWSLETTER',methodology:'METHODOLOGY',portfolio:'LIVE PORTFOLIO',access:'MEMBER ACCESS'};const label=$('fjMoreLabel'),trigger=$('fjMoreTrigger'),menu=$('fjMoreMenu');if(label)label.textContent=labels[tab]||'MORE RESEARCH';if(trigger){trigger.classList.toggle('active',!!labels[tab]);trigger.setAttribute('aria-expanded','false');}if(menu)menu.hidden=true;document.querySelectorAll('.fj-panel').forEach(x=>x.classList.toggle('active',x.id==='panel-'+tab));document.querySelectorAll('[data-fj-tab]').forEach(x=>x.classList.toggle('active',x.dataset.fjTab===tab));if(updateUrl&&location.hash!=='#'+tab)history.pushState({tab},'','#'+tab);renderTab();const panel=document.getElementById('panel-'+tab);if(panel&&updateUrl)panel.scrollIntoView({behavior:'smooth',block:'start'});}
function applyPortalSettings(){const p=state.data.portalSettings||{};const set=(id,v)=>{const el=$(id);if(el&&v)el.textContent=v;};set('fjHeroEyebrow',p.heroEyebrow);set('fjHeroTitle',p.heroTitle);set('fjHeroSubtitle',p.heroSubtitle);const brand=document.querySelector('.fj-brand');if(brand&&p.brandName)brand.firstChild.textContent=p.brandName;const root=document.documentElement;if(/^#[0-9a-f]{6}$/i.test(p.accentColor||''))root.style.setProperty('--fj-gold',p.accentColor);const ann=$('fjAnnouncement');if(ann){ann.textContent=p.announcement||'';ann.hidden=!(p.showAnnouncement&&p.announcement);}const stats=document.querySelector('.fj-hero-stats');if(stats)stats.hidden=p.showHeroStats===false;const coverage=document.querySelector('#panel-overview .fj-market-coverage-wrap');if(coverage)coverage.hidden=p.showMarketCoverage===false;if($('partnerFilterWrap'))$('partnerFilterWrap').hidden=p.showPartnerOnlyToggle!==true;}
const LANDING_DEFAULTS={
 eyebrow:'GOLDEN BREAK CAPITAL · TRADING INTELLIGENCE',
 headline:'A clearer view of every trading decision.',
 subheadline:'One workspace for market structure, account intelligence, trade management, and historical analysis.',
 description:'A focused trading environment built around data, discipline, and execution.',
 ctaLabel:'ACCESS FULL TERMINAL'
};
async function loadSiteNotice(){
 try{
  const response=await fetch('/api/license',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'public:settings'})});
  const settings=await response.json();
  if(!response.ok||!settings.ok)return;
  const main=document.querySelector('.fj-main'),footer=document.querySelector('.fj-footer');
  if(!main)return;
  main.querySelectorAll('[data-fj-site-notice]').forEach(el=>el.remove());
  const addNotice=(title,body,tone)=>{
   const el=document.createElement('div');el.className='fj-notice '+tone;el.dataset.fjSiteNotice='true';el.setAttribute('role','status');
   const heading=document.createElement('strong');heading.textContent=title;
   const message=document.createElement('span');message.textContent=body;
   el.append(heading,message);main.prepend(el);
  };
  const announcement=settings.announcement||{};
  if(announcement.enabled&&(announcement.title||announcement.body))addNotice(announcement.title||'Pengumuman',announcement.body||'','info');
  if(settings.maintenance===true||settings.globalEnabled===false)addNotice('Terminal sedang nonaktif sementara','Riset di halaman ini tetap bisa dibuka. Coba akses terminal lagi nanti.','warn');
  const landing=settings.landing||{};
  const setText=(id,value)=>{const el=$(id);if(el&&value)el.textContent=value;};
  setText('accessPanelEyebrow',landing.eyebrow);
  setText('accessPanelTitle',landing.headline);
  setText('accessPanelSubtitle',[landing.subheadline,landing.description].filter(Boolean).join(' '));
  setText('accessPanelCta',landing.ctaLabel);
  const accessNotice=$('accessPanelNotice');
  if(accessNotice){
   const unavailable=settings.globalEnabled===false||settings.maintenance===true;
   accessNotice.hidden=!unavailable;
   accessNotice.classList.toggle('warn',unavailable);
   accessNotice.classList.toggle('info',!unavailable);
   accessNotice.textContent=unavailable?'Terminal sedang dalam maintenance atau akses sementara dinonaktifkan. Halaman riset tetap tersedia.':'';
  }
  const supportUrl=String(landing.supportUrl||'').trim();
  const existing=footer&&footer.querySelector('[data-fj-support-link]');
  if(existing)existing.remove();
  if(footer&&/^(https:\/\/|mailto:)/i.test(supportUrl)){
   const link=document.createElement('a');link.dataset.fjSupportLink='true';link.href=supportUrl;link.textContent='Hubungi dukungan';
   link.rel='noopener noreferrer';if(/^https:\/\//i.test(supportUrl)){link.target='_blank';}
   footer.appendChild(link);
  }
 }catch(error){console.warn('[Funded Journey] gagal memuat pengumuman publik.',error);}
}
function initPublicPortfolio(){
 const content=$('publicPortfolioContent'),empty=$('publicPortfolioEmpty'),unavailable=$('publicPortfolioUnavailable'),status=$('publicPortfolioStatus');
 if(!content||!empty||!unavailable)return;
 let loading=false,hasRendered=false;
 const setText=(id,value)=>{const node=$(id);if(node)node.textContent=value;};
 const number=value=>{const parsed=Number(value);return Number.isFinite(parsed)?parsed:0;};
 const money=(value,currency)=>{
  const code=/^[A-Z]{3}$/.test(String(currency||''))?String(currency).toUpperCase():'USD';
  try{return new Intl.NumberFormat('id-ID',{style:'currency',currency:code,maximumFractionDigits:2}).format(number(value));}
  catch(_){return number(value).toLocaleString('id-ID',{maximumFractionDigits:2})+' '+code;}
 };
 const dateLabel=value=>{
  if(!value)return '—';
  const date=new Date(value);
  return Number.isNaN(date.getTime())?'—':date.toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});
 };
 function renderCurve(raw){
  const points=(Array.isArray(raw)?raw:[]).map(point=>({ts:number(point.ts),balance:number(point.balance),equity:number(point.equity)})).filter(point=>point.ts>0);
  const area=$('publicPortfolioEquityArea'),equityLine=$('publicPortfolioEquityLine'),balanceLine=$('publicPortfolioBalanceLine'),chartEmpty=$('publicPortfolioChartEmpty');
  if(!area||!equityLine||!balanceLine)return;
  if(points.length<2){
   area.setAttribute('d','');equityLine.setAttribute('d','');balanceLine.setAttribute('d','');
   if(chartEmpty)chartEmpty.hidden=false;
   setText('publicPortfolioCurveStart','—');setText('publicPortfolioCurveEnd','—');
   return;
  }
  if(chartEmpty)chartEmpty.hidden=true;
  const values=points.flatMap(point=>[point.balance,point.equity]).filter(Number.isFinite);
  let min=Math.min(...values),max=Math.max(...values);
  if(max-min<0.000001){const pad=Math.max(Math.abs(max)*0.01,1);min-=pad;max+=pad;}
  const x=index=>20+(index/(points.length-1))*960;
  const y=value=>225-((value-min)/(max-min))*205;
  const toPath=key=>points.map((point,index)=>(index?'L':'M')+x(index).toFixed(2)+' '+y(point[key]).toFixed(2)).join(' ');
  const equityPath=toPath('equity'),balancePath=toPath('balance');
  area.setAttribute('d',equityPath+' L 980 235 L 20 235 Z');
  equityLine.setAttribute('d',equityPath);
  balanceLine.setAttribute('d',balancePath);
  setText('publicPortfolioCurveStart',dateLabel(points[0].ts));
  setText('publicPortfolioCurveEnd',dateLabel(points[points.length-1].ts));
 }
 function render(data){
  const p=data.portfolio||{};
  content.hidden=false;empty.hidden=true;unavailable.hidden=true;hasRendered=true;
  setText('publicPortfolioName',p.displayName||'Golden Break Capital · Live Portfolio');
  setText('publicPortfolioBalance',money(p.balance,p.currency));
  setText('publicPortfolioEquity',money(p.equity,p.currency));
  setText('publicPortfolioFloating',money(p.floatingPnl,p.currency));
  setText('publicPortfolioRealized',money(p.realizedPnl,p.currency));
  setText('publicPortfolioWinRate',p.winRate===null||p.winRate===undefined?'—':number(p.winRate).toFixed(1)+'%');
  setText('publicPortfolioTrades',number(p.totalTrades).toLocaleString('id-ID'));
  setText('publicPortfolioWins',number(p.wins).toLocaleString('id-ID'));
  setText('publicPortfolioLosses',number(p.losses).toLocaleString('id-ID'));
  setText('publicPortfolioFreshness','Snapshot terakhir: '+dateLabel(p.updatedAt));
  setText('publicPortfolioCoverage',p.metricsCoverage||'METRIC COVERAGE');
  setText('publicPortfolioUpdated',p.updatedAt?'Updated '+dateLabel(p.updatedAt):'Snapshot belum memiliki timestamp');
  const stateName=String(p.accountStatus||'OFFLINE').toUpperCase();
  setText('publicPortfolioState',stateName);
  if(status){status.textContent=stateName;status.className='fj-tag fj-portfolio-status '+stateName.toLowerCase();}
  renderCurve(p.equityCurve);
 }
 async function refresh(){
  if(loading||document.hidden)return;
  loading=true;
  try{
   const response=await fetch('/api/license',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'public:portfolio'})});
   const data=await response.json().catch(()=>({}));
   if(!response.ok||data.ok!==true)throw new Error(data.error||'Public portfolio request failed');
   if(data.enabled!==true){
    content.hidden=true;unavailable.hidden=true;empty.hidden=false;
    if(status){status.textContent='NOT PUBLISHED';status.className='fj-tag fj-portfolio-status offline';}
    setText('publicPortfolioUpdated','Belum diaktifkan oleh Owner');
   }else if(data.available!==true){
    content.hidden=true;empty.hidden=true;unavailable.hidden=false;
    setText('publicPortfolioUnavailableText',data.message||'Snapshot akun publik belum tersedia. Data akan muncul setelah akun MT5 mengirim pembaruan.');
    if(status){status.textContent='DATA UNAVAILABLE';status.className='fj-tag fj-portfolio-status offline';}
   }else render(data);
  }catch(error){
   if(!hasRendered){
    content.hidden=true;empty.hidden=true;unavailable.hidden=false;
    setText('publicPortfolioUnavailableText','Tidak dapat memuat portfolio saat ini. '+String(error.message||'Silakan coba kembali.'));
   }
   if(status){status.textContent='CONNECTION ISSUE';status.className='fj-tag fj-portfolio-status offline';}
  }finally{loading=false;}
 }
 refresh();
 window.setInterval(refresh,30000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
}
async function load(){try{const r=await fetch('/api/prop-intel?action=public',{cache:'no-store'});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Gagal memuat database');state.data=d.data||state.data;applyPortalSettings();}catch(e){console.warn('[Funded Journey]',e);$('dataStatus').textContent='Database belum terhubung. Admin perlu mempublikasikan data terlebih dahulu.';}renderAll();await loadSiteNotice();}
function firmName(x){return val(x,'firm','name','company')}
function firmKey(v){return String(v||'').normalize('NFKD').toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'').replace(/(futures|perps|perpetuals?|cryptospot|spot)$/,'');}
function sameFirm(a,b){return firmKey(a)===firmKey(b);}
function getChallenges(){return state.partnerOnly?(state.data.partnerChallenges||[]):(state.data.challenges||[])}
function filtered(){let a=getChallenges().filter(x=>(!state.activePartnerId||x.partnerId===state.activePartnerId)&&(state.market==='all'||x.market===state.market)&&(!state.query||JSON.stringify(x).toLowerCase().includes(state.query.toLowerCase())));const size=$('filterSize')?.value||'',type=$('filterType')?.value||'',dd=$('filterDD')?.value||'';if(size)a=a.filter(x=>String(val(x,'Akun','Account','account','accountSize')).toLowerCase().includes(size.toLowerCase()));if(type)a=a.filter(x=>String(val(x,'Tipe','Type','type')).toLowerCase().includes(type.toLowerCase()));if(dd)a=a.filter(x=>String(val(x,'Tipe DD','Drawdown Type','drawdownType')).toLowerCase().includes(dd.toLowerCase()));const budget=Number($('filterBudget')?.value||0);if(budget)a=a.filter(x=>{const n=Number(String(val(x,'Diskon IDR','Normal IDR')).replace(/[^0-9]/g,''));return n>0&&n<=budget;});const ruleFilter=(firm,key,mode)=>{const r=(state.data.rules||[]).find(v=>sameFirm(v.firm||v.name,firm));if(!r||!r.rules)return false;const entry=Object.entries(r.rules).find(([k])=>key.test(k));if(!entry)return false;const t=String(entry[1]).toLowerCase(),restricted=/dilarang|tidak boleh|not allowed|banned|prohibited/.test(t),allowed=/boleh|allowed|diizinkan|yes/.test(t)&&!restricted;return mode==='allowed'?allowed:restricted;};const nf=$('filterNews')?.value||'',ef=$('filterEA')?.value||'',wf=$('filterWeekend')?.value||'',cf=$('filterCrypto')?.value||'';if(nf)a=a.filter(x=>ruleFilter(x.firm,/news/i,nf));if(ef)a=a.filter(x=>ruleFilter(x.firm,/EA|bot|autom/i,ef));if(wf)a=a.filter(x=>ruleFilter(x.firm,/weekend/i,wf));if(cf==='yes')a=a.filter(x=>/crypto|usdc|btc|eth/i.test(String(val(x,'paymentMethods','paymentMethod','Metode pembayaran'))));const sort=$('sortChallenge')?.value||'price';a.sort((x,y)=>{if(sort==='firm')return firmName(x).localeCompare(firmName(y));if(sort==='rating'){const rx=Number((state.data.firms||[]).find(f=>sameFirm(f.name||f.firm,x.firm))?.trustpilotRating||0),ry=Number((state.data.firms||[]).find(f=>String(f.name||f.firm).toLowerCase()===String(y.firm).toLowerCase())?.trustpilotRating||0);return ry-rx;}if(sort==='size')return String(val(y,'Akun','Account','account')).localeCompare(String(val(x,'Akun','Account','account')));const k=sort==='normal'?'Normal USD':'Diskon USD';return (parseFloat(String(val(x,k)).replace(/[^0-9.]/g,''))||999999)-(parseFloat(String(val(y,k)).replace(/[^0-9.]/g,''))||999999)});return a;}
function renderChallenges(){const a=filtered();const chip=$('activePartnerFilter');if(chip){const partner=(state.data.partners||[]).find(p=>p.id===state.activePartnerId);chip.hidden=!partner;chip.innerHTML=partner?'<span>Showing challenges for <b>'+esc(partner.name)+'</b></span><button type="button" class="fj-clear-filter" data-clear-partner>SHOW ALL FIRMS ×</button>':'';}$('challengeCount').textContent=a.length+' challenge'+(state.activePartnerId?' · Partner: '+((state.data.partners||[]).find(p=>p.id===state.activePartnerId)?.name||'Selected'):'');const market=state.market;let keys;if(market==='Forex & CFD')keys=['Program','Akun','Tipe','Target','Daily Loss','Max Loss','Tipe DD','Lev. XAUUSD','Split','Payout','Normal USD','Diskon USD','Diskon IDR'];else if(market==='Futures')keys=['Program','Akun','Tipe','Target','Daily Limit','Max Loss','Tipe DD','Max Kontrak','Aktivasi','Tagihan','Split','Payout','Normal USD','Diskon USD','Diskon IDR'];else if(market==='Crypto Spot')keys=['Program','Akun','Tipe','Target','Max Loss','Tipe DD','Exchange','Pair','Leverage','Split','Payout','Normal USD','Diskon USD','Diskon IDR'];else if(market==='Perps')keys=['Program','Akun','Tipe','Target','Daily Loss','Max Loss','Leverage','Venue','Split','Payout','Normal USD','Diskon USD','Diskon IDR'];else keys=['Program','Akun','Tipe','Target','Max Loss','Tipe DD','Normal USD','Diskon USD','Diskon IDR','Split','Payout'];const sample=a[0]||{};keys=keys.filter(k=>sample[k]!==undefined||['Program','Akun','Diskon USD'].includes(k));$('challengeHead').innerHTML='<tr><th>Compare</th><th>Firm</th><th>Rating</th>'+keys.map(k=>'<th>'+esc(k)+'</th>').join('')+'<th>Detail</th></tr>';$('challengeRows').innerHTML=a.slice(0,1000).map(x=>{const id=x.id||[x.firm,x.market,x.Program||x.program,x.Akun||x.account].join('-');const fm=(state.data.firms||[]).find(f=>String(f.name||f.firm).toLowerCase()===String(x.firm).toLowerCase());return '<tr><td><input type="checkbox" data-compare="'+esc(id)+'" '+(state.selected.has(id)?'checked':'')+'></td><td><span class="fj-firm">'+esc(firmName(x))+'</span><span class="fj-sub">'+esc(marketName(x.market))+'</span></td><td>'+esc(fm?.trustpilotRating||'—')+'</td>'+keys.map(k=>'<td>'+esc(val(x,k))+'</td>').join('')+'<td><button class="fj-btn ghost" data-detail="'+esc(id)+'">DETAIL</button></td></tr>';}).join('')||'<tr><td colspan="'+(keys.length+4)+'"><div class="fj-empty">Belum ada challenge untuk filter ini. Admin dapat mengimpor dataset melalui dashboard.</div></td></tr>';updateCompare();}
function updateCompare(){const ids=[...state.selected];$('compareBar').classList.toggle('show',ids.length>0);$('compareCount').textContent=ids.length+' dipilih';}
function renderPromo(){const a=state.data.partners||[];$('promoGrid').innerHTML=a.map(x=>'<article class="fj-card"><div class="fj-card-top"><span class="fj-tag">'+esc(x.group==='broker'?'Broker Partner':'Prop Firm Partner')+'</span><span class="fj-tag green">Golden Break Partner</span></div><h3>'+esc(x.name)+'</h3><p>'+esc(x.tagline||'Official partner of Golden Break Capital.')+'</p>'+(x.code?'<div class="fj-code"><span>'+esc(x.code)+'</span><button data-copy="'+esc(x.code)+'">COPY</button></div>':'<p class="fj-sub">Tidak ada kode promo yang dipublikasikan.</p>')+(x.logo?'<img class="fj-partner-logo" src="'+esc(x.logo)+'" alt="'+esc(x.name)+'" loading="lazy">':'')+'<a class="fj-btn primary" target="_blank" rel="noopener sponsored nofollow" href="'+esc(x.url)+'">BUKA PARTNER ↗</a></article>').join('')||'<div class="fj-empty">Belum ada partner resmi yang dipublikasikan dari Firestore config/partners.</div>';}
function renderSummary(value){const raw=String(value||'').trim();if(!raw)return '<p class="fj-card-summary-empty">No summary provided.</p>';if(raw.length<=250)return '<p class="fj-card-summary-text">'+esc(raw)+'</p>';let preview=raw.slice(0,245);preview=preview.replace(/\s+\S*$/,'');return '<div class="fj-card-summary"><p class="fj-card-summary-text">'+esc(preview)+'…</p><details class="fj-summary-more"><summary>READ FULL NOTES</summary><p>'+esc(raw)+'</p></details></div>';}
function renderFirms(){const a=state.data.firms||[];$('firmGrid').innerHTML=a.map(x=>'<article class="fj-card fj-profile-card"><div class="fj-card-top"><span class="fj-tag">'+esc(val(x,'country','market'))+'</span><span class="fj-tag">'+esc(val(x,'status','verificationStatus'))+'</span></div><h3>'+esc(val(x,'name','firm'))+'</h3>'+renderSummary(val(x,'description','summary'))+'<div class="fj-detail-grid"><div class="fj-detail"><small>Markets</small><b>'+esc(val(x,'markets','market'))+'</b></div><div class="fj-detail"><small>Website</small><b>'+esc(val(x,'website'))+'</b></div><div class="fj-detail"><small>Checked</small><b>'+esc(val(x,'checkedAt'))+'</b></div></div><button class="fj-btn ghost" data-firm="'+esc(x.id||x.name)+'">VIEW PROFILE</button></article>').join('')||'<div class="fj-empty">Direktori prop firm masih kosong. Tambahkan melalui Admin Dashboard.</div>';}
function renderVerify(){const a=state.data.firms||[];$('verifyGrid').innerHTML=a.map(x=>'<article class="fj-card fj-profile-card"><div class="fj-card-top"><span class="fj-tag">'+esc(x.komdigiStatus||'Status unknown')+'</span><span class="fj-tag '+(x.redFlag?'red':'green')+'">'+(x.redFlag?'Risk note recorded':'No major issue recorded')+'</span></div><h3>'+esc(x.name||x.firm)+'</h3>'+renderSummary(x.description||'')+'<div class="fj-detail-grid"><div class="fj-detail"><small>Markets</small><b>'+esc(val(x,'markets'))+'</b></div><div class="fj-detail"><small>Legal Entity</small><b>'+esc(val(x,'legalEntity'))+'</b></div><div class="fj-detail"><small>Regulatory Status</small><b>'+esc(val(x,'regulatoryStatus'))+'</b></div><div class="fj-detail"><small>Checked</small><b>'+esc(val(x,'checkedAt'))+'</b></div></div><p class="fj-sub">'+esc(val(x,'securitySummary'))+'</p>'+(x.website?'<a class="fj-btn ghost" target="_blank" rel="noopener" href="'+esc(x.website)+'">OFFICIAL WEBSITE ↗</a>':'')+'</article>').join('')||'<div class="fj-empty">Belum ada data pemeriksaan firm.</div>';}
function splitResearchText(raw){const text=String(raw||'').replace(/\r/g,'').trim();if(!text)return[];return text.split(/\s+·\s+|\n+/).flatMap(part=>part.split(/(?<=[.!?])\s+(?=[A-Z0-9][A-Za-z0-9 &/'()–-]{2,42}:)/)).map(v=>v.trim()).filter(Boolean).map(v=>{const m=v.match(/^([^:]{3,58}):\s*([\s\S]*)$/);return {label:m?m[1].trim():'Research note',body:m?m[2].trim():v};});}
function researchSegments(x,key){if(key==='rules'&&x.rules&&typeof x.rules==='object')return Object.entries(x.rules).map(([label,body])=>({label,body:String(body)}));return splitResearchText(x.summary||x.description||x.notes||x.content||'');}
function renderResearchPoint(item){const body=String(item.body||'').trim();if(body.length<=230)return '<div class="fj-research-point"><small>'+esc(item.label)+'</small><p>'+esc(body)+'</p></div>';let preview=body.slice(0,210).replace(/\s+\S*$/,'');return '<div class="fj-research-point"><small>'+esc(item.label)+'</small><p>'+esc(preview)+'…</p><details class="fj-point-more"><summary>READ DETAIL</summary><p>'+esc(body)+'</p></details></div>';}
function renderResearchCard(x,key){const parts=researchSegments(x,key),visible=parts.slice(0,4),extra=parts.slice(4),status=x.verificationStatus||'Research note';return '<article class="fj-card fj-research-card"><div class="fj-card-top"><span class="fj-tag">'+esc(status)+'</span><span class="fj-sub">'+esc(x.checkedAt||x.sourceDate||x.updatedAt||'')+'</span></div><h3>'+esc(val(x,'title','name','firm'))+'</h3><div class="fj-research-points">'+visible.map(renderResearchPoint).join('')+'</div>'+(extra.length?'<details class="fj-research-more"><summary>VIEW ALL '+parts.length+' POINTS</summary><div class="fj-research-points">'+extra.map(renderResearchPoint).join('')+'</div></details>':'')+(x.source?'<div class="fj-research-source">SOURCE · '+esc(x.source)+'</div>':'')+'</article>';}
function renderGeneric(key,id){const a=(state.data[key]||[]).filter(x=>x.published!==false);$(id).innerHTML=a.map(x=>key==='rules'||key==='payouts'?renderResearchCard(x,key):'<article class="fj-card"><div class="fj-card-top"><span class="fj-tag">'+esc(val(x,'category','market','status','verificationStatus'))+'</span><span class="fj-sub">'+esc(val(x,'checkedAt','sourceDate','updatedAt'))+'</span></div><h3>'+esc(val(x,'title','name','firm'))+'</h3>'+renderSummary(val(x,'summary','description','notes','content'))+(x.url?'<a class="fj-btn ghost" target="_blank" rel="noopener" href="'+esc(x.url)+'">READ MORE ↗</a>':'')+'</article>').join('')||'<div class="fj-empty">Belum ada konten yang dipublikasikan admin.</div>';}
function renderOverview(){const d=state.data,props=(d.partners||[]).filter(x=>x.group==='prop');renderBestSellerCarousels();$('statFirms').textContent=(d.firms||[]).length;$('statChallenges').textContent=(d.challenges||[]).length;$('statPromos').textContent=(d.partners||[]).filter(x=>x.code).length;$('statMarkets').textContent='4';$('featuredPromos').innerHTML=props.map(x=>{const count=(d.partnerChallenges||[]).filter(c=>c.partnerId===x.id).length;return '<article class="fj-card"><div class="fj-card-top"><span class="fj-tag">Prop Firm Partner</span><span class="fj-tag">'+count+' challenge</span></div><h3>'+esc(x.name)+'</h3><p>'+esc(x.tagline||'Official partner of Golden Break Capital.')+'</p>'+(x.code?'<div class="fj-code"><span>'+esc(x.code)+'</span><button data-copy="'+esc(x.code)+'">COPY</button></div>':'<p class="fj-sub">Kode promo belum tersedia.</p>')+'<button class="fj-btn primary" data-partner-view="'+esc(x.id)+'">LIHAT CHALLENGE ↗</button></article>';}).join('')||'<div class="fj-empty">Belum ada prop firm partner yang tersimpan di Firestore config/partners.</div>';}
function bestSellerEntries(){return (state.data.bestSeller||[]).filter(x=>x&&x.published!==false&&x.deleted!==true).slice().sort((a,b)=>(Number(a.sortOrder)||9999)-(Number(b.sortOrder)||9999)||String(a.title||'').localeCompare(String(b.title||'')));}
function bestSellerLinked(x){const type=x.sourceType||'custom',id=x.sourceId||'';if(type==='challenge')return (state.data.challenges||[]).find(v=>v.id===id)|| (state.data.partnerChallenges||[]).find(v=>v.id===id)||x.sourceSnapshot||null;if(type==='partner')return (state.data.partners||[]).find(v=>v.id===id)||x.sourceSnapshot||null;return x.sourceSnapshot||null;}
function bestSellerCard(x,index,total){
 const type=x.sourceType||'custom',source=bestSellerLinked(x),title=x.title||(source&&(source.firm||source.name||source.Program||source.program))||'Featured selection';
 const label=x.label||(type==='challenge'?source?.market:type==='partner'?(source?.group==='broker'?'BROKER PARTNER':'PROP FIRM PARTNER'):'EDITORIAL PICK');
 let description=x.description||'';
 if(!description&&source)description=type==='challenge'?[source.Program||source.program,source.Akun||source.account,source.Tipe||source.type].filter(Boolean).join(' · '):(source.tagline||'Official partner offer');
 if(!description&&x.sourceName)description=x.sourceName;
 let action='';
 if(type==='challenge'&&source&&source.id)action='<button class="fj-best-cta" type="button" data-bs-challenge="'+esc(source.id)+'">VIEW CHALLENGE ↗</button>';
 else if((type==='partner'||type==='challenge')&&(x.url||source?.url))action='<a class="fj-best-cta" href="'+esc(x.url||source.url)+'" target="_blank" rel="noopener sponsored nofollow">VISIT OFFER ↗</a>';
 else if(type==='partner'&&source?.url)action='<a class="fj-best-cta" href="'+esc(source.url)+'" target="_blank" rel="noopener sponsored nofollow">VISIT PARTNER ↗</a>';
 else if(x.url)action='<a class="fj-best-cta" href="'+esc(x.url)+'" target="_blank" rel="noopener">EXPLORE OFFER ↗</a>';
 return '<article class="fj-best-card"><div class="fj-best-card-meta"><span>'+esc(label)+'</span><span>'+String(index+1).padStart(2,'0')+' / '+total+'</span></div><div class="fj-best-card-rule"></div><h3>'+esc(title)+'</h3><p>'+esc(description||'Selected by the Funded Journey editorial team.')+'</p>'+(type==='partner'&&source?.code?'<div class="fj-best-code"><span>'+esc(source.code)+'</span><button type="button" data-copy="'+esc(source.code)+'">COPY</button></div>':'')+'<div class="fj-best-card-foot">'+action+'</div></article>';
}
function updateBestSellerCounter(carousel){
 if(!carousel)return;
 const total=carousel.entries.length;
 const current=total>1?((carousel.position-1+total)%total):0;
 if(carousel.count)carousel.count.textContent='SELECTION '+String(current+1).padStart(2,'0')+' / '+String(total).padStart(2,'0');
 carousel.track.querySelectorAll('.fj-best-slide').forEach((slide,index)=>slide.classList.toggle('is-current',index===carousel.position));
}
function setBestSellerPosition(carousel,animate){
 if(!carousel||!carousel.track)return false;
 const first=carousel.track.querySelector('.fj-best-slide');
 if(!first)return false;
 const width=first.getBoundingClientRect().width;
 const styles=window.getComputedStyle(carousel.track);
 const gap=parseFloat(styles.columnGap||styles.gap||'0')||0;
 const step=width+gap;
 if(!step)return false;
 carousel.step=step;
 carousel.track.style.transition=animate?'':'none';
 carousel.track.style.transform='translate3d('+(-carousel.position*step)+'px,0,0)';
 if(!animate)window.requestAnimationFrame(()=>{if(carousel.track)carousel.track.style.transition='';});
 updateBestSellerCounter(carousel);
 return true;
}
function settleBestSeller(carousel){
 if(!carousel)return;
 const total=carousel.entries.length;
 if(total>1&&carousel.position===0){carousel.position=total;setBestSellerPosition(carousel,false);}
 else if(total>1&&carousel.position===total+1){carousel.position=1;setBestSellerPosition(carousel,false);}
 carousel.animating=false;
 updateBestSellerCounter(carousel);
}
function renderBestSellerMount(trackId,countId){
 const track=$(trackId),count=$(countId);
 if(!track)return;
 const entries=bestSellerEntries();
 if(!entries.length){
  track.innerHTML='<div class="fj-best-empty">Belum ada Best Seller yang dipublikasikan. Admin dapat memilih challenge, partner, atau custom offer dari dashboard.</div>';
  if(count)count.textContent='NO ACTIVE PICKS';
  delete state.bestSellerCarousels[trackId];
  return;
 }
 const signature=entries.map(x=>String(x.id||x.title||x.name||'')).join('|');
 let carousel=state.bestSellerCarousels[trackId];
 if(carousel&&carousel.signature===signature&&carousel.track===track&&track.isConnected){
  carousel.entries=entries;carousel.count=count;carousel.animating=false;
  setBestSellerPosition(carousel,false);
  return;
 }
 const extended=entries.length>1?[entries[entries.length-1],...entries,entries[0]]:entries;
 track.innerHTML=extended.map((entry,index)=>{
  const clone=entries.length>1&&(index===0||index===extended.length-1);
  const entryIndex=entries.length>1?(index===0?entries.length-1:index===extended.length-1?0:index-1):index;
  return '<div class="fj-best-slide" role="group" aria-roledescription="slide"'+(clone?' aria-hidden="true" inert data-bs-clone="true"':'')+'>'+bestSellerCard(entry,entryIndex,entries.length)+'</div>';
 }).join('');
 carousel={trackId,track,count,entries,signature,position:entries.length>1?1:0,animating:false,paused:false,step:0};
 state.bestSellerCarousels[trackId]=carousel;
 track.addEventListener('transitionend',event=>{
  if(event.propertyName!=='transform')return;
  settleBestSeller(carousel);
 });
 setBestSellerPosition(carousel,false);
 let pointerX=null;
 track.addEventListener('pointerdown',event=>{if(event.pointerType==='mouse'&&event.button!==0)return;pointerX=event.clientX;});
 track.addEventListener('pointerup',event=>{
  if(pointerX===null)return;
  const delta=event.clientX-pointerX;pointerX=null;
  if(Math.abs(delta)>45)stepBestSeller(delta<0?1:-1,trackId);
 });
 track.addEventListener('pointercancel',()=>{pointerX=null;});
}
function renderBestSellerCarousels(){
 renderBestSellerMount('homeBestSellerTrack','homeBestSellerCount');
 renderBestSellerMount('pageBestSellerTrack','pageBestSellerCount');
}
function stepBestSeller(direction,trackId){
 const carousel=state.bestSellerCarousels[trackId];
 if(!carousel||carousel.entries.length<2||carousel.animating||!carousel.step)return;
 carousel.position+=direction;
 carousel.animating=true;
 const reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 setBestSellerPosition(carousel,!reduced);
 if(reduced)settleBestSeller(carousel);
}
function renderTab(){if(state.tab==='challenges')renderChallenges();if(state.tab==='promos')renderPromo();if(state.tab==='bestSeller')renderBestSellerCarousels();if(state.tab==='firms')renderFirms();if(state.tab==='verify')renderVerify();if(state.tab==='rules')renderGeneric('rules','rulesGrid');if(state.tab==='payouts')renderGeneric('payouts','payoutGrid');if(state.tab==='news')renderGeneric('news','newsGrid');if(state.tab==='redflags')renderGeneric('redFlags','redflagGrid');if(state.tab==='reviews')renderGeneric('reviews','reviewGrid');if(state.tab==='knowledge')renderGeneric('articles','articleGrid');if(state.tab==='blocked')renderGeneric('blocked','blockedGrid');if(state.tab==='methodology'){state.data.methodology=(state.data.methodology||[]).slice().sort((x,y)=>(Number(x.sortOrder)||9999)-(Number(y.sortOrder)||9999));renderGeneric('methodology','methodologyGrid');}}
function populateFilters(){const a=getChallenges();const set=(key,field)=>{const el=$(key),old=el.value,vals=[...new Set(a.map(x=>String(val(x,field)).trim()).filter(x=>x&&x!=='—'))].sort();el.innerHTML='<option value="">All '+(key==='filterSize'?'account sizes':key==='filterType'?'challenge types':'drawdown types')+'</option>'+vals.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('');if(vals.includes(old))el.value=old;};set('filterSize','Akun');set('filterType','Tipe');set('filterDD','Tipe DD');}
function renderAll(){populateFilters();renderOverview();renderTab();$('dataStatus').textContent=state.data.challenges.length+' challenge database · '+state.data.firms.length+' firm riset · '+state.data.partners.length+' partner resmi · '+state.data.promos.length+' kode partner';}
function showDetail(id){const x=getChallenges().find(v=>(v.id||[v.firm,v.market,v.Program||v.program,v.Akun||v.account].join('-'))===id);if(!x)return;const rows=Object.entries(x).filter(([k,v])=>v!==''&&v!==null&&k!=='id'&&!['partnerId','partnerName','partnerUrl','partnerCode'].includes(k)).map(([k,v])=>'<div class="fj-detail"><small>'+esc(k)+'</small><b>'+esc(typeof v==='object'?JSON.stringify(v):v)+'</b></div>').join('');const rule=(state.data.rules||[]).find(v=>sameFirm(v.firm||v.name,x.firm||x.name));const ruleRows=rule&&rule.rules?Object.entries(rule.rules).map(([k,v])=>'<div class="fj-detail"><small>'+esc(k)+'</small><b>'+esc(typeof v==='object'?JSON.stringify(v):v)+'</b></div>').join(''):'<p class="fj-sub">Belum ada ringkasan aturan terpisah untuk firm ini di dataset.</p>';$('detailContent').innerHTML='<button class="fj-modal-close" data-close>×</button><div class="fj-kicker">'+esc(x.market)+'</div><h2>'+esc(firmName(x))+' · '+esc(val(x,'Program','program'))+'</h2><h3>Challenge details & pricing</h3><div class="fj-detail-grid">'+rows+'</div><h3>Firm rules</h3><div class="fj-detail-grid">'+ruleRows+'</div><p class="fj-disclosure">Informasi challenge, harga, dan aturan bersumber dari dataset riset internal. Verifikasi ulang ketentuan terbaru di situs resmi perusahaan sebelum membeli.</p>';$('detailModal').classList.add('open');}
document.addEventListener('click',e=>{const next=e.target.closest('[data-bs-next]');if(next){stepBestSeller(1);return;}const prev=e.target.closest('[data-bs-prev]');if(prev){stepBestSeller(-1);return;}const bestChallenge=e.target.closest('[data-bs-challenge]');if(bestChallenge){const id=bestChallenge.dataset.bsChallenge;state.partnerOnly=false;state.activePartnerId='';showDetail(id);return;}const partnerView=e.target.closest('[data-partner-view]');if(partnerView){state.partnerOnly=true;state.activePartnerId=partnerView.dataset.partnerView;state.market='all';state.query='';state.selected.clear();if($('challengeSearch'))$('challengeSearch').value='';if($('onlyOurPartners'))$('onlyOurPartners').checked=true;['filterSize','filterType','filterDD','filterBudget','filterNews','filterEA','filterWeekend','filterCrypto'].forEach(id=>{if($(id))$(id).value='';});document.querySelectorAll('[data-market]').forEach(x=>x.classList.toggle('active',x.dataset.market==='all'));populateFilters();go('challenges');return;}const clearPartner=e.target.closest('[data-clear-partner]');if(clearPartner){state.activePartnerId='';state.partnerOnly=false;if($('onlyOurPartners'))$('onlyOurPartners').checked=false;populateFilters();renderChallenges();return;}const t=e.target.closest('[data-fj-tab]');if(t){if(t.dataset.fjTab!=='challenges'&&!t.dataset.setMarket){state.activePartnerId='';state.partnerOnly=false;if($('onlyOurPartners'))$('onlyOurPartners').checked=false;}if(t.dataset.setMarket){state.market=t.dataset.setMarket;document.querySelectorAll('[data-market]').forEach(x=>x.classList.toggle('active',x.dataset.market===state.market));}go(t.dataset.fjTab);}const f=e.target.closest('[data-firm]');if(f){const x=(state.data.firms||[]).find(v=>(v.id||v.name)===f.dataset.firm);if(x){$('detailContent').innerHTML='<button class="fj-modal-close" data-close>×</button><div class="fj-kicker">PROP FIRM PROFILE</div><h2>'+esc(x.name||x.firm)+'</h2><p>'+esc(x.description||x.summary||'')+'</p><div class="fj-detail-grid">'+Object.entries(x).filter(([k,v])=>!['id','name','firm','description','summary'].includes(k)&&v!==''&&v!==null).map(([k,v])=>'<div class="fj-detail"><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>').join('')+'</div>';$('detailModal').classList.add('open');}}const d=e.target.closest('[data-detail]');if(d)showDetail(d.dataset.detail);const c=e.target.closest('[data-copy]');if(c){navigator.clipboard?.writeText(c.dataset.copy);c.textContent='COPIED';}if(e.target.matches('[data-close]')||e.target.id==='detailModal')$('detailModal').classList.remove('open');if(e.target.id==='compareOpen'||e.target.closest('#compareOpen')){const ids=[...state.selected];const a=getChallenges().filter(x=>ids.includes(x.id||[x.firm,x.market,x.Program||x.program,x.Akun||x.account].join('-')));$('detailContent').innerHTML='<button class="fj-modal-close" data-close>×</button><h2>Side-by-side comparison</h2><div class="fj-table-wrap"><table class="fj-table"><thead><tr><th>Field</th>'+a.map(x=>'<th>'+esc(firmName(x))+' · '+esc(val(x,'Program','program'))+'</th>').join('')+'</tr></thead><tbody>'+[...new Set(a.flatMap(x=>Object.keys(x)))].filter(k=>!['id','firm','market','source'].includes(k)).map(k=>'<tr><td>'+esc(k)+'</td>'+a.map(x=>'<td>'+esc(x[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';$('detailModal').classList.add('open');}});
document.addEventListener('change',e=>{if(e.target.matches('[data-compare]')){const id=e.target.dataset.compare;if(e.target.checked){if(state.selected.size>=4){e.target.checked=false;alert('Maksimal 4 challenge untuk dibandingkan.');return;}state.selected.add(id)}else state.selected.delete(id);updateCompare();}});
$('challengeSearch').addEventListener('input',e=>{state.query=e.target.value;renderChallenges()});
function runHomepageSearch(){
 const input=$('homeChallengeSearch');
 if(!input)return;
 state.query=input.value.trim();
 state.market='all';
 state.activePartnerId='';
 state.partnerOnly=false;
 state.selected.clear();
 if($('challengeSearch'))$('challengeSearch').value=state.query;
 if($('onlyOurPartners'))$('onlyOurPartners').checked=false;
 document.querySelectorAll('[data-market]').forEach(x=>x.classList.toggle('active',x.dataset.market==='all'));
 populateFilters();
 go('challenges');
}
$('homeChallengeSearchGo')?.addEventListener('click',runHomepageSearch);
$('homeChallengeSearch')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();runHomepageSearch();}});
$('onlyOurPartners')?.addEventListener('change',e=>{state.partnerOnly=e.target.checked;state.activePartnerId='';state.selected.clear();populateFilters();renderChallenges();});
$('fjMoreTrigger')?.addEventListener('click',e=>{const menu=$('fjMoreMenu'),open=menu.hidden;menu.hidden=!open;$('fjMoreTrigger').setAttribute('aria-expanded',String(open));});
document.addEventListener('click',e=>{const wrap=e.target.closest('.fj-more-wrap');if(!wrap){const menu=$('fjMoreMenu'),trigger=$('fjMoreTrigger');if(menu&&!menu.hidden)menu.hidden=true;if(trigger)trigger.setAttribute('aria-expanded','false');}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const menu=$('fjMoreMenu'),trigger=$('fjMoreTrigger');if(menu)menu.hidden=true;if(trigger){trigger.setAttribute('aria-expanded','false');trigger.focus();}}});
[['homeBestSellerCarousel','homeBestSellerTrack'],['pageBestSellerCarousel','pageBestSellerTrack']].forEach(([hostId,trackId])=>{
 const el=$(hostId);if(!el)return;
 const pause=()=>{const c=state.bestSellerCarousels[trackId];if(c)c.paused=true;};
 const resume=()=>{const c=state.bestSellerCarousels[trackId];if(c)c.paused=false;};
 el.addEventListener('mouseenter',pause);el.addEventListener('mouseleave',resume);
 el.addEventListener('focusin',pause);el.addEventListener('focusout',resume);
});
window.addEventListener('resize',()=>Object.values(state.bestSellerCarousels).forEach(c=>setBestSellerPosition(c,false)));
setInterval(()=>{
 if(document.hidden)return;
 Object.entries(state.bestSellerCarousels).forEach(([trackId,c])=>{
  if(!c||c.paused||c.entries.length<2||c.animating||!c.track.getClientRects().length)return;
  stepBestSeller(1,trackId);
 });
},5200);['filterSize','filterType','filterDD','filterBudget','filterNews','filterEA','filterWeekend','filterCrypto','sortChallenge'].forEach(id=>$(id)?.addEventListener('change',renderChallenges));
document.querySelectorAll('[data-market]').forEach(b=>b.addEventListener('click',()=>{state.market=b.dataset.market;document.querySelectorAll('[data-market]').forEach(x=>x.classList.toggle('active',x===b));renderChallenges()}));
$('newsletterForm').addEventListener('submit',async e=>{e.preventDefault();const status=$('newsletterStatus');try{const r=await fetch('/api/prop-intel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'newsletter:subscribe',email:$('newsletterEmail').value,consent:$('newsletterConsent').checked})});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Subscription gagal');status.textContent='Berhasil berlangganan.';$('newsletterForm').reset();}catch(x){status.textContent=x.message;}});$('refreshData').addEventListener('click',load);$('compareOpen').addEventListener('click',()=>{});window.addEventListener('popstate',()=>go(location.hash.slice(1)||'overview',false));initPublicPortfolio();go(location.hash.slice(1)||'overview',false);load();
})();