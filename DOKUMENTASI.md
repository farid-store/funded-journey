# DOKUMENTASI — Golden Break Terminal

> Berlaku untuk versi **terpisah** (`index.html` + `css/` + `js/`). Semua nomor baris merujuk ke file di zip tersebut dan akan bergeser setelah diedit; kalau meleset, cari nama fungsinya.
> Folder `theme/` (`dashboard-ui.css`, `cert-config.js`, `cert-engine.js`) dan kode server/EA (`/api/*`, MQL5) **tidak ada di berkas yang dianalisis**, jadi isinya tidak didokumentasikan.
> Dokumen ini disusun dari pembacaan bagian-bagian utama kode (bukan setiap baris). Lampiran A–D dibuat otomatis dengan pencocokan pola, sehingga bisa ada yang terlewat.

## 1. Gambaran arsitektur

```
MT5 + EA ──HTTP──> /api/webhook (Vercel) ──> Firestore (funded-journey)
                                                 │ baca (polling / realtime)
                                                 ▼
Dashboard (index.html + js/) ──PIN──> /api/commands ──> EA mengambil perintah (±5 dtk)
Binance REST/WebSocket ──> Trend/Liquidity/Key Levels, Quantum DOM, Monte Carlo, Backtest
```

- Tanpa framework dan tanpa build. Semua script klasik (global), dijalankan **berurutan sesuai nomor file**.
- `js/07-app-core.js` adalah pusat: Firebase, state akun, render utama, tab, kontrol EA. Modul lain membacanya lewat `window.__FX`.
- Library luar: Firebase compat 10.13.0, qrcode-generator 1.4.4, SheetJS 0.18.5, Three.js r128 (dimuat saat dibutuhkan), Tailwind/Chart.js/TradingView (di dalam dokumen F-Terminal).

### Jembatan antar modul
| Global / event | Fungsi |
|---|---|
| `window.__FX` | state & helper inti (akun, history, format) |
| `window.__FXUI` | update HUD/arena setelah render |
| `window.__FX_RECAP_DATA` + event `fx-recap-sync` | data untuk Trade Recap PNG |
| `window.__NEWS`, `window.__CAL` | berita & kalender |
| `window.__THEME` + event `ffx-theme` | tema |
| `window.__BT` | Backtest Lab |
| `window.__QDI`, `__QMC_CORE`, `__QMC_RX` | instance Quantum DOM & Monte Carlo |
| `window.__MLITE` | mode ringan untuk HP |
| `window.__GBC_PAYOUT` + event `gbc:payout-updated` | dompet payout |

## 2. Urutan boot
1. `<head>`: script kecil menerapkan tema (`ffx_theme`) dan mode ringan (`fx_low`) sebelum halaman tampil.
2. CSS dimuat (01 → 20). Aturan belakangan menimpa yang awal.
3. `01-admin-unlock` menyamakan `?admin=1` / `?owner=1`; `02-proof-portal` mengambil alih halaman bila URL berisi `?gbc`, `?p`, atau `?verify`.
4. `03`–`06`: ikon, partner, kalender, tema.
5. `07-app-core`: init Firebase → login anonim → `listenAccounts()` → `selectAccount(id)` → listener data → `renderAll()`.
6. Modul fitur `08`–`24` mengaitkan diri ke DOM dan ke render utama.

## 3. Alur data inti (`js/07-app-core.js`)

### 3.1 Firestore
| Path | Isi | Batas baca |
|---|---|---|
| `accounts/{login}` | snapshot akun dari EA (balance, equity, positions, batas loss, dst.) | polling/realtime |
| `accounts/{login}/history` | trade tertutup | 4000 |
| `accounts/{login}/equityCurve` | titik kurva (`ts`) | 1000 |
| `accounts/{login}/signals` | log sinyal EA | 300 awal (600 realtime) |
| `accounts/{login}/dailyPnl` | total harian | semua, lalu inkremental |
| `accounts/{login}/newsEvents` | berita | 60 terbaru (mode hemat) |
| `accounts/{login}/marketBars` | OHLC dari EA | 60 |
| `accounts/{login}/commands` | antrean & status perintah | 15 |
| `payoutWallets/config` | daftar wallet | realtime |
| `gbcPublic/payoutRegistry` | registri payout publik | baca/tulis |
| `users/{uid}/backtestSnapshots/latest` (+ `chunks`) | cadangan Backtest | per user |
| `config/partners` | link partner | baca publik (REST) |

### 3.2 Mode hemat (`ECO`)
| Mode | Akun aktif | Daftar akun & data lain |
|---|---|---|
| Realtime | listener | listener |
| Hemat (default) | 30 dtk | 120 dtk |
| Ultra | 90 dtk | 300 dtk |

Polling berhenti saat tab browser tersembunyi. History/curve/signals/daily disimpan di `localStorage` (`fx_c_*`) dan hanya dokumen baru yang dibaca. Pilihan mode: `fx_eco`.

### 3.3 Snapshot Guard
Mencegah balance/equity berkedip bila ada penulis kedua ke dokumen yang sama.
- Sidik sumber: `login|server|company|currency|leverage|eaVersion` + level balance (toleransi 12%).
- Menyimpan 8 observasi terakhir. Prioritas pilihan: pin manual (`fx_pin_{id}`) → 3 snapshot berturut dari sumber sama → kelompok terbanyak (lalu versi EA tertinggi).
- Snapshot dengan `updatedAt` lebih lama ditolak.
- `cleanCurve()` membuang titik kurva yang menyimpang >12% dari median tetangganya.

### 3.4 Status koneksi
Live ≤ 45 dtk + jeda polling; Stale ≤ 120 dtk + jeda polling; selebihnya Terputus. Penyebab didiagnosis lewat `/api/webhook?health=1` (maks. 1x per 30 dtk).

### 3.5 Render
`renderAll()` di-debounce 60 ms → EA strip, overview, posisi, order, history, analitik, kalender, portfolio, risk, margin guard, info akun, alert, command, status, `__FXUI.update()`. `memoHTML()` hanya mengganti `innerHTML` bila isinya berubah.

**Menambah tab baru:** tombol `<button class="tab" data-view="xxx">` + `<div class="view" id="view-xxx">`. Klik tab hanya menukar class `active`.

## 4. Kontrol EA & keamanan

| Aksi | Pemicu | Parameter |
|---|---|---|
| `open_order` | `#ctlBuy` / `#ctlSell` | arah, lot (default 0.01), SL, TP |
| `close_ticket` | tombol tutup posisi | ticket |
| `ea_on` / `ea_off` | `#ctlEaOn` / `#ctlEaOff` | — |
| `sync_on` / `sync_off` | `#ctlSyncOn` / `#ctlSyncOff` | — |
| `save_wallets` | tab Wallet | daftar wallet |
| lainnya | tombol `[data-cmd]` di tab Control | sesuai atribut |

- Perintah dikirim `POST {API_BASE}/api/commands` dengan PIN (disimpan di `sessionStorage`, dihapus bila 401).
- Aksi berisiko memakai `armOrFire()` (klik dua kali).
- **Validasi Max Floating Loss di web** (`open_order`): SL wajib, posisi SL valid, risiko = `|entry−SL| / tickSize × tickValueLoss × lot` (cadangan: `contractSize`, akun USD) harus ≤ `baseline × effectivePct%`. EA tetap validator final.

### 4.1 Catatan keamanan (perlu ditindaklanjuti)
1. **`?api=` bisa membocorkan PIN.** `API_BASE` diambil dari URL, dan PIN dikirim ke alamat itu. Link berisi `?api=https://server-lain` akan mengirim PIN Anda ke server tersebut. Sarannya: hapus parameter ini atau batasi ke daftar domain sendiri.
2. **`?fb=`** mengganti konfigurasi Firebase dari URL. Sebaiknya dibatasi juga.
3. **Link Verification Proof bisa dipalsukan.** Tanda tangannya hash 6 karakter yang dihitung di browser (`02-proof-portal.js`), jadi siapa pun yang membaca kode bisa membuat link "valid". Verifikasi sungguhan harus ditandatangani di server.
4. **Mode admin/owner** (`?admin=1` atau klik logo 3×) hanya mengubah tampilan, bukan pengaman.
5. Web membaca Firestore dengan login anonim dan menulis `gbcPublic/payoutRegistry` langsung. Periksa **Firestore Rules** (tidak ikut dianalisis). API key Firebase di kode memang normal terlihat; pengamannya adalah Rules.

## 5. Fitur per modul

### 5.1 Overview, HUD, Sinyal — `08-hud-overview.js`
- Scene isometrik SVG, chip HUD dengan animasi angka, ticker harga XAU (Binance, cadangan gold-api.com).
- Trend multi-timeframe + Fibo mengikuti aturan EA; harga antar-snapshot = feed live + kalibrasi selisih broker.
- Sinyal (tab `sig`): AO + Stochastic + divergence + konteks pada M1–H1 (default M5, M15, M30, H1; skor minimum 60).
- Peluang historis dari hasil outcome tracker: win rate = TP/(TP+SL), dengan batas bawah Wilson 95%. Bucket skor 0–39, 40–59, 60–79, 80–100.

### 5.2 Arena & efek — `09-arena-effects.js`
Tilt 3D, HP/Shield/XP, quest board, arena Three.js, tombol FX dan notifikasi. `fx_low` mematikan efek berat.

### 5.3 Risk & Margin Rule Guard — `07-app-core.js` (`mgCalc`, `renderRisk`)
- Default: basis `balance`, limit 80%, buffer 10%, contract 100. Disimpan di `ffx_marginrule` (dipakai juga oleh Backtest dan Quantum DOM).
- `limit = basis × pct%`; `safeLimit = limit × (1 − buffer%)`.
- Margin per lot = kalibrasi `marginTerpakai / lot` dari EA (bila satu simbol), jika tidak `contract × harga / leverage`.
- `addMax = (limit − terpakai) / perLot` dibulatkan ke bawah 0,01 (dibatasi `maxLot`).
- Status: `violation` bila lewat limit/maxLot; `warn` bila lewat safeLimit atau sisa aman ≤ 0.
- Risk monitor memakai field EA (`dailyLossPct`, `dailyRoomMoney`, dst.) dan menghitung lokal bila tidak ada.
- Modal Limits hanya menampilkan nilai (input read-only; submit hanya menutup).

### 5.4 Compliance, Journal, Liquidity — `12-analytics-journal.js`
- Fokus/shortcut, Edge Lab, journal (`accounts/{id}/journal`), Challenge + Monte Carlo challenge.
- Start, target, DD harian & total diambil dari EA dan **menimpa** isian lokal.
- Heatmap likuiditas, funding/OI/taker ratio, alert level, Key Levels: dari Binance Futures publik.
- Compliance Auditor default: durasi min 60 dtk, trade cepat maks 20%, lot maks 3× median, lonjakan lot setelah loss 1,5×, news 3, risk 3. Disimpan per akun (`ffx_cs_{id}`).
- Sertifikat PNG dan Share Center (teks WhatsApp).
- `13-intel.js`: panel Command Intel. `10-ai-context.js`: menyusun konteks data EA + kamus field untuk chat AI. `11-terminal-integration.js`: dokumen F-Terminal disimpan sebagai **satu string besar** (`terminalDocument`) yang dirender terpisah; mengedit UI-nya berarti mengedit string ini.

### 5.5 Share, Trade Card, Sertifikat — `16-trade-studio.js`
Deteksi prop firm dari nama server; candle diambil dari `marketBars` pada rentang trade; bila tidak ada, digambar **ilustrasi 28 candle** (bukan data pasar asli). Kartu P/L dan sertifikat beberapa format, tema dari `theme/cert-config.js` & `cert-engine.js`. Profil: `ffx_p_{id}`, `ffx_share_profile_{id}`; mode chart `ffx_mr2_chart_mode`.

### 5.6 Trade Recap PNG — `20-trade-recap-png.js`
Sumber data: akun aktif, input manual (`gb_trp_manual_trades_v2`), atau impor laporan MT5 (XLSX/XML/XLS/HTML/CSV); tiap sumber dipisah. Latar dipilih acak dari `theme/theme1.png`, `theme2.jpg`, dst.
Catatan: ID `trpCalMonthTitle`, `trpCalClearMonth`, `trpCalGrid` ganda di `index.html`; `getElementById` hanya mengambil yang pertama.

### 5.7 Backtest Lab — `17`, `21`, `22`, `23`
- Data: CSV atau Binance. Timeframe M1, M5, M15, M30, H1, H4, D1.
- Order: market, buy/sell limit & stop, reversal (termasuk konversi pending), drag SL/TP, menu "+" di chart, alat gambar, indikator (hanya sampai candle replay).
- Mundur (rewind) memulihkan posisi, pending, trade, equity, dan status rule dari checkpoint.
- `processCandle(k)`: (1) pending terpicu → cek margin & margin rule; bila SL dan fill di candle sama, SL dianggap kena dulu (konservatif); TP order LIMIT di candle itu hanya sah bila close melewatinya. (2) Exit posisi yang dibuka di candle sebelumnya.
- P/L = `selisih harga × lot × contract − komisi×lot`; R = P/L ÷ risiko SL awal.
- Max FL aktif: posisi tanpa SL ditutup otomatis setelah tenggang (default 30 dtk, rentang 5–600); timer dijeda saat tab di background.
- Cloud: login Google/email, data dipecah per chunk di `users/{uid}/backtestSnapshots`.
- `21`–`23`: accordion, filter riwayat, dan tata letak HP.

### 5.8 Quantum DOM — `18-quantum-dom-dual.js`
Dua instance `QDInit(CFG)` (emas XAUUSDT dan Nasdaq QQQUSDT) + panel Sinyal Realtime.
- Data: klines, depth, aggTrade (Binance futures, fallback spot; REST polling bila WebSocket diblokir).
- Candle berjalan tidak dipakai untuk zona agar tidak berkedip.
- **Deteksi zona:** candle basis range ≤ 1,5 ATR; impuls 3 candle ≥ `thS`×ATR dengan body candle berikutnya ≥ 0,7 ATR (kuat), atau ≥ `thM` dan 0,4 ATR (menengah). Lebar dijepit 0,2–1,3 ATR; tumpang tindih >50% dibuang.
- **Uji zona:** "tembus" bila close melewati zona; "ditahan" bila close menjauh atau bertahan `hold` candle.
- **Kekuatan buyer:** order book 0,4 + taker 20 candle 0,3 + arus live 0,3 (bobot dinormalisasi bila ada yang kosong).
- **Rencana trade:** entry tepi/tengah zona, SL = tepi jauh ∓ buffer×ATR, TP dari zona lawan / likuiditas / 2R (min 0,8R, maks 3), lot = balance×risk% ÷ rugi per lot, lalu dicek ke Margin Guard.
- Offset harga broker hanya untuk emas (XAU/PAXG).
- Analisis: sweep & EQH/EQL, CVD + divergensi, absorpsi, premium/discount + OTE, heatmap DOM, peredam berita.
- Preset:

| Preset | TF | Candle | Maks zona | thS / thM | Hold |
|---|---|---|---|---|---|
| Scalp | 5m | 100 | 3 | 1,6 / 0,9 | 4 |
| Intraday | 15m | 150 | 4 | 1,8 / 1,0 | 6 |
| Swing | 1h | 200 | 5 | 2,0 / 1,2 | 8 |

- Skor minimum sinyal default 70 (`qs_min`, rentang 40–95). Setelan pair disimpan dengan prefiks `qd_` yang diganti per instance.

### 5.9 Monte Carlo — `19-quantum-dom-montecarlo.js`
1. Parameter: volatilitas EWMA + Parkinson, residu historis (bootstrap, ekor tebal dipertahankan), ATR/EMA, bias arah (DOM + taker + EMA + momentum), pola sesi.
2. Simulasi: default 2000 jalur (HP 1000), horizon 24 candle, pantul/tembus zona SnD, ekstrem intrabar dengan jembatan Brownian.
3. Hasil: peluang sentuh level, TP vs SL, kurva kumulatif.
4. Kalibrasi: walk-forward dan Platt scaling dari tracker.
5. Pemindai multi-horizon (M15 ≤12 jam, H1 24–48 jam), tracker before/after, pencatat reaksi zona, tampilan "simple", garis ekspektasi yang dikunci selama horizon (`lock`), target minimum 50 pip (`minTgt`, pip emas 0,1).
Setelan: prefiks `qmc_`. Angka peluang adalah estimasi model, bukan jaminan.

### 5.10 Modul lain
- `04-partner-promo`: kartu 5 broker + 5 prop firm, bisa diedit pemilik (`ffx_partners_v1`, kunci `ffx_pt_key`).
- `05-economic-calendar`: kalender MT5 via EA + event manual.
- `06-theme-switcher`: Citadel, Professional Soft, Graphite Pro.
- `14-cost-roi-tracker`: modal, P/L, withdrawal, ROI/ROE; sinkron `costroi:load/save` dengan nomor revisi (konflik 409 → pilih versi).
- `15-proof-affiliate`: lembar link afiliasi pada halaman proof.
- `24-payout-wallet`: daftar payout, dedupe per ID & TX hash, cek transaksi on-chain (TRON, BSC, Ethereum, Arbitrum, Polygon, Base, Bitcoin), sinkron `gbcPublic/payoutRegistry`, cache `gbc_payouts_v1`.

## 6. Panduan mengubah UI/UX
| Target | File |
|---|---|
| Token warna, font, kartu, tombol | `css/01-base.css` |
| Warna tema Soft / Graphite / Emerald | `css/05-theme-auto.css` |
| Penyesuaian UI global | `css/06-ui-polish.css` |
| Responsif HP semua tab | `css/18-mobile-all-tabs.css` |
| Per fitur | lihat Lampiran A |

Aturan aman:
- **Jangan ubah `id`, `data-view`, `data-*`** — JavaScript bergantung padanya (Lampiran B).
- Class bisa dipakai JS juga; cari dulu sebelum mengganti nama.
- Bila perubahan CSS tidak berefek, cek file bernomor lebih besar yang menimpanya, dan style yang disuntikkan dari JS.
- Uji di tema terang & gelap, desktop & HP.


## Lampiran A — Daftar file

| File | Baris | KB | Keterangan (komentar awal) |
|---|---|---|---|
| `css/01-base.css` | 3806 | 61 | FaridFX CITADEL — Command Deck (3D game UI) Dunia 3D = Three.js (WebGL) + CSS 3D. Hemat ba |
| `css/02-intel.css` | 735 | 10 |  |
| `css/03-market-replay-mobile.css` | 161 | 2 | Market Replay / PnL share: responsive layout, additive only |
| `css/04-market-replay-studio.css` | 1722 | 28 |  |
| `css/05-theme-auto.css` | 4150 | 102 | THEME-AUTO |
| `css/06-ui-polish.css` | 1996 | 33 | UI POLISH — perapian visual (tanpa mengubah logika/JS). Berlaku di semua tema; aturan "pro |
| `css/07-backtest-lab.css` | 1043 | 16 | Backtest Lab v2 — layout TradingView-style & mobile-first |
| `css/08-backtest-cloud-sync.css` | 1839 | 28 | Quantum DOM Liquidity Matrix v5 |
| `css/09-quantum-dom-layout.css` | 864 | 13 | MODE RINGAN (HP / tombol FX: HEMAT) |
| `css/10-backtest-controls.css` | 222 | 3 | Backtest Lab: utilitas chart (Replay) dan Sync akun dipisah; sesi login tersembunyi secara |
| `css/11-backtest-mobile-fix.css` | 380 | 6 | Backtest Lab: perbaikan khusus layar HP |
| `css/12-backtest-dock-v1.css` | 858 | 16 | Backtest Lab · Dock — panel bertab, kartu ringkas, tanpa scroll panjang |
| `css/13-backtest-dock-v2.css` | 405 | 8 | Backtest Lab · Dock v2 — area chart ringkas di HP |
| `css/14-backtest-header.css` | 330 | 6 | Header (Golden Break … Last snapshot) · ringkas & rapi di HP |
| `css/15-quantum-dom-dual.css` | 2598 | 40 | Quantum DOM · Dual Market + Sinyal Realtime |
| `css/16-trade-recap-png.css` | 580 | 9 |  |
| `css/17-ea-strip.css` | 199 | 2 | Satukan #eaStrip dan #accountStrip jadi 1 kartu, 1 kolom di semua ukuran layar |
| `css/18-mobile-all-tabs.css` | 792 | 9 | ALL TABS MOBILE FRIENDLY — additive only (desktop & Backtest aman) |
| `css/19-quantum-dom-montecarlo.css` | 2378 | 34 | Quantum DOM · Mode Monte Carlo (ikut tema lewat variabel CSS) |
| `css/20-payout-wallet.css` | 475 | 7 | Global Lifetime Reward (Khusus Tab Wallet) |
| `js/01-admin-unlock.js` | 103 | 3 |  |
| `js/02-proof-portal.js` | 1431 | 65 |  |
| `js/03-icons.js` | 159 | 14 | FaridFX Icon System — emoji -> SVG (otomatis untuk markup statis & konten dinamis) |
| `js/04-partner-promo.js` | 169 | 14 | FaridFX Partner & Promo — kartu/banner link IB/afiliasi (5 broker + 5 prop firm), bisa die |
| `js/05-economic-calendar.js` | 118 | 8 | FaridFX Kalender Ekonomi — agenda berita lengkap di Overview (dari kalender MT5 via EA + e |
| `js/06-theme-switcher.js` | 82 | 7 | FaridFX tema: Citadel (asli) · Professional Soft (terang) · Graphite Pro (gelap netral) |
| `js/07-app-core.js` | 1607 | 110 |  |
| `js/08-hud-overview.js` | 763 | 62 | warna & scene isometrik (SVG, ringan) |
| `js/09-arena-effects.js` | 261 | 21 | tilt 3D (kartu miring mengikuti kursor) |
| `js/10-ai-context.js` | 209 | 19 | FaridFX AI Context Bridge v2 - Konteks dibangun dari data yang BENAR-BENAR dikirim EA ke F |
| `js/11-terminal-integration.js` | 56 | 121 | ══════════════ TERMINAL DESIGN SYSTEM ══════════════ |
| `js/12-analytics-journal.js` | 449 | 70 | Fokus, shortcut, count-up |
| `js/13-intel.js` | 56 | 8 |  |
| `js/14-cost-roi-tracker.js` | 603 | 58 | FaridFX Trading Cost & ROI Tracker — modal, profit/loss, net P/L, withdrawal, ROI & ROE (C |
| `js/15-proof-affiliate.js` | 489 | 21 |  |
| `js/16-trade-studio.js` | 2254 | 110 | Golden Break Trade Card & Certificate Studio v2.4 - Deteksi Prop Firm otomatis dari nama s |
| `js/17-backtest-lab.js` | 2042 | 140 | BACKTEST LAB |
| `js/18-quantum-dom-dual.js` | 2105 | 265 | Quantum DOM · Dual Market (XAUUSDT + QQQUSDT) + panel Sinyal Realtime |
| `js/19-quantum-dom-montecarlo.js` | 1184 | 145 | Quantum DOM · Mode Monte Carlo (prediksi harga + uji sinyal) ===== Memakai data yang SUDAH |
| `js/20-trade-recap-png.js` | 1803 | 68 |  |
| `js/21-backtest-dock.js` | 44 | 2 | accordion: di HP hanya grup pertama yang terbuka; di layar lebar semua terbuka |
| `js/22-backtest-dock-controls.js` | 13 | 0 |  |
| `js/23-backtest-header.js` | 20 | 0 | bungkus tombol aksi agar bisa jadi satu baris geser di HP (di desktop wrapper tidak berefe |
| `js/24-payout-wallet.js` | 928 | 40 |  |

## Lampiran B — Peta tab → elemen → JS

Format: `id` (baris di index.html) → nomor file JS yang menyebut id tersebut. Tanda `-` berarti tidak ditemukan sebagai teks langsung (bisa dirakit dinamis atau hanya untuk CSS).

### (di luar tab: header, modal, dll.) — mulai baris 20

`marketReplayMobileResponsive` (20) → -; `marketReplayStudioPolish` (23) → -; `theme-auto` (24) → -; `ui-polish` (25) → -; `btx-css` (26) → -; `bt-cloud-sync-style` (27) → -; `qd-v9-layout` (27) → -; `bt-ctl-layout` (28) → -; `bt-mobile-fix` (29) → -; `bt-dock-v1` (30) → -; `bt-dock-v2` (31) → -; `bt-header-m1` (32) → -; `qd-dual-style` (33) → -; `trade-recap-png-css` (35) → -; `ea-strip-unified` (39) → -; `all-tabs-mobile-v1` (42) → -; `gbc-unified-admin` (49) → -; `gbc-proof-portal-v6` (58) → -; `qmc-style` (61) → -; `plRank` (77) → 09; `plStreak` (77) → 09; `barHp` (79) → 09; `valHp` (79) → 09; `barSh` (80) → 09; `valSh` (80) → 09; `barXp` (81) → 09; `valXp` (81) → 09; `ticker` (86) → -; `tkBar` (87) → 08; `tkSrc` (89) → 08; `tkPrice` (90) → 08; `tkChg` (91) → 08; `tkRangeDot` (91) → 08; `tkHL` (91) → 08; `spkG` (93) → -; `tkSparkArea` (93) → 08; `tkSparkLine` (93) → 08; `tkBroker` (94) → 08; `hudBal` (98) → 08,20; `hudBalSub` (98) → 08; `hudEq` (99) → 08; `hudEqSub` (99) → 08; `hudFloat` (100) → 08; `hudFloatSub` (100) → 08; `hudMargin` (101) → 08; `hudMarginSub` (101) → 08; `accountSelect` (105) → 07,16,24; `dot` (106) → 03,07; `status` (106) → 07,13,14; `statusSub` (106) → 07; `fxBtn` (108) → 06,09,12,23; `notifBtn` (109) → 09,23; `diagBtn` (110) → 08,09,13,23; `ecoReads` (111) → 07,23; `ecoBtn` (112) → 07,23; `ecoFullBtn` (113) → 07,23; `refreshBtn` (114) → 07,23; `exportBtn` (115) → 07,23; `limitsBtn` (116) → 07,23; `eaStrip` (120) → 07; `accountStrip` (121) → -; `accLogin` (122) → 07,16,24; `accServer` (122) → 07; `accCompany` (122) → 07; `accCurrency` (123) → 07; `accLev` (123) → 07; `lastSnapshot` (123) → 07,13; `diagBanner` (125) → 07,08; `alertsBox` (126) → 07; `controlPip` (139) → 07; `state` (159) → 07; `content` (163) → 07; `qdTpl` (1016) → 18; `qdSymBtn` (1022) → 18; `qdPx` (1023) → 18; `qdLive` (1024) → 18; `qdChips` (1027) → 18; `qdPreSeg` (1029) → 18; `qdTfSeg` (1030) → 18,19; `qdModeSeg` (1031) → 18; `qdAlertBtn` (1032) → 18; `qdFocusBtn` (1032) → 18; `qdSetBtn` (1032) → 18; `qdStale` (1035) → 18; `qdNews` (1035) → 18; `qdSet` (1037) → 18; `qdN` (1040) → 18; `qdLot` (1041) → 18; `qdOfs` (1042) → 18; `qdOfsV` (1043) → 18; `qdOfsU` (1043) → 18; `qdStaleSec` (1044) → 18; `qdOfsInfo` (1045) → 18; `qdThS` (1048) → 18; `qdThM` (1049) → 18; `qdHold` (1050) → 18; `qdMaxZ` (1051) → 18; `qdNear` (1052) → 18; `qdVolTh` (1056) → 18; `qdSrc` (1061) → 18; `qdEmaN` (1062) → 18; `qdSwL` (1063) → 18; `qdAlOn` (1067) → 18; `qdAlSnd` (1068) → 18; `qdAlNtf` (1069) → 18; `qdAlDist` (1070) → 18; `qdWImp` (1074) → 18; `qdWImpL` (1074) → -; `qdWFr` (1075) → 18; `qdWFrL` (1075) → -; `qdWVol` (1076) → 18; `qdWVolL` (1076) → -; `qdWDom` (1077) → 18; `qdWDomL` (1077) → -; `qdWFlow` (1078) → 18; `qdWFlowL` (1078) → -; `qdFrMode` (1079) → 18; `qdGap` (1080) → 18; `qdSetReset` (1083) → 18; `qdReload` (1083) → 18; `qdNS` (1087) → 18; `qdBias` (1088) → -; `qdBiasTxt` (1089) → 18; `qdSplB` (1090) → 18; `qdSplS` (1090) → 18; `qdSpark` (1091) → 18; `qdM1` (1093) → 18; `qdM1v` (1093) → -; `qdM2` (1094) → 18; `qdM2v` (1094) → -; `qdM3` (1095) → 18; `qdM3v` (1095) → -; `qdFol` (1097) → 18; `qdND` (1099) → 18; `qdLqCard` (1102) → -; `qdLqMode` (1103) → 18; `qdLqTg` (1103) → 18; `qdLq` (1104) → 18; `qdLqWin` (1106) → 18; `qdLqRng` (1107) → 18; `qdLqCon` (1108) → 18; `qdLqBasis` (1109) → 18; `qdLqWh` (1110) → 18; `qdLqRef` (1111) → 18; `qdLqSt` (1113) → 18; `qdLqHv` (1113) → 18; `qdLqScale` (1114) → 18; `qdLqBox` (1115) → 18; `qdLqCv` (1115) → 18; `qdLqSum` (1116) → 18; `qdSBar` (1122) → -; `qdSrBuy` (1124) → 18; `qdSrSell` (1125) → 18; `qdSrPin` (1126) → 18; `qdScalp` (1127) → 18; `qdScalpCk` (1127) → 18; `qdSRes` (1129) → 18; `qdBox` (1130) → 18; `qdCv` (1131) → 18; `qdLiveBtn` (1132) → 18; `qdOv` (1133) → 18; `qdNav` (1135) → 18; `qdLayBar` (1136) → 18; `qdLayCnt` (1137) → 18; `qdLayers` (1138) → 18; `qdTabs` (1144) → 18; `qdPane` (1145) → 18; `qdAna` (1146) → 18; `qd_fxLiq` (1147) → -; `qdEqTol` (1147) → 18; `qaLiq` (1147) → 18; `qd_fxPlan` (1148) → -; `qdPlRisk` (1148) → 18; `qdPlEntry` (1148) → 18; `qdPlBuf` (1148) → 18; `qdPlRR` (1148) → 18; `qdPlBal` (1148) → 18; `qaPlan` (1148) → 18; `qd_fxCvd` (1149) → -; `qdAbsVol` (1149) → 18; `qaCvd` (1149) → 18; `qd_fxPd` (1150) → -; `qdPdN` (1150) → 18; `qdPdF` (1150) → 18; `qaPd` (1150) → 18; `qd_fxHeat` (1151) → -; `qdHeatClr` (1151) → 18; `qaHeat` (1151) → 18; `qd_fxNews` (1152) → -; `qdNwPre` (1152) → 18; `qdNwPost` (1152) → 18; `qdNwImp` (1152) → 18; `qdNwCcy` (1152) → 18; `qdNwDamp` (1152) → 18; `qaNews` (1152) → 18; `qdArus` (1156) → 18; `qaRate` (1159) → 18; `qaB` (1160) → 18; `qaS` (1160) → 18; `qdWave` (1161) → 18; `qaWT` (1161) → 18; `qaWB` (1161) → 18; `qaWN` (1161) → 18; `qaK1` (1162) → 18; `qaK2` (1162) → 18; `qaK3` (1162) → 18; `qaK4` (1162) → 18; `qdTapeMin` (1166) → 18; `qaTape` (1167) → 18; `qdDomx` (1175) → 18; `qdCrCount` (1178) → 18; `qdCrSrc` (1179) → 18; `qdCrInt` (1180) → 18; `qdCrRef` (1181) → 18; `qdTestBtn` (1182) → 18; `qdBrkAlert` (1183) → 18; `qdTestOut` (1185) → 18; `qdCrg` (1186) → 18; `qdCrC15` (1187) → -; `qdCr15s` (1187) → -; `qdCr15` (1187) → 18; `qdCr15d` (1187) → -; `qdCr15x` (1187) → -; `qdCrC30` (1188) → -; `qdCr30s` (1188) → -; `qdCr30` (1188) → 18; `qdCr30d` (1188) → -; `qdCr30x` (1188) → -; `qdCrC60` (1189) → -; `qdCr60s` (1189) → -; `qdCr60` (1189) → 18; `qdCr60d` (1189) → -; `qdCr60x` (1189) → -; `qdCrC240` (1190) → -; `qdCr240s` (1190) → -; `qdCr240` (1190) → 18; `qdCr240d` (1190) → -; `qdCr240x` (1190) → -; `qdCrGuide` (1191) → -; `qdCrNote` (1202) → 18; `qdDomList` (1203) → 18; `qdFsig` (1207) → 18; `qdFgrid` (1208) → 18; `qdFz` (1209) → 18; `qdFa` (1210) → 18; `qdFn` (1211) → 18; `qdFs` (1212) → 18; `qdFl` (1213) → 18; `toast` (1354) → 07; `dayModalOverlay` (1356) → 07; `dayModalTitle` (1358) → 07; `dayModalClose` (1358) → 07; `dayModalBody` (1359) → 07; `limitsModalOverlay` (1363) → 07; `limitsModalClose` (1365) → 07; `limitsForm` (1367) → 07; `cfgLabel` (1368) → 07; `cfgStartBal` (1369) → 07; `cfgDaily` (1370) → 07; `cfgOverall` (1371) → 07; `cfgRiskPos` (1372) → 07; `walletModalOverlay` (1380) → 07; `walletModalClose` (1382) → 07; `walletAddForm` (1384) → 07; `wLabel` (1385) → 07; `wNetwork` (1387) → 07; `wAddress` (1394) → 07; `wApiKey` (1395) → 07; `walletAdminList` (1398) → 07; `diagModalOverlay` (1405) → 08; `diagModalClose` (1407) → 08; `diagBody` (1408) → 08; `faridfx-ai-context` (1424) → -; `faridfx-terminal-integration` (1425) → -; `gbc-proof-affiliate-v3` (1435) → -; `gbc-trade-studio-v2` (1438) → -; `qmc-js` (1444) → -; `trade-recap-png-js` (1447) → -; `bt-dock-js` (1450) → -; `bt-dock-js2` (1451) → -; `bt-header-js` (1452) → -; `gbc-payout-wallet-css` (1461) → -; `gbc-payout-wallet-js` (1463) → -

### view-overview — mulai baris 164

`ptStrip` (165) → 04; `arena` (166) → 09; `arenaCanvas` (167) → 09; `arenaFb` (168) → 09; `arenaInfo` (169) → 09; `arenaTip` (171) → 09; `integrityCard` (173) → 07,09; `liveMaxFLState` (177) → 07; `liveMaxFLMetrics` (178) → 07; `liveMaxFLNote` (179) → 07; `liveSyncState` (182) → 07; `liveSyncMetrics` (183) → 07; `liveCommandState` (184) → 07; `questBoard` (188) → 06,07,09; `accountKpis` (190) → 07; `eqRng` (194) → 12; `equityChart` (195) → 07,12; `trendTFLabel` (198) → 07; `trendBadgeWrap` (199) → 07; `sessionInfoWrap` (200) → 07; `newsInfoWrap` (201) → 07; `ovCalCard` (205) → 05; `calMeta` (206) → 05; `calFilters` (207) → 05; `calBody` (208) → 05; `periodLabel` (213) → 07; `performanceMetrics` (214) → 07; `guardMini` (218) → 07; `overviewPos` (223) → 07

### view-control — mulai baris 226

`hn-control` (227) → -; `ctlEaOn` (233) → 07; `ctlEaOff` (234) → 07; `ctlSyncOn` (236) → 07; `ctlSyncOff` (237) → 07; `ctlLot` (255) → 07; `ctlSL` (256) → 07; `ctlTP` (257) → 07; `ctlBuy` (258) → 07; `ctlSell` (259) → 07; `commandsTable` (264) → 07

### view-positions — mulai baris 267

`hn-positions` (268) → -; `posSearch` (270) → 07; `posFilter` (270) → 07; `positionsTable` (271) → 07

### view-backtest — mulai baris 274

`btDataToggle` (278) → 17; `btDataInfo` (279) → 17; `btDataBody` (280) → 17; `btSrc` (282) → 17; `btFile` (283) → 17; `btName` (284) → 17,20; `btBinSym` (285) → 17,20; `btBinTf` (286) → 17; `btBinBars` (287) → 17; `btBinEnd` (288) → 17; `btLoadBin` (289) → 17; `btResume` (293) → 17; `btCard` (297) → 17; `btTfs` (299) → 17; `btIndBtn` (301) → 17; `btMagnet` (302) → 17; `btAuto` (303) → 17; `btZoomOut` (304) → 17; `btZoomIn` (305) → 17; `btFull` (306) → 17; `btSyncToggle` (306) → 22; `btIndMenu` (307) → 17; `btCtl` (310) → 22; `btReset` (314) → 17; `btPickStart` (314) → 17; `btPlay` (314) → 17; `btRewind` (314) → 17; `btStep` (314) → 17; `btStep10` (314) → 17; `btStepBar` (314) → 17; `btSpeed` (314) → 17; `btJumpToggle` (314) → 17; `btReplayMore` (314) → 22; `btJumpRow` (317) → 17; `btJump` (317) → 17; `btJumpGo` (317) → 17; `btCloudSave` (321) → 17; `btCloudRestore` (321) → 17; `btCloudAuthToggle` (321) → 17; `btCloudStatus` (323) → 17; `btCloudAuthBox` (325) → 17; `btCloudEmail` (325) → 17; `btCloudPassword` (325) → 17; `btCloudGoogle` (325) → 17; `btCloudEmailLink` (325) → 17; `btCloudEmailLogin` (325) → 17; `btQSell` (328) → 17; `btLotMinus` (329) → 17; `btQLot` (329) → 17; `btLotPlus` (329) → 17; `btQBuy` (330) → 17; `btMini` (332) → 17; `btSlWarn` (333) → 17; `btRail` (335) → -; `btDrawUndo` (335) → 17; `btDrawClear` (335) → 17; `btChart` (336) → 17; `btMenu` (336) → 17; `btSelBar` (336) → 17; `btMsg` (336) → 17; `btStatus` (338) → 17; `btProg` (339) → 17; `btDrawHelp` (340) → 17,21; `btDrawingList` (341) → 17; `btdSentinel` (344) → 21; `btdTabs` (345) → 21; `btdBadgePos` (347) → 17; `btdBadgeHist` (348) → 17; `btSelInfo` (355) → 17; `btPrice` (355) → 17; `btLots` (357) → 17; `btEntry` (358) → 17; `btSL` (359) → 17; `btTP` (360) → 17; `btMaxLot` (362) → 17; `btBuy` (364) → 17; `btSell` (365) → 17; `btRR` (370) → 17; `btAutoSL` (371) → 17; `btRisk` (372) → 17; `btCalcLot` (372) → 17; `btCloseAll` (375) → 17; `btRuleState` (379) → 17; `btKpis` (380) → 17; `btRules` (381) → 17; `btPosTable` (388) → 17; `btExportCsv` (390) → 17; `btExportPng` (390) → 17; `btStatInfo` (392) → 17; `btStats` (392) → 17; `btEqInfo` (393) → 17; `btEq` (393) → 17; `btHistCard` (395) → 17,21; `btHistSum` (397) → 17; `btHistFilter` (398) → 21; `btTrades` (400) → 17,21; `btHistMore` (401) → 17,21; `btBal` (409) → 17,20; `btContract` (410) → -; `btLev` (411) → -; `btSpread` (412) → -; `btComm` (413) → -; `btProp` (419) → -; `btMPct` (420) → -; `btMBase` (421) → -; `btBuf` (422) → -; `btMaxFL` (423) → -; `btFLBuffer` (424) → -; `btSlGrace` (425) → -; `btBlock` (426) → -; `btDaily` (432) → -; `btOverall` (433) → -; `btDDMode` (434) → -; `btDDBasis` (435) → -; `btDDExplain` (436) → 17; `btTarget` (437) → -; `btConsistencyPreset` (439) → 17; `btConsistencyCustomWrap` (443) → 17; `btConsistency` (443) → 17; `btConsistencyState` (444) → 17; `btStop` (445) → -; `btApplySettings` (449) → 17; `btApplyStatus` (450) → 17

### view-orders — mulai baris 460

`hn-orders` (461) → -; `ordSearch` (463) → 07; `ordersTable` (464) → 07

### view-history — mulai baris 467

`hn-history` (468) → -; `histCount` (469) → 07; `histSearch` (470) → 07; `histResult` (470) → 07; `historyTable` (471) → 07,20; `histMore` (471) → 07

### view-analytics — mulai baris 474

`hn-analytics` (475) → -; `analyticsStats` (477) → 07; `resultChart` (479) → 07; `qualityInfo` (480) → 07

### view-calendar — mulai baris 484

`hn-calendar` (485) → -; `calPrev` (489) → 07; `calMonthLabel` (490) → 07; `calNext` (491) → 07; `calSummary` (493) → 07; `calGrid` (494) → 07

### view-portfolio — mulai baris 504

`hn-portfolio` (505) → -; `covBox` (507) → 07,09; `portfolioStats` (508) → 07; `portfolioRange` (510) → 07; `balanceCurveChart` (511) → 07; `drawdownChart` (515) → 07

### view-risk — mulai baris 519

`hn-risk` (520) → -; `marginLevel` (525) → 07; `marginBar` (526) → 07; `marginHint` (527) → 07; `dailyLimitPctLabel` (530) → 07; `dailyLossUsage` (531) → 07; `dailyLossBar` (532) → 07; `dailyLossHint` (533) → 07; `overallLimitPctLabel` (536) → 07; `overallLossUsage` (537) → 07; `overallLossBar` (538) → 07; `overallLossHint` (539) → 07; `mgBox` (544) → 07; `mgVerdict` (546) → 07; `mgAddSafe` (548) → 07; `mgAddSafeSub` (548) → 07; `mgAddMax` (549) → 07; `mgAddMaxSub` (549) → 07; `mgUsage` (551) → 07; `mgBar` (552) → 07; `mgBarHint` (553) → 07; `mgMetrics` (554) → 07; `mgPlan` (557) → -; `mgSimOut` (557) → 07; `mgMode` (563) → -; `mgMBal` (564) → -; `mgMLots` (565) → -; `mgBase` (566) → 07; `mgPct` (567) → -; `mgBuffer` (568) → -; `mgMaxLot` (569) → -; `mgContract` (570) → -; `mgLev` (571) → -; `mgPrice` (572) → -; `mgTable` (575) → 07; `mgNote` (576) → 07; `riskTargetLabel` (580) → 07; `riskTable` (581) → 07; `exposureTable` (584) → 07

### view-news — mulai baris 587

`hn-news` (588) → -; `newsForm` (592) → 07; `newsTitle` (593) → 07; `newsTime` (594) → 07; `newsImpact` (595) → 07; `newsCurrency` (596) → 07; `newsList` (599) → 07

### view-terminal — mulai baris 604

`terminalReload` (609) → 11; `terminalFrame` (611) → 11; `terminalOverlay` (611) → 11

### view-accounts — mulai baris 615

`hn-accounts` (616) → -; `accountsTable` (618) → 07; `accountInfo` (620) → 07

### view-mtf — mulai baris 622

`hn-mtf` (623) → -; `mtfAlign` (624) → 08,12; `mtfCards` (625) → 07,08; `fiboPot` (627) → 07,08; `fiboActive` (629) → 07,08

### view-sig — mulai baris 631

`hn-sig` (632) → -; `sigTfChips` (635) → 08; `sigSound` (636) → 08; `sigNotif` (636) → 08; `sigMin` (637) → 08; `sigSummary` (639) → 07,08; `sigCards` (640) → 07,08; `lvPanel` (642) → 07,08; `calibStage` (643) → 08; `calibBody` (644) → 07,08; `sigLog` (646) → 07,08; `sigMore` (646) → 08

### view-edge — mulai baris 648

`offSel` (649) → 12; `hmInfo` (650) → 12; `hmGrid` (650) → 12; `segSel` (652) → 12; `segTbl` (652) → 12; `mmCv` (653) → 12; `mmTxt` (653) → 12

### view-journal — mulai baris 656

`jList` (658) → 12

### view-challenge — mulai baris 660

`pIn` (662) → 12; `pSt` (664) → 12; `pOut` (664) → 12; `mcN` (665) → 12; `mcCv` (665) → 12; `mcTxt` (665) → 12

### view-compliance — mulai baris 668

`cpHead` (670) → 12; `cpName` (671) → 12; `cpCert` (671) → 12; `cpTbl` (671) → 12; `cpIn` (672) → 12

### view-share — mulai baris 674

`shHide` (676) → 12; `tradeRecapPngCard` (686) → -; `trpSourceStatus` (689) → 20; `trpSource` (696) → 20; `trpImportBox` (703) → 20; `trpReportFile` (705) → 20; `trpImportInfo` (707) → 20; `trpViewMode` (711) → 20; `trpUnit` (718) → 20; `trpMonth` (725) → 20; `trpTitle` (729) → 20; `trpPair` (733) → 20; `trpPipSize` (737) → 20; `trpPct` (747) → 20; `trpRatio` (751) → 20; `trpTheme` (759) → 20; `trpBgRandom` (770) → 20; `trpBgClear` (771) → 20; `trpBgInfo` (773) → 20; `trpCustomBgToggle` (776) → 20; `trpCustomBgWrap` (779) → 20; `trpBgFile` (780) → 20; `trpDimVal` (785) → 20; `trpBgDim` (786) → 20; `trpPosVal` (789) → 20; `trpBgPos` (790) → 20; `trpQrLink` (796) → 20; `trpQrLabel` (799) → 20; `trpHideUsd` (803) → 20; `trpShowSub` (804) → 20; `trpManualToggle` (805) → 20; `trpOpenManualBtn` (806) → 20; `trpSyncBtn` (813) → 20; `trpCopyBtn` (814) → 20; `trpDownloadBtn` (815) → 20; `trpCanvas` (821) → 20; `trpMeta` (822) → 20; `trpCalEditor` (826) → -; `trpCalMonthTitle` (829) → 20; `trpCalClearMonth` (832) → 20; `trpCalGrid` (834) → 20; `trpDayModal` (841) → 20; `trpModalTitle` (845) → -; `trpModalSub` (846) → -; `trpModalClose` (848) → 20; `trpSelDateLabel` (855) → 20; `trpClearDayBtn` (856) → 20; `trpInPair` (861) → 20; `trpInSide` (864) → 20; `trpInLot` (870) → 20; `trpInEntry` (873) → 20; `trpInSL` (876) → 20; `trpInTP` (879) → 20; `trpQuickRes` (882) → 20; `trpInExit` (890) → 20; `trpInUsd` (893) → 20; `trpPrevCalc` (897) → 20; `trpAddTradeBtn` (902) → 20; `trpModalList` (906) → 20; `trpCalMonthTitle` (914) → 20; `trpCalClearMonth` (917) → 20; `trpCalPrevM` (920) → 20; `trpModalMonth` (921) → 20; `trpCalNextM` (922) → 20; `trpCalGrid` (924) → 20

### view-kl — mulai baris 930

`klSym` (932) → 12; `klShare` (932) → 12; `klSt` (932) → 12; `klCv` (933) → 12; `klPx` (935) → 12; `klTbl` (935) → 12

### view-liq — mulai baris 937

`lqSym` (940) → 12; `lqOb` (941) → 12; `lqLq` (941) → 12; `lqRg` (942) → 12; `lqTf` (943) → 12; `lqShare` (944) → 12; `lqSt` (944) → 12; `lqCv` (945) → 12; `lqInfo` (946) → 12; `dvSt` (948) → 12; `dvKpi` (949) → 12; `dvOi` (950) → 12; `dvTk` (950) → 12; `alSt` (952) → 12; `alTog` (953) → 12; `alDist` (954) → 12; `alWall` (955) → 12; `alLiq` (955) → 12; `alKl` (955) → 12; `alSnd` (955) → 12; `alPx` (956) → 12; `alAdd` (956) → 12; `alMan` (956) → 12; `alLog` (957) → 12; `lqPx` (959) → 12; `lqTop` (959) → 12; `lqTot` (960) → 12; `lqFeed` (960) → 12

### view-qdom — mulai baris 964

`qmcBar` (967) → 19; `qmcMode` (970) → 19; `qmcPair` (971) → 19; `qmcPanel` (974) → 19; `qsPreset` (976) → 19; `qsPre` (979) → 18; `qsMode` (980) → 18; `qsPdesc` (982) → 18; `qsPset` (983) → 18; `qsFvN` (984) → 18; `qsFvNv` (984) → 18; `qsFvMin` (985) → 18; `qsFvBrk` (986) → 18; `qsFvEnt` (987) → 18; `qsFvFib` (988) → 18; `qsFvAuto` (989) → 18; `qsTop` (993) → 19; `qsMin` (997) → 18; `qsNotif` (998) → 18; `qsSnd` (999) → 18; `qsLay` (1000) → 18; `qsGrid` (1003) → 18; `qsEvN` (1004) → 18; `qsClr` (1004) → 18; `qsFeed` (1004) → 18; `qdDuo` (1008) → 18,19; `qdInstA` (1009) → 18; `qdInstB` (1010) → 18

### view-intel — mulai baris 1217

`intelStamp` (1218) → 13; `intelDiagBtn` (1220) → 13; `intelIntegrity` (1221) → 13; `intelSurvival` (1223) → 13; `intelAlignment` (1225) → 13; `intelPerformance` (1227) → 13; `intelReplaySelect` (1230) → 13,16; `intelReplayRefresh` (1230) → 13,16; `intelReplayDetail` (1231) → 13; `marketReplayShare` (1232) → 16; `costRoiTracker` (1235) → 14; `croTools` (1236) → 14; `croSync` (1240) → 14; `croFx` (1246) → 14; `croImport` (1249) → 14; `croLock` (1250) → 14; `croBody` (1255) → 14; `croFormAcc` (1256) → 14; `croFFirm` (1259) → 14; `croFirmList` (1259) → 14; `croFPlan` (1260) → 14; `croFSize` (1261) → 14; `croFQty` (1262) → 14; `croFCost` (1263) → 14; `croFStatus` (1264) → 14; `croFDate` (1265) → 14; `croFNote` (1266) → 14; `croFormWd` (1270) → 14; `croWDate` (1273) → 14; `croWFirm` (1274) → 14; `croWAmt` (1275) → 14; `croWNote` (1276) → 14; `croKpis` (1280) → 14; `croFlow` (1282) → 14; `croInsights` (1283) → 14; `croDonut` (1286) → 14; `croPerK` (1287) → 14; `croTimeline` (1290) → 14; `croStatus` (1291) → 14; `croPayback` (1294) → 14; `croWdSum` (1295) → 14; `croWdLog` (1295) → 14; `croFirmTable` (1297) → 14; `croSearch` (1299) → 14; `croLedger` (1300) → 14

### view-partner — mulai baris 1307

`ptOwnerBar` (1309) → 04; `ptLogin` (1310) → 04; `ptKey` (1310) → 04; `ptLoginBtn` (1310) → 04; `ptOwnerBtns` (1311) → 04; `ptEditBtn` (1311) → 04; `ptPublish` (1311) → 04; `ptLogout` (1311) → 04; `ptStatus` (1313) → 04; `ptNote` (1314) → 04; `ptTools` (1315) → 04; `ptNoteEdit` (1316) → 04; `ptExport` (1317) → 04; `ptImport` (1317) → 04; `ptIOWrap` (1318) → 04; `ptIO` (1318) → 04; `ptIOApply` (1318) → 04; `ptIOClose` (1318) → 04; `ptBody` (1320) → 04

### view-wallet — mulai baris 1324

`hn-wallet` (1325) → -; `walletRefreshBtn` (1329) → 07; `walletSettingsBtn` (1330) → 07; `walletKpis` (1333) → 07; `walletLastUpdate` (1335) → 07; `walletsListWrap` (1336) → 07; `payoutChart` (1340) → 07; `walletTxTable` (1344) → 07

## Lampiran C — Kunci penyimpanan browser

Literal yang tampak seperti kunci penyimpanan (sebagian kunci dirakit dinamis).

| Kunci / prefiks | File |
|---|---|
| `faridfx_last_account` | 07 |
| `faridfx_pin` | 07 |
| `ffx_al` | 12 |
| `ffx_allog` | 12 |
| `ffx_bt` | 17 |
| `ffx_bt_cfg` | 17 |
| `ffx_bt_cloud_redirect_migration` | 17 |
| `ffx_bt_ind` | 17 |
| `ffx_cal_filter` | 05 |
| `ffx_cname` | 12 |
| `ffx_cost_roi_v1` | 14 |
| `ffx_cs_` | 12 |
| `ffx_eqr` | 12 |
| `ffx_j_` | 12 |
| `ffx_marginrule` | 07, 17, 18 |
| `ffx_mr2_chart_mode` | 16 |
| `ffx_off` | 12 |
| `ffx_p_` | 12, 16 |
| `ffx_partners_v1` | 04 |
| `ffx_pt_key` | 04, 14 |
| `ffx_pt_ownerhint` | 04, 14 |
| `ffx_share_profile_` | 16 |
| `ffx_theme` | 06 |
| `fx_c_` | 07 |
| `fx_eco` | 07 |
| `fx_low` | 09 |
| `fx_pin_` | 07 |
| `fx_reads_` | 07 |
| `fx_sig_opt` | 08 |
| `fx_sig_tfs` | 08 |
| `gb_trp_manual_trades_v2` | 20 |
| `gbc_admin_msg` | 01 |
| `gbc_admin_tab` | 01 |
| `gbc_admin_unlock` | 01 |
| `gbc_payouts_v1` | 02, 24 |
| `qd_` | 18 |
| `qd_absvol` | 18 |
| `qd_aldist` | 18 |
| `qd_alntf` | 18 |
| `qd_alon` | 18 |
| `qd_alsnd` | 18 |
| `qd_anaacc` | 18 |
| `qd_brk` | 18 |
| `qd_brkalert` | 18 |
| `qd_crcount` | 18 |
| `qd_crint` | 18 |
| `qd_crsrc` | 18 |
| `qd_dom` | 18 |
| `qd_ema` | 18 |
| `qd_emal` | 18 |
| `qd_eqtol` | 18 |
| `qd_fav` | 18 |
| `qd_frmode` | 18 |
| `qd_fxcvd` | 18 |
| `qd_fxheat` | 18 |
| `qd_fxliq` | 18 |
| `qd_fxlq` | 18 |
| `qd_fxnews` | 18 |
| `qd_fxpd` | 18 |
| `qd_fxplan` | 18 |
| `qd_fxwh` | 18 |
| `qd_gap` | 18 |
| `qd_hold` | 18 |
| `qd_htf` | 18 |
| `qd_log` | 18 |
| `qd_lot` | 18 |
| `qd_lots` | 18 |
| `qd_lqcon` | 18 |
| `qd_lqopen` | 18 |
| `qd_lqrng` | 18 |
| `qd_lqwin` | 18 |
| `qd_maxz` | 18 |
| `qd_med` | 18 |
| `qd_mid` | 18 |
| `qd_mode` | 18 |
| `qd_n` | 18 |
| `qd_near` | 18 |
| `qd_nwccy` | 18 |
| `qd_nwdamp` | 18 |
| `qd_nwimp` | 18 |
| `qd_nwpost` | 18 |
| `qd_nwpre` | 18 |
| `qd_om` | 18 |
| `qd_ou` | 18 |
| `qd_ov` | 18 |
| `qd_pdf` | 18 |
| `qd_pdn` | 18 |
| `qd_pin` | 18 |
| `qd_plbal` | 18 |
| `qd_plbuf` | 18 |
| `qd_plentry` | 18 |
| `qd_plrisk` | 18 |
| `qd_plrr` | 18 |
| `qd_presaved` | 18 |
| `qd_scalp` | 18 |
| `qd_scalpprev` | 18 |
| `qd_sess` | 18 |
| `qd_src` | 18 |
| `qd_stale` | 18 |
| `qd_swl` | 18 |
| `qd_sym` | 18 |
| `qd_syms` | 18 |
| `qd_tab` | 18 |
| `qd_tf` | 18 |
| `qd_thm` | 18 |
| `qd_ths` | 18 |
| `qd_view` | 18 |
| `qd_vol` | 18 |
| `qd_volth` | 18 |
| `qd_vp` | 18 |
| `qd_wall` | 18 |
| `qd_wdom` | 18 |
| `qd_wflow` | 18 |
| `qd_wfr` | 18 |
| `qd_whbasis` | 18 |
| `qd_wimp` | 18 |
| `qd_wvol` | 18 |
| `qd_z` | 18 |
| `qmc_` | 19 |
| `qs_ev` | 18 |
| `qs_fv` | 18 |
| `qs_lay` | 18 |
| `qs_min` | 18 |
| `qs_notif` | 18 |
| `qs_preset` | 18 |
| `qs_snd` | 18 |

## Lampiran D — Indeks fungsi (nama : baris)


### js/01-admin-unlock.js — 3 fungsi terdeteksi

**Penanda bagian:** Jangan ganggu mode Web Verification Proof (?gbc / ?p / ?verify) (8) · 1) Satukan ?admin=1 dan ?owner=1 sebelum semua script <body> dijalanka (11) · Biarkan cursor default agar benar-benar tersembunyi bagi pengunjung bi (65) · Kembalikan ke tab terakhir & tampilkan notifikasi status (83)

`showMiniToast`:26, `toggleAdminMode`:37, `initTrigger`:62

### js/02-proof-portal.js — 34 fungsi terdeteksi

**Penanda bagian:** Auto-Loader QR Generator (Dijamin Muncul di Web & PNG) (73) · Parser Firestore REST (1x baca publik) (148) · Decode Parameter URL (228) · HD 3:4 PNG EXPORTER (1200 x 1600) · Terhubung Penuh ke theme/cert-engi (384) · 1. Latar & Bingkai Editorial dari theme/cert-engine.js (481) · 2. Brand Header (490) · 3. Judul Sertifikat + Piala Akrilik / PNG (509) · 4. Konten Utama (LIFE vs CERT/PNL) (539) · 5. FOOTER 3 KOLOM: KIRI (TTD CEO) · TENGAH (QR CODE) · KANAN (DETAIL C (697) · SHADOW DOM CSS (Editorial Quiet Luxury · Sinkron dengan theme/cert-con (753) · Footer 3 Kolom: TTD CEO (kiri) · QR (tengah) · Detail Cert (kanan) (950)

`hashFull`:42, `decB64`:48, `esc`:53, `normId`:54, `clipTx`:55, `fmtMoney`:59, `fmtDate`:66, `loadScriptOnce`:75, `ensureQrLib`:85, `loadCorsImage`:102, `drawQrMatrixOnCanvas`:112, `buildQrDataUrl`:128, `fromFsVal`:149, `fetchCloudPayouts`:166, `matchAccountItem`:189, `digits`:194, `normalizePayoutItem`:204, `getActivePlateText`:341, `getActiveTheme`:347, `copyText`:371, `exportProofPng34`:385, `rr`:404, `T`:414, `gGold`:433, `drawCenterQr`:441, `renderLiveQr`:1024, `renderLiveEmblem`:1031, `buildPayoutRowsHtml`:1049, `buildPayoutSectionHtml`:1080, `buildBodyHtml`:1135, `bindPayoutEvents`:1249, `hydrateFromFirestore`:1277, `mount`:1346, `closePortal`:1397

### js/03-icons.js — 9 fungsi terdeteksi

**Penanda bagian:** FaridFX Icon System — emoji -> SVG (otomatis untuk markup statis & kon (2) · emoji -> [ikon, kelas warna opsional] (81) · tab aktif selalu terlihat pada dock HP (146)

`esc`:97, `make`:103, `convert`:108, `scan`:120, `cleanAttrs`:127, `labelIconButtons`:132, `flush`:138, `init`:143, `reveal`:149

### js/04-partner-promo.js — 28 fungsi terdeteksi

**Penanda bagian:** FaridFX Partner & Promo — kartu/banner link IB/afiliasi (5 broker + 5  (2)

`$`:5, `getKey`:11, `hasHint`:12, `esc`:13, `ic`:19, `blank`:21, `defaults`:22, `load`:24, `save`:29, `safeUrl`:30, `safeLogo`:35, `filled`:36, `accent`:37, `logo`:38, `card`:42, `editCard`:51, `section`:64, `paint`:70, `strip`:88, `toast`:95, `status`:97, `wire`:98, `norm`:124, `remote`:130, `post`:137, `login`:142, `publish`:154, `init`:165

### js/05-economic-calendar.js — 20 fungsi terdeteksi

**Penanda bagian:** FaridFX Kalender Ekonomi — agenda berita lengkap di Overview (dari kal (2)

`$`:5, `esc`:6, `fx`:14, `pad`:15, `wib`:16, `cd`:17, `val`:25, `manual`:31, `allEvents`:34, `filtered`:35, `load`:46, `segs`:59, `mk`:60, `hero`:64, `impBars`:73, `rows`:74, `paint`:86, `tickCd`:98, `tick`:99, `init`:110

### js/06-theme-switcher.js — 8 fungsi terdeteksi

**Penanda bagian:** FaridFX tema: Citadel (asli) · Professional Soft (terang) · Graphite P (2) · teks bertema game -> padanan profesional (disimpan asli agar bisa dike (10)

`get`:9, `relabel`:15, `heroText`:39, `navIcons`:47, `questText`:53, `apply`:60, `build`:69, `init`:76

### js/07-app-core.js — 131 fungsi terdeteksi

**Penanda bagian:** FIREBASE CONFIG (3) · render ulang hanya jika HTML berubah -> tidak ada kedipan tabel/kartu (35) · API server (kontrol & admin, dilindungi PIN) (43) · FIREBASE INIT (81) · diagnosa & ketahanan koneksi (91) · SNAPSHOT GUARD (115) · Penyebab umum "balance/equity berkedip ke angka lain": ada penulis ke- (116) · yang menulis ke dokumen akun yang sama. Guard mengelompokkan snapshot  (117) · + level balance), memilih sumber dominan, dan MENGABAIKAN snapshot dar (118) · OHLC historis yang ditulis webhook dari payload chartBars EA. (183) · MODE HEMAT FIRESTORE (194) · Masalah: listener realtime membaca ulang data besar tiap dibuka (histo (195) · dan menerima SETIAP snapshot EA (tiap ~30 dtk = ribuan baca/hari). Mod (196) · dokumen akun & daftar akun: polling berkala (bukan realtime) dan BERHE (197) · history / equityCurve / signals / dailyPnl: cache di browser + hanya b (198) · news dibatasi 60 dokumen terbaru (199) · watch: realtime bila mode 'realtime', selain itu polling get() (ref bo (211) · cache lokal (238) · koleksi inkremental: cache + hanya dokumen baru (field numerik waktu) (244) · Ambil candle OHLC yang disimpan webhook di accounts/{login}/marketBars (419) · Query dibatasi agar P/L Card tidak membaca seluruh koleksi tanpa batas (420) · Diagnosis penyebab Stale/Terputus: probe /api/webhook?health=1 (maks 1 (440) · MASTER RENDER (476) · EA STATUS STRIP (v4.14 fields) (501) · CONTROL TAB (728) · peta harian: gabungan history (lengkap per trade) + dailyPnl (total ha (877) · PNL CALENDAR (900) · PORTFOLIO (955) · Kurva direkonstruksi MUNDUR dari balance sekarang: saldo-awal-terlihat (956) · Bila history belum lengkap, bagian sebelum data tercatat digambar putu (957) · MARGIN RULE GUARD (batas lot agar tidak melanggar margin rule prop fir (1019) · simulasi lot (1102) · tabel skenario (1112) · RISK MONITOR (fields langsung dari EA v4.14, fallback ke hitung lokal) (1120) · NEWS / CALENDAR FILTER (1206) · ALERTS (gabungan: perhitungan lokal + status EA v4.14) (1233) · TOP ACTIONS (1280) · LIMITS MODAL (1294) · PAYOUT WALLET (live crypto tracking) (1308) · Ambil candle OHLC (marketBars) untuk rentang waktu tertentu — dipakai  (1578)

`$`:19, `esc`:20, `num`:21, `money`:22, `pct`:23, `date`:24, `dur`:25, `fmtMin`:26, `typeTag`:27, `valClass`:28, `ymd`:29, `toast`:30, `tms`:33, `cw`:34, `memoHTML`:36, `askPin`:46, `callApi`:53, `todayKey`:64, `marginOk`:65, `profitPctOf`:66, `calcStats`:68, `onListenError`:93, `normalizeAccount`:102, `verNum`:120, `sameSrc`:121, `pinKey`:122, `getG`:123, `guardSnapshot`:124, `log`:128, `guardInfo`:150, `guardPin`:154, `cleanCurve`:156, `med`:158, `waitAuth`:168, `dayKey`:205, `count`:206, `cmp`:207, `rt`:209, `watch`:212, `refreshNow`:236, `ck`:239, `cget`:240, `cset`:241, `clearCache`:242, `incr`:245, `acc`:275, `history`:276, `curve`:281, `signals`:286, `daily`:291, `news`:307, `info`:313, `label`:314, `paint`:315, `clearAccountListeners`:344, `listenAccounts`:347, `selectAccount`:377, `diagProbe`:442, `diagReason`:451, `setStatus`:463, `why`:467, `renderAll`:478, `renderAllNow`:479, `renderEaStrip`:502, `pill`:532, `probeWebhookHealth`:537, `renderOverview`:550, `renderTrendBadge`:616, `renderGuardMini`:647, `minHoldFrac`:665, `positionTable`:673, `orderTable`:692, `historyRowsTable`:698, `renderPositions`:704, `filteredPositions`:705, `renderOrders`:709, `filteredOrders`:710, `renderHistoryTab`:715, `filteredHistory`:722, `sendCommand`:729, `armOrFire`:759, `renderCommands`:794, `renderAnalytics`:809, `drawEquity`:840, `x`:847, `line`:848, `drawEquityStatic`:862, `y`:864, `dayKeyOf`:879, `dayMap`:880, `tradingDaysCount`:888, `coverage`:889, `renderCalendar`:901, `openDayModal`:942, `buildBalanceCurve`:958, `renderPortfolio`:971, `x`:997, `y`:998, `mgLoad`:1022, `mgSave`:1023, `mgN`:1024, `mgFloor`:1025, `mgCalc`:1026, `mgInit`:1061, `renderMarginGuard`:1072, `lot`:1079, `renderRisk`:1121, `renderAccountInfo`:1187, `renderAccountsTable`:1193, `renderNews`:1208, `renderAlerts`:1234, `applyAdminVisibility`:1325, `rpcCall`:1329, `rpcCallWithFallback`:1335, `hexToBigInt`:1340, `padAddress`:1341, `fetchBTC`:1343, `fetchTronUSDT`:1358, `fetchEvmUSDT`:1374, `fetchBscUSDT`:1391, `fetchWalletData`:1414, `fetchCryptoPrices`:1424, `priceFor`:1433, `watchWalletConfig`:1439, `refreshWallets`:1454, `renderWalletView`:1464, `drawPayoutChart`:1519, `x`:1525, `y`:1526, `renderWalletsAdminList`:1537, `saveWallets`:1548

### js/08-hud-overview.js — 65 fungsi terdeteksi

**Penanda bagian:** warna & scene isometrik (SVG, ringan) (13) · isi tiap scene dari data realtime (109) · HUD: resource chips dengan count-up (233) · FEED HARGA XAU/USD REALTIME (259) · diagnosa (mengapa balance tidak terbaca) (362) · MULTI-TIMEFRAME: trend + fibo (rule EA) (411) · harga acuan penanda: bid broker; di antara snapshot EA = feed live + k (419) · SINYAL: AO + STOCH + DIVERGENCE + KONTEKS + KALIBRASI (493) · kalibrasi: peluang historis dari hasil outcome tracker (538) · update menyeluruh (745) · parallax dunia + percikan (753)

`$`:4, `FX`:5, `M`:8, `short`:9, `tms2`:11, `rgb`:14, `mix`:15, `el`:17, `kick`:21, `loop`:22, `hn`:106, `scale`:107, `setNum`:234, `stp`:240, `updateHud`:243, `needPaint`:324, `paintTicker`:326, `sparkline`:348, `paintBroker`:354, `diagState`:364, `diagHint`:368, `diagHtml`:378, `R`:380, `paintBanner`:398, `openDiag`:405, `dgt`:415, `fp`:416, `tloc`:417, `livePrice`:420, `ladderHtml`:433, `prow`:440, `cardHtml`:454, `renderMTF`:462, `lsGet`:495, `flagTxt`:500, `flagItems`:533, `stageRank`:535, `bestSide`:536, `bucket`:539, `wilsonLow`:540, `agg`:541, `calibFor`:547, `pc`:555, `rr1`:556, `stoSvg`:558, `x`:561, `aoSvg`:568, `ctxChips`:582, `sigCardHtml`:598, `beep`:625, `sigAlerts`:626, `resTag`:642, `renderSigLog`:648, `calibTable`:665, `renderCalib`:674, `grp`:678, `renderLevels`:686, `prow`:692, `renderSig`:702, `sigWatchLog`:724, `paint`:734, `save`:737, `activeView`:746, `updateHero`:747, `update`:748

### js/09-arena-effects.js — 25 fungsi terdeteksi

**Penanda bagian:** tilt 3D (kartu miring mengikuti kursor) (13) · HUD game: HP / Shield / XP / rank (28) · quest board + integritas data (55) · ARENA 3D (Three.js) (82) · tombol FX & notifikasi (242) · kait ke siklus render utama (254)

`$`:4, `FX`:5, `M`:8, `clamp`:9, `off`:16, `streakOf`:30, `updateGame`:37, `renderQuests`:56, `integrityHtml`:70, `renderIntegrity`:79, `loadThree`:88, `hex`:94, `coinTex`:96, `build`:104, `drawLabel`:147, `setProgress`:155, `sync`:161, `place`:187, `frame`:190, `wake`:205, `resize`:206, `hit`:211, `bind`:215, `init`:226, `applyLow`:243

### js/10-ai-context.js — 21 fungsi terdeteksi

**Penanda bagian:** terjemahan flag sinyal EA (38) · analisis turunan (80) · KAMUS & ATURAN (130) · koleksi konteks (155)

`FX`:15, `safe`:16, `dirTxt`:17, `r2`:18, `iso`:20, `rnd`:26, `clean`:27, `decodeDiv`:65, `decodeFlags`:69, `divList`:76, `fiboAnalysis`:81, `toP`:85, `sideAnalysis`:94, `has`:96, `sigAnalysis`:104, `nearLevels`:115, `confluence`:120, `collect`:156, `buildContext`:191, `buildPrompt`:202, `buildPromptFresh`:203

### js/11-terminal-integration.js — 9 fungsi terdeteksi

**Penanda bagian:** sinkron tema: palet, widget TradingView, grafik & chat AI dibangun ula (40) · Jika tab Terminal sedang tidak dibuka, muat ulang ditunda sampai tab d (41)

`hostTheme`:7, `parseColor`:8, `toHex`:15, `lum`:16, `themedDoc`:17, `setBusy`:29, `loadTerminal`:31, `viewActive`:38, `onTheme`:42

### js/12-analytics-journal.js — 86 fungsi terdeteksi

**Penanda bagian:** Fokus, shortcut, count-up (13) · Challenge + Monte Carlo (82) · These fields are configuration from MT5; localStorage must never overr (93) · Update visible fields on every render so the UI follows the newest EA  (101) · Liquidity Heatmap (Binance Futures publik) (134) · Menu: urutan & pemisah (tanpa label teks) (184) · Equity vs Balance: kurva dari history trade + equity live (189) · #5 Derivatif Binance: funding, OI, taker ratio (231) · #6 Alert level likuiditas (257) · Key Levels: level acuan "institusional" (proxy, hitung dari harga Bina (285) · Compliance Auditor (realtime dari catatan EA) (337) · Sertifikat PNG (382) · Share Center (teks WhatsApp) (418) · hook ke render utama (445)

`$`:4, `esc`:5, `LS`:6, `act`:7, `cls`:8, `cv`:9, `pctl`:10, `ramp`:11, `nums`:19, `step`:24, `etime`:32, `agg`:33, `tk`:36, `renderEdge`:37, `watchSig`:52, `drawMM`:53, `X`:59, `loadJ`:68, `renderJ`:70, `loadP`:86, `bar`:110, `renderCh`:111, `mc`:122, `nice`:136, `st`:137, `reset`:138, `pollOB`:139, `drawOB`:145, `top`:152, `axis`:156, `loadLiq`:157, `buildLiq`:158, `drawLiq`:166, `Y`:169, `top`:171, `startWs`:175, `stopWs`:177, `tick`:178, `setMode`:179, `sh`:191, `bAt`:203, `dfmt`:209, `jf`:233, `kp`:234, `spark`:236, `loadDv`:240, `saveS`:259, `paintAl`:260, `beep`:263, `fire`:264, `wall`:269, `liqTop`:270, `alTick`:272, `klCompute`:288, `vw`:293, `ses`:295, `dist`:303, `loadKl`:316, `drawKl`:320, `dst`:328, `startKlWs`:332, `stopKlWs`:333, `watchNews`:339, `cpSet`:341, `dirOf`:345, `cpEval`:346, `add`:349, `renderCp`:376, `cpTick`:380, `loadFonts`:384, `drawCert`:386, `T`:391, `modal`:411, `showCert`:413, `openShare`:420, `upSh`:421, `hd`:424, `shKL`:425, `shLQ`:428, `mtfOf`:432, `shFibo`:433, `shMTF`:436, `shDay`:437, `shCP`:439, `doShare`:441, `renderAdv`:446

### js/13-intel.js — 10 fungsi terdeteksi

`$i`:3, `escI`:4, `numI`:5, `moneyI`:6, `pctI`:7, `dateI`:8, `statusI`:9, `cardI`:10, `renderIntel`:11, `key`:41

### js/14-cost-roi-tracker.js — 68 fungsi terdeteksi

**Penanda bagian:** FaridFX Trading Cost & ROI Tracker — modal, profit/loss, net P/L, with (2) · Satu nama kanonis per firm. Alias lama dinormalisasi agar opsi, ringka (35) · sinkron Firestore (lewat /api/webhook, dijaga kunci pemilik) (108) · perhitungan (143) · util chart (165) · interaksi (336) · ROI PNG: terintegrasi theme/cert-config.js & theme/cert-engine.js (slo (366) · latar & opsional bgImage dari theme/cert-config.js (419) · Bingkai tipis editorial (432) · geometri kolom (435) · header + Piala Akrilik / PNG dari theme/cert-engine.js (439) · grid metrik (479) · tabel (kolom kanan pada mode wide; kolom penuh pada mode lain) (497) · withdrawal (530)

`$`:5, `pk`:10, `canonicalFirm`:56, `esc`:87, `num`:88, `grp`:89, `usd`:90, `idr`:91, `pct`:92, `tone`:93, `fmtDate`:94, `fmtAx`:95, `uid`:96, `clone`:97, `ownerOK`:100, `load`:104, `persist`:105, `save`:106, `setSync`:111, `api`:112, `adopt`:117, `schedSync`:118, `sync`:119, `finish`:124, `push`:129, `compute`:144, `g`:150, `sum`:156, `niceMax`:166, `empty`:172, `axis`:173, `kpi`:183, `renderKpis`:186, `alt`:188, `renderFlow`:205, `renderInsights`:214, `renderDonut`:227, `renderPerK`:240, `renderTimeline`:247, `X`:255, `renderStatus`:267, `renderPayback`:275, `renderWdLog`:293, `renderFirmTable`:299, `renderLedger`:304, `t`:309, `nn`:310, `render`:326, `download`:337, `csvc`:341, `exportCsv`:342, `toggle`:350, `saveAcc`:351, `saveWd`:358, `ensureRoiPreview`:376, `clampInt`:387, `closeRoiPreview`:388, `downloadRoiPreview`:389, `shareRoiPreview`:390, `renderRoiPng`:392, `sc`:411, `rr`:412, `tx`:413, `mw`:414, `hline`:415, `secTitle`:500, `noteBar`:501, `sharePng`:557

### js/15-proof-affiliate.js — 15 fungsi terdeteksi

**Penanda bagian:** Ikon vektor tag/diskon tajam (tanpa emoji) (429)

`esc`:11, `safeUrl`:12, `fromFsVal`:17, `normKey`:34, `decodeProofMeta`:50, `normalizeSlots`:73, `fetchPartners`:88, `matchSlot`:114, `copyText`:125, `injectStyles`:138, `ensureOnTop`:303, `setMinimized`:310, `openPicker`:317, `renderWidget`:363, `init`:480

### js/16-trade-studio.js — 97 fungsi terdeteksi

**Penanda bagian:** Golden Break Trade Card & Certificate Studio v2.4 (2) · Bersihkan akhiran teknis server MT4/MT5 (Live, Demo, Server, MT5, angk (91) · trade model (167) · candle loading (per-trade, window waktu) (207) · canvas tools (ellipsis '...' ketat agar tidak melewati batas kolom) (265) · chart: candlestick OHLC asli (mendukung mode Full & mode 2 Kolom) (360) · Pada mode 2 kolom, fokuskan jendela candle di sekitar Open-Close agar  (377) · chart: tangga level (state loading saat fetch candle) (493) · panel kanan reusable: % Account Return + 3 Metrik Analitik Non-Duplika (524) · chart: fallback split (kiri: ilustrasi 28 candle natural · kanan: pane (655) · BUY SL: Entry -> dorongan tipis -> berbalik menyapu Exit/SL -> pasca-S (674) · BUY TP: retracement masuk Entry -> ekspansi naik organik dengan pullba (681) · KOLOM KIRI: ILUSTRASI 28 CANDLE EDITORIAL (764) · PEMISAH VERTIKAL & KOLOM KANAN (935) · helper visual terintegrasi theme/cert-engine.js (947) · chart: Balance Curve (Khusus Sertifikat) (1135) · evaluasi pasca-exit (1302) · Kartu P/L (Terintegrasi theme/cert-config.js -> slot STUDIO_CARD) (1322) · Footer: Piala Akrilik / PNG (kiri) · TTD CEO (tengah) · QR Web Proof ( (1597) · Sertifikat Pencapaian (Terintegrasi theme/cert-config.js -> slot STUDI (1661)

`$`:10, `n`:12, `has`:13, `esc`:14, `posNum`:15, `fxData`:16, `account`:17, `clamp`:18, `studioTheme`:20, `firmFromServer`:88, `inferFirm`:102, `toSec`:116, `wib`:122, `dtFull`:127, `fmtMoney`:128, `decimalsOf`:135, `priceFmtFor`:136, `fmtDur`:142, `fmtPriceDist`:144, `marketSessionWib`:156, `keyOf`:168, `pickedTrade`:169, `model`:175, `exitReasonOf`:199, `norm`:209, `symMatch`:210, `barsFromTrade`:213, `cleanBar`:214, `tradeWindow`:220, `selectCandles`:225, `ensureBars`:249, `rr`:266, `tools`:267, `T`:271, `measure`:286, `wrap`:287, `fitEll`:289, `stackChips`:338, `getChartPal`:346, `panel`:361, `drawCandleChart`:362, `py`:414, `xOf`:429, `place`:453, `dot`:465, `drawLadder`:494, `drawReturnSidePanel`:525, `buildDummyScenario`:656, `rng`:662, `j`:663, `mapV`:726, `drawDummySplitChart`:740, `py`:785, `drawMiniTag`:904, `goldGrad`:952, `cleanSeg`:963, `cleanNum`:967, `urlSeg`:973, `proofHash`:977, `compactWib`:987, `p2`:989, `buildCompactProofUrl`:995, `drawCornerBrackets`:1002, `drawMicroGrid`:1026, `drawGuilloche`:1037, `drawBrandMark`:1056, `drawQrBadge`:1077, `drawCurve`:1136, `px`:1187, `py`:1188, `f`:1241, `chartFor`:1255, `afterExit`:1303, `fmtMin`:1320, `drawTradeCard`:1323, `drawPriceTile`:1489, `drawMetricTile`:1512, `readConfig`:1670, `certificateData`:1677, `bestTradeOf`:1692, `drawCert`:1698, `fmtTx`:1736, `drawMetrics`:1780, `drawDetailsBox`:1812, `drawOrnament`:1866, `drawSignature`:1885, `drawCertChart`:1894, `download`:2108, `share`:2112, `openViewer`:2120, `closeViewer`:2124, `syncModeToggle`:2125, `build`:2139, `trig`:2158, `saveProfile`:2169, `paint`:2175, `tick`:2226

### js/17-backtest-lab.js — 206 fungsi terdeteksi

**Penanda bagian:** BACKTEST LAB (2) · In-memory rollback checkpoints: rewind restores positions, pending ord (32) · equity and rule state instead of merely moving the visible candle back (33) · parsing CSV (55) · timeframe (127) · 1) pending order (184) · pending yang terpicu tetap tunduk pada margin rule (196) · Candle yang sama dengan fill: SL dianggap kena lebih dulu (konservatif (202) · karena high/low bisa terjadi sebelum order terisi. (203) · 2) exit posisi yang dibuka pada candle sebelumnya (210) · maju sampai penutupan bar timeframe aktif (atau bar berikutnya bila ba (294) · ticket & helper harga (317) · jenis pending yang valid untuk sisi + harga; null bila terlalu dekat m (349) · opsi pending yang valid pada sebuah harga: dipakai menu "+" di chart (356) · dipanggil dari menu "+" di chart: pending dari harga kursor (394) · tombol Buy/Sell (ticket & bar cepat). quick=true: selalu market, abaik (408) · Max FL saat SL DIUBAH (drag / ticket / tombol): SL tidak boleh dilongg (414) · Posisi tanpa SL saat Max FL aktif: diberi waktu (default 30 dtk) untuk (435) · SL kosong boleh saat order dibuka; batas waktu pasang SL ditangani slG (463) · pembalikan posisi: tutup di harga market lalu buka arah sebaliknya den (512) · pending: Buy Limit ⇄ Sell Stop dan Buy Stop ⇄ Sell Limit pada harga ya (526) · seleksi & edit level (548) · validasi level SL/TP: posisi terhadap harga berjalan, pending terhadap (560) · geser level lewat drag di chart (588) · Keep the level on the valid side of live price/entry instead of silent (595) · rejecting the whole drag when the pointer crosses the entry line. (596) · edit dari kolom ticket saat ada order terpilih (609) · reset / load (621) · Baca satu per satu agar tidak duplikasi besar de mémoire saat memilih  (660) · indikator overlay (dihitung hanya sampai candle replay saat ini) (716) · order/drawing jauh di luar layar tidak ikut autoscale (supaya candle t (767) · Saat SL/TP diseret, kunci skala harga pada range awal agar autoscale (774) · tidak mengejar level yang sedang bergerak (penyebab chart/candle berke (775) · overlay (di-clip ke area plot) (805) · indikator (807) · label order (digambar setelah garis) (857) · marker trade tertutup (896) · kursor harga: crosshair (mouse) / garis kursor (sentuh) / harga menu (907) · label order (913) · tag harga di sumbu kanan (942) · label kursor di sumbu + tombol "+" (948) · label waktu crosshair di sumbu bawah (962) · legenda OHLC (967) · timeframe buttons (978) · menu "+" di harga (1121) · Selalu tampil

`$`:6, `loadCfg`:12, `saveCfg`:20, `nz`:39, `esc`:40, `fm`:41, `fp`:42, `pc`:43, `f2`:44, `cl`:45, `p2`:47, `fdt`:48, `tfName`:49, `msg`:51, `pal`:52, `parseTS`:56, `parseCSV`:65, `split`:69, `finalizeRows`:96, `fetchKlines`:110, `tfData`:128, `getBar`:142, `toLocal`:149, `sp`:152, `px`:153, `tick`:154, `epsP`:155, `band`:156, `rp`:157, `ready`:158, `fail`:159, `marginPerLot`:160, `floatPnl`:161, `floating`:162, `equity`:163, `usedMargin`:164, `marginLimit`:165, `lvPnl`:166, `dropSel`:168, `closePos`:169, `openPos`:178, `processCandle`:182, `recordEq`:227, `addViolation`:237, `checkRules`:242, `captureRewindState`:264, `restoreRewindState`:270, `rewindOne`:277, `step`:282, `stepBar`:295, `dirty`:301, `pause`:302, `play`:303, `loop`:308, `readTicket`:318, `maxLotInfo`:319, `fl`:323, `marginCheck`:326, `atr14`:332, `defSLDist`:337, `rrValue`:338, `autoTpFromSL`:339, `bracketFor`:345, `pendTypeFor`:350, `typeValid`:355, `menuOptions`:357, `openMarket`:364, `createPending`:377, `placeFromMenu`:395, `marketFromMenu`:403, `floatingLossRisk`:409, `slWithinMaxFL`:416, `slRequiredByMaxFL`:434, `slGraceMs`:437, `slWarnUpdate`:438, `slGraceTick`:439, `validateFloatingLossOrder`:461, `placeOrder`:477, `closeAll`:495, `getObj`:502, `closeById`:503, `cancelById`:508, `reverseById`:513, `flipPending`:527, `calcLotFromRisk`:536, `setLots`:545, `menuLots`:546, `setSel`:549, `clearSel`:550, `getSel`:551, `syncTicketFromSel`:552, `validLevel`:561, `setLevel`:570, `addLevel`:579, `removeLevel`:587, `applyDrag`:589, `ticketEdit`:610, `resetSession`:622, `applyData`:632, `setDataCollapsed`:644, `guessInstrument`:648, `onFiles`:654, `onBinance`:680, `jumpTo`:692, `stats`:703, `niceStep`:712, `fmtAxisT`:713, `indCompute`:724, `fmtDur`:736, `fmtCd`:737, `drawingHandles`:738, `drawChart`:746, `ext`:768, `extD`:772, `y`:783, `line`:812, `dX`:816, `paintDrawing`:817, `hl`:851, `isSel`:859, `zone`:860, `levelLabel`:861, `mark`:897, `measureSegs`:918, `drawRow`:919, `buildTfButtons`:979, `kpi`:991, `ruleBar`:992, `updateAccount`:996, `drawEq`:1022, `x`:1029, `pendingTouched`:1041, `updateResults`:1042, `m`:1045, `setText`:1065, `updateMini`:1066, `updateTicket`:1073, `updateStatus`:1084, `updatePos`:1090, `isS`:1097, `frame`:1108, `openMenu`:1122, `closeMenu`:1126, `renderMenu`:1127, `row`:1136, `menuClick`:1156, `renderSelBar`:1177, `deleteDrawing`:1185, `orderFromDrawing`:1186, `renderDrawingList`:1192, `setTool`:1201, `barAtX`:1208, `snapPoint`:1209, `mkDraw`:1214, `mkPos`:1215, `finishDraw`:1216, `segDist`:1221, `bodyHit`:1222, `drawHit`:1235, `dragDraw`:1241, `syncTicketTP`:1253, `setPick`:1257, `handlePick`:1263, `runAct`:1277, `download`:1291, `exportCsv`:1292, `exportPng`:1298, `txt`:1317, `X`:1361, `cloudDb`:1382, `cloudUser`:1383, `cloudSessionBadge`:1384, `cloudStatus`:1392, `setCloudAuthBusy`:1393, `ensureFirebaseAuth`:1396, `finishCloudRedirect`:1406, `initCloudAuthStatus`:1436, `readCloudRaw`:1452, `writeCloudRaw`:1461, `captureLocalOrAnonymousRaw`:1484, `migrateAnonymousBackup`:1503, `syncAfterAuthSuccess`:1517, `cloudLoginGoogle`:1540, `cloudEmailLinkOrCreate`:1582, `cloudEmailLogin`:1629, `cloudSnapshot`:1651, `cloudSaveNow`:1657, `scheduleCloudSave`:1673, `cloudRestore`:1674, `candleField`:1686, `persist`:1713, `offerResume`:1721, `syncCfgInputs`:1739, `updateDDExplain`:1740, `bindSettings`:1745, `syncConsistencyUI`:1748, `setFull`:1776, `bindChart`:1785, `rel`:1790, `inPlot`:1791, `inAxis`:1792, `hitTest`:1793, `updateHover`:1815, `up`:1876, `cancel`:1904, `bind`:1920

### js/18-quantum-dom-dual.js — 261 fungsi terdeteksi

**Penanda bagian:** Quantum DOM · Dual Market (XAUUSDT + QQQUSDT) + panel Sinyal Realtime (2) · Status bersama panel sinyal (8) · kartu kompak: tinggi TETAP — semua detail ada di Mode Fokus (40) · detail lengkap (dipakai di Mode Fokus) (48) · Mode Fokus: satu pair layar penuh (79) · Mesin instance Quantum DOM (satu per pasar) (119) · Deteksi zona Supply / Demand (216) · Kekuatan buyer / seller (292) · Pelacakan live (394) · Pembantu tampilan (410) · Gambar chart (434) · garis sesi (451) · label tanpa tabrakan (454) · heatmap DOM historis (457) · premium / discount + OTE (459) · volume profile (VP) + POC / value area (466) · zona tembus (482) · zona SnD aktif (484) · garis EMA (495) · pin titik uji zona (#1, #2 ...) (497) · likuiditas: EQH/EQL + sweep (505) · absorpsi (ABS) (512) · berita (garis rilis + jendela) (514) · rencana trade (zona terpilih) (516) · volume + penanda volume tak biasa (523) · panel CVD (535) · dinding DOM (548) · label zona (dipasang terakhir; terpilih & skor tertinggi diprioritaska (550) · profil DOM (556) · sumbu harga + tag zona terpilih (565) · sumbu waktu (568) · harga live (571) · crosshair (574) · Kartu zona & panel (583) · Kartu terdekat, tekanan, header (661) · Kontrol & loop (738) · interaksi chart: geser, zoom, klik zona (809) · Tambahan v7: simbol & favorit, bantuan, arus transaksi, senyap (818) · bantuan "?" (828) · simbol, favorit, tambah simbol (851) · tape transaksi, gelombang, senyap (877) · v8: perbaikan feed + analisis lanjutan (sweep, rencana trade, CVD/ABS, (926) · feed cadangan: REST polling bila WebSocket diblokir / tidak mengirim d (930) · bendera fitur (chip chart + saklar di tab Analisis) (954) · analisis: likuiditas, absorpsi, CVD, premium/discount (961) · CVD + divergensi (976) · absorpsi: volume tinggi + net agresif satu arah, tapi harga tidak ikut (981) · premium / discount + OTE (989) · Margin Rule Guard (membaca konfigurasi tab Risk) + rencana trade (1019) · heatmap DOM historis (1049) · badge zona (1079) · panel Analisis (1082) · 1. likuiditas (1087) · 2. rencana trade (1093) · 3. CVD & absorpsi (1108) · 4. premium / discount (1114) · 5. heatmap (1121) · 6. berita (1127) · kontrol baru (1135) · Candle realtime M15 / M30 / H1 (sumber: EA → riwayat EA → Binance) (1157) · Webhook/versi EA tertentu menyimpan bars di root, sebagian di object a (1189) · Likuidasi heatmap + rata-rata posisi whale (ESTIMASI dari data publik  (1381) · Hybrid = tampilkan posisi kedua sisi; Follow = hanya posisi searah tre (1398) · ambil & susun der

`LS`:9, `SS`:10, `esc`:13, `$q`:14, `wibT`:15, `BADGE`:16, `planBlock`:19, `planCells`:26, `headHTML`:31, `scoreHTML`:35, `cardHTML`:41, `detailHTML`:49, `sigKeyOf`:62, `paintTop`:63, `paintFocusSig`:80, `openFocus`:88, `closeFocus`:93, `schedulePaint`:97, `pushEv`:98, `onEvent`:102, `QDInit`:120, `$`:123, `KM`:125, `LSG`:126, `LSS`:127, `act`:128, `f2`:130, `lotF`:131, `clamp`:132, `sessOf`:142, `sessStart`:143, `wib`:144, `lotFor`:156, `fixTh`:160, `fj`:164, `load`:170, `get`:174, `pollDepth`:184, `closeWs`:192, `openWs`:193, `atrArr`:217, `detect`:225, `life`:246, `buildZones`:258, `emaOf`:263, `swings`:264, `analyze`:269, `htfBuild`:274, `loadHtf`:278, `emp`:287, `calcStrength`:293, `trendDir`:303, `followDir`:310, `applyOfs`:326, `calib`:332, `rescore`:351, `sumIn`:358, `pick`:361, `dc`:363, `addLog`:395, `track`:400, `fAge`:412, `sessLeft`:413, `setT`:414, `setH`:415, `bar`:416, `scCol`:417, `sideName`:418, `fDist`:419, `byKey`:420, `domBins`:421, `agg`:423, `updWalls`:426, `volRatio`:432, `draw`:435, `tag`:456, `ln`:520, `htfCell`:584, `sessTally`:585, `domTxt`:586, `zoneDetail`:587, `zoneCard`:596, `matrixTable`:604, `row`:606, `diag`:609, `paneZona`:624, `paneDom`:631, `top`:633, `tr`:635, `paneSesi`:639, `cell`:641, `paneLog`:656, `ncard`:662, `spark`:669, `y`:672, `paintInsight`:675, `volChip`:684, `paintHead`:688, `paintPane`:704, `paintSt`:713, `render`:714, `toast`:717, `beep`:722, `notify`:723, `alertCheck`:727, `reload`:739, `select`:740, `syncTabs`:743, `layerBtn`:747, `paintParams`:762, `applyParams`:763, `curPreset`:773, `applyPreset`:774, `isGold`:820, `lot3`:821, `hq`:822, `gradeOf`:823, `gradeBadge`:824, `zflt`:825, `fseg`:826, `openHelp`:847, `symList`:853, `renderSymMenu`:854, `posSymMenu`:857, `setSymbol`:858, `addSymbol`:859, `tapeAdd`:878, `waveTick`:886, `staleCheck`:887, `paintStale`:892, `paintArus`:896, `drawWave`:904, `path`:914, `onPolled`:931, `loadTrades`:937, `pollKl`:945, `setFlag`:955, `anaCalc`:962, `scan`:965, `rx`:966, `mk`:967, `pdOk`:995, `zoneExtras`:996, `newsEvents`:1003, `newsTick`:1009, `paintNews`:1014, `mgInfo`:1020, `planFor`:1030, `updPlan`:1046, `planText`:1047, `niceStep`:1050, `heatWalls`:1051, `heatAdd`:1062, `drawHeat`:1068, `dw`:1074, `fxBadges`:1080, `tm`:1083, `off`:1084, `paintAna`:1085, `row`:1090, `crMode`:1159, `eaAcc`:1160, `eaPrice`:1161, `normBar`:1162, `tfMatches`:1182, `eaBars`:1187, `eaRef`:1206, `crFetch`:1210, `crTick`:1214, `crView`:1215, `crAnalyze`:1223, `crExplain`:1232, `mmss`:1240, `paintCr`:1241, `crThr`:1271, `crLive`:1272, `crRefresh`:1277, `done`:1279, `initCrInt`:1282, `qdTest`:1296, `esc`:1300, `draw`:1301, `add`:1302, `timed`:1303, `getj`:1304, `crToggle`:1339, `drawCr`:1349, `lqCol`:1392, `esc2`:1393, `usd`:1394, `pctTxt`:1395, `lqOk`:1396, `whNow`:1397, `lqView`:1399, `lqSeries`:1402, `key`:1404, `whaleCalc`:1413, `side`:1416, `lqRunLoad`:1436, `lqLoad`:1446, `lqCalc`:1462, `bin`:1467, `open`:1468, `lqTick`:1484, `drawLq`:1491, `lqRender`:1506, `drawLqMap`:1510, `lqSumHTML`:1543, `cell`:1545, `pnl`:1546, `wcell`:1547, `lqHead`:1561, `paintLq`:1567, `syncWin`:1578, `fvOn`:1594, `fvSet`:1595, `applyPreset`:1597, `fvUpdate`:1603, `fvCalc`:1605, `piv`:1608, `brkH`:1610, `maxH`:1611, `gaps`:1620, `avgV`:1622, `build`:1624, `retr`:1634, `ovl`:1637, `cs`:1655, `fvExtent`:1705, `drawFv`:1708, `lbl`:1710, `hl`:1711, `planFv`:1738, `fvText`:1745, `sigCalcFv`:1746, `eh`:1779, `srchList`:1780, `srchCnt`:1781, `srchRow`:1782, `srchPanel`:1793, `srchPaint`:1804, `srchTick`:1809, `scalpSet`:1814, `srchOpen`:1820, `focusEnter`:1839, `mv`:1842, `focusExit`:1848, `focusPaint`:1856, `set`:1864, `sigPos`:1872, `sigBreakouts`:1878, `sigTrend`:1885, `sigCalc`:1896, `add`:1908, `pa`:1909, `sigUpdate`:2005, `applyLay`:2055, `paintPreset`:2077, `setPreset`:2078, `fvChanged`:2079, `syncMode`:2088

### js/19-quantum-dom-montecarlo.js — 132 fungsi terdeteksi

**Penanda bagian:** Quantum DOM · Mode Monte Carlo (prediksi harga + uji sinyal) (2) · pola volatilitas per jam-dalam-minggu dari candle H1 (termasuk pembuka (23) · 1. Olah data -> parameter model (32) · volatilitas: EWMA close-to-close + Parkinson (high-low), digabung (39) · residu terstandarisasi (bootstrap): bentuk distribusi asli data (ekor  (50) · ATR (14) dan EMA dari candle tertutup (54) · bias arah dari data: tekanan buyer/seller (DOM + taker) + tren EMA + m (58) · pola volatilitas sesi (Asia/London/NY) dari candle yang terkumpul (67) · parameter per langkah (volatilitas + drift) (76) · zona SnD yang dipakai simulasi (pantul / tembus) (93) · 2. Simulasi (107) · 3. Uji rencana trade (TP vs SL) di semua jalur (144) · peluang sentuh level (dihitung dari ekstrem intrabar tiap jalur) (172) · harga yang peluang disentuhnya = target (mis. 50%) (179) · kurva peluang sentuh kumulatif per candle + median waktu sentuh (181) · 4. Uji historis walk-forward (kalibrasi model pada data yang sama) (191) · arah: bias yang tersedia di masa lalu (taker candle + tren EMA + momen (202) · 5. Pemindai multi-horizon (peluang gerak N pips dalam beberapa jam) (212) · peluang menyentuh +T / -T / salah satu, per checkpoint (T dalam satuan (227) · uji historis walk-forward: peluang yang diprediksi model vs frekuensi  (233) · kerangka panel (298) · mode klasik <-> Monte Carlo (460) · level kustom (507) · Garis ekspektasi searah: skenario arah dengan peluang terbesar (kurva, (554) · peredaman: gerakan yang diproyeksikan (relatif harga sekarang) dirata- (562) · jalur representatif: paling dekat ke median skenario, tetapi tetap mem (564) · tekanan buyer/seller diperhalus (EMA) agar bias tidak bergoyang mengik (605) · pip, kalibrasi otomatis, pemindai multi-horizon (620) · Platt scaling: logit(p') = a + b·logit(p), dilatih dari level yang sud (627) · Pemindai: simulasi pada candle M15 (≤12 jam) dan H1 (24–48 jam), pola  (646) · Before / After tracker (710) · kartu & tabel (771) · tabel peluang sentuh (791) · arah & rencana (804) · ekspektasi harga (820) · chip level kustom (836) · Pencatat reaksi zona (berjalan diam-diam): respect / break candle / FV (843) · zona yang dipantau: SnD dari mesin + SnR (swing high/low terbuka) (848) · meter keyakinan arah (indeks 0-100) (888) · Peluang gerak jauh (≥50 pip): horizon ini + 1/4/12/24 jam (915) · Struktur & Target trade: SnR/SnD + FVG/IFVG (M15/H1 + chart) -> satu t (929) · level batal (invalidasi): struktur terdekat di belakang harga (981) · Ringkasan sederha

`$`:7, `clamp`:9, `LS`:11, `SS`:12, `esc`:13, `mulberry32`:16, `gauss`:17, `sessOf`:18, `rhoOf`:19, `bucketOf`:20, `volSd`:21, `blockLen`:22, `buildHow`:24, `prep`:33, `steps`:77, `sessFn`:81, `simZones`:94, `add`:96, `simulate`:108, `summarize`:134, `qi`:136, `evalPlan`:145, `mcPlans`:164, `grade`:168, `above`:170, `sortedExt`:173, `touch`:174, `isoLevel`:180, `levelStats`:182, `q`:187, `calibrate`:192, `simulateScan`:213, `scanProb`:228, `backtestScan`:234, `mk`:236, `save`:276, `PM`:278, `isGold`:284, `instFor`:285, `active`:286, `decOf`:287, `DK`:288, `f2`:289, `fp`:290, `sgn`:291, `pc`:292, `hhmm`:293, `dtm`:294, `durTxt`:295, `setH`:296, `q`:437, `syncControls`:440, `set`:452, `changed`:457, `relevel`:458, `applyMode`:462, `num`:491, `setTargets`:502, `parseLv`:508, `addCustom`:514, `setMsg`:519, `setPick`:528, `bestPlan`:532, `gridList`:533, `levelsFor`:534, `on`:547, `dirPath`:555, `dist`:565, `pAt`:569, `off`:572, `hstr`:575, `derive`:576, `compute`:596, `uSize`:621, `distTxt`:622, `weekendNote`:623, `logit`:629, `calP`:630, `calInv`:631, `getAC`:632, `toC`:650, `fjs`:651, `getKl`:652, `scanLoad`:657, `scanTargets`:666, `scanCompute`:670, `paintScan`:685, `hist`:691, `cell`:692, `trackLog`:712, `trackAuto`:719, `trackResolve`:724, `trackStats`:738, `paintTrack`:747, `paintTrack0`:748, `bar`:772, `paintCards`:774, `lvK`:781, `planRow`:809, `cb`:826, `saveRX`:846, `fvgAt`:847, `rxZones`:849, `rxResolve`:855, `rxScan`:866, `rxTick`:878, `rxStats`:881, `mk`:883, `rxResp`:887, `meterCalc`:889, `ahead`:892, `info`:893, `paintMeter`:904, `anyTouch`:916, `paintFar`:917, `cell`:923, `atrArr`:930, `structOf`:931, `htfStruct`:947, `targetPlan`:953, `resp`:963, `build`:965, `wordP`:989, `paintSummary`:990, `iso`:996, `cell`:1010, `paintHead`:1049, `colors`:1074, `lvCol`:1078, `draw`:1079, `band`:1101, `tag`:1113

### js/20-trade-recap-png.js — 42 fungsi terdeteksi

**Penanda bagian:** KONFIGURASI AUTO-SCAN FOLDER /theme (theme1.png, theme2.jpg, dst.) (9) · FULL POPUP MANUAL STUDIO (195) · PARSER REPORT MT5 (XLSX / XML / XLS / HTML / CSV) (389) · SINKRONISASI TERISOLASI PER SUMBER DATA (779) · 1. Background (1038) · Double Frame (1063) · 2. Header (1086) · Agregasi bulanan (1098) · Piala Akrilik / PNG di kiri bawah (menyeimbangkan TTD di tengah & QR d (1301) · AUTO-SCAN & RANDOM PICKER FOLDER /theme (1525) · EVENT BINDINGS (1594)

`$`:3, `mQ`:4, `loadManualStore`:35, `saveManualStore`:39, `getEngineRecapTheme`:50, `buildEditorialRecapPalette`:75, `getActiveTheme`:107, `parseNum`:118, `fmtUsdShort`:125, `detectPipSize`:133, `estimateUsdFromPips`:151, `rrect`:163, `parseDateFlexible`:174, `getSelectedYM`:189, `getMonthManualObj`:196, `buildManualVisualMap`:201, `selectManualDay`:237, `renderManualCalendarUI`:249, `shiftModalMonth`:304, `updateModalPreviewCalc`:315, `renderModalTradeList`:348, `openDayModal`:377, `closeDayModal`:385, `parseMt5Matrix`:390, `buildImportedMap`:475, `handleReportFile`:516, `buildEaMap`:559, `scrapeTableToMap`:643, `buildBacktestMap`:714, `getUtcDate`:725, `syncFromSource`:780, `drawCoverImage`:865, `drawBrandTopRight`:877, `drawCeoSignature`:931, `drawThemedQR`:972, `render`:1015, `drawDailyCalendar`:1325, `drawWeeklyCalendar`:1418, `probeImage`:1526, `probeThemeNumber`:1536, `scanThemeFolder`:1545, `pickRandomTheme`:1576

### js/21-backtest-dock.js — 3 fungsi terdeteksi

**Penanda bagian:** accordion: di HP hanya grup pertama yang terbuka; di layar lebar semua (23) · teks bantuan drawing: ketuk untuk buka/tutup (31) · riwayat: buka detail, filter, tampilkan lebih banyak (35)

`stuck`:9, `setTab`:10, `initAcc`:24

### js/22-backtest-dock-controls.js — 1 fungsi terdeteksi

`tg`:5

### js/23-backtest-header.js — 1 fungsi terdeteksi

**Penanda bagian:** bungkus tombol aksi agar bisa jadi satu baris geser di HP (di desktop  (4)

`wrap`:5

### js/24-payout-wallet.js — 42 fungsi terdeteksi

**Penanda bagian:** Anti-Duplikasi: dedupe berdasarkan ID dan TX Hash (67) · Firestore Adapter Aman (Modular __GBC_FS / Compat SDK) (119) · Query Akun & Global Lifetime (210) · On-Chain TX Lookup (289) · UI Tab Wallet (#view-wallet) (419)

`normId`:24, `normTx`:25, `esc`:26, `cleanSeg`:27, `cleanNum`:28, `urlSeg`:29, `proofHash`:31, `compactWibDate`:37, `p2`:39, `sanitizeRecord`:43, `dedupeItems`:68, `loadAll`:98, `notifyApp`:107, `saveLocal`:113, `getFsAdapter`:121, `setCloudBadge`:154, `pullFromCloud`:161, `pushToCloud`:185, `matchAccount`:211, `digits`:216, `listForAccount`:226, `summaryForAccount`:232, `summaryLifetime`:255, `buildLifetimeProofUrl`:273, `rpcCall`:290, `hexToBigInt`:300, `formatUnits`:301, `decodeAbiStr`:308, `toAscii`:311, `lookupEvm`:325, `lookupTron`:368, `lookupBtc`:387, `lookupTx`:396, `readMainAccounts`:424, `syncAccountOptions`:439, `setStatus`:466, `renderPayoutList`:475, `mountWalletPanel`:557, `autofillFirmIfEmpty`:665, `exitEditMode`:673, `doLookup`:725, `bootstrapCloud`:911
