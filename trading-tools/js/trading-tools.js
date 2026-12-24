/* Membuka tool sesuai halaman. Memakai tombol tab asli, jadi logika lama tidak berubah. */
(() => {
  const view = document.currentScript.dataset.view;
  const open = () => document.querySelector(`.tab[data-view="${view}"]`)?.click();
  open();
  window.addEventListener('load', open, { once: true });
})();
