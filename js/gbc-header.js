/* Shared, stable navigation shell for Golden Break Capital. */
(function(){
 'use strict';
 var path=location.pathname||'/';
 var isHome=path==='/'||path==='/index.html';
 var isTerminal=path==='/terminal.html';
 var isToolsPage=path.indexOf('/trading-tools/tool-')===0;
 var main=[['overview','Overview'],['challenges','Challenges'],['promos','Partners'],['firms','Firm Research']];
 var more=[['bestSeller','Best Seller'],['verify','Firm Verification'],['rules','Rules & Restrictions'],['payouts','Payout Intelligence'],['redflags','Risk Monitor'],['blocked','Indonesia Access Status'],['news','News'],['reviews','Trader Reviews'],['knowledge','Knowledge Center'],['newsletter','Newsletter'],['methodology','Methodology & Disclosure']];
 function anchor(item){return '<a data-k="'+item[0]+'" href="/#'+item[0]+'">'+item[1]+'</a>';}
 var brand='<a class="g-brand" href="/#overview"><span class="g-name">GOLDEN BREAK CAPITAL</span><small>PROP FIRM INTELLIGENCE</small></a>';
 var css=document.createElement('style');
 css.textContent=
 '.g-head,.g-foot{box-sizing:border-box;width:100%;background:#090b0f;color:#eef1f5;font-family:Inter,Arial,sans-serif}'+
 '.g-head{position:sticky;top:0;z-index:10020;min-height:66px;border-bottom:1px solid rgba(217,182,116,.18);box-shadow:0 8px 28px rgba(0,0,0,.14);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);view-transition-name:gbc-header}'+
 '.g-foot{position:relative;z-index:1;min-height:108px;border-top:1px solid rgba(217,182,116,.18);margin-top:38px;view-transition-name:gbc-footer}'+
 '.g-in{width:min(100%,1440px);min-width:0;min-height:66px;margin:0 auto;padding:10px clamp(16px,2.4vw,34px);display:flex;align-items:center;justify-content:space-between;gap:10px 18px;box-sizing:border-box}'+
 '.g-head a,.g-foot a{text-decoration:none}'+
 '.g-brand{display:inline-flex;flex-direction:column;flex:0 0 auto;color:#eef1f5;font-weight:800;font-size:11px;letter-spacing:.14em;line-height:1.3;white-space:nowrap}'+
 '.g-brand small{display:block;margin-top:4px;color:var(--gbc-accent,#d9b674);font:600 8px/1.4 "JetBrains Mono",monospace;letter-spacing:.17em}'+
 '.g-head nav{display:flex;flex:1 1 auto;min-width:0;min-height:40px;align-items:center;justify-content:center;flex-wrap:nowrap;gap:3px;overflow:visible}'+
 '.g-head nav>a,.g-head .g-more-trigger,.g-foot nav>a{display:inline-flex;align-items:center;justify-content:center;min-height:36px;white-space:nowrap;color:#97a2b1;padding:8px 9px;border:1px solid transparent;border-radius:8px;background:transparent;font:600 10px/1.2 Inter,Arial,sans-serif;letter-spacing:.025em;cursor:pointer;transition:color .16s,background .16s,border-color .16s}'+
 '.g-head nav>a:hover,.g-head .g-more-trigger:hover,.g-foot nav>a:hover{color:#eef1f5;background:rgba(255,255,255,.035);border-color:#242e3b}'+
 '.g-head a[aria-current],.g-head .g-more-trigger[aria-expanded=true],.g-foot a[aria-current]{color:var(--gbc-accent,#d9b674);background:rgba(217,182,116,.08);border-color:rgba(217,182,116,.2)}'+
 '.g-more-wrap{display:inline-flex;flex:0 0 auto}'+
 '.g-more-trigger:after{content:"";width:6px;height:6px;margin:0 0 3px 9px;border-right:1px solid var(--gbc-accent,#d9b674);border-bottom:1px solid var(--gbc-accent,#d9b674);transform:rotate(45deg);transition:transform .16s}'+
 '.g-more-trigger[aria-expanded=true]:after{transform:rotate(225deg);margin-bottom:0}'+
 '.g-more-menu{position:fixed;z-index:10080;width:min(280px,calc(100vw - 24px));max-height:min(62vh,520px);overflow:auto;padding:6px;background:#11161e;border:1px solid #2b3542;border-radius:10px;box-shadow:0 18px 48px rgba(0,0,0,.48)}'+
 '.g-more-menu[hidden]{display:none!important}'+
 '.g-more-menu a{display:flex;align-items:center;min-height:36px;padding:8px 10px;border-radius:7px;color:#aab4c1;font-size:10px;text-decoration:none}'+
 '.g-more-menu a:hover,.g-more-menu a:focus-visible{background:rgba(217,182,116,.08);color:var(--gbc-accent,#d9b674);outline:none}'+
 '.g-head-actions{display:flex;align-items:center;justify-content:flex-end;flex:0 0 auto;gap:8px;min-width:0;margin-left:auto}'+
 '.g-head .g-cta{display:inline-flex;align-items:center;justify-content:center;min-height:38px;white-space:nowrap;border:1px solid rgba(217,182,116,.38);border-radius:8px;padding:0 13px;background:rgba(217,182,116,.08);color:var(--gbc-accent,#d9b674);font-size:9px;font-weight:800;letter-spacing:.09em;transition:background .16s,border-color .16s}'+
 '.g-head .g-cta:hover{background:rgba(217,182,116,.16);border-color:rgba(217,182,116,.7)}'+
 '.g-foot .g-in{display:grid;grid-template-columns:minmax(190px,auto) minmax(0,1fr);gap:12px 24px;padding-top:22px;padding-bottom:20px}'+
 '.g-foot nav{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:2px}'+
 '.g-foot nav>a{min-height:30px;padding:6px 8px;font-size:9px}'+
 '.g-foot p{grid-column:1/-1;width:100%;margin:0;padding-top:12px;border-top:1px solid rgba(255,255,255,.055);color:#8994a2;font:9px/1.8 "JetBrains Mono",monospace;letter-spacing:.055em}'+
 '.g-foot p a{color:var(--gbc-accent,#d9b674)}'+
 '.g-head .gbc-account-menu{margin-left:auto;z-index:10090;flex:0 0 auto}'+
 '.g-head .gbc-account-trigger{min-height:40px;border-radius:8px}'+
 '.g-head .gbc-account-dropdown{z-index:10100}'+
 '.g-switch,body .fj-header,body .fj-footer,body .tt-home-foot,body .gbc-site-footer,body.g-shared footer:not(.g-foot),body .gbc-shell-brand{display:none!important}'+
 'body.g-shared .gbc-shell-header{display:none!important}body.g-shared .hud .brand{display:none!important}'+
 'html.gbc-license-pending .g-head,html.gbc-license-pending .g-head *{visibility:visible!important}html.gbc-license-pending .g-head{position:relative;z-index:2147483001;pointer-events:auto!important}'+
 'body.g-focus #accountStrip,body.g-focus #eaStrip,body.g-focus .account-strip,body.g-focus .ea-strip,body.g-focus .hud .ticker,body.g-focus .hud .res,body.g-focus .hud .bars,body.g-focus .layout>:not(.stage){display:none!important}body.g-focus .layout{display:block!important}'+
 '@view-transition{navigation:auto}html{background:#090b0f}::view-transition-group(root){animation-duration:.18s}::view-transition-group(gbc-header),::view-transition-group(gbc-footer){animation:none}::view-transition-old(gbc-header){display:none}::view-transition-new(gbc-header){animation:none}'+
 '::view-transition-old(root),::view-transition-new(root){animation:none!important}'+
 '::view-transition-old(gbc-header),::view-transition-new(gbc-header),::view-transition-old(gbc-footer),::view-transition-new(gbc-footer){animation:none!important}'+
 '@media(max-width:920px){.g-head{min-height:98px}.g-in{min-height:98px;padding:8px 16px;display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:42px 38px;gap:5px 10px}.g-brand{grid-column:1;grid-row:1}.g-head-actions{grid-column:2;grid-row:1;margin:0}.g-head nav{grid-column:1/-1;grid-row:2;width:100%;min-height:38px;justify-content:flex-start;overflow-x:auto;scrollbar-width:none;white-space:nowrap}.g-head nav::-webkit-scrollbar{display:none}.g-foot .g-in{grid-template-columns:1fr}.g-foot nav{justify-content:flex-start}.g-foot p{grid-column:1}}'+
 '@media(max-width:560px){.g-brand{font-size:9px;letter-spacing:.12em}.g-brand small{font-size:7px}.g-head .g-cta{min-height:34px;padding:0 9px;font-size:7px;letter-spacing:.05em}.g-head nav>a,.g-head .g-more-trigger{min-height:33px;padding:6px 8px;font-size:9px}.g-head .gbc-account-trigger{width:40px;max-width:40px;min-height:40px}.g-head .gbc-account-copy,.g-head .gbc-account-chevron{display:none}.g-foot .g-in{padding:18px 15px 25px}.g-foot nav>a{font-size:8px;padding:5px 7px}}'+
 '@media(max-width:860px){body.g-shared .g-foot{padding-bottom:96px}}'+
 'body.tt-home{overflow-x:hidden}body.tt-home>*,.g-in,.g-head nav{box-sizing:border-box;min-width:0;max-width:100%}';
 document.head.appendChild(css);
 var head=document.createElement('header');head.className='g-head';
 var moreMenu='<div class="g-more-menu" id="gbcMoreMenu" hidden>'+more.map(anchor).join('')+'</div>';
 head.innerHTML='<div class="g-in">'+brand+
  '<nav aria-label="Navigasi utama">'+main.map(anchor).join('')+
  '<span class="g-more-wrap"><button class="g-more-trigger" type="button" aria-expanded="false" aria-controls="gbcMoreMenu">More</button>'+moreMenu+'</span>'+
  '</nav>'+
  '<div class="g-head-actions"><a class="g-cta" id="gbcTradingToolsCta" href="#trading-tools" aria-haspopup="dialog" aria-controls="gbcToolsAccess">TRADING TOOLS ↗</a></div></div>';
 var foot=document.createElement('footer');foot.className='g-foot';
 foot.innerHTML='<div class="g-in">'+brand+
  '<nav aria-label="Navigasi footer">'+main.map(anchor).join('')+
  '<a data-terminal href="/#terminal">Terminal</a></nav>'+
  '<p>© 2026 Golden Break Capital · Independent research · Affiliate disclosure · Not financial advice</p></div>';
 document.body.prepend(head);
 function mountFooter(){if(!document.querySelector('.g-foot'))document.body.appendChild(foot);}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountFooter,{once:true});else mountFooter();
 if(!isHome)document.body.classList.add('g-shared');
 if(isToolsPage)document.body.classList.add('g-focus');
 var trigger=head.querySelector('.g-more-trigger'),menu=head.querySelector('.g-more-menu');
 function closeMore(){menu.hidden=true;trigger.setAttribute('aria-expanded','false');}
 function openMore(){
  var rect=trigger.getBoundingClientRect(),width=Math.min(280,window.innerWidth-24);
  menu.style.left=Math.max(12,Math.min(rect.left,window.innerWidth-width-12))+'px';
  menu.style.top=Math.min(window.innerHeight-80,rect.bottom+7)+'px';
  menu.hidden=false;trigger.setAttribute('aria-expanded','true');
 }
 trigger.addEventListener('click',function(e){e.stopPropagation();if(menu.hidden)openMore();else closeMore();});
 menu.addEventListener('click',function(e){if(e.target.closest('a'))closeMore();});
 function handleSection(a){
  if(!isHome)return;
  if(window.__GBC_ACTIVE_VIEW==='terminal'&&window.GBCNavigateToLanding)window.GBCNavigateToLanding();
  var button=document.querySelector('[data-fj-tab="'+a.dataset.k+'"]');
  if(button){history.pushState(null,'','/#'+a.dataset.k);button.click();mark();}
 }
 function mark(){
  var k=isHome?(location.hash.slice(1)||'overview'):(isTerminal||isToolsPage?'terminal':'');
  head.querySelectorAll('a[data-k]').forEach(function(a){if(a.dataset.k===k)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  foot.querySelectorAll('a[data-k]').forEach(function(a){if(a.dataset.k===k)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  head.querySelectorAll('.g-cta').forEach(function(a){if(k==='terminal')a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  foot.querySelectorAll('[data-terminal]').forEach(function(a){if(k==='terminal')a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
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
  if(a&&isHome&&a.closest('.g-head nav,.g-foot nav')){e.preventDefault();handleSection(a);return;}
  if(!menu.hidden&&!e.target.closest('.g-more-wrap'))closeMore();
 });
 document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!menu.hidden){closeMore();trigger.focus();}});
 window.addEventListener('resize',closeMore,{passive:true});
 window.addEventListener('scroll',function(){if(!menu.hidden)closeMore();},{passive:true});
 mark();activateHash();
 addEventListener('popstate',activateHash);addEventListener('hashchange',activateHash);
 fetch('/api/prop-intel?action=brand').then(function(r){return r.json();}).then(function(d){
  var s=d.settings||{};
  if(s.brandName)document.querySelectorAll('.g-name').forEach(function(n){n.textContent=s.brandName;});
  if(/^#[0-9a-f]{6}$/i.test(s.accentColor||''))document.documentElement.style.setProperty('--gbc-accent',s.accentColor);
 }).catch(function(){});
})();
/* Prefetch halaman tool saat disentuh/hover, dan skeleton selama halaman tool disiapkan. */
(function(){
 'use strict';
 var seen={};
 function warm(e){var a=e.target.closest&&e.target.closest('a[href*="/trading-tools/"],a[href^="tool-"]');if(!a||seen[a.href]||new URL(a.href).origin!==location.origin)return;seen[a.href]=1;var l=document.createElement('link');l.rel='prefetch';l.href=a.href;document.head.appendChild(l);}
 document.addEventListener('pointerover',warm,{passive:true});document.addEventListener('touchstart',warm,{passive:true});
 if(location.pathname.indexOf('/trading-tools/tool-')!==0||location.pathname.indexOf('tool-proof')>-1)return;
 var st=document.createElement('style');
 st.textContent='#gbcSkel{position:fixed;left:0;right:0;top:66px;bottom:0;z-index:9000;background:#090b0f;padding:20px clamp(16px,2.4vw,34px);visibility:visible!important;pointer-events:none}#gbcSkel div{max-width:1372px;margin:0 auto;display:grid;grid-template-columns:repeat(4,1fr);gap:12px}#gbcSkel i{display:block;height:92px;border-radius:12px;visibility:visible!important;background:linear-gradient(90deg,#131821 25%,#1b222d 50%,#131821 75%);background-size:300% 100%;animation:gbcSk 1.2s linear infinite}#gbcSkel i.w{grid-column:1/-1;height:64px}#gbcSkel i.t{grid-column:1/-1;height:320px}@keyframes gbcSk{from{background-position:100% 0}to{background-position:-50% 0}}@media(max-width:700px){#gbcSkel div{grid-template-columns:repeat(2,1fr)}}';
 document.head.appendChild(st);
 var sk=document.createElement('div');sk.id='gbcSkel';sk.setAttribute('aria-hidden','true');sk.innerHTML='<div><i class="w"></i><i></i><i></i><i></i><i></i><i class="t"></i></div>';
 document.body.appendChild(sk);
 var start=Date.now(),timer=setInterval(function(){
  var gate=document.getElementById('gbc-terminal-license-root'),pending=document.documentElement.classList.contains('gbc-license-pending');
  var ready=!pending&&['content','state'].some(function(id){var el=document.getElementById(id);return el&&el.getClientRects().length;});
  if(ready||(gate&&!gate.querySelector('#gbcLoadingView:not([hidden])'))||Date.now()-start>8000){clearInterval(timer);sk.remove();}
 },80);
})();
