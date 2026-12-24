
/* ===================== BACKTEST LAB ===================== */
(function(){
'use strict';
const root=document.getElementById('view-backtest'); if(!root) return;
const $=id=>document.getElementById(id);
const TFS=[['M1',60],['M5',300],['M15',900],['M30',1800],['H1',3600],['H4',14400],['D1',86400]];
const BIN_TF={'1m':60,'5m':300,'15m':900,'30m':1800,'1h':3600,'4h':14400,'1d':86400};
const LS_CFG='ffx_bt_cfg', LS_MG='ffx_marginrule', LS_IND='ffx_bt_ind';
const DEF={balance:10000,contract:100,leverage:100,spread:0.3,comm:0,prop:true,marginPct:80,marginBase:'balance',buffer:10,maxFL:1,flBuffer:0.5,slGrace:30,daily:5,overall:10,overallMode:'static',ddBasis:'equity',target:8,consistencyPct:40,block:true,stop:true,risk:1,autoBr:false,autoSL:0,magnet:false};

function loadCfg(){
  let c=Object.assign({},DEF), saved=null;
  try{ saved=JSON.parse(localStorage.getItem(LS_CFG)||'null'); }catch(e){}
  if(saved) Object.assign(c,saved);
  else { try{ const m=JSON.parse(localStorage.getItem(LS_MG)||'null'); if(m){ if(+m.pct>0)c.marginPct=+m.pct; if(m.base==='equity')c.marginBase='equity'; if(m.buffer!==undefined&&m.buffer!=='')c.buffer=+m.buffer; } }catch(e){} }
  return c;
}
let cfg=loadCfg();
const saveCfg=()=>{ try{ localStorage.setItem(LS_CFG,JSON.stringify(cfg)); }catch(e){} };

const S={ B:null,n:0,baseSec:0,name:'',dec:2,i:0,start:0,playing:false,raf:0,last:0,acc:0,speed:10,tf:0,tfCache:{},
  view:{n:110,off:0,yShift:0,yZoom:1},hover:null,hoverLine:null,cur:null,menu:null,touch:false,full:false,pick:null,
  drawTool:'cursor',drawings:[],drawDraft:null,selDraw:null,dragId:1,magnet:false,ind:{},
  sel:null,rrPreset:'1',hits:[],lines:[],
  pos:[],pend:[],closed:[],balance:0,initial:0,nextId:1,
  eq:[],eqStride:1,peak:0,maxDD:0,maxDDpct:0,dayKey:'',dayStartEq:0,breach:null,violations:[],vioKeys:{},targetHit:false,
  sig:{pos:'',closed:-1},dirty:true,saveT:0 };
try{S.touch=!!(window.matchMedia&&matchMedia('(pointer:coarse)').matches);}catch(e){}
try{S.ind=JSON.parse(localStorage.getItem(LS_IND)||'{}')||{};}catch(e){S.ind={};}
S.magnet=!!cfg.magnet;
// In-memory rollback checkpoints: rewind restores positions, pending orders, closed trades,
// equity and rule state instead of merely moving the visible candle backward.
const rewindStack=[];const REWIND_LIMIT=1200;
window.__BT={state:S};
if(!CanvasRenderingContext2D.prototype.roundRect){CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,r){r=Array.isArray(r)?r:[r,r,r,r];while(r.length<4)r.push(r[r.length-1]);const[a,b,c,d]=r.map(v=>Math.max(0,Math.min(v||0,Math.min(w,h)/2)));this.moveTo(x+a,y);this.lineTo(x+w-b,y);this.arcTo(x+w,y,x+w,y+b,b);this.lineTo(x+w,y+h-c);this.arcTo(x+w,y+h,x+w-c,y+h,c);this.lineTo(x+d,y+h);this.arcTo(x,y+h,x,y+h-d,d);this.lineTo(x,y+a);this.arcTo(x,y,x+a,y,a);this.closePath();return this;};}

/* ---------- util ---------- */
const nz=v=>{const x=parseFloat(String(v??'').replace(',','.'));return Number.isFinite(x)?x:0;};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fm=(v,s)=>{v=+v||0;const a=Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});return (v<0?'−$':(s&&v>0?'+$':'$'))+a;};
const fp=v=>(+v).toFixed(S.dec);
const pc=(v,s)=>{v=+v||0;return (v<0?'−':(s&&v>0?'+':''))+Math.abs(v).toFixed(2)+'%';};
const f2=v=>(+v||0).toFixed(2);
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const MON=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const p2=n=>String(n).padStart(2,'0');
function fdt(sec,short){const d=new Date(sec*1000);return short?`${p2(d.getUTCDate())} ${MON[d.getUTCMonth()]} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`:`${p2(d.getUTCDate())} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;}
const tfName=s=>{const f=TFS.find(x=>x[1]===s);return f?f[0]:(s%86400===0?'D'+s/86400:s%3600===0?'H'+s/3600:'M'+s/60);};
let msgT=0;
function msg(t,kind){const e=$('btMsg');if(!e)return;e.textContent=t;e.className='bt-msg btx-msg'+(kind?' '+kind:'');clearTimeout(msgT);if(t)msgT=setTimeout(()=>{e.textContent='';e.className='bt-msg btx-msg';},kind==='err'?7000:4500);}
function pal(){const cs=getComputedStyle(document.documentElement),g=(n,d)=>(cs.getPropertyValue(n)||'').trim()||d;
  return {up:g('--green','#3dcf94'),dn:g('--red','#ef6270'),text:g('--text','#eef1f6'),mut:g('--muted','#a3adbf'),faint:g('--faint','#6f7a8e'),line:'rgba(128,140,165,.16)',gold:g('--gold','#d9b068'),blue:g('--blue','#6fa3ff')||'#6fa3ff',bg:g('--bg0','#080a0f'),amber:g('--amber','#ffb02e')};}

/* ---------- parsing CSV ---------- */
function parseTS(d,t){
  let s=(t?(d+' '+t):d).trim();
  if(/^\d{9,13}(\.\d+)?$/.test(s)){const x=parseFloat(s);return x>1e12?Math.floor(x/1000):Math.floor(x);}
  let m=s.match(/^(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if(m)return Date.UTC(+m[1],+m[2]-1,+m[3],+(m[4]||0),+(m[5]||0),+(m[6]||0))/1000;
  m=s.match(/^(\d{1,2})[.\-\/](\d{1,2})[.\-\/](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if(m)return Date.UTC(+m[3],+m[2]-1,+m[1],+(m[4]||0),+(m[5]||0),+(m[6]||0))/1000;
  const x=Date.parse(s);return Number.isNaN(x)?NaN:Math.floor(x/1000);
}
function parseCSV(text,minRows=50){
  const lines=text.replace(/\r/g,'').split('\n').filter(x=>x.trim());
  if(lines.length<3)throw new Error('File terlalu pendek atau kosong.');
  const delim=['\t',';',','].find(d=>lines[0].includes(d))||',';
  const split=l=>l.split(delim).map(s=>s.trim().replace(/^"|"$/g,''));
  let idx={d:-1,t:-1,o:-1,h:-1,l:-1,c:-1}, start=0;
  const head=split(lines[0]).map(x=>x.toLowerCase().replace(/[<>"]/g,'').trim());
  if(/open|high|low|close|date|time/.test(lines[0].toLowerCase())&&head.some(x=>/^(open|o)$/.test(x))){
    start=1;
    head.forEach((h,i)=>{
      if(/^(date)$/.test(h)&&idx.d<0)idx.d=i;
      else if(/^(time|datetime|timestamp|gmt time|local time|date\/time|time \(utc\))$/.test(h)){ if(idx.d<0)idx.d=i; else if(idx.t<0)idx.t=i; }
      else if(/^(open|o)$/.test(h))idx.o=i; else if(/^(high|h)$/.test(h))idx.h=i; else if(/^(low|l)$/.test(h))idx.l=i; else if(/^(close|c|last)$/.test(h))idx.c=i;
    });
    if(idx.d<0)idx.d=0;
  } else {
    const r=split(lines[0]);
    if(!Number.isNaN(parseTS(r[0],r[1]))&&r[2]!==undefined&&!Number.isNaN(parseFloat(r[2]))&&/[.\-\/:]/.test(r[1]||'')){ idx={d:0,t:1,o:2,h:3,l:4,c:5}; }
    else idx={d:0,t:-1,o:1,h:2,l:3,c:4};
  }
  if(idx.o<0||idx.h<0||idx.l<0||idx.c<0)throw new Error('Kolom open/high/low/close tidak ditemukan di header CSV.');
  const rows=[];
  for(let i=start;i<lines.length;i++){
    const r=split(lines[i]);
    const ts=parseTS(r[idx.d]||'',idx.t>=0?r[idx.t]:'');
    const o=nz(r[idx.o]),h=nz(r[idx.h]),l=nz(r[idx.l]),c=nz(r[idx.c]);
    if(Number.isNaN(ts)||!(o>0&&h>0&&l>0&&c>0)||h<l-1e-9)continue;
    rows.push([ts,o,Math.max(h,o,c),Math.min(l,o,c),c]);
  }
  return finalizeRows(rows,minRows);
}
function finalizeRows(rows,minRows=50){
  rows.sort((a,b)=>a[0]-b[0]);
  const u=[];for(const r of rows){if(!u.length||r[0]>u[u.length-1][0])u.push(r);}
  if(u.length<minRows)throw new Error('Data valid kurang dari '+minRows+' candle ('+u.length+').');
  const n=u.length,B={t:new Float64Array(n),o:new Float64Array(n),h:new Float64Array(n),l:new Float64Array(n),c:new Float64Array(n)};
  u.forEach((r,i)=>{B.t[i]=r[0];B.o[i]=r[1];B.h[i]=r[2];B.l[i]=r[3];B.c[i]=r[4];});
  const diffs=[];for(let i=1;i<Math.min(n,400);i++)diffs.push(B.t[i]-B.t[i-1]);
  diffs.sort((a,b)=>a-b);
  const baseSec=diffs[Math.floor(diffs.length*0.3)]||60;
  let dec=0;for(let i=0;i<Math.min(n,80);i++){const s=String(B.c[i]);const k=s.indexOf('.');if(k>=0)dec=Math.max(dec,s.length-k-1);}
  return {B,n,baseSec,dec:cl(dec,0,5)};
}

/* ---------- Binance ---------- */
async function fetchKlines(sym,interval,limit,endMs){
  const hosts=['https://api.binance.com','https://data-api.binance.vision'];
  const chunks=[];let end=endMs||Date.now(),got=0,lastErr=null;
  while(got<limit){
    const need=Math.min(1000,limit-got);let arr=null;
    for(const h of hosts){
      try{const r=await fetch(`${h}/api/v3/klines?symbol=${sym}&interval=${interval}&limit=${need}&endTime=${end}`);if(!r.ok)throw new Error('HTTP '+r.status);arr=await r.json();break;}catch(e){lastErr=e;}
    }
    if(!arr)throw new Error('Gagal mengambil data Binance'+(lastErr?' ('+lastErr.message+')':'')+'. Jaringan atau wilayah mungkin memblokir akses; gunakan file CSV.');
    if(!arr.length)break;
    chunks.unshift(arr);got+=arr.length;end=arr[0][0]-1;
    if(arr.length<need)break;
  }
  const rows=[];chunks.forEach(a=>a.forEach(k=>rows.push([Math.floor(k[0]/1000),+k[1],+k[2],+k[3],+k[4]])));
  return finalizeRows(rows);
}

/* ---------- timeframe ---------- */
function tfData(){
  const sec=S.tf||S.baseSec;
  if(S.tfCache[sec])return S.tfCache[sec];
  const B=S.B,n=S.n,t=[],o=[],h=[],l=[],c=[],s=[],bidx=new Int32Array(n);
  let cur=-1,key=-1;
  for(let i=0;i<n;i++){
    const k=Math.floor(B.t[i]/sec)*sec;
    if(k!==key){key=k;cur++;t.push(sec===S.baseSec?B.t[i]:k);o.push(B.o[i]);h.push(B.h[i]);l.push(B.l[i]);c.push(B.c[i]);s.push(i);}
    else{if(B.h[i]>h[cur])h[cur]=B.h[i];if(B.l[i]<l[cur])l[cur]=B.l[i];c[cur]=B.c[i];}
    bidx[i]=cur;
  }
  return S.tfCache[sec]={sec,t,o,h,l,c,s,bidx};

}
function getBar(T,k,out){
  if(k===T.bidx[S.i]){ // bar berjalan: gabungkan hanya sampai kursor (tanpa melihat masa depan)
    let hh=-Infinity,ll=Infinity;for(let j=T.s[k];j<=S.i;j++){if(S.B.h[j]>hh)hh=S.B.h[j];if(S.B.l[j]<ll)ll=S.B.l[j];}
    out[0]=T.t[k];out[1]=T.o[k];out[2]=hh;out[3]=ll;out[4]=S.B.c[S.i];
  } else {out[0]=T.t[k];out[1]=T.o[k];out[2]=T.h[k];out[3]=T.l[k];out[4]=T.c[k];}
  return out;
}
const toLocal=sec=>{const d=new Date(sec*1000);return `${d.getUTCFullYear()}-${p2(d.getUTCMonth()+1)}-${p2(d.getUTCDate())}T${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;};

/* ---------- engine ---------- */
const sp=()=>nz(cfg.spread);
const px=(k)=>S.B.c[k==null?S.i:k];
const tick=()=>Math.pow(10,-Math.max(0,S.dec));
const epsP=()=>Math.max(tick()/2,1e-9);
const band=()=>Math.max(sp()*1.2,tick()*2);          // zona "terlalu dekat market" untuk pending
const rp=v=>+(+v).toFixed(Math.max(0,S.dec));        // bulatkan ke desimal instrumen
const ready=()=>{if(!S.B){msg('Muat data terlebih dahulu.','err');return false;}if(S.breach){msg('Akun sudah breach. Tekan Reset.','err');return false;}return true;};
const fail=m=>{msg(m,'err');return null;};
const marginPerLot=(price)=>nz(cfg.contract)*price/Math.max(1,nz(cfg.leverage));
function floatPnl(p,k){const mark=p.side==='buy'?px(k):px(k)+sp();return (p.side==='buy'?mark-p.entry:p.entry-mark)*p.lots*nz(cfg.contract);}
const floating=k=>S.pos.reduce((s,p)=>s+floatPnl(p,k),0);
const equity=k=>S.balance+floating(k);
const usedMargin=k=>S.pos.reduce((s,p)=>s+marginPerLot(px(k))*p.lots,0);
function marginLimit(k){const base=cfg.marginBase==='equity'?equity(k):S.balance;return base*nz(cfg.marginPct)/100;}
const lvPnl=(side,entry,level,lots)=>(side==='buy'?level-entry:entry-level)*lots*nz(cfg.contract);

function dropSel(kind,id){if(S.sel&&S.sel.kind===kind&&S.sel.id===id){S.sel=null;syncTicketFromSel();}}
function closePos(p,price,reason,k){
  const dir=p.side==='buy'?1:-1;
  const gross=dir*(price-p.entry)*p.lots*nz(cfg.contract),comm=nz(cfg.comm)*p.lots,pnl=gross-comm;
  S.balance+=pnl;
  S.pos=S.pos.filter(x=>x!==p);dropSel('pos',p.id);
  const riskSL=p.sl0>0?p.sl0:(p.sl>0?p.sl:0);const risk=riskSL>0?Math.abs(p.entry-riskSL)*p.lots*nz(cfg.contract):0;
  S.closed.push({id:p.id,side:p.side,lots:p.lots,entry:p.entry,exit:price,sl:p.sl,tp:p.tp,openT:p.openT,closeT:S.B.t[k],openI:p.openI,closeI:k,pnl,comm,reason,R:risk>0?pnl/risk:null,mfe:p.side==='buy'?p.hi-p.entry:p.entry-p.lo,mae:p.side==='buy'?p.entry-p.lo:p.hi-p.entry});
  return pnl;
}
function openPos(side,lots,entry,sl,tp,k,id){
  const p={id:id||S.nextId++,side,lots,entry,sl:sl||0,tp:tp||0,sl0:sl||0,openI:k,openT:S.B.t[k],hi:entry,lo:entry};
  S.pos.push(p);return p;
}
function processCandle(k){
  const B=S.B,o=B.o[k],h=B.h[k],l=B.l[k],c=B.c[k],s=sp();
  // 1) pending order
  for(const q of S.pend.slice()){
    let fill=null;
    if(q.side==='buy'){
      if(q.type==='limit'&&l+s<=q.price)fill=Math.min(q.price,o+s);
      else if(q.type==='stop'&&h+s>=q.price)fill=Math.max(q.price,o+s);
    } else {
      if(q.type==='limit'&&h>=q.price)fill=Math.max(q.price,o);
      else if(q.type==='stop'&&l<=q.price)fill=Math.min(q.price,o);
    }
    if(fill==null)continue;
    S.pend=S.pend.filter(x=>x!==q);dropSel('pend',q.id);
    // pending yang terpicu tetap tunduk pada margin rule
    const used=usedMargin(k)+marginPerLot(fill)*q.lots;
    if(used>equity(k)+1e-9||(cfg.prop&&cfg.block&&used>marginLimit(k)+1e-9)){
      msg(`${q.side.toUpperCase()} ${q.type.toUpperCase()} #${q.id} terpicu tetapi dibatalkan: margin tidak cukup / melanggar margin rule.`,'err');continue;
    }
    const p=openPos(q.side,q.lots,fill,q.sl,q.tp,k,q.id);
    // Candle yang sama dengan fill: SL dianggap kena lebih dulu (konservatif). TP pada order LIMIT baru dihitung bila close melewatinya,
    // karena high/low bisa terjadi sebelum order terisi.
    const slHit=p.sl>0&&(p.side==='buy'?l<=p.sl:h+s>=p.sl);
    const tpRaw=p.tp>0&&(p.side==='buy'?h>=p.tp:l+s<=p.tp);
    const tpHit=tpRaw&&(q.type==='stop'||(p.side==='buy'?c>=p.tp:c+s<=p.tp));
    if(slHit)closePos(p,p.side==='buy'?Math.min(p.sl,fill):Math.max(p.sl,fill),'SL',k);
    else if(tpHit)closePos(p,p.side==='buy'?Math.max(p.tp,fill):Math.min(p.tp,fill),'TP',k);
  }
  // 2) exit posisi yang dibuka pada candle sebelumnya
  for(const p of S.pos.slice()){
    if(p.openI>=k)continue;
    if(h>p.hi)p.hi=h; if(l<p.lo)p.lo=l;
    let exit=null,why='';
    if(p.side==='buy'){
      const sl=p.sl>0&&l<=p.sl,tp=p.tp>0&&h>=p.tp;
      if(sl){exit=Math.min(p.sl,o);why='SL';} else if(tp){exit=Math.max(p.tp,o);why='TP';}
    } else {
      const sl=p.sl>0&&h+s>=p.sl,tp=p.tp>0&&l+s<=p.tp;
      if(sl){exit=Math.max(p.sl,o+s);why='SL';} else if(tp){exit=Math.min(p.tp,o+s);why='TP';}
    }
    if(exit!=null)closePos(p,exit,why,k);
  }
  recordEq(k);
  checkRules(k);
}
function recordEq(k){
  const eq=equity(k);
  if(eq>S.peak)S.peak=eq;
  S.balancePeak=Math.max(S.balancePeak||S.initial,S.balance);
  const dd=S.peak-eq;if(dd>S.maxDD){S.maxDD=dd;}
  const ddp=S.peak>0?dd/S.peak*100:0;if(ddp>S.maxDDpct)S.maxDDpct=ddp;
  const last=S.eq[S.eq.length-1],t=S.B.t[k];
  if(last&&last[0]===t){last[1]=eq;last[2]=S.balance;}   // aksi manual pada candle yang sama: perbarui titik, jangan duplikasi
  else if(k%S.eqStride===0)S.eq.push([t,eq,S.balance]);
}
function addViolation(type,detail,k){
  const key=type+'|'+new Date(S.B.t[k]*1000).toISOString().slice(0,10);
  if(S.vioKeys[key])return false;S.vioKeys[key]=1;
  S.violations.push({t:S.B.t[k],type,detail});return true;
}
function checkRules(k){
  const eq=equity(k),dk=new Date(S.B.t[k]*1000).toISOString().slice(0,10);
  if(dk!==S.dayKey){S.dayKey=dk;S.dayStartEq=eq;}
  if(S.initial>0&&(eq-S.initial)/S.initial*100>=nz(cfg.target)&&nz(cfg.target)>0)S.targetHit=true;
  if(!cfg.prop||S.breach)return;
  let why=null;
  const dLim=S.dayStartEq*nz(cfg.daily)/100,oLim=S.initial*nz(cfg.overall)/100;
  const dLoss=S.dayStartEq-eq;
  const ddPeak=cfg.ddBasis==='balance'?(S.balancePeak||S.initial):S.peak;
  const ddFloor=cfg.overallMode==='trailing'?(ddPeak-oLim):(S.initial-oLim);
  if(nz(cfg.daily)>0&&dLoss>=dLim-1e-9)why=['Daily loss limit',`Equity ${fm(eq)} mencapai/melewati batas daily ${fm(dLim)} dari patokan hari ${fm(S.dayStartEq)}.`];
  else if(nz(cfg.overall)>0&&eq<=ddFloor+1e-9)why=[cfg.overallMode==='trailing'?'Trailing drawdown':'Static drawdown',`Equity ${fm(eq)} mencapai/melewati floor ${fm(ddFloor)}. Peak acuan ${fm(ddPeak)}, allowance ${fm(oLim)}; mode ${cfg.overallMode==='trailing'?'trailing':'static'} berbasis ${cfg.overallMode==='trailing'?cfg.ddBasis:'initial balance'}.`];
  else if(S.pos.length){const u=usedMargin(k),lim=marginLimit(k);if(u>lim+1e-9)why=['Margin rule',`Margin terpakai ${fm(u)} melewati batas ${fm(lim)} (${f2(cfg.marginPct)}% dari ${cfg.marginBase==='equity'?'equity':'balance'}).`];}
  if(!why)return;
  addViolation(why[0],why[1],k);
  if(cfg.stop){
    for(const p of S.pos.slice())closePos(p,p.side==='buy'?px(k):px(k)+sp(),'BREACH',k);
    S.pend=[];S.breach={type:why[0],detail:why[1],t:S.B.t[k]};S.sel=null;syncTicketFromSel();
    pause();closeMenu();
    msg('Akun breach: '+why[0]+'. Tekan Reset untuk mengulang.','err');
  }
}
function captureRewindState(){
  return {i:S.i,pos:S.pos.map(x=>({...x})),pend:S.pend.map(x=>({...x})),closedLen:S.closed.length,
    balance:S.balance,nextId:S.nextId,eqLen:S.eq.length,eqLast:S.eq.length?[...S.eq[S.eq.length-1]]:null,
    peak:S.peak,balancePeak:S.balancePeak,maxDD:S.maxDD,maxDDpct:S.maxDDpct,dayKey:S.dayKey,dayStartEq:S.dayStartEq,
    breach:S.breach?{...S.breach}:null,violationsLen:S.violations.length,vioKeys:{...S.vioKeys},targetHit:S.targetHit};
}
function restoreRewindState(q){
  S.i=q.i;S.pos=q.pos.map(x=>({...x}));S.pend=q.pend.map(x=>({...x}));S.closed.length=q.closedLen;
  S.balance=q.balance;S.nextId=q.nextId;S.eq.length=q.eqLen;if(q.eqLast&&S.eq.length)S.eq[S.eq.length-1]=[...q.eqLast];
  S.peak=q.peak;S.balancePeak=q.balancePeak;S.maxDD=q.maxDD;S.maxDDpct=q.maxDDpct;S.dayKey=q.dayKey;S.dayStartEq=q.dayStartEq;
  S.breach=q.breach?{...q.breach}:null;S.violations.length=q.violationsLen;S.vioKeys={...q.vioKeys};S.targetHit=q.targetHit;
  S.sel=null;S.cur=null;S.sig={pos:'',closed:-1};syncTicketFromSel();renderSelBar();dirty();persist();
}
function rewindOne(){
  if(!S.B)return msg('Muat data terlebih dahulu.','err');pause();
  if(!rewindStack.length)return msg('Belum ada riwayat mundur di sesi ini. Mundur hanya tersedia untuk candle yang diproses sejak halaman/sesi ini aktif.','err');
  const q=rewindStack.pop();restoreRewindState(q);msg(`Replay mundur ke ${fdt(S.B.t[S.i])} UTC. Keadaan transaksi pada candle tersebut dipulihkan.`,'ok');
}
function step(cnt){
  if(!S.B||S.breach)return 0;
  let done=0;
  for(let j=0;j<cnt;j++){
    if(S.i>=S.n-1){pause();msg('Data habis — akhir replay.','ok');break;}
    rewindStack.push(captureRewindState());if(rewindStack.length>REWIND_LIMIT)rewindStack.shift();
    S.i++;done++;processCandle(S.i);
    if(S.breach)break;
  }
  if(done){dirty();persist();}
  return done;
}
/* maju sampai penutupan bar timeframe aktif (atau bar berikutnya bila bar sekarang sudah lengkap) */
function stepBar(){
  if(!S.B||S.breach)return;
  const T=tfData(),cur=T.bidx[S.i],endIdx=(cur+1<T.s.length?T.s[cur+1]-1:S.n-1);
  const need=(endIdx>S.i)?endIdx-S.i:(cur+1<T.s.length?((cur+2<T.s.length?T.s[cur+2]-1:S.n-1)-S.i):0);
  if(need>0)step(need);else msg('Data habis — akhir replay.','ok');
}
function dirty(){S.dirty=true;if(!S.raf)S.raf=requestAnimationFrame(frame);}
function pause(){S.playing=false;const b=$('btPlay');if(b){b.innerHTML='<span class="ic">▶</span><span class="tx">Play</span>';b.classList.add('primary');}}
function play(){
  if(!S.B)return msg('Muat data dulu.','err');
  if(S.breach)return msg('Akun sudah breach. Tekan Reset.','err');
  if(S.i>=S.n-1)return msg('Data habis.','err');
  S.playing=true;S.last=performance.now();S.acc=0;const b=$('btPlay');b.innerHTML='<span class="ic">⏸</span><span class="tx">Pause</span>';b.classList.remove('primary');
  const loop=(now)=>{
    if(!S.playing)return;
    const dt=Math.min(250,now-S.last);S.last=now;S.acc+=dt/1000*S.speed;
    const c=Math.floor(S.acc);if(c>0){S.acc-=c;step(Math.min(c,500));}
    if(S.playing)requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/* ---------- ticket & helper harga ---------- */
function readTicket(){return {lots:Math.round(nz($('btLots').value)*100)/100,entry:nz($('btEntry').value),sl:nz($('btSL').value),tp:nz($('btTP').value)};}
function maxLotInfo(){
  if(!S.B)return null;
  const price=px(),mpl=marginPerLot(price);if(!(mpl>0))return null;
  const lim=marginLimit(S.i),buf=cl(nz(cfg.buffer),0,90),used=usedMargin(S.i);
  const fl=(v)=>Math.max(0,Math.floor(v/mpl*100+1e-9)/100);
  return {mpl,lim,used,safe:fl(lim*(1-buf/100)-used),max:fl(lim-used),freeLots:fl(equity(S.i)-used)};
}
function marginCheck(price,lots){
  const newUsed=usedMargin(S.i)+marginPerLot(price)*lots;
  if(newUsed>equity(S.i)+1e-9)return `Margin tidak cukup: butuh ${fm(newUsed)}, equity ${fm(equity(S.i))}.`;
  if(cfg.prop&&cfg.block&&newUsed>marginLimit(S.i)+1e-9){const mi=maxLotInfo();return `Ditolak margin rule (${fm(newUsed)} > batas ${fm(marginLimit(S.i))}). Lot tambahan maksimal ${mi?f2(mi.max):'0.00'}.`;}
  return '';
}
function atr14(){
  const T=tfData(),last=T.bidx[S.i];let sum=0,cnt=0;
  for(let k=Math.max(1,last-14);k<last;k++){sum+=Math.max(T.h[k]-T.l[k],Math.abs(T.h[k]-T.c[k-1]),Math.abs(T.l[k]-T.c[k-1]));cnt++;}
  return cnt?sum/cnt:px()*0.003;
}
function defSLDist(){const u=nz($('btAutoSL')&&$('btAutoSL').value);return Math.max(u>0?u:atr14(),tick()*5);}
function rrValue(){const v=$('btRR')?.value??'custom';return v==='custom'?null:nz(v);}
function autoTpFromSL(entry,sl,side){
  const rr=rrValue();if(rr==null||!(entry>0&&sl>0)||entry===sl)return null;
  const dist=Math.abs(entry-sl);let direction=side;
  if(!direction)direction=sl<entry?'buy':'sell';
  return entry+(direction==='buy'?1:-1)*dist*rr;
}
function bracketFor(side,entry){
  const d=defSLDist(),rr=rrValue()??1.5,dir=side==='buy'?1:-1;
  return {sl:rp(entry-dir*d),tp:rp(entry+dir*d*rr)};
}
/* jenis pending yang valid untuk sisi + harga; null bila terlalu dekat market */
function pendTypeFor(side,price){
  const bid=px(),ask=bid+sp();
  if(price>bid-band()&&price<ask+band())return null;
  return side==='buy'?(price<ask?'limit':'stop'):(price>bid?'limit':'stop');
}
function typeValid(side,type,price){return pendTypeFor(side,price)===type;}
/* opsi pending yang valid pada sebuah harga: dipakai menu "+" di chart */
function menuOptions(price){
  const bt=pendTypeFor('buy',price),st=pendTypeFor('sell',price);
  const out=[];if(bt)out.push({side:'buy',type:bt});if(st)out.push({side:'sell',type:st});
  return out;
}

/* ---------- order ---------- */
function openMarket(side,lots,sl,tp){
  if(!ready())return null;
  if(!(lots>=0.01))return fail('Lot minimal 0.01. Atur Lot di Order Ticket.');
  const bid=px(),ask=bid+sp(),entry=side==='buy'?ask:bid;
  if(sl>0){if(side==='buy'&&!(sl<entry))return fail('Stop Loss BUY harus di bawah harga entry.');if(side==='sell'&&!(sl>entry))return fail('Stop Loss SELL harus di atas harga entry.');}
  if(tp>0){if(side==='buy'&&!(tp>entry))return fail('Take Profit BUY harus di atas harga entry.');if(side==='sell'&&!(tp<entry))return fail('Take Profit SELL harus di bawah harga entry.')}
  if(!validateFloatingLossOrder(side,lots,entry,sl))return null;
  const er=marginCheck(entry,lots);if(er)return fail(er);
  const p=openPos(side,lots,entry,sl,tp,S.i);
  recordEq(S.i);dirty();persist();
  msg(`${side.toUpperCase()} ${f2(lots)} @ ${fp(entry)} dibuka (#${p.id}).`,'ok');
  return p;
}
function createPending(side,type,price,lots,sl,tp){
  if(!ready())return null;
  if(!(lots>=0.01))return fail('Lot minimal 0.01. Atur Lot di Order Ticket.');
  price=rp(price);
  if(!typeValid(side,type,price)){
    const nt=pendTypeFor(side,price);
    return fail(nt?`${side.toUpperCase()} ${type.toUpperCase()} tidak valid di ${fp(price)}; di harga ini jenis yang valid adalah ${side.toUpperCase()} ${nt.toUpperCase()}.`:`Harga ${fp(price)} terlalu dekat dengan market ${fp(px())}. Geser sedikit atau gunakan order market.`);
  }
  if(sl>0&&(side==='buy'?sl>=price:sl<=price))return fail(`SL ${side.toUpperCase()} harus di ${side==='buy'?'bawah':'atas'} harga entry.`);
  if(tp>0&&(side==='buy'?tp<=price:tp>=price))return fail(`TP ${side.toUpperCase()} harus di ${side==='buy'?'atas':'bawah'} harga entry.`);
  if(!validateFloatingLossOrder(side,lots,price,sl))return null;
  const er=marginCheck(price,lots);if(er)return fail(er);
  const q={id:S.nextId++,side,lots,type,price,sl:sl||0,tp:tp||0,openI:S.i};S.pend.push(q);
  S.sig.pos='';dirty();persist();
  msg(`${side.toUpperCase()} ${type.toUpperCase()} #${q.id} ${f2(lots)} lot dipasang di ${fp(price)}. Seret garis untuk mengubah level.`,'ok');
  return q;
}
/* dipanggil dari menu "+" di chart: pending dari harga kursor */
function placeFromMenu(side,type){
  if(!S.menu)return;
  const price=S.menu.price,lots=menuLots();
  let sl=0,tp=0;
  if(cfg.autoBr){const b=bracketFor(side,rp(price));sl=b.sl;tp=b.tp;}
  const q=createPending(side,type,price,lots,sl,tp);
  if(q){closeMenu();setSel('pend',q.id);}else renderMenu(true);
}
function marketFromMenu(side){
  const lots=menuLots();let sl=0,tp=0;
  if(cfg.autoBr){const e=side==='buy'?px()+sp():px(),b=bracketFor(side,e);sl=b.sl;tp=b.tp;}
  const p=openMarket(side,lots,sl,tp);if(p){closeMenu();setSel('pos',p.id);}
}
/* tombol Buy/Sell (ticket & bar cepat). quick=true: selalu market, abaikan isian harga di ticket */
function floatingLossRisk(side,lots,entry,sl){
  if(!(sl>0) || !(entry>0) || !(lots>0)) return null;
  const distance = Math.abs(entry-sl);
  return distance * lots * nz(cfg.contract);
}
/* Max FL saat SL DIUBAH (drag / ticket / tombol): SL tidak boleh dilonggarkan melewati batas efektif.
   SL di sisi profit (BE / trailing) tidak punya risiko rugi -> selalu boleh. */
function slWithinMaxFL(kind,o,price,quiet){
  if(!cfg.prop || !(nz(cfg.maxFL)>0) || !(price>0)) return true;
  const entry=kind==='pos'?o.entry:o.price;
  if(o.side==='buy'?price>=entry:price<=entry) return true;
  const risk=floatingLossRisk(o.side,o.lots,entry,price);
  const base=Math.max(0,nz(S.initial)||nz(cfg.balance));
  const maxPct=Math.max(0,nz(cfg.maxFL));
  const bufferPct=cl(nz(cfg.flBuffer),0,Math.max(0,maxPct));
  const allowedPct=Math.max(0,maxPct-bufferPct);
  const allowedMoney=base*allowedPct/100;
  if(risk!=null && risk<=allowedMoney+1e-8) return true;
  const now=Date.now();
  if(!quiet || now-(slWithinMaxFL._t||0)>1500){
    slWithinMaxFL._t=now;
    msg(`SL ditolak: risiko ${fm(risk||0)} melebihi Max FL efektif ${f2(allowedPct)}% (${fm(allowedMoney)}).`,'err');
  }
  return false;
}
function slRequiredByMaxFL(){return !!(cfg.prop && nz(cfg.maxFL)>0);}
/* Posisi tanpa SL saat Max FL aktif: diberi waktu (default 30 dtk) untuk pasang SL, lalu ditutup otomatis. */
const slTimers={};let slLastTick=0;
const slGraceMs=()=>Math.min(600,Math.max(5,nz(cfg.slGrace)||30))*1000;
function slWarnUpdate(txt){const e=$('btSlWarn');if(!e)return;if(txt){e.textContent=txt;e.hidden=false;}else e.hidden=true;}
function slGraceTick(){
  try{
    const now=Date.now(),gap=slLastTick?now-slLastTick:0;slLastTick=now;
    if(!S.B||S.breach||!slRequiredByMaxFL()){for(const k in slTimers)delete slTimers[k];slWarnUpdate('');return;}
    if(gap>2500)for(const k in slTimers)slTimers[k]+=gap; /* tab di background: timer dijeda */
    let worst=null;
    for(const p of S.pos.slice()){
      if(p.sl>0){delete slTimers[p.id];continue;}
      if(!slTimers[p.id])slTimers[p.id]=now+slGraceMs();
      const left=slTimers[p.id]-now;
      if(left<=0){
        delete slTimers[p.id];
        const pnl=closePos(p,p.side==='buy'?px():px()+sp(),'NO_SL',S.i);
        recordEq(S.i);S.sig.pos='';dirty();persist();
        msg(`Posisi #${p.id} ditutup otomatis: Stop Loss tidak dipasang dalam ${Math.round(slGraceMs()/1000)} dtk (Max FL aktif) · ${fm(pnl,true)}.`,'err');
      }else if(!worst||left<worst.left)worst={id:p.id,left};
    }
    for(const k in slTimers)if(!S.pos.some(p=>String(p.id)===k))delete slTimers[k];
    slWarnUpdate(worst?`⏱ Posisi #${worst.id} belum punya Stop Loss. Pasang SL dalam ${Math.ceil(worst.left/1000)} dtk atau posisi ditutup otomatis (Max FL aktif).`:'');
  }catch(e){console.warn('slGraceTick',e);}
}
setInterval(slGraceTick,500);
function validateFloatingLossOrder(side,lots,entry,sl){
  if(!cfg.prop || !(nz(cfg.maxFL)>0)) return true;
  /* SL kosong boleh saat order dibuka; batas waktu pasang SL ditangani slGraceTick (auto close). */
  if(!(sl>0)) return true;
  const risk = floatingLossRisk(side,lots,entry,sl);
  const base = Math.max(0,nz(S.initial)||nz(cfg.balance));
  const maxPct = Math.max(0,nz(cfg.maxFL));
  const bufferPct = cl(nz(cfg.flBuffer),0,Math.max(0,maxPct));
  const allowedPct = Math.max(0,maxPct-bufferPct);
  const allowedMoney = base*allowedPct/100;
  if(risk==null || risk > allowedMoney + 1e-8){
    msg(`Order ditolak: risiko SL ${fm(risk||0)} melebihi Max FL efektif ${f2(allowedPct)}% (${fm(allowedMoney)}). Batas ${f2(maxPct)}% dikurangi buffer ${f2(bufferPct)}%.`, 'err');
    return false;
  }
  return true;
}
function placeOrder(side,quick){
  if(!ready())return;
  if(S.sel){clearSel();}
  const t=readTicket();
  if(!(t.lots>=0.01))return msg('Lot minimal 0.01.','err');
  const bid=px(),ask=bid+sp();
  let type='market',entry=side==='buy'?ask:bid,sl=quick?0:t.sl,tp=quick?0:t.tp;
  if(!quick&&t.entry>0){
    const want=pendTypeFor(side,t.entry);
    if(want){type=want;entry=t.entry;}
    else if(Math.abs(t.entry-(side==='buy'?ask:bid))>band()*2)return msg('Harga entry terlalu dekat market; kosongkan untuk order market.','err');
  }
  if(quick&&cfg.autoBr){const b=bracketFor(side,entry);sl=b.sl;tp=b.tp;}
  if(sl>0&&rrValue()!=null&&!quick){const rr=rrValue();tp=entry+(side==='buy'?1:-1)*Math.abs(entry-sl)*rr;$('btTP').value=tp.toFixed(S.dec||2);}
  const q=type==='market'?openMarket(side,t.lots,sl,tp):createPending(side,type,entry,t.lots,sl,tp);
  if(q&&!quick){['btEntry','btSL','btTP'].forEach(id=>$(id).value='');}
  if(q)setSel(type==='market'?'pos':'pend',q.id);
}
function closeAll(){
  if(!S.B)return;let n=0;
  for(const p of S.pos.slice()){closePos(p,p.side==='buy'?px():px()+sp(),'MANUAL',S.i);n++;}
  n+=S.pend.length;S.pend=[];S.sel=null;syncTicketFromSel();
  if(n)msg('Semua posisi ditutup dan order dibatalkan.','ok');
  recordEq(S.i);S.sig.pos='';dirty();persist();
}
function getObj(kind,id){return (kind==='pos'?S.pos:S.pend).find(x=>x.id===id)||null;}
function closeById(id){
  const p=getObj('pos',id);if(!p)return;
  const pnl=closePos(p,p.side==='buy'?px():px()+sp(),'MANUAL',S.i);
  recordEq(S.i);S.sig.pos='';dirty();persist();msg(`Posisi #${id} ditutup · ${fm(pnl,true)}.`,pnl>=0?'ok':'');
}
function cancelById(id){
  const q=getObj('pend',id);if(!q)return;
  S.pend=S.pend.filter(x=>x!==q);dropSel('pend',id);S.sig.pos='';dirty();persist();msg(`Pending #${id} dibatalkan.`,'ok');
}
/* pembalikan posisi: tutup di harga market lalu buka arah sebaliknya dengan lot yang sama */
function reverseById(id){
  if(!ready())return;
  const p=getObj('pos',id);if(!p)return;
  const wasSide=p.side,newSide=wasSide==='buy'?'sell':'buy';let lots=p.lots;
  const pnl=closePos(p,wasSide==='buy'?px():px()+sp(),'REVERSE',S.i);
  if(cfg.prop&&cfg.block){const mi=maxLotInfo();if(mi)lots=Math.min(lots,mi.max);}
  lots=Math.round(lots*100)/100;
  if(lots<0.01){recordEq(S.i);S.sig.pos='';dirty();persist();return msg(`Posisi #${id} ditutup (${fm(pnl,true)}); order balik ditolak oleh margin rule.`,'err');}
  const entry=newSide==='buy'?px()+sp():px();
  const np=openPos(newSide,lots,entry,0,0,S.i);
  recordEq(S.i);setSel('pos',np.id);dirty();persist();
  msg(`Balik arah: ${wasSide.toUpperCase()} #${id} ditutup (${fm(pnl,true)}), ${newSide.toUpperCase()} ${f2(lots)} @ ${fp(entry)} dibuka (#${np.id})${lots<p.lots?' · lot dikurangi sesuai margin rule':''}. SL/TP perlu dipasang ulang.`,'ok');
}
/* pending: Buy Limit ⇄ Sell Stop dan Buy Stop ⇄ Sell Limit pada harga yang sama */
function flipPending(id){
  if(!ready())return;
  const q=getObj('pend',id);if(!q)return;
  const side=q.side==='buy'?'sell':'buy',want=pendTypeFor(side,q.price);
  if(!want)return msg('Pending tidak bisa dibalik: harga terlalu dekat market.','err');
  q.side=side;q.type=want;q.sl=0;q.tp=0;
  S.sig.pos='';syncTicketFromSel();dirty();persist();
  msg(`Pending #${id} dibalik menjadi ${side.toUpperCase()} ${want.toUpperCase()} @ ${fp(q.price)}. SL/TP dihapus; pasang ulang bila perlu.`,'ok');
}
function calcLotFromRisk(){
  const t=readTicket();if(!S.B)return msg('Muat data dulu.','err');
  if(!(t.sl>0))return msg('Isi Stop Loss dulu untuk menghitung lot dari risk.','err');
  const ref=t.entry>0?t.entry:px(),dist=Math.abs(ref-t.sl);if(!(dist>0))return msg('Jarak SL tidak valid.','err');
  const riskMoney=S.balance*nz($('btRisk').value)/100,lots=Math.floor(riskMoney/(dist*nz(cfg.contract))*100)/100;
  setLots(Math.max(0.01,lots));
  msg(`Risk ${f2(nz($('btRisk').value))}% = ${fm(riskMoney)} → ${$('btLots').value} lot.`,'ok');
  dirty();
}
function setLots(v){v=Math.max(0.01,Math.round(v*100)/100);$('btLots').value=v.toFixed(2);const q=$('btQLot');if(q&&document.activeElement!==q)q.value=v.toFixed(2);if(S.menu)renderMenu(true);dirty();}
const menuLots=()=>Math.round(nz($('btLots').value)*100)/100;

/* ---------- seleksi & edit level ---------- */
function setSel(kind,id){S.sel=kind?{kind,id}:null;S.selDraw=null;syncTicketFromSel();S.sig.pos='';renderSelBar();dirty();}
function clearSel(){if(S.sel||S.selDraw!=null){S.sel=null;S.selDraw=null;syncTicketFromSel();S.sig.pos='';renderSelBar();dirty();}}
function getSel(){if(!S.sel)return null;const o=getObj(S.sel.kind,S.sel.id);if(!o){S.sel=null;}return o;}
function syncTicketFromSel(){
  const o=getSel(),set=(id,v)=>{const e=$(id);if(e)e.value=v>0?(+v).toFixed(S.dec):'';};
  const info=$('btSelInfo'),en=$('btEntry');
  if(!o){set('btEntry',0);set('btSL',0);set('btTP',0);if(info)info.textContent='';if(en)en.readOnly=false;return;}
  set('btEntry',S.sel.kind==='pos'?o.entry:o.price);set('btSL',o.sl);set('btTP',o.tp);
  if(en)en.readOnly=S.sel.kind==='pos';
  if(info)info.textContent=`Mengedit ${S.sel.kind==='pos'?'posisi':'pending'} #${o.id}`;
}
/* validasi level SL/TP: posisi terhadap harga berjalan, pending terhadap harga entry */
function validLevel(kind,o,field,price){
  const bid=px(),ask=bid+sp(),e=epsP(),entry=kind==='pos'?o.entry:o.price;
  if(field==='sl'){
    if(kind==='pos')return o.side==='buy'?price<bid-e:price>ask+e;
    return o.side==='buy'?price<entry-e:price>entry+e;
  }
  if(kind==='pos')return o.side==='buy'?price>bid+e:price<ask-e;
  return o.side==='buy'?price>entry+e:price<entry-e;
}
function setLevel(kind,o,field,price,quiet){
  price=rp(price);
  if(!validLevel(kind,o,field,price)){if(!quiet)msg(`${field.toUpperCase()} tidak valid di ${fp(price)} untuk ${o.side.toUpperCase()}${kind==='pos'?' (terhadap harga berjalan)':' (terhadap harga entry)'}.`,'err');return false;}
  if(field==='sl'&&!slWithinMaxFL(kind,o,price,quiet))return false;
  const entry=kind==='pos'?o.entry:o.price;
  o[field]=price;
  if(field==='sl'&&rrValue()!=null&&(o.side==='buy'?price<entry:price>entry)){const tp=autoTpFromSL(entry,price,o.side);if(tp!=null)o.tp=rp(tp);}
  return true;
}
function addLevel(kind,id,field){
  const o=getObj(kind,id);if(!o)return;
  const entry=kind==='pos'?o.entry:o.price,dir=o.side==='buy'?1:-1;
  let dist=defSLDist();
  if(field==='sl'){setLevel(kind,o,'sl',entry-dir*dist);}
  else{const base=o.sl>0?Math.abs(entry-o.sl):dist,rr=rrValue()??(o.sl>0?1:1.5);setLevel(kind,o,'tp',entry+dir*base*rr);}
  setSel(kind,id);S.sig.pos='';syncTicketFromSel();persist();dirty();
}
function removeLevel(kind,id,field){const o=getObj(kind,id);if(!o)return;if(field==='sl'&&slRequiredByMaxFL()){msg('Stop Loss tidak boleh dihapus saat Max Floating Loss aktif.','err');return;}o[field]=0;S.sig.pos='';syncTicketFromSel();persist();dirty();}
/* geser level lewat drag di chart */
function applyDrag(L,price){
  const o=getObj(L.kind,L.id);if(!o)return;price=rp(price);
  if(L.field==='entry'&&L.kind==='pend'){
    const type=pendTypeFor(o.side,price);if(!type)return;
    const d=price-o.price;o.price=price;o.type=type;if(o.sl>0)o.sl=rp(o.sl+d);if(o.tp>0)o.tp=rp(o.tp+d);
  }else if(L.field==='sl'||L.field==='tp'){
    // Keep the level on the valid side of live price/entry instead of silently
    // rejecting the whole drag when the pointer crosses the entry line.
    const e=L.kind==='pos'?o.entry:o.price,eps=Math.max(epsP(),tick());
    if(L.field==='sl'){
      if(L.kind==='pos')price=o.side==='buy'?Math.min(price,px()-eps):Math.max(price,px()+sp()+eps);
      else price=o.side==='buy'?Math.min(price,e-eps):Math.max(price,e+eps);
    }else{
      if(L.kind==='pos')price=o.side==='buy'?Math.max(price,px()+sp()+eps):Math.min(price,px()-eps);
      else price=o.side==='buy'?Math.max(price,e+eps):Math.min(price,e-eps);
    }
    setLevel(L.kind,o,L.field,price,true);
  }
  syncTicketFromSel();S.sig.pos='';
}
/* edit dari kolom ticket saat ada order terpilih */
function ticketEdit(field){
  const o=getSel();if(!o)return;
  const kind=S.sel.kind,v=nz($(field==='entry'?'btEntry':field==='sl'?'btSL':'btTP').value);
  if(field==='entry'){
    if(kind==='pos'){syncTicketFromSel();return;}
    const type=pendTypeFor(o.side,v);if(!(v>0)||!type){msg('Harga entry pending tidak valid / terlalu dekat market.','err');syncTicketFromSel();return;}
    const d=v-o.price;o.price=rp(v);o.type=type;if(o.sl>0)o.sl=rp(o.sl+d);if(o.tp>0)o.tp=rp(o.tp+d);
  }else if(v>0){if(!setLevel(kind,o,field,v)){syncTicketFromSel();return;}}
  else{if(field==='sl'&&slRequiredByMaxFL()){msg('Stop Loss tidak boleh dikosongkan saat Max Floating Loss aktif.','err');syncTicketFromSel();return;}o[field]=0;}
  syncTicketFromSel();S.sig.pos='';persist();dirty();
}
/* ---------- reset / load ---------- */
function resetSession(keepIdx){
  pause();closeMenu();rewindStack.length=0;
  S.pos=[];S.pend=[];S.closed=[];S.sel=null;S.cur=null;S.nextId=1;S.eq=[];S.violations=[];S.vioKeys={};S.breach=null;S.targetHit=false;
  S.balance=nz(cfg.balance);S.initial=S.balance;S.peak=S.balance;S.balancePeak=S.balance;S.maxDD=0;S.maxDDpct=0;
  S.eqStride=S.B?Math.max(1,Math.ceil(S.n/4000)):1;
  if(S.B){S.i=keepIdx==null?S.start:keepIdx;S.dayKey=new Date(S.B.t[S.i]*1000).toISOString().slice(0,10);S.dayStartEq=S.balance;S.eq.push([S.B.t[S.i],S.balance,S.balance]);}
  S.view.off=0;S.view.yShift=0;S.view.yZoom=1;S.sig={pos:'',closed:-1};
  syncTicketFromSel();renderSelBar();
  dirty();persist();
}
function applyData(d,name){
  S.B=d.B;S.n=d.n;S.baseSec=d.baseSec;S.dec=d.dec;S.name=name;S.tfCache={};
  S.start=Math.max(Math.min(60,d.n-1),Math.floor(d.n*0.25));
  if(S.tf&&S.tf<S.baseSec)S.tf=0;
  resetSession(S.start);
  buildTfButtons();
  const info=`${name} · ${tfName(S.baseSec)} · ${d.n.toLocaleString('en-US')} candle · ${fdt(S.B.t[0])} → ${fdt(S.B.t[d.n-1])}`;
  $('btDataInfo').textContent=info;
  const j=$('btJump');j.min=toLocal(S.B.t[0]);j.max=toLocal(S.B.t[d.n-1]);
  setDataCollapsed(true);
  msg(`Data dimuat: ${d.n.toLocaleString('en-US')} candle. Replay dimulai dari ${fdt(S.B.t[S.i])}.`,'ok');
}
function setDataCollapsed(on){
  const box=$('btDataBody'),b=$('btDataToggle');if(!box||!b)return;
  box.hidden=!!on;b.textContent=on?'Ganti data':'Sembunyikan';b.setAttribute('aria-expanded',on?'false':'true');
}
function guessInstrument(name){
  const n=(name||'').toUpperCase();
  if(/XAU|GOLD|PAXG/.test(n)){cfg.contract=100;if(!/PAXG/.test(n)||true)cfg.spread=cfg.spread||0.3;}
  else if(/BTC|ETH|SOL|BNB/.test(n)){cfg.contract=1;if(/BTC/.test(n))cfg.spread=10;else if(/ETH/.test(n))cfg.spread=1;else cfg.spread=0.1;}
  syncCfgInputs();saveCfg();
}
async function onFiles(fileList){
  const files=Array.from(fileList||[]); if(!files.length)return;
  const input=$('btFile'); input.disabled=true;
  try{
    msg(`Membaca ${files.length} file…`);
    const all=[]; let validFiles=0; const errors=[];
    // Baca satu per satu agar tidak duplikasi besar de mémoire saat memilih banyak file.
    for(let i=0;i<files.length;i++){
      const f=files[i];
      try{
        const d=parseCSV(await f.text(),1); validFiles++;
        for(let j=0;j<d.n;j++) all.push([d.B.t[j],d.B.o[j],d.B.h[j],d.B.l[j],d.B.c[j]]);
        msg(`Membaca file ${i+1}/${files.length}: ${f.name} · ${d.n.toLocaleString('id-ID')} candle`);
      }catch(err){ errors.push(`${f.name}: ${err.message}`); }
    }
    if(!validFiles)throw new Error(errors.join(' | ')||'Tidak ada file yang bisa dibaca.');
    const d=finalizeRows(all,50);
    const fallback=files.length===1?files[0].name.replace(/\.[^.]+$/,''):`${files.length} file digabung`;
    const name=($('btName').value.trim())||fallback;
    guessInstrument(name); applyData(d,name);
    const note=`Berhasil menggabungkan ${validFiles} file → ${d.n.toLocaleString('id-ID')} candle unik. Urutan waktu otomatis; timestamp duplikat dibuang.`;
    $('btDataInfo').title=errors.length?('File dilewati: '+errors.join(' | ')):note;
    msg(note+(errors.length?` ${errors.length} file dilewati; arahkan kursor ke info data untuk detail.`:''),'ok');
  }catch(e){msg('Gagal membaca data: '+e.message,'err');}
  finally{input.disabled=false;}
}
async function onBinance(){
  const sym=$('btBinSym').value,tf=$('btBinTf').value,bars=+$('btBinBars').value;
  const endV=$('btBinEnd').value,endMs=endV?Date.parse(endV+'T23:59:59Z'):0;
  const b=$('btLoadBin');b.disabled=true;b.textContent='Memuat…';
  try{
    const d=await fetchKlines(sym,tf,bars,endMs);
    if(d.baseSec!==BIN_TF[tf])d.baseSec=BIN_TF[tf];
    guessInstrument(sym);
    applyData(d,sym+' '+tf);
  }catch(e){msg(e.message,'err');}
  finally{b.disabled=false;b.textContent='Muat dari Binance';}
}
function jumpTo(){
  if(!S.B)return msg('Muat data dulu.','err');
  const v=$('btJump').value;if(!v)return msg('Pilih waktu tujuan.','err');
  const target=Date.parse(v+':00Z')/1000;
  let idx=S.i;if(target<=S.B.t[S.i])return msg('Lompat hanya bisa ke depan. Gunakan Reset untuk mulai dari awal.','err');
  while(idx<S.n-1&&S.B.t[idx+1]<=target)idx++;
  pause();const c=idx-S.i;step(c);msg(`Melompat ${c.toLocaleString('en-US')} candle ke ${fdt(S.B.t[S.i])}.`,'ok');
}


/* ---------- stats ---------- */
function stats(){
  const T=S.closed,n=T.length,w=T.filter(t=>t.pnl>0),ls=T.filter(t=>t.pnl<0);
  const gp=w.reduce((s,t)=>s+t.pnl,0),gl=Math.abs(ls.reduce((s,t)=>s+t.pnl,0)),net=T.reduce((s,t)=>s+t.pnl,0);
  let streak=0,maxL=0;T.forEach(t=>{if(t.pnl<0){streak++;maxL=Math.max(maxL,streak);}else streak=0;});
  const rs=T.filter(t=>t.R!=null);
  return {n,wins:w.length,losses:ls.length,net,gp,gl,pf:gl>0?gp/gl:(gp>0?Infinity:0),wr:n?w.length/n*100:0,avgW:w.length?gp/w.length:0,avgL:ls.length?gl/ls.length:0,exp:n?net/n:0,
    best:n?Math.max(...T.map(t=>t.pnl)):0,worst:n?Math.min(...T.map(t=>t.pnl)):0,maxL,avgR:rs.length?rs.reduce((s,t)=>s+t.R,0)/rs.length:null,
    ret:S.initial>0?(S.balance-S.initial)/S.initial*100:0,bars:n?T.reduce((s,t)=>s+(t.closeI-t.openI),0)/n:0};
}
function niceStep(raw){const e=Math.pow(10,Math.floor(Math.log10(raw))),f=raw/e;return (f<1.5?1:f<3.5?2:f<7.5?5:10)*e;}
function fmtAxisT(sec,tfs){const d=new Date(sec*1000);return tfs>=86400?`${p2(d.getUTCDate())} ${MON[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`:`${p2(d.getUTCDate())} ${MON[d.getUTCMonth()]} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;}


/* ---------- indikator overlay (dihitung hanya sampai candle replay saat ini) ---------- */
const IND_DEFS=[
  {id:'ema20',label:'EMA 20',col:'#4fa3ff',t:'ema',n:20},
  {id:'ema50',label:'EMA 50',col:'#ffb02e',t:'ema',n:50},
  {id:'ema200',label:'EMA 200',col:'#d86bff',t:'ema',n:200},
  {id:'sma50',label:'SMA 50',col:'#2de0c3',t:'sma',n:50},
  {id:'bb',label:'Bollinger 20,2',col:'#9aa7ff',t:'bb',n:20,k:2}
];
function indCompute(T,def,first,lastVis,last){
  const n=def.n,warm=Math.max(0,first-(def.t==='ema'?5*n:n)),len=lastVis-warm+1;
  if(len<=0)return null;
  const c=new Float64Array(len);for(let k=warm;k<=lastVis;k++)c[k-warm]=(k===last)?S.B.c[S.i]:T.c[k];
  const mid=new Float64Array(len).fill(NaN),up=def.t==='bb'?new Float64Array(len).fill(NaN):null,lo=def.t==='bb'?new Float64Array(len).fill(NaN):null;
  if(def.t==='ema'){const a=2/(n+1);let e=c[0];for(let i=0;i<len;i++){e=i?a*c[i]+(1-a)*e:c[0];if(i>=n-1)mid[i]=e;}}
  else{let sum=0;for(let i=0;i<len;i++){sum+=c[i];if(i>=n)sum-=c[i-n];if(i>=n-1){const m=sum/n;mid[i]=m;if(up){let v=0;for(let j=i-n+1;j<=i;j++)v+=(c[j]-m)*(c[j]-m);const sd=Math.sqrt(v/n);up[i]=m+def.k*sd;lo[i]=m-def.k*sd;}}}}
  return {warm,mid,up,lo};
}

/* ---------- chart ---------- */
let geo=null; // geometri terakhir untuk interaksi
const fmtDur=s=>{s=Math.abs(Math.round(s));const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return (d?d+'h ':'')+(h?h+'j ':'')+((m||(!d&&!h))?m+'m':'');};
const fmtCd=s=>{s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),c=s%60;return (h?p2(h)+':':'')+p2(m)+':'+p2(c);};
function drawingHandles(d){
  if(!geo)return [];const T=geo.T,X=i=>geo.x(T.bidx[cl(Math.round(i),0,S.n-1)]);
  const x1=X(d.i1),x2=X(d.i2??d.i1);
  if(d.type==='hline'||d.type==='vline')return [];
  if(d.type==='long'||d.type==='short'){const xm=(x1+x2)/2;return [{n:'entry',x:x1,y:geo.y(d.p1)},{n:'sl',x:xm,y:geo.y(d.sl)},{n:'tp',x:xm,y:geo.y(d.tp)},{n:'right',x:x2,y:geo.y(d.p1)}];}
  return [{n:'p1',x:x1,y:geo.y(d.p1)},{n:'p2',x:x2,y:geo.y(d.p2??d.p1)}];
}
const FIB_LEVELS=[['SL',-.236],['Wick',0],['Entry',.236],['OTE',.336],['OTE',.382],['50.0',.500],['Entry',.618],['Body',1.000],['TP 1',1.618],['TP 2',2.618],['TP 3',4.236]];
function drawChart(){
  const cv=$('btChart'),wrap=cv.parentElement,W=wrap.clientWidth,H=wrap.clientHeight;if(!W||!H)return;
  const dpr=window.devicePixelRatio||1;
  if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
  const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
  const C=pal(),FF=getComputedStyle(document.body).fontFamily||'sans-serif';
  S.hits=[];S.lines=[];
  if(!S.B){g.fillStyle=C.faint;g.textAlign='center';g.textBaseline='middle';g.font='13px '+FF;if(W<460){g.fillText('Muat data (CSV atau Binance)',W/2,H/2-10);g.fillText('untuk memulai replay',W/2,H/2+10);}else g.fillText('Muat data (CSV atau Binance) untuk memulai replay',W/2,H/2);geo=null;return;}
  const touch=S.touch,fs=touch?12:11,LH=touch?28:22;
  const T=tfData(),last=T.bidx[S.i],N=S.view.n;
  g.font=`600 ${fs}px ${FF}`;
  const padL=6,padT=8,padB=22,padR=Math.ceil(g.measureText(px().toFixed(S.dec)).width)+(touch?48:44);
  const cw=W-padL-padR,chh=H-padT-padB;if(cw<40||chh<40)return;
  const rightPad=Math.max(3,Math.round(N*0.07)),step=cw/(N+rightPad);
  const lastVis=Math.max(0,last-S.view.off),first=lastVis-N+1;
  const bar=[0,0,0,0,0];
  let hi=-Infinity,lo=Infinity;
  for(let k=Math.max(0,first);k<=lastVis;k++){getBar(T,k,bar);if(bar[2]>hi)hi=bar[2];if(bar[3]<lo)lo=bar[3];}
  if(!isFinite(hi)||!isFinite(lo)){hi=px()+1;lo=px()-1;}
  if(!(hi>lo)){hi=lo+1;}
  const cHi=hi,cLo=lo,cR=Math.max(hi-lo,1e-9);
  // order/drawing jauh di luar layar tidak ikut autoscale (supaya candle tidak terjepit)
  const ext=(v,force)=>{if(v>0&&(force||(v>cLo-cR*1.5&&v<cHi+cR*1.5))){if(v>hi)hi=v;if(v<lo)lo=v;}};
  const selO=getSel();
  S.pos.forEach(p=>{const f=selO===p;ext(p.entry,f);ext(p.sl,f);ext(p.tp,f);});
  S.pend.forEach(q=>{const f=selO===q;ext(q.price,f);ext(q.sl,f);ext(q.tp,f);});
  const extD=d=>{if(!d)return;ext(d.p1);ext(d.p2);if(d.sl)ext(d.sl);if(d.tp)ext(d.tp);};
  S.drawings.forEach(extD);extD(S.drawDraft);
  // Saat SL/TP diseret, kunci skala harga pada range awal agar autoscale
  // tidak mengejar level yang sedang bergerak (penyebab chart/candle berkedut).
  let raw=Math.max(1e-9,hi-lo),mid,half;
  if(S.dragPriceRange){
    hi=S.dragPriceRange.hi;lo=S.dragPriceRange.lo;
  }else{
    mid=(hi+lo)/2+(S.view.yShift||0)*raw;half=raw/2*1.12*(S.view.yZoom||1);
    hi=mid+half;lo=mid-half;
  }
  const y=p=>padT+(hi-p)/(hi-lo)*chh,x=k=>padL+(k-first+0.5)*step,priceAt=yy=>hi-(yy-padT)/chh*(hi-lo);
  const plotR=padL+cw;
  geo={W,H,padL,padR,padT,padB,cw,chh,step,first,lastVis,hi,lo,T,last,x,y,priceAt,rightPad,LH};
  const hv=touch?null:S.hover;
  const hvIn=!!(hv&&hv.x>=padL&&hv.x<=W&&hv.y>=padT&&hv.y<=padT+chh);
  // grid
  g.textBaseline='middle';g.lineWidth=1;
  const ps=niceStep((hi-lo)/cl(chh/55,3,9)),dp=Math.max(0,Math.min(S.dec,-Math.floor(Math.log10(ps)+1e-9)));
  g.strokeStyle=C.line;g.fillStyle=C.faint;g.textAlign='left';
  for(let v=Math.ceil(lo/ps)*ps;v<=hi;v+=ps){const yy=Math.round(y(v))+.5;g.beginPath();g.moveTo(padL,yy);g.lineTo(plotR,yy);g.stroke();g.fillText(v.toFixed(dp),plotR+8,yy);}
  g.textAlign='center';g.textBaseline='alphabetic';
  const everyBars=Math.max(1,Math.ceil(120/step));
  for(let k=Math.ceil(first/everyBars)*everyBars;k<=lastVis;k+=everyBars){if(k<0||k>=T.t.length)continue;const xx=Math.round(x(k))+.5;g.beginPath();g.moveTo(xx,padT);g.lineTo(xx,padT+chh);g.stroke();g.fillStyle=C.faint;g.fillText(fmtAxisT(T.t[k],T.sec),xx,H-7);}
  // candles
  const bw=Math.max(1,Math.floor(step*0.72));
  for(let k=Math.max(0,first);k<=lastVis;k++){
    getBar(T,k,bar);const up=bar[4]>=bar[1],xx=x(k),col=up?C.up:C.dn;
    g.fillStyle=col;
    const yh=y(bar[2]),yl=y(bar[3]);g.fillRect(Math.round(xx)-0.5,Math.round(yh),1,Math.max(1,Math.round(yl-yh)));
    const yo=y(bar[1]),yc=y(bar[4]),top=Math.min(yo,yc),hh=Math.max(1,Math.abs(yo-yc));
    g.fillRect(Math.round(xx-bw/2),Math.round(top),bw,Math.round(hh));
  }
  // overlay (di-clip ke area plot)
  g.save();g.beginPath();g.rect(padL,padT,cw,chh);g.clip();
  // indikator
  const legend=[];
  IND_DEFS.forEach(def=>{
    if(!S.ind[def.id])return;const r=indCompute(T,def,Math.max(0,first),lastVis,last);if(!r)return;
    legend.push([def.label,def.col]);
    const line=(arr,w,al,dash)=>{g.beginPath();let pen=false;for(let k=Math.max(0,first);k<=lastVis;k++){const v=arr[k-r.warm];if(!(v===v)){pen=false;continue;}const xx=x(k),yy=y(v);if(pen)g.lineTo(xx,yy);else{g.moveTo(xx,yy);pen=true;}}g.strokeStyle=def.col;g.lineWidth=w;g.globalAlpha=al;g.setLineDash(dash||[]);g.stroke();g.setLineDash([]);g.globalAlpha=1;};
    line(r.mid,1.5,.95);if(r.up){line(r.up,1,.7);line(r.lo,1,.7);}
  });
  // drawing
  const dX=i=>x(T.bidx[cl(Math.round(i),0,S.n-1)]);
  const paintDrawing=(d,di)=>{
    const sel=S.selDraw===di&&di>=0,x1=dX(d.i1),y1=y(d.p1),x2=dX(d.i2??d.i1),y2=y(d.p2??d.p1),col=d.color||C.gold;
    g.save();g.lineWidth=sel?2.4:1.5;g.strokeStyle=col;g.fillStyle=col;g.font=`600 ${fs-1}px ${FF}`;g.textBaseline='middle';g.textAlign='left';
    if(d.type==='hline'){g.setLineDash([5,4]);g.beginPath();g.moveTo(padL,y1);g.lineTo(plotR,y1);g.stroke();g.setLineDash([]);g.fillText(fp(d.p1),padL+6,y1-8);tagList.push([d.p1,fp(d.p1),'#0b0d12',col]);}
    else if(d.type==='vline'){g.setLineDash([5,4]);g.beginPath();g.moveTo(x1,padT);g.lineTo(x1,padT+chh);g.stroke();g.setLineDash([]);}
    else if(d.type==='rect'){const xx=Math.min(x1,x2),yy=Math.min(y1,y2),ww=Math.abs(x2-x1),hh=Math.abs(y2-y1);g.globalAlpha=.12;g.fillRect(xx,yy,ww,hh);g.globalAlpha=1;g.strokeRect(xx,yy,ww,hh);}
    else if(d.type==='trend'||d.type==='ray'){g.beginPath();g.moveTo(x1,y1);if(d.type==='ray'&&Math.abs(x2-x1)>1){const slope=(y2-y1)/(x2-x1),endX=x2>x1?plotR:padL;g.lineTo(endX,y1+slope*(endX-x1));}else g.lineTo(x2,y2);g.stroke();}
    else if(d.type==='fib'){
      FIB_LEVELS.forEach(([lab,r])=>{const price=d.p2+(d.p1-d.p2)*r,yy=y(price);if(yy>=padT-2&&yy<=padT+chh+2){g.globalAlpha=.85;g.beginPath();g.moveTo(Math.min(x1,x2),yy);g.lineTo(Math.max(x1,x2),yy);g.stroke();g.globalAlpha=1;g.fillText(`${lab} ${r.toFixed(3)} · ${fp(price)}`,Math.min(x1,x2)+4,yy-6);}});
      g.globalAlpha=.4;g.setLineDash([3,4]);g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.setLineDash([]);g.globalAlpha=1;
    }
    else if(d.type==='measure'){
      const dpv=d.p2-d.p1,up=dpv>=0,mc=up?C.up:C.dn,xx=Math.min(x1,x2),yy=Math.min(y1,y2),ww=Math.abs(x2-x1),hh=Math.abs(y2-y1);
      g.fillStyle=mc;g.strokeStyle=mc;g.globalAlpha=.14;g.fillRect(xx,yy,ww,hh);g.globalAlpha=.9;g.setLineDash([4,3]);g.strokeRect(xx,yy,ww,hh);g.setLineDash([]);
      g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.globalAlpha=1;
      const bars=Math.round(Math.abs(T.bidx[cl(Math.round(d.i2),0,S.n-1)]-T.bidx[cl(Math.round(d.i1),0,S.n-1)])),sec=Math.abs(S.B.t[cl(Math.round(d.i2),0,S.n-1)]-S.B.t[cl(Math.round(d.i1),0,S.n-1)]);
      const txt=`${dpv>=0?'+':'−'}${fp(Math.abs(dpv))} (${pc(dpv/d.p1*100,true)}) · ${bars} bar · ${fmtDur(sec)}`;
      g.font=`600 ${fs}px ${FF}`;const tw=g.measureText(txt).width+14,bx=cl((x1+x2)/2-tw/2,padL+2,plotR-tw-2),by=cl((up?yy-LH-6:yy+hh+6),padT+2,padT+chh-LH-2);
      g.fillStyle=mc;g.beginPath();g.roundRect(bx,by,tw,LH-4,5);g.fill();g.fillStyle=up?'#06150f':'#fff';g.textAlign='center';g.fillText(txt,bx+tw/2,by+(LH-4)/2+1);
    }
    else if(d.type==='long'||d.type==='short'){
      const xa=Math.min(x1,x2),xb=Math.max(Math.max(x1,x2),xa+70),ey=y(d.p1),sy=y(d.sl),ty=y(d.tp),lots=menuLots()||0.01;
      g.globalAlpha=.16;g.fillStyle=C.up;g.fillRect(xa,Math.min(ey,ty),xb-xa,Math.abs(ty-ey));g.fillStyle=C.dn;g.fillRect(xa,Math.min(ey,sy),xb-xa,Math.abs(sy-ey));g.globalAlpha=1;
      g.lineWidth=sel?2:1.2;g.strokeStyle=col;g.beginPath();g.moveTo(xa,ey);g.lineTo(xb,ey);g.stroke();
      g.strokeStyle=C.up;g.beginPath();g.moveTo(xa,ty);g.lineTo(xb,ty);g.stroke();g.strokeStyle=C.dn;g.beginPath();g.moveTo(xa,sy);g.lineTo(xb,sy);g.stroke();
      const sd=d.type==='long'?'buy':'sell',pTP=lvPnl(sd,d.p1,d.tp,lots),pSL=lvPnl(sd,d.p1,d.sl,lots),rr=Math.abs(d.p1-d.sl)>0?Math.abs(d.tp-d.p1)/Math.abs(d.p1-d.sl):0;
      g.font=`600 ${fs-1}px ${FF}`;g.textAlign='left';g.fillStyle=C.up;g.fillText(`TP ${fp(d.tp)} · ${fm(pTP,true)}`,xa+6,ty+(ty<ey?10:-10));g.fillStyle=C.dn;g.fillText(`SL ${fp(d.sl)} · ${fm(pSL,true)}`,xa+6,sy+(sy>ey?10:-10));
      g.fillStyle=col;g.fillText(`${d.type==='long'?'LONG':'SHORT'} · RR 1:${rr.toFixed(2)} · ${f2(lots)} lot`,xa+6,ey+(ty<ey?-9:9));
    }
    if(sel){g.fillStyle='#fff';g.strokeStyle=col;g.lineWidth=2;drawingHandles(d).forEach(h=>{g.beginPath();g.arc(h.x,h.y,touch?7:5,0,6.283);g.fill();g.stroke();});}
    g.restore();
  };
  const tagList=[];
  S.drawings.forEach((d,i)=>paintDrawing(d,i));if(S.drawDraft)paintDrawing(S.drawDraft,-1);
  const hl=(price,col,dash,w)=>{
    if(!(price>0))return null;const yy=Math.round(y(price))+.5;if(yy<padT-2||yy>padT+chh+2)return null;
    g.strokeStyle=col;g.setLineDash(dash||[]);g.lineWidth=w||1;g.beginPath();g.moveTo(padL,yy);g.lineTo(plotR,yy);g.stroke();g.setLineDash([]);g.lineWidth=1;return yy;
  };
  const tags=tagList;const tag=(price,text,fg,bgc)=>{if(price>0)tags.push([price,text,fg,bgc]);};
  const cur=px();hl(cur,C.mut,[2,3]);tag(cur,fp(cur),'#0b0d12',C.text);
  // ---- label order (digambar setelah garis) ----
  const jobs=[],LBG='rgba(11,14,22,.94)';
  const isSel=(kind,id)=>!!(S.sel&&S.sel.kind===kind&&S.sel.id===id);
  const zone=(a,b,col)=>{if(!(a>0&&b>0))return;const ya=y(a),yb=y(b);g.globalAlpha=.1;g.fillStyle=col;g.fillRect(padL,Math.min(ya,yb),cw,Math.abs(yb-ya));g.globalAlpha=1;};
  const levelLabel=(kind,o,field,entry)=>{
    const price=o[field];if(!(price>0))return;const isSL=field==='sl',col=isSL?C.dn:C.up;
    const hov=S.hoverLine&&S.hoverLine.kind===kind&&S.hoverLine.id===o.id&&S.hoverLine.field===field;
    const yy=hl(price,hov?'#ffffff':col,[6,4],hov?2.8:(isSel(kind,o.id)?2.2:1.4));if(yy==null)return;
    S.lines.push({y:yy,kind,id:o.id,field,drag:true});
    const pl=lvPnl(o.side,entry,price,o.lots);tag(price,fp(price),isSL?'#fff':'#06150f',col);
    const L={kind,id:o.id,field,drag:true};
    jobs.push({y:yy,tag:field,segs:[{t:`${isSL?'SL':'TP'} ${fm(pl,true)}`,bg:col,fg:isSL?'#fff':'#06150f',act:{t:'line',L}},{t:'✕',bg:LBG,fg:C.mut,bd:col,act:{t:field==='sl'?'rmsl':'rmtp',kind,id:o.id}}]});
  };
  S.pos.forEach(p=>{
    const sel=isSel('pos',p.id),fl=floatPnl(p,S.i),col=p.side==='buy'?C.up:C.dn,fg=p.side==='buy'?'#06150f':'#fff';
    if(sel){zone(p.entry,p.tp,C.up);zone(p.entry,p.sl,C.dn);}
    const yy=hl(p.entry,col,[],sel?2:1.4);
    if(yy!=null){
      S.lines.push({y:yy,kind:'pos',id:p.id,field:'entry',drag:false});tag(p.entry,fp(p.entry),fg,col);
      const segs=[{t:`${p.side.toUpperCase()} ${f2(p.lots)}`,bg:col,fg,act:{t:'sel',kind:'pos',id:p.id}},{t:fm(fl,true),bg:LBG,fg:fl>=0?C.up:C.dn,bd:col,act:{t:'sel',kind:'pos',id:p.id}}];
      if(sel){if(!(p.sl>0))segs.push({t:'SL+',bg:LBG,fg:C.dn,bd:C.dn,act:{t:'addsl',kind:'pos',id:p.id}});if(!(p.tp>0))segs.push({t:'TP+',bg:LBG,fg:C.up,bd:C.up,act:{t:'addtp',kind:'pos',id:p.id}});segs.push({t:'⇄',bg:LBG,fg:C.gold,bd:col,act:{t:'rev',id:p.id}});segs.push({t:'✕',bg:LBG,fg:C.mut,bd:col,act:{t:'close',id:p.id}});}
      jobs.push({y:yy,tag:'entry',segs,split:2});
    }
    levelLabel('pos',p,'sl',p.entry);levelLabel('pos',p,'tp',p.entry);
  });
  S.pend.forEach(q=>{
    const sel=isSel('pend',q.id),col=q.side==='buy'?C.up:C.dn,fg=q.side==='buy'?'#06150f':'#fff';
    if(sel){zone(q.price,q.tp,C.up);zone(q.price,q.sl,C.dn);}
    const yy=hl(q.price,col,[3,4],sel?2:1.4);
    if(yy!=null){
      S.lines.push({y:yy,kind:'pend',id:q.id,field:'entry',drag:true});tag(q.price,fp(q.price),fg,col);
      const L={kind:'pend',id:q.id,field:'entry',drag:true};
      const segs=[{t:`${q.side.toUpperCase()} ${q.type.toUpperCase()} ${f2(q.lots)}`,bg:col,fg,act:{t:'line',L}}];
      if(sel){if(!(q.sl>0))segs.push({t:'SL+',bg:LBG,fg:C.dn,bd:C.dn,act:{t:'addsl',kind:'pend',id:q.id}});if(!(q.tp>0))segs.push({t:'TP+',bg:LBG,fg:C.up,bd:C.up,act:{t:'addtp',kind:'pend',id:q.id}});segs.push({t:'⇄',bg:LBG,fg:C.gold,bd:col,act:{t:'flip',id:q.id}});}
      segs.push({t:'✕',bg:LBG,fg:C.mut,bd:col,act:{t:'cancel',id:q.id}});
      jobs.push({y:yy,tag:'entry',segs,split:1});
    }
    levelLabel('pend',q,'sl',q.price);levelLabel('pend',q,'tp',q.price);
  });
  // marker trade tertutup
  const mark=(k,price,kind,col)=>{
    if(k<first||k>lastVis)return;const xx=x(k),yy=y(price);g.fillStyle=col;
    if(kind==='buy'){g.beginPath();g.moveTo(xx,yy-1);g.lineTo(xx-5,yy+9);g.lineTo(xx+5,yy+9);g.closePath();g.fill();}
    else if(kind==='sell'){g.beginPath();g.moveTo(xx,yy+1);g.lineTo(xx-5,yy-9);g.lineTo(xx+5,yy-9);g.closePath();g.fill();}
    else{g.beginPath();g.arc(xx,yy,3.5,0,6.283);g.fill();}
  };
  const lo2=Math.max(0,S.closed.length-300);
  for(let q=lo2;q<S.closed.length;q++){const t=S.closed[q];mark(T.bidx[t.openI],t.entry,t.side,C.text);mark(T.bidx[t.closeI],t.exit,'x',t.pnl>=0?C.up:C.dn);
    if(T.bidx[t.openI]>=first&&T.bidx[t.closeI]<=lastVis+1){g.strokeStyle=t.pnl>=0?C.up:C.dn;g.globalAlpha=.55;g.setLineDash([3,3]);g.beginPath();g.moveTo(x(T.bidx[t.openI]),y(t.entry));g.lineTo(x(T.bidx[t.closeI]),y(t.exit));g.stroke();g.setLineDash([]);g.globalAlpha=1;}}
  S.pos.forEach(p=>mark(T.bidx[p.openI],p.entry,p.side,C.text));
  // kursor harga: crosshair (mouse) / garis kursor (sentuh) / harga menu
  const toolCursor=S.drawTool==='cursor'&&!S.pick;
  let cPrice=null;
  if(S.menu)cPrice=S.menu.price;else if(S.cur)cPrice=S.cur.price;else if(hvIn)cPrice=priceAt(hv.y);
  if(hvIn&&hv.x<=plotR){g.strokeStyle=S.pick?C.gold:C.faint;g.setLineDash([3,3]);g.beginPath();g.moveTo(hv.x+.5,padT);g.lineTo(hv.x+.5,padT+chh);g.stroke();g.setLineDash([]);}
  if(cPrice!=null){const yy=Math.round(y(cPrice))+.5;if(yy>=padT&&yy<=padT+chh){g.strokeStyle=(S.menu||S.cur)?C.gold:(S.pick?C.gold:C.faint);g.lineWidth=(S.menu||S.cur)?1.4:1;g.setLineDash([(S.menu||S.cur)?5:3,3]);g.beginPath();g.moveTo(padL,yy);g.lineTo(plotR,yy);g.stroke();g.setLineDash([]);g.lineWidth=1;}}
  // label order
  g.font=`700 ${fs}px ${FF}`;g.textAlign='center';g.textBaseline='middle';
  const entryEnd={};
  jobs.sort((a,b)=>(a.tag==='entry'?0:1)-(b.tag==='entry'?0:1));
  const placed=[];
  const measureSegs=segs=>segs.map(sg=>Math.ceil(g.measureText(sg.t).width)+(sg.t.length<=2?16:14)+(touch&&sg.t.length<=3?6:0));
  const drawRow=(segs,x0,top,yc)=>{
    const widths=measureSegs(segs);let cx=x0;
    segs.forEach((sg,i)=>{
      const w=widths[i],rad=[i===0?5:0,i===segs.length-1?5:0,i===segs.length-1?5:0,i===0?5:0];
      g.fillStyle=sg.bg;g.beginPath();g.roundRect(cx,top,w,LH,rad);g.fill();
      if(sg.bd){g.strokeStyle=sg.bd;g.lineWidth=1;g.beginPath();g.roundRect(cx+.5,top+.5,w-1,LH-1,rad);g.stroke();}
      g.fillStyle=sg.fg;g.fillText(sg.t,cx+w/2,yc+1);
      S.hits.push({x:cx,y:top,w,h:LH,act:sg.act});cx+=w;
    });
    return cx;
  };
  jobs.forEach(job=>{
    const avail=plotR-padL-14,split=job.split||2;
    let rows=[job.segs];
    if(measureSegs(job.segs).reduce((a,b2)=>a+b2,0)>avail&&job.segs.length>split)rows=[job.segs.slice(0,split),job.segs.slice(split)];
    const total=Math.max(...rows.map(r=>measureSegs(r).reduce((a,b2)=>a+b2,0)));let x0=padL+8;
    placed.forEach(pl=>{if(Math.abs(pl.y-job.y)<LH+1&&x0<pl.x1+4&&x0+total>pl.x0-4)x0=pl.x1+6;});
    if(x0+total>plotR-2)x0=Math.max(padL+2,plotR-2-total);
    let endX=x0;
    rows.forEach((r,ri)=>{const top=job.y-LH/2+ri*(LH+2);endX=Math.max(endX,drawRow(r,x0,top,top+LH/2));});
    placed.push({y:job.y,x0,x1:endX});
  });
  g.restore();
  // tag harga di sumbu kanan
  tags.sort((a,b)=>b[0]-a[0]);let lastY=-99;g.textAlign='left';g.textBaseline='middle';g.font=`600 ${fs}px ${FF}`;
  let curTagY=null;
  tags.forEach(t=>{let yy=y(t[0]);if(yy<padT-8||yy>padT+chh+8)return;if(yy-lastY<16)yy=lastY+16;lastY=yy;if(t[0]===cur&&t[3]===C.text)curTagY=yy;
    g.fillStyle=t[3];g.beginPath();g.roundRect(plotR+2,yy-8,padR-4,16,4);g.fill();g.fillStyle=t[2];g.fillText(t[1],plotR+7,yy);});
  if(curTagY!=null&&T.sec>S.baseSec){const rem=T.t[last]+T.sec-(S.B.t[S.i]+S.baseSec);if(rem>0){const yy=curTagY+16;g.fillStyle=C.text;g.globalAlpha=.85;g.beginPath();g.roundRect(plotR+2,yy-7,padR-4,14,4);g.fill();g.globalAlpha=1;g.fillStyle='#0b0d12';g.font=`600 ${fs-1}px ${FF}`;g.fillText(fmtCd(rem),plotR+7,yy);}}
  // label kursor di sumbu + tombol "+"
  if(cPrice!=null){
    const yy=y(cPrice);
    if(yy>=padT&&yy<=padT+chh){
      const gold=C.gold;g.font=`700 ${fs}px ${FF}`;
      g.fillStyle=gold;g.beginPath();g.roundRect(plotR+2,yy-9,padR-4,18,4);g.fill();g.fillStyle='#17130b';g.textAlign='left';g.textBaseline='middle';g.fillText(fp(cPrice),plotR+(toolCursor?30:7),yy);
      if(toolCursor){
        const cy=cl(yy,padT+10,padT+chh-10),r=touch?11:9;
        g.fillStyle='#17130b';g.beginPath();g.arc(plotR+5+r,cy,r,0,6.283);g.fill();g.strokeStyle=gold;g.lineWidth=2;g.stroke();
        g.beginPath();g.moveTo(plotR+5+r-4.5,cy);g.lineTo(plotR+5+r+4.5,cy);g.moveTo(plotR+5+r,cy-4.5);g.lineTo(plotR+5+r,cy+4.5);g.stroke();g.lineWidth=1;
        S.hits.push({x:plotR,y:cy-(touch?20:14),w:touch?36:30,h:touch?40:28,act:{t:'chip',price:cPrice}});
      }
    }
  }
  // label waktu crosshair di sumbu bawah
  if(hvIn&&hv.x<=plotR){
    const kx=Math.round((hv.x-padL)/step-0.5+first);
    if(kx>=0&&kx<=lastVis){getBar(T,kx,bar);const txt=fdt(bar[0],true),tw=g.measureText(txt).width+12;g.fillStyle=C.mut;g.beginPath();g.roundRect(cl(hv.x-tw/2,padL,plotR-tw),H-padB+2,tw,16,4);g.fill();g.fillStyle='#0b0d12';g.textAlign='center';g.fillText(txt,cl(hv.x,padL+tw/2,plotR-tw/2),H-padB+10);}
  }
  // legenda OHLC
  const kx=hvIn&&hv.x<=plotR?cl(Math.round((hv.x-padL)/step-0.5+first),0,lastVis):last;
  getBar(T,kx,bar);const prevC=kx>0?T.c[kx-1]:bar[1],chg=prevC>0?(bar[4]-prevC)/prevC*100:0,upc=bar[4]>=bar[1]?C.up:C.dn;
  g.textAlign='left';g.textBaseline='middle';g.font=`600 ${fs}px ${FF}`;
  const head=W<420?tfName(T.sec):`${S.name} · ${tfName(T.sec)}`;g.fillStyle=C.mut;g.fillText(head,padL+6,padT+9);let lx=padL+6+g.measureText(head).width+10;
  const parts=W<520?[['C',bar[4]]]:[['O',bar[1]],['H',bar[2]],['L',bar[3]],['C',bar[4]]];
  parts.forEach(([l,v])=>{g.fillStyle=C.faint;g.fillText(l,lx,padT+9);lx+=g.measureText(l).width+3;const s=fp(v);g.fillStyle=upc;g.fillText(s,lx,padT+9);lx+=g.measureText(s).width+8;});
  g.fillStyle=upc;g.fillText(pc(chg,true),lx,padT+9);
  let ly=padT+9+15;g.font=`600 ${fs-1}px ${FF}`;legend.forEach(([t,c])=>{g.fillStyle=c;g.fillText('▬ '+t,padL+6,ly);ly+=13;});
  if(S.pick){g.fillStyle=C.gold;g.textAlign='right';g.font=`700 ${fs}px ${FF}`;g.fillText(S.pick==='start'?'Ketuk candle untuk mulai replay dari sana':'Ketuk chart untuk mengisi '+({entry:'harga entry',sl:'Stop Loss',tp:'Take Profit'}[S.pick]),plotR-8,padT+9);}
}
/* ---------- timeframe buttons ---------- */
function buildTfButtons(){
  const box=$('btTfs');box.innerHTML='';
  const base=S.baseSec||0;
  TFS.forEach(([n,sec])=>{
    const b=document.createElement('button');b.type='button';b.textContent=n;b.dataset.sec=sec;
    const ok=!S.B||(sec>=base&&sec%base===0);b.disabled=!ok;
    if((S.tf||base)===sec)b.classList.add('on');
    b.onclick=()=>{S.tf=sec;b.scrollIntoView({inline:'center',block:'nearest'});box.querySelectorAll('button').forEach(x=>x.classList.toggle('on',+x.dataset.sec===sec));S.view.off=0;S.sig.pos='';dirty();persist();};
    box.appendChild(b);
  });
  const on=box.querySelector('.on');if(on)requestAnimationFrame(()=>{box.scrollLeft=Math.max(0,on.offsetLeft-box.clientWidth/2+on.offsetWidth/2);});
}
function kpi(l,v,cls){return `<div class="metric"><label>${l}</label><strong class="${cls||''}">${v}</strong></div>`;}
function ruleBar(label,val,lim,pctUsed,sub,warn){
  const w=cl(pctUsed,0,100),col=pctUsed>=100?'var(--red)':pctUsed>=100-nz(cfg.buffer)?'var(--amber)':'var(--green)';
  return `<div class="bt-rule"><div class="r1"><span>${label}</span><b>${val} / ${lim}</b></div><div class="riskbar"><i style="width:${w}%;background:${col}"></i></div><small>${sub}</small></div>`;
}
function updateAccount(){
  if(!S.B){$('btKpis').innerHTML='';$('btRules').innerHTML='<small style="color:var(--faint)">Muat data untuk melihat status akun.</small>';$('btRuleState').textContent='—';$('btRuleState').className='tag';return;}
  const k=S.i,eq=equity(k),fl=floating(k),used=usedMargin(k),free=eq-used;
  $('btKpis').innerHTML=kpi('Balance',fm(S.balance))+kpi('Equity',fm(eq),eq>=S.initial?'pos':'neg')+kpi('Floating P/L',fm(fl,true),fl>=0?'pos':'neg')+kpi('Free margin',fm(free))+kpi('Margin terpakai',fm(used))+kpi('Return',pc((eq-S.initial)/S.initial*100,true),eq>=S.initial?'pos':'neg');
  let html='',state='AMAN',cls='tag buy';
  if(!cfg.prop){html='<small style="color:var(--faint)">Aturan prop firm nonaktif (Pengaturan Simulasi).</small>';state='NONAKTIF';cls='tag';}
  else{
    const lim=marginLimit(k);
    html+=ruleBar('Margin rule',fm(used),fm(lim),lim>0?used/lim*100:0,`${f2(cfg.marginPct)}% dari ${cfg.marginBase==='equity'?'equity':'balance'} · pelanggaran = akun gagal`);
    const dLim=S.dayStartEq*nz(cfg.daily)/100,dLoss=Math.max(0,S.dayStartEq-eq);
    html+=ruleBar('Daily loss',fm(dLoss),fm(dLim),dLim>0?dLoss/dLim*100:0,`Batas ${f2(cfg.daily)}% dari equity awal hari (${fm(S.dayStartEq)})`);
    const oLim=S.initial*nz(cfg.overall)/100,ddPeak=cfg.ddBasis==='balance'?(S.balancePeak||S.initial):S.peak,ddFloor=cfg.overallMode==='trailing'?(ddPeak-oLim):(S.initial-oLim),oLoss=Math.max(0,ddPeak-eq);
    const oUsed=cfg.overallMode==='trailing'?Math.max(0,ddPeak-eq):Math.max(0,S.initial-eq);
    html+=ruleBar(cfg.overallMode==='trailing'?'Trailing drawdown':'Static drawdown',fm(oUsed),fm(oLim),oLim>0?oUsed/oLim*100:0,`Floor ${fm(ddFloor)} · ${cfg.overallMode==='trailing'?`peak ${cfg.ddBasis} ${fm(ddPeak)}`:'tetap dari balance awal'} · allowance ${f2(cfg.overall)}%`);
    const tg=S.initial*nz(cfg.target)/100,pr=Math.max(0,eq-S.initial);
    html+=`<div class="bt-rule"><div class="r1"><span>Target profit</span><b>${fm(pr)} / ${fm(tg)}</b></div><div class="riskbar"><i style="width:${cl(tg>0?pr/tg*100:0,0,100)}%;background:var(--gold)"></i></div><small>${S.targetHit?'Target tercapai ✔':'Target '+f2(cfg.target)+'% dari balance awal'}</small></div>`;
    const dayProfits=new Map();let totalNet=0;
    for(const tr of S.closed){totalNet+=nz(tr.pnl);const day=new Date(tr.closeT*1000).toISOString().slice(0,10);dayProfits.set(day,(dayProfits.get(day)||0)+nz(tr.pnl));}
    let bestDay=0;for(const dayProfit of dayProfits.values())bestDay=Math.max(bestDay,dayProfit);const consPct=totalNet>0?bestDay/totalNet*100:0,consLimit=cl(nz(cfg.consistencyPct)||40,1,100),consFail=!!S.targetHit&&totalNet>0&&consPct>consLimit+1e-9;
    html+=`<div class="bt-rule"><div class="r1"><span>Konsistensi profit</span><b>${totalNet>0?f2(consPct)+'%':'—'} / ${f2(consLimit)}%</b></div><div class="riskbar"><i style="width:${cl(consLimit>0?consPct/consLimit*100:0,0,100)}%;background:${consFail?'var(--red)':'var(--green)'}"></i></div><small>${!S.targetHit?'Dievaluasi ketika target profit tercapai.':consFail?'Belum memenuhi rule: profit hari terbesar terlalu dominan.':'Memenuhi rule konsistensi.'} Hari profit terbesar ${fm(bestDay)} · total profit bersih ${fm(totalNet)}.</small></div>`;
    if(S.breach){state='BREACH';cls='tag sell';html+=`<div class="bt-breach"><b>Akun gagal: ${esc(S.breach.type)}</b><br>${esc(S.breach.detail)}<br>Waktu: ${fdt(S.breach.t)}. Tekan <b>Reset</b> untuk mengulang.</div>`;}
    else if((lim>0&&used/lim>=1-nz(cfg.buffer)/100)||(dLim>0&&dLoss/dLim>=.8)||(oLim>0&&oLoss/oLim>=.8)){state='WASPADA';cls='tag warn';}
    if(S.violations.length&&!S.breach)html+=`<div class="bt-breach"><b>${S.violations.length} pelanggaran tercatat</b><br>${S.violations.slice(-3).map(v=>`${fdt(v.t,true)} · ${esc(v.type)}: ${esc(v.detail)}`).join('<br>')}</div>`;
  }
  $('btRules').innerHTML=html;updateDDExplain();$('btRuleState').textContent=state;$('btRuleState').className=cls;
}
function drawEq(){
  const cv=$('btEq'),wrap=cv.parentElement,W=wrap.clientWidth,H=wrap.clientHeight;if(!W||!H)return;
  const dpr=window.devicePixelRatio||1;if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
  const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);const C=pal();
  const d=S.eq;g.font='11px sans-serif';
  if(d.length<2){g.fillStyle=C.faint;g.textAlign='center';g.fillText('Kurva equity muncul setelah replay berjalan',W/2,H/2);return;}
  const padL=8,padR=62,padT=10,padB=18;let lo=Infinity,hi=-Infinity;d.forEach(r=>{lo=Math.min(lo,r[1],r[2]);hi=Math.max(hi,r[1],r[2]);});lo=Math.min(lo,S.initial);hi=Math.max(hi,S.initial);if(hi-lo<1){hi+=1;lo-=1;}const pad=(hi-lo)*.08;lo-=pad;hi+=pad;
  const x=i=>padL+i/(d.length-1)*(W-padL-padR),y=v=>padT+(hi-v)/(hi-lo)*(H-padT-padB);
  g.strokeStyle=C.line;g.lineWidth=1;g.fillStyle=C.faint;g.textAlign='left';g.textBaseline='middle';
  const ps=niceStep((hi-lo)/4);for(let v=Math.ceil(lo/ps)*ps;v<=hi;v+=ps){const yy=Math.round(y(v))+.5;g.beginPath();g.moveTo(padL,yy);g.lineTo(W-padR,yy);g.stroke();g.fillText('$'+Math.round(v).toLocaleString('en-US'),W-padR+6,yy);}
  g.strokeStyle=C.mut;g.setLineDash([4,4]);g.beginPath();g.moveTo(padL,y(S.initial));g.lineTo(W-padR,y(S.initial));g.stroke();g.setLineDash([]);
  const up=d[d.length-1][1]>=S.initial,col=up?C.up:C.dn;
  const grad=g.createLinearGradient(0,padT,0,H-padB);grad.addColorStop(0,col+'55');grad.addColorStop(1,col+'00');
  g.beginPath();d.forEach((r,i)=>{i?g.lineTo(x(i),y(r[1])):g.moveTo(x(i),y(r[1]));});g.lineTo(x(d.length-1),H-padB);g.lineTo(x(0),H-padB);g.closePath();g.fillStyle=grad;g.fill();
  g.beginPath();d.forEach((r,i)=>{i?g.lineTo(x(i),y(r[1])):g.moveTo(x(i),y(r[1]));});g.strokeStyle=col;g.lineWidth=1.6;g.stroke();
  g.beginPath();d.forEach((r,i)=>{i?g.lineTo(x(i),y(r[2])):g.moveTo(x(i),y(r[2]));});g.strokeStyle=C.blue;g.globalAlpha=.8;g.lineWidth=1;g.stroke();g.globalAlpha=1;
  g.fillStyle=col;g.textAlign='left';g.fillText(fm(d[d.length-1][1]),W-padR+6,Math.max(padT+6,Math.min(H-padB-6,y(d[d.length-1][1])-12)));
  g.fillStyle=C.faint;g.textAlign='left';g.textBaseline='alphabetic';g.fillText(fdt(d[0][0],true),padL,H-4);g.textAlign='right';g.fillText(fdt(d[d.length-1][0],true),W-padR,H-4);
}
function pendingTouched(q,k){if(!S.B||k<0||k>=S.n)return false;const B=S.B,hi=B.h[k],lo=B.l[k],spr=sp();if(q.side==='buy')return q.type==='limit'?(lo+spr<=q.price):(hi+spr>=q.price);return q.type==='limit'?(hi>=q.price):(lo<=q.price);}
function updateResults(){
  const st=stats();
  $('btStatInfo').textContent=`${st.n} trade`;
  const m=(l,v,c)=>`<div class="metric"><label>${l}</label><strong class="${c||''}">${v}</strong></div>`;
  $('btStats').innerHTML=m('Net profit',fm(st.net,true),st.net>=0?'pos':'neg')+m('Return',pc(st.ret,true),st.ret>=0?'pos':'neg')+m('Win rate',st.n?f2(st.wr)+'%':'—')+m('Profit factor',st.n?(st.pf===Infinity?'∞':f2(st.pf)):'—')+m('Expectancy',st.n?fm(st.exp,true):'—',st.exp>=0?'pos':'neg')+m('Rata-rata win',st.n?fm(st.avgW):'—','pos')+m('Rata-rata loss',st.n?fm(st.avgL):'—','neg')+m('Avg R',st.avgR!=null?f2(st.avgR)+'R':'—')+m('Max drawdown',`${fm(S.maxDD)} (${f2(S.maxDDpct)}%)`,'neg')+m('Trade terbaik',st.n?fm(st.best,true):'—','pos')+m('Trade terburuk',st.n?fm(st.worst,true):'—','neg')+m('Loss beruntun maks',st.n?String(st.maxL):'—');
  $('btEqInfo').textContent=S.eq.length>1?`${fm(S.initial)} → ${fm(S.eq[S.eq.length-1][1])}`:'';
  const tb=$('btTrades'),prevOpen=new Set();
  tb.querySelectorAll('tr.open[data-tid]').forEach(r=>prevOpen.add(r.dataset.tid));
  let h='<thead><tr><th>#</th><th>Tipe</th><th>Lot</th><th>Buka</th><th>Entry</th><th>Tutup</th><th>Exit</th><th>Alasan</th><th>R</th><th>P/L</th></tr></thead><tbody>';
  const rows=S.closed.slice(-200).reverse();
  rows.forEach((t,ix)=>{
    const rv=t.R!=null?Number(t.R):((t.sl>0&&t.entry>0&&t.lots>0&&nz(cfg.contract)>0)?(t.pnl/(Math.abs(t.entry-t.sl)*t.lots*nz(cfg.contract))):NaN);
    const cls=(t.pnl>0?'win':t.pnl<0?'loss':'be')+(ix>=20?' btd-x':'')+(prevOpen.has(String(t.id))?' open':'');
    h+=`<tr class="${cls}" data-tid="${t.id}"><td data-label="#" class="mono">${t.id}</td><td data-label="Tipe"><span class="tag ${t.side}">${t.side}</span></td><td data-label="Lot" class="mono">${f2(t.lots)}</td><td data-label="Buka" class="mono">${fdt(t.openT,true)}</td><td data-label="Entry" class="mono">${fp(t.entry)}</td><td data-label="Tutup" class="mono">${fdt(t.closeT,true)}</td><td data-label="Exit" class="mono">${fp(t.exit)}</td><td data-label="Alasan">${esc(t.reason)}</td><td data-label="R" class="mono ${Number.isFinite(rv)?(rv>0?'pos':rv<0?'neg':''):''}">${Number.isFinite(rv)?f2(rv)+'R':'—'}</td><td data-label="P/L" class="mono ${t.pnl>=0?'pos':'neg'}">${fm(t.pnl,true)}</td></tr>`;
  });
  if(!S.closed.length)h+='<tr><td colspan="10" class="empty" style="color:var(--faint)">Belum ada trade tertutup.</td></tr>';
  tb.innerHTML=h+'</tbody>';
  const sum=$('btHistSum');
  if(sum){const w=S.closed.filter(t=>t.pnl>0).length,l=S.closed.filter(t=>t.pnl<0).length;sum.innerHTML=S.closed.length?`<span>Total <b>${S.closed.length}</b></span><span class="pos">Win <b>${w}</b></span><span class="neg">Loss <b>${l}</b></span><span>Net <b class="${st.net>=0?'pos':'neg'}">${fm(st.net,true)}</b></span>`:'<span>Belum ada trade tertutup.</span>';}
  const bh=$('btdBadgeHist');if(bh){bh.textContent=S.closed.length;bh.hidden=!S.closed.length;}
  const hc=$('btHistCard'),mo=$('btHistMore');
  if(hc&&mo){const hid=Math.max(0,rows.length-20);mo.hidden=!hid||hc.dataset.hall==='1';mo.textContent=`Tampilkan ${hid} trade lainnya`;}
}
function setText(el,t){if(el&&el.__t!==t){el.__t=t;el.textContent=t;}}
function updateMini(){
  if(!S.B){setText($('btMini'),'—');return;}
  const eq=equity(S.i),fl=floating(S.i),used=usedMargin(S.i),lim=marginLimit(S.i);
  const el=$('btMini'),h=`<span>Equity <b class="${eq>=S.initial?'pos':'neg'}">${fm(eq)}</b></span><span>Float <b class="${fl>=0?'pos':'neg'}">${fm(fl,true)}</b></span><span>Margin <b>${lim>0?f2(used/lim*100):'0.00'}%</b></span>`;
  if(el.__h!==h){el.__h=h;el.innerHTML=h;}
}
let accSig='';
function updateTicket(){
  const bid=S.B?px():0,ask=bid+sp(),set=(id,t)=>{const b=$(id)&&$(id).querySelector('b');setText(b,t);};
  if(!S.B){['btBuy','btQBuy','btSell','btQSell'].forEach(id=>set(id,'—'));setText($('btPrice'),'—');setText($('btMaxLot'),'Muat data untuk melihat lot maksimal.');return;}
  set('btBuy',fp(ask));set('btQBuy',fp(ask));set('btSell',fp(bid));set('btQSell',fp(bid));setText($('btPrice'),fp(bid));
  const ql=$('btQLot');if(ql&&document.activeElement!==ql&&ql.value!==$('btLots').value)ql.value=$('btLots').value;
  const mi=maxLotInfo(),box=$('btMaxLot');
  if(!mi){setText(box,'—');return;}
  const lim=cfg.prop?`Lot tambahan maks (margin rule ${f2(cfg.marginPct)}%): <b>${f2(mi.max)}</b> · aman: <b>${f2(mi.safe)}</b> <button class="btn" type="button" id="btUseMax">Pakai ${f2(mi.safe)}</button>`:`Lot maks sesuai free margin: <b>${f2(mi.freeLots)}</b>`;
  const h=lim+`<br><span style="color:var(--faint)">Margin per lot ${fm(mi.mpl)} · terpakai ${fm(mi.used)} dari batas ${fm(mi.lim)}</span>`;
  if(box.__h!==h){box.__h=h;box.innerHTML=h;const u=$('btUseMax');if(u)u.onclick=()=>setLots(Math.max(0.01,mi.safe));}
}
function updateStatus(){
  if(!S.B){setText($('btStatus'),'Muat data untuk mulai replay.');$('btProg').style.width='0%';return;}
  const el=$('btStatus'),h=`<span><b>${fdt(S.B.t[S.i])}</b> UTC</span><span>Candle <b>${(S.i+1).toLocaleString('en-US')}</b>/${S.n.toLocaleString('en-US')}</span><span>${S.playing?'▶ berjalan':'⏸ jeda'}</span>`;
  if(el.__h!==h){el.__h=h;el.innerHTML=h;}
  $('btProg').style.width=(S.i/Math.max(1,S.n-1)*100).toFixed(2)+'%';
}
function updatePos(){
  const sig=S.pos.map(p=>[p.id,p.side,p.lots,p.entry,p.sl,p.tp].join(':')).join(',')+'|'+S.pend.map(q=>[q.id,q.side,q.type,q.lots,q.price,q.sl,q.tp].join(':')).join(',')+'|'+(S.sel?S.sel.kind+S.sel.id:'');
  const bp=$('btdBadgePos');
  if(bp){const c=S.pos.length+S.pend.length;if(bp.__c!==c){const up=bp.__c!=null&&c>bp.__c;bp.__c=c;bp.textContent=c;bp.hidden=!c;if(up){bp.classList.remove('pulse');void bp.offsetWidth;bp.classList.add('pulse');}}}
  const tbl=$('btPosTable');
  if(sig!==S.sig.pos){
    S.sig.pos=sig;
    const isS=(k,id)=>S.sel&&S.sel.kind===k&&S.sel.id===id;
    let h='<thead><tr><th>#</th><th>Status</th><th>Tipe</th><th>Lot</th><th>Entry / Trigger</th><th>SL</th><th>TP</th><th>P/L</th><th>Aksi</th></tr></thead><tbody>';
    S.pos.forEach(p=>{const fl=floatPnl(p,S.i);h+=`<tr class="${isS('pos',p.id)?'sel':''}"><td data-label="#" class="mono">#${p.id}</td><td data-label="Status"><span class="tag buy">TERISI</span></td><td data-label="Tipe"><span class="tag ${p.side}">${p.side.toUpperCase()}</span></td><td data-label="Lot" class="mono">${f2(p.lots)}</td><td data-label="Entry" class="mono">${fp(p.entry)}</td><td data-label="SL"><input class="sel bt-mini" data-f="sl" data-id="${p.id}" type="number" step="any" value="${p.sl>0?p.sl:''}" placeholder="—" aria-label="SL posisi ${p.id}"></td><td data-label="TP"><input class="sel bt-mini" data-f="tp" data-id="${p.id}" type="number" step="any" value="${p.tp>0?p.tp:''}" placeholder="—" aria-label="TP posisi ${p.id}"></td><td data-label="P/L" class="mono ${fl>=0?'pos':'neg'}" data-pl="${p.id}">${fm(fl,true)}</td><td data-label="Aksi" class="btx-acts"><button class="btn" data-select-pos="${p.id}" type="button">Pilih</button><button class="btn" data-be="${p.id}" type="button">BE</button><button class="btn" data-rev="${p.id}" type="button" title="Balik arah">⇄ Balik</button><button class="btn danger" data-close="${p.id}" type="button">Tutup</button></td></tr>`;});
    S.pend.forEach(q=>{const hit=pendingTouched(q,S.i);h+=`<tr class="${isS('pend',q.id)?'sel':''}"><td data-label="#" class="mono">#${q.id}</td><td data-label="Status"><span class="tag ${hit?'buy':'warn'}" data-pstatus="${q.id}">${hit?'TRIGGER':'MENUNGGU'}</span></td><td data-label="Tipe"><span class="tag ${q.side}">${q.side.toUpperCase()} ${q.type.toUpperCase()}</span></td><td data-label="Lot" class="mono">${f2(q.lots)}</td><td data-label="Trigger" class="mono">${fp(q.price)}<small data-pdist="${q.id}" style="display:block;color:var(--faint)">${fm(Math.abs(q.price-px()))} dari harga</small></td><td data-label="SL" class="mono">${q.sl>0?fp(q.sl):'—'}</td><td data-label="TP" class="mono">${q.tp>0?fp(q.tp):'—'}</td><td data-label="P/L" class="mono" style="color:var(--faint)">Belum terisi</td><td data-label="Aksi" class="btx-acts"><button class="btn" data-select-pend="${q.id}" type="button">Pilih</button><button class="btn" data-flip="${q.id}" type="button" title="Balik arah">⇄ Balik</button><button class="btn danger" data-cancel="${q.id}" type="button">Batalkan</button></td></tr>`;});
    if(!S.pos.length&&!S.pend.length)h+='<tr><td colspan="9" class="empty" style="color:var(--faint)">Belum ada posisi atau pending order. Tekan tombol + di sumbu harga chart untuk memasang Buy/Sell Limit/Stop.</td></tr>';
    tbl.innerHTML=h+'</tbody>';
  }
  S.pos.forEach(p=>{const c=tbl.querySelector(`[data-pl="${p.id}"]`);if(c){const v=floatPnl(p,S.i);c.textContent=fm(v,true);c.className='mono '+(v>=0?'pos':'neg');}});
  S.pend.forEach(q=>{const st=tbl.querySelector(`[data-pstatus="${q.id}"]`),di=tbl.querySelector(`[data-pdist="${q.id}"]`),hit=pendingTouched(q,S.i);if(st){st.textContent=hit?'TRIGGER':'MENUNGGU';st.className='tag '+(hit?'buy':'warn');}if(di)di.textContent=`${fm(Math.abs(q.price-px()))} dari harga`;});
}
let frameN=0;
function frame(){
  S.raf=0;
  if(S.full&&!root.classList.contains('active'))setFull(false);
  if(!root.classList.contains('active')&&!S.force)return;
  S.dirty=false;frameN++;
  drawChart();updateStatus();updateMini();updateTicket();updatePos();
  const sg=[S.i,S.pos.length,S.pend.length,S.balance.toFixed(2),S.B?floating(S.i).toFixed(2):0,S.breach?1:0,S.violations.length,S.targetHit,JSON.stringify(cfg)].join('|');
  if(sg!==accSig){accSig=sg;updateAccount();}
  if(S.menu)renderMenu(false);
  if(S.sig.closed!==S.closed.length){S.sig.closed=S.closed.length;updateResults();drawEq();}
  else if(frameN%8===0){drawEq();}
}

/* ---------- menu "+" di harga ---------- */
function openMenu(price){
  if(!S.B||!geo)return;if(S.breach)return msg('Akun sudah breach. Tekan Reset.','err');
  S.menu={price:rp(price)};S.cur=null;S.uiT=performance.now();renderMenu(true);dirty();
}
function closeMenu(){S.menu=null;const m=$('btMenu');if(m){m.hidden=true;m.__sig='';}dirty();}
function renderMenu(force){
  const m=$('btMenu');if(!m)return;
  if(!S.menu||!geo||!S.B){m.hidden=true;return;}
  const price=S.menu.price,bid=px(),ask=bid+sp(),lots=menuLots(),diff=price-(price>=bid?ask:bid);
  const sig=[price,lots,!!cfg.autoBr,fp(bid),fp(ask)].join('|');
  if(!force&&m.__sig===sig&&!m.hidden)return;m.__sig=sig;
  // Selalu tampilkan keempat tipe pending. Saat dipilih, tipe akan disesuaikan
  // dengan sisi harga terhadap market agar BUY/SELL STOP/LIMIT semuanya bisa dipakai.
  const choices=[['buy','limit'],['buy','stop'],['sell','limit'],['sell','stop']];
  const row=([side,type])=>{const c=side==='buy'?'buy':'sell';return `<button type="button" class="btx-opt ${c}" data-m="pend-choice:${side}:${type}"><span>${side.toUpperCase()} ${type.toUpperCase()}</span><b>${f2(lots)} @ ${fp(price)}</b></button>`;};
  let h=`<div class="btx-mh"><div><small>Harga entry dipilih</small><b>${fp(price)}</b><em class="${diff>=0?'pos':'neg'}">${diff>=0?'+':'−'}${fp(Math.abs(diff))} dari market</em></div><button type="button" class="btx-x" data-m="x" aria-label="Tutup">✕</button></div>`;
  h+=`<div class="btx-lotrow"><span>Lot</span><div class="btx-lot"><button type="button" data-m="lot-">−</button><b>${f2(lots)}</b><button type="button" data-m="lot+">+</button></div></div>`;
  h+=choices.map(row).join('');
  h+=`<div class="btx-mkt"><button type="button" class="buy" data-m="mkt:buy">Buy market<b>${fp(ask)}</b></button><button type="button" class="sell" data-m="mkt:sell">Sell market<b>${fp(bid)}</b></button></div>`;
  h+=`<label class="btx-chk"><input type="checkbox" data-m="br" ${cfg.autoBr?'checked':''}> SL/TP otomatis (${$('btAutoSL')&&nz($('btAutoSL').value)>0?'jarak manual':'ATR'} × RR ${rrValue()??1.5})</label>`;
  m.innerHTML=h;m.hidden=false;
  const y=geo.y(price);
  if(window.innerWidth<=760){
    m.classList.add('sheet');
    m.style.left='6px';m.style.right='6px';m.style.width='auto';
    const up=y>geo.H/2;
    m.style.top=up?'6px':'auto';m.style.bottom=up?'auto':'6px';
  }else{
    m.classList.remove('sheet');m.style.right='';m.style.bottom='';m.style.width='';
    const w=m.offsetWidth,hh=m.offsetHeight;
    m.style.left=Math.max(6,Math.min(geo.padL+geo.cw-w-8,geo.W-w-6))+'px';
    m.style.top=cl(y-hh/2,6,Math.max(6,geo.H-hh-6))+'px';
  }
}
function menuClick(e){
  // Menu memakai pointerdown stopPropagation; jangan menolak klik pertama pada order.
  const b=e.target.closest('[data-m]');if(!b)return;const a=b.dataset.m;
  if(a==='x')return closeMenu();
  if(a==='lot+'||a==='lot-'){const v=menuLots(),st=v>=1?0.5:v>=0.1?0.1:0.01;return setLots(a==='lot+'?v+st:v-st);}
  if(a==='br'){cfg.autoBr=b.checked;saveCfg();return renderMenu(true);}
  if(a.startsWith('pend-choice:')){
    const [,side,requested]=a.split(':');
    const price=S.menu?.price;if(!(price>0))return closeMenu();
    const valid=pendTypeFor(side,price);
    if(!valid){return msg(`Harga ${fp(price)} terlalu dekat dengan market. Pilih Buy/Sell Market atau ketuk harga lain.`,'err');}
    const actual=valid;
    if(actual!==requested)msg(`${side.toUpperCase()} ${requested.toUpperCase()} tidak sesuai posisi harga; digunakan ${side.toUpperCase()} ${actual.toUpperCase()} agar order valid.`,'ok');
    return placeFromMenu(side,actual);
  }
  if(a.startsWith('pend:')){const [,side,type]=a.split(':');return placeFromMenu(side,type);}
  if(a.startsWith('mkt:'))return marketFromMenu(a.split(':')[1]);
}

/* ---------- bar seleksi drawing ---------- */
const DCOL=['#ffc94a','#5aa8ff','#2df5a3','#ff4b6e','#ffffff'];
function renderSelBar(){
  const el=$('btSelBar');if(!el)return;
  const d=S.selDraw!=null?S.drawings[S.selDraw]:null;
  if(!d){el.hidden=true;return;}
  const isPos=d.type==='long'||d.type==='short';
  el.innerHTML=DCOL.map(c=>`<button type="button" class="btx-dot${d.color===c?' on':''}" data-c="${c}" style="background:${c}" aria-label="Warna"></button>`).join('')+(isPos?`<button type="button" class="btx-sbtn" data-sb="order">Pasang order</button>`:'')+`<button type="button" class="btx-sbtn del" data-sb="del" aria-label="Hapus drawing">🗑 Hapus</button>`;
  el.hidden=false;S.uiT=performance.now();
}
function deleteDrawing(i){if(!S.drawings[i])return;S.drawings.splice(i,1);S.selDraw=null;renderSelBar();renderDrawingList();dirty();persist();}
function orderFromDrawing(d){
  if(!ready())return;const side=d.type==='long'?'buy':'sell',lots=menuLots(),entry=rp(d.p1),bid=px(),ask=bid+sp();
  const mk=Math.abs(entry-(side==='buy'?ask:bid))<=band();
  const q=mk?openMarket(side,lots,rp(d.sl),rp(d.tp)):createPending(side,pendTypeFor(side,entry)||'limit',entry,lots,rp(d.sl),rp(d.tp));
  if(q)setSel(mk?'pos':'pend',q.id);
}
function renderDrawingList(){
  const box=$('btDrawingList');if(!box)return;
  if(!S.drawings.length){box.innerHTML='<span class="btx-dl-empty">Belum ada drawing. Pilih satu di chart untuk memindah, mengubah warna, atau menghapusnya.</span>';return;}
  const names={trend:'Trendline',ray:'Ray',hline:'Horizontal',vline:'Vertical',rect:'Zona',fib:'Fibonacci',measure:'Ukur',long:'Long',short:'Short'};
  box.innerHTML=S.drawings.map((d,i)=>`<span class="btx-chip ${S.selDraw===i?'selected':''}"><button type="button" class="nm" data-sel-drawing="${i}">${i+1}. ${names[d.type]||d.type}</button><button type="button" data-del-drawing="${i}" aria-label="Hapus drawing ${i+1}" title="Hapus">×</button></span>`).join('');
}

/* ---------- alat gambar ---------- */
const HELP={cursor:'Cursor: ketuk harga pada chart untuk membuka popup order; tombol + sumbu harga juga tersedia. Seret untuk menggeser chart/garis order. Tekan lalu seret label posisi (BUY/SELL) ke bawah atau atas entry untuk membuat SL atau TP.',trend:'Trendline: ketuk dua titik atau seret.',ray:'Ray: ketuk dua titik atau seret.',hline:'Garis horizontal: ketuk chart.',vline:'Garis vertikal: ketuk chart.',rect:'Zona: ketuk dua titik atau seret.',fib:'Fibonacci: titik 1 = Body (1.000), titik 2 = Wick (0.000).',measure:'Ukur: ketuk dua titik untuk jarak harga, % dan waktu.',long:'Long position: ketuk chart untuk menaruh entry/SL/TP, lalu seret handle.',short:'Short position: ketuk chart untuk menaruh entry/SL/TP, lalu seret handle.'};
function setTool(t){
  S.drawTool=t;S.drawDraft=null;if(t!=='cursor'){S.cur=null;closeMenu();}
  document.querySelectorAll('#btCard [data-draw]').forEach(x=>x.classList.toggle('on',x.dataset.draw===t));
  const hp=$('btDrawHelp');if(hp)hp.textContent=HELP[t]||'';
  if(S.pick)setPick(S.pick);
  dirty();
}
const barAtX=x=>cl(Math.round((x-geo.padL)/geo.step-0.5+geo.first),0,geo.last);
function snapPoint(p){
  const k=barAtX(p.x);let price=geo.priceAt(p.y);
  if(S.magnet){const b=getBar(geo.T,k,[0,0,0,0,0]);let best=null,bd=24;[b[1],b[2],b[3],b[4]].forEach(v=>{const dd=Math.abs(geo.y(v)-p.y);if(dd<bd){bd=dd;best=v;}});if(best!=null)price=best;}
  return {k,i:geo.T.s[k],price};
}
function mkDraw(tool,pt){return {type:tool,i1:pt.i,p1:pt.price,i2:pt.i,p2:pt.price,color:DCOL[0],id:S.dragId++};}
function mkPos(tool,pt){const dist=defSLDist(),dir=tool==='long'?1:-1,k2=Math.min(geo.T.s.length-1,pt.k+10);return {type:tool,i1:pt.i,i2:geo.T.s[k2],p1:rp(pt.price),p2:rp(pt.price),sl:rp(pt.price-dir*dist),tp:rp(pt.price+dir*dist*2),color:tool==='long'?'#2df5a3':'#ff4b6e',id:S.dragId++};}
function finishDraw(d){
  if(d.type==='measure')S.drawings=S.drawings.filter(x=>x.type!=='measure');
  S.drawings.push(d);S.selDraw=S.drawings.length-1;S.sel=null;syncTicketFromSel();
  setTool('cursor');renderSelBar();renderDrawingList();dirty();persist();
}
function segDist(px_,py,x1,y1,x2,y2,ray){const dx=x2-x1,dy=y2-y1,l=dx*dx+dy*dy;let t=l?((px_-x1)*dx+(py-y1)*dy)/l:0;t=ray?Math.max(0,t):cl(t,0,1);return Math.hypot(px_-(x1+t*dx),py-(y1+t*dy));}
function bodyHit(d,p,thr){
  const T=geo.T,X=i=>geo.x(T.bidx[cl(Math.round(i),0,S.n-1)]),x1=X(d.i1),x2=X(d.i2??d.i1),y1=geo.y(d.p1),y2=geo.y(d.p2??d.p1);
  switch(d.type){
    case 'hline':return Math.abs(p.y-y1)<=thr;
    case 'vline':return Math.abs(p.x-x1)<=thr;
    case 'trend':return segDist(p.x,p.y,x1,y1,x2,y2,false)<=thr;
    case 'ray':return segDist(p.x,p.y,x1,y1,x2,y2,true)<=thr;
    case 'rect':case 'measure':return p.x>=Math.min(x1,x2)-thr&&p.x<=Math.max(x1,x2)+thr&&p.y>=Math.min(y1,y2)-thr&&p.y<=Math.max(y1,y2)+thr;
    case 'fib':if(p.x<Math.min(x1,x2)-thr||p.x>Math.max(x1,x2)+thr)return false;return FIB_LEVELS.some(([,r])=>Math.abs(p.y-geo.y(d.p2+(d.p1-d.p2)*r))<=thr);
    case 'long':case 'short':{const xa=Math.min(x1,x2),xb=Math.max(Math.max(x1,x2),xa+70),ya=Math.min(geo.y(d.sl),geo.y(d.tp)),yb=Math.max(geo.y(d.sl),geo.y(d.tp));return p.x>=xa&&p.x<=xb&&p.y>=ya&&p.y<=yb;}
  }
  return false;
}
function drawHit(p){
  const thr=S.touch?14:7,hr=S.touch?18:10;
  if(S.selDraw!=null&&S.drawings[S.selDraw]){for(const h of drawingHandles(S.drawings[S.selDraw]))if(Math.hypot(p.x-h.x,p.y-h.y)<=hr)return {idx:S.selDraw,part:h.n};}
  for(let i=S.drawings.length-1;i>=0;i--)if(bodyHit(S.drawings[i],p,thr))return {idx:i,part:'body'};
  return null;
}
function dragDraw(dd,p){
  const d=S.drawings[dd.idx];if(!d)return;const pt=snapPoint(p),o=dd.orig,T=geo.T,part=dd.part;
  if(part==='body'){
    const dk=pt.k-dd.k0,dz=geo.priceAt(p.y)-dd.price0,mv=i=>T.s[cl(T.bidx[cl(Math.round(i),0,S.n-1)]+dk,0,T.s.length-1)];
    d.i1=mv(o.i1);d.i2=mv(o.i2??o.i1);d.p1=o.p1+dz;d.p2=(o.p2??o.p1)+dz;if(o.sl)d.sl=o.sl+dz;if(o.tp)d.tp=o.tp+dz;
  }else if(part==='p1'){d.i1=pt.i;d.p1=pt.price;}
  else if(part==='p2'){d.i2=pt.i;d.p2=pt.price;}
  else if(part==='entry'){const dz=pt.price-o.p1;d.i1=pt.i;d.p1=pt.price;d.sl=o.sl+dz;d.tp=o.tp+dz;}
  else if(part==='sl'){const v=pt.price;if(d.type==='long'?v<d.p1:v>d.p1)d.sl=v;}
  else if(part==='tp'){const v=pt.price;if(d.type==='long'?v>d.p1:v<d.p1)d.tp=v;}
  else if(part==='right'){d.i2=pt.i;}
}
function syncTicketTP(){
  if(S.sel)return;const e=nz($('btEntry').value)||px(),sl=nz($('btSL').value),rr=rrValue();
  if(rr==null||!(e>0&&sl>0)||e===sl)return;const tp=autoTpFromSL(e,sl,sl<e?'buy':'sell');if(tp!=null)$('btTP').value=tp.toFixed(S.dec||2);
}
function setPick(k){
  S.pick=(S.pick===k)?null:k;
  document.querySelectorAll('#view-backtest .bt-pick').forEach(b=>b.classList.toggle('on',b.dataset.pick===S.pick));
  $('btPickStart')?.classList.toggle('on',S.pick==='start');
  $('btChart').parentElement.classList.toggle('picking',!!S.pick);dirty();
}
function handlePick(p){
  const pt=snapPoint(p);
  if(S.pick==='start'){
    const baseIdx=geo.T.s[pt.k];
    if(Number.isFinite(baseIdx)&&baseIdx<S.n-1){pause();const hasTrades=S.closed.length||S.pos.length||S.pend.length;if(hasTrades){setPick(null);msg('Awal replay tidak diubah agar transaksi tidak terhapus. Gunakan tombol ◀−1 untuk mundur sambil memulihkan keadaan transaksi, atau Reset jika memang ingin menghapus sesi.','err');return;}S.start=baseIdx;resetSession(baseIdx);$('btJump').value=toLocal(S.B.t[baseIdx]);msg(`Awal replay dipindahkan ke ${fdt(S.B.t[baseIdx])} UTC.`,'ok');}
    else msg('Pilih candle yang memiliki data setelahnya.','err');
    setPick(null);
  }else{
    const f={entry:'entry',sl:'sl',tp:'tp'}[S.pick],id={entry:'btEntry',sl:'btSL',tp:'btTP'}[S.pick];
    $(id).value=rp(geo.priceAt(p.y)).toFixed(S.dec);setPick(null);
    if(S.sel)ticketEdit(f);else if(f==='sl')syncTicketTP();
  }
  dirty();
}
function runAct(a){
  switch(a.t){
    case 'chip':openMenu(a.price);break;
    case 'sel':setSel(a.kind,a.id);break;
    case 'close':closeById(a.id);break;
    case 'rev':reverseById(a.id);break;
    case 'cancel':cancelById(a.id);break;
    case 'flip':flipPending(a.id);break;
    case 'addsl':addLevel(a.kind,a.id,'sl');break;
    case 'addtp':addLevel(a.kind,a.id,'tp');break;
    case 'rmsl':removeLevel(a.kind,a.id,'sl');break;
    case 'rmtp':removeLevel(a.kind,a.id,'tp');break;
  }
}
function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}
function exportCsv(){
  if(!S.closed.length)return msg('Belum ada trade untuk diekspor.','err');
  const hd='id,side,lots,open_time,entry,close_time,exit,sl,tp,reason,R,commission,pnl';
  const rows=S.closed.map(t=>[t.id,t.side,t.lots,new Date(t.openT*1000).toISOString(),t.entry,new Date(t.closeT*1000).toISOString(),t.exit,t.sl,t.tp,t.reason,t.R!=null?t.R.toFixed(3):'',t.comm.toFixed(2),t.pnl.toFixed(2)].join(','));
  download(`backtest_${(S.name||'data').replace(/\W+/g,'_')}.csv`,new Blob([[hd,...rows].join('\n')],{type:'text/csv'}));
}
async function exportPng(){
  if(!S.B)return msg('Muat data dulu.','err');
  try{if(document.fonts&&document.fonts.ready)await document.fonts.ready;}catch(e){}
  const eng=window.GBC_CERT_ENGINE;
  const theme=eng&&typeof eng.getTheme==='function'?eng.getTheme('BACKTEST'):{
    brand:{monogram:'GB',name:'GOLDEN BREAK CAPITAL'},
    palette:{bgTop:'#161A1E',bgMid:'#101214',bgBottom:'#0C0E10',surface:'#1C2024',surfaceAlt:'#14171B',border:'rgba(197,164,109,0.28)',borderSoft:'rgba(242,239,232,0.10)',goldLight:'#EFE2BC',goldMid:'#C5A46D',goldDark:'#8C6B32',textMain:'#F2EFE8',textMuted:'#A5A7A8',textFaint:'#74787D',positive:'#34D399',negative:'#EF6270',glowColor:'rgba(197,164,109,0.10)'},
    fonts:{headline:'"Playfair Display",Georgia,serif',body:'"DM Sans","Inter",system-ui,sans-serif',display:'"DM Sans","Inter",sans-serif',mono:'"JetBrains Mono",ui-monospace,monospace'}
  };
  const PAL=theme.palette,FNT=theme.fonts,BRD=theme.brand||{monogram:'GB',name:'GOLDEN BREAK CAPITAL'};
  const W=1200,H=675,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d'),st=stats();
  const UI=FNT.body,HD=FNT.headline,MN=FNT.mono;

  if(eng&&typeof eng.drawCanvasFrame==='function'){
    await eng.drawCanvasFrame(g,W,H,{type:'BACKTEST',valid:!S.breach});
  }else{
    g.fillStyle=PAL.bgMid;g.fillRect(0,0,W,H);
  }

  const txt=(t,x,y,sz,col,wt,al,fam)=>{g.font=`${wt||500} ${sz}px ${fam||UI}`;g.fillStyle=col;g.textAlign=al||'left';g.textBaseline='alphabetic';g.fillText(t,x,y);};

  const mgG=eng&&eng.makeGoldGradient?eng.makeGoldGradient(g,72,62,118,108,PAL):PAL.goldMid;
  g.fillStyle=mgG;g.beginPath();g.roundRect(72,64,46,46,11);g.fill();
  txt(BRD.monogram||'GB',95,95,20,PAL.bgMid,800,'center',HD);
  txt('Backtest Performance Report',132,87,28,PAL.textMain,700,'left',HD);
  txt(`${S.name}  ·  ${tfName(S.baseSec)}  ·  ${fdt(S.B.t[S.start],true)} → ${fdt(S.B.t[S.i],true)} UTC`,132,109,13.5,PAL.textMuted,500,'left',MN);

  if(eng&&typeof eng.drawEmblem==='function'){
    await eng.drawEmblem(g,{cx:W-116,cy:108,w:72,h:90,type:'BACKTEST',plateText:S.targetHit?'PASSED':(S.breach?'BREACH':(theme.plateText||'BACKTEST'))});
  }

  g.strokeStyle=PAL.border;g.lineWidth=1;g.beginPath();g.moveTo(72,132);g.lineTo(W-176,132);g.stroke();

  const up=S.balance>=S.initial,col=up?PAL.positive:PAL.negative;
  txt('NET PROFIT',72,168,12.5,PAL.goldMid,700,'left',MN);
  txt(fm(st.net,true),72,228,56,col,700,'left',MN);
  txt(`${pc(st.ret,true)}  dari modal awal ${fm(S.initial)}`,72,256,14.5,PAL.textMuted,500,'left',UI);

  const items=[
    ['TRADES',String(st.n),PAL.textMain],
    ['WIN RATE',st.n?f2(st.wr)+'%':'—',PAL.textMain],
    ['PROFIT FACTOR',st.n?(st.pf===Infinity?'∞':f2(st.pf)):'—',PAL.goldLight],
    ['EXPECTANCY',st.n?fm(st.exp,true):'—',st.exp>=0?PAL.positive:PAL.negative],
    ['MAX DRAWDOWN',f2(S.maxDDpct)+'%',PAL.negative],
    ['AVG R-MULT',st.avgR!=null?f2(st.avgR)+'R':'—',PAL.textMain]
  ];
  items.forEach((m,i)=>{
    const x=72+(i%3)*186,y=288+Math.floor(i/3)*84;
    g.fillStyle=PAL.surface;g.beginPath();g.roundRect(x,y,174,72,11);g.fill();
    g.strokeStyle=PAL.borderSoft;g.lineWidth=1;g.stroke();
    txt(m[0],x+14,y+25,11,PAL.textMuted,700,'left',MN);
    txt(m[1],x+14,y+54,22,m[2],700,'left',MN);
  });

  const ex=668,ey=184,ew=460,eh=260;
  g.fillStyle=PAL.surfaceAlt;g.beginPath();g.roundRect(ex-18,ey-32,ew+36,eh+64,14);g.fill();
  g.strokeStyle=PAL.border;g.lineWidth=1.1;g.stroke();
  txt('EQUITY CURVE',ex,ey-10,12,PAL.goldMid,700,'left',MN);
  txt(`${fm(S.initial)} → ${fm(S.balance)}`,ex+ew,ey-10,12,col,700,'right',MN);
  const d=S.eq;
  if(d.length>1){
    let lo=S.initial,hi=S.initial;d.forEach(r=>{lo=Math.min(lo,r[1]);hi=Math.max(hi,r[1]);});
    if(hi-lo<1){hi+=1;lo-=1;}const pd=(hi-lo)*.1;lo-=pd;hi+=pd;
    const X=i=>ex+i/(d.length-1)*ew,Y=v=>ey+10+(hi-v)/(hi-lo)*(eh-20);
    g.strokeStyle=PAL.borderSoft;g.lineWidth=1;
    for(let k=0;k<=3;k++){const yy=ey+10+(eh-20)*k/3;g.beginPath();g.moveTo(ex,yy);g.lineTo(ex+ew,yy);g.stroke();}
    g.strokeStyle=PAL.border;g.setLineDash([5,5]);g.beginPath();g.moveTo(ex,Y(S.initial));g.lineTo(ex+ew,Y(S.initial));g.stroke();g.setLineDash([]);
    const gr=g.createLinearGradient(0,ey,0,ey+eh);gr.addColorStop(0,col+'44');gr.addColorStop(1,col+'00');
    g.beginPath();d.forEach((r,i)=>{i?g.lineTo(X(i),Y(r[1])):g.moveTo(X(i),Y(r[1]));});g.lineTo(X(d.length-1),ey+eh);g.lineTo(X(0),ey+eh);g.closePath();g.fillStyle=gr;g.fill();
    g.beginPath();d.forEach((r,i)=>{i?g.lineTo(X(i),Y(r[1])):g.moveTo(X(i),Y(r[1]));});g.strokeStyle=col;g.lineWidth=2.4;g.stroke();
  }

  g.strokeStyle=PAL.border;g.lineWidth=1;g.beginPath();g.moveTo(72,H-102);g.lineTo(W-72,H-102);g.stroke();
  txt(`${BRD.name||'GOLDEN BREAK CAPITAL'}  ·  Spread ${fp(sp())}  ·  Komisi ${fm(cfg.comm)}/lot  ·  Leverage 1:${cfg.leverage}${cfg.prop?`  ·  Margin ${f2(cfg.marginPct)}%`:''}`,72,H-74,12,PAL.textMuted,500,'left',MN);
  txt('Simulasi historis · bukan jaminan hasil nyata',W-72,H-74,12,PAL.textFaint,500,'right',UI);
  cv.toBlob(b=>b&&download(`backtest_${(S.name||'data').replace(/\W+/g,'_')}.png`,b),'image/png');
}
const idb={open(){return new Promise((res,rej)=>{if(!window.indexedDB)return rej(new Error('no idb'));const r=indexedDB.open('ffx_bt',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});},
  async get(k){const db=await this.open();return new Promise((res,rej)=>{const q=db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});},
  async set(k,v){const db=await this.open();return new Promise((res,rej)=>{const tx=db.transaction('kv','readwrite');tx.objectStore('kv').put(v,k);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);});}};

/* Firestore backup: keeps chart candles, drawings, simulation settings and trade state.
   Cloud writes are scoped to the authenticated Firebase UID and split into small docs. */
let cloudSaveTimer=0, cloudBusy=false;
const cloudDb=()=>{try{return window.firebase&&firebase.apps&&firebase.apps.length&&firebase.firestore?firebase.firestore():null}catch(e){return null}};
const cloudUser=()=>{try{return firebase.auth&&firebase.auth().currentUser||null}catch(e){return null}};
function cloudSessionBadge(){
 try{
  const b=$('btCloudAuthToggle');if(!b)return;
  const u=cloudUser(),l=b.querySelector('.sl');
  if(l)l.textContent=u?(u.isAnonymous?'Anonim':(u.email||u.displayName||'Akun aktif')):'Login';
  b.dataset.state=u?(u.isAnonymous?'anon':'in'):'out';
 }catch(e){}
}
function cloudStatus(t,k){const e=$('btCloudStatus');if(e){e.textContent=t;e.dataset.kind=k||'info';}cloudSessionBadge();}
function setCloudAuthBusy(busy){
 ['btCloudGoogle','btCloudEmailLink','btCloudEmailLogin'].forEach(id=>{const el=$(id);if(el)el.disabled=!!busy;});
}
function ensureFirebaseAuth(){
 if(!window.firebase||!firebase.apps||!firebase.apps.length||!firebase.auth){
  throw Error('Firebase Auth belum siap. Muat ulang halaman atau nonaktifkan adblocker.');
 }
 return firebase.auth();
}

/* Observe Firebase auth asynchronously; currentUser can be null on first render. */
let cloudAuthUnsub=null;
let cloudRedirectFinishStarted=false;
async function finishCloudRedirect(){
 if(cloudRedirectFinishStarted||!window.firebase||!firebase.auth)return;
 cloudRedirectFinishStarted=true;
 try{
  const au=firebase.auth();
  const result=await au.getRedirectResult();
  if(!result||!result.user)return;
  let pending=null;
  try{pending=JSON.parse(localStorage.getItem('ffx_bt_cloud_redirect_migration')||'null');}catch(e){}
  if(pending&&pending.raw&&pending.sourceUid&&result.user.uid!==pending.sourceUid){
   await migrateAnonymousBackup(pending.raw,pending.sourceUid);
  }else if(S.B){
   await cloudSaveNow(false);
   cloudStatus('Login Google berhasil · data lokal langsung terbackup','ok');
   msg('Login Google berhasil dan data backtest tersimpan ke Cloud.','ok');
  }else if(result.user.isAnonymous===false){
   cloudStatus('Login Google berhasil · cloud siap','ok');
   msg('Login Google berhasil.','ok');
  }else{
   cloudStatus('Google terhubung · backup anonim tetap terjaga','ok');
   msg('Google berhasil dihubungkan ke akun anonim yang sama.','ok');
  }
  try{localStorage.removeItem('ffx_bt_cloud_redirect_migration');}catch(e){}
 }catch(e){
  if(e&&e.code&&e.code!=='auth/no-auth-event'){
   console.warn('Cloud redirect result',e);
   cloudStatus('Hasil login redirect: '+e.code,'warn');
  }
 }
}
function initCloudAuthStatus(){
 try{
  if(!window.firebase||!firebase.auth)return;
  const au=firebase.auth();
  finishCloudRedirect();
  if(cloudAuthUnsub)return;
  cloudAuthUnsub=au.onAuthStateChanged(u=>{
   if(u&&!u.isAnonymous){
    cloudStatus('Login aktif ('+(u.email||u.displayName||'Firebase')+') · cloud siap','ok');
   }else{
    cloudStatus('Cloud: belum login (data tetap tersimpan lokal)','warn');
   }
  },e=>cloudStatus('Cloud auth gagal: '+(e.code||e.message||'unknown'),'err'));
 }catch(e){cloudStatus('Cloud auth tidak tersedia','warn');}
}

async function readCloudRaw(uid){
 const db=cloudDb();if(!db||!uid)return null;
 const ref=db.collection('users').doc(uid).collection('backtestSnapshots').doc('latest');
 const m=await ref.get();if(!m.exists)return null;
 const meta=m.data()||{},q=await ref.collection('chunks').get(),parts=q.docs.map(d=>d.data()).sort((a,b)=>Number(a.i)-Number(b.i));
 if(!Number.isFinite(Number(meta.chunkCount))||parts.length!==Number(meta.chunkCount))throw Error('Backup sumber belum lengkap; simpan ulang dari perangkat asal.');
 for(let i=0;i<parts.length;i++)if(Number(parts[i].i)!==i||typeof parts[i].data!=='string')throw Error('Potongan backup tidak lengkap atau urutannya salah.');
 const raw=parts.map(a=>a.data).join('');JSON.parse(raw);return {raw,meta};
}
async function writeCloudRaw(uid,raw,sourceLabel){
 const db=cloudDb();if(!db||!uid)throw Error('Akun tujuan belum login.');
 const ref=db.collection('users').doc(uid).collection('backtestSnapshots').doc('latest');
 const existing=await ref.get();
 if(existing.exists&&!confirm('Akun tujuan sudah memiliki backup Cloud. Ganti backup tujuan dengan data backtest dari '+sourceLabel+'?'))return false;
 const size=700000,chunks=[];for(let i=0;i<raw.length;i+=size)chunks.push(raw.slice(i,i+size));
 const mb=(raw.length/1048576).toFixed(1);
 cloudStatus(`Menyiapkan backup (${chunks.length} bagian · ${mb} MB)…`,'info');
 const old=await ref.collection('chunks').get();
 for(let i=0;i<old.docs.length;i+=450){const b=db.batch();old.docs.slice(i,i+450).forEach(d=>b.delete(d.ref));await b.commit();}
 // Upload 5 potongan sekaligus agar jauh lebih cepat
 for(let i=0;i<chunks.length;i+=5){
  const batch=chunks.slice(i,i+5);
  await Promise.all(batch.map((data,j)=>ref.collection('chunks').doc(String(i+j).padStart(5,'0')).set({i:i+j,data})));
  cloudStatus(`Mengupload backup ${Math.min(i+5,chunks.length)}/${chunks.length} (${mb} MB)…`,'info');
 }
 let parsed;try{parsed=JSON.parse(raw)}catch(e){throw Error('Data backup tidak valid.');}
 await ref.set({v:2,name:parsed.name||'Backtest',savedAtMs:Date.now(),chunkCount:chunks.length,bytes:raw.length,n:parsed.n||0,i:parsed.i||0,drawingsCount:(parsed.drawings||[]).length,migratedFrom:sourceLabel});
 return true;
}

/* Ambil data backtest lokal (CSV aktif / IndexedDB) atau backup anonim Firestore
   sebelum berpindah akun, tanpa memblokir proses login jika salah satu sumber kosong/gagal. */
async function captureLocalOrAnonymousRaw(uid){
 if(S.B){
  try{return JSON.stringify(cloudSnapshot());}catch(e){console.warn('Snapshot memori gagal',e);}
 }
 try{
  const last=await idb.get('last');
  if(last&&last.B){
   return JSON.stringify(Object.assign({},last,{v:2,view:S.view,ind:S.ind,cfg:cfg,savedAt:Date.now()}));
  }
 }catch(e){console.warn('Baca IDB lokal gagal',e);}
 if(uid){
  try{
   const found=await readCloudRaw(uid);
   if(found&&found.raw)return found.raw;
  }catch(e){console.warn('Baca backup anonim Firestore gagal',e);}
 }
 return null;
}

async function migrateAnonymousBackup(raw,sourceUid){
 const target=cloudUser();
 if(!target||target.isAnonymous||!raw)return false;
 cloudStatus('Membackup data backtest ke akun '+(target.email||target.displayName||'baru')+'…','info');
 const ok=await writeCloudRaw(target.uid,raw,sourceUid||'sesi lokal');
 if(ok){
  cloudStatus('Login berhasil · data backtest tersimpan di akun ('+(target.email||target.displayName||'Cloud')+')','ok');
  msg('Data backtest berhasil di-backup ke akun yang baru login.','ok');
 }else{
  cloudStatus('Login aktif · backup lama di akun dipertahankan','ok');
 }
 return ok;
}

async function syncAfterAuthSuccess(raw,sourceUid,label){
 const u=cloudUser();
 if(!u)return;
 if(raw){
  try{
   if(sourceUid&&u.uid===sourceUid){
    await writeCloudRaw(u.uid,raw,'sesi lokal / anonim');
    cloudStatus(label+' · data backtest langsung terbackup','ok');
    msg(label+' dan data backtest tersimpan ke Cloud.','ok');
   }else{
    await migrateAnonymousBackup(raw,sourceUid||'sesi lokal');
   }
  }catch(e){
   console.warn('Auto-backup setelah login gagal',e);
   cloudStatus(label+' · auto-backup gagal, klik Simpan Cloud ('+(e.code||e.message)+')','warn');
   msg('Login berhasil, tetapi auto-backup gagal. Klik Simpan Cloud untuk mencoba lagi.','err');
  }
 }else{
  cloudStatus(label+' · cloud siap','ok');
  msg(label+'.','ok');
 }
}

async function cloudLoginGoogle(){
 setCloudAuthBusy(true);
 cloudStatus('Menyiapkan login Google…','info');
 try{
  const au=ensureFirebaseAuth(),old=au.currentUser,anonymous=!!old?.isAnonymous,sourceUid=old?.uid||null;
  const localRaw=await captureLocalOrAnonymousRaw(anonymous?sourceUid:null);
  const provider=new firebase.auth.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
  cloudStatus('Membuka login Google…','info');
  if(anonymous&&old){
   try{
    await old.linkWithPopup(provider);
    await syncAfterAuthSuccess(localRaw,sourceUid,'Google terhubung');
    return;
   }catch(e){
    if(e.code==='auth/popup-blocked'||e.code==='auth/cancelled-popup-request'){
     cloudStatus('Mengalihkan ke login Google…','info');
     await old.linkWithRedirect(provider);return;
    }
    if(!['auth/credential-already-in-use','auth/email-already-in-use','auth/account-exists-with-different-credential'].includes(e.code))throw e;
   }
  }
  try{
   await au.signInWithPopup(provider);
   await syncAfterAuthSuccess(localRaw,sourceUid,'Login Google aktif');
  }catch(e){
   if(e.code==='auth/popup-blocked'||e.code==='auth/cancelled-popup-request'){
    if(localRaw){
     try{localStorage.setItem('ffx_bt_cloud_redirect_migration',JSON.stringify({sourceUid:sourceUid||'local',raw:localRaw}));}
     catch(storageErr){throw Error('Data backtest terlalu besar untuk redirect. Izinkan popup atau gunakan login email.');}
    }
    cloudStatus('Mengalihkan ke login Google…','info');
    await au.signInWithRedirect(provider);return;
   }
   throw e;
  }
 }catch(e){
  console.warn('Cloud Google login',e);
  const t='Login Google gagal: '+(e.code||e.message);
  cloudStatus(t,'err');msg(t,'err');
 }finally{setCloudAuthBusy(false);}
}

async function cloudEmailLinkOrCreate(){
 const email=($('btCloudEmail')?.value||'').trim(),password=$('btCloudPassword')?.value||'';
 if(!email||password.length<6){
  const t='Isi email yang valid dan password minimal 6 karakter.';
  cloudStatus(t,'err');msg(t,'err');return;
 }
 setCloudAuthBusy(true);
 cloudStatus('Mendaftarkan / menghubungkan email…','info');
 try{
  const au=ensureFirebaseAuth(),old=au.currentUser,anonymous=!!old?.isAnonymous,sourceUid=old?.uid||null;
  const localRaw=await captureLocalOrAnonymousRaw(anonymous?sourceUid:null);
  const cred=firebase.auth.EmailAuthProvider.credential(email,password);
  if(anonymous&&old){
   try{
    await old.linkWithCredential(cred);
    await syncAfterAuthSuccess(localRaw,sourceUid,'Email terhubung');
    return;
   }catch(e){
    if(!['auth/email-already-in-use','auth/credential-already-in-use'].includes(e.code))throw e;
   }
   try{
    await au.signInWithEmailAndPassword(email,password);
    await syncAfterAuthSuccess(localRaw,sourceUid,'Login email aktif');
   }catch(e){
    if(e.code==='auth/invalid-credential'||e.code==='auth/wrong-password'){
     throw Error('Email ini sudah terdaftar dengan password lain atau via Google. Masukkan password yang benar atau pakai Login Google.');
    }
    throw e;
   }
  }else{
   try{
    await au.createUserWithEmailAndPassword(email,password);
    await syncAfterAuthSuccess(localRaw,sourceUid,'Akun email dibuat');
   }catch(e){
    if(e.code==='auth/email-already-in-use'){
     const t='Email sudah terdaftar. Klik tombol Masuk Email.';
     cloudStatus(t,'warn');msg(t,'err');
    }else throw e;
   }
  }
 }catch(e){
  console.warn('Cloud email link/create',e);
  const t='Email gagal: '+(e.code||e.message);
  cloudStatus(t,'err');msg(t,'err');
 }finally{setCloudAuthBusy(false);}
}

async function cloudEmailLogin(){
 const email=($('btCloudEmail')?.value||'').trim(),password=$('btCloudPassword')?.value||'';
 if(!email||!password){
  const t='Isi email dan password terlebih dahulu.';
  cloudStatus(t,'err');msg(t,'err');return;
 }
 setCloudAuthBusy(true);
 cloudStatus('Masuk dengan email…','info');
 try{
  const au=ensureFirebaseAuth(),old=au.currentUser,anonymous=!!old?.isAnonymous,sourceUid=old?.uid||null;
  const localRaw=await captureLocalOrAnonymousRaw(anonymous?sourceUid:null);
  await au.signInWithEmailAndPassword(email,password);
  await syncAfterAuthSuccess(localRaw,sourceUid,'Login email aktif');
 }catch(e){
  console.warn('Cloud email login',e);
  const t=(e.code==='auth/invalid-credential'||e.code==='auth/user-not-found'||e.code==='auth/wrong-password')
   ?'Email belum terdaftar atau password salah. Jika akun baru, klik Hubungkan / Daftar Email.'
   :'Masuk email gagal: '+(e.code||e.message);
  cloudStatus(t,'err');msg(t,'err');
 }finally{setCloudAuthBusy(false);}
}

function cloudSnapshot(){
 const b=S.B?{
  t:Array.from(S.B.t),o:Array.from(S.B.o),h:Array.from(S.B.h),l:Array.from(S.B.l),c:Array.from(S.B.c)
 }:null;
 return {v:2,name:S.name,baseSec:S.baseSec,dec:S.dec,n:S.n,B:b,i:S.i,start:S.start,pos:S.pos,pend:S.pend,closed:S.closed,balance:S.balance,initial:S.initial,nextId:S.nextId,eq:S.eq,eqStride:S.eqStride,peak:S.peak,balancePeak:S.balancePeak,maxDD:S.maxDD,maxDDpct:S.maxDDpct,drawings:S.drawings,dayKey:S.dayKey,dayStartEq:S.dayStartEq,breach:S.breach,violations:S.violations,vioKeys:S.vioKeys,targetHit:S.targetHit,tf:S.tf,view:S.view,ind:S.ind,cfg:cfg,savedAt:Date.now()};
}
   async function cloudSaveNow(showToast=false){
 if(cloudBusy||!S.B)return;
 const db=cloudDb(),u=cloudUser();if(!db||!u){cloudStatus('Perlu login Firebase untuk sinkron lintas perangkat','warn');if(showToast)msg('Login dengan akun Firebase yang sama di kedua perangkat.','err');return;}
 cloudBusy=true;
 try{
  const snap=cloudSnapshot(),raw=JSON.stringify(snap),size=350000,chunks=[];
  for(let i=0;i<raw.length;i+=size)chunks.push(raw.slice(i,i+size));
  const ref=db.collection('users').doc(u.uid).collection('backtestSnapshots').doc('latest');
  await ref.set({v:2,name:S.name||'Backtest',savedAtMs:Date.now(),chunkCount:chunks.length,bytes:raw.length,n:S.n,i:S.i,drawingsCount:(S.drawings||[]).length});
  const old=await ref.collection('chunks').get();
  for(let i=0;i<old.docs.length;i+=450){const b=db.batch();old.docs.slice(i,i+450).forEach(d=>b.delete(d.ref));await b.commit();}
  for(let i=0;i<chunks.length;i++)await ref.collection('chunks').doc(String(i).padStart(5,'0')).set({i,data:chunks[i]});
  cloudStatus('Tersinkron · '+new Date().toLocaleTimeString(),'ok');if(showToast)msg('Backtest dan drawing tersimpan ke Firestore.','ok');
 }catch(e){console.warn('Backtest cloud save',e);cloudStatus('Gagal sinkron: '+(e.code||e.message||'cek Firestore Rules'),'err');if(showToast)msg('Sinkronisasi gagal. Periksa login dan Firestore Rules.','err');}
 finally{cloudBusy=false;}
}
function scheduleCloudSave(){clearTimeout(cloudSaveTimer);cloudSaveTimer=setTimeout(()=>cloudSaveNow(false),4000);}
async function cloudRestore(){
 const db=cloudDb(),u=cloudUser();if(!db||!u){cloudStatus('Perlu login Firebase untuk memulihkan','warn');msg('Login dengan akun Firebase yang sama pada kedua perangkat.','err');return;}
 if(!confirm('Pulihkan backtest terbaru dari Firestore? Sesi yang sedang terbuka akan diganti.'))return;
 try{
  cloudStatus('Mengambil backup…','info');const ref=db.collection('users').doc(u.uid).collection('backtestSnapshots').doc('latest');
  const m=await ref.get();if(!m.exists)throw Error('Backup cloud belum tersedia untuk akun ini.');
  const meta=m.data(),q=await ref.collection('chunks').get(),parts=q.docs.map(d=>d.data()).sort((a,b)=>a.i-b.i);
  if(parts.length!==meta.chunkCount)throw Error('Backup belum lengkap. Coba lagi.');
  const x=JSON.parse(parts.map(a=>a.data).join(''));
  // JSON.stringify mengubah typed arrays (Float64Array) menjadi objek numerik.
  // Hidrasikan kembali ke Float64Array yang dipakai chart/backtest.
  if(!x.B||typeof x.B!=='object')throw Error('Data candle tidak valid: struktur tidak ditemukan.');
  const candleField=(v)=>{
    if(ArrayBuffer.isView(v))return new Float64Array(v);
    if(Array.isArray(v))return Float64Array.from(v,Number);
    if(v&&typeof v==='object'){
      const keys=Object.keys(v).filter(k=>/^\d+$/.test(k)).sort((a,b)=>Number(a)-Number(b));
      if(keys.length){const out=new Float64Array(Number(keys[keys.length-1])+1);for(const k of keys)out[Number(k)]=Number(v[k]);return out;}
    }
    return null;
  };
  const restoredB={t:candleField(x.B.t),o:candleField(x.B.o),h:candleField(x.B.h),l:candleField(x.B.l),c:candleField(x.B.c)};
  const candleLen=restoredB.t&&restoredB.t.length;
  if(!candleLen||!restoredB.o||!restoredB.h||!restoredB.l||!restoredB.c||![restoredB.o.length,restoredB.h.length,restoredB.l.length,restoredB.c.length].every(n=>n===candleLen))throw Error('Data candle tidak valid: field OHLC/time tidak lengkap atau panjangnya berbeda.');
  const restoredN=Number(x.n)||candleLen;
  if(restoredN>candleLen)throw Error('Data candle tidak lengkap: jumlah candle tidak cocok.');
  x.B=restoredB;x.n=Math.min(restoredN,candleLen);
  pause();S.B=x.B;S.n=x.n;S.baseSec=x.baseSec;S.dec=x.dec;S.name=x.name;S.tfCache={};S.i=Math.max(0,Math.min(Number(x.i)||0,S.n-1));S.start=Math.max(0,Math.min(Number(x.start)||0,S.n-1));
  S.pos=x.pos||[];S.pend=x.pend||[];S.closed=x.closed||[];S.balance=x.balance;S.initial=x.initial;S.nextId=x.nextId||1;
  S.eq=x.eq||[];S.eqStride=x.eqStride||1;S.peak=x.peak;S.balancePeak=x.balancePeak||x.peak;S.maxDD=x.maxDD||0;S.maxDDpct=x.maxDDpct||0;
  S.drawings=x.drawings||[];S.dayKey=x.dayKey||'';S.dayStartEq=x.dayStartEq||0;S.breach=x.breach||null;S.violations=x.violations||[];S.vioKeys=x.vioKeys||{};S.targetHit=!!x.targetHit;S.tf=(x.tf&&x.tf>=S.baseSec)?x.tf:0;
  S.view=x.view||S.view;S.ind=x.ind||S.ind;if(x.cfg){cfg=Object.assign({},cfg,x.cfg);saveCfg();syncCfgInputs();}
  try{localStorage.setItem(LS_IND,JSON.stringify(S.ind));}catch(e){}
  buildTfButtons();$('btDataInfo').textContent=`${S.name} · ${tfName(S.baseSec)} · ${S.n.toLocaleString('en-US')} candle · ${fdt(S.B.t[0])} → ${fdt(S.B.t[S.n-1])}`;
  const j=$('btJump');j.min=toLocal(S.B.t[0]);j.max=toLocal(S.B.t[S.n-1]);$('btResume').innerHTML='';
  S.sel=null;S.cur=null;syncTicketFromSel();renderSelBar();renderDrawingList();S.force=true;dirty();persist();
  cloudStatus('Backup dipulihkan · '+new Date().toLocaleTimeString(),'ok');msg('Backtest, transaksi simulasi, konfigurasi, dan drawing dipulihkan.','ok');
 }catch(e){cloudStatus('Pemulihan gagal: '+(e.message||e),'err');msg('Pemulihan gagal: '+(e.message||e),'err');}
}
function persist(){
  if(!S.B)return;clearTimeout(S.saveT);
  S.saveT=setTimeout(()=>{
    const snap={v:1,name:S.name,baseSec:S.baseSec,dec:S.dec,n:S.n,B:S.B,i:S.i,start:S.start,pos:S.pos,pend:S.pend,closed:S.closed,balance:S.balance,initial:S.initial,nextId:S.nextId,eq:S.eq,eqStride:S.eqStride,peak:S.peak,balancePeak:S.balancePeak,maxDD:S.maxDD,maxDDpct:S.maxDDpct,drawings:S.drawings,dayKey:S.dayKey,dayStartEq:S.dayStartEq,breach:S.breach,violations:S.violations,vioKeys:S.vioKeys,targetHit:S.targetHit,tf:S.tf,savedAt:Date.now()};
    idb.set('last',snap).catch(()=>{});
    // scheduleCloudSave(); <-- dimatikan agar tidak boros kuota Firestore
  },1500);
}
async function offerResume(){
  try{
    const s=await idb.get('last');if(!s||!s.B||s.v!==1)return;
    const box=$('btResume');
    box.innerHTML=`<button class="btn" type="button" id="btResumeBtn">↻ Lanjutkan sesi terakhir: ${esc(s.name)} · candle ${(s.i+1).toLocaleString('en-US')}/${s.n.toLocaleString('en-US')} · ${s.closed.length} trade · ${fm(s.balance)}</button>`;
    $('btResumeBtn').onclick=()=>{
      pause();
      S.B=s.B;S.n=s.n;S.baseSec=s.baseSec;S.dec=s.dec;S.name=s.name;S.tfCache={};S.i=s.i;S.start=s.start;
      S.pos=s.pos;S.pend=s.pend;S.closed=s.closed;S.balance=s.balance;S.initial=s.initial;S.nextId=s.nextId;S.eq=s.eq;S.eqStride=s.eqStride;S.peak=s.peak;S.balancePeak=s.balancePeak||s.peak;S.maxDD=s.maxDD;S.maxDDpct=s.maxDDpct;S.drawings=s.drawings||[];
      S.dayKey=s.dayKey;S.dayStartEq=s.dayStartEq;S.breach=s.breach;S.violations=s.violations||[];S.vioKeys=s.vioKeys||{};S.targetHit=!!s.targetHit;S.tf=(s.tf&&s.tf>=s.baseSec)?s.tf:0;S.view.off=0;S.sig={pos:'',closed:-1};
      buildTfButtons();$('btDataInfo').textContent=`${s.name} · ${tfName(s.baseSec)} · ${s.n.toLocaleString('en-US')} candle · ${fdt(s.B.t[0])} → ${fdt(s.B.t[s.n-1])}`;
      const j=$('btJump');j.min=toLocal(s.B.t[0]);j.max=toLocal(s.B.t[s.n-1]);
      box.innerHTML='';S.sel=null;S.cur=null;setDataCollapsed(true);syncTicketFromSel();msg('Sesi terakhir dipulihkan.','ok');S.force=true;dirty();
    };
  }catch(e){}
}
/* ---------- settings ---------- */
const CFG_MAP={btBal:['balance',1],btContract:['contract',1],btLev:['leverage',1],btSpread:['spread',1],btComm:['comm',1],btMPct:['marginPct',1],btBuf:['buffer',1],btMaxFL:['maxFL',1],btFLBuffer:['flBuffer',1],btSlGrace:['slGrace',1],btDaily:['daily',1],btOverall:['overall',1],btTarget:['target',1],btConsistency:['consistencyPct',1],btMBase:['marginBase',0],btDDMode:['overallMode',0],btDDBasis:['ddBasis',0],btProp:['prop','c'],btBlock:['block','c'],btStop:['stop','c']};
function syncCfgInputs(){Object.keys(CFG_MAP).forEach(id=>{const [k,t]=CFG_MAP[id],el=$(id);if(!el)return;if(t==='c')el.checked=!!cfg[k];else el.value=cfg[k];});$('btRisk').value=cfg.risk;}
function updateDDExplain(){
  const e=$('btDDExplain');if(!e)return;
  if(cfg.overallMode==='trailing'){e.innerHTML=`<b>Trailing DD:</b> floor bergerak mengikuti peak ${cfg.ddBasis==='equity'?'equity (termasuk floating P/L)':'balance (closed P/L)'}. Allowance = ${f2(cfg.overall)}% × balance awal (${fm(S.initial||cfg.balance)}). Floor saat ini: <b>${fm((cfg.ddBasis==='balance'?(S.balancePeak||S.initial||cfg.balance):(S.peak||S.initial||cfg.balance))-(S.initial||cfg.balance)*nz(cfg.overall)/100)}</b>. Equity menyentuh floor = breach.`;}
  else {e.innerHTML=`<b>Static DD:</b> floor breach tetap di <b>${fm((S.initial||cfg.balance)*(1-nz(cfg.overall)/100))}</b> (${f2(cfg.overall)}% di bawah balance awal). Profit tidak menggeser floor.`;}
}
function bindSettings(){
  syncCfgInputs();updateDDExplain();
  const cp=$('btConsistencyPreset'),cc=$('btConsistency'),cw=$('btConsistencyCustomWrap');
  const syncConsistencyUI=()=>{
    const v=cl(nz(cfg.consistencyPct)||40,1,100);if(cc)cc.value=v;
    const preset=[15,20,40,50].includes(v)?String(v):'custom';if(cp)cp.value=preset;
    if(cw)cw.classList.toggle('on',preset==='custom');
    const st=$('btConsistencyState');if(st)st.textContent=`Batas konsistensi: hari profit terbesar maksimal ${v}% dari total profit bersih. Evaluasi saat target profit tercapai.`;
  };
  syncConsistencyUI();
  cp?.addEventListener('change',()=>{if(cp.value!=='custom'){cfg.consistencyPct=+cp.value;saveCfg();}syncConsistencyUI();dirty();});
  cc?.addEventListener('input',()=>{cfg.consistencyPct=cl(nz(cc.value)||40,1,100);saveCfg();syncConsistencyUI();dirty();});
  Object.keys(CFG_MAP).filter(id=>id!=='btConsistency').forEach(id=>{
    const [k,t]=CFG_MAP[id],el=$(id),on=()=>{
      if(t==='c')cfg[k]=el.checked;else if(t===1)cfg[k]=nz(el.value);else cfg[k]=el.value;
      if(k==='leverage'&&!(cfg[k]>=1))cfg[k]=1;if(k==='contract'&&!(cfg[k]>0))cfg[k]=DEF.contract;
      saveCfg();updateDDExplain();
      if(k==='balance'){msg('Balance awal baru berlaku setelah Reset.');return;}
      dirty();
    };
    el.addEventListener('input',on);el.addEventListener('change',on);
  });
  $('btRisk').addEventListener('input',()=>{cfg.risk=nz($('btRisk').value);saveCfg();});
  $('btAutoSL').value=cfg.autoSL>0?cfg.autoSL:'';
  $('btAutoSL').addEventListener('input',()=>{cfg.autoSL=nz($('btAutoSL').value);saveCfg();});
  $('btLots').addEventListener('input',()=>{const q=$('btQLot');if(q)q.value=$('btLots').value;dirty();});
  ['btSL','btEntry'].forEach(id=>$(id).addEventListener('input',()=>{syncTicketTP();dirty();}));
  $('btEntry').addEventListener('change',()=>ticketEdit('entry'));$('btSL').addEventListener('change',()=>ticketEdit('sl'));$('btTP').addEventListener('change',()=>ticketEdit('tp'));
  $('btTP').addEventListener('input',dirty);
}
/* ---------- layar penuh ---------- */
function setFull(on){
  const card=$('btCard');if(!card||on===S.full)return;S.full=on;
  if(on){S.ph=document.createComment('btx');card.parentNode.insertBefore(S.ph,card);document.body.appendChild(card);card.classList.add('full');document.documentElement.classList.add('btx-noscroll');}
  else{if(S.ph&&S.ph.parentNode){S.ph.parentNode.insertBefore(card,S.ph);S.ph.remove();}card.classList.remove('full');document.documentElement.classList.remove('btx-noscroll');}
  const b=$('btFull');if(b){b.textContent=on?'✕':'⛶';b.title=on?'Keluar layar penuh':'Layar penuh';}
  dirty();setTimeout(dirty,80);
}

/* ---------- interaksi chart ---------- */
function bindChart(){
  const cv=$('btChart'),wrap=cv.parentElement;
  const ptrs=new Map();let drag=null,pinch0=0;
  // Keep pointer events (including touch drags) on the chart canvas.
  cv.style.touchAction='none';
  const rel=e=>{const r=cv.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
  const inPlot=p=>geo&&p.x>=geo.padL&&p.x<=geo.padL+geo.cw&&p.y>=geo.padT&&p.y<=geo.padT+geo.chh;
  const inAxis=p=>geo&&p.x>geo.padL+geo.cw&&p.x<=geo.W&&p.y>=geo.padT&&p.y<=geo.padT+geo.chh;
  function hitTest(p){
    for(let i=S.hits.length-1;i>=0;i--){const h=S.hits[i];if(h.act&&h.act.t!=='line'&&h.act.t!=='sel'&&p.x>=h.x&&p.x<=h.x+h.w&&p.y>=h.y&&p.y<=h.y+h.h)return {k:'hit',h};}
    if(S.drawTool==='cursor'&&!S.pick&&inPlot(p)){
      // SL/TP get hit priority over the price tag underneath, so the very first
      // pointer press starts dragging rather than merely selecting the order.
      const thr=S.touch?30:16;let best=null;
      for(const L of S.lines){
        const d=Math.abs(p.y-L.y);if(d>thr)continue;
        const priority=(L.field==='sl'||L.field==='tp')?0:(L.field==='entry'&&L.drag?1:2);
        if(!best||priority<best.priority||(priority===best.priority&&d<best.d))best={d,L,priority};
      }
      if(best&&(best.L.field==='sl'||best.L.field==='tp'))return {k:'line',L:best.L};
    }
    for(let i=S.hits.length-1;i>=0;i--){const h=S.hits[i];if(p.x>=h.x&&p.x<=h.x+h.w&&p.y>=h.y&&p.y<=h.y+h.h)return {k:'hit',h};}
    if(S.drawTool==='cursor'&&!S.pick&&inPlot(p)){
      const thr=S.touch?30:16;let best=null;
      for(const L of S.lines){const d=Math.abs(p.y-L.y);if(d>thr)continue;const priority=(L.field==='entry'&&L.drag)?0:1;if(!best||priority<best.priority||(priority===best.priority&&d<best.d))best={d,L,priority};}
      if(best)return {k:'line',L:best.L};
      const dh=drawHit(p);if(dh)return {k:'draw',...dh};
    }
    return null;
  }
  function updateHover(p){
    if(S.drawTool!=='cursor'||S.pick||!inPlot(p)){S.hoverLine=null;cv.style.cursor='crosshair';return;}
    let best=null;for(const L of S.lines){if(L.field!=='sl'&&L.field!=='tp')continue;const d=Math.abs(p.y-L.y),thr=S.touch?30:16;if(d<=thr&&(!best||d<best.d))best={d,L};}
    const next=best?{kind:best.L.kind,id:best.L.id,field:best.L.field}:null;
    const changed=JSON.stringify(next)!==JSON.stringify(S.hoverLine||null);S.hoverLine=next;cv.style.cursor=best?'ns-resize':'crosshair';if(changed)dirty();
  }
  cv.addEventListener('pointerdown',e=>{
    if(!S.B||!geo)return;if(e.pointerType==='mouse'&&e.button!==0)return;
    S.touch=e.pointerType!=='mouse';
    const p=rel(e);try{cv.setPointerCapture(e.pointerId);}catch(_){}
    ptrs.set(e.pointerId,p);
    if(S.menu)closeMenu();
    if(ptrs.size===2){const a=[...ptrs.values()];pinch0=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);drag={t:'pinch'};return;}
    const base={sx:p.x,sy:p.y,moved:false,id:e.pointerId},h=hitTest(p);
    if(h&&h.k==='hit'){const a=h.h.act;if(a.t==='line'){setSel(a.L.kind,a.L.id);drag={...base,t:'line',L:a.L};}else if(a.t==='sel'&&a.kind==='pos'){setSel(a.kind,a.id);drag={...base,t:'lvl',kind:a.kind,id:a.id,made:{}};}else drag={...base,t:'btn',act:a};}
    else if(h&&h.k==='line'){setSel(h.L.kind,h.L.id);drag=h.L.drag?{...base,t:'line',L:h.L}:{...base,t:'linetap'};}
    else if(h&&h.k==='draw'){S.selDraw=h.idx;S.sel=null;S.cur=null;syncTicketFromSel();renderSelBar();renderDrawingList();drag={...base,t:'draw',idx:h.idx,part:h.part,orig:JSON.parse(JSON.stringify(S.drawings[h.idx])),k0:barAtX(p.x),price0:geo.priceAt(p.y)};}
    else if(inAxis(p))drag={...base,t:'axis',z0:S.view.yZoom||1};
    else if(S.drawTool!=='cursor'&&!S.pick&&inPlot(p)){
      const tl=S.drawTool;
      if(['hline','vline','long','short'].includes(tl))drag={...base,t:'tool',single:true};
      else{const pt=snapPoint(p);if(!S.drawDraft){S.drawDraft=mkDraw(tl,pt);drag={...base,t:'tool',first:true};}else drag={...base,t:'tool',first:false};}
    }
    else drag={...base,t:'pan',off:S.view.off,ys:S.view.yShift||0};
    if(drag&&geo&&((drag.t==='line'&&(drag.L.field==='sl'||drag.L.field==='tp'))||drag.t==='lvl')){S.dragPriceRange={hi:geo.hi,lo:geo.lo};}
    dirty();
  });
  cv.addEventListener('pointermove',e=>{
    const p=rel(e);if(e.pointerType==='mouse')S.hover=p;
    if(ptrs.has(e.pointerId))ptrs.set(e.pointerId,p);
    if(!drag){updateHover(p);dirty();return;}
    if(drag.t==='pinch'){if(ptrs.size>=2&&pinch0>0){const a=[...ptrs.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(Math.abs(d-pinch0)>4){S.view.n=cl(Math.round(S.view.n*pinch0/d),20,800);pinch0=d;}}dirty();return;}
    if(e.pointerId!==drag.id)return;
    const th=S.touch?10:4;if(!drag.moved&&Math.hypot(p.x-drag.sx,p.y-drag.sy)>th)drag.moved=true;
    switch(drag.t){
      case 'pan':if(drag.moved){const maxOff=Math.max(0,geo.last-10);S.view.off=cl(Math.round(drag.off+(p.x-drag.sx)/geo.step),0,maxOff);S.view.yShift=cl(drag.ys+(p.y-drag.sy)/geo.chh*1.12*(S.view.yZoom||1),-3,3);}break;
      case 'axis':if(drag.moved)S.view.yZoom=cl(drag.z0*Math.exp((p.y-drag.sy)/200),0.15,10);break;
      case 'line':
        if(drag.moved&&p.y>=geo.padT-4&&p.y<=geo.padT+geo.chh+4){
          const price=geo.priceAt(cl(p.y,geo.padT,geo.padT+geo.chh));
          applyDrag(drag.L,price);
        }
        break;
      case 'lvl':
        if(drag.moved&&p.y>=geo.padT-4&&p.y<=geo.padT+geo.chh+4){
          const o=getObj(drag.kind,drag.id);if(!o)break;
          const price=geo.priceAt(cl(p.y,geo.padT,geo.padT+geo.chh)),e=drag.kind==='pos'?o.entry:o.price;
          const below=price<e,field=(o.side==='buy')===below?'sl':'tp';
          const other=field==='sl'?'tp':'sl';
          if(drag.made[other]){o[other]=0;delete drag.made[other];}   /* seret melewati entry: batalkan level yang baru dibuat */
          const had=o[field]>0;
          applyDrag({kind:drag.kind,id:drag.id,field,drag:true},price);
          if(!had&&o[field]>0)drag.made[field]=true;
        }
        break;
      case 'draw':if(drag.moved)dragDraw(drag,p);break;
      case 'tool':if(S.drawDraft&&!drag.single){const pt=snapPoint(p);S.drawDraft.i2=pt.i;S.drawDraft.p2=pt.price;}break;
      case 'btn':if(drag.moved&&drag.act.t==='chip'&&S.touch)S.cur={price:geo.priceAt(p.y)};break;
    }
    dirty();
  });
  const up=e=>{
    const p=rel(e);ptrs.delete(e.pointerId);if(ptrs.size<2)pinch0=0;
    if(!drag)return;
    if(drag.t==='pinch'){if(!ptrs.size)drag=null;return;}
    if(e.pointerId!==drag.id)return;
    const d=drag;drag=null;S.dragPriceRange=null;if(e.pointerType!=='mouse')S.hover=null;
    if(d.t==='btn'){if(!d.moved)runAct(d.act);}
    else if(d.t==='lvl'){if(d.moved){S.sig.pos='';syncTicketFromSel();renderSelBar();dirty();persist();}else runAct({t:'sel',kind:d.kind,id:d.id});}
    else if(d.t==='line'||d.t==='draw'){
      if(d.moved){S.sig.pos='';syncTicketFromSel();dirty();persist();}
    }
    else if(d.t==='axis'){if(!d.moved&&S.drawTool==='cursor'&&!S.pick&&inAxis(p))openMenu(geo.priceAt(p.y));}
    else if(d.t==='tool'){
      if(d.single){const pt=snapPoint(p),tl=S.drawTool;finishDraw(tl==='hline'||tl==='vline'?{type:tl,i1:pt.i,i2:pt.i,p1:pt.price,p2:pt.price,color:DCOL[0],id:S.dragId++}:mkPos(tl,pt));}
      else if(S.drawDraft){
        if(d.first&&!d.moved){const hp=$('btDrawHelp');if(hp)hp.textContent='Ketuk titik kedua untuk menyelesaikan.';}
        else{const pt=snapPoint(p);S.drawDraft.i2=pt.i;S.drawDraft.p2=pt.price;const dd=S.drawDraft;S.drawDraft=null;finishDraw(dd);}
      }
    }
    else if(d.t==='pan'&&!d.moved&&inPlot(p)){
      if(S.pick)handlePick(p);
      else if(S.sel||S.selDraw!=null)clearSel();
      else if(S.drawTool==='cursor')openMenu(geo.priceAt(p.y));
      else if(S.touch)S.cur={price:geo.priceAt(p.y)};
    }
    updateHover(p);dirty();
  };
  cv.addEventListener('pointerup',up);
  const cancel=e=>{ptrs.delete(e.pointerId);if(drag&&(drag.id===e.pointerId||drag.t==='pinch')){drag=null;S.dragPriceRange=null;}if(ptrs.size<2)pinch0=0;dirty();};
  cv.addEventListener('pointercancel',cancel);
  cv.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){S.hover=null;S.hoverLine=null;cv.style.cursor='crosshair';dirty();}});
  cv.addEventListener('contextmenu',e=>{e.preventDefault();if(!geo||!S.B)return;const p=rel(e);if((inPlot(p)||inAxis(p))&&S.drawTool==='cursor')openMenu(geo.priceAt(p.y));});
  cv.addEventListener('dblclick',e=>{if(!geo)return;S.view.yShift=0;S.view.yZoom=1;S.view.off=0;dirty();});
  cv.addEventListener('wheel',e=>{
    e.preventDefault();if(!geo)return;const p=rel(e);
    if(inAxis(p))S.view.yZoom=cl((S.view.yZoom||1)*(e.deltaY>0?1.1:0.9),0.15,10);
    else if(e.shiftKey)S.view.off=cl(S.view.off+(e.deltaY>0?-3:3),0,Math.max(0,geo.last-10));
    else S.view.n=cl(Math.round(S.view.n*(e.deltaY>0?1.12:0.89)),20,800);
    dirty();
  },{passive:false});
  new ResizeObserver(()=>dirty()).observe(wrap);new ResizeObserver(()=>{S.sig.closed=-1;dirty();}).observe($('btEq').parentElement);
}

/* ---------- binding ---------- */
function bind(){
  const card=$('btCard');
  root.dataset.src='csv';
  $('btSrc').addEventListener('change',()=>{root.dataset.src=$('btSrc').value;});
  $('btFile').addEventListener('change',e=>onFiles(e.target.files));
  $('btDataToggle').addEventListener('click',()=>setDataCollapsed(!$('btDataBody').hidden));
  $('btPickStart').addEventListener('click',()=>{if(!S.B)return msg('Muat data terlebih dahulu.','err');if(S.drawTool!=='cursor')setTool('cursor');setPick('start');if(S.pick)msg('Ketuk candle yang ingin dijadikan awal replay.','ok');});
  card.querySelectorAll('[data-draw]').forEach(b=>b.addEventListener('click',()=>{setTool(b.dataset.draw);}));
  $('btDrawUndo').addEventListener('click',()=>{if(S.drawDraft){S.drawDraft=null;}else if(S.drawings.length){S.drawings.pop();S.selDraw=null;renderSelBar();}renderDrawingList();dirty();persist();});
  $('btDrawClear').addEventListener('click',()=>{if(!S.drawings.length&&!S.drawDraft)return;if(confirm('Hapus semua drawing pada chart ini?')){S.drawings=[];S.drawDraft=null;S.selDraw=null;renderSelBar();renderDrawingList();dirty();persist();}});
  $('btDrawingList').addEventListener('click',e=>{
    const d=e.target.closest('[data-del-drawing]');if(d){deleteDrawing(+d.dataset.delDrawing);msg('Drawing dihapus.','ok');return;}
    const s=e.target.closest('[data-sel-drawing]');if(s){S.selDraw=+s.dataset.selDrawing;S.sel=null;syncTicketFromSel();renderSelBar();renderDrawingList();dirty();}
  });
  $('btSelBar').addEventListener('click',e=>{
    if(performance.now()-(S.uiT||0)<400)return;
    const d=S.selDraw!=null?S.drawings[S.selDraw]:null;if(!d)return;
    const c=e.target.closest('[data-c]');if(c){d.color=c.dataset.c;renderSelBar();dirty();persist();return;}
    const b=e.target.closest('[data-sb]');if(!b)return;
    if(b.dataset.sb==='del')deleteDrawing(S.selDraw);else if(b.dataset.sb==='order')orderFromDrawing(d);
  });
  $('btMenu').addEventListener('click',menuClick);
  $('btMenu').addEventListener('pointerdown',e=>e.stopPropagation());
  $('btMagnet').addEventListener('click',()=>{S.magnet=!S.magnet;cfg.magnet=S.magnet;saveCfg();$('btMagnet').classList.toggle('on',S.magnet);msg(S.magnet?'Magnet aktif: titik drawing menempel ke O/H/L/C.':'Magnet nonaktif.','ok');});
  $('btMagnet').classList.toggle('on',S.magnet);
  $('btAuto').addEventListener('click',()=>{S.view.yShift=0;S.view.yZoom=1;S.view.off=0;dirty();});
  $('btFull').addEventListener('click',()=>setFull(!S.full));
  // indikator
  const im=$('btIndMenu');
  im.innerHTML=IND_DEFS.map(d=>`<label><input type="checkbox" data-ind="${d.id}" ${S.ind[d.id]?'checked':''}><i style="background:${d.col}"></i>${d.label}</label>`).join('');
  $('btIndBtn').addEventListener('click',e=>{e.stopPropagation();im.hidden=!im.hidden;});
  im.addEventListener('change',e=>{const c=e.target.closest('[data-ind]');if(!c)return;S.ind[c.dataset.ind]=c.checked;try{localStorage.setItem(LS_IND,JSON.stringify(S.ind));}catch(_){}dirty();});
  document.addEventListener('click',e=>{if(!im.hidden&&!im.contains(e.target)&&e.target!==$('btIndBtn'))im.hidden=true;});
  $('btRR').addEventListener('change',()=>{S.rrPreset=$('btRR').value;const o=getSel();if(o&&o.sl>0){const entry=S.sel.kind==='pos'?o.entry:o.price,tp=autoTpFromSL(entry,o.sl,o.side);if(tp!=null)o.tp=rp(tp);syncTicketFromSel();}else syncTicketTP();S.sig.pos='';dirty();persist();});
  $('btLoadBin').addEventListener('click',onBinance);
  $('btPlay').addEventListener('click',()=>S.playing?pause():play());
  $('btRewind').addEventListener('click',rewindOne);
  $('btStep').addEventListener('click',()=>{if(!S.B)return msg('Muat data dulu.','err');pause();step(1);});
  $('btStep10').addEventListener('click',()=>{if(!S.B)return msg('Muat data dulu.','err');pause();step(10);});
  $('btStepBar').addEventListener('click',()=>{if(!S.B)return msg('Muat data dulu.','err');pause();stepBar();});
  $('btSpeed').addEventListener('change',()=>{S.speed=+$('btSpeed').value;});
  $('btJumpToggle').addEventListener('click',()=>{const r=$('btJumpRow');r.hidden=!r.hidden;});
  $('btJumpGo').addEventListener('click',jumpTo);
  $('btApplySettings')?.addEventListener('click',()=>{
    // Read every control again on Apply so the account panel uses one committed config.
    Object.keys(CFG_MAP).forEach(id=>{const [k,t]=CFG_MAP[id],el=$(id);if(!el)return;if(t==='c')cfg[k]=el.checked;else if(t===1)cfg[k]=nz(el.value);else cfg[k]=el.value;});
    cfg.consistencyPct=cl(nz($('btConsistency')?.value)||nz(cfg.consistencyPct)||40,1,100);
    cfg.risk=nz($('btRisk')?.value)||cfg.risk;
    cfg.autoSL=nz($('btAutoSL')?.value)||0;
    if(!(cfg.balance>=100))cfg.balance=DEF.balance;
    if(!(cfg.contract>0))cfg.contract=DEF.contract;
    if(!(cfg.leverage>=1))cfg.leverage=1;
    const balanceChanged=!!S.B&&Math.abs(nz(cfg.balance)-nz(S.initial))>0.000001;
    let resetForBalance=false;
    if(balanceChanged){
      if(confirm(`Balance awal berubah dari ${fm(S.initial)} menjadi ${fm(cfg.balance)}. Agar Akun & Aturan Prop benar-benar memakai balance baru, reset sesi backtest sekarang? Semua posisi dan trade simulasi yang ada akan dihapus.`)) resetForBalance=true;
      else {cfg.balance=nz(S.initial)||DEF.balance;const balInput=$('btBal');if(balInput)balInput.value=cfg.balance;}
    }
    saveCfg();syncCfgInputs();updateDDExplain();
    if(resetForBalance)resetSession(S.start);
    else {dirty();if(S.B)persist();else updateAccount();}
    const st=$('btApplyStatus');if(st){st.textContent=`Terapkan berhasil · ${new Date().toLocaleTimeString()} · Akun & Aturan Prop memakai pengaturan simulasi${resetForBalance?' dan balance awal baru':''}.`;st.style.color='var(--green)';}
    msg(resetForBalance?'Pengaturan diterapkan dan sesi di-reset dengan balance baru.':'Pengaturan diterapkan ke Akun & Aturan Prop.','ok');
  });
  $('btReset').addEventListener('click',()=>{if(!S.B)return;if(S.closed.length&&!confirm('Reset sesi? Semua trade dan posisi akan dihapus.'))return;resetSession(S.start);msg('Sesi di-reset ke awal replay.','ok');});
  $('btZoomIn').addEventListener('click',()=>{S.view.n=cl(Math.round(S.view.n*0.8),20,800);dirty();});
  $('btZoomOut').addEventListener('click',()=>{S.view.n=cl(Math.round(S.view.n*1.25),20,800);dirty();});
  $('btBuy').addEventListener('click',()=>placeOrder('buy',false));
  $('btSell').addEventListener('click',()=>placeOrder('sell',false));
  $('btQBuy').addEventListener('click',()=>placeOrder('buy',true));
  $('btQSell').addEventListener('click',()=>placeOrder('sell',true));
  $('btLotPlus').addEventListener('click',()=>{const v=menuLots();setLots(v+(v>=1?0.5:v>=0.1?0.1:0.01));});
  $('btLotMinus').addEventListener('click',()=>{const v=menuLots();setLots(v-(v>1?0.5:v>0.1?0.1:0.01));});
  $('btQLot').addEventListener('input',()=>{const v=nz($('btQLot').value);if(v>0){$('btLots').value=v.toFixed(2);if(S.menu)renderMenu(true);}});
  $('btQLot').addEventListener('change',()=>setLots(nz($('btQLot').value)||0.01));
  $('btCloseAll').addEventListener('click',closeAll);
  $('btCalcLot').addEventListener('click',calcLotFromRisk);
  root.querySelectorAll('.bt-pick').forEach(b=>b.addEventListener('click',()=>setPick(b.dataset.pick)));
  $('btExportCsv').addEventListener('click',exportCsv);
  $('btExportPng').addEventListener('click',exportPng);
  $('btPosTable').addEventListener('click',e=>{
    const t=e.target.closest('button');if(!t)return;const d=t.dataset;
    if(d.selectPos)setSel('pos',+d.selectPos);
    else if(d.selectPend)setSel('pend',+d.selectPend);
    else if(d.close)closeById(+d.close);
    else if(d.rev)reverseById(+d.rev);
    else if(d.flip)flipPending(+d.flip);
    else if(d.cancel)cancelById(+d.cancel);
    else if(d.be){const p=getObj('pos',+d.be);if(p&&setLevel('pos',p,'sl',p.entry)){S.sig.pos='';syncTicketFromSel();dirty();persist();msg('SL dipindah ke harga entry (break-even).','ok');}}
  });
  $('btPosTable').addEventListener('change',e=>{
    const el=e.target;if(!el.dataset||!el.dataset.f)return;const p=getObj('pos',+el.dataset.id);if(!p)return;
    const v=nz(el.value),f=el.dataset.f;
    if(v>0){if(!setLevel('pos',p,f,v)){el.value=p[f]>0?p[f]:'';return;}}else p[f]=0;
    S.sig.pos='';syncTicketFromSel();dirty();persist();
  });
  document.addEventListener('keydown',e=>{
    if(!root.classList.contains('active')&&!S.full)return;
    const t=e.target;if(t&&/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName))return;
    if(e.code==='Space'){if(t&&t.tagName==='BUTTON')return;e.preventDefault();S.playing?pause():play();}
    else if(e.code==='ArrowRight'){e.preventDefault();pause();step(e.shiftKey?10:1);}
    else if(e.code==='ArrowLeft'){e.preventDefault();rewindOne();}
    else if(e.code==='Escape'){if(!$('btIndMenu').hidden)$('btIndMenu').hidden=true;else if(S.menu)closeMenu();else if(S.drawDraft||S.drawTool!=='cursor'||S.pick){S.pick&&setPick(S.pick);setTool('cursor');}else if(S.sel||S.selDraw!=null||S.cur){S.cur=null;clearSel();}else if(S.full)setFull(false);dirty();}
    else if(e.code==='Delete'||e.code==='Backspace'){if(S.selDraw!=null){e.preventDefault();deleteDrawing(S.selDraw);}else if(S.sel&&S.sel.kind==='pend'){e.preventDefault();cancelById(S.sel.id);}}
  });
  document.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>{if(S.full)setFull(false);if(t.dataset.view==='backtest'){S.force=false;setTimeout(dirty,30);setTimeout(dirty,250);}}));
  window.addEventListener('resize',()=>dirty());
  bindSettings();bindChart();buildTfButtons();renderDrawingList();renderSelBar();setTool('cursor');
  $('btCloudAuthToggle')?.addEventListener('click',()=>{const bx=$('btCloudAuthBox'),tg=$('btCloudAuthToggle');if(!bx)return;bx.hidden=!bx.hidden;tg.setAttribute('aria-expanded',String(!bx.hidden));cloudSessionBadge();});
  cloudSessionBadge();
  $('btCloudSave')?.addEventListener('click',()=>cloudSaveNow(true));
  $('btCloudRestore')?.addEventListener('click',cloudRestore);
  $('btCloudGoogle')?.addEventListener('click',cloudLoginGoogle);
  $('btCloudEmailLink')?.addEventListener('click',cloudEmailLinkOrCreate);
  $('btCloudEmailLogin')?.addEventListener('click',cloudEmailLogin);
  initCloudAuthStatus();
  try{if(cloudUser())cloudStatus(cloudUser().isAnonymous?'Login anonim aktif · cloud tersedia di perangkat ini':'Login Firebase aktif · cloud siap','ok');}catch(e){}
}
window.__BT.geo=()=>geo;window.__BT.api={openMenu,placeFromMenu,reverseById,flipPending,step,rewindOne};
window.__BT.prepareAccountTransition=async()=>{const u=cloudUser();return {sourceUid:u&&u.isAnonymous?u.uid:null,raw:await captureLocalOrAnonymousRaw(u&&u.isAnonymous?u.uid:null)};};
window.__BT.finishAccountTransition=async snapshot=>{const u=cloudUser();if(!u||u.isAnonymous||!snapshot||!snapshot.raw)return false;if(snapshot.sourceUid&&snapshot.sourceUid!==u.uid)return migrateAnonymousBackup(snapshot.raw,snapshot.sourceUid);try{if(S.B)await cloudSaveNow(false);else await writeCloudRaw(u.uid,snapshot.raw,snapshot.sourceUid?'sesi akun yang sama':'sesi lokal');return true;}catch(e){console.warn('Backtest initial cloud sync',e);return false;}};
bind();offerResume();dirty();
})();

