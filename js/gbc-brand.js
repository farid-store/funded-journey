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
