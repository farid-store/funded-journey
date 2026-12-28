(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(action,payload={}){
 const r=await fetch('/api/prop-intel',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...payload})});
 const d=await r.json().catch(()=>({}));
 if(!r.ok||!d.ok)throw new Error(d.error||('HTTP '+r.status));
 return d;
}
const configs={
 'manage-verify':{
  mount:'moreManageVerify',type:'firms',title:'Firm Verification Manager',description:'Kelola pemeriksaan legal, regulator, website resmi, status Komdigi, bukti, dan tanggal verifikasi. Record ini juga dipakai oleh Firm Research.',
  fields:[
   ['name','Firm name','text',true],['country','Country / Jurisdiction','text'],['legalEntity','Legal entity','text'],['regulatoryStatus','Regulatory status','text'],['komdigiStatus','Indonesia / Komdigi status','text'],['verificationStatus','Verification label','text'],['website','Official website URL','url'],['source','Verification source','text'],['sourceUrl','Source / evidence URL','url'],['checkedAt','Date checked','date'],['securitySummary','Security / verification notes','textarea'],['description','Public firm description','textarea'],['redFlag','Risk note present','checkbox']
  ],
  columns:['name','country','verificationStatus','komdigiStatus','checkedAt']
 },
 'manage-rules':{
  mount:'moreManageRules',type:'rules',title:'Rules & Restrictions Manager',description:'Atur aturan per firm. Rules JSON dipakai oleh filter challenge dan detail aturan publik.',
  fields:[
   ['firm','Firm name','text',true],['verificationStatus','Research status','text'],['checkedAt','Date checked','date'],['source','Source','text'],['sourceUrl','Source URL','url'],['rules','Rules (JSON object)','json'],['description','Summary / public notes','textarea']
  ],columns:['firm','verificationStatus','checkedAt','source']
 },
 'manage-payouts':{
  mount:'moreManagePayouts',type:'payouts',title:'Payout Intelligence Manager',description:'Kelola frekuensi payout, metode, syarat, first payout, consistency rule, sumber, dan catatan tiap firm.',
  fields:[
   ['firm','Firm name','text',true],['title','Display title','text'],['verificationStatus','Research status','text'],['payoutFrequency','Payout frequency','text'],['firstPayout','First payout eligibility','text'],['payoutMethods','Payout methods','text'],['consistencyRule','Consistency rule','textarea'],['payoutTerms','Payout conditions / restrictions','textarea'],['source','Source','text'],['sourceUrl','Source URL','url'],['checkedAt','Date checked','date'],['description','Public payout summary','textarea']
  ],columns:['firm','title','payoutFrequency','verificationStatus','checkedAt']
 },
 'manage-risk':{
  mount:'moreManageRisk',type:'redFlags',title:'Risk Monitor Manager',description:'Catat red flags, tingkat risiko, bukti, sumber, dan status verifikasi. Bedakan laporan komunitas dengan fakta yang sudah dikonfirmasi.',
  fields:[
   ['firm','Firm name','text',true],['title','Risk note title','text',true],['severity','Severity (low / medium / high / critical)','select'],['category','Risk category','text'],['verificationStatus','Evidence status','text'],['evidenceType','Evidence type','text'],['source','Source','text'],['sourceUrl','Evidence / source URL','url'],['checkedAt','Date checked','date'],['description','Risk details','textarea']
  ],columns:['firm','title','severity','verificationStatus','checkedAt']
 },
 'manage-indonesia':{
  mount:'moreManageIndonesia',type:'blocked',title:'Indonesia Access Status Manager',description:'Kelola status akses Indonesia, domain, tanggal pemeriksaan, sumber resmi, serta catatan wilayah. Hindari klaim tanpa sumber.',
  fields:[
   ['firm','Firm name','text',true],['title','Display title','text'],['domain','Domain / website','text'],['status','Access status','select'],['category','Status category','text'],['jurisdiction','Jurisdiction','text'],['source','Official source','text'],['sourceUrl','Source URL','url'],['checkedAt','Date checked','date'],['description','Public status explanation','textarea']
  ],columns:['firm','domain','status','checkedAt','source']
 },
 'manage-news':{
  mount:'moreManageNews',type:'news',title:'News Manager',description:'Buat dan publikasikan berita atau pembaruan prop firm. Simpan sumber dan URL agar pembaca dapat memeriksa informasi.',
  fields:[
   ['title','Headline','text',true],['category','Category','text'],['source','Publisher / source','text'],['url','Article URL','url'],['publishedAt','Publication date','date'],['summary','Short summary','textarea'],['description','Full content / notes','textarea']
  ],columns:['title','category','source','publishedAt']
 },
 'manage-reviews':{
  mount:'moreManageReviews',type:'reviews',title:'Trader Reviews Manager',description:'Kelola ulasan trader dan transparansi buktinya. Tandai jelas apakah ulasan memiliki bukti atau belum diverifikasi.',
  fields:[
   ['title','Review title','text',true],['firm','Prop firm','text',true],['reviewer','Reviewer display name','text'],['rating','Rating / score','text'],['verificationStatus','Evidence / verification status','text'],['evidenceUrl','Evidence URL','url'],['source','Source','text'],['checkedAt','Date checked','date'],['summary','Review summary','textarea'],['description','Full review / notes','textarea']
  ],columns:['title','firm','rating','verificationStatus']
 },
 'manage-knowledge':{
  mount:'moreManageKnowledge',type:'articles',title:'Knowledge Center Manager',description:'Kelola panduan edukasi, topik, penulis, durasi baca, tautan referensi, dan status publikasi.',
  fields:[
   ['title','Article title','text',true],['category','Topic / category','text'],['author','Author','text'],['readingTime','Reading time','text'],['source','Reference source','text'],['url','Reference URL','url'],['summary','Short summary','textarea'],['description','Article body / notes','textarea']
  ],columns:['title','category','author','readingTime']
 },
 'manage-methodology':{
  mount:'moreManageMethodology',type:'methodology',title:'Methodology & Disclosure Manager',description:'Kelola setiap blok metodologi, proses verifikasi, affiliate disclosure, dan risk disclaimer. Perubahan akan tampil pada halaman publik.',
  fields:[
   ['title','Section heading','text',true],['category','Section / group','text'],['sortOrder','Display order','number'],['source','Reference / policy source','text'],['url','Reference URL','url'],['description','Published content','textarea',true]
  ],columns:['sortOrder','title','category','updatedAt']
 },
 'manage-newsletter':{
  mount:'moreManageNewsletter',type:'newsletterSubscribers',title:'Newsletter Subscribers',description:'Lihat pelanggan newsletter, kelola status langganan, ekspor daftar, dan hapus data subscriber bila diminta. Pengiriman kampanye email belum diaktifkan dari dashboard ini.',
  readOnly:true,columns:['email','status','consent','createdAt','updatedAt']
 }
};
const state={};
function fieldMarkup(prefix,field){
 const [key,label,type='text',required=false]=field, id=prefix+'-'+key, attr=required?' required':'';
 if(type==='checkbox')return '<label class="ad-field"><span><input type="checkbox" id="'+id+'"> '+esc(label)+'</span></label>';
 if(type==='textarea'||type==='json')return '<label class="ad-field full">'+esc(label)+(type==='json'?' · valid JSON':'')+'<textarea id="'+id+'" rows="'+(type==='json'?5:4)+'"'+attr+' placeholder="'+(type==='json'?'{"rule":"value"}':'')+'"></textarea></label>';
 if(type==='select')return '<label class="ad-field">'+esc(label)+'<select id="'+id+'"'+attr+'><option value="">Select…</option>'+((key==='severity'?['low','medium','high','critical']:['Under review','Accessible','Restricted','Blocked','Unknown']).map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join(''))+'</select></label>';
 return '<label class="ad-field">'+esc(label)+'<input id="'+id+'" type="'+(type==='url'?'url':type==='date'?'date':type==='number'?'number':'text')+'" maxlength="500"'+attr+'></label>';
}
function createMount(key,cfg){
 const host=$(cfg.mount);if(!host||host.dataset.ready==='1')return;
 host.dataset.ready='1';
 const prefix='mm-'+key,columns=cfg.columns;
 const editor=cfg.fields.map(f=>fieldMarkup(prefix,f)).join('');
 const editorCard=cfg.readOnly?'':'<details class="ad-editor-details" open><summary id="'+prefix+'-summary">ADD / EDIT RECORD</summary><form class="ad-form" id="'+prefix+'-form">'+editor+
 '<label class="ad-field"><span><input type="checkbox" id="'+prefix+'-published" checked> Published on public portal</span></label>'+
 '<div class="ad-field full"><div class="ad-actions"><button class="ad-btn" type="submit">SAVE / PUBLISH</button><button class="ad-btn secondary" type="button" data-mm-clear>CLEAR FORM</button></div><div class="ad-message" id="'+prefix+'-message"></div></div></form></details>';
 const exportLabel=cfg.type==='newsletterSubscribers'?'EXPORT CSV':'EXPORT JSON';
 host.innerHTML=
 '<div class="ad-card"><div class="ad-card-heading"><div><h2>'+esc(cfg.title)+'</h2><p class="ad-muted">'+esc(cfg.description)+'</p></div><div class="ad-actions"><button class="ad-btn secondary" type="button" data-mm-refresh>REFRESH</button><button class="ad-btn secondary" type="button" data-mm-export>'+exportLabel+'</button></div></div>'+editorCard+'</div>'+
 '<div class="ad-card"><div class="ad-toolbar"><div><h2 style="margin:0">Records</h2><span class="ad-muted" id="'+prefix+'-count">—</span></div><input id="'+prefix+'-search" placeholder="Search records…"></div><div class="ad-table-wrap"><table><thead><tr>'+columns.map(k=>'<th>'+esc(k.replace(/[A-Z]/g,'  const editor=cfg.fields.map(f=>fieldMarkup(prefix,f)).join('');
 host.innerHTML=
 '<div class="ad-card"><div class="ad-card-heading"><div><h2>'+esc(cfg.title)+'</h2><p class="ad-muted">'+esc(cfg.description)+'</p></div><div class="ad-actions"><button class="ad-btn secondary" type="button" data-mm-refresh>REFRESH</button><button class="ad-btn secondary" type="button" data-mm-export>EXPORT JSON</button></div></div>'+
 '<details class="ad-editor-details" open><summary id="'+prefix+'-summary">ADD / EDIT RECORD</summary><form class="ad-form" id="'+prefix+'-form">'+editor+
 '<label class="ad-field"><span><input type="checkbox" id="'+prefix+'-published" checked> Published on public portal</span></label>'+
 '<div class="ad-field full"><div class="ad-actions"><button class="ad-btn" type="submit">SAVE / PUBLISH</button><button class="ad-btn secondary" type="button" data-mm-clear>CLEAR FORM</button></div><div class="ad-message" id="'+prefix+'-message"></div></div></form></details></div>'+
 '<div class="ad-card"><div class="ad-toolbar"><div><h2 style="margin:0">Records</h2><span class="ad-muted" id="'+prefix+'-count">—</span></div><input id="'+prefix+'-search" placeholder="Search records…"></div><div class="ad-table-wrap"><table><thead><tr>'+columns.map(k=>'<th>'+esc(k.replace(/[A-Z]/g,' $&').toUpperCase())+'</th>').join('')+'<th>STATUS</th><th>UPDATED</th><th>ACTIONS</th></tr></thead><tbody id="'+prefix+'-rows"><tr><td class="ad-empty" colspan="'+(columns.length+3)+'">Memuat…</td></tr></tbody></table></div></div>';
 state[key]={prefix,items:[],editingId:null,loaded:false};
 const form=$(prefix+'-form');
 form.addEventListener('submit',e=>save(key,e));
 host.querySelector('[data-mm-clear]').addEventListener('click',()=>clear(key));
 host.querySelector('[data-mm-refresh]').addEventListener('click',()=>load(key));
 host.querySelector('[data-mm-export]').addEventListener('click',()=>exportRecords(key));
 $(prefix+'-search').addEventListener('input',()=>render(key));
 $(prefix+'-rows').addEventListener('click',e=>rowAction(key,e));').toUpperCase())+'</th>').join('')+'<th>STATUS</th><th>UPDATED</th><th>ACTIONS</th></tr></thead><tbody id="'+prefix+'-rows"><tr><td class="ad-empty" colspan="'+(columns.length+3)+'">Memuat…</td></tr></tbody></table></div></div>';
 state[key]={prefix,items:[],editingId:null,loaded:false};
 if(!cfg.readOnly){
  const form=$(prefix+'-form');form.addEventListener('submit',e=>save(key,e));
  host.querySelector('[data-mm-clear]').addEventListener('click',()=>clear(key));
 }
 host.querySelector('[data-mm-refresh]').addEventListener('click',()=>load(key));
 host.querySelector('[data-mm-export]').addEventListener('click',()=>exportRecords(key));
 $(prefix+'-search').addEventListener('input',()=>render(key));
 $(prefix+'-rows').addEventListener('click',e=>rowAction(key,e));
}
function showMessage(key,value,bad=false){
 const el=$(state[key].prefix+'-message');if(el){el.textContent=value||'';el.className='ad-message'+(bad?' error':'');}
}
function clear(key){
 const s=state[key],cfg=configs[key],form=$(s.prefix+'-form');
 form.reset();s.editingId=null;
 $(s.prefix+'-published').checked=true;
 form.querySelector('button[type="submit"]').textContent='SAVE / PUBLISH';
 $(s.prefix+'-summary').textContent='ADD / EDIT RECORD';
 showMessage(key,'');
}
function valueFor(field,value){
 if(field[2]==='json'&&value&&typeof value==='object')return JSON.stringify(value,null,2);
 if(field[2]==='checkbox')return !!value;
 if(field[2]==='date')return String(value||'').slice(0,10);
 return value==null?'':String(value);
}
function edit(key,id){
 const s=state[key],cfg=configs[key],item=s.items.find(x=>x.id===id);if(!item)return;
 s.editingId=id;
 cfg.fields.forEach(f=>{
  const el=$(s.prefix+'-'+f[0]);if(!el)return;
  if(f[2]==='checkbox')el.checked=!!item[f[0]];
  else el.value=valueFor(f,item[f[0]]);
 });
 $(s.prefix+'-published').checked=item.published!==false;
 $(s.prefix+'-summary').textContent='EDIT · '+(item.title||item.name||item.firm||item.id);
 $(s.prefix+'-form').querySelector('button[type="submit"]').textContent='UPDATE / PUBLISH';
 const details=$(s.prefix+'-summary').closest('details');if(details)details.open=true;
 $(s.prefix+'-form').scrollIntoView({behavior:'smooth',block:'start'});
}
function render(key){
 const s=state[key],cfg=configs[key],q=$(s.prefix+'-search').value.trim().toLowerCase();
 const items=s.items.filter(x=>!q||JSON.stringify(x).toLowerCase().includes(q));
 $(s.prefix+'-count').textContent=items.length+' records · '+s.items.filter(x=>x.published!==false).length+' published';
 $(s.prefix+'-rows').innerHTML=items.map(item=>{
  const cells=cfg.columns.map(col=>'<td>'+esc(item[col]&&typeof item[col]==='object'?JSON.stringify(item[col]):item[col]??'—')+'</td>').join('');
  const status=cfg.type==='newsletterSubscribers'?(item.status||'unknown'):(item.published===false?'DRAFT':'PUBLISHED');
  const statusClass=cfg.type==='newsletterSubscribers'?(item.status==='active'?'active':'paused'):(item.published===false?'paused':'active');
  return '<tr>'+cells+'<td><span class="ad-pill '+statusClass+'">'+esc(status)+'</span></td><td>'+esc(item.updatedAt||item.createdAt||'—')+'</td><td><div class="ad-actions">'+(cfg.readOnly?'':'<button class="ad-btn secondary" data-mm-edit="'+esc(item.id)+'">EDIT</button>')+(cfg.type==='newsletterSubscribers'?'<button class="ad-btn secondary" data-mm-status="'+esc(item.id)+'">'+(item.status==='active'?'UNSUBSCRIBE':'REACTIVATE')+'</button>':'<button class="ad-btn secondary" data-mm-toggle="'+esc(item.id)+'">'+(item.published===false?'PUBLISH':'HIDE')+'</button>')+'<button class="ad-btn danger" data-mm-delete="'+esc(item.id)+'">DELETE</button></div></td></tr>';
 }).join('')||'<tr><td colspan="'+(cfg.columns.length+3)+'" class="ad-empty">Belum ada record.</td></tr>';
}
async function load(key){
 const s=state[key],cfg=configs[key];if(!s)return;
 try{
  const result=await api('admin:list',{type:cfg.type});s.items=result.items||[];s.loaded=true;render(key);
 }catch(e){showMessage(key,e.message,true);}
}
async function save(key,e){
 e.preventDefault();const s=state[key],cfg=configs[key],item={id:s.editingId||undefined,published:$(s.prefix+'-published').checked};
 try{
  cfg.fields.forEach(f=>{
   const el=$(s.prefix+'-'+f[0]);if(!el)return;
   if(f[2]==='checkbox')item[f[0]]=el.checked;
   else if(f[2]==='json'){
    const raw=el.value.trim();item[f[0]]=raw?JSON.parse(raw):{};
    if(!item[f[0]]||Array.isArray(item[f[0]])||typeof item[f[0]]!=='object')throw new Error(cfg.title+': field '+f[0]+' harus berupa JSON object.');
   }else item[f[0]]=el.value.trim();
  });
  if(cfg.type==='firms'){item.name=item.name||item.firm;item.firm=item.firm||item.name;}
  if(cfg.type==='rules'||cfg.type==='payouts'||cfg.type==='redFlags'||cfg.type==='blocked')item.name=item.name||item.firm;
  const button=$(s.prefix+'-form').querySelector('button[type="submit"]');
  button.disabled=true;button.textContent='SAVING…';
  const result=await api('admin:save',{type:cfg.type,item});
  showMessage(key,'Saved: '+result.id);
  clear(key);await load(key);
 }catch(error){showMessage(key,error.message,true);}
 finally{const button=$(s.prefix+'-form').querySelector('button[type="submit"]');button.disabled=false;button.textContent=s.editingId?'UPDATE / PUBLISH':'SAVE / PUBLISH';}
}
async function rowAction(key,e){
 const s=state[key],cfg=configs[key],b=e.target.closest('button');if(!b)return;
 const id=b.dataset.mmEdit||b.dataset.mmDelete||b.dataset.mmToggle||b.dataset.mmStatus;
 if(b.dataset.mmEdit){edit(key,id);return;}
 if(b.dataset.mmDelete){
  const item=s.items.find(x=>x.id===id);
  if(!confirm('Hapus/arsipkan '+(item?.title||item?.name||item?.email||item?.firm||id)+'?'))return;
  try{await api('admin:delete',{type:cfg.type,id});await load(key);showMessage(key,'Record dihapus / diarsipkan.');}catch(error){showMessage(key,error.message,true);}
  return;
 }
 if(b.dataset.mmToggle){
  const item=s.items.find(x=>x.id===id);if(!item)return;
  try{await api('admin:save',{type:cfg.type,item:{...item,published:item.published===false}});await load(key);}catch(error){showMessage(key,error.message,true);}
  return;
 }
 if(b.dataset.mmStatus){
  const item=s.items.find(x=>x.id===id);if(!item)return;
  const status=item.status==='active'?'unsubscribed':'active';
  try{await api('admin:newsletter-update',{id,status});await load(key);showMessage(key,'Subscriber status: '+status);}catch(error){showMessage(key,error.message,true);}
 }
}
function exportRecords(key){
 const cfg=configs[key],items=state[key].items;
 const csvCell=value=>'"'+String(value??'').replace(/"/g,'""')+'"';
 const csv=cfg.type==='newsletterSubscribers';
 const body=csv?['email,status,consent,createdAt,updatedAt',...items.map(x=>[x.email,x.status,x.consent,x.createdAt,x.updatedAt].map(csvCell).join(','))].join('\r\n'):JSON.stringify(items,null,2);
 const blob=new Blob([body],{type:csv?'text/csv;charset=utf-8':'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='funded-journey-'+cfg.type+(csv?'.csv':'.json');a.click();URL.revokeObjectURL(url);
}
function boot(){
 Object.entries(configs).forEach(([key,cfg])=>createMount(key,cfg));
 window.addEventListener('gbc-admin-section',e=>{if(configs[e.detail])load(e.detail);});
 // Load active tab on initial page if navigation restores it later.
 const active=document.querySelector('.ad-section.active')?.dataset.section;
 if(configs[active])load(active);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();