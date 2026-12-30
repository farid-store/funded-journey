(function(){
'use strict';
const root=document.getElementById('gbcTerminalView');
const landing=document.querySelector('.fj-shell');
const terminalScripts=[
 '/js/01-admin-unlock.js','/trading-tools/theme/cert-config.js?v=1','/trading-tools/theme/cert-engine.js?v=1','/js/02-proof-portal.js',
 '/js/03-icons.js','/js/04-partner-promo.js','/js/05-economic-calendar.js','/js/06-theme-switcher.js',
 '/js/07-app-core.js','/js/08-hud-overview.js','/js/09-arena-effects.js','/js/10-ai-context.js',
 '/js/11-terminal-integration.js','/js/12-analytics-journal.js','/js/13-intel.js','/js/14-cost-roi-tracker.js',
 '/js/15-proof-affiliate.js','/js/16-trade-studio.js','/js/17-backtest-lab.js','/js/18-quantum-dom-dual.js',
 '/js/19-quantum-dom-montecarlo.js','/js/20-trade-recap-png.js','/js/21-backtest-dock.js',
 '/js/22-backtest-dock-controls.js','/js/23-backtest-header.js','/js/24-payout-wallet.js'
];
let runtimePromise=null;
function setTerminalStyles(enabled){
 document.querySelectorAll('[data-terminal-style]').forEach(link=>{link.disabled=!enabled;});
 const directory=document.getElementById('tt-directory-terminal-style');
 if(directory)directory.media=enabled?'all':'not all';
}
function loadScript(src){
 return new Promise((resolve,reject)=>{
  const target=new URL(src,location.href).pathname;
  const existing=[...document.scripts].find(s=>s.src&&new URL(s.src,location.href).pathname===target);
  if(existing){if(existing.dataset.loaded==='1')return resolve();existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',reject,{once:true});return;}
  const script=document.createElement('script');script.src=src;script.async=false;
  script.onload=()=>{script.dataset.loaded='1';resolve();};
  script.onerror=()=>reject(new Error('Gagal memuat '+src));
  document.body.appendChild(script);
 });
}
// tunggu CSS Terminal (lokal) selesai diunduh sebelum tampilan dibuka
function stylesReady(){
 const links=[...document.querySelectorAll('link[rel="stylesheet"][data-terminal-style]')].filter(l=>l.href.startsWith(location.origin));
 const each=links.map(l=>l.sheet?null:new Promise(done=>{l.addEventListener('load',done,{once:true});l.addEventListener('error',done,{once:true});}));
 return Promise.race([Promise.all(each),new Promise(done=>setTimeout(done,10000))]);
}
function setLoader(on){
 let el=document.getElementById('gbcViewLoader');
 if(!on){if(el)el.remove();document.documentElement.style.background='';return;}
 document.documentElement.style.background='#090b0f';
 if(el||!root)return;
 el=document.createElement('div');el.id='gbcViewLoader';el.setAttribute('role','status');
 el.style.cssText='min-height:80vh;display:flex;align-items:center;justify-content:center;background:#090b0f;color:#d9b674;font:600 12px Inter,system-ui,sans-serif;letter-spacing:.14em';
 el.textContent='MEMUAT TERMINAL…';
 root.parentNode.insertBefore(el,root);
}
// unduh CSS Terminal di latar belakang saat beranda sudah diam
function prefetchStyles(){
 document.querySelectorAll('link[rel="stylesheet"][data-terminal-style]').forEach(l=>{if(!l.href.startsWith(location.origin))return;const p=document.createElement('link');p.rel='prefetch';p.href=l.href;document.head.appendChild(p);});
}
window.addEventListener('load',()=>setTimeout(prefetchStyles,1500),{once:true});
async function loadTerminalRuntime(){
 if(runtimePromise)return runtimePromise;
 runtimePromise=(async()=>{for(const src of terminalScripts)await loadScript(src);})();
 try{await runtimePromise;}catch(error){runtimePromise=null;console.error('[GBC] Terminal runtime gagal dimuat',error);throw error;}
}
function showLanding(updateUrl){
 window.__GBC_ACTIVE_VIEW='landing';
 setLoader(false);
 if(window.GBCStopTerminalAccess)window.GBCStopTerminalAccess();
 if(root)root.hidden=true;
 setTerminalStyles(false);
 document.body.classList.remove('g-terminal');
 document.body.classList.add('fj');
 if(landing)landing.hidden=false;
 document.querySelectorAll('.fj-modal').forEach(x=>x.hidden=false);
 if(updateUrl&&location.hash==='#terminal')history.pushState({view:'landing'},'','/');
}
async function showTerminal(updateUrl){
 window.__GBC_ACTIVE_VIEW='terminal';
 if(updateUrl&&location.hash!=='#terminal')history.pushState({view:'terminal'},'','/#terminal');
 document.body.classList.remove('fj');
 document.body.classList.add('g-terminal');
 if(landing)landing.hidden=true;
 document.querySelectorAll('.fj-modal').forEach(x=>x.hidden=true);
 if(root)root.hidden=true;
 setTerminalStyles(true);
 setLoader(true);
 try{if(typeof window.GBCStartTerminalAccess==='function')await window.GBCStartTerminalAccess();else throw new Error('Terminal access gate belum siap.');}
 catch(error){console.error('[GBC] Gagal memeriksa akses terminal',error);}
}
window.GBCNavigateToLanding=()=>showLanding(true);
window.GBCNavigateToTerminal=()=>showTerminal(true);
window.addEventListener('gbc-terminal-unlocked',async()=>{
 if(window.__GBC_ACTIVE_VIEW!=='terminal')return;
 try{const runtime=loadTerminalRuntime();runtime.catch(()=>{});await stylesReady();if(window.__GBC_ACTIVE_VIEW!=='terminal')return;setLoader(false);if(root)root.hidden=false;await runtime;}
 catch(error){setLoader(false);if(root)root.hidden=false;const target=root&&root.querySelector('.app');if(target){const note=document.createElement('div');note.className='card';note.textContent='Terminal gagal dimuat. Muat ulang halaman dan coba kembali.';target.prepend(note);}}
});
function isTerminalLink(anchor){
 try{const u=new URL(anchor.href,location.href);return u.origin===location.origin&&(u.pathname==='/terminal.html'||u.hash==='#terminal');}catch(_){return false;}
}
document.addEventListener('click',event=>{
 const anchor=event.target.closest('a[href]');if(!anchor)return;
 if(isTerminalLink(anchor)){event.preventDefault();showTerminal(true);return;}
 const url=new URL(anchor.href,location.href);
 if(url.origin===location.origin&&url.pathname==='/'&&!url.hash&&window.__GBC_ACTIVE_VIEW==='terminal'){event.preventDefault();showLanding(true);}
});
function syncRoute(){if(location.pathname==='/terminal.html'||location.hash==='#terminal')showTerminal(false);else showLanding(false);}
window.addEventListener('popstate',syncRoute);
window.addEventListener('hashchange',syncRoute);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',syncRoute,{once:true});else syncRoute();
})();
