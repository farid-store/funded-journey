(function(){
  'use strict';
  const FIREBASE_CONFIG = (() => {
    const base = {
      apiKey: 'AIzaSyBgg7ej9CMfb3XbVJynMvZ80mwEzmOv2VA',
      authDomain: 'funded-journey.firebaseapp.com',
      projectId: 'funded-journey',
      storageBucket: 'funded-journey.firebasestorage.app',
      messagingSenderId: '754781112163',
      appId: '1:781112163:web:cc9c398d8ad5e303b4f556',
      measurementId: 'G-WBLPS7B1VM'
    };
    try {
      const encoded = new URLSearchParams(location.search).get('fb');
      return encoded ? Object.assign({}, base, JSON.parse(atob(encoded))) : base;
    } catch (_) { return base; }
  })();
  let persistenceReady=null,persistenceReadyDone=false;
  function getAuth(){
    if(!window.firebase||!firebase.auth||!firebase.initializeApp)throw new Error('Firebase Authentication belum tersedia.');
    if(!firebase.apps||!firebase.apps.length)firebase.initializeApp(FIREBASE_CONFIG);
    const auth=firebase.auth();
    if(!persistenceReady)persistenceReady=auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(error=>{console.warn('Firebase LOCAL persistence',error);}).then(()=>{persistenceReadyDone=true;});
    return auth;
  }
  async function ensureLocalPersistence(){const auth=getAuth();if(persistenceReady)await persistenceReady;return auth;}
  async function currentUser(){
    const auth=await ensureLocalPersistence();
    if(auth.currentUser)return auth.currentUser;
    return new Promise((resolve,reject)=>{
      let unsub=()=>{},settled=false;
      const finish=(fn,value)=>{if(settled)return;settled=true;try{unsub();}catch(_){}fn(value);};
      unsub=auth.onAuthStateChanged(user=>finish(resolve,user||null),err=>finish(reject,err));
    });
  }
  async function signedInUser(){
    const user=await currentUser();
    if(!user||user.isAnonymous)throw new Error('Silakan login dengan Google atau email/password terlebih dahulu.');
    if(user.emailVerified===false){
      try{await user.sendEmailVerification();}catch(_){}
      throw new Error('Email belum diverifikasi. Periksa inbox email, lalu login kembali setelah verifikasi.');
    }
    return user;
  }
  async function request(action,payload,needsUser){
    const headers={'Content-Type':'application/json'};
    if(needsUser!==false){const user=await signedInUser();headers.Authorization='Bearer '+await user.getIdToken(true);}
    const response=await fetch('/api/license',{method:'POST',credentials:'same-origin',cache:'no-store',headers,body:JSON.stringify(Object.assign({action},payload||{}))});
    const data=await response.json().catch(()=>({}));
    if(!response.ok||data.ok===false&&data.error){const error=new Error(data.error||('HTTP '+response.status));error.status=response.status;throw error;}
    return data;
  }
  async function readLocalBacktestSnapshot(){
    try{return await new Promise(resolve=>{if(!window.indexedDB)return resolve(null);const req=indexedDB.open('ffx_bt',1);req.onerror=()=>resolve(null);req.onupgradeneeded=()=>{try{req.transaction.abort();}catch(_){}resolve(null);};req.onsuccess=()=>{const db=req.result;if(!db.objectStoreNames.contains('kv')){db.close();return resolve(null);}const q=db.transaction('kv','readonly').objectStore('kv').get('last');q.onsuccess=()=>{const v=q.result;db.close();resolve(v&&v.B?JSON.stringify(Object.assign({},v,{v:2,savedAt:Date.now()})):null);};q.onerror=()=>{db.close();resolve(null);};};});}catch(_){return null;}
  }
  async function prepareBacktestTransition(){
    try{
      if(window.__BT&&window.__BT.prepareAccountTransition)return await window.__BT.prepareAccountTransition();
      const old=getAuth().currentUser;
      const localRaw=await readLocalBacktestSnapshot();
      if(!old||!old.isAnonymous){return localRaw?{sourceUid:null,raw:localRaw}:null;}
      if(!firebase.firestore)return localRaw?{sourceUid:old.uid,raw:localRaw}:null;
      const ref=firebase.firestore().collection('users').doc(old.uid).collection('backtestSnapshots').doc('latest');
      const metaSnap=await ref.get();if(!metaSnap.exists)return {sourceUid:old.uid,raw:localRaw};
      const meta=metaSnap.data()||{},chunks=await ref.collection('chunks').get();
      const parts=chunks.docs.map(d=>d.data()).sort((a,b)=>Number(a.i)-Number(b.i));
      if(parts.length!==Number(meta.chunkCount))throw new Error('Backup anonim belum lengkap; data sumber tetap dipertahankan.');
      return {sourceUid:old.uid,raw:parts.map(x=>x.data||'').join(''),meta};
    }catch(e){console.warn('Capture backtest before login',e);return null;}
  }
  async function finishBacktestTransition(snapshot){
    try{
      if(!snapshot)return;
      if(window.__BT&&window.__BT.finishAccountTransition){await window.__BT.finishAccountTransition(snapshot);return;}
      const user=getAuth().currentUser;if(!user||user.isAnonymous||!snapshot.raw||snapshot.sourceUid===user.uid||!firebase.firestore)return;
      const db=firebase.firestore(),target=db.collection('users').doc(user.uid).collection('backtestSnapshots').doc('latest');
      const existing=await target.get();if(existing.exists){console.info('Target backtest backup already exists; preserving both source and destination.');return;}
      const raw=String(snapshot.raw),parsed=JSON.parse(raw),size=700000,parts=[];
      for(let i=0;i<raw.length;i+=size)parts.push(raw.slice(i,i+size));
      for(let i=0;i<parts.length;i+=5){const batch=db.batch();parts.slice(i,i+5).forEach((data,j)=>batch.set(target.collection('chunks').doc(String(i+j).padStart(5,'0')),{i:i+j,data}));await batch.commit();}
      await target.set(Object.assign({},snapshot.meta||{},{v:2,name:parsed.name||'Backtest',savedAtMs:Date.now(),chunkCount:parts.length,bytes:raw.length,migratedFrom:snapshot.sourceUid}));
    }catch(e){console.warn('Backtest migration after login',e);}
  }
  function isIOSStandalone(){
    const ua=navigator.userAgent||'';
    const ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1);
    const standalone=navigator.standalone===true||!!(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches);
    return ios&&standalone;
  }
  function isIOSStandalone(){
    const ua=navigator.userAgent||'';
    const ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1);
    const standalone=navigator.standalone===true||!!(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches);
    return ios&&standalone;
  }
  async function signInGoogle(){
    const auth=getAuth(),provider=new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({prompt:'select_account'});

    // iOS Home Screen apps cannot reliably host Firebase popup windows.
    if(isIOSStandalone()){
      await ensureLocalPersistence();
      const transition=await prepareBacktestTransition();
      try{if(transition)localStorage.setItem('gbc_auth_backtest_migration',JSON.stringify(transition));}catch(_){}
      await auth.signInWithRedirect(provider);return null;
    }

    // Firebase popup must be opened during the original tap/click gesture.
    // Persistence is initialized while the shared header is bootstrapped.
    if(!persistenceReadyDone){
      await ensureLocalPersistence();
      const transition=await prepareBacktestTransition();
      try{if(transition)localStorage.setItem('gbc_auth_backtest_migration',JSON.stringify(transition));}catch(_){}
      await auth.signInWithRedirect(provider);return null;
    }

    const popupPromise=auth.signInWithPopup(provider);
    const transition=await prepareBacktestTransition();
    let user;
    try{user=(await popupPromise).user;}
    catch(e){
      if(!['auth/popup-blocked','auth/operation-not-supported-in-this-environment'].includes(e.code))throw e;
      try{if(transition)localStorage.setItem('gbc_auth_backtest_migration',JSON.stringify(transition));}catch(_){}
      await auth.signInWithRedirect(provider);return null;
    }
    await finishBacktestTransition(transition);await touchRegisteredMember(user);
    window.dispatchEvent(new Event('gbc-auth-returned'));
    return user;
  }
  async function signInEmail(email,password){
    const auth=await ensureLocalPersistence(),old=auth.currentUser,transition=await prepareBacktestTransition();
    let user;
    if(old&&old.isAnonymous){
      try{const cred=firebase.auth.EmailAuthProvider.credential(email,password);user=(await old.linkWithCredential(cred)).user;}
      catch(e){if(!['auth/email-already-in-use','auth/credential-already-in-use'].includes(e.code))throw e;user=(await auth.signInWithEmailAndPassword(email,password)).user;}
    }else user=(await auth.signInWithEmailAndPassword(email,password)).user;
    await finishBacktestTransition(transition);await touchRegisteredMember(user);return user;
  }
  async function registerEmail(email,password,displayName){
    const auth=await ensureLocalPersistence(),old=auth.currentUser,transition=await prepareBacktestTransition();
    let user;
    if(old&&old.isAnonymous){
      try{const cred=firebase.auth.EmailAuthProvider.credential(email,password);user=(await old.linkWithCredential(cred)).user;}
      catch(e){if(e.code!=='auth/email-already-in-use'&&e.code!=='auth/credential-already-in-use')throw e;user=(await auth.createUserWithEmailAndPassword(email,password)).user;}
    }else user=(await auth.createUserWithEmailAndPassword(email,password)).user;
    const cleanDisplayName=String(displayName||'').trim().slice(0,100);
    if(cleanDisplayName&&user.updateProfile){try{await user.updateProfile({displayName:cleanDisplayName});}catch(error){console.warn('Firebase display name update failed',error);}}
    await finishBacktestTransition(transition);
    await touchRegisteredMember(user,true);
    await user.sendEmailVerification();return user;
  }
  function currentTool(){const s=document.querySelector('script[data-view]');if(s&&s.dataset.view)return s.dataset.view;if(window.__GBC_ACTIVE_VIEW==='terminal')return 'terminal';return /terminal\.html$/.test(location.pathname)?'terminal':'trading-tools';}
  const memberTouchInFlight=new Map();
  async function touchRegisteredMember(user){
    if(!user||user.isAnonymous||!String(user.email||'').trim())return false;
    const uid=user.uid,storageKey='gbc_member_session_'+uid;
    if(memberTouchInFlight.has(uid))return memberTouchInFlight.get(uid);
    const task=(async()=>{
      let newSession=false;try{newSession=sessionStorage.getItem(storageKey)!=='1';}catch(_){newSession=true;}
      const send=async forceRefresh=>{
        const token=await user.getIdToken(!!forceRefresh);
        return fetch('/api/license',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({action:'member:touch',newSession})});
      };
      try{
        let response=await send(false);
        if(response.status===401)response=await send(true);
        const data=await response.json().catch(()=>({}));
        if(!response.ok||data.ok!==true)throw new Error(data.error||('Member sync HTTP '+response.status));
        try{sessionStorage.setItem(storageKey,'1');}catch(_){}
        window.dispatchEvent(new CustomEvent('gbc-member-synced',{detail:{uid}}));
        return true;
      }catch(error){console.warn('Registered member sync failed; it will retry on the next auth event/page load.',error);return false;}
    })();
    memberTouchInFlight.set(uid,task);
    try{return await task;}finally{memberTouchInFlight.delete(uid);}
  }
  try{getAuth().onAuthStateChanged(user=>{if(user)touchRegisteredMember(user);});}catch(_){}
  async function completeGoogleRedirect(user){
    if(!user)return null;
    let pending=null;try{pending=JSON.parse(localStorage.getItem('gbc_auth_backtest_migration')||'null');}catch(_){}
    if(pending){await finishBacktestTransition(pending);try{localStorage.removeItem('gbc_auth_backtest_migration');}catch(_){}}
    await touchRegisteredMember(user);
    window.dispatchEvent(new Event('gbc-auth-returned'));
    return user;
  }
  try{
    // Wait until LOCAL persistence is fully configured before consuming the redirect result.
    ensureLocalPersistence().then(auth=>auth.getRedirectResult()).then(async result=>{
      if(result&&result.user)await completeGoogleRedirect(result.user);
    }).catch(async error=>{
      // Linking an anonymous account to an existing Google account can return
      // credential-already-in-use. Sign in to that existing account instead.
      const code=error&&error.code||'';
      if(code==='auth/credential-already-in-use'||code==='auth/account-exists-with-different-credential'){
        try{
          const auth=await ensureLocalPersistence();
          const credential=firebase.auth.GoogleAuthProvider.credentialFromError(error);
          if(!credential)throw error;
          const signed=await auth.signInWithCredential(credential);
          await completeGoogleRedirect(signed.user);
          return;
        }catch(fallbackError){console.error('Google redirect fallback failed',fallbackError);return;}
      }
      if(code!=='auth/no-auth-event')console.warn('Firebase redirect sign-in',error);
    });
  }catch(error){console.warn('Firebase redirect initialization',error);}
  window.GBCLicense={
    currentUser,
    signInGoogle,
    signInEmail,
    registerEmail,
    signOut:async()=>{window.__GBC_LAST_ACCESS=null;try{sessionStorage.removeItem('gbc_access');sessionStorage.removeItem('gbc_acct');}catch(_){}const user=await currentUser().catch(()=>null);try{if(user)sessionStorage.removeItem('gbc_member_session_'+user.uid);}catch(_){}return getAuth().signOut();},
    verify:key=>request('verify',{key},true),
    requestLicense:payload=>request('license:request',payload,true),
    resetPassword:email=>ensureLocalPersistence().then(auth=>{const value=String(email||'').trim();if(!value)throw new Error('Email wajib diisi.');return auth.sendPasswordResetEmail(value);}),
    session:async(tool)=>{
      // ingat hasil sah terakhir agar gate tidak menampilkan verifikasi kedua
      const remember=async r=>{window.__GBC_LAST_ACCESS=r&&r.valid?{at:Date.now(),state:r}:null;
        try{const u=r&&r.valid&&await window.GBCLicense.currentUser();
          if(u&&u.uid)sessionStorage.setItem('gbc_access',JSON.stringify({at:Date.now(),uid:u.uid,state:{valid:true,owner:!!r.owner,license:{features:(r.license&&r.license.features)||[]}}}));
          else sessionStorage.removeItem('gbc_access');}catch(_){}
        return r;};
      const selectedTool=String(tool||currentTool());
      try{const owner=await request('session',{tool:selectedTool},false);if(owner&&owner.valid&&owner.owner)return remember(owner);}
      catch(error){if(error.status!==401)throw error;}
      return remember(await request('session',{tool:selectedTool},true));
    },
    release:()=>request('release',{},true),
    publicSettings:async()=>{
      const response=await fetch('/api/license?action=public%3Asettings',{credentials:'same-origin',cache:'no-store'});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||'Tidak bisa memuat pengaturan publik.');
      return data;
    },
    admin:(action,payload)=>request(action,payload,false)
  };


  // Trading Tools entry point: authentication and license requests stay inside index.html.
  function initTradingToolsEntry(){
    const cta=document.getElementById('gbcTradingToolsCta');
    const modal=document.getElementById('gbcToolsAccess');
    if(!cta||!modal||cta.dataset.gbcBound==='1')return;
    cta.dataset.gbcBound='1';
    const $=id=>modal.querySelector('#'+id);
    let mode='login',busy=false,currentMember=null,flowToken=0;
    const views=['gttCheckingPanel','gttAuthPanel','gttVerifyPanel','gttAccountPanel'];
    const show=id=>{views.forEach(key=>{const el=$(key);if(el)el.hidden=key!==id;});};
    const message=(id,value,error)=>{const el=$(id);if(!el)return;el.textContent=value||'';el.classList.toggle('is-error',!!error);el.classList.toggle('is-ok',!!value&&!error);};
    const setBusy=value=>{busy=!!value;modal.querySelectorAll('button,input').forEach(el=>{if(el.dataset.keepEnabled!=='1')el.disabled=busy;});};
    function setMode(value){
      mode=value==='register'?'register':'login';
      $('gttNameField').hidden=mode!=='register';
      $('gttName').required=mode==='register';
      $('gttAuthSubmit').textContent=mode==='register'?'CREATE ACCOUNT':'SIGN IN';
      $('gttLoginMode').classList.toggle('is-active',mode==='login');
      $('gttRegisterMode').classList.toggle('is-active',mode==='register');
      message('gttAuthStatus','');
    }
    function open(){
      const flow=++flowToken;
      modal.hidden=false;modal.setAttribute('aria-hidden','false');document.body.classList.add('gtt-modal-open');
      setMode('login');
      show('gttCheckingPanel');
      message('gttCheckingStatus','Memeriksa sesi akun dan status license…');
      message('gttAccountStatus','');
      refresh(flow).catch(error=>{
        if(flow!==flowToken)return;
        show('gttAuthPanel');
        message('gttAuthStatus',error.message||'Tidak dapat memeriksa sesi akun.',true);
      });
      setTimeout(()=>{const field=$('gttEmail');if(!modal.hidden&&$('gttAuthPanel')&&!$('gttAuthPanel').hidden&&field&&!field.value)field.focus();},80);
    }
    function close(){
      flowToken++;
      modal.hidden=true;modal.setAttribute('aria-hidden','true');document.body.classList.remove('gtt-modal-open');
    }
    async function showVerification(user){
      currentMember=user||null;show('gttVerifyPanel');
      $('gttVerifyEmail').textContent=(user&&user.email)||'Email akun';
      message('gttVerifyStatus','Kami mengirim tautan verifikasi ke alamat email tersebut.');
    }
    function showAccount(user,state){
      currentMember=user;
      $('gttAccountName').textContent=user.displayName||String(user.email||'').split('@')[0]||'Member';
      $('gttAccountEmail').textContent=user.email||'';
      $('gttRequestEmail').value=user.email||'';
      $('gttFullName').value=user.displayName||$('gttFullName').value||'';
      const hasAccess=!!(state&&state.valid);
      const launch=$('gttOpenTerminal'),form=$('gttLicenseRequestForm');
      launch.hidden=!hasAccess;
      form.hidden=hasAccess;
      show('gttAccountPanel');
      if(hasAccess){
        message('gttAccountStatus',state.owner?'Owner access aktif. Terminal siap dibuka.':'License aktif. Terminal siap dibuka.');
      }else{
        message('gttAccountStatus','Akun berhasil masuk. Lengkapi data untuk mengajukan akses Trading Tools.');
      }
    }
    async function routeUser(user,flow=flowToken){
      if(flow!==flowToken||modal.hidden)return;
      if(!user||user.isAnonymous){currentMember=null;show('gttAuthPanel');setMode(mode);return;}
      currentMember=user;
      show('gttCheckingPanel');
      message('gttCheckingStatus','Memverifikasi akun dan license…');
      await touchRegisteredMember(user);
      if(flow!==flowToken||modal.hidden||!currentMember||currentMember.uid!==user.uid)return;
      if(user.emailVerified===false){await showVerification(user);return;}
      let state=null;
      try{state=await window.GBCLicense.session('terminal');}
      catch(error){console.warn('Trading Tools license status',error);}
      if(flow!==flowToken||modal.hidden||!currentMember||currentMember.uid!==user.uid)return;
      showAccount(user,state);
    }
    async function refresh(flow=flowToken){
      const user=await currentUser().catch(()=>null);
      if(flow!==flowToken||modal.hidden)return;
      await routeUser(user,flow);
    }
    async function authenticate(task){
      if(busy)return;
      const flow=flowToken;
      setBusy(true);message('gttAuthStatus','Memproses autentikasi…');
      try{
        const user=await task();
        if(flow!==flowToken||modal.hidden)return;
        if(user)await routeUser(user,flow);
        else{
          const active=await currentUser().catch(()=>null);
          if(flow===flowToken&&!modal.hidden&&active)await routeUser(active,flow);
        }
      }catch(error){if(flow===flowToken)message('gttAuthStatus',error.message||'Autentikasi gagal.',true);}
      finally{setBusy(false);}
    }
    cta.addEventListener('click',event=>{event.preventDefault();open();});
    modal.addEventListener('click',event=>{
      if(event.target.closest('[data-gtt-close]'))close();
      const tab=event.target.closest('[data-gtt-mode]');
      if(tab)setMode(tab.dataset.gttMode);
    });
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!modal.hidden)close();});
    $('gttGoogle').addEventListener('click',()=>authenticate(()=>window.GBCLicense.signInGoogle()));
    $('gttAuthForm').addEventListener('submit',event=>{
      event.preventDefault();
      const email=$('gttEmail').value.trim(),password=$('gttPassword').value;
      if(mode==='register'){
        const name=$('gttName').value.trim();
        if(!name)return message('gttAuthStatus','Nama lengkap wajib diisi.',true);
        if(password.length<6)return message('gttAuthStatus','Password minimal 6 karakter.',true);
        authenticate(()=>window.GBCLicense.registerEmail(email,password,name));
      }else{
        if(password.length<6)return message('gttAuthStatus','Password minimal 6 karakter.',true);
        authenticate(()=>window.GBCLicense.signInEmail(email,password));
      }
    });
    $('gttForgot').addEventListener('click',async()=>{
      const email=$('gttEmail').value.trim();
      if(!email)return message('gttAuthStatus','Isi email terlebih dahulu.',true);
      try{await window.GBCLicense.resetPassword(email);message('gttAuthStatus','Jika email terdaftar, tautan reset password sudah dikirim.');}
      catch(error){message('gttAuthStatus',error.message,true);}
    });
    $('gttResendVerification').addEventListener('click',async()=>{
      try{const user=await currentUser();if(!user)throw new Error('Sesi login tidak ditemukan.');await user.sendEmailVerification();message('gttVerifyStatus','Email verifikasi berhasil dikirim ulang.');}
      catch(error){message('gttVerifyStatus',error.message,true);}
    });
    $('gttCheckVerification').addEventListener('click',async()=>{
      try{let user=await currentUser();if(!user)throw new Error('Sesi login tidak ditemukan.');await user.reload();user=await currentUser();if(!user.emailVerified)throw new Error('Email belum terverifikasi. Periksa inbox dan folder spam.');await routeUser(user);}
      catch(error){message('gttVerifyStatus',error.message,true);}
    });
    $('gttVerifySignOut').addEventListener('click',async()=>{
      try{await window.GBCLicense.signOut();currentMember=null;show('gttAuthPanel');setMode('login');message('gttAuthStatus','Anda sudah keluar dari akun.');}
      catch(error){message('gttVerifyStatus',error.message,true);}
    });
    $('gttLicenseRequestForm').addEventListener('submit',async event=>{
      event.preventDefault();if(busy)return;
      const payload={fullName:$('gttFullName').value.trim(),broker:$('gttBroker').value.trim(),accountId:$('gttAccountId').value.trim(),whatsappNumber:$('gttWhatsapp').value.trim()};
      if(!payload.fullName||!payload.broker||!payload.whatsappNumber)return message('gttAccountStatus','Nama, broker/prop firm, dan WhatsApp wajib diisi.',true);
      setBusy(true);message('gttAccountStatus','Mengirim request license ke admin…');
      try{
        const result=await window.GBCLicense.requestLicense(payload);
        $('gttLicenseRequestForm').hidden=true;
        message('gttAccountStatus','Request license berhasil tercatat. Admin dapat meninjaunya pada Admin Dashboard → License Requests. ID: '+(result.requestId||'tersimpan'));
      }catch(error){
        message('gttAccountStatus',error.message||'Request license gagal.',true);
        if(error.status===403||/verifik/i.test(error.message||'')){const user=await currentUser().catch(()=>null);if(user)await showVerification(user);}
      }finally{setBusy(false);}
    });
    $('gttOpenTerminal').addEventListener('click',()=>{
      close();
      if(typeof window.GBCNavigateToTerminal==='function')window.GBCNavigateToTerminal();
      else location.href='/#terminal';
    });
    $('gttAccountLogout').addEventListener('click',async()=>{
      if(busy)return;
      setBusy(true);
      try{await window.GBCLicense.signOut();currentMember=null;show('gttAuthPanel');setMode('login');message('gttAuthStatus','Anda sudah keluar dari akun.');}
      catch(error){message('gttAccountStatus',error.message,true);}
      finally{setBusy(false);}
    });
    modal.__gbcOpen=open;modal.__gbcClose=close;
  }

  // Shared account identity for the landing page, terminal, and every tool page.
  function initAccountHeader(){
    const header=document.querySelector('.g-head-actions')||document.querySelector('.gbc-shell-header');
    if(!header)return;
    initTradingToolsEntry();
    if(header.querySelector('.gbc-account-menu'))return;
    const wrap=document.createElement('div');
    wrap.className='gbc-account-menu';
    wrap.innerHTML='<button class="gbc-account-trigger" id="gbcAccountTrigger" type="button" aria-haspopup="true" aria-expanded="false"><span class="gbc-account-avatar" id="gbcAccountAvatar">G</span><span class="gbc-account-copy"><strong id="gbcAccountName">LOGIN</strong><small id="gbcAccountEmail">Masuk ke akun Golden Break</small></span><span class="gbc-account-chevron" aria-hidden="true">⌄</span></button><div class="gbc-account-dropdown" id="gbcAccountDropdown" hidden><div class="gbc-account-state" id="gbcAccountState">ACCOUNT</div><button type="button" data-gbc-account-action="license">MASUKKAN LICENSE <span>↗</span></button><button type="button" class="gbc-account-logout" data-gbc-account-action="logout">KELUAR</button></div></div>';
    header.appendChild(wrap);
    try{const c=JSON.parse(sessionStorage.getItem('gbc_acct')||'null');if(c){wrap.querySelector('#gbcAccountName').textContent=c.name;wrap.querySelector('#gbcAccountEmail').textContent=c.email;wrap.querySelector('#gbcAccountAvatar').textContent=c.initials;}}catch(_){}
    const trigger=wrap.querySelector('#gbcAccountTrigger'),dropdown=wrap.querySelector('#gbcAccountDropdown');
    let activeUid=null,licenseCheck=0;
    const close=()=>{dropdown.hidden=true;trigger.setAttribute('aria-expanded','false');wrap.classList.remove('is-open');};
    const initials=user=>String(user.displayName||user.email||'G').trim().split(/[\\s@._-]+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'G';
    function render(user){
      activeUid=user&& !user.isAnonymous ? user.uid : null;
      const avatar=wrap.querySelector('#gbcAccountAvatar'),name=wrap.querySelector('#gbcAccountName'),email=wrap.querySelector('#gbcAccountEmail'),state=wrap.querySelector('#gbcAccountState');
      avatar.replaceChildren();avatar.classList.remove('gbc-brand-mark');
      try{if(activeUid)sessionStorage.setItem('gbc_acct',JSON.stringify({name:user.displayName||String(user.email||'').split('@')[0]||'Account',email:user.email||'',initials:initials(user)}));else sessionStorage.removeItem('gbc_acct');}catch(_){}
      if(activeUid){
        const label=user.displayName||String(user.email||'').split('@')[0]||'Account';
        name.textContent=label;email.textContent=user.email||'Email tidak tersedia';
        if(user.photoURL){const img=document.createElement('img');img.alt='';img.referrerPolicy='no-referrer';img.src=user.photoURL;img.onerror=()=>{img.remove();avatar.textContent=initials(user);};avatar.appendChild(img);}else avatar.textContent=initials(user);
        state.textContent='MEMERIKSA AKSES LISENSI…';
      }else{
        name.textContent='LOGIN';email.textContent='Masuk ke akun Golden Break';avatar.classList.add('gbc-brand-mark');avatar.innerHTML='<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M18 2.8 31 8v9.2c0 8.2-5.3 13.5-13 16C10.3 30.7 5 25.4 5 17.2V8z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M23.8 12.1a8.5 8.5 0 1 0 .7 10.7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M18.5 18h6.3v5.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';state.textContent='BELUM LOGIN';
      }
      close();
      if(!activeUid)return;
      const check=++licenseCheck;
      window.GBCLicense.session().then(result=>{
        if(check!==licenseCheck||activeUid!==user.uid)return;
        state.textContent=result&&result.valid?'LICENSE AKTIF':'LOGIN BERHASIL · BELUM ADA LICENSE';
      }).catch(()=>{
        if(check===licenseCheck&&activeUid===user.uid)state.textContent='LOGIN BERHASIL · BELUM ADA LICENSE';
      });
    }
    trigger.addEventListener('click',async()=>{
      if(!activeUid){try{await window.GBCLicense.signInGoogle();}catch(e){console.warn('Google sign-in',e);alert(e.message||'Login Google gagal.');}return;}
      const opening=dropdown.hidden;dropdown.hidden=!opening;trigger.setAttribute('aria-expanded',String(opening));wrap.classList.toggle('is-open',opening);
    });
    dropdown.addEventListener('click',async e=>{
      const button=e.target.closest('[data-gbc-account-action]');if(!button)return;
      const action=button.dataset.gbcAccountAction;close();
      if(action==='license'){
        if(typeof window.GBCOpenLicenseEntry==='function'){window.GBCOpenLicenseEntry();return;}
        location.href='/?license=1';return;
      }
      if(action==='logout'){
        button.disabled=true;
        try{await window.GBCLicense.signOut();history.pushState(null,'','/');window.dispatchEvent(new PopStateEvent('popstate'));}
        catch(err){button.disabled=false;alert(err.message||'Tidak dapat keluar dari akun.');}
      }
    });
    document.addEventListener('click',e=>{if(!wrap.contains(e.target))close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
    try{getAuth().onAuthStateChanged(user=>render(user));}catch(e){render(null);}
    window.addEventListener('gbc-auth-returned',()=>currentUser().then(render).catch(()=>render(null)));
    window.addEventListener('gbc-member-synced',()=>currentUser().then(render).catch(()=>{}));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initAccountHeader,{once:true});else initAccountHeader();
})();
