(function(){
 'use strict';
 var path=location.pathname||'/';
 var h=document.createElement('header');h.className='g-head';
 var current=path==='/terminal.html'||path.indexOf('/trading-tools/')===0?'tools':'';
 h.innerHTML='<div class="g-head-in">'+
  '<a class="g-brand" href="/#overview"><span>GOLDEN BREAK CAPITAL</span><small>PROP FIRM INTELLIGENCE</small></a>'+
  '<nav aria-label="Navigasi utama">'+
   '<a href="/#overview">Overview</a><a href="/#challenges">Challenges</a><a href="/#promos">Partners</a><a href="/#firms">Firm Research</a>'+
   '<a href="/trading-tools/trading-tools.html"'+(current==='tools'?' aria-current="page"':'')+'>Trading Tools</a>'+
  '</nav>'+
  '<div class="g-head-actions"><a class="g-cta" href="/terminal.html">GOLDEN BREAK TERMINAL ↗</a></div>'+
 '</div>';
 document.body.prepend(h);
 fetch('/api/prop-intel?action=brand').then(function(r){return r.json()}).then(function(d){
  var s=d.settings||{};
  if(s.brandName)h.querySelector('.g-brand span').textContent=s.brandName;
  if(/^#[0-9a-f]{6}$/i.test(s.accentColor||''))document.documentElement.style.setProperty('--gbc-accent',s.accentColor);
 }).catch(function(){});
})();
(function(){
 var s=document.createElement('style');
 s.textContent='body.tt-home{overflow-x:hidden}body.tt-home>*,.g-head-in,.g-head nav{box-sizing:border-box;min-width:0;max-width:100%}.g-head-in{flex-wrap:wrap;width:100%}.g-head nav{overflow-x:auto}';
 document.head.appendChild(s);
})();
