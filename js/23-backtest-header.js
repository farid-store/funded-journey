
(function(){
  'use strict';
  /* bungkus tombol aksi agar bisa jadi satu baris geser di HP (di desktop wrapper tidak berefek: display:contents) */
  function wrap(){
    var host=document.querySelector('.top-actions');
    if(!host||host.querySelector('.btd-hbtns'))return;
    var sels=['.theme-sw','#fxBtn','#notifBtn','#diagBtn','#ecoReads','#ecoBtn','#ecoFullBtn','#refreshBtn','#exportBtn','#limitsBtn'];
    var w=document.createElement('div');w.className='btd-hbtns';var placed=false;
    sels.forEach(function(s){
      var e=host.querySelector(':scope > '+s);if(!e)return;
      if(!placed){host.insertBefore(w,e);placed=true;}
      w.appendChild(e);
    });
  }
  if(document.readyState==='complete')setTimeout(wrap,0);
  else window.addEventListener('load',function(){setTimeout(wrap,0);});
})();

