(function(){
'use strict';
const $=id=>document.getElementById(id);
const S={stats:null,licenses:[],members:[],registeredMembers:[],accounts:[],requests:[],settings:null,logs:[]};
const titles={overview:'Overview',licenses:'License Keys',activations:'Members & Activations',requests:'License Requests',plans:'Plans',features:'Feature Access',landing:'Landing & Notice',partners:'Partners & Promo', 'best-seller':'Best Seller','manage-verify':'Firm Verification','manage-rules':'Rules & Restrictions','manage-payouts':'Payout Intelligence','manage-risk':'Risk Monitor','manage-indonesia':'Indonesia Access Status','manage-news':'News','manage-reviews':'Trader Reviews','manage-knowledge':'Knowledge Center','manage-newsletter':'Newsletter','manage-methodology':'Methodology & Disclosure',research:'Bulk Dataset Import',content:'Portal Content',portal:'Portal Appearance',logs:'Audit Logs'};
let busy=false,createdKeys='';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=v=>{if(!v)return '—';const d=new Date(v);return isNaN(d)?'—':d.toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});};
const statusOf=x=>x.status==='active'&&x.expiresAt&&Date.parse(x.expiresAt)<=Date.now()?'expired':x.status;
function msg(id,value,error){const e=$(id);if(e){e.textContent=value||'';e.className='ad-message'+(error?' error':'');}}
async function api(action,payload){
 const r=await fetch('/api/license',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({action:action},payload||{}))});
 const d=await r.json().catch(()=>({}));
 if(!r.ok||d.ok===false&&d.error){const e=new Error(d.error||('HTTP '+r.status));e.status=r.status;throw e;}
 return d;
}
function section(name){
 document.querySelectorAll('.ad-section').forEach(x=>x.classList.toggle('active',x.dataset.section===name));
 document.querySelectorAll('#adminNav button').forEach(x=>x.classList.toggle('active',x.dataset.tab===name));
 $('pageTitle').textContent=titles[name]||name;
 window.dispatchEvent(new CustomEvent('gbc-admin-section',{detail:name}));
}
function showLogin(){ $('adminLogin').hidden=false; $('adminShell').hidden=true; }
async function loadRegisteredMembers(){
 try{
  const result=await api('admin:registered-members');
  S.registeredMembers=result.items||[];
  renderRegisteredMembers();
 }catch(e){$('globalMessage').textContent='Gagal memuat Registered Members: '+e.message;}
}
async function loadAccountAccess(){
 try{
  const result=await api('admin:account-access-list');
  S.accounts=result.items||[];
  renderAccountAccess();
  fillPublicPortfolio();
  if(result.defaultedToOwnerOnly) $('globalMessage').textContent=result.defaultedToOwnerOnly+' akun lama dikunci ke OWNER_ONLY; periksa minimum tier aksesnya.';
 }catch(e){$('globalMessage').textContent='Gagal memuat konfigurasi akses akun MT5: '+e.message;}
}
async function enter(){ $('adminLogin').hidden=true; $('adminShell').hidden=false; await loadAll(); }
async function boot(){
 try{await api('admin:session');await enter();}
 catch(_){showLogin();}
}
async function login(){
 const b=$('adminLoginBtn'),s=$('adminLoginStatus');b.disabled=true;b.textContent='AUTHENTICATING…';s.textContent='';
 try{
  await api('admin:auth',{key:$('ownerKey').value});
  $('ownerKey').value='';
  s.textContent='Owner terverifikasi. Membuka dashboard…';
  // Redirect immediately after the server issues the HttpOnly cookie.
  // Session validation and dashboard data loading happen on the destination page.
  location.replace('/admin.html?owner=1&t='+Date.now());
 }catch(e){s.textContent=(e.message||'Verifikasi gagal.')+(e.status?' (HTTP '+e.status+')':'');}
 finally{b.disabled=false;b.textContent='AUTHENTICATE';}
}
async function loadAll(){
 if(busy)return;busy=true;$('globalMessage').textContent='Memuat dashboard…';
 try{
  const r=await Promise.all([api('admin:stats'),api('admin:list'),api('admin:members'),api('admin:registered-members'),api('admin:account-access-list'),api('admin:requests'),api('admin:settings:get'),api('admin:audit')]);
  S.stats=r[0];S.licenses=r[1].items||[];S.members=r[2].items||[];S.registeredMembers=r[3].items||[];S.accounts=r[4].items||[];S.requests=r[5].items||[];S.settings=r[6].settings;S.logs=r[7].items||[];
  render();$('globalMessage').textContent='';
 }catch(e){$('globalMessage').textContent=e.message;if(e.status===401)showLogin();}
 finally{busy=false;}
}
function render(){
 const x=S.stats||{};
 $('statTotal').textContent=x.total??0;$('statActive').textContent=x.active??0;$('statPaused').textContent=x.paused??0;$('statRevoked').textContent=(x.revoked??0)+' revoked';$('statActivations').textContent=x.activations??0;
 $('overviewLogs').innerHTML=S.logs.slice(0,6).map(v=>'<div style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,.06)"><span class="ad-mono">'+esc(v.action)+'</span><span class="ad-muted"> · '+esc(date(v.createdAt))+'</span><div class="ad-muted">'+esc(v.targetId||'—')+'</div></div>').join('')||'<div class="ad-empty">Belum ada aktivitas.</div>';
 renderLicenses();renderRegisteredMembers();renderAccountAccess();renderMembers();renderRequests();renderPlans();renderFeatures();fillLanding();fillPublicPortfolio();renderLogs();
}
function renderLicenses(){
 const q=$('licenseSearch').value.trim().toLowerCase(),f=$('licenseFilter').value;
 const rows=S.licenses.filter(x=>(!q||[x.keyMask,x.planName,x.planId,x.assignedEmail,x.note].join(' ').toLowerCase().includes(q))&&(f==='all'||statusOf(x)===f));
 $('licenseRows').innerHTML=rows.map(x=>{
  const st=statusOf(x),cls=st==='active'?'active':st==='paused'?'paused':st==='revoked'?'revoked':'expired';
  const toggle=st==='active'?'pause':'activate';
  return '<tr><td><div class="ad-mono">'+esc(x.keyMask)+'</div><small class="ad-muted">'+esc(x.id.slice(0,12))+'…</small></td>'+
  '<td>'+esc(x.planName)+'<div class="ad-muted">'+esc(x.planId)+'</div></td><td><span class="ad-pill '+cls+'">'+esc(st)+'</span></td>'+
  '<td>'+Number(x.activationCount||0)+' / '+Number(x.maxActivations||1)+'</td><td>'+esc(date(x.expiresAt))+'</td>'+
  '<td>'+esc(x.emailRestricted&&x.assignedEmail?x.assignedEmail:'All accounts')+'<div class="ad-muted">'+esc(x.note||'')+'</div></td><td><div class="ad-actions">'+
  '<button class="ad-btn secondary" data-la="'+toggle+'" data-id="'+esc(x.id)+'">'+(toggle==='pause'?'PAUSE':'ACTIVATE')+'</button>'+
  '<button class="ad-btn secondary" data-la="extend" data-id="'+esc(x.id)+'">+30D</button>'+
  (x.keyAvailable?'<button class="ad-btn secondary" data-la="copy-key" data-id="'+esc(x.id)+'">COPY KEY</button><button class="ad-btn secondary" data-la="copy-format" data-id="'+esc(x.id)+'">COPY FORMAT KIRIM</button>':'')+
  '<button class="ad-btn secondary" data-la="regenerate" data-id="'+esc(x.id)+'">REGENERATE KEY</button>'+
  '<button class="ad-btn secondary" data-la="reset" data-id="'+esc(x.id)+'">RESET</button>'+
  '<button class="ad-btn secondary" data-la="revoke" data-id="'+esc(x.id)+'">REVOKE</button>'+
  '<button class="ad-btn danger" data-la="delete" data-id="'+esc(x.id)+'">DELETE</button></div></td></tr>';
 }).join('')||'<tr><td colspan="7" class="ad-empty">Tidak ada lisensi.</td></tr>';
}
function renderRequests(){
 const q=($('requestSearch')?.value||'').trim().toLowerCase();
 const rows=S.requests.filter(x=>!q||[x.fullName,x.email,x.broker,x.whatsappNumber,x.accountId,x.uid,x.status].join(' ').toLowerCase().includes(q));
 $('requestRows').innerHTML=rows.map(x=>{
  const st=x.status||'pending';
  return '<tr><td><b>'+esc(x.fullName||'—')+'</b><div class="ad-muted">'+esc(x.email||'—')+'</div><small class="ad-muted ad-mono">'+esc(x.uid||'')+'</small></td>'+
  '<td>'+esc(x.broker||'—')+'</td><td>'+esc(x.whatsappNumber||'—')+'</td><td class="ad-mono">'+esc(x.accountId||'—')+'</td><td>'+esc(date(x.createdAt))+'</td>'+
  '<td><span class="ad-pill '+(x.emailStatus==='sent'?'active':x.emailStatus==='failed'?'revoked':st==='approved'?'paused':st==='rejected'?'revoked':'paused')+'">'+esc(st)+(x.emailStatus?' · EMAIL '+esc(x.emailStatus.toUpperCase()):'')+'</span>'+(x.emailSentAt?'<div class="ad-muted">'+esc(date(x.emailSentAt))+'</div>':'')+(x.emailError?'<div class="ad-muted">'+esc(x.emailError)+'</div>':'')+'</td>'+
  '<td><div class="ad-actions">'+(x.licenseIssued?'<button class="ad-btn" data-rq="whatsapp" data-id="'+esc(x.id)+'" '+(!x.whatsappNumber?'disabled':'')+'>KIRIM VIA WHATSAPP</button><button class="ad-btn" data-rq="resend" data-id="'+esc(x.id)+'">RESEND EMAIL</button>':st!=='rejected'&&!x.licenseIssued?'<button class="ad-btn" data-rq="approve-send" data-id="'+esc(x.id)+'">APPROVE &amp; SEND LICENSE</button>':'')+'<button class="ad-btn secondary" data-rq="reviewing" data-id="'+esc(x.id)+'">REVIEW</button>'+(st!=='approved'&&!x.licenseKey?'<button class="ad-btn danger" data-rq="rejected" data-id="'+esc(x.id)+'">REJECT</button>':'')+'</div></td></tr>';
 }).join('')||'<tr><td colspan="7" class="ad-empty">Belum ada request lisensi.</td></tr>';
}
function renderRegisteredMembers(){
 const q=($('registeredSearch')?.value||'').trim().toLowerCase();
 const rows=S.registeredMembers.filter(x=>[x.uid,x.email,x.displayName,(x.providerIds||[]).join(' ')].join(' ').toLowerCase().includes(q));
 $('registeredRows').innerHTML=rows.map(x=>{
  const hasEmail=!!String(x.email||'').trim(),verified=hasEmail&&x.emailVerified===true;
  const accessTier=['NONE','MEMBER','VERIFIED','VVIP'].includes(String(x.accessTier||'').toUpperCase())?String(x.accessTier).toUpperCase():'NONE';
  const levelControl=verified
   ?'<div style="display:flex;gap:6px;align-items:center;min-width:190px"><select data-member-tier-input="'+esc(x.uid)+'" style="min-width:110px;padding:7px">'+['NONE','MEMBER','VERIFIED','VVIP'].map(t=>'<option value="'+t+'" '+(accessTier===t?'selected':'')+'>'+t+'</option>').join('')+'</select><button class="ad-btn secondary" data-member-tier-save="'+esc(x.uid)+'">SAVE</button></div>'
   :'<span class="ad-muted">'+(hasEmail?'Verify email first':'—')+'</span>';
  return '<tr><td><b>'+esc(x.displayName||'—')+'</b><div class="ad-muted">'+esc(x.email||'—')+'</div><small class="ad-muted ad-mono">'+esc(x.uid)+'</small></td><td>'+esc((x.providerIds||[]).join(', ')||'—')+'</td><td>'+esc(date(x.createdAt))+'</td><td>'+esc(date(x.lastLoginAt))+'</td><td>'+esc(date(x.lastSeenAt))+'</td><td>'+Number(x.loginCount||0)+'</td><td><span class="ad-pill '+(hasEmail?(verified?'active':'paused'):'revoked')+'">'+(hasEmail?(verified?'VERIFIED':'UNVERIFIED'):'NO EMAIL')+'</span></td><td>'+levelControl+'</td><td>'+(hasEmail?'—':'<button class="ad-btn danger" data-rm-delete="'+esc(x.uid)+'">DELETE MEMBER</button>')+'</td></tr>';
 }).join('')||'<tr><td colspan="9" class="ad-empty">Belum ada registered member.</td></tr>';
}
function renderAccountAccess(){
 $('accountAccessRows').innerHTML=S.accounts.map(x=>{
  const minimumTier=['MEMBER','VERIFIED','VVIP','OWNER_ONLY'].includes(String(x.minimumAccessTier||'').toUpperCase())?String(x.minimumAccessTier).toUpperCase():'OWNER_ONLY';
  return '<tr><td><b>'+esc(x.accountLabel||('MT5 '+x.id))+'</b></td><td class="ad-mono">'+esc(x.login||x.id)+'</td><td><select data-account-tier-input="'+esc(x.id)+'" style="min-width:130px;padding:7px">'+['MEMBER','VERIFIED','VVIP','OWNER_ONLY'].map(t=>'<option value="'+t+'" '+(minimumTier===t?'selected':'')+'>'+t+'</option>').join('')+'</select></td><td>'+esc(date(x.minimumAccessTierUpdatedAt||x.updatedAt))+'</td><td><button class="ad-btn secondary" data-account-tier-save="'+esc(x.id)+'">SAVE ACCESS</button></td></tr>';
 }).join('')||'<tr><td colspan="5" class="ad-empty">Belum ada akun MT5.</td></tr>';
}

function renderMembers(){
 const q=$('activationSearch').value.trim().toLowerCase();
 const rows=S.members.filter(x=>[x.uid,x.email,x.keyMask,x.planName,x.planId].join(' ').toLowerCase().includes(q));
 $('activationRows').innerHTML=rows.map(x=>'<tr><td><b>'+esc(x.email||'Anonymous user')+'</b><div class="ad-muted ad-mono">'+esc(x.uid)+'</div></td>'+
 '<td class="ad-mono">'+esc(x.keyMask||String(x.licenseId||'').slice(0,16))+'</td><td>'+esc(x.planName||x.planId||'—')+'</td>'+
 '<td>'+esc(date(x.activatedAt))+'</td><td>'+esc(date(x.lastSeenAt))+'<div class="ad-muted">Last tool: '+esc(x.lastTool||'—')+'</div></td><td><span class="ad-pill '+(x.status==='released'?'paused':'active')+'">'+esc(x.status||'active')+'</span></td>'+
 '<td><button class="ad-btn danger" data-mb="1" data-license="'+esc(x.licenseId)+'" data-uid="'+esc(x.uid)+'">RESET ACCESS</button></td></tr>').join('')||'<tr><td colspan="7" class="ad-empty">Belum ada aktivasi.</td></tr>';
}
function featureChecks(container,ids,attribute){
 const chosen=new Set(ids||[]);
 $(container).innerHTML=(S.settings.features||[]).map(f=>'<label class="ad-feature"><input type="checkbox" '+attribute+'="'+esc(f.id)+'" '+(chosen.has(f.id)?'checked':'')+'><span><b>'+esc(f.title)+'</b><small>'+esc(f.description)+'</small></span></label>').join('');
}
function renderPlans(){
 const plans=S.settings.plans||[];
 $('planCards').innerHTML=plans.map(p=>'<div class="ad-plan"><b>'+esc(p.name)+'</b><p>'+esc(p.description||'')+'</p><small>'+(p.durationDays?p.durationDays+' days':'Permanent')+' · '+p.maxActivations+' activations · '+(p.enabled?'Enabled':'Disabled')+'</small><div class="ad-actions"><button class="ad-btn secondary" data-pe="'+esc(p.id)+'">EDIT</button><button class="ad-btn danger" data-pd="'+esc(p.id)+'">DELETE</button></div></div>').join('')||'<div class="ad-empty">Belum ada paket.</div>';
 $('createPlan').innerHTML=plans.filter(p=>p.enabled).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('');
 featureChecks('planFeatureOptions',(plans.find(p=>p.id===$('planId').value)||{}).features||S.settings.features.filter(f=>f.enabled).map(f=>f.id),'data-pf');
}
function renderFeatures(){featureChecks('globalFeatureOptions',S.settings.features.filter(f=>f.enabled).map(f=>f.id),'data-gf');}
function fillLanding(){
 const s=S.settings||{},l=s.landing||{},a=s.announcement||{};
 $('landEyebrow').value=l.eyebrow||'';$('landHeadline').value=l.headline||'';$('landSubheadline').value=l.subheadline||'';
 $('landDescription').value=l.description||'';$('landCta').value=l.ctaLabel||'';$('landSupport').value=l.supportUrl||'';
 $('globalEnabled').checked=s.globalEnabled!==false;$('maintenance').checked=s.maintenance===true;
 $('announceEnabled').checked=a.enabled===true;$('announceTitle').value=a.title||'';$('announceBody').value=a.body||'';
}
function fillPublicPortfolio(){
 const config=(S.settings&&S.settings.publicPortfolio)||{};
 const select=$('publicPortfolioAccount');
 if(!select)return;
 const chosen=String(config.accountId||'');
 const options=(S.accounts||[]).slice().sort((a,b)=>String(a.accountLabel||a.id).localeCompare(String(b.accountLabel||b.id))).map(account=>{
  const label=String(account.accountLabel||('MT5 '+account.id));
  const tier=String(account.minimumAccessTier||'OWNER_ONLY');
  return '<option value="'+esc(account.id)+'">'+esc(label)+' · '+esc(tier)+'</option>';
 });
 select.innerHTML='<option value="">Pilih akun MT5…</option>'+options.join('');
 if(chosen&&(S.accounts||[]).some(account=>String(account.id)===chosen))select.value=chosen;
 $('publicPortfolioEnabled').checked=config.enabled===true;
 $('publicPortfolioName').value=config.displayName||'Golden Break Capital · Live Portfolio';
}
function renderTodo(){
 const count=S.requests.filter(x=>x.status==='pending').length,host=document.querySelector('[data-section="overview"]');
 if(!host)return;
 let el=$('pendingTodo');
 if(!el){el=document.createElement('button');el.type='button';el.id='pendingTodo';el.className='ad-notice ad-todo';el.addEventListener('click',()=>document.querySelector('[data-tab="requests"]')?.click());host.prepend(el);}
 el.hidden=count===0;
 el.textContent=count+' permintaan lisensi menunggu ditinjau. Buka daftar permintaan →';
}
function renderLogs(){
 renderTodo();
 $('auditRows').innerHTML=S.logs.map(x=>'<tr><td>'+esc(date(x.createdAt))+'</td><td class="ad-mono">'+esc(x.action)+'</td><td>'+esc(x.targetId||'—')+'</td><td class="ad-muted">'+esc(JSON.stringify(x.details||{}))+'</td></tr>').join('')||'<tr><td colspan="4" class="ad-empty">Belum ada log.</td></tr>';
}
function closeModal(id){$(id).classList.remove('open');}
function resetPlan(){ $('planForm').reset();$('planId').disabled=false;$('planDays').value=30;$('planActivations').value=1;$('planEnabled').checked=true;$('planFormTitle').textContent='Create / Edit Plan';featureChecks('planFeatureOptions',S.settings.features.filter(f=>f.enabled).map(f=>f.id),'data-pf');msg('planMessage','');}
async function licenseAction(b){
 const id=b.dataset.id,a=b.dataset.la;
 if((a==='reset'||a==='revoke'||a==='delete'||a==='regenerate')&&!confirm(a==='reset'?'Reset seluruh aktivasi lisensi ini?':a==='revoke'?'Cabut lisensi ini sekarang?':a==='delete'?'HAPUS PERMANEN lisensi ini beserta seluruh catatan aktivasi?':'Buat LICENSE KEY BARU untuk lisensi ini? Key lama akan dicabut dan seluruh aktivasi lama direset. Pengguna harus mengaktifkan ulang dengan key baru.'))return;
 b.disabled=true;
 try{
  if(a==='regenerate'){
   const result=await api('admin:license-regenerate',{id});
   try{await navigator.clipboard.writeText(result.key);}catch(_){const t=document.createElement('textarea');t.value=result.key;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();}
   $('globalMessage').textContent='License key baru berhasil dibuat dan disalin: '+result.key+' · Aktivasi lama direset: '+result.removedActivations;
  }
  else if(a==='delete'){
   const result=await api('admin:license-delete',{id});
   $('globalMessage').textContent='Lisensi dihapus. Catatan aktivasi yang ikut dihapus: '+result.removedActivations;
  }
  else if(a==='copy-key'||a==='copy-format'){
   const detail=await api('admin:key-details',{id});
   const expiry=detail.expiresAt?date(detail.expiresAt):'Tidak terbatas';
   const message=['GOLDEN BREAK CAPITAL','','Halo '+(detail.member?.name||'Member')+',','Akses Trading Terminal Golden Break Capital Anda telah disiapkan. Berikut detail lisensinya:','','LICENSE KEY: '+detail.key,'Email akun: '+(detail.member?.email||'—'),'Broker / Prop Firm: '+(detail.member?.broker||'—'),'Plan: '+(detail.planName||'Full Access'),'Berlaku hingga: '+expiry,'','Cara aktivasi:','1. Buka https://funded-journey-nu.vercel.app/','2. Login menggunakan email yang tercantum.','3. Masukkan LICENSE KEY pada halaman aktivasi.','','Mohon jaga kerahasiaan license key ini dan jangan membagikannya kepada pihak lain.','','— Golden Break Capital'].join('\n');
   const value=a==='copy-key'?detail.key:message;
   try{await navigator.clipboard.writeText(value);}catch(_){const t=document.createElement('textarea');t.value=value;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();}
   const oldLabel=b.textContent;b.textContent='COPIED';setTimeout(()=>{if(b.isConnected)b.textContent=oldLabel;},1400);
  }
  else if(a==='reset')await api('admin:reset',{id:id});
  else if(a==='revoke')await api('admin:update',{id:id,status:'revoked'});
  else if(a==='extend')await api('admin:update',{id:id,extendDays:30});
  else await api('admin:update',{id:id,status:a==='pause'?'paused':'active'});
  if(a!=='copy-key'&&a!=='copy-format')await loadAll();
 }catch(e){$('globalMessage').textContent=e.message;}
 finally{b.disabled=false;}
}
$('adminLoginForm').addEventListener('submit',e=>{e.preventDefault();login();});
$('adminNav').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b){section(b.dataset.tab);if(b.dataset.tab==='activations'){loadRegisteredMembers();loadAccountAccess();}}});
$('openOwnerTerminal').addEventListener('click',()=>{location.href='/#terminal';});
$('adminLogout').addEventListener('click',async()=>{try{await api('admin:logout');}catch(_){}location.reload();});
$('createLicenseOpen').addEventListener('click',()=>{$('createdKeys').hidden=true;$('createLicenseForm').reset();$('createLicenseMessage').textContent='';$('createCount').value=1;renderPlans();$('createLicenseModal').classList.add('open');});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeModal(b.dataset.close)));
$('createLicenseModal').addEventListener('click',e=>{if(e.target.id==='createLicenseModal')closeModal('createLicenseModal');});
$('requestRows').addEventListener('click',async e=>{const b=e.target.closest('[data-rq]');if(!b)return;const action=b.dataset.rq;if(action==='rejected'&&!confirm('Tolak request lisensi ini?'))return;if(action==='approve-send'&&!confirm('Setujui request, terbitkan satu license key, lalu kirim ke email pemohon?'))return;if(action==='resend'&&!confirm('Kirim ulang email dengan license key yang sama?'))return;const waWindow=action==='whatsapp'?window.open('about:blank','_blank'):null;if(action==='whatsapp'&&!waWindow){$('globalMessage').textContent='Izinkan pop-up untuk membuka WhatsApp.';return;}b.disabled=true;const label=b.textContent;b.textContent='PROCESSING…';try{if(action==='approve-send')await api('admin:request-approve-send',{id:b.dataset.id});else if(action==='resend')await api('admin:request-resend',{id:b.dataset.id});else if(action==='whatsapp'){const result=await api('admin:request-whatsapp-link',{id:b.dataset.id});waWindow.location.href=result.url;}else await api('admin:request-update',{id:b.dataset.id,status:action});await loadAll();}catch(x){if(waWindow)waWindow.close();$('globalMessage').textContent=x.message;await loadAll();}finally{b.disabled=false;b.textContent=label;}});
$('requestSearch').addEventListener('input',renderRequests);
$('refreshRequests').addEventListener('click',loadAll);
$('licenseSearch').addEventListener('input',renderLicenses);$('licenseFilter').addEventListener('change',renderLicenses);$('activationSearch').addEventListener('input',renderMembers);$('registeredSearch').addEventListener('input',renderRegisteredMembers);$('refreshRegistered').addEventListener('click',loadRegisteredMembers);$('refreshAccountAccess').addEventListener('click',loadAccountAccess);
['refreshLicenses','refreshActivations','refreshLogs'].forEach(id=>$(id).addEventListener('click',loadAll));
$('licenseRows').addEventListener('click',e=>{const b=e.target.closest('[data-la]');if(b)licenseAction(b);});
$('deleteAllNoEmail').addEventListener('click',async e=>{
 const b=e.currentTarget;
 const count=S.registeredMembers.filter(x=>!String(x.email||'').trim()).length;
 if(!confirm('Hapus SEMUA akun tanpa email? Sistem akan menghapus catatan Registered Members tanpa email dan akun Firebase Anonymous yang aman dihapus. Akun dengan email tidak akan disentuh. Member yang masih terhubung ke aktivasi lisensi akan dilindungi. Lanjutkan?'))return;
 b.disabled=true;const old=b.textContent;b.textContent='DELETING…';
 try{
  const result=await api('admin:members-delete-no-email');
  await loadAll();
  $('globalMessage').textContent='Pembersihan selesai. Kandidat: '+result.candidates+' · Akun Anonymous dihapus: '+result.authDeleted+' · Catatan dihapus: '+result.registryDeleted+' · Dilindungi aktivasi: '+result.protected+' · Gagal hapus Auth: '+result.authFailed;
 }catch(x){$('globalMessage').textContent=x.message;}
 finally{b.disabled=false;b.textContent=old;}
});
$('accountAccessRows').addEventListener('click',async e=>{
 const b=e.target.closest('[data-account-tier-save]');if(!b)return;
 const accountId=b.dataset.accountTierSave,input=document.querySelector('[data-account-tier-input="'+accountId+'"]'),minimumAccessTier=String(input?.value||'');
 if(!['MEMBER','VERIFIED','VVIP','OWNER_ONLY'].includes(minimumAccessTier)){$('globalMessage').textContent='Pilih minimum tier akun yang valid.';return;}
 b.disabled=true;const old=b.textContent;b.textContent='SAVING…';
 try{await api('admin:account-tier-update',{accountId,minimumAccessTier});$('globalMessage').textContent='Minimum account tier berhasil disimpan.';await loadAccountAccess();}
 catch(error){$('globalMessage').textContent=error.message;}
 finally{b.disabled=false;b.textContent=old;}
});
$('registeredRows').addEventListener('click',async e=>{
 const tierButton=e.target.closest('[data-member-tier-save]');
 if(tierButton){
  const uid=tierButton.dataset.memberTierSave,input=document.querySelector('[data-member-tier-input="'+uid+'"]'),accessTier=String(input?.value||'');
  if(!['NONE','MEMBER','VERIFIED','VVIP'].includes(accessTier)){$('globalMessage').textContent='Pilih member tier yang valid.';return;}
  tierButton.disabled=true;
  try{await api('admin:member-tier-update',{uid,accessTier});$('globalMessage').textContent='Member tier disimpan.';await loadRegisteredMembers();}
  catch(error){$('globalMessage').textContent=error.message;}
  finally{tierButton.disabled=false;}
  return;
 }
 const b=e.target.closest('[data-rm-delete]');if(!b)return;
 const uid=b.dataset.rmDelete;
 if(!confirm('Hapus member tanpa email ini? Akun Anonymous Firebase akan ikut dihapus jika memang merupakan akun Anonymous. Akun dengan email tidak dapat dihapus melalui aksi ini.'))return;
 b.disabled=true;const old=b.textContent;b.textContent='DELETING…';
 try{const result=await api('admin:member-delete',{uid});$('globalMessage').textContent=result.authDeleted?'Member dan akun Anonymous berhasil dihapus.':'Catatan member dihapus; akun Auth non-anonim tidak dihapus.';await loadAll();}
 catch(x){$('globalMessage').textContent=x.message;}
 finally{b.disabled=false;b.textContent=old;}
});
$('activationRows').addEventListener('click',async e=>{
 const b=e.target.closest('[data-mb]');if(!b)return;
 if(!confirm('Reset aktivasi untuk pengguna ini?'))return;
 b.disabled=true;try{await api('admin:member-block',{licenseId:b.dataset.license,uid:b.dataset.uid});await loadAll();}catch(x){$('globalMessage').textContent=x.message;}finally{b.disabled=false;}
});
$('createLicenseForm').addEventListener('submit',async e=>{
 e.preventDefault();const b=$('createLicenseSubmit');b.disabled=true;b.textContent='GENERATING…';
 try{
  const r=await api('admin:create',{planId:$('createPlan').value,count:$('createCount').value,days:$('createDays').value===''?undefined:$('createDays').value,maxActivations:$('createActivations').value===''?undefined:$('createActivations').value,assignedEmail:$('createEmail').value,note:$('createNote').value});
  createdKeys=(r.keys||[]).map(x=>x.key).join('\n');$('createdKeyText').textContent=createdKeys;$('createdKeys').hidden=false;
  $('createLicenseMessage').textContent=(r.keys||[]).length+' key dibuat. Simpan sekarang; key lengkap hanya ditampilkan sekali.';await loadAll();
 }catch(x){$('createLicenseMessage').textContent=x.message;}
 finally{b.disabled=false;b.textContent='GENERATE LICENSE';}
});
$('copyCreatedKeys').addEventListener('click',async()=>{
 if(!createdKeys)return;
 try{await navigator.clipboard.writeText(createdKeys);}
 catch(_){const t=document.createElement('textarea');t.value=createdKeys;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove();}
 $('copyCreatedKeys').textContent='COPIED';
});
$('planCards').addEventListener('click',async e=>{
 const eb=e.target.closest('[data-pe]'),db=e.target.closest('[data-pd]');
 if(eb){const p=S.settings.plans.find(x=>x.id===eb.dataset.pe);if(!p)return;$('planId').value=p.id;$('planId').disabled=true;$('planName').value=p.name;$('planDays').value=p.durationDays;$('planActivations').value=p.maxActivations;$('planDescription').value=p.description||'';$('planEnabled').checked=p.enabled!==false;$('planFormTitle').textContent='Edit Plan · '+p.name;featureChecks('planFeatureOptions',p.features||[],'data-pf');section('plans');}
 if(db){if(!confirm('Hapus plan ini? Jika masih digunakan lisensi, server akan menolak.'))return;try{const r=await api('admin:plan-delete',{id:db.dataset.pd});S.settings.plans=r.plans;renderPlans();await loadAll();}catch(x){msg('planMessage',x.message,true);}}
});
$('planForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const features=[...document.querySelectorAll('[data-pf]:checked')].map(x=>x.dataset.pf);
 try{const r=await api('admin:plan-save',{plan:{id:$('planId').value,name:$('planName').value,description:$('planDescription').value,durationDays:$('planDays').value,maxActivations:$('planActivations').value,enabled:$('planEnabled').checked,features}});S.settings.plans=r.plans;renderPlans();resetPlan();msg('planMessage','Paket berhasil disimpan.');}
 catch(x){msg('planMessage',x.message,true);}
});
$('planReset').addEventListener('click',resetPlan);
$('saveFeatures').addEventListener('click',async()=>{
 const features=S.settings.features.map(f=>({id:f.id,enabled:!!document.querySelector('[data-gf="'+f.id+'"]')?.checked}));
 try{const r=await api('admin:features-save',{features:features});S.settings.features=r.features;renderFeatures();msg('featureMessage','Pengaturan fitur tersimpan.');}
 catch(x){msg('featureMessage',x.message,true);}
});
$('landingForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const support=$('landSupport').value.trim();
 if(support&&!/^https:\/\//i.test(support)&&!/^mailto:/i.test(support)){msg('landingMessage','URL dukungan harus https:// atau mailto:.',true);return;}
 const button=e.currentTarget.querySelector('button[type="submit"]'),oldLabel=button?.textContent;
 if(button){button.disabled=true;button.textContent='SAVING…';}
 const settings=Object.assign({},S.settings||{},{landing:{eyebrow:$('landEyebrow').value,headline:$('landHeadline').value,subheadline:$('landSubheadline').value,description:$('landDescription').value,ctaLabel:$('landCta').value,supportUrl:support},announcement:{enabled:$('announceEnabled').checked,title:$('announceTitle').value,body:$('announceBody').value},globalEnabled:$('globalEnabled').checked,maintenance:$('maintenance').checked});
 msg('landingMessage','Menyimpan pengaturan ke server…');
 try{
  const saved=await api('admin:settings:save',{settings});
  const confirmed=await api('admin:settings:get');
  S.settings=confirmed.settings||saved.settings;
  fillLanding();
  msg('landingMessage','Tersimpan dan terverifikasi dari server pada '+new Date().toLocaleTimeString('id-ID')+'.');
 }catch(x){msg('landingMessage','Gagal menyimpan: '+x.message,true);}
 finally{if(button){button.disabled=false;button.textContent=oldLabel||'SAVE LANDING SETTINGS';}}
});
$('reloadLandingSettings')?.addEventListener('click',async()=>{
 const b=$('reloadLandingSettings'),old=b.textContent;b.disabled=true;b.textContent='LOADING…';
 try{const r=await api('admin:settings:get');S.settings=r.settings;fillLanding();msg('landingMessage','Pengaturan terakhir dari server berhasil dimuat.');}
 catch(e){msg('landingMessage','Gagal memuat: '+e.message,true);}
 finally{b.disabled=false;b.textContent=old;}
});
$('publicPortfolioForm')?.addEventListener('submit',async e=>{
 e.preventDefault();
 const b=e.currentTarget.querySelector('button[type="submit"]'),old=b?.textContent;
 const payload={enabled:$('publicPortfolioEnabled').checked,accountId:$('publicPortfolioAccount').value,displayName:$('publicPortfolioName').value.trim()};
 if(payload.enabled&&!payload.accountId){msg('publicPortfolioMessage','Pilih akun MT5 terlebih dahulu.',true);return;}
 if(b){b.disabled=true;b.textContent='SAVING…';}
 msg('publicPortfolioMessage','Menyimpan pengaturan portfolio publik…');
 try{
  await api('admin:public-portfolio-save',payload);
  const refreshed=await api('admin:settings:get');
  S.settings=refreshed.settings||S.settings;
  fillPublicPortfolio();
  msg('publicPortfolioMessage',payload.enabled?'Public Live Portfolio aktif. Homepage akan menampilkan ringkasan akun yang dipilih.':'Public Live Portfolio dinonaktifkan.');
 }catch(error){msg('publicPortfolioMessage','Gagal menyimpan: '+error.message,true);}
 finally{if(b){b.disabled=false;b.textContent=old||'SAVE PUBLIC PORTFOLIO';}}
});
boot();
})();
