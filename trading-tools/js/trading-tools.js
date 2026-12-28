/* Open the requested module while the live MT5 account snapshot loads. */
(() => {
  const script = document.currentScript;
  const view = script && script.dataset ? script.dataset.view : '';
  const open = () => {
    const content = document.getElementById('content');
    if (content) content.style.display = 'block';
    const tab = document.querySelector('.tab[data-view="' + view + '"]');
    if (tab) tab.click();
    else {
      const active = document.querySelector('.view.active');
      if (active) active.hidden = false;
    }
  };
  open();
})();
