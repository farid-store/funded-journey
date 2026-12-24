(function(){
'use strict';
const TOOLS=[
 {id:'market-analysis',n:'Market Analysis',d:'Trend MTF, liquidity, order book, Fibonacci, dan market structure.',g:'MARKET INTELLIGENCE',r:[['Trend MTF','mtf'],['Liquidity','liq'],['Key Levels','kl']],p:'mtf'},
 {id:'trade-management',n:'Trade Management',d:'Open positions, pending orders, dan trade history dalam satu alur.',g:'EXECUTION',r:[['Open Positions','positions'],['Pending / Orders','orders'],['Trade History','history']],p:'positions'},
 {id:'performance',n:'Performance',d:'Win rate, PnL, drawdown, portfolio, serta evaluasi MAE/MFE.',g:'PERFORMANCE',r:[['Analytics','analytics'],['Portfolio','portfolio']],p:'analytics'},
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
 {id:'account-dashboard',n:'Account Dashboard',d:'Dashboard akun utama, equity, balance, floating, dan status sinkronisasi.',g:'CORE WORKSPACE',r:[['Account Overview','overview']],p:'overview'},
 {id:'terminal-chart',n:'Terminal Chart',d:'Workspace chart terminal untuk memantau market dan analisis teknikal.',g:'CORE WORKSPACE',r:[['Open Terminal Chart','terminal']],p:'terminal'}
];
const GROUPS=[
 ['CORE WORKSPACE',['overview','terminal','accounts']],
 ['MARKET INTELLIGENCE',['mtf','liq','kl','qdom','sig','news','calendar']],
 ['TRADE MANAGEMENT',['positions','orders','history','control']],
 ['PERFORMANCE & RESEARCH',['analytics','portfolio','journal','backtest','edge']],
 ['RISK & WORKFLOW',['risk','compliance','challenge','intel','share','wallet','partner']]
];
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
let currentTool=null;
function go(view){
 const tab=$('.nav .tab[data-view="'+view+'"]');
 if(tab&&!tab.hidden){tab.click();return true;}
 return false;
}
function ensurePageBar(){
 const stage=$('.stage');if(!stage||$('#gbcToolPageBar'))return;
 const bar=document.createElement('section');bar.id='gbcToolPageBar';bar.className='gbc-tool-pagebar';bar.hidden=true;
 bar.innerHTML='<div class="gbc-pagebar-top"><button type="button" class="gbc-back-directory" data-back-directory>← ALL TRADING TOOLS</button><span class="gbc-pagebar-kicker">GOLDEN BREAK CAPITAL / WORKSPACE</span></div><div class="gbc-pagebar-main"><div><div class="gbc-pagebar-group" id="gbcPageGroup"></div><h1 id="gbcPageTitle"></h1><p id="gbcPageDesc"></p></div><div class="gbc-pagebar-route" id="gbcPageRoutes"></div></div>';
 const content=$('#content',stage);stage.insertBefore(bar,content||null);
 bar.addEventListener('click',e=>{
   const back=e.target.closest('[data-back-directory]');if(back){location.hash='';go('overview');return;}
   const route=e.target.closest('[data-page-route]');if(route){const tool=currentTool;if(tool)navigate(tool,route.dataset.pageRoute);}
 });
}
function navigate(tool,view,writeHash=true){
 if(!tool)return;
 if(!go(view))return;
 currentTool=tool;
 if(writeHash){const hash='#tool='+encodeURIComponent(tool.id)+(view!==tool.p?'&view='+encodeURIComponent(view):'');if(location.hash!==hash)history.pushState({tool:tool.id,view},'',hash);}
 renderPageBar(tool,view);
}
function renderPageBar(tool,view){
 const bar=$('#gbcToolPageBar');if(!bar)return;
 if(!tool){bar.hidden=true;const hub=$('#gbcToolHub');if(hub)hub.hidden=false;return;}
 const hub=$('#gbcToolHub');if(hub)hub.hidden=tool.id==='account-dashboard';
 bar.hidden=false;
 $('#gbcPageGroup').textContent=tool.g;
 $('#gbcPageTitle').textContent=tool.n;
 $('#gbcPageDesc').textContent=tool.d;
 const routes=$('#gbcPageRoutes');routes.innerHTML='';
 tool.r.forEach(([label,id])=>{
   const b=document.createElement('button');b.type='button';b.dataset.pageRoute=id;b.textContent=label;b.className='gbc-page-route'+(id===view?' active':'');routes.appendChild(b);
 });
}
function routeFromHash(){
 const m=location.hash.match(/^#tool=([^&]+)/);if(!m){currentTool=null;const bar=$('#gbcToolPageBar');if(bar)bar.hidden=true;const hub=$('#gbcToolHub');if(hub)hub.hidden=false;return false;}
 let id='',view='';try{id=decodeURIComponent(m[1]);const v=location.hash.match(/[?&]view=([^&]+)/);view=v?decodeURIComponent(v[1]):'';}catch(e){return false;}
 const tool=TOOLS.find(t=>t.id===id);if(!tool)return false;
 const target=view&&tool.r.some(r=>r[1]===view)?view:tool.p;navigate(tool,target,false);return true;
}
function makeHub(){
 const overview=$('#view-overview');if(!overview||$('#gbcToolHub'))return;
 const hub=document.createElement('section');hub.className='gbc-tool-hub';hub.id='gbcToolHub';
 hub.innerHTML='<div class="gbc-hub-head"><div><div class="gbc-hub-kicker">GOLDEN BREAK CAPITAL · TOOL DIRECTORY</div><h2>Trading workspace.</h2><p>Pilih satu modul untuk membuka halaman workspace khusus. Semua halaman tetap memakai sesi akun dan sumber data terminal yang sama.</p></div><div class="gbc-hub-count">15 MODULES · ONE SESSION</div></div><div class="gbc-tool-grid" id="gbcToolGrid"></div><div class="gbc-tool-foot">ONE AUTHENTICATED SESSION · SHARED MT5 / FIRESTORE DATA PIPELINE</div>';
 overview.insertBefore(hub,overview.firstElementChild);
 const grid=$('#gbcToolGrid',hub);
 TOOLS.forEach((tool,i)=>{
   const card=document.createElement('article');card.className='gbc-tool-card';card.dataset.primary=tool.p;card.dataset.routes=tool.r.map(x=>x[1]).join(',');
   card.innerHTML='<div class="gbc-tool-meta"><span>'+tool.g+'</span><span class="gbc-tool-index">'+String(i+1).padStart(2,'0')+' / 15</span></div><h3>'+tool.n+'</h3><p>'+tool.d+'</p><div class="gbc-tool-actions"><button type="button" class="gbc-tool-link primary" data-open-tool="'+tool.id+'">OPEN WORKSPACE ↗</button></div>';
   grid.appendChild(card);
 });
 grid.addEventListener('click',e=>{const b=e.target.closest('[data-open-tool]');if(!b)return;const tool=TOOLS.find(t=>t.id===b.dataset.openTool);if(tool)navigate(tool,tool.p);});
 syncAvailability();
}
function groupNavigation(){
 const nav=$('.nav');if(!nav||nav.dataset.gbcGrouped)return;
 const tabs=$$('.tab[data-view]',nav),byId=new Map(tabs.map(t=>[t.dataset.view,t]));
 nav.dataset.gbcGrouped='1';nav.innerHTML='';
 GROUPS.forEach(([label,ids])=>{
   const group=document.createElement('div');group.className='gbc-nav-group';
   const title=document.createElement('div');title.className='gbc-nav-label';title.textContent=label;group.appendChild(title);
   ids.forEach(id=>{const tab=byId.get(id);if(tab){group.appendChild(tab);byId.delete(id);}});
   if(group.querySelector('.tab'))nav.appendChild(group);
 });
 if(byId.size){const group=document.createElement('div');group.className='gbc-nav-group';const title=document.createElement('div');title.className='gbc-nav-label';title.textContent='MORE';group.appendChild(title);byId.forEach(tab=>group.appendChild(tab));nav.appendChild(group);}
}
function syncAvailability(){
 const cards=$$('.gbc-tool-card');
 cards.forEach(card=>{const routes=(card.dataset.routes||'').split(',');const available=routes.some(id=>{const t=$('.nav .tab[data-view="'+id+'"]');return t&&!t.hidden;});card.hidden=!available;});
 const count=cards.filter(c=>!c.hidden).length,label=$('.gbc-hub-count');if(label)label.textContent=count+' MODULES AVAILABLE · ONE SESSION';
}
function init(){
 ensurePageBar();groupNavigation();makeHub();syncAvailability();
 const nav=$('.nav');
 if(nav){
   nav.addEventListener('click',e=>{
     const tab=e.target.closest('.tab[data-view]');if(!tab)return;
     const view=tab.dataset.view;
     if(view==='overview'){if(location.hash)history.pushState({},'',location.pathname+location.search);currentTool=null;const bar=$('#gbcToolPageBar');if(bar)bar.hidden=true;const hub=$('#gbcToolHub');if(hub)hub.hidden=false;return;}
     const tool=TOOLS.find(t=>t.r.some(r=>r[1]===view));
     if(tool){currentTool=tool;const hash='#tool='+encodeURIComponent(tool.id)+(view!==tool.p?'&view='+encodeURIComponent(view):'');if(location.hash!==hash)history.pushState({tool:tool.id,view},'',hash);requestAnimationFrame(()=>renderPageBar(tool,view));}
   });
   if(window.MutationObserver)new MutationObserver(syncAvailability).observe(nav,{subtree:true,attributes:true,attributeFilter:['hidden']});
 }
 document.addEventListener('click',e=>{if(e.target.closest('.nav .tab'))requestAnimationFrame(syncAvailability);});
 window.addEventListener('hashchange',()=>{if(!routeFromHash()){if(!location.hash)go('overview');}});
 window.addEventListener('popstate',()=>{if(!routeFromHash()&&!location.hash)go('overview');});
 if(!routeFromHash()&&location.hash)history.replaceState({},'',location.pathname+location.search);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();