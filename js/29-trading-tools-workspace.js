(function(){
'use strict';
const TOOLS=[
 {n:'Market Analysis',d:'Trend MTF, liquidity, order book, Fibonacci, dan market structure.',g:'MARKET INTELLIGENCE',r:[['Trend MTF','mtf'],['Liquidity','liq'],['Key Levels','kl']],p:'mtf'},
 {n:'Trade Management',d:'Open positions, pending orders, dan trade history dalam satu alur.',g:'EXECUTION',r:[['Open Positions','positions'],['Pending / Orders','orders'],['Trade History','history']],p:'positions'},
 {n:'Performance',d:'Win rate, PnL, drawdown, portfolio, serta evaluasi MAE/MFE.',g:'PERFORMANCE',r:[['Analytics','analytics'],['Portfolio','portfolio']],p:'analytics'},
 {n:'Risk & Compliance',d:'Risk monitor, margin guard, exposure, dan prop firm challenge.',g:'RISK CONTROL',r:[['Risk Monitor','risk'],['Compliance','compliance'],['Challenge','challenge']],p:'risk'},
 {n:'Signal Center',d:'Signal radar, scoring, key levels, signal log, dan alerts.',g:'MARKET INTELLIGENCE',r:[['Signal Radar','sig']],p:'sig'},
 {n:'Trading Journal',d:'Catatan, dokumentasi, dan evaluasi disiplin trading.',g:'PERFORMANCE',r:[['Open Journal','journal']],p:'journal'},
 {n:'Account Manager',d:'Daftar akun trading dan detail multi-account.',g:'ACCOUNT INTELLIGENCE',r:[['Manage Accounts','accounts']],p:'accounts'},
 {n:'Command Intelligence',d:'Data integrity, market replay, capital flow, trading cost, dan ledger.',g:'INTELLIGENCE',r:[['Command Intel','intel'],['Control Room','control']],p:'intel'},
 {n:'Share Center',d:'Share chart, recap, certificate, PNG, dan QR editor.',g:'WORKFLOW',r:[['Share Center','share']],p:'share'},
 {n:'News',d:'Economic calendar, news feed, impact filter, dan event alerts.',g:'MARKET INTELLIGENCE',r:[['News Feed','news'],['Economic Calendar','calendar']],p:'news'},
 {n:'Backtest Lab',d:'Historical backtest, simulasi, statistik, dan equity curve.',g:'RESEARCH',r:[['Open Backtest Lab','backtest']],p:'backtest'},
 {n:'Quantum DOM (QDOM)',d:'Order book, liquidity walls, bid/ask, dan order flow.',g:'MARKET INTELLIGENCE',r:[['Open Quantum DOM','qdom']],p:'qdom'},
 {n:'Golden Zone Confluence VIP',d:'Fibonacci, Golden Zone, MTF confluence, engulfing, FVG/iFVG.',g:'ADVANCED ANALYSIS',r:[['Open Confluence Lab','edge']],p:'edge'},
 {n:'Account Dashboard',d:'Dashboard akun utama, equity, balance, floating, dan status sinkronisasi.',g:'CORE WORKSPACE',r:[['Account Overview','overview']],p:'overview'},
 {n:'Terminal Chart',d:'Workspace chart terminal untuk memantau market dan analisis teknikal.',g:'CORE WORKSPACE',r:[['Open Terminal Chart','terminal']],p:'terminal'}
];
const GROUPS=[
 ['CORE WORKSPACE',['overview','terminal','accounts']],
 ['MARKET INTELLIGENCE',['mtf','liq','kl','qdom','sig','news','calendar']],
 ['TRADE MANAGEMENT',['positions','orders','history','control']],
 ['PERFORMANCE & RESEARCH',['analytics','portfolio','journal','backtest','edge']],
 ['RISK & WORKFLOW',['risk','compliance','challenge','intel','share','wallet','partner']]
];
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
function go(view){
 const tab=$('.nav .tab[data-view="'+view+'"]');
 if(tab&&!tab.hidden){tab.click();return true;}
 return false;
}
function makeHub(){
 const overview=$('#view-overview');if(!overview||$('#gbcToolHub'))return;
 const hub=document.createElement('section');hub.className='gbc-tool-hub';hub.id='gbcToolHub';
 hub.innerHTML='<div class="gbc-hub-head"><div><div class="gbc-hub-kicker">GOLDEN BREAK CAPITAL · TOOL DIRECTORY</div><h2>Trading workspace.</h2><p>Seluruh tools dalam satu terminal. Pilih modul untuk membuka workspace terkait tanpa membuat sesi atau koneksi data baru.</p></div><div class="gbc-hub-count">15 MODULES · ONE WORKSPACE</div></div><div class="gbc-tool-grid" id="gbcToolGrid"></div><div class="gbc-tool-foot">DATA ACCESS FOLLOWS THE EXISTING TERMINAL SESSION · LICENSE CONTROLLED</div>';
 const anchor=overview.firstElementChild;overview.insertBefore(hub,anchor);
 const grid=$('#gbcToolGrid',hub);
 TOOLS.forEach((tool,i)=>{
   const card=document.createElement('article');card.className='gbc-tool-card';card.dataset.primary=tool.p;card.dataset.routes=tool.r.map(x=>x[1]).join(',');
   const routes=tool.r.map((r,j)=>'<button type="button" class="gbc-tool-link'+(j===0?' primary':'')+'" data-tool-route="'+r[1]+'">'+r[0]+'</button>').join('');
   card.innerHTML='<div class="gbc-tool-meta"><span>'+tool.g+'</span><span class="gbc-tool-index">'+String(i+1).padStart(2,'0')+' / 15</span></div><h3>'+tool.n+'</h3><p>'+tool.d+'</p><div class="gbc-tool-actions">'+routes+'</div>';
   grid.appendChild(card);
 });
 grid.addEventListener('click',e=>{const b=e.target.closest('[data-tool-route]');if(b)go(b.dataset.toolRoute);});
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
 cards.forEach(card=>{
   const routes=(card.dataset.routes||'').split(',');
   const available=routes.some(id=>{const t=$('.nav .tab[data-view="'+id+'"]');return t&&!t.hidden;});
   card.hidden=!available;
 });
 const count=cards.filter(c=>!c.hidden).length;
 const label=$('.gbc-hub-count');if(label)label.textContent=count+' MODULES AVAILABLE · ONE WORKSPACE';
}
function init(){
 groupNavigation();makeHub();syncAvailability();
 const nav=$('.nav');
 if(nav&&window.MutationObserver){new MutationObserver(syncAvailability).observe(nav,{subtree:true,attributes:true,attributeFilter:['hidden']});}
 // Keep the directory in sync with tab visibility changes from the license gate.
 document.addEventListener('click',e=>{if(e.target.closest('.nav .tab'))requestAnimationFrame(syncAvailability);});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();