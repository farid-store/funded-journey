
(function(){
  'use strict';
  var root=document.getElementById('view-backtest'),tabs=document.getElementById('btdTabs');
  if(!root||!tabs)return;
  var KEY='gbt_dock_tab_v1',NAMES=['order','pos','hist','stat','akun','set'];
  var mq=window.matchMedia('(max-width:1100px)');

  function stuck(){var s=document.getElementById('btdSentinel');return !!s&&s.getBoundingClientRect().top<-1;}
  function setTab(t,o){
    o=o||{};if(NAMES.indexOf(t)<0)t='order';
    var wasStuck=o.scroll!==false&&mq.matches&&stuck(),on=null;
    root.dataset.btd=t;
    tabs.querySelectorAll('[data-btd]').forEach(function(b){var a=b.dataset.btd===t;b.classList.toggle('on',a);b.setAttribute('aria-selected',a?'true':'false');if(a)on=b;});
    if(on&&tabs.scrollTo)tabs.scrollTo({left:Math.max(0,on.offsetLeft-(tabs.clientWidth-on.offsetWidth)/2),behavior:o.instant?'auto':'smooth'});
    if(wasStuck){var s=document.getElementById('btdSentinel');window.scrollTo(0,window.pageYOffset+s.getBoundingClientRect().top);}
    try{localStorage.setItem(KEY,t);}catch(_){}
  }
  tabs.addEventListener('click',function(e){var b=e.target.closest('[data-btd]');if(b)setTab(b.dataset.btd);});
  var saved='order';try{saved=localStorage.getItem(KEY)||'order';}catch(_){}
  setTab(saved,{instant:true,scroll:false});

  /* accordion: di HP hanya grup pertama yang terbuka; di layar lebar semua terbuka */
  function initAcc(){
    root.querySelectorAll('details.btd-acc[data-def]').forEach(function(d){d.open=mq.matches?d.dataset.def==='open':true;});
    root.querySelectorAll('details.btd-hintbox').forEach(function(d){d.open=!mq.matches;});
  }
  initAcc();
  if(mq.addEventListener)mq.addEventListener('change',initAcc);else if(mq.addListener)mq.addListener(initAcc);

  /* teks bantuan drawing: ketuk untuk buka/tutup */
  var hp=document.getElementById('btDrawHelp');
  if(hp)hp.addEventListener('click',function(){hp.classList.toggle('open');});

  /* riwayat: buka detail, filter, tampilkan lebih banyak */
  var tb=document.getElementById('btTrades'),hc=document.getElementById('btHistCard');
  if(tb)tb.addEventListener('click',function(e){var tr=e.target.closest('tr[data-tid]');if(tr)tr.classList.toggle('open');});
  var hf=document.getElementById('btHistFilter');
  if(hf&&hc)hf.addEventListener('click',function(e){var b=e.target.closest('[data-f]');if(!b)return;hc.dataset.hf=b.dataset.f;hf.querySelectorAll('button').forEach(function(x){x.classList.toggle('on',x===b);});});
  var mo=document.getElementById('btHistMore');
  if(mo&&hc)mo.addEventListener('click',function(){hc.dataset.hall='1';mo.hidden=true;});
})();

