(function(){
 var pages=[['/','Beranda'],['/terminal.html','Terminal'],['/matchtrader.html','Match-Trader'],['/update.html','Audit kepatuhan']];
 var box=document.createElement('details');box.className='g-switch';
 var sum=document.createElement('summary');sum.textContent='Menu';var nav=document.createElement('nav');
 pages.forEach(function(p){var a=document.createElement('a');a.href=p[0];a.textContent=p[1];if(location.pathname===p[0]||(p[0]==='/'&&location.pathname==='/index.html'))a.setAttribute('aria-current','page');nav.appendChild(a);});
 box.append(sum,nav);document.body.appendChild(box);
 function apply(s){if(!s)return;if(/^#[0-9a-f]{6}$/i.test(s.accentColor||''))document.documentElement.style.setProperty('--gbc-accent',s.accentColor);if(s.brandName)sum.textContent=s.brandName;}
 var c=null;try{c=JSON.parse(sessionStorage.getItem('gbc_brand'))}catch(e){}
 if(c&&Date.now()-c.t<300000)return apply(c.s);
 fetch('/api/prop-intel?action=brand').then(function(r){return r.json()}).then(function(d){if(!d.ok)return;apply(d.settings);try{sessionStorage.setItem('gbc_brand',JSON.stringify({t:Date.now(),s:d.settings}))}catch(e){}}).catch(function(){});
})();
(function(){
 var n=document.querySelector('.fj-nav'),f=n&&n.querySelector('[data-fj-tab="firms"]');
 if(!f||n.querySelector('a[href*="trading-tools"]'))return;
 var a=document.createElement('a');a.href='/trading-tools/trading-tools.html';a.textContent='Trading Tools';
 a.style.cssText='align-self:center;padding:11px 10px;color:var(--fj-muted);text-decoration:none;white-space:nowrap';
 ['font-size','font-family','font-weight','letter-spacing'].forEach(function(k){a.style.setProperty(k,getComputedStyle(f).getPropertyValue(k),'important')});
 f.after(a);
})();
