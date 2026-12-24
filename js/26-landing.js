(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const modal = $('licenseModal'), form = $('licenseForm'), input = $('licenseKey'), status = $('licenseStatus'), submit = $('licenseSubmit');
  const open = () => { modal.classList.add('open'); status.textContent=''; setTimeout(() => input.focus(), 60); };
  const close = () => modal.classList.remove('open');
  ['openLicense','heroAccess','accessBottom'].forEach(id => $(id)?.addEventListener('click', async () => {
    try {
      const state = await window.GBCLicense.session();
      if (state.valid) { location.href='/terminal.html'; return; }
    } catch (_) {}
    open();
  }));
  $('closeLicense').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') close(); });
  input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z0-9-]/g,''); });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const key = input.value.trim();
    if (!key) return;
    submit.disabled = true;
    submit.textContent = 'VERIFYING LICENSE…';
    status.className = 'gb-form-status';
    status.textContent = 'Memeriksa lisensi ke server…';
    try {
      const result = await window.GBCLicense.verify(key);
      status.className = 'gb-form-status ok';
      status.textContent = 'Lisensi aktif. Membuka terminal…';
      input.value = '';
      location.href = '/terminal.html';
    } catch (err) {
      status.className = 'gb-form-status error';
      status.textContent = err.message || 'Verifikasi lisensi gagal.';
      submit.disabled = false;
      submit.innerHTML = 'VERIFY & ENTER TERMINAL <span aria-hidden="true">↗</span>';
    }
  });

  async function loadPublicContent(){
    try {
      const data = await window.GBCLicense.publicSettings();
      if (data.landing) {
        $('landingEyebrow').textContent = data.landing.eyebrow;
        $('landingHeadline').textContent = data.landing.headline;
        $('landingSubheadline').textContent = data.landing.subheadline;
        $('landingDescription').textContent = data.landing.description;
        $('heroAccess').textContent = data.landing.ctaLabel;
        $('accessBottom').textContent = data.landing.ctaLabel;
        $('openLicense').textContent = 'LICENSE ACCESS ↗';
      }
      if (Array.isArray(data.features) && data.features.length) {
        $('featureGrid').innerHTML = data.features.slice(0,12).map((f,i) =>
          '<article class="gb-feature"><div class="gb-index">'+String(i+1).padStart(2,'0')+' / PLATFORM</div><h3>'+escapeHtml(f.title)+'</h3><p>'+escapeHtml(f.description)+'</p></article>'
        ).join('');
      }
      if (Array.isArray(data.plans) && data.plans.length) {
        $('planGrid').innerHTML = data.plans.map(p =>
          '<div class="gb-plan"><b>'+escapeHtml(p.name)+'</b><p>'+escapeHtml(p.description||'Golden Break Terminal access')+'</p><small>'+(p.durationDays ? p.durationDays+' DAYS' : 'NO EXPIRY')+'</small></div>'
        ).join('');
      }
      if (data.announcement && data.announcement.enabled && (data.announcement.title || data.announcement.body)) {
        $('announcement').hidden=false;
        $('announcementTitle').textContent=data.announcement.title;
        $('announcementBody').textContent=data.announcement.body;
      }
      if (data.landing && data.landing.supportUrl) {
        $('supportLink').href=data.landing.supportUrl;
        $('supportLink').hidden=false;
        $('modalSupport').href=data.landing.supportUrl;
        $('modalSupport').hidden=false;
      }
      if (data.globalEnabled === false || data.maintenance === true) {
        $('heroAccess').disabled=true;
        $('accessBottom').disabled=true;
        $('openLicense').disabled=true;
        $('heroAccess').textContent='ACCESS TEMPORARILY UNAVAILABLE';
      }
    } catch (_) {}
  }
  function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

  $('year').textContent = new Date().getFullYear();
  loadPublicContent();
  window.GBCLicense.session().then(state => {
    if (state.valid) {
      $('heroAccess').textContent='OPEN FULL TERMINAL ↗';
      $('openLicense').textContent='OPEN TERMINAL ↗';
    }
  }).catch(() => {});
})();