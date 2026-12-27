(function(){
 'use strict';
 var body=document.body,hasPersistentMobileNav=!!document.querySelector('.gbc-mobile-nav');
 if(!body.classList.contains('fj')&&!hasPersistentMobileNav&&!document.querySelector('.g-switch')){
  var pages=[['/','Beranda'],['/terminal.html','Terminal'],['/matchtrader.html','Match-Trader'],['/update.html','Audit kepatuhan']];
  var box=document.createElement('details');box.className='g-switch';
  var sum=document.createElement('summary');sum.textContent='Menu';var nav=document.createElement('nav');
  pages.forEach(function(p){var a=document.createElement('a');a.href=p[0];a.textContent=p[1];if(location.pathname===p[0]||(p[0]==='/'&&location.pathname==='/index.html'))a.setAttribute('aria-current','page');nav.appendChild(a);});
  box.append(sum,nav);body.appendChild(box);
 }
 function apply(s){
  if(!s)return;
  if(/^#[0-9a-f]{6}$/i.test(s.accentColor||''))document.documentElement.style.setProperty('--gbc-accent',s.accentColor);
  var shellBrand=document.querySelector('.gbc-shell-brand > span:last-child');
  if(s.brandName&&shellBrand&&shellBrand.firstChild&&shellBrand.firstChild.nodeType===3)shellBrand.firstChild.nodeValue=s.brandName;
  var fallbackBrand=document.querySelector('.g-brand span');
  if(s.brandName&&fallbackBrand)fallbackBrand.textContent=s.brandName;
 }
 var cached=null;
 try{cached=JSON.parse(sessionStorage.getItem('gbc_brand')||'null');}catch(e){}
 if(cached&&cached.t&&Date.now()-cached.t<300000){apply(cached.s);return;}
 fetch('/api/prop-intel?action=brand',{cache:'no-store',credentials:'same-origin'}).then(function(r){if(!r.ok)throw new Error('Brand settings unavailable');return r.json();}).then(function(d){
  if(!d||!d.ok)return;apply(d.settings);
  try{sessionStorage.setItem('gbc_brand',JSON.stringify({t:Date.now(),s:d.settings}));}catch(e){}
 }).catch(function(){});
})();