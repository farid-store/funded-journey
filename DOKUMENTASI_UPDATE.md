# Dokumentasi Update Claude — Integrasi Aman ke Funded Journey

Tanggal sumber: 28 Desember 2026

Dokumen ini menyertai paket `funded-journey-redesign.zip`. Paket telah diaudit terhadap branch `main` dan digabung secara selektif. File aktif yang lebih baru di `main` dipertahankan; salinan HTML/JS/CSS lama dari ZIP tidak dipakai untuk menimpa pekerjaan yang sudah ada.

## Yang digabung
- Shared design tokens dan aturan fokus keyboard melalui `css/gbc-ds.css`.
- Brand settings publik melalui `/api/prop-intel?action=brand`, hanya mengembalikan `brandName` dan `accentColor`.
- Page switcher untuk halaman yang tidak memiliki navigasi mobile permanen.
- Header fallback untuk halaman Trading Tools yang belum memiliki shell header; shell header yang sudah ada hanya diperbarui brand/accent dan tidak diduplikasi.
- Public homepage notice dari `/api/license` action `public:settings`: announcement, maintenance/global-disabled warning, field hero Landing & Notice yang diubah dari nilai default, dan support URL.
- Admin Overview: jumlah pending license requests menjadi tautan cepat ke daftar request.
- Focus states, hidden attribute handling, reduced-motion, dan scroll offset untuk panel.
- Design tokens diterapkan ke halaman utama dan Trading Tools tanpa menghapus HUD, tujuh tombol navigasi mobile, atau tema terminal yang dipilih.

## Sengaja tidak ditimpa
- `terminal.html`, `matchtrader.html`, `control.html`, tool pages, dan file aktif lainnya tetap memakai isi dari `main`; perubahan hanya berupa penambahan lapisan style/script serta class penanda yang aman.
- Best Seller carousel, Partner Manager dinamis, Firm Research, Portal Content, Landing & Notice editor, lisensi, dan API yang sudah ada tetap dipertahankan.
- `index-backup.html`, `index-final-backup.html`, direktori backup, `default.html` dan file backup lain tidak diubah atau dihapus.
- `trading-tools/build-tools.py` tidak dijalankan; tool pages tidak dibangun ulang dari template.

## Temuan audit yang tetap perlu tindakan terpisah
- API AI (Gemini, Groq, Tavily) masih perlu sesi lisensi/server-side authorization; pemeriksaan Origin/Referer saja bukan autentikasi.
- CORS wildcard pada `/api/commands` dan `/api/webhook` perlu keputusan arsitektur/EA; secret environment `DASHBOARD_PIN` dan `EA_WEBHOOK_SECRET` perlu diperiksa di Vercel.
- Gate lisensi di frontend bukan pengganti Security Rules Firestore. Firestore Rules tidak tersedia di ZIP ini dan belum dapat diaudit.
- `matchtrader.html` belum menggunakan gate lisensi pada sumber yang diaudit.
- Source EA `.mq5` tidak disertakan, sehingga validasi autentikasi/protokol EA belum dilakukan.
- Integrasi UI belum diuji live terhadap Firebase/Firestore atau deployment Vercel. Lakukan skenario uji setelah deploy.

## File dari paket sumber yang tidak disalin apa adanya
Versi ZIP untuk beberapa file aktif lebih lama daripada `main` (termasuk `index.html`, `admin.html`, `js/30-prop-intel.js`, `js/29-prop-admin.js`, `api/prop-intel.js`, `css/23-prop-intel.css`, dan halaman Trading Tools). Perubahan yang relevan dipindahkan secara selektif ke versi `main`, bukan mengganti file dengan snapshot ZIP.
