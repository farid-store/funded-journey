'use strict';
const crypto = require('crypto');
const admin = require('firebase-admin');
const OWNER_KEY = String(process.env.PARTNERS_ADMIN_KEY || '').trim();
const TYPES = ['firms','challenges','partners','promos','bestSeller','articles','news','reviews','rules','payouts','redFlags','blocked','methodology'];
const ADMIN_TYPES = TYPES.concat(['newsletterSubscribers']);
const SEED = require('../data/prop-intel-seed.json');
const DEFAULT_METHODOLOGY = [
 {id:'methodology-data-checks',title:'Data & verification',category:'RESEARCH METHOD',sortOrder:1,description:'Setiap record harus menyertakan sumber dan tanggal pemeriksaan. Data yang belum diverifikasi tidak boleh diberi label verified. Harga dan aturan dapat berubah; konfirmasi langsung pada halaman resmi firm sebelum membeli.',published:true,source:'Funded Journey editorial policy'},
 {id:'methodology-affiliate',title:'Affiliate disclosure',category:'DISCLOSURE',sortOrder:2,description:'Funded Journey dapat menerima komisi dari tautan partner. Status partner tidak boleh memengaruhi angka aturan, penilaian risiko, atau urutan perbandingan. Pengungkapan afiliasi harus ditampilkan dekat tombol terkait.',published:true,source:'Funded Journey editorial policy'},
 {id:'methodology-risk',title:'Important notice',category:'RISK DISCLOSURE',sortOrder:3,description:'Funded Journey bukan prop firm, broker, maupun penasihat keuangan. Challenge fee berisiko hilang seluruhnya. Informasi yang ditampilkan bersifat riset dan bukan rekomendasi pembelian.',published:true,source:'Funded Journey editorial policy'}
];
function fail(message,status=400){const e=new Error(message);e.status=status;throw e;}
function services(){
 if(!admin.apps.length){const raw=process.env.FIREBASE_SERVICE_ACCOUNT;if(!raw)fail('FIREBASE_SERVICE_ACCOUNT belum dikonfigurasi.',503);let a;try{a=JSON.parse(raw)}catch(_){fail('Service account tidak valid.',503)}admin.initializeApp({credential:admin.credential.cert(a)});}
 return admin.firestore();
}
function cookies(req){const out={};String(req.headers.cookie||'').split(';').forEach(p=>{const i=p.indexOf('=');if(i>0)out[p.slice(0,i).trim()]=decodeURIComponent(p.slice(i+1).trim())});return out;}
function same(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&x.length>0&&crypto.timingSafeEqual(x,y);}
function owner(req){if(!OWNER_KEY)fail('PARTNERS_ADMIN_KEY belum dikonfigurasi.',503);const t=cookies(req).gbc_admin_session||'';const p=t.split('.');if(p.length!==2)fail('Sesi admin tidak valid.',401);const sig=crypto.createHmac('sha256',OWNER_KEY+':admin').update(p[0]).digest('hex');if(!same(sig,p[1]))fail('Sesi admin tidak valid.',401);let data;try{data=JSON.parse(Buffer.from(p[0].replace(/-/g,'+').replace(/_/g,'/'),'base64').toString())}catch(_){fail('Sesi admin tidak valid.',401)}if(!data||data.role!=='owner'||data.exp<=Math.floor(Date.now()/1000))fail('Sesi admin kedaluwarsa.',401);}
function slug(v){return String(v||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,90)||crypto.randomBytes(6).toString('hex');}
function clean(v,n=5000){return String(v??'').trim().slice(0,n);}
function safeItem(type,item){const x={...item};delete x.id;delete x.createdAt;x.updatedAt=new Date().toISOString();x.type=type;x.deleted=false;if(x.published===undefined)x.published=true;return x;}
async function list(db,type,adminMode=false){const base=Array.isArray(SEED[type])?SEED[type]:(type==='methodology'?DEFAULT_METHODOLOGY:[]);const merged=new Map(base.map(x=>[x.id||slug([x.firm,x.market,x.program,x.account,x.name,x.code].filter(Boolean).join('-')),{...x,id:x.id||slug([x.firm,x.market,x.program,x.account,x.name,x.code].filter(Boolean).join('-'))}]));const snap=await db.collection('fj_'+type).limit(type==='challenges'?1200:2500).get();for(const d of snap.docs){const data=d.data()||{};if(data.deleted===true)merged.delete(d.id);else merged.set(d.id,{id:d.id,...data});}return [...merged.values()].filter(x=>adminMode||x.published!==false);}
function normalizeFirmName(value){
 return String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'').replace(/(futures|perps|perpetuals?|cryptospot|spot)$/,'').trim();
}
async function partnerSource(db,challengeRecords){
 const snap=await db.collection('config').doc('partners').get(),raw=snap.exists?(snap.data()||{}):{},slots=Array.isArray(raw.slots)?raw.slots:[];
 const partners=slots.filter(x=>x&&x.active!==false&&x.name&&x.url).map(x=>({id:clean(x.id,64),group:x.group==='broker'?'broker':'prop',name:clean(x.name,80),aliases:Array.isArray(x.aliases)?x.aliases.map(v=>clean(v,80)).filter(Boolean):[],url:clean(x.url,600),tagline:clean(x.tagline,160),code:clean(x.code,40),logo:clean(x.logo,500)}));
 const partnerChallenges=[];
 for(const partner of partners.filter(x=>x.group==='prop')){
  const names=new Set([partner.name,...partner.aliases].map(normalizeFirmName).filter(Boolean));
  for(const challenge of (Array.isArray(challengeRecords)?challengeRecords:[])){
   const sourceName=challenge.firm||challenge.name||challenge.company||'';
   if(!names.has(normalizeFirmName(sourceName)))continue;
   partnerChallenges.push({...challenge,partnerId:partner.id,partnerName:partner.name,partnerUrl:partner.url,partnerCode:partner.code||''});
  }
 }
 const promos=partners.filter(x=>x.code).map(x=>({id:'partner-code-'+x.id,firm:x.name,name:x.name,code:x.code,url:x.url,affiliateUrl:x.url,discount:x.tagline||'',description:x.tagline||'Kode resmi dari partner Golden Break Capital.',partnerId:x.id,source:'Firestore config/partners',published:true}));
 const settingSnap=await db.collection('fj_settings').doc('portal').get(),settings=settingSnap.exists?(settingSnap.data()||{}):{};
 return {partners,partnerChallenges,promos,settings:{showPartnerOnlyToggle:settings.showPartnerOnlyToggle!==false,brandName:clean(settings.brandName||'FUNDED JOURNEY',60),heroEyebrow:clean(settings.heroEyebrow||'INDEPENDENT PROP FIRM RESEARCH · INDONESIA',100),heroTitle:clean(settings.heroTitle||'Find the right challenge.',120),heroSubtitle:clean(settings.heroSubtitle||'Platform riset prop firm untuk trader Indonesia. Cari challenge lintas pasar, bandingkan aturan dan biaya, temukan kode partner, serta periksa informasi risiko — tanpa perlu login.',500),announcement:clean(settings.announcement||'',240),accentColor:/^#[0-9a-fA-F]{6}$/.test(settings.accentColor||'')?settings.accentColor:'#d9b674',showHeroStats:settings.showHeroStats!==false,showMarketCoverage:settings.showMarketCoverage!==false,showAnnouncement:settings.showAnnouncement===true}};
}
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');
 if(req.method==='OPTIONS')return res.status(204).end();
 if(req.method!=='GET'&&req.method!=='POST')return res.status(405).json({ok:false,error:'Method tidak diizinkan.'});
 const origin=req.headers.origin;if(origin){const host=String(req.headers['x-forwarded-host']||req.headers.host||'').split(',')[0].trim();try{if(new URL(origin).host!==host)return res.status(403).json({ok:false,error:'Origin tidak diizinkan.'})}catch(_){return res.status(403).json({ok:false,error:'Origin tidak diizinkan.'})}}
 try{
  const db=services();let body=req.method==='GET'?{action:String(req.query.action||'public')}:req.body;if(typeof body==='string'){try{body=JSON.parse(body)}catch(_){body={}}}body=body||{};const action=String(body.action||'public');
  if(action==='newsletter:subscribe'){
   const email=clean(body.email,180).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||body.consent!==true)fail('Email valid dan persetujuan newsletter wajib diisi.');
   const id=crypto.createHash('sha256').update(email).digest('hex');const ref=db.collection('fj_newsletterSubscribers').doc(id);const snap=await ref.get();const now=new Date().toISOString();await ref.set({email,consent:true,status:'active',createdAt:snap.exists?(snap.data()||{}).createdAt||now:now,updatedAt:now},{merge:true});return res.status(200).json({ok:true,message:'Berhasil berlangganan newsletter.'});
  }
  if(action==='brand'){
   const snap=await db.collection('fj_settings').doc('portal').get(),v=snap.exists?(snap.data()||{}):{};
   return res.status(200).json({ok:true,settings:{brandName:clean(v.brandName||'',60),accentColor:clean(v.accentColor||'',7)}});
  }
  if(action==='public'){
   const types=await Promise.all(TYPES.map(t=>list(db,t,false)));const data={};TYPES.forEach((t,i)=>data[t]=types[i]);
   const owned=await partnerSource(db,data.challenges);
   data.partners=owned.partners;data.partnerChallenges=owned.partnerChallenges;data.promos=owned.promos;data.portalSettings=owned.settings;
   // Public firm research is a partner-only directory. Seed JSON/Markdown supplies details, never membership.
   const partnerNames=new Set(owned.partners.filter(p=>p.group==='prop').flatMap(p=>[p.name,...(p.aliases||[])]).map(v=>String(v||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'').replace(/(futures|perps|perpetuals?|cryptospot|spot)$/,'').trim()).filter(Boolean));
   const isPartnerFirm=x=>partnerNames.has(String(x.firm||x.name||x.company||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'').replace(/(futures|perps|perpetuals?|cryptospot|spot)$/,'').trim());
   data.firms=data.firms.filter(isPartnerFirm);
   for(const key of ['rules','payouts','redFlags','blocked'])data[key]=data[key].filter(isPartnerFirm);
   data.challenges=owned.partnerChallenges;
   data.bestSeller=(data.bestSeller||[]).filter(x=>x.sourceType!=='partner'||owned.partners.some(p=>p.id===x.sourceId));
   return res.status(200).json({ok:true,data,updatedAt:new Date().toISOString(),counts:{firms:data.firms.length,challenges:data.challenges.length,partnerChallenges:data.partnerChallenges.length,partners:data.partners.length,promos:data.promos.length}});
  }
  owner(req);
  if(action==='admin:partners:list'){
   const snap=await db.collection('config').doc('partners').get();
   const slots=snap.exists&&Array.isArray((snap.data()||{}).slots)?snap.data().slots:[];
   return res.status(200).json({ok:true,items:slots.filter(x=>x&&x.active!==false&&x.group==='prop'&&x.name&&x.url).map(x=>({id:clean(x.id,64),name:clean(x.name,80),group:'prop'}))});
  }
  if(action==='admin:partners:get'){
   const snap=await db.collection('config').doc('partners').get(),v=snap.exists?(snap.data()||{}):{};
   return res.status(200).json({ok:true,partners:{note:clean(v.note||'',400),slots:Array.isArray(v.slots)?v.slots:[]}});
  }
  if(action==='admin:partners:save'){
   const input=body.partners||{},incoming=Array.isArray(input.slots)?input.slots:[];
   if(incoming.length>200)fail('Maksimal 200 partner dalam satu daftar.');
   const snap=await db.collection('config').doc('partners').get(),current=snap.exists?(snap.data()||{}):{};
   const saved=Array.isArray(current.slots)?current.slots:[];
   const byId=new Map(saved.filter(x=>x&&x.id).map(x=>[String(x.id),{...x}]));
   for(const item of incoming){
    const id=clean(item.id,64),group=item.group==='broker'?'broker':item.group==='prop'?'prop':'';
    if(!group||!/^(broker|prop)(?:[1-9]\d{0,5}|-[a-z0-9-]{3,48})$/.test(id)||!id.startsWith(group))fail('ID atau kategori partner tidak valid.');
    const value={id,group,name:clean(item.name,80),url:clean(item.url,600),tagline:clean(item.tagline,160),code:clean(item.code,40),logo:clean(item.logo,500),aliases:Array.isArray(item.aliases)?item.aliases.slice(0,20).map(v=>clean(v,80)).filter(Boolean):[],active:item.active!==false};
    if(value.url&&!/^https?:\/\//i.test(value.url))fail('URL partner harus http:// atau https://.');
    byId.set(id,{...(byId.get(id)||{}),...value});
   }
   const slots=[...byId.values()];
   if(slots.length>200)fail('Daftar partner melebihi batas 200 item.');
   await db.collection('config').doc('partners').set({...current,note:clean(input.note,400),slots,updatedAt:new Date().toISOString(),updatedBy:'owner'},{merge:true});
   return res.status(200).json({ok:true,partners:{note:clean(input.note,400),slots}});
  }

  if(action==='admin:settings:get'){const snap=await db.collection('fj_settings').doc('portal').get();const v=snap.exists?(snap.data()||{}):{};return res.status(200).json({ok:true,settings:{showPartnerOnlyToggle:v.showPartnerOnlyToggle!==false,brandName:clean(v.brandName||'FUNDED JOURNEY',60),heroEyebrow:clean(v.heroEyebrow||'INDEPENDENT PROP FIRM RESEARCH · INDONESIA',100),heroTitle:clean(v.heroTitle||'Find the right challenge.',120),heroSubtitle:clean(v.heroSubtitle||'Platform riset prop firm untuk trader Indonesia. Cari challenge lintas pasar, bandingkan aturan dan biaya, temukan kode partner, serta periksa informasi risiko — tanpa perlu login.',500),announcement:clean(v.announcement||'',240),accentColor:/^#[0-9a-fA-F]{6}$/.test(v.accentColor||'')?v.accentColor:'#d9b674',showHeroStats:v.showHeroStats!==false,showMarketCoverage:v.showMarketCoverage!==false,showAnnouncement:v.showAnnouncement===true}});}
  if(action==='admin:settings:save'){
   const input=body.settings||{},ref=db.collection('fj_settings').doc('portal'),snap=await ref.get(),current=snap.exists?(snap.data()||{}):{};
   const pick=(key,fallback,max)=>clean(Object.prototype.hasOwnProperty.call(input,key)?input[key]:(current[key]!==undefined?current[key]:fallback),max);
   const colorCandidate=Object.prototype.hasOwnProperty.call(input,'accentColor')?input.accentColor:current.accentColor;
   const settings={
    showPartnerOnlyToggle:typeof input.showPartnerOnlyToggle==='boolean'?input.showPartnerOnlyToggle:current.showPartnerOnlyToggle!==false,
    brandName:pick('brandName','FUNDED JOURNEY',60),
    heroEyebrow:pick('heroEyebrow','INDEPENDENT PROP FIRM RESEARCH · INDONESIA',100),
    heroTitle:pick('heroTitle','Find the right challenge.',120),
    heroSubtitle:pick('heroSubtitle','Platform riset prop firm untuk trader Indonesia. Cari challenge lintas pasar, bandingkan aturan dan biaya, temukan kode partner, serta periksa informasi risiko — tanpa perlu login.',500),
    announcement:pick('announcement','',240),
    accentColor:/^#[0-9a-fA-F]{6}$/.test(String(colorCandidate||''))?String(colorCandidate):(/^#[0-9a-fA-F]{6}$/.test(current.accentColor||'')?current.accentColor:'#d9b674'),
    showHeroStats:typeof input.showHeroStats==='boolean'?input.showHeroStats:current.showHeroStats!==false,
    showMarketCoverage:typeof input.showMarketCoverage==='boolean'?input.showMarketCoverage:current.showMarketCoverage!==false,
    showAnnouncement:typeof input.showAnnouncement==='boolean'?input.showAnnouncement:current.showAnnouncement===true,
    updatedAt:new Date().toISOString()
   };
   await ref.set(settings,{merge:true});
   return res.status(200).json({ok:true,settings});
  }
  if(action==='admin:newsletter-update'){
   const id=String(body.id||''),status=String(body.status||'');
   if(!/^[a-f0-9]{64}$/.test(id)||!['active','unsubscribed'].includes(status))fail('Subscriber atau status tidak valid.');
   const ref=db.collection('fj_newsletterSubscribers').doc(id),snap=await ref.get();
   if(!snap.exists)fail('Subscriber tidak ditemukan.',404);
   await ref.set({status,updatedAt:new Date().toISOString(),updatedBy:'owner'},{merge:true});
   return res.status(200).json({ok:true,id,status});
  }
  if(action==='admin:list'){
   const type=String(body.type||'');if(!ADMIN_TYPES.includes(type))fail('Tipe data tidak valid.');
   if(type==='newsletterSubscribers'){const snap=await db.collection('fj_newsletterSubscribers').orderBy('createdAt','desc').limit(2000).get();return res.status(200).json({ok:true,items:snap.docs.map(d=>({id:d.id,...d.data()}))});}
   return res.status(200).json({ok:true,items:await list(db,type,true)});
  }
  if(action==='admin:save'){
   const type=String(body.type||'');if(!TYPES.includes(type))fail('Tipe data tidak valid.');
   const item=body.item||{};const id=slug(item.id||[item.firm||item.name||item.title,item.market,item.program,item.account,item.code].filter(Boolean).join('-'));
   const value=safeItem(type,item);value.name=clean(value.name||value.program||value.title||value.firm,180);
   await db.collection('fj_'+type).doc(id).set(value,{merge:true});
   return res.status(200).json({ok:true,id,item:{id,...value}});
  }
  if(action==='admin:delete'){
   const type=String(body.type||''),id=String(body.id||'');if(!ADMIN_TYPES.includes(type)||!id||id.includes('/'))fail('Data tidak valid.');
   if(type==='newsletterSubscribers')await db.collection('fj_newsletterSubscribers').doc(id).delete();else await db.collection('fj_'+type).doc(id).set({deleted:true,published:false,updatedAt:new Date().toISOString()},{merge:true});return res.status(200).json({ok:true,id});
  }
  if(action==='admin:bulk'){
   const type=String(body.type||''),items=Array.isArray(body.items)?body.items:[];if(!TYPES.includes(type)||!items.length||items.length>400)fail('Import harus berisi 1–400 item per batch.');
   const batch=db.batch();let count=0;
   for(const item of items){const id=slug(item.id||[item.firm||item.name||item.title,item.market,item.program,item.account,item.code].filter(Boolean).join('-'));const value=safeItem(type,item);value.importedAt=new Date().toISOString();batch.set(db.collection('fj_'+type).doc(id),value,{merge:true});count++;}
   await batch.commit();return res.status(200).json({ok:true,count});
  }
  fail('Aksi tidak dikenal.',404);
 }catch(e){return res.status(e.status||500).json({ok:false,error:e.message||'Server error.'});}
};
