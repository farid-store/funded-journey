/* Global header + footer tunggal untuk beranda, terminal, dan seluruh halaman tools. */
(function(){
 'use strict';
 var path=location.pathname||'/';
 var isHome=path==='/'||path==='/index.html';
 var isTerminal=path==='/terminal.html';
 var tool=path.match(/tool-([a-z-]+)\.html$/);
 var isWorkspace=isTerminal||path.indexOf('/trading-tools/')===0;
 var main=[['overview','Overview'],['challenges','Challenges'],['promos','Partners'],['firms','Firm Research']];
 var more=[['bestSeller','Best Seller'],['verify','Firm Verification'],['rules','Rules & Restrictions'],['payouts','Payout Intelligence'],['redflags','Risk Monitor'],['blocked','Indonesia Access Status'],['news','News'],['reviews','Trader Reviews'],['knowledge','Knowledge Center'],['newsletter','Newsletter'],['methodology','Methodology & Disclosure']];
 function links(items){return items.map(function(x){return '<a data-k="'+x[0]+'" href="/#'+x[0]+'">'+x[1]+'</a>';}).join('');}
 var brand='<a class="g-brand" href="/#overview"><span class="g-name">GOLDEN BREAK CAPITAL</span><small>PROP FIRM INTELLIGENCE</small></a>';
 var css=document.createElement('style');
 css.textContent=
 '.g-head,.g-foot{box-sizing:border-box;width:100%;background:#090b0f;color:#eef1f5;font-family:Inter,Arial,sans-serif}'+
 '.g-head{position:sticky;top:0;z-index:10020;border-bottom:1px solid rgba(217,182,116,.18);box-shadow:0 8px 28px rgba(0,0,0,.16);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}'+
 '.g-foot{position:relative;z-index:1;border-top:1px solid rgba(217,182,116,.18);margin-top:38px}'+
 '.g-in{width:min(100%,1440px);min-width:0;margin:0 auto;padding:11px clamp(16px,2.4vw,34px);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 20px;box-sizing:border-box}'+
 '.g-head a,.g-foot a{text-decoration:none}'+
 '.g-brand{display:inline-flex;flex-direction:column;flex:0 0 auto;color:#eef1f5;font-weight:800;font-size:11px;letter-spacing:.14em;line-height:1.3;white-space:nowrap}'+
 '.g-brand small{display:block;margin-top:4px;color:var(--gbc-accent,#d9b674);font:600 8px/1.4 "JetBrains Mono",monospace;letter-spacing:.17em}'+
 '.g-head nav{display:flex;flex:1 1 auto;min-width:0;align-items:center;justify-content:center;flex-wrap:nowrap;gap:3px;overflow:visible}'+
 '.g-head nav>a,.g-head summary,.g-foot nav>a{display:inline-flex;align-items:center;justify-content:center;min-height:36px;white-space:nowrap;color:#97a2b1;padding:8px 9px;border:1px solid transparent;border-radius:8px;font-size:10px;font-weight:600;letter-spacing:.025em;cursor:pointer;list-style:none;transition:color .16s,background .16s,border-color .16s}'+
 '.g-head nav>a:hover,.g-head summary:hover,.g-foot nav>a:hover{color:#eef1f5;background:rgba(255,255,255,.035);border-color:#242e3b}'+
 '.g-head a[aria-current],.g-head summary[aria-current]{color:var(--gbc-accent,#d9b674);background:rgba(217,182,116,.08);border-color:rgba(217,182,116,.2)}'+
 '.g-head details{position:relative;flex:0 0 auto}'+
 '.g-head details>summary::-webkit-details-marker{display:none}'+
 '.g-head details>summary:after{content:"⌄";margin-left:7px;color:var(--gbc-accent,#d9b674)}'+
 '.g-head details>div{position:absolute;left:0;top:calc(100% + 7px);width:248px;max-height:min(62vh,520px);overflow:auto;background:#11161e;border:1px solid #2b3542;border-radius:10px;padding:6px;box-shadow:0 18px 48px rgba(0,0,0,.48);z-index:10050}'+
 '.g-head details>div a{display:flex;align-items:center;min-height:36px;padding:8px 10px;border-radius:7px;color:#aab4c1;font-size:10px;text-decoration:none}'+
 '.g-head details>div a:hover{background:rgba(217,182,116,.08);color:var(--gbc-accent,#d9b674)}'+
 '.g-head-actions{display:flex;align-items:center;justify-content:flex-end;flex:0 0 auto;gap:8px;min-width:0;margin-left:auto}'+
 '.g-head .g-cta{display:inline-flex;align-items:center;justify-content:center;min-height:38px;white-space:nowrap;border:1px solid rgba(217,182,116,.38);border-radius:8px;padding:0 13px;background:rgba(217,182,116,.08);color:var(--gbc-accent,#d9b674);font-size:9px;font-weight:800;letter-spacing:.09em;transition:background .16s,border-color .16s}'+
 '.g-head .g-cta:hover{background:rgba(217,182,116,.16);border-color:rgba(217,182,116,.7)}'+
 '.g-foot .g-in{display:grid;grid-template-columns:minmax(190px,auto) minmax(0,1fr);gap:12px 24px;padding-top:22px;padding-bottom:24px}'+
 '.g-foot nav{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:2px}'+
 '.g-foot nav>a{min-height:30px;padding:6px 8px;font-size:9px}'+
 '.g-foot p{grid-column:1/-1;width:100%;margin:0;padding-top:12px;border-top:1px solid rgba(255,255,255,.055);color:#8994a2;font:9px/1.8 "JetBrains Mono",monospace;letter-spacing:.055em}'+
 '.g-foot p a{color:var(--gbc-accent,#d9b674)}'+
 '.g-head .gbc-account-menu{margin-left:auto;z-index:10060}'+
 '.g-head .gbc-account-trigger{min-height:40px;border-radius:8px}'+
 '.g-head .gbc-account-dropdown{z-index:10070}'+
 '.g-switch,body .fj-header,body .fj-footer,body .tt-home-foot,body .gbc-site-footer,body.g-shared footer:not(.g-foot),body .gbc-shell-brand{display:none!important}'+
 'body.g-shared .gbc-shell-header{display:none!important}body.g-shared .hud .brand{display:none!important}'+
 'html.gbc-license-pending .g-head,html.gbc-license-pending .g-head *{visibility:visible!important}html.gbc-license-pending .g-head{position:relative;z-index:2147483001;pointer-events:auto!important}'+
 'body.g-focus #accountStrip,body.g-focus #eaStrip,body.g-focus .account-strip,body.g-focus .ea-strip,body.g-focus .hud .ticker,body.g-focus .hud .res,body.g-focus .hud .bars,body.g-focus .layout>:not(.stage){display:none!important}body.g-focus .layout{display:block!important}'+
 '@media(max-width:920px){.g-in{padding:10px 16px}.g-head nav{order:3;flex:1 0 100%;width:100%;justify-content:flex-start;overflow-x:auto;scrollbar-width:none}.g-head nav::-webkit-scrollbar{display:none}.g-head nav>a,.g-head summary{flex:0 0 auto}.g-head details{position:static}.g-head details>div{left:12px;right:12px;top:auto;width:auto;max-height:62vh}.g-head-actions{margin-left:auto}.g-foot .g-in{grid-template-columns:1fr}.g-foot nav{justify-content:flex-start}.g-foot p{grid-column:1}}'+
 '@media(max-width:560px){.g-brand{font-size:9px;letter-spacing:.12em}.g-brand small{font-size:7px}.g-head .g-cta{min-height:34px;padding:0 9px;font-size:7px;letter-spacing:.05em}.g-head nav>a,.g-head summary{min-height:33px;padding:6px 8px;font-size:9px}.g-foot .g-in{padding:18px 15px 25px}.g-foot nav>a{font-size:8px;padding:5px 7px}}'+
 '@media(max-width:860px){body.g-shared .g-foot{padding-bottom:96px}}'+
 'body.tt-home{overflow-x:hidden}body.tt-home>*,.g-in,.g-head nav{box-sizing:border-box;min-width:0;max-width:100%}';
 document.head.appendChild(css);
 var head=document.createElement('header');head.className='g-head';
 head.innerHTML='<div class="g-in">'+brand+
  '<nav aria-label="Navigasi utama">'+links(main)+
  '<details><summary>More</summary><div>'+links(more)+'</div></details>'+
  '<a data-k="tools" href="/trading-tools/trading-tools.html">Trading Tools</a></nav>'+
  '<div class="g-head-actions"><a class="g-cta" href="/terminal.html">GOLDEN BREAK TERMINAL ↗</a></div></div>';
 var foot=document.createElement('footer');foot.className='g-foot';
 foot.innerHTML='<div class="g-in">'+brand+
  '<nav aria-label="Navigasi footer">'+links(main)+
  '<a data-k="tools" href="/trading-tools/trading-tools.html">Trading Tools</a>'+
  '<a href="/terminal.html">Terminal</a></nav>'+
  '<p>© 2026 Golden Break Capital · Independent research · Affiliate disclosure · Not financial advice</p></div>';
 document.body.prepend(head);document.body.appendChild(foot);
 if(!isHome)document.body.classList.add('g-shared');
 if(tool&&tool[1]!=='account-dashboard'&&tool[1]!=='terminal')document.body.classList.add('g-focus');
 function mark(){
  var k=isWorkspace?'tools':(location.hash.slice(1)||'overview');
  head.querySelectorAll('a[data-k]').forEach(function(a){if(a.dataset.k===k)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  foot.querySelectorAll('a[data-k]').forEach(function(a){if(a.dataset.k===k)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 }
 function activateHash(){
  if(!isHome)return;
  var k=location.hash.slice(1)||'overview';
  var button=document.querySelector('[data-fj-tab="'+k+'"]');
  if(button)button.click();
  mark();
 }
 document.addEventListener('click',function(e){
  var a=e.target.closest('a[data-k]');
  if(a&&isHome&&a.dataset.k!=='tools'){
   var button=document.querySelector('[data-fj-tab="'+a.dataset.k+'"]');
   if(button){e.preventDefault();history.pushState(null,'','/#'+a.dataset.k);button.click();mark();}
  }
  var details=head.querySelector('nav>details');
  if(details&&!e.target.closest('nav>details'))details.open=false;
 });
 mark();activateHash();
 addEventListener('popstate',activateHash);addEventListener('hashchange',activateHash);
 fetch('/api/prop-intel?action=brand').then(function(r){return r.json()}).then(function(d){
  var s=d.settings||{};
  if(s.brandName)document.querySelectorAll('.g-name').forEach(function(n){n.textContent=s.brandName});
  if(/^#[0-9a-f]{6}$/i.test(s.accentColor||''))document.documentElement.style.setProperty('--gbc-accent',s.accentColor);
 }).catch(function(){});
})();