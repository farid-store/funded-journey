
(function(){
  'use strict';
  var ctl=document.getElementById('btCtl');if(!ctl)return;
  function tg(id,cls){
    var b=document.getElementById(id);if(!b)return;
    b.addEventListener('click',function(){var on=ctl.classList.toggle(cls);b.classList.toggle('on',on);b.setAttribute('aria-expanded',on?'true':'false');});
  }
  tg('btSyncToggle','btd-sync-on');
  tg('btReplayMore','btd-more-on');
})();

