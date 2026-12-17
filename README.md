# funded-journey

## Integrasi push trading Golden Break Member Hub

Backend MT5 mengirim event ke Member Hub setelah snapshot Firestore akun berhasil diperbarui. Integrasi ini dipakai untuk event posisi dan pending order; EA tetap mengirim data ke endpoint /api/webhook seperti sebelumnya.

Atur environment variables berikut pada project Vercel funded-journey:

- GBC_SIGNAL_WEBHOOK_URL: https://golden-break-capital.vercel.app/api/webhooks/mt5-signal
- GBC_SIGNAL_WEBHOOK_SECRET: secret acak yang sama persis dengan MT5_SIGNAL_WEBHOOK_SECRET pada project Member Hub.
- GBC_SIGNAL_WEBHOOK_TIMEOUT_MS: opsional, default 8000.

Atur MT5_SIGNAL_WEBHOOK_SECRET pada project Vercel Golden Break Member Hub. Gunakan secret acak yang sama pada kedua project. Jangan gunakan EA_WEBHOOK_SECRET untuk integrasi ini dan jangan pernah menaruh secret di URL atau kode browser.

Webhook mengirim ulang saat state event trading berubah (posisi, SL/TP, pending order, penutupan, atau ambang near-entry/50% TP). Hash state terakhir yang berhasil diproses disimpan pada dokumen akun yang sudah ada untuk mencegah duplikasi dan memungkinkan retry saat request gagal. Heartbeat EA yang diterima berkala memakai mode retry-only untuk memproses antrean FCM yang tertunda tanpa memindai ulang seluruh daftar member. Tidak ada dokumen atau koleksi trading yang dihapus.

Setelah kedua project dideploy dan environment variables diterapkan, uji dengan membuat pending order baru atau membuka posisi. Endpoint health webhook /api/webhook?health=1 juga menampilkan apakah URL dan secret integrasi sudah terkonfigurasi.
