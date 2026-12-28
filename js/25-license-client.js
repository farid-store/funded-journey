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
  async function registerEmail(email,password){
    const auth=await ensureLocalPersistence(),old=auth.currentUser,transition=await prepareBacktestTransition();
    let user;
    if(old&&old.isAnonymous){
      try{const cred=firebase.auth.EmailAuthProvider.credential(email,password);user=(await old.linkWithCredential(cred)).user;}
      catch(e){if(e.code!=='auth/email-already-in-use'&&e.code!=='auth/credential-already-in-use')throw e;user=(await auth.createUserWithEmailAndPassword(email,password)).user;}
    }else user=(await auth.createUserWithEmailAndPassword(email,password)).user;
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
    signOut:async()=>{const user=await currentUser().catch(()=>null);try{if(user)sessionStorage.removeItem('gbc_member_session_'+user.uid);}catch(_){}return getAuth().signOut();},
    verify:key=>request('verify',{key},true),
    requestLicense:payload=>request('license:request',payload,true),
    resetPassword:email=>ensureLocalPersistence().then(auth=>{const value=String(email||'').trim();if(!value)throw new Error('Email wajib diisi.');return auth.sendPasswordResetEmail(value);}),
    session:async()=>{
      try{const owner=await request('session',{tool:currentTool()},false);if(owner&&owner.valid&&owner.owner)return owner;}
      catch(error){if(error.status!==401)throw error;}
      return request('session',{tool:currentTool()},true);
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

  // Shared account identity for the landing page, terminal, and every tool page.
  function initAccountHeader(){
    const header=document.querySelector('.g-head-actions')||document.querySelector('.gbc-shell-header');
    if(!header||header.querySelector('.gbc-account-menu'))return;
    const oldCta=header.querySelector('.g-cta,.gbc-shell-cta');
    if(oldCta)oldCta.classList.add('gbc-shell-cta-replaced');
    const wrap=document.createElement('div');
    wrap.className='gbc-account-menu';
    wrap.innerHTML='<button class="gbc-account-trigger" id="gbcAccountTrigger" type="button" aria-haspopup="true" aria-expanded="false"><span class="gbc-account-avatar" id="gbcAccountAvatar">G</span><span class="gbc-account-copy"><strong id="gbcAccountName">LOGIN</strong><small id="gbcAccountEmail">Masuk ke akun Golden Break</small></span><span class="gbc-account-chevron" aria-hidden="true">⌄</span></button><div class="gbc-account-dropdown" id="gbcAccountDropdown" hidden><div class="gbc-account-state" id="gbcAccountState">ACCOUNT</div><button type="button" data-gbc-account-action="license">MASUKKAN LICENSE <span>↗</span></button><button type="button" class="gbc-account-logout" data-gbc-account-action="logout">KELUAR</button></div></div>';
    header.appendChild(wrap);
    const trigger=wrap.querySelector('#gbcAccountTrigger'),dropdown=wrap.querySelector('#gbcAccountDropdown');
    let activeUid=null,licenseCheck=0;
    const close=()=>{dropdown.hidden=true;trigger.setAttribute('aria-expanded','false');wrap.classList.remove('is-open');};
    const initials=user=>String(user.displayName||user.email||'G').trim().split(/[\\s@._-]+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'G';
    function render(user){
      activeUid=user&& !user.isAnonymous ? user.uid : null;
      const avatar=wrap.querySelector('#gbcAccountAvatar'),name=wrap.querySelector('#gbcAccountName'),email=wrap.querySelector('#gbcAccountEmail'),state=wrap.querySelector('#gbcAccountState');
      avatar.replaceChildren();
      if(activeUid){
        const label=user.displayName||String(user.email||'').split('@')[0]||'Account';
        name.textContent=label;email.textContent=user.email||'Email tidak tersedia';
        if(user.photoURL){const img=document.createElement('img');img.alt='';img.referrerPolicy='no-referrer';img.src=user.photoURL;img.onerror=()=>{img.remove();avatar.textContent=initials(user);};avatar.appendChild(img);}else avatar.textContent=initials(user);
        state.textContent='MEMERIKSA AKSES LISENSI…';
      }else{
        name.textContent='LOGIN';email.textContent='Masuk ke akun Golden Break';avatar.textContent='G';state.textContent='BELUM LOGIN';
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