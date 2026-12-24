(function(){
  'use strict';
  const rootId='gbc-terminal-license-root';
  let checking=false, interval=null;
  const style=document.createElement('style');
  style.textContent="#"+rootId+"{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;background:radial-gradient(ellipse at 65% 0%,rgba(181,137,63,.13),transparent 40%),rgba(5,8,12,.98);color:#edf1f6;font-family:Inter,Arial,sans-serif;visibility:visible!important}"+
    "#"+rootId+" *{box-sizing:border-box}"+
    "#"+rootId+" .gbc-license-card{width:min(470px,100%);padding:30px;border:1px solid rgba(217,182,111,.42);background:#0d1219;box-shadow:0 30px 100px rgba(0,0,0,.65)}"+
    "#"+rootId+" .gbc-license-kicker{color:#d9b66f;font:700 10px JetBrains Mono,monospace;letter-spacing:.18em}"+
    "#"+rootId+" h2{font:600 29px Georgia,serif;margin:12px 0}"+
    "#"+rootId+" p{font-size:12px;line-height:1.7;color:#99a5b2}"+
    "#"+rootId+" label{display:block;margin:20px 0 14px;color:#9ba5b3;font:10px JetBrains Mono,monospace;letter-spacing:.13em}"+
    "#"+rootId+" input{display:block;width:100%;height:52px;margin-top:9px;padding:0 13px;background:#080d13;border:1px solid rgba(217,182,111,.25);color:#f4f0e6;font:13px JetBrains Mono,monospace;letter-spacing:.04em}"+
    "#"+rootId+" button{width:100%;min-height:48px;border:1px solid #d9b66f;background:linear-gradient(135deg,#e7c982,#b38a42);color:#14120d;font-weight:900;font-size:11px;letter-spacing:.12em;cursor:pointer}"+
    "#"+rootId+" button:disabled{opacity:.55;cursor:wait}"+
    "#"+rootId+" .gbc-license-status{min-height:20px;margin-top:12px;font-size:11px;color:#d4b875}"+
    "#"+rootId+" .gbc-license-status.error{color:#e58f84}"+
    "#"+rootId+" .gbc-license-foot{display:flex;justify-content:space-between;gap:12px;margin-top:20px;font-size:10px}"+
    "#"+rootId+" a{color:#d9b66f;text-decoration:none}"+
    "html.gbc-license-pending body>*:not(#"+rootId+"){visibility:hidden!important}";
  document.head.appendChild(style);
  function makeRoot(){
    let root=document.getElementById(rootId);
    if(root)return root;
    root=document.createElement('div');
    root.id=rootId;
    root.innerHTML='<div class="gbc-license-card"><div class="gbc-license-kicker">GOLDEN BREAK CAPITAL · LICENSED TERMINAL</div><h2>Unlock Full Terminal</h2><p>Masukkan LICENSE KEY aktif untuk membuka seluruh fitur advance. Lisensi akan diperiksa kembali secara berkala.</p><form id="gbcLicenseForm"><label>LICENSE KEY<input id="gbcLicenseInput" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="GBC-XXXXXXXX-XXXXXXXX-..." required></label><button id="gbcLicenseSubmit" type="submit">VERIFY & UNLOCK TERMINAL</button><div id="gbcLicenseStatus" class="gbc-license-status" role="status" aria-live="polite"></div></form><div class="gbc-license-foot"><a href="/">← Landing page</a><a href="#" id="gbcLicenseRelease">Ganti lisensi</a></div></div>';
    document.body.appendChild(root);
    root.querySelector('#gbcLicenseInput').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g,'');});
    root.querySelector('#gbcLicenseRelease').addEventListener('click',async e=>{e.preventDefault();const status=root.querySelector('#gbcLicenseStatus');status.textContent='Menutup sesi lisensi…';try{await window.GBCLicense.release();location.href='/';}catch(err){status.className='gbc-license-status error';status.textContent=err.message;}});
    root.querySelector('#gbcLicenseForm').addEventListener('submit',async e=>{
      e.preventDefault();
      const btn=root.querySelector('#gbcLicenseSubmit'),status=root.querySelector('#gbcLicenseStatus'),key=root.querySelector('#gbcLicenseInput').value.trim();
      btn.disabled=true;btn.textContent='VERIFYING…';status.className='gbc-license-status';status.textContent='Memvalidasi ke server…';
      try{await window.GBCLicense.verify(key);status.textContent='Lisensi aktif. Membuka terminal…';await unlock();}
      catch(err){status.className='gbc-license-status error';status.textContent=err.message||'Verifikasi gagal.';btn.disabled=false;btn.textContent='VERIFY & UNLOCK TERMINAL';}
    });
    return root;
  }
  function applyFeatures(features){
    if(!Array.isArray(features))return;
    const allowed=new Set(features);
    document.querySelectorAll('.nav .tab[data-view]').forEach(tab=>{
      const id=tab.dataset.view, visible=allowed.has(id);
      tab.hidden=!visible;
      const view=document.getElementById('view-'+id);
      if(view)view.hidden=!visible;
    });
    if(!allowed.has(document.querySelector('.nav .tab.active')?.dataset.view)){
      const next=document.querySelector('.nav .tab:not([hidden])');
      if(next)next.click();
    }
  }
  async function unlock(){
    const root=document.getElementById(rootId);
    const state=await window.GBCLicense.session();
    if(!state.valid)throw new Error('Lisensi belum aktif. Masukkan LICENSE KEY.');
    applyFeatures(state.license?.features||[]);
    window.__GBC_LICENSE_ACTIVE=true;
    window.__GBC_OWNER_MODE=state.owner===true;
    document.documentElement.classList.remove('gbc-license-pending');
    if(root)root.remove();
    if(interval)clearInterval(interval);
    interval=setInterval(async()=>{
      if(checking)return;
      checking=true;
      try{
        const latest=await window.GBCLicense.session();
        if(!latest.valid){window.__GBC_LICENSE_ACTIVE=false;window.__GBC_OWNER_MODE=false;document.documentElement.classList.add('gbc-license-pending');makeRoot();if(interval)clearInterval(interval);interval=null;}
        else {window.__GBC_OWNER_MODE=latest.owner===true;applyFeatures(latest.license?.features||[]);}
      }catch(_){window.__GBC_LICENSE_ACTIVE=false;window.__GBC_OWNER_MODE=false;document.documentElement.classList.add('gbc-license-pending');makeRoot();if(interval)clearInterval(interval);interval=null;}
      finally{checking=false;}
    },90000);
    return true;
  }
  async function start(){
    makeRoot();
    try{
      const state=await window.GBCLicense.session();
      if(state.valid) await unlock();
      else document.documentElement.classList.add('gbc-license-pending');
    }catch(err){
      const s=document.querySelector('#gbcLicenseStatus');
      if(s){s.className='gbc-license-status error';s.textContent='Pemeriksaan lisensi gagal: '+err.message;}
      document.documentElement.classList.add('gbc-license-pending');
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();