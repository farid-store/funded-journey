(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const state={stats:null,licenses:[],members:[],settings:null,logs:[]};
  const titles={overview:'Overview',licenses:'License Keys',activations:'Members & Activations',plans:'Plans',features:'Feature Access',landing:'Landing & Notice',logs:'Audit Logs'};
  let busy=false,createdKeyCache='';

  async function api(action,payload){
    const response=await fetch('/api/license',{
      method:'POST',credentials:'same-origin',cache:'no-store',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(Object.assign({action},payload||{}))
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok||data.ok===false&&data.error){
      const error=new Error(data.error||('HTTP '+response.status));
      error.status=response.status;
      throw error;
    }
    return data;
  }
  function esc(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function date(value){if(!value)return '—';const d=new Date(value);return Number.isNaN(d.getTime())?'—':d.toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});}
  function remaining(value){if(!value)return 'No expiry';const n=Date.parse(value)-Date.now();if(n<=0)return 'Expired';return Math.ceil(n/86400000)+'d left';}
  function setMessage(id,message,error){const el=$(id);if(!el)return;el.textContent=message||'';el.className='ad-message'+(error?' error':'');}
  function showSection(name){
    document.querySelectorAll('.ad-section').forEach(x=>x.classList.toggle('active',x.dataset.section===name));
    document.querySelectorAll('#adminNav button').forEach(x=>x.classList.toggle('active',x.dataset.tab===name));
    $('pageTitle').textContent=titles[name]||name;
  }
  async function enterAdmin(){
    $('adminLogin').hidden=true;
    $('adminShell').hidden=false;
    await loadAll();
  }
  async function authenticate(){
    const btn=$('adminLoginBtn'),status=$('adminLoginStatus');
    btn.disabled=true;btn.textContent='AUTHENTICATING…';status.textContent='';
    try{
      await api('admin:auth',{key:$('ownerKey').value});
      $('ownerKey').value='';
      await enterAdmin();
    }catch(err){status.textContent=err.message||'Autentikasi gagal.';}
    finally{btn.disabled=false;btn.textContent='AUTHENTICATE';}
  }
  async function boot(){
    try{
      await api('admin:stats');
      await enterAdmin();
    }catch(_){
      $('adminLogin').hidden=false;$('adminShell').hidden=true;
    }
  }
  async function loadAll(){
    if(busy)return;
    busy=true;
    $('globalMessage').textContent='Memuat data admin…';
    try{
      const results=await Promise.all([
        api('admin:stats'),api('admin:list'),api('admin:members'),
        api('admin:settings:get'),api('admin:audit')
      ]);
      state.stats=results[0];state.licenses=results[1].items||[];state.members=results[2].items||[];
      state.settings=results[3].settings;state.logs=results[4].items||[];
      renderAll();
      $('globalMessage').textContent='';
    }catch(err){
      $('globalMessage').textContent=err.message;
      if(err.status===401){$('adminLogin').hidden=false;$('adminShell').hidden=true;}
    }finally{busy=false;}
  }
  function renderAll(){
    renderStats();renderLicenses();renderMembers();renderPlans();renderFeatures();fillLanding();renderLogs();
  }
  function renderStats(){
    const s=state.stats||{};
    $('statTotal').textContent=s.total??0;
    $('statActive').textContent=s.active??0;
    $('statPaused').textContent=s.paused??0;
    $('statRevoked').textContent=(s.revoked??0)+' revoked';
    $('statActivations').textContent=s.activations??0;
    $('overviewLogs').innerHTML=(state.logs||[]).slice(0,6).map(x=>'<div style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,.06)"><span class="ad-mono">'+esc(x.action)+'</span><span class="ad-muted"> · '+esc(date(x.createdAt))+'</span><div class="ad-muted" style="margin-top:4px">'+esc(x.targetId||'—')+'</div></div>').join('')||'<div class="ad-empty">Belum ada aktivitas admin.</div>';
  }
  function computedStatus(x){return x.status==='active'&&x.expiresAt&&Date.parse(x.expiresAt)<=Date.now()?'expired':x.status;}
  function renderLicenses(){
    const q=$('licenseSearch').value.trim().toLowerCase(),filter=$('licenseFilter').value;
    const items=state.licenses.filter(x=>{
      const hay=[x.keyMask,x.planName,x.planId,x.assignedEmail,x.note].join(' ').toLowerCase();
      return (!q||hay.includes(q))&&(filter==='all'||computedStatus(x)===filter);
    });
    $('licenseRows').innerHTML=items.map(x=>{
      const status=computedStatus(x);
      const stateClass=status==='active'?'active':status==='paused'?'paused':status==='revoked'?'revoked':'expired';
      const toggle=status==='active'?'pause':'activate';
      return '<tr>'+
       '<td><div class="ad-mono">'+esc(x.keyMask)+'</div><small class="ad-muted">'+esc(x.id.slice(0,12))+'…</small></td>'+
       '<td>'+esc(x.planName)+'<div class="ad-muted">'+esc(x.planId)+'</div></td>'+
       '<td><span class="ad-pill '+stateClass+'">'+esc(status)+'</span></td>'+
       '<td>'+Number(x.activationCount||0)+' / '+Number(x.maxActivations||1)+'</td>'+
       '<td>'+esc(date(x.expiresAt))+'<div class="ad-muted">'+esc(remaining(x.expiresAt))+'</div></td>'+
       '<td>'+esc(x.assignedEmail||'—')+'<div class="ad-muted">'+esc(x.note||'')+'</div></td>'+
       '<td><div class="ad-actions">'+
         '<button class="ad-btn secondary" data-license-action="'+toggle+'" data-id="'+esc(x.id)+'">'+(toggle==='pause'?'PAUSE':'ACTIVATE')+'</button>'+
         '<button class="ad-btn secondary" data-license-action="extend" data-id="'+esc(x.id)+'">+30D</button>'+
         '<button class="ad-btn secondary" data-license-action="reset" data-id="'+esc(x.id)+'">RESET</button>'+
         '<button class="ad-btn danger" data-license-action="revoke" data-id="'+esc(x.id)+'">REVOKE</button>'+
       '</div></td></tr>';
    }).join('')||'<tr><td colspan="7" class="ad-empty">Tidak ada lisensi yang cocok.</td></tr>';
  }
  function renderMembers(){
    const q=$('activationSearch').value.trim().toLowerCase();
    const items=state.members.filter(x=>[x.uid,x.email,x.keyMask,x.planName,x.planId].join(' ').toLowerCase().includes(q));
    $('activationRows').innerHTML=items.map(x=>'<tr>'+
      '<td><b>'+esc(x.email||'Anonymous user')+'</b><div class="ad-muted ad-mono">'+esc(x.uid)+'</div></td>'+
      '<td><span class="ad-mono">'+esc(x.keyMask||String(x.licenseId||'').slice(0,16))+'</span></td>'+
      '<td>'+esc(x.planName||x.planId||'—')+'</td><td>'+esc(date(x.activatedAt))+'</td><td>'+esc(date(x.lastSeenAt))+'</td>'+
      '<td><span class="ad-pill '+(x.status==='active'?'active':'paused')+'">'+esc(x.status||'active')+'</span></td>'+
      '<td><button class="ad-btn danger" data-member-block="1" data-license="'+esc(x.licenseId)+'" data-uid="'+esc(x.uid)+'">RESET ACCESS</button></td></tr>'
    ).join('')||'<tr><td colspan="7" class="ad-empty">Belum ada aktivasi.</td></tr>';
  }
  function featureOptions(containerId,chosen){
    const selected=new Set(chosen||[]);
    $(containerId).innerHTML=(state.settings?.features||[]).map(f=>'<label class="ad-feature"><input type="checkbox" data-plan-feature="'+esc(f.id)+'" '+(selected.has(f.id)?'checked':'')+'><span><b>'+esc(f.title)+'</b><small>'+esc(f.description)+'</small></span></label>').join('');
  }
  function renderPlans(){
    const plans=state.settings?.plans||[];
    $('planCards').innerHTML=plans.map(p=>'<div class="ad-plan"><b>'+esc(p.name)+'</b><p>'+esc(p.description||'')+'</p><small class="ad-muted">'+(p.durationDays?p.durationDays+' days':'Permanent')+' · '+p.maxActivations+' activations · '+(p.enabled?'Enabled':'Disabled')+'</small><div class="ad-actions"><button class="ad-btn secondary" data-plan-edit="'+esc(p.id)+'">EDIT</button><button class="ad-btn danger" data-plan-delete="'+esc(p.id)+'">DELETE</button></div></div>').join('')||'<div class="ad-empty">Belum ada paket.</div>';
    $('createPlan').innerHTML=plans.filter(p=>p.enabled).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('');
    featureOptions('planFeatureOptions',state.settings?.plans?.find(p=>p.id===$('planId').value)?.features||state.settings?.features?.filter(f=>f.enabled).map(f=>f.id)||[]);
  }
  function renderFeatures(){
    $('globalFeatureOptions').innerHTML=(state.settings?.features||[]).map(f=>'<label class="ad-feature"><input type="checkbox" data-global-feature="'+esc(f.id)+'" '+(f.enabled?'checked':'')+'><span><b>'+esc(f.title)+'</b><small>'+esc(f.description)+'</small></span></label>').join('');
  }
  function fillLanding(){
    const s=state.settings||{},l=s.landing||{},a=s.announcement||{};
    $('landEyebrow').value=l.eyebrow||'';$('landHeadline').value=l.headline||'';
    $('landSubheadline').value=l.subheadline||'';$('landDescription').value=l.description||'';
    $('landCta').value=l.ctaLabel||'';$('landSupport').value=l.supportUrl||'';
    $('globalEnabled').checked=s.globalEnabled!==false;$('maintenance').checked=s.maintenance===true;
    $('announceEnabled').checked=a.enabled===true;$('announceTitle').value=a.title||'';$('announceBody').value=a.body||'';
  }
  function renderLogs(){
    $('auditRows').innerHTML=(state.logs||[]).map(x=>'<tr><td>'+esc(date(x.createdAt))+'</td><td><span class="ad-mono">'+esc(x.action)+'</span></td><td>'+esc(x.targetId||'—')+'</td><td class="ad-muted">'+esc(JSON.stringify(x.details||{}))+'</td></tr>').join('')||'<tr><td colspan="4" class="ad-empty">Belum ada audit log.</td></tr>';
  }
  function openModal(id){$(id).classList.add('open');}
  function closeModal(id){$(id).classList.remove('open');}
  function resetPlanForm(){
    $('planForm').reset();$('planId').disabled=false;$('planDays').value=30;$('planActivations').value=1;
    $('planEnabled').checked=true;$('planFormTitle').textContent='Create / Edit Plan';
    featureOptions('planFeatureOptions',state.settings?.features?.filter(f=>f.enabled).map(f=>f.id)||[]);
    setMessage('planMessage','');
  }
  async function handleLicenseAction(button){
    const id=button.dataset.id,action=button.dataset.licenseAction;
    if(!id||!action)return;
    if(action==='reset'&&!confirm('Hapus seluruh aktivasi untuk license ini? Key tetap ada, pengguna harus aktivasi ulang.'))return;
    if(action==='revoke'&&!confirm('Cabut lisensi ini? Semua sesi aktif akan ditolak pada pemeriksaan berikutnya.'))return;
    button.disabled=true;
    try{
      if(action==='reset')await api('admin:reset',{id});
      else if(action==='revoke')await api('admin:update',{id,status:'revoked'});
      else if(action==='extend')await api('admin:update',{id,extendDays:30});
      else await api('admin:update',{id,status:action==='pause'?'paused':'active'});
      await loadAll();
    }catch(err){$('globalMessage').textContent=err.message;}
    finally{button.disabled=false;}
  }

  $('adminLoginForm').addEventListener('submit',e=>{e.preventDefault();authenticate();});
  $('adminNav').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b)showSection(b.dataset.tab);});
  $('adminLogout').addEventListener('click',async()=>{try{await api('admin:logout');}catch(_){}location.reload();});
  $('createLicenseOpen').addEventListener('click',()=>{renderPlans();$('createdKeys').hidden=true;$('createLicenseForm').reset();$('createLicenseMessage').textContent='';openModal('createLicenseModal');});
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeModal(b.dataset.close)));
  $('createLicenseModal').addEventListener('click',e=>{if(e.target.id==='createLicenseModal')closeModal('createLicenseModal');});
  $('licenseSearch').addEventListener('input',renderLicenses);$('licenseFilter').addEventListener('change',renderLicenses);
  $('activationSearch').addEventListener('input',renderMembers);
  $('refreshLicenses').addEventListener('click',loadAll);$('refreshActivations').addEventListener('click',loadAll);
  $('refreshLogs').addEventListener('click',loadAll);
  $('licenseRows').addEventListener('click',e=>{const b=e.target.closest('[data-license-action]');if(b)handleLicenseAction(b);});
  $('activationRows').addEventListener('click',async e=>{
    const b=e.target.closest('[data-member-block]');if(!b)return;
    if(!confirm('Reset akses pengguna ini? Pengguna dapat memakai key kembali sesuai batas aktivasi.'))return;
    b.disabled=true;try{await api('admin:member-block',{licenseId:b.dataset.license,uid:b.dataset.uid});await loadAll();}catch(err){$('globalMessage').textContent=err.message;}finally{b.disabled=false;}
  });
  $('createLicenseForm').addEventListener('submit',async e=>{
    e.preventDefault();const b=$('createLicenseSubmit');b.disabled=true;b.textContent='GENERATING…';
    try{
      const result=await api('admin:create',{
        planId:$('createPlan').value,count:$('createCount').value,days:$('createDays').value===''?undefined:$('createDays').value,
        maxActivations:$('createActivations').value===''?undefined:$('createActivations').value,
        assignedEmail:$('createEmail').value,note:$('createNote').value
      });
      createdKeyCache=(result.keys||[]).map(x=>x.key).join('\n');
      $('createdKeyText').textContent=createdKeyCache;$('createdKeys').hidden=false;
      $('createLicenseMessage').textContent=(result.keys||[]).length+' key berhasil dibuat. Salin sekarang; key lengkap tidak akan ditampilkan lagi.';
      await loadAll();
    }catch(err){$('createLicenseMessage').textContent=err.message;}
    finally{b.disabled=false;b.textContent='GENERATE LICENSE';}
  });
  $('copyCreatedKeys').addEventListener('click',async()=>{
    if(!createdKeyCache)return;
    try{await navigator.clipboard.writeText(createdKeyCache);$('copyCreatedKeys').textContent='COPIED';}
    catch(_){const t=document.createElement('textarea');t.value=createdKeyCache;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();$('copyCreatedKeys').textContent='COPIED';}
  });
  $('planCards').addEventListener('click',async e=>{
    const edit=e.target.closest('[data-plan-edit]'),del=e.target.closest('[data-plan-delete]');
    if(edit){
      const p=state.settings.plans.find(x=>x.id===edit.dataset.planEdit);if(!p)return;
      $('planId').value=p.id;$('planId').disabled=true;$('planName').value=p.name;$('planDays').value=p.durationDays;$('planActivations').value=p.maxActivations;$('planDescription').value=p.description||'';$('planEnabled').checked=p.enabled!==false;
      $('planFormTitle').textContent='Edit Plan · '+p.name;featureOptions('planFeatureOptions',p.features||[]);setMessage('planMessage','Editing '+p.id);showSection('plans');
    }
    if(del){
      if(!confirm('Hapus paket ini? Jika masih digunakan oleh lisensi, server akan menolak penghapusan.'))return;
      try{await api('admin:plan-delete',{id:del.dataset.planDelete});await loadAll();}catch(err){setMessage('planMessage',err.message,true);}
    }
  });
  $('planForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const features=[...document.querySelectorAll('[data-plan-feature]:checked')].map(x=>x.dataset.planFeature);
    try{
      const result=await api('admin:plan-save',{plan:{id:$('planId').value,name:$('planName').value,description:$('planDescription').value,durationDays:$('planDays').value,maxActivations:$('planActivations').value,enabled:$('planEnabled').checked,features}});
      state.settings.plans=result.plans;renderPlans();setMessage('planMessage','Plan berhasil disimpan.');resetPlanForm();
    }catch(err){setMessage('planMessage',err.message,true);}
  });
  $('planReset').addEventListener('click',resetPlanForm);
  $('saveFeatures').addEventListener('click',async()=>{
    const features=(state.settings.features||[]).map(f=>({id:f.id,enabled:!!document.querySelector('[data-global-feature="'+f.id+'"]')?.checked}));
    try{const result=await api('admin:features-save',{features});state.settings.features=result.features;renderFeatures();setMessage('featureMessage','Feature access berhasil disimpan.');}
    catch(err){setMessage('featureMessage',err.message,true);}
  });
  $('landingForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const support=$('landSupport').value.trim();
    if(support&&!/^https:\/\/|^mailto:/i.test(support)){setMessage('landingMessage','Support URL harus menggunakan https:// atau mailto:.',true);return;}
    const settings=Object.assign({},state.settings,{
      landing:{eyebrow:$('landEyebrow').value,headline:$('landHeadline').value,subheadline:$('landSubheadline').value,description:$('landDescription').value,ctaLabel:$('landCta').value,supportUrl:support},
      announcement:{enabled:$('announceEnabled').checked,title:$('announceTitle').value,body:$('announceBody').value},
      globalEnabled:$('globalEnabled').checked,maintenance:$('maintenance').checked
    });
    try{const result=await api('admin:settings:save',{settings});state.settings=result.settings;fillLanding();setMessage('landingMessage','Landing page settings berhasil disimpan.');}
    catch(err){setMessage('landingMessage',err.message,true);}
  });

  boot();
})();