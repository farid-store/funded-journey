(function(){
  'use strict';
  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyBgg7ej9CMfb3XbVJynMvZ80mwEzmOv2VA',
    authDomain: 'funded-journey.firebaseapp.com',
    projectId: 'funded-journey',
    storageBucket: 'funded-journey.firebasestorage.app',
    messagingSenderId: '754781112163',
    appId: '1:754781112163:web:cc9c398d8ad5e303b4f556',
    measurementId: 'G-WBLPS7B1VM'
  };

  function getAuth(){
    if (!window.firebase || !firebase.auth || !firebase.initializeApp) throw new Error('Firebase Authentication belum tersedia.');
    if (!firebase.apps || !firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    return firebase.auth();
  }

  let userPromise = null;
  function currentUser(){
    const auth = getAuth();
    if (auth.currentUser) return Promise.resolve(auth.currentUser);
    if (userPromise) return userPromise;
    userPromise = new Promise((resolve, reject) => {
      let done = false, started = false, unsubscribe = function(){};
      const finish = (err, user) => {
        if (done) return;
        done = true;
        try { unsubscribe(); } catch (_) {}
        userPromise = null;
        err ? reject(err) : resolve(user);
      };
      unsubscribe = auth.onAuthStateChanged(user => {
        if (user) return finish(null, user);
        if (!started) {
          started = true;
          auth.signInAnonymously().catch(err => finish(new Error('Login sesi browser gagal: ' + (err.code || err.message))));
        }
      }, err => finish(err));
    });
    return userPromise;
  }

  async function request(action, payload, needsUser){
    const headers = { 'Content-Type': 'application/json' };
    if (needsUser !== false) {
      const user = await currentUser();
      headers.Authorization = 'Bearer ' + await user.getIdToken();
    }
    const response = await fetch('/api/license', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers,
      body: JSON.stringify(Object.assign({ action }, payload || {}))
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok === false && data.error) {
      const error = new Error(data.error || ('HTTP ' + response.status));
      error.status = response.status;
      throw error;
    }
    return data;
  }

  window.GBCLicense = {
    verify: key => request('verify', { key }, true),
    session: async () => {
      // Probe the signed owner cookie first; a valid owner does not need a member Firebase token.
      try {
        const owner = await request('session', {}, false);
        if (owner && owner.valid && owner.owner) return owner;
      } catch (error) {
        if (error.status !== 401) throw error;
      }
      // Standard members still require Firebase identity plus an active LICENSE KEY.
      return request('session', {}, true);
    },
    release: () => request('release', {}, true),
    publicSettings: async () => {
      const response = await fetch('/api/license?action=public%3Asettings', { credentials:'same-origin', cache:'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Tidak bisa memuat pengaturan publik.');
      return data;
    },
    admin: (action, payload) => request(action, payload, false)
  };
})();