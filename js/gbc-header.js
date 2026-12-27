(function(){
 'use strict';
 function applySettings(s){
  if(!s)return;
  if(/^#[0-9a-f]{6}$/i.test(s.accentColor||''))document.documentElement.style.setProperty('--gbc-accent',s.accentColor);
  var existing=document.querySelector('.gbc-shell-header');
  var brand=existing&&existing.querySelector('.gbc-shell-brand > span:last-child');
  if(s.brandName&&brand&&brand.firstChild&&brand.firstChild.nodeType===3)brand.firstChild.nodeValue=s.brandName;
  var fallback=document.querySelector('.g-brand span');
  if(s.brandName&&fallback)fallback.textContent=s.brandName;
 }
 if(!document.querySelector('.gbc-shell-header')){
  var h=document.createElement('header');h.className='g-head';
  h.innerHTML='<div class="g-head-in"><a class="g-brand" href="/#overview"><span>GOLDEN BREAK CAPITAL</span><small>PROP FIRM INTELLIGENCE</small></a><nav aria-label="Navigasi utama"><a href="/#overview">Overview</a><a href="/#challenges">Challenges</a><a href="/#promos">Partners</a><a href="/#firms">Firm Research</a><a href="/trading-tools/trading-tools.html">Trading Tools</a></nav><a class="g-cta" href="/terminal.html">GOLDEN BREAK TERMINAL ↗</a></div>';
  document.body.prepend(h);
 }
 fetch('/api/prop-intel?action=brand',{cache:'no-store',credentials:'same-origin'}).then(function(r){if(!r.ok)throw new Error('Brand settings unavailable');return r.json();}).then(function(d){if(d&&d.ok)applySettings(d.settings);}).catch(function(){});
})();