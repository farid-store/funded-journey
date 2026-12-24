(function(){
'use strict';
const TOOLS=[
{id:'market-analysis',n:'Market Analysis',d:'Trend MTF, liquidity, order book, Fibonacci, dan market structure.',g:'MARKET INTELLIGENCE',r:[['Trend MTF','mtf'],['Liquidity','liq'],['Key Levels','kl']],p:'mtf'},
{id:'trade-management',n:'Trade Management',d:'Open positions, pending orders, dan trade history.',g:'EXECUTION',r:[['Open Positions','positions'],['Pending Orders','orders'],['Trade History','history']],p:'positions'},
{id:'performance',n:'Performance',d:'Win rate, PnL, drawdown, portfolio, dan evaluasi MAE/MFE.',g:'PERFORMANCE',r:[['Analytics','analytics'],['Portfolio','portfolio']],p:'analytics'},
{id:'risk-compliance',n:'Risk & Compliance',d:'Risk monitor, margin guard, exposure, dan prop firm challenge.',g:'RISK CONTROL',r:[['Risk Monitor','risk'],['Compliance','compliance'],['Challenge','challenge']],p:'risk'},
{id:'signal-center',n:'Signal Center',d:'Signal radar, scoring, key levels, signal log, dan alerts.',g:'MARKET INTELLIGENCE',r:[['Signal Radar','sig']],p:'sig'},
{id:'trading-journal',n:'Trading Journal',d:'Catatan, dokumentasi, dan evaluasi disiplin trading.',g:'PERFORMANCE',r:[['Open Journal','journal']],p:'journal'},
{id:'account-manager',n:'Account Manager',d:'Daftar akun trading dan detail multi-account.',g:'ACCOUNT INTELLIGENCE',r:[['Manage Accounts','accounts']],p:'accounts'},
{id:'command-intelligence',n:'Command Intelligence',d:'Data integrity, market replay, capital flow, trading cost, dan ledger.',g:'INTELLIGENCE',r:[['Command Intel','intel'],['Control Room','control']],p:'intel'},
{id:'share-center',n:'Share Center',d:'Share chart, recap, certificate, PNG, dan QR editor.',g:'WORKFLOW',r:[['Share Center','share']],p:'share'},
{id:'news',n:'News',d:'Economic calendar, news feed, impact filter, dan event alerts.',g:'MARKET INTELLIGENCE',r:[['News Feed','news'],['Economic Calendar','calendar']],p:'news'},
{id:'backtest-lab',n:'Backtest Lab',d:'Historical backtest, simulasi, statistik, dan equity curve.',g:'RESEARCH',r:[['Open Backtest Lab','backtest']],p:'backtest'},
{id:'quantum-dom',n:'Quantum DOM (QDOM)',d:'Order book, liquidity walls, bid/ask, dan order flow.',g:'MARKET INTELLIGENCE',r:[['Open Quantum DOM','qdom']],p:'qdom'},
{id:'golden-zone',n:'Golden Zone Confluence VIP',d:'Fibonacci, Golden Zone, MTF confluence, engulfing, FVG/iFVG.',g:'ADVANCED ANALYSIS',r:[['Open Confluence Lab','edge']],p:'edge'},
{id:'account-dashboard',n:'Account Dashboard',d:'Balance, equity, floating P/L, dan status sinkronisasi akun.',g:'CORE WORKSPACE',r:[['Account Overview','overview']],p:'overview'},
{id:'terminal-chart',n:'Terminal Chart',d:'Workspace chart terminal untuk pemantauan market dan analisis teknikal.',g:'CORE WORKSPACE',r:[['Open Terminal Chart','terminal']],p:'terminal'}
];
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const params=new URLSearchParams(location.search);
let currentTool=null,currentView=null;
const toolMode=params.has('tool')&&!!params.get('tool');
if(document.body)document.body.classList.add(toolMode?'gbc-tool-mode':'gbc-directory-mode');
function toolUrl(tool){return 'tools/'+tool.id+'.html';}
function findTool(id){return TOOLS.find(t=>t.id===id);}
function tabFor(view){return $('.nav .tab[data-view="'+view+'"]');}
function activate(tool,view,push){
 const tab=tabFor(view);
 if(!tab)return false;
 currentTool=tool;currentView=view;
 tab.click();
 renderPageBar();
 if(push){
   const q=new URLSearchParams(location.search);q.set('tool',tool.id);q.set('view',view);
   history.pushState({tool:tool.id,view},'',location.pathname+'?'+q.toString());
 }
 return true;
}
function ensurePageBar(){
 const stage=$('.stage');if(!stage||$('#gbcToolPageBar'))return;
 const bar=document.createElement('section');bar.id='gbcToolPageBar';bar.className='gbc-tool-pagebar';bar.hidden=true;
 bar.innerHTML='<div class="gbc-pagebar-top"><button type="button" class="gbc-back-directory" data-back-directory>← ALL TRADING TOOLS</button><span class="gbc-pagebar-kicker">GOLDEN BREAK CAPITAL / WORKSPACE</span></div><div class="gbc-pagebar-main"><div><div class="gbc-pagebar-group" id="gbcPageGroup"></div><h1 id="gbcPageTitle"></h1><p id="gbcPageDesc"></p></div><div class="gbc-pagebar-route" id="gbcPageRoutes"></div></div>';
 const content=$('#content',stage);stage.insertBefore(bar,content||null);
 bar.addEventListener('click',e=>{
   if(e.target.closest('[data-back-directory]')){window.top.location.href='/terminal.html';return;}
   const b=e.target.closest('[data-page-route]');if(b&&currentTool)activate(currentTool,b.dataset.pageRoute,true);
 });
}
function renderPageBar(){
 const bar=$('#gbcToolPageBar');if(!bar||!currentTool)return;
 bar.hidden=false;
 $('#gbcPageGroup').textContent=currentTool.g;
 $('#gbcPageTitle').textContent=currentTool.n;
 $('#gbcPageDesc').textContent=currentTool.d;
 const routes=$('#gbcPageRoutes');routes.innerHTML='';
 currentTool.r.forEach(([label,id])=>{
  const b=document.createElement('button');b.type='button';b.dataset.pageRoute=id;b.textContent=label;
  b.className='gbc-page-route'+(id===currentView?' active':'');routes.appendChild(b);
 });
}
function makeHub(){
 const overview=$('#view-overview');if(!overview||$('#gbcToolHub'))return;
 const hub=document.createElement('section');hub.className='gbc-tool-hub';hub.id='gbcToolHub';
 hub.innerHTML='<div class="gbc-hub-head"><div><div class="gbc-hub-kicker">GOLDEN BREAK CAPITAL · TRADING TOOLS</div><h2>Trading workspace.</h2><p>Semua instrumen analisis dan manajemen trading dalam workspace terpisah, dengan satu sesi akun dan satu sumber data.</p></div><div class="gbc-hub-count">15 TOOLS</div></div><div class="gbc-tool-grid" id="gbcToolGrid"></div><div class="gbc-tool-foot">ONE AUTHENTICATED SESSION · SHARED MT5 / FIRESTORE DATA PIPELINE</div>';
 overview.insertBefore(hub,overview.firstElementChild);
 const grid=$('#gbcToolGrid',hub);
 TOOLS.forEach((tool,i)=>{
  const card=document.createElement('article');card.className='gbc-tool-card';card.dataset.routes=tool.r.map(x=>x[1]).join(',');
  const a=document.createElement('a');a.className='gbc-tool-link primary';a.href=toolUrl(tool);a.textContent='OPEN WORKSPACE ↗';
  card.innerHTML='<div class="gbc-tool-meta"><span>'+tool.g+'</span><span class="gbc-tool-index">'+String(i+1).padStart(2,'0')+' / 15</span></div><h3>'+tool.n+'</h3><p>'+tool.d+'</p><div class="gbc-tool-actions"></div>';
  $('.gbc-tool-actions',card).appendChild(a);grid.appendChild(card);
 });
 syncAvailability();
}
function syncAvailability(){
 const cards=$$('.gbc-tool-card');
 cards.forEach(card=>{
  const ids=(card.dataset.routes||'').split(',');
  card.hidden=!ids.some(id=>{const t=tabFor(id);return t&&!t.hidden;});
 });
 const count=cards.filter(c=>!c.hidden).length,label=$('.gbc-hub-count');if(label)label.textContent=count+' TOOLS AVAILABLE';
}
function applyRouteFromUrl(){
 const q=new URLSearchParams(location.search),id=q.get('tool');
 if(!id){currentTool=null;currentView=null;document.body.classList.remove('gbc-tool-mode');document.body.classList.add('gbc-directory-mode');const bar=$('#gbcToolPageBar');if(bar)bar.hidden=true;return;}
 const tool=findTool(id);if(!tool)return;
 document.body.classList.add('gbc-tool-mode');document.body.classList.remove('gbc-directory-mode');
 const requested=q.get('view'),view=tool.r.some(r=>r[1]===requested)?requested:tool.p;
 activate(tool,view,false);
}
function init(){
 ensurePageBar();makeHub();syncAvailability();
 const nav=$('.nav');
 if(nav&&window.MutationObserver)new MutationObserver(syncAvailability).observe(nav,{subtree:true,attributes:true,attributeFilter:['hidden']});
 document.addEventListener('click',e=>{
  const tab=e.target.closest('.nav .tab[data-view]');if(!tab)return;
  const view=tab.dataset.view,tool=TOOLS.find(t=>t.r.some(r=>r[1]===view));
  if(tool&&toolMode){currentTool=tool;currentView=view;renderPageBar();}
  requestAnimationFrame(syncAvailability);
 });
 applyRouteFromUrl();
 window.addEventListener('popstate',applyRouteFromUrl);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();