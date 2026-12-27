(function(){
'use strict';
const $=id=>document.getElementById(id);if(!$('fjType'))return;
let items=[],editingId='',partnerSlots=[],contentItems=[],contentEditingId='',bsItems=[],bsChallenges=[],bsPartners=[],bsEditingId='';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(action,payload={}){const r=await fetch('/api/prop-intel',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({action,...payload})});const d=await r.json().catch(()=>({}));if(!r.ok||!d.ok)throw Error(d.error||'Request gagal');return d;}
function type(){return $('fjType').value}
function msg(id,s,bad=false){$(id).textContent=s;$(id).className='ad-message'+(bad?' error':'');}
async function load(){try{const d=await api('admin:list',{type:type()});items=d.items||[];render();}catch(e){msg('fjMessage',e.message,true)}}
async function loadPartnerSettings(){try{const d=await api('admin:settings:get'),v=d.settings||{};$('fjShowPartnerFilter').checked=v.showPartnerOnlyToggle!==false;if($('fjBrandName')){$('fjBrandName').value=v.brandName||'FUNDED JOURNEY';$('fjHeroEyebrow').value=v.heroEyebrow||'INDEPENDENT PROP FIRM RESEARCH · INDONESIA';$('fjHeroTitle').value=v.heroTitle||'Find the right challenge.';$('fjHeroSubtitle').value=v.heroSubtitle||'';$('fjAnnouncement').value=v.announcement||'';$('fjAccentColor').value=v.accentColor||'#d9b674';$('fjShowAnnouncement').checked=v.showAnnouncement===true;$('fjShowHeroStats').checked=v.showHeroStats!==false;$('fjShowMarketCoverage').checked=v.showMarketCoverage!==false;}}catch(e){msg('fjPartnerSettingsMessage',e.message,true)}}
function partnerHasData(x){return !!(String(x.name||'').trim()||String(x.url||'').trim()||String(x.tagline||'').trim()||String(x.code||'').trim()||String(x.logo||'').trim()||(Array.isArray(x.aliases)&&x.aliases.length));}
function partnerCard(x,index,group){
 const id=esc(x.id),label=group==='broker'?'Broker':'Prop Firm',active=x.active!==false;
 return '<article class="ad-partner-slot" data-partner-card="'+id+'">'+
 '<div class="ad-partner-slot-head"><b>'+label+' · '+(index+1)+'</b><span>'+id+'</span></div>'+
 '<label class="ad-partner-active"><input type="checkbox" data-partner="'+id+'" data-field="active" '+(active?'checked':'')+'> Aktif / tampil di portal</label>'+
 '<label>Name<input data-partner="'+id+'" data-field="name" value="'+esc(x.name||'')+'" maxlength="80" placeholder="Nama partner"></label>'+
 '<label>Affiliate / IB URL<input data-partner="'+id+'" data-field="url" value="'+esc(x.url||'')+'" maxlength="600" placeholder="https://…"></label>'+
 '<label>Tagline / benefit<input data-partner="'+id+'" data-field="tagline" value="'+esc(x.tagline||'')+'" maxlength="160" placeholder="Benefit atau informasi singkat"></label>'+
 '<div class="ad-partner-inline"><label>Promo code<input data-partner="'+id+'" data-field="code" value="'+esc(x.code||'')+'" maxlength="40" placeholder="Kode promo"></label>'+
 '<label>Logo URL<input data-partner="'+id+'" data-field="logo" value="'+esc(x.logo||'')+'" maxlength="500" placeholder="https://…"></label></div>'+
 '<label>Alias nama di data riset<input data-partner="'+id+'" data-field="aliases" value="'+esc((x.aliases||[]).join(', '))+'" maxlength="500" placeholder="Pisahkan dengan koma bila ada nama lain"></label>'+
 (x.draft?'<button type="button" class="ad-btn secondary ad-partner-remove-draft" data-partner-remove="'+id+'">REMOVE DRAFT</button>':'')+
 '</article>';
}
function renderPartnerManager(){
 const draw=group=>{const rows=partnerSlots.filter(x=>x.group===group&&(partnerHasData(x)||x.draft));return rows.map((x,i)=>partnerCard(x,i,group)).join('')||'<div class="ad-partner-empty">Belum ada '+(group==='broker'?'broker':'prop firm')+'. Gunakan tombol tambah untuk membuat partner pertama.</div>';};
 $('fjBrokerSlots').innerHTML=draw('broker');$('fjPropSlots').innerHTML=draw('prop');
 const active=partnerSlots.filter(x=>x.active!==false&&x.name&&x.url).length;
 $('fjPartnerCount').textContent=active+' partner aktif · '+partnerSlots.filter(partnerHasData).length+' data tersimpan';
}
async function loadPartnerManager(){
 try{
  const d=await api('admin:partners:get'),p=d.partners||{};
  $('fjPartnerNote').value=p.note||'';
  partnerSlots=(Array.isArray(p.slots)?p.slots:[]).map(x=>({...x,active:x.active!==false,aliases:Array.isArray(x.aliases)?x.aliases:[]}));
  renderPartnerManager();
 }catch(e){msg('fjPartnerManagerMessage',e.message,true);}
}
function addPartner(group){
 const token=typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID().replace(/-/g,'').slice(0,12):Math.random().toString(36).slice(2,14);
 const id=group+'-'+token;
 partnerSlots.push({id,group,name:'',url:'',tagline:'',code:'',logo:'',aliases:[],active:true,draft:true});
 renderPartnerManager();
 const el=document.querySelector('[data-partner-card="'+id+'"]');
 el?.scrollIntoView({behavior:'smooth',block:'center'});
 el?.querySelector('[data-field="name"]')?.focus();
}
async function savePartnerManager(){
 const inputs=[...document.querySelectorAll('[data-partner][data-field]')];
 for(const el of inputs){
  const slot=partnerSlots.find(x=>x.id===el.dataset.partner);if(!slot)continue;
  if(el.dataset.field==='active')slot.active=el.checked;
  else if(el.dataset.field==='aliases')slot.aliases=el.value.split(',').map(x=>x.trim()).filter(Boolean).slice(0,20);
  else slot[el.dataset.field]=el.value.trim();
 }
 const slots=partnerSlots.filter(x=>partnerHasData(x));
 const invalid=slots.find(x=>x.url&&!/^https?:\/\//i.test(x.url));
 if(invalid){msg('fjPartnerManagerMessage','URL '+(invalid.name||invalid.id)+' harus diawali https:// atau http://.',true);return;}
 const b=$('fjPartnerSave');b.disabled=true;
 try{
  const d=await api('admin:partners:save',{partners:{note:$('fjPartnerNote').value,slots}});
  partnerSlots=(d.partners.slots||[]).map(x=>({...x,active:x.active!==false,aliases:Array.isArray(x.aliases)?x.aliases:[]}));
  renderPartnerManager();
  msg('fjPartnerManagerMessage','Perubahan partner tersimpan. '+partnerSlots.filter(x=>x.active!==false&&x.name&&x.url).length+' partner aktif di portal.');
  await loadPartnerSlots();
 }catch(e){msg('fjPartnerManagerMessage',e.message,true);}
 finally{b.disabled=false;}
}
async function loadPartnerSlots(){try{const d=await api('admin:partners:list');const el=$('fjPartnerId'),current=el.value;el.innerHTML='<option value="">Bukan challenge partner</option>'+(d.items||[]).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+' · '+esc(x.id)+'</option>').join('');if((d.items||[]).some(x=>x.id===current))el.value=current;}catch(e){msg('fjPartnerSettingsMessage',e.message,true)}}
function bsName(x){return x.title||x.program||x.Program||x.firm||x.name||'Untitled item';}
function bsSourceLabel(x){return x.sourceType==='partner'?'Partner / Promo':x.sourceType==='challenge'?'Challenge / Program':'Custom offer';}
function bsFindSource(type,id){return type==='challenge'?bsChallenges.find(x=>x.id===id):type==='partner'?bsPartners.find(x=>x.id===id):null;}
function bsPopulateSources(){
 const type=$('bsSourceType').value,wrap=$('bsSourceWrap'),select=$('bsSourceId'),old=select.value,needle=String($('bsSourceSearch').value||'').trim().toLowerCase();
 wrap.hidden=type==='custom';
 if(type==='custom'){select.innerHTML='<option value="">No linked source</option>';return;}
 const rows=type==='challenge'?bsChallenges:bsPartners;
 const filtered=rows.filter(x=>!needle||JSON.stringify(x).toLowerCase().includes(needle));
 select.innerHTML='<option value="">Choose '+(type==='challenge'?'challenge':'partner')+'…</option>'+filtered.map(x=>{
  const label=type==='challenge'?[x.firm||x.name,x.market,x.Program||x.program,x.Akun||x.account].filter(Boolean).join(' · '):[x.name,x.group==='broker'?'Broker':'Prop Firm'].join(' · ');
  return '<option value="'+esc(x.id)+'">'+esc(label)+'</option>';
 }).join('');
 if(filtered.some(x=>x.id===old))select.value=old;
 if(!filtered.length)select.innerHTML='<option value="">No matching source</option>';
}
function bsAutofill(force=false){
 const type=$('bsSourceType').value,id=$('bsSourceId').value;
 if(type==='custom')return;
 const x=bsFindSource(type,id);if(!x)return;
 if(force||!$('bsTitle').value.trim())$('bsTitle').value=type==='challenge'?[x.firm||x.name,x.Program||x.program].filter(Boolean).join(' · '):(x.name||'');
 if(force||!$('bsLabel').value.trim())$('bsLabel').value=type==='challenge'?(x.market||'CHALLENGE'):(x.group==='broker'?'BROKER PARTNER':'PROP FIRM PARTNER');
 if(force||!$('bsDescription').value.trim())$('bsDescription').value=type==='challenge'?[x.Tipe||x.type,x.Akun||x.account,x.Target||x.target,x['Diskon USD']?'Discount '+x['Diskon USD']:null].filter(Boolean).join(' · '):(x.tagline|| (x.code?'Promo code '+x.code:'Official partner offer'));
 if((force||!$('bsUrl').value.trim()))$('bsUrl').value=x.url||x.website||x.affiliateUrl||'';
}
async function loadBestSeller(){
 try{
  const [items,challenge,partner]=await Promise.all([api('admin:list',{type:'bestSeller'}),api('admin:list',{type:'challenges'}),api('admin:partners:get')]);
  bsItems=(items.items||[]).filter(x=>x.deleted!==true);
  bsChallenges=challenge.items||[];
  bsPartners=(partner.partners?.slots||[]).filter(x=>x&&x.active!==false&&x.name&&x.url);
  bsPopulateSources();renderBestSellerAdmin();
  $('bsMessage').textContent=bsItems.length+' item ditemukan. '+bsItems.filter(x=>x.published!==false).length+' akan tampil di slider.';
 }catch(e){msg('bsMessage',e.message,true);}
}
function renderBestSellerAdmin(){
 const q=$('bsSearch').value.trim().toLowerCase();
 const sorted=bsItems.slice().sort((a,b)=>(Number(a.sortOrder)||9999)-(Number(b.sortOrder)||9999)||String(a.title||'').localeCompare(String(b.title||'')));
 const rows=sorted.filter(x=>!q||JSON.stringify(x).toLowerCase().includes(q));
 $('bsCount').textContent=bsItems.length+' item · '+bsItems.filter(x=>x.published!==false).length+' published';
 $('bsRows').innerHTML=rows.map(x=>{
  const index=sorted.findIndex(v=>v.id===x.id),source=bsSourceLabel(x);
  const status=x.published===false?'Hidden':'Live';
  return '<tr><td><span class="ad-mono">'+(index+1)+'</span><div class="ad-actions"><button class="ad-btn secondary" data-bs-move="up" data-bs-id="'+esc(x.id)+'" '+(index===0?'disabled':'')+'>↑</button><button class="ad-btn secondary" data-bs-move="down" data-bs-id="'+esc(x.id)+'" '+(index===sorted.length-1?'disabled':'')+'>↓</button></div></td><td><b>'+esc(x.title||x.name||'Untitled')+'</b><div class="ad-muted">'+esc(x.label||x.sourceName||'')+'</div></td><td>'+esc(source)+'</td><td><span class="ad-pill '+(x.published===false?'paused':'active')+'">'+status+'</span></td><td class="ad-muted">'+esc(x.url||x.sourceId||'—')+'</td><td><div class="ad-actions"><button class="ad-btn secondary" data-bs-edit="'+esc(x.id)+'">EDIT</button><button class="ad-btn secondary" data-bs-toggle="'+esc(x.id)+'">'+(x.published===false?'PUBLISH':'HIDE')+'</button><button class="ad-btn danger" data-bs-archive="'+esc(x.id)+'">ARCHIVE</button></div></td></tr>';
 }).join('')||'<tr><td colspan="6" class="ad-empty">Belum ada pilihan Best Seller. Tambahkan dari form di atas.</td></tr>';
}
function resetBestSeller(){
 bsEditingId='';$('bsForm').reset();$('bsSourceType').value='challenge';$('bsSourceSearch').value='';$('bsPublished').checked=true;
 $('bsOrder').value=bsItems.length+1;$('bsSave').textContent='SAVE BEST SELLER';$('bsEditorSummary').textContent='ADD BEST SELLER ITEM';
 $('bsEditorDetails').open=false;bsPopulateSources();msg('bsMessage','');
}
function editBestSeller(x){
 bsEditingId=x.id;$('bsSourceType').value=x.sourceType||'custom';$('bsSourceSearch').value='';bsPopulateSources();
 $('bsSourceId').value=x.sourceId||'';$('bsTitle').value=x.title||'';
 $('bsLabel').value=x.label||'';$('bsDescription').value=x.description||'';
 $('bsUrl').value=x.url||'';$('bsOrder').value=Number(x.sortOrder)||1;$('bsPublished').checked=x.published!==false;
 $('bsSave').textContent='UPDATE BEST SELLER';$('bsEditorSummary').textContent='EDIT · '+(x.title||x.id);
 $('bsEditorDetails').open=true;$('bsEditorDetails').scrollIntoView({behavior:'smooth',block:'start'});
}
function makeBestSeller(){
 const type=$('bsSourceType').value,id=$('bsSourceId').value,source=bsFindSource(type,id);
 if(type!=='custom'&&!source)throw Error('Pilih sumber item terlebih dahulu.');
 const title=$('bsTitle').value.trim();if(!title)throw Error('Display title wajib diisi.');
 const url=$('bsUrl').value.trim();if(url&&!/^https?:\/\//i.test(url))throw Error('Destination URL harus diawali https:// atau http://.');
 const key=bsEditingId||'bs-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
 const sourceSnapshot=source?(type==='challenge'?{firm:source.firm||source.name||'',market:source.market||'',program:source.Program||source.program||'',account:source.Akun||source.account||'',challengeType:source.Tipe||source.type||'',target:source.Target||source.target||'',dailyLoss:source['Daily Loss']||source.dailyLoss||'',maxLoss:source['Max Loss']||source.maxLoss||'',drawdown:source['Tipe DD']||source.drawdownType||'',normalPrice:source['Normal USD']||source.normalPrice||'',discountPrice:source['Diskon USD']||source.discountPrice||'',profitSplit:source.Split||source.profitSplit||'',payout:source.Payout||source.payout||'',url:source.url||source.website||''}:{name:source.name||'',group:source.group||'',tagline:source.tagline||'',url:source.url||'',code:source.code||'',logo:source.logo||''}):null;
 return {id:key,sourceType:type,sourceId:id||'',sourceName:source?(source.firm||source.name||bsName(source)):'',sourceSnapshot,title,label:$('bsLabel').value.trim(),description:$('bsDescription').value.trim(),url,sortOrder:Math.max(1,Math.min(9999,Number($('bsOrder').value)||1)),published:$('bsPublished').checked};
}
$('bsSourceType').addEventListener('change',()=>{bsPopulateSources();$('bsSourceId').value='';$('bsTitle').value='';$('bsLabel').value='';$('bsDescription').value='';$('bsUrl').value='';});
$('bsSourceId').addEventListener('change',()=>bsAutofill(true));$('bsSourceSearch').addEventListener('input',bsPopulateSources);
$('bsForm').addEventListener('submit',async e=>{
 e.preventDefault();const b=$('bsSave'),old=b.textContent;b.disabled=true;b.textContent='SAVING…';
 try{const item=makeBestSeller();const r=await api('admin:save',{type:'bestSeller',item});await loadBestSeller();resetBestSeller();msg('bsMessage','Best Seller berhasil disimpan: '+r.id);}
 catch(e){msg('bsMessage',e.message,true);}
 finally{b.disabled=false;b.textContent=bsEditingId?'UPDATE BEST SELLER':'SAVE BEST SELLER';}
});
$('bsReset').addEventListener('click',resetBestSeller);$('bsReload').addEventListener('click',loadBestSeller);$('bsSearch').addEventListener('input',renderBestSellerAdmin);
$('bsRows').addEventListener('click',async e=>{
 const edit=e.target.closest('[data-bs-edit]'),toggle=e.target.closest('[data-bs-toggle]'),archive=e.target.closest('[data-bs-archive]'),move=e.target.closest('[data-bs-move]');
 if(edit){const x=bsItems.find(v=>v.id===edit.dataset.bsEdit);if(x)editBestSeller(x);return;}
 if(toggle){const x=bsItems.find(v=>v.id===toggle.dataset.bsToggle);if(!x)return;try{await api('admin:save',{type:'bestSeller',item:{...x,published:x.published===false}});await loadBestSeller();}catch(e){msg('bsMessage',e.message,true);}return;}
 if(archive){const x=bsItems.find(v=>v.id===archive.dataset.bsArchive);if(!x)return;if(!confirm('Arsipkan item ini? Record tetap tersimpan dan dapat dibuat ulang dari pilihan sumber.'))return;try{await api('admin:delete',{type:'bestSeller',id:x.id});await loadBestSeller();msg('bsMessage','Item diarsipkan dari slider.');}catch(e){msg('bsMessage',e.message,true);}return;}
 if(move){
  const sorted=bsItems.slice().sort((a,b)=>(Number(a.sortOrder)||9999)-(Number(b.sortOrder)||9999));
  const index=sorted.findIndex(x=>x.id===move.dataset.bsId),target=index+(move.dataset.bsMove==='up'?-1:1);
  if(index<0||target<0||target>=sorted.length)return;
  [sorted[index],sorted[target]]=[sorted[target],sorted[index]];
  const updated=sorted.map((x,i)=>({...x,sortOrder:i+1}));
  try{for(let i=0;i<updated.length;i+=400)await api('admin:bulk',{type:'bestSeller',items:updated.slice(i,i+400)});bsItems=updated;renderBestSellerAdmin();msg('bsMessage','Urutan slider diperbarui.');}
  catch(e){msg('bsMessage',e.message,true);}
 }
});
function contentType(){return $('cmType').value;}
async function loadContent(){
 const subscriberView=contentType()==='newsletterSubscribers';
 $('cmEditorWrap').hidden=subscriberView;
 try{const d=await api('admin:list',{type:contentType()});contentItems=d.items||[];renderContent();}
 catch(e){msg('cmMessage',e.message,true);}
}
function renderContent(){
 const q=$('cmSearch').value.trim().toLowerCase(),subscriberView=contentType()==='newsletterSubscribers';
 const rows=contentItems.filter(x=>!q||JSON.stringify(x).toLowerCase().includes(q));
 $('cmCount').textContent=rows.length+' records';
 $('cmRows').innerHTML=rows.map(x=>{
  const title=x.title||x.name||x.email||x.firm||'—',category=x.category||x.topic||x.type||x.status||'—';
  const summary=x.url||x.description||x.summary||x.body||'—';
  const status=subscriberView?(x.status||'subscriber'):(x.published===false?'draft':'published');
  const actions=subscriberView?'':'<button class="ad-btn secondary" data-cm-edit="'+esc(x.id)+'">EDIT</button><button class="ad-btn danger" data-cm-delete="'+esc(x.id)+'">ARCHIVE</button>';
  return '<tr><td><b>'+esc(title)+'</b><div class="ad-muted">'+esc(x.id)+'</div></td><td>'+esc(category)+'</td><td>'+esc(summary).slice(0,240)+'</td><td><span class="ad-pill '+(x.published===false?'paused':'active')+'">'+esc(status)+'</span></td><td>'+esc(x.updatedAt||x.createdAt||'—')+'</td><td><div class="ad-actions">'+actions+'</div></td></tr>';
 }).join('')||'<tr><td colspan="6" class="ad-empty">Belum ada konten untuk kategori ini.</td></tr>';
}
function clearContent(){
 contentEditingId='';$('cmForm').reset();$('cmId').value='';$('cmPublished').checked=true;if($('cmEditorDetails'))$('cmEditorDetails').open=false;
 $('cmFormTitle').textContent='Create Content';$('cmSave').textContent='SAVE CONTENT';msg('cmMessage','');
}
function fillContent(x){
 contentEditingId=x.id;$('cmId').value=x.id||'';$('cmTitle').value=x.title||x.name||'';
 $('cmCategory').value=x.category||x.topic||'';$('cmUrl').value=x.url||x.sourceUrl||'';
 $('cmDescription').value=x.description||x.summary||x.body||'';
 const extra={...x};['id','title','name','category','topic','url','sourceUrl','description','summary','body','published','updatedAt','createdAt','type','deleted','importedAt'].forEach(k=>delete extra[k]);
 $('cmExtra').value=Object.keys(extra).length?JSON.stringify(extra,null,2):'';
 $('cmPublished').checked=x.published!==false;$('cmFormTitle').textContent='Edit Content · '+(x.title||x.name||x.id);
 $('cmSave').textContent='UPDATE CONTENT';if($('cmEditorDetails'))$('cmEditorDetails').open=true;$('cmForm').scrollIntoView({behavior:'smooth',block:'start'});
}
function makeContent(){
 let extra={};if($('cmExtra').value.trim())extra=JSON.parse($('cmExtra').value);
 const title=$('cmTitle').value.trim();if(!title)throw Error('Judul konten wajib diisi.');
 const url=$('cmUrl').value.trim();if(url&&!/^https?:\/\//i.test(url))throw Error('Link konten harus diawali https:// atau http://.');
 return {...extra,id:$('cmId').value||contentEditingId,title,name:title,category:$('cmCategory').value.trim(),url,description:$('cmDescription').value.trim(),published:$('cmPublished').checked};
}
$('cmType').addEventListener('change',()=>{clearContent();loadContent();});
$('cmRefresh').addEventListener('click',loadContent);$('cmSearch').addEventListener('input',renderContent);$('cmClear').addEventListener('click',clearContent);
$('cmForm').addEventListener('submit',async e=>{
 e.preventDefault();
 try{const r=await api('admin:save',{type:contentType(),item:makeContent()});msg('cmMessage','Konten tersimpan: '+r.id);clearContent();await loadContent();}
 catch(e){msg('cmMessage',e.message,true);}
});
$('cmRows').addEventListener('click',async e=>{
 const edit=e.target.closest('[data-cm-edit]'),archive=e.target.closest('[data-cm-delete]');
 if(edit){const x=contentItems.find(v=>v.id===edit.dataset.cmEdit);if(x)fillContent(x);}
 if(archive){
  if(!confirm('Arsipkan konten ini? Konten akan disembunyikan dari portal; record tetap tersimpan.'))return;
  try{await api('admin:delete',{type:contentType(),id:archive.dataset.cmDelete});await loadContent();msg('cmMessage','Konten diarsipkan.');}
  catch(e){msg('cmMessage',e.message,true);}
 }
});
function render(){const q=$('fjSearch').value.trim().toLowerCase();const a=items.filter(x=>!q||JSON.stringify(x).toLowerCase().includes(q));$('fjRecordCount').textContent=a.length+' records';$('fjRows').innerHTML=a.slice(0,1200).map(x=>'<tr><td><b>'+esc(x.firm||x.name||x.title||x.program||x.email||'—')+'</b><div class="ad-muted">'+esc(x.id)+'</div></td><td>'+esc(x.market||x.category||'—')+'</td><td>'+esc(x.program||x.code||x.title||x.status||'—')+'</td><td><span class="ad-pill '+(x.published===false?'paused':'active')+'">'+(x.published===false?'draft':type()==='newsletterSubscribers'?'subscriber':'published')+'</span></td><td>'+esc(x.updatedAt||x.importedAt||x.createdAt||'—')+'</td><td><div class="ad-actions">'+(type()==='newsletterSubscribers'?'':'<button class="ad-btn secondary" data-fj-edit="'+esc(x.id)+'">EDIT</button>')+'<button class="ad-btn danger" data-fj-delete="'+esc(x.id)+'">DELETE</button></div></td></tr>').join('')||'<tr><td colspan="6" class="ad-empty">Belum ada data.</td></tr>';}
function clear(){editingId='';$('fjItemForm').reset();$('fjId').value='';$('fjPublished').checked=true;$('fjSave').textContent='SAVE CONTENT';if($('fjEditorDetails'))$('fjEditorDetails').open=false;}
function fill(x){editingId=x.id;$('fjId').value=x.id||'';$('fjName').value=x.firm||x.name||x.title||x.email||'';$('fjMarket').value=x.market||x.category||'';$('fjProgram').value=x.program||x.title||'';$('fjAccount').value=x['Akun']||x.account||'';$('fjChallengeType').value=x['Tipe']||x.type||'';$('fjTarget').value=x['Target']||x.target||'';$('fjDailyLoss').value=x['Daily Loss']||x.dailyLoss||'';$('fjMaxLoss').value=x['Max Loss']||x.maxLoss||'';$('fjDrawdown').value=x['Tipe DD']||x.drawdownType||'';$('fjNormalPrice').value=x['Normal USD']||x.normalPrice||'';$('fjDiscountPrice').value=x['Diskon USD']||x.discountPrice||'';$('fjSplit').value=x['Split']||x.profitSplit||'';$('fjPayout').value=x['Payout']||x.payout||'';$('fjCode').value=x.code||x.promoCode||'';$('fjPartnerId').value=x.partnerId||'';$('fjIsPartner').checked=x.isPartner===true;$('fjDiscount').value=x.discount||x.discountPercent||'';$('fjUrl').value=x.url||x.website||x.affiliateUrl||'';$('fjLogo').value=x.logo||x.logoUrl||'';$('fjCountry').value=x.country||x.legalEntity||'';$('fjCheckedAt').value=(x.checkedAt||'').slice(0,10);$('fjDescription').value=x.description||x.notes||x.summary||'';const extra={...x};['id','firm','name','title','market','category','program','Akun','account','Tipe','type','Target','target','Daily Loss','dailyLoss','Max Loss','maxLoss','Tipe DD','drawdownType','Normal USD','normalPrice','Diskon USD','discountPrice','Split','profitSplit','Payout','payout','code','promoCode','partnerId','isPartner','discount','discountPercent','url','website','affiliateUrl','logo','logoUrl','country','legalEntity','checkedAt','description','notes','summary','published','updatedAt','createdAt','type'].forEach(k=>delete extra[k]);$('fjExtra').value=Object.keys(extra).length?JSON.stringify(extra,null,2):'';$('fjPublished').checked=x.published!==false;$('fjSave').textContent='UPDATE CONTENT';if($('fjEditorDetails'))$('fjEditorDetails').open=true;$('fjItemForm').scrollIntoView({behavior:'smooth',block:'start'});}
function makeItem(){let extra={};if($('fjExtra').value.trim())extra=JSON.parse($('fjExtra').value);if(type()==='challenges'&&$('fjIsPartner').checked&&!$('fjPartnerId').value)throw Error('Pilih Partner Slot untuk challenge partner.');return {...extra,id:$('fjId').value||editingId,firm:$('fjName').value.trim(),name:$('fjName').value.trim(),market:$('fjMarket').value.trim(),program:$('fjProgram').value.trim(),account:$('fjAccount').value.trim(),'Akun':$('fjAccount').value.trim(),'Tipe':$('fjChallengeType').value.trim(),'Target':$('fjTarget').value.trim(),'Daily Loss':$('fjDailyLoss').value.trim(),'Max Loss':$('fjMaxLoss').value.trim(),'Tipe DD':$('fjDrawdown').value.trim(),'Normal USD':$('fjNormalPrice').value.trim(),'Diskon USD':$('fjDiscountPrice').value.trim(),'Split':$('fjSplit').value.trim(),'Payout':$('fjPayout').value.trim(),code:$('fjCode').value.trim(),partnerId:$('fjPartnerId').value.trim(),isPartner:$('fjIsPartner').checked,discount:$('fjDiscount').value.trim(),url:$('fjUrl').value.trim(),logo:$('fjLogo').value.trim(),country:$('fjCountry').value.trim(),checkedAt:$('fjCheckedAt').value,description:$('fjDescription').value.trim(),published:$('fjPublished').checked};}
function parseMarkdown(s){const lines=s.replace(/\r/g,'').split('\n');let firm='',market='',out=[];for(let i=0;i<lines.length;i++){const line=lines[i];if(line.startsWith('## ')&&!line.startsWith('### '))firm=line.slice(3).trim();const m=line.match(/^### Challenge (.+?) \((\d+)\)/);if(!m)continue;market=m[1].trim();let j=i+1;while(j<lines.length&&!lines[j].startsWith('|'))j++;if(j>=lines.length)continue;const headers=lines[j].replace(/^\||\|$/g,'').split('|').map(x=>x.trim());j+=2;for(;j<lines.length&&lines[j].startsWith('|');j++){const cells=lines[j].replace(/^\||\|$/g,'').split('|').map(x=>x.trim());if(cells.length!==headers.length)continue;const item={firm,market,source:'rekap_arenafunded_lengkap.md',sourceDate:'2026-12-27',verificationStatus:'Needs official recheck',published:true};headers.forEach((h,k)=>item[h]=cells[k]);item.program=item['Program']||'';item.account=item['Akun']||'';out.push(item);}i=j-1;}return out;}
function parseRules(s){const lines=s.replace(/\r/g,'').split('\n'),rules=[],red=[];for(let i=0;i<lines.length;i++){const m=lines[i].match(/^### Aturan umum (.+)$/);if(!m)continue;const firm=m[1].trim();let j=i+1;while(j<lines.length&&!lines[j].startsWith('|'))j++;if(j>=lines.length)continue;const heads=lines[j].replace(/^\||\|$/g,'').split('|').map(x=>x.trim());j+=2;const values={};for(;j<lines.length&&lines[j].startsWith('|');j++){const c=lines[j].replace(/^\||\|$/g,'').split('|').map(x=>x.trim());if(c.length>=2)values[c[0]]=c.slice(1).join(' | ');}const item={firm,name:firm,title:firm+' — Aturan Umum',rules:values,description:Object.entries(values).map(([k,v])=>k+': '+v).join(' · '),source:'rekap_arenafunded_lengkap.md',sourceDate:'2026-12-27',verificationStatus:'Needs official recheck',published:true};rules.push(item);const sec=lines.slice(j,Math.min(lines.length,j+4)).find(x=>x.startsWith('**Keamanan:**'));if(sec)red.push({firm,name:firm,title:firm+' — Catatan Keamanan',description:sec.replace(/^\*\*Keamanan:\*\*\s*/,''),source:'rekap_arenafunded_lengkap.md',sourceDate:'2026-12-27',verificationStatus:'Needs checkout verification',published:true});i=j-1;}return {rules,red};}
$('fjPartnerReload')?.addEventListener('click',loadPartnerManager);$('fjPartnerSave')?.addEventListener('click',savePartnerManager);
$('fjAddBroker')?.addEventListener('click',()=>addPartner('broker'));$('fjAddProp')?.addEventListener('click',()=>addPartner('prop'));
document.addEventListener('click',e=>{const b=e.target.closest('[data-partner-remove]');if(!b)return;partnerSlots=partnerSlots.filter(x=>x.id!==b.dataset.partnerRemove);renderPartnerManager();});
window.addEventListener('gbc-admin-section',e=>{if(e.detail==='partners'){loadPartnerManager();loadPartnerSlots();loadPartnerSettings();}if(e.detail==='best-seller'){loadBestSeller();}if(e.detail==='research'){load();loadPartnerSettings();loadPartnerSlots();}if(e.detail==='content'){loadContent();}if(e.detail==='portal'){loadPartnerSettings();}});
$('fjSavePartnerSettings').addEventListener('click',async()=>{try{const d=await api('admin:settings:save',{settings:{showPartnerOnlyToggle:$('fjShowPartnerFilter').checked}});msg('fjPartnerSettingsMessage',d.settings.showPartnerOnlyToggle?'Opsi Partner Kita Saja ditampilkan di portal.':'Opsi Partner Kita Saja disembunyikan dari portal.');}catch(e){msg('fjPartnerSettingsMessage',e.message,true)}});
$('fjSavePortalBuilder')?.addEventListener('click',async()=>{try{const settings={showPartnerOnlyToggle:$('fjShowPartnerFilter').checked,brandName:$('fjBrandName').value,heroEyebrow:$('fjHeroEyebrow').value,heroTitle:$('fjHeroTitle').value,heroSubtitle:$('fjHeroSubtitle').value,announcement:$('fjAnnouncement').value,accentColor:$('fjAccentColor').value,showAnnouncement:$('fjShowAnnouncement').checked,showHeroStats:$('fjShowHeroStats').checked,showMarketCoverage:$('fjShowMarketCoverage').checked};await api('admin:settings:save',{settings});msg('fjPortalBuilderMessage','Portal settings berhasil dipublikasikan.');}catch(e){msg('fjPortalBuilderMessage',e.message,true)}});
$('fjType').addEventListener('change',load);$('fjRefresh').addEventListener('click',load);$('fjSearch').addEventListener('input',render);$('fjReset').addEventListener('click',clear);
$('fjItemForm').addEventListener('submit',async e=>{e.preventDefault();try{if(type()==='newsletterSubscribers')throw Error('Subscriber dikelola dengan hapus saja; data email tidak dapat diedit melalui form konten.');const item=makeItem();const r=await api('admin:save',{type:type(),item});msg('fjMessage','Tersimpan: '+r.id);clear();await load();}catch(e){msg('fjMessage',e.message,true)}});
$('fjRows').addEventListener('click',async e=>{const ed=e.target.closest('[data-fj-edit]'),del=e.target.closest('[data-fj-delete]');if(ed){const x=items.find(x=>x.id===ed.dataset.fjEdit);if(x)fill(x);}if(del){if(!confirm('Hapus record ini?'))return;try{await api('admin:delete',{type:type(),id:del.dataset.fjDelete});await load();msg('fjMessage','Record dihapus.');}catch(e){msg('fjMessage',e.message,true)}}});
$('fjImportMarkdown').addEventListener('click',async()=>{const f=$('fjMarkdownFile').files[0];if(!f){msg('fjImportStatus','Pilih file rekap_arenafunded_lengkap.md terlebih dahulu.',true);return;}const b=$('fjImportMarkdown');b.disabled=true;try{const source=await f.text();const records=parseMarkdown(source);const parsedRules=parseRules(source);let total=0;
if(records.length){for(let i=0;i<records.length;i+=400){const r=await api('admin:bulk',{type:'challenges',items:records.slice(i,i+400)});total+=r.count;msg('fjImportStatus','Import challenge: '+total+' / '+records.length);}
const firms=[...new Set(records.map(x=>x.firm))].map(name=>({name,firm:name,markets:[...new Set(records.filter(x=>x.firm===name).map(x=>x.market))].join(', '),challengeCount:records.filter(x=>x.firm===name).length,description:'Profil prop firm dari rekap challenge. Lengkapi legal entity, website, dan verifikasi melalui editor admin.',sourceDate:'2026-12-27',verificationStatus:'Needs official recheck',published:true,source:'rekap_arenafunded_lengkap.md'}));
for(let i=0;i<firms.length;i+=400)await api('admin:bulk',{type:'firms',items:firms.slice(i,i+400)});if(parsedRules.rules.length)await api('admin:bulk',{type:'rules',items:parsedRules.rules});if(parsedRules.red.length)await api('admin:bulk',{type:'redFlags',items:parsedRules.red});
$('fjType').value='challenges';await load();msg('fjImportStatus','Selesai: '+total+' challenge, '+firms.length+' profil firm, '+parsedRules.rules.length+' aturan firm, dan '+parsedRules.red.length+' catatan keamanan diimpor. Lengkapi sumber dan validasi sebelum mengklaim terverifikasi.');
}else{
const firms=[];const nameMatch=source.match(/## 2\. Daftar 26 prop firm\s*\n\n([^\n]+)/);if(nameMatch)nameMatch[1].split(',').map(x=>x.trim()).filter(Boolean).forEach(name=>firms.push({name,firm:name,description:'Profil dasar dari daftar ArenaFunded; lengkapi detail dan verifikasi sebelum publikasi.',source:'rekap_arenafunded.md',published:true}));
if(firms.length)await api('admin:bulk',{type:'firms',items:firms});
$('fjType').value='firms';await load();msg('fjImportStatus','Selesai: '+firms.length+' profil firm riset diimpor. Kode partner resmi tidak diambil dari file ini; kelola melalui Firestore config/partners.');
if(!firms.length)throw Error('Tidak menemukan daftar firm yang dikenali.');}}catch(e){msg('fjImportStatus',e.message,true)}finally{b.disabled=false;}});
$('fjExportJson').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(items,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='funded-journey-'+type()+'.json';a.click();URL.revokeObjectURL(a.href);});

load();loadPartnerSettings();loadPartnerSlots();
})();