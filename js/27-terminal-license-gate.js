(function(){
  'use strict';
  // Link proof bersifat publik: arahkan ke Proof Center (tanpa gerbang lisensi).
  const proofQs=new URLSearchParams(location.search);
  if(['gbc','p','verify'].some(k=>proofQs.has(k))&&!/tool-proof/.test(location.pathname)){location.replace('/trading-tools/tool-proof.html'+location.search);return;}
  const rootId='gbc-terminal-license-root';
  let checking=false,interval=null,authBusy=false;
  const style=document.createElement('style');
  style.textContent="#"+rootId+"{position:fixed;inset:70px 0 0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;background:radial-gradient(ellipse at 65% 0%,rgba(181,137,63,.13),transparent 40%),rgba(5,8,12,.98);color:#edf1f6;font-family:Inter,Arial,sans-serif;visibility:visible!important}"+
    "#"+rootId+" *{box-sizing:border-box}#"+rootId+" .gbc-license-card{width:min(420px,100%);max-height:min(86dvh,560px);overflow-y:auto;padding:20px;border:1px solid rgba(217,182,111,.42);background:#0d1219;box-shadow:0 30px 100px rgba(0,0,0,.65)}"+
    "#"+rootId+" .gbc-license-kicker{color:#d9b66f;font:700 10px JetBrains Mono,monospace;letter-spacing:.18em}#"+rootId+" h2{font:600 24px Georgia,serif;margin:8px 0}#"+rootId+" p{font-size:12px;line-height:1.7;color:#99a5b2}"+
    "#"+rootId+" label{display:block;margin:16px 0 12px;color:#9ba5b3;font:10px JetBrains Mono,monospace;letter-spacing:.13em}#"+rootId+" input{display:block;width:100%;height:43px;margin-top:6px;padding:0 13px;background:#080d13;border:1px solid rgba(217,182,111,.25);color:#f4f0e6;font:13px JetBrains Mono,monospace}"+
    "#"+rootId+" button{width:100%;min-height:42px;margin-top:7px;border:1px solid #d9b66f;background:linear-gradient(135deg,#e7c982,#b38a42);color:#14120d;font-weight:900;font-size:10px;letter-spacing:.1em;cursor:pointer}#"+rootId+" button.secondary{background:#111923;color:#e9d5a6;border-color:rgba(217,182,111,.35)}#"+rootId+" button:disabled{opacity:.55;cursor:wait}"+
    "#"+rootId+" .gbc-license-status{min-height:22px;margin-top:12px;font-size:11px;line-height:1.6;color:#d4b875}#"+rootId+" .gbc-license-status.error{color:#e58f84}#"+rootId+" .gbc-license-status.ok{color:#83d9a8}#"+rootId+" .gbc-license-foot{display:flex;justify-content:space-between;gap:12px;margin-top:18px;font-size:10px}#"+rootId+" a{color:#d9b66f;text-decoration:none}"+
    "#"+rootId+" .gbc-loader{width:34px;height:34px;margin:24px auto;border:2px solid rgba(217,182,111,.2);border-top-color:#d9b66f;border-radius:50%;animation:gbc-spin .8s linear infinite}@keyframes gbc-spin{to{transform:rotate(360deg)}}"+
    "#"+rootId+" .gbc-auth-switch{display:flex;gap:8px;margin:12px 0}#"+rootId+" .gbc-auth-switch button{flex:1;margin:0}#"+rootId+" .gbc-hidden{display:none!important}html.gbc-license-pending body>*:not(#"+rootId+"):not(.gbc-shell-header):not(.g-head):not(.gbc-site-footer):not(.gbc-mobile-nav){visibility:hidden!important}";
  style.textContent += "@media(max-width:920px){#"+rootId+"{top:104px!important}}";
  document.head.appendChild(style);
  function makeRoot(){
    let root=document.getElementById(rootId);if(root)return root;
    root=document.createElement('div');root.id=rootId;
    root.innerHTML='<div class="gbc-license-card"><div class="gbc-license-kicker">GOLDEN BREAK CAPITAL · SECURE ACCESS</div><section id="gbcLoadingView"><h2>Verifying Access</h2><p>Menyiapkan sesi dan memeriksa izin akses ke server.</p><div class="gbc-loader"></div><div class="gbc-license-status">Mohon tunggu…</div></section><section id="gbcAuthView" class="gbc-hidden"><h2>Welcome Back</h2><p>Masuk sekali untuk seluruh Trading Tools. Akun yang sama digunakan untuk menyimpan dan memulihkan Backtest Lab.</p><button id="gbcGoogleLogin" type="button">CONTINUE WITH GOOGLE</button><div class="gbc-auth-switch"><button id="gbcEmailMode" class="secondary" type="button">LOGIN EMAIL</button><button id="gbcRegisterMode" class="secondary" type="button">DAFTAR EMAIL</button></div><div id="gbcEmailFields" class="gbc-hidden"><label>EMAIL<input id="gbcEmail" type="email" autocomplete="username" placeholder="nama@email.com"></label><label>PASSWORD<input id="gbcPassword" type="password" autocomplete="current-password" placeholder="Minimal 6 karakter"></label><button id="gbcEmailSubmit" type="button">LOGIN EMAIL</button><button id="gbcForgot" class="secondary" type="button">LUPA PASSWORD</button></div><div id="gbcAuthStatus" class="gbc-license-status" role="status" aria-live="polite"></div></section><section id="gbcVerifyView" class="gbc-hidden"><h2>Verify Your Email</h2><p>Kami sudah mengirim email verifikasi. Verifikasi alamat email, lalu kembali dan tekan tombol di bawah.</p><button id="gbcRefreshVerified" type="button">EMAIL SUDAH DIVERIFIKASI</button><button id="gbcResendVerification" class="secondary" type="button">KIRIM ULANG EMAIL VERIFIKASI</button><button id="gbcVerifySignOut" class="secondary" type="button">GANTI AKUN</button><div id="gbcVerifyStatus" class="gbc-license-status" role="status"></div></section><section id="gbcLicenseView" class="gbc-hidden"><h2>Activate License</h2><p>Masukkan LICENSE KEY untuk mengaktifkan akses akun ini.</p><form id="gbcLicenseForm"><label>LICENSE KEY<input id="gbcLicenseInput" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="GBC-XXXXXXXX-XXXXXXXX-..." required></label><button id="gbcLicenseSubmit" type="submit">VERIFY & UNLOCK TERMINAL</button></form><div id="gbcLicenseStatus" class="gbc-license-status" role="status" aria-live="polite"></div><div class="gbc-license-foot"><a href="/" id="gbcLicenseLanding">← Landing page</a><a href="#" id="gbcLicenseSignOut">Ganti akun</a></div></section></div>';
    document.body.appendChild(root);
    const $=id=>root.querySelector('#'+id);
    $('gbcGoogleLogin').addEventListener('click',async()=>{await withAuth(async()=>{await window.GBCLicense.signInGoogle();await start();});});
    $('gbcEmailMode').addEventListener('click',()=>{$('gbcEmailFields').classList.remove('gbc-hidden');$('gbcEmailSubmit').textContent='LOGIN EMAIL';$('gbcEmailSubmit').dataset.mode='login';$('gbcAuthStatus').textContent='';});
    $('gbcRegisterMode').addEventListener('click',()=>{$('gbcEmailFields').classList.remove('gbc-hidden');$('gbcEmailSubmit').textContent='DAFTAR & VERIFIKASI EMAIL';$('gbcEmailSubmit').dataset.mode='register';$('gbcAuthStatus').textContent='';});
    $('gbcEmailSubmit').addEventListener('click',async()=>{await withAuth(async()=>{const email=$('gbcEmail').value.trim(),password=$('gbcPassword').value;if(!email||password.length<6)throw new Error('Masukkan email valid dan password minimal 6 karakter.');if($('gbcEmailSubmit').dataset.mode==='register'){await window.GBCLicense.registerEmail(email,password);show('gbcVerifyView');$('gbcVerifyStatus').textContent='Email verifikasi telah dikirim ke '+email+'.';}else{await window.GBCLicense.signInEmail(email,password);await start();}});});
    $('gbcForgot').addEventListener('click',async()=>{await withAuth(async()=>{const email=$('gbcEmail').value.trim();if(!email)throw new Error('Isi email dulu.');await window.GBCLicense.resetPassword(email);$('gbcAuthStatus').textContent='Jika email terdaftar, tautan reset password sudah dikirim.';});});
    $('gbcRefreshVerified').addEventListener('click',async()=>{try{const u=await window.GBCLicense.currentUser();if(!u)throw new Error('Sesi login tidak ditemukan.');await u.reload();if(!u.emailVerified)throw new Error('Email belum terverifikasi. Periksa inbox dan spam.');await start();}catch(e){$('gbcVerifyStatus').textContent=e.message;}});
    $('gbcResendVerification').addEventListener('click',async()=>{try{const u=await window.GBCLicense.currentUser();if(!u)throw new Error('Login kembali untuk mengirim verifikasi.');await u.sendEmailVerification();$('gbcVerifyStatus').textContent='Email verifikasi dikirim ulang.';}catch(e){$('gbcVerifyStatus').textContent=e.message;}});
    $('gbcVerifySignOut').addEventListener('click',async()=>{await window.GBCLicense.signOut();show('gbcAuthView');});
    $('gbcLicenseInput').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g,'');});
    $('gbcLicenseForm').addEventListener('submit',async e=>{e.preventDefault();const btn=$('gbcLicenseSubmit'),status=$('gbcLicenseStatus');btn.disabled=true;btn.textContent='VERIFYING…';status.className='gbc-license-status';status.textContent='Memvalidasi ke server…';try{await window.GBCLicense.verify($('gbcLicenseInput').value.trim());status.textContent='Lisensi aktif. Membuka terminal…';await unlock();}catch(err){status.className='gbc-license-status error';status.textContent=err.message||'Verifikasi gagal.';btn.disabled=false;btn.textContent='VERIFY & UNLOCK TERMINAL';}});
    $('gbcLicenseSignOut').addEventListener('click',async e=>{e.preventDefault();try{await window.GBCLicense.release().catch(()=>{});await window.GBCLicense.signOut();show('gbcAuthView');}catch(err){$('gbcLicenseStatus').textContent=err.message;}});
    return root;
  }
  window.GBCOpenLicenseEntry=function(){show('gbcLicenseView');const input=document.getElementById('gbcLicenseInput');if(input)setTimeout(()=>input.focus(),40);};
  function show(id){const root=makeRoot();['gbcLoadingView','gbcAuthView','gbcVerifyView','gbcLicenseView'].forEach(x=>root.querySelector('#'+x).classList.toggle('gbc-hidden',x!==id));document.documentElement.classList.add('gbc-license-pending');}
  async function withAuth(fn){if(authBusy)return;authBusy=true;const root=makeRoot(),status=root.querySelector('#gbcAuthStatus');status.className='gbc-license-status';status.textContent='Memproses autentikasi…';root.querySelectorAll('button').forEach(b=>b.disabled=true);try{await fn();}catch(e){status.className='gbc-license-status error';status.textContent=e.message||'Login gagal.';}finally{authBusy=false;root.querySelectorAll('button').forEach(b=>b.disabled=false);}}
  function applyFeatures(features){if(!Array.isArray(features))return;const allowed=new Set(features);document.querySelectorAll('.nav .tab[data-view]').forEach(tab=>{const id=tab.dataset.view,visible=allowed.has(id);tab.hidden=!visible;const view=document.getElementById('view-'+id);if(view)view.hidden=!visible;});if(!allowed.has(document.querySelector('.nav .tab.active')?.dataset.view)){const next=document.querySelector('.nav .tab:not([hidden])');if(next)next.click();}}
  async function unlock(preset){
    const root=document.getElementById(rootId),state=preset||await window.GBCLicense.session();
    if(!state.valid)throw new Error('Lisensi belum aktif. Masukkan LICENSE KEY.');
    applyFeatures(state.license?.features||[]);window.__GBC_LICENSE_ACTIVE=true;window.__GBC_OWNER_MODE=state.owner===true;
    document.documentElement.classList.remove('gbc-license-pending');if(root)root.remove();if(interval)clearInterval(interval);window.dispatchEvent(new CustomEvent('gbc-terminal-unlocked'));
    interval=setInterval(async()=>{if(checking)return;checking=true;try{const latest=await window.GBCLicense.session();if(!latest.valid){window.__GBC_LICENSE_ACTIVE=false;window.__GBC_OWNER_MODE=false;show('gbcLicenseView');if(interval)clearInterval(interval);interval=null;}else{window.__GBC_OWNER_MODE=latest.owner===true;applyFeatures(latest.license?.features||[]);}}catch(e){if(!e||(e.status!==401&&e.status!==403))return;window.__GBC_LICENSE_ACTIVE=false;window.__GBC_OWNER_MODE=false;show('gbcAuthView');if(interval)clearInterval(interval);interval=null;}finally{checking=false;}},90000);
    return true;
  }
  async function start(){
    // baru saja diverifikasi (mis. lewat popup Trading Tools): langsung buka, tanpa overlay kedua
    const last=window.__GBC_LAST_ACCESS;
    if(last&&Date.now()-last.at<120000){await unlock(last.state);return;}
    // pindah halaman: akses sah <10 menit untuk user yang sama dibuka tanpa popup, lalu diverifikasi ulang di belakang layar
    try{
      const c=JSON.parse(sessionStorage.getItem('gbc_access')||'null');
      if(c&&Date.now()-c.at<600000){
        const u=await window.GBCLicense.currentUser();
        if(u&&!u.isAnonymous&&u.uid===c.uid){
          await unlock(c.state);
          window.GBCLicense.session().then(s=>{if(s&&!s.valid){sessionStorage.removeItem('gbc_access');document.documentElement.classList.add('gbc-license-pending');makeRoot();show('gbcLicenseView');}}).catch(()=>{});
          return;
        }
      }
    }catch(_){}
    makeRoot();show('gbcLoadingView');
    try{
      const state=await window.GBCLicense.session();
      if(state.valid){await unlock(state);return;}
    }catch(_){}
    const user=await window.GBCLicense.currentUser();
    if(!user||user.isAnonymous){show('gbcAuthView');return;}
    if(user.emailVerified===false){show('gbcVerifyView');return;}
    show('gbcLicenseView');
  }
  window.GBCStartTerminalAccess=start;
  window.GBCStopTerminalAccess=function(){const root=document.getElementById(rootId);if(root)root.remove();if(interval)clearInterval(interval);interval=null;document.documentElement.classList.remove('gbc-license-pending');};
  const isTerminalContext=()=>window.__GBC_ACTIVE_VIEW==='terminal'||document.body.classList.contains('g-toolpage');
  window.addEventListener('gbc-auth-returned',()=>{if(isTerminalContext())start();});
  if(isTerminalContext()){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();}
})();
