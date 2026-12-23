
/* ============================================================
   FaridFX AI Context Bridge v2
   - Konteks dibangun dari data yang BENAR-BENAR dikirim EA ke Firestore (dokumen akun + subkoleksi)
   - KAMUS_EA: cara EA menghitung tiap field => AI bisa MENJELASKAN, bukan sekadar "data tidak tersedia"
   - ANALISIS_TURUNAN: dihitung di browser (jarak harga ke OTE/SL/TP, flag sinyal diterjemahkan, syarat trigger, level terdekat)
   - Sebelum tiap pertanyaan: tarik ulang dokumen akun (1 baca) bila mode hemat memakai polling
   ============================================================ */
(function(){
  'use strict';
  const MAX_CHARS = 36000;
  const EPOCH_KEYS = new Set(['priceTime','barTime','c1Time','c2Time','openTime','closeTime','nextNewsTime','timeSetup','timeExpiration','created','anchorTime','ts','tEnd','time','tA','tB']);
  const DROP_KEYS = new Set(['bars','kBars','dBars']);
  const ACC_SKIP = new Set(['bars','mtf','sig','lv','fibo','positions','pendingOrders','exposure','history','stats','account','sigEv','sigOut','updatedAt','_balanceSrc']);
  const FX = () => window.__FX;
  const safe = (fn, fb) => { try { const r = fn(); return r === undefined ? fb : r; } catch (e) { return fb; } };
  const dirTxt = d => Number(d) > 0 ? 'UP' : Number(d) < 0 ? 'DOWN' : 'NETRAL';
  const r2 = n => Number.isFinite(n) ? Math.round(n * 100) / 100 : null;

  function iso(v){
    const n = Number(v); if (!Number.isFinite(n) || n <= 0) return v;
    const ms = n > 1e11 ? n : n * 1000;
    if (ms < 9e11 || ms > 4.2e12) return v;
    return new Date(ms).toISOString().replace('.000Z', 'Z');
  }
  const rnd = n => Number.isInteger(n) ? n : Math.round(n * 1e5) / 1e5;
  function clean(v, key){
    if (v == null) return v;
    if (typeof v === 'number') return Number.isFinite(v) ? (EPOCH_KEYS.has(key) ? iso(v) : rnd(v)) : null;
    if (Array.isArray(v)) return v.map(x => clean(x, key));
    if (typeof v === 'object') {
      if (typeof v.toMillis === 'function') return new Date(v.toMillis()).toISOString();
      const o = {}; Object.keys(v).forEach(k => { if (!DROP_KEYS.has(k)) o[k] = clean(v[k], k); }); return o;
    }
    return v;
  }

  /* ---------- terjemahan flag sinyal EA ---------- */
  const FLAG = {
    STO_ZONE: p => 'Stoch berada di zona oversold/overbought (+' + p + ')',
    STO_EXIT: (p, x) => 'Stoch baru keluar zona ' + x + ' candle lalu (+' + p + ')',
    AO_SHIFT: (p, x) => 'AO ganti warna searah ' + x + ' candle lalu (+' + p + ') -> syarat TRIGGER',
    AO_LIVE: p => 'AO candle berjalan mulai berbalik searah (+' + p + ')',
    STO_X: (p, x) => 'Stoch K/D cross searah ' + x + ' candle lalu (+' + p + ')',
    OTE: p => 'harga berada di dalam zona OTE (+' + p + ')',
    HTF: p => Number(p) > 0 ? 'searah bias HTF H1+H4+D1 (+' + p + ')' : 'MELAWAN bias HTF (' + p + ')',
    SWEEP: (p, x) => 'liquidity sweep ' + (x || '') + ' (+' + p + ')',
    CNDL: p => 'candle engulfing/pinbar searah (+' + p + ')',
    LVL: (p, x) => 'dekat level pendukung ' + x + ' (+' + p + ')',
    LVLB: (p, x) => 'terhalang level lawan ' + x + ' (' + p + ')',
    REG_CT: p => 'melawan tren kuat ADX (' + p + ')',
    REG_TR: p => 'searah tren kuat ADX (+' + p + ')',
    REG_RNG: p => 'pasar ranging, bagus utk reversal (+' + p + ')',
    VOL_LOW: p => 'volume rendah (' + p + ')', VOL_HIGH: p => 'volume terlalu tinggi (' + p + ')',
    SPR: p => 'spread besar vs ATR (' + p + ')',
    KZ: (p, x) => 'killzone ' + x + ' (+' + p + ')',
    SEPI: p => 'sesi sepi (' + p + ')', NEWS: p => 'news blackout (' + p + ')',
    MTF_AL: (p, x) => 'sejalan dengan TF lebih tinggi ' + (x || '') + ' (+' + p + ')',
    MTF_CF: (p, x) => 'bertentangan dengan trigger TF lebih tinggi ' + (x || '') + ' (' + p + ')',
    F_STO: (p, x) => 'forming: Stoch mendekati zona' + (Number(x) >= 0 ? ' (ETA ~' + x + ' candle)' : '') + ' (+' + p + ')',
    F_AO: p => 'forming: AO melambat/berbalik (+' + p + ')',
    F_OTE: p => 'forming: harga dekat zona OTE (+' + p + ')',
    F_DIV: p => 'forming: divergence potensial (+' + p + ')'
  };
  function decodeDiv(parts){
    const [pts, kind, osc, ago, conf] = parts.map(Number);
    return 'divergence ' + (conf === 1 ? 'TERKONFIRMASI' : 'potensial') + ' ' + (kind === 0 ? 'reguler' : 'hidden') + ' pada ' + (osc === 0 ? 'AO' : 'Stoch') + ', pivot ' + ago + ' candle lalu (+' + pts + ')';
  }
  function decodeFlags(f){
    return String(f || '').split(',').filter(Boolean).map(tok => {
      const p = tok.split('|'), code = p[0];
      if (code === 'DIV') return decodeDiv(p.slice(1));
      const fn = FLAG[code]; return fn ? fn(p[1], p[2]) : tok;
    });
  }
  function divList(divs){
    return (divs || []).map(d => ({ arah: d.t > 0 ? 'bullish' : 'bearish', jenis: d.kind === 0 ? 'reguler' : 'hidden', osilator: d.osc === 0 ? 'AO' : 'Stoch', status: d.conf === 1 ? 'terkonfirmasi' : 'potensial (pivot belum genap)', pivot_terbaru_candle_lalu: d.ago, harga_pivot_baru: rnd(d.pA), harga_pivot_lama: rnd(d.pB), osilator_baru: rnd(d.oA), osilator_lama: rnd(d.oB) }));
  }

  /* ---------- analisis turunan ---------- */
  function fiboAnalysis(a, t, isBuy){
    const b = isBuy ? t.buy : t.sell; if (!b || !b.valid || !b.levels || b.levels.length < 11) return null;
    const price = isBuy ? Number(a.ask) : Number(a.bid), pip = Number(a.pipSize) > 0 ? Number(a.pipSize) : 0.1;
    const lv = b.levels, lo = Math.min(lv[3], lv[4]), hi = Math.max(lv[3], lv[4]), om = (lv[3] + lv[4]) / 2;
    const toP = x => r2((x - price) / pip);
    let pos = 'tidak diketahui (harga tidak tersedia)';
    if (Number.isFinite(price) && price > 0) {
      const slHit = isBuy ? price <= b.sl : price >= b.sl;
      pos = slHit ? 'harga SUDAH menembus SL setup ini (setup tidak valid)' : price > hi ? 'di atas zona OTE' : price < lo ? 'di bawah zona OTE' : 'DI DALAM zona OTE';
    }
    const risk = Math.abs(om - b.sl);
    return { sisi: isBuy ? 'BUY' : 'SELL', posisi_harga: pos, SL: rnd(b.sl), TP: rnd(b.tp), OTE: [rnd(lo), rnd(hi)], wick: rnd(b.wick), body: rnd(b.body), jarak_ke_OTE_pips: price ? [toP(lo), toP(hi)] : null, jarak_ke_SL_pips: price ? toP(b.sl) : null, jarak_ke_TP_pips: price ? toP(b.tp) : null, RR_di_OTE: risk > 0 ? r2(Math.abs(b.tp - om) / risk) : null };
  }
  function sideAnalysis(t, key){
    const s = t[key] || {}, stage = s.stage || 'none', flags = decodeFlags(s.f);
    const has = c => String(s.f || '').split(',').some(x => x.split('|')[0] === c);
    const divOK = (t.div || []).some(d => d.conf === 1 && (key === 'buy' ? d.t > 0 : d.t < 0));
    const out = { tahap: stage, skor: s.score, alasan: flags };
    if (stage === 'watch') out.syarat_naik_ke_trigger = (has('AO_SHIFT') ? 'AO shift sudah ada (seharusnya trigger)' : 'AO ganti warna searah dalam 3 candle tertutup terakhir') + ' ATAU (divergence terkonfirmasi' + (divOK ? ' [sudah ada]' : ' [belum ada]') + ' + Stoch cross ≤2 candle' + (has('STO_X') ? ' [sudah ada]' : ' [belum ada]') + ')';
    if (stage === 'forming') out.arti = 'setup baru mulai terbentuk (≥2 faktor awal), BELUM masuk watch/trigger';
    if (stage === 'trigger') out.arti = 'AO shift searah baru, atau divergence terkonfirmasi + cross Stoch: sinyal konfirmasi EA';
    return out;
  }
  function sigAnalysis(a, t){
    if (!t.valid) return { tf: t.tf, valid: false };
    const c = t.ctx || {}, sto = t.sto || {}, ao = t.ao || {};
    return {
      tf: t.tf, bias_HTF_skor: t.bias, buy: sideAnalysis(t, 'buy'), sell: sideAnalysis(t, 'sell'),
      stoch: { K: rnd(sto.k), D: rnd(sto.d), zona_buy_le: sto.buyLv, zona_sell_ge: sto.sellLv, cross_naik_candle_lalu: sto.xUp, cross_turun_candle_lalu: sto.xDn },
      AO: { nilai: rnd(ao.v), warna: ao.col, shift_arah: ao.shiftDir, shift_candle_lalu: ao.shiftAgo },
      konteks: { sesi: c.sess, killzone: c.kz, news_blackout: c.news, regime: c.reg, ADX: rnd(c.adx), ATR: rnd(c.atr), rasio_volume: rnd(c.vol), spread_per_ATR: rnd(c.spr), sweep_buy: c.sweepB || null, sweep_sell: c.sweepS || null, level_dekat_buy: c.nearB || null, level_dekat_sell: c.nearS || null, penghalang_buy: c.blkB || null, penghalang_sell: c.blkS || null },
      divergence: divList(t.div)
    };
  }
  function nearLevels(a){
    const px = Number(a.bid), pip = Number(a.pipSize) > 0 ? Number(a.pipSize) : 0.1;
    if (!(px > 0)) return [];
    return (a.lv || []).map(l => ({ nama: l.n, harga: rnd(l.p), tipe: l.t > 0 ? 'resistance' : l.t < 0 ? 'support' : 'netral', posisi: l.p > px ? 'di atas harga' : 'di bawah harga', jarak_pips: r2(Math.abs(l.p - px) / pip) })).sort((x, y) => x.jarak_pips - y.jarak_pips).slice(0, 8);
  }
  function confluence(a){
    const mtf = Array.isArray(a.mtf) ? a.mtf : [], sig = Array.isArray(a.sig) ? a.sig : [];
    const ups = mtf.filter(t => t.valid && t.dir > 0).map(t => t.tf), dns = mtf.filter(t => t.valid && t.dir < 0).map(t => t.tf), net = mtf.filter(t => t.valid && !t.dir).map(t => t.tf);
    const act = [];
    sig.forEach(t => { if (!t.valid) return; ['buy', 'sell'].forEach(k => { const s = t[k]; if (s && s.stage && s.stage !== 'none') act.push({ tf: t.tf, sisi: k.toUpperCase(), tahap: s.stage, skor: s.score }); }); });
    act.sort((x, y) => y.skor - x.skor);
    const htf = ['H1', 'H4', 'D1'].map(tf => { const t = mtf.find(m => m.tf === tf); return tf + ':' + (t && t.valid ? dirTxt(t.dir) : 'n/a'); }).join(' ');
    return { trend_UP: ups, trend_DOWN: dns, trend_NETRAL: net, bias_HTF_H1_H4_D1: htf, bias_skor: sig.length ? sig[0].bias : null, sinyal_aktif_urut_skor: act.slice(0, 10), catatan: 'Sinyal melawan trend HTF mendapat penalti -10; searah +10 (flag HTF).' };
  }

  /* ---------- KAMUS & ATURAN ---------- */
  const KAMUS = [
    'KAMUS_EA (cara EA menghitung tiap field — gunakan untuk MENJELASKAN; jangan menyebutnya "keterbatasan"):',
    '1) TREND AO (trendDir, mtf[]): Awesome Oscillator pada InpTrendLookback candle TERTUTUP terakhir (default 25). UP bila ≥60% candle AO di atas 0 (abovePct), DOWN bila ≥60% di bawah 0 (belowPct), selain itu NETRAL (campur/tidak dominan). Dihitung untuk M5, M15, H1, H4, D1 pada simbol EA. Bias HTF = jumlah arah H1+H4+D1 (-3..+3). trendTF = TF utama EA (default TF chart).',
    '2) FIBO POTENSIAL (mtf[].buy/sell): dari 2 candle tertutup terakhir TF tsb. BUY: body = max(open,close) candle[1]; wick = min(low[1], low[2]). SELL: body = min(open,close) candle[1]; wick = max(high[1], high[2]). level_k = wick + rasio_k × (body − wick). Indeks/rasio: 0 SL(-0.236), 1 Wick(0), 2 EntryA(0.236), 3 OTE1(0.336), 4 OTE2(0.382), 5 Mid50(0.5), 6 EntryB(0.618), 7 Body(1.0), 8 TP1(1.618), 9 TP2(2.618), 10 TP3(4.236). Zona OTE = indeks 3–4; tpIdx = indeks TP terpilih (sudah ± buffer pips). Jadi level Fibo ini turunan candle terakhir (area reaksi jangka pendek), BUKAN swing besar dan BUKAN hasil uji sentuhan berulang.',
    '3) SINYAL: Stochastic (K9 D3 slowing 5; zona buy ≤25, sell ≥75) + AO + divergence + konteks pasar. Tahap: none < forming < watch < trigger. FORMING = ≥2 faktor awal (Stoch ≤10 poin dari zona, AO melambat, harga dekat OTE, divergence potensial). WATCH = Stoch di zona atau baru keluar ≤8 candle. TRIGGER = AO ganti warna searah dalam 3 candle tertutup terakhir ATAU (divergence terkonfirmasi + Stoch cross ≤2 candle). Skor 0–100 = jumlah poin flag (sudah diterjemahkan di ANALISIS_TURUNAN). Sinyal TIDAK ada untuk H4/D1.',
    '4) DIVERGENCE: arah bullish/bearish, jenis reguler/hidden, pada AO atau Stoch, status terkonfirmasi (pivot genap) atau potensial. Poin: terkonfirmasi reguler 15, hidden 10; potensial reguler 8, hidden 5 (maks 25). Detail pivot (harga & nilai osilator baru vs lama, umur pivot) ada di ANALISIS_TURUNAN.',
    '5) LEVEL (lv): D.OPEN, W.OPEN, PDC, PDH, PDL, PWH, PWL, high/low sesi (ASIA/LON/NY H/L), level bulat RND tiap 50 (emas). Tipe: resistance / support / netral. "Dekat" = level dalam -0.1..+0.5 ATR dari harga; "penghalang" = level lawan dalam 0.6 ATR searah entry. SWEEP = dalam 3 candle terakhir harga menembus level/swing lalu close kembali. EA TIDAK menghitung jumlah sentuhan/kekuatan historis level — hanya jenis & jarak.',
    '6) KONTEKS: ADX≥25 tren kuat (sinyal melawan -15, searah +5), ≤20 ranging (+5); rasio volume <0.7 -10, >2 -5; spread >0.2×ATR -10; killzone London/NY +5; sesi sepi -5; news blackout -15. Regime: trend_up/trend_dn/range/mid. Kalender berita berasal dari event yang diinput/dikirim ke EA.',
    '7) OUTCOME SINYAL: log sinyal punya res (tp/sl/timeout), r (R-multiple), mfe, mae: dipakai kalibrasi win-rate per skor/TF.',
    '8) FIELD AKUN: lossGuard/lockout = EA memblokir entry karena batas loss; dailyLossPct/overallLossPct vs limit; openRiskMoney = total risiko posisi terbuka; hwm = high-water-mark equity; minHold = penjaga durasi minimum posisi.',
    'DATA_BENAR_BENAR_TIDAK_DIKIRIM_EA: candle OHLC/volume mentah, histori sentuhan level, swing besar di luar yang tercantum, order book/likuiditas pasar, berita aktual di luar kalender, data instrumen selain simbol EA, harga masa depan. Hanya ini (plus yang kosong di DATA) yang boleh disebut keterbatasan.'
  ].join('\n');

  const RULES = [
    'Kamu "Asisten Golden Break" di dashboard trading Farid. Jawab Bahasa Indonesia, ringkas, presisi, tanpa mengarang.',
    'SUMBER FAKTA: blok DATA & ANALISIS_TURUNAN di bawah (snapshot Firestore dari EA MT5, waktu UTC). Jangan menambah angka/level di luar itu.',
    'FORMAT analisis data EA: **Fakta** (angka/field), **Interpretasi** (gunakan KAMUS_EA & ANALISIS_TURUNAN untuk menjelaskan MENGAPA), **Keterbatasan**.',
    'ATURAN KETERBATASAN: (a) Sebelum menulis keterbatasan, cek KAMUS_EA dan ANALISIS_TURUNAN: bila bisa dijelaskan dari sana (dasar Fibo, jenis divergence, arti stage, syarat trigger, kekuatan level versi EA), JELASKAN — itu bukan keterbatasan. (b) Tulis hanya keterbatasan nyata sesuai DATA_BENAR_BENAR_TIDAK_DIKIRIM_EA atau field kosong, maksimal 3 poin, spesifik pada pertanyaan, tanpa mengulang. (c) Tiap keterbatasan sertakan cara menutupnya (mis. cek chart TradingView, tab Signals/MTF dashboard, atau input EA yang relevan).',
    'SINYAL: tahap watch/forming BUKAN konfirmasi; sebutkan syarat_naik_ke_trigger dari ANALISIS_TURUNAN. Level "support/resistance" Fibo = area reaksi dari candle terakhir TF tsb; posisikan sebagai area, bukan jaminan.',
    'MTF/sinyal/level hanya untuk simbol_ea. Jika ditanya instrumen lain (BTC, IHSG, dll.) katakan tidak ada data EA untuk itu.',
    'DATA BASI: dashboard sudah menarik ulang dokumen akun sebelum pertanyaan ini dikirim, jadi JANGAN meminta pengguna "memberi data terbaru". Jika umur_snapshot_detik > 120: nyatakan data per waktu snapshot, jangan memakai harga lama sebagai harga sekarang, dan beri penyebab paling mungkin: MT5/EA mati atau terputus, webhook gagal (tab Experts harus HTTP 200; cek whitelist WebRequest & InpWebhookSecret), guard dashboard menolak snapshot (tombol Diagnosa), atau pasar tutup (umur_priceTime_detik ikut membeku). Analisis kondisional tetap boleh dengan label "berdasarkan data lama".',
    'Alat bantu analisis, bukan saran finansial. Jangan membuat sinyal entry yang tidak berasal dari data EA; skenario harus kondisional dan menyebut risiko.'
  ].join('\n');

  /* ---------- koleksi konteks ---------- */
  function collect(){
    const fx = FX(), a = fx && fx.account, out = [], now = Date.now();
    if (!fx || !a) return { ok: false, out, now };
    const recv = Number(fx.receivedAt || 0), eco = safe(() => fx.eco.info(), null), gi = safe(() => fx.guard && fx.guard(), null);
    const pt = Number(a.priceTime || 0);
    out.push(['META', {
      waktu_sekarang_utc: new Date(now).toISOString(), snapshot_terakhir_utc: recv ? new Date(recv).toISOString() : null,
      umur_snapshot_detik: recv ? Math.round((now - recv) / 1000) : null,
      umur_priceTime_detik: pt ? Math.round(now / 1000 - pt) : null,
      account_id: fx.accountId, ea_version: a.eaVersion, simbol_ea: a.priceSymbol, harga_bid: a.bid, harga_ask: a.ask, pipSize: a.pipSize,
      zona_server_gmt_offset_jam: a.serverGmtOffset,
      mode_hemat_firestore: eco ? { mode: eco.mode, polling_akun_detik: eco.poll_akun_detik, catatan: eco.mode === 'realtime' ? 'realtime' : 'data akun ditarik ulang otomatis sebelum pertanyaan ini' } : undefined,
      snapshot_ditolak_guard: gi && gi.rejected != null ? gi.rejected : undefined
    }]);
    const mtf = Array.isArray(a.mtf) ? a.mtf : [], sig = Array.isArray(a.sig) ? a.sig : [];
    out.push(['KONFLUENSI_RINGKAS', clean(confluence(a))]);
    out.push(['TREND_UTAMA (field trendTF)', a.trendEnabled ? { tf: a.trendTF || null, arah: dirTxt(a.trendDir), abovePct: a.trendAbovePct, belowPct: a.trendBelowPct, arah_konfirmasi_TF_lebih_tinggi: dirTxt(a.trendConfDir) } : { aktif: false, catatan: 'trendEnabled=false; gunakan MTF' }]);
    out.push(['ANALISIS_TURUNAN_FIBO_per_TF (dihitung dari mtf + harga saat ini)', mtf.map(t => t.valid ? { tf: t.tf, trend: dirTxt(t.dir) + ' ' + (t.dir < 0 ? t.belowPct : t.abovePct) + '%', buy: fiboAnalysis(a, t, true), sell: fiboAnalysis(a, t, false) } : { tf: t.tf, valid: false }).map(x => clean(x))]);
    out.push(['ANALISIS_TURUNAN_SINYAL_per_TF', sig.length ? sig.map(t => clean(sigAnalysis(a, t))) : 'TIDAK ADA data sig di dokumen akun']);
    out.push(['LEVEL_TERDEKAT_dari_harga', clean(nearLevels(a))]);
    const acc = {}; Object.keys(a).forEach(k => { if (!ACC_SKIP.has(k) && (a[k] == null || typeof a[k] !== 'object')) acc[k] = a[k]; });
    out.push(['AKUN (semua field skalar dari EA)', clean(acc)]);
    out.push(['POSISI_TERBUKA', clean(a.positions || [])]);
    out.push(['ORDER_PENDING', clean(a.pendingOrders || [])]);
    out.push(['EXPOSURE', clean(a.exposure || [])]);
    out.push(['GRUP_FIBO_EA (posisi dikelola EA)', clean((a.fibo || []).slice(0, 12))]);
    out.push(['STATISTIK', clean(safe(() => fx.stats(), a.stats || {}))]);
    out.push(['PNL_HARIAN_14_HARI', clean(safe(() => [...fx.dayMap().entries()].sort((x, y) => x[0] < y[0] ? 1 : -1).slice(0, 14).map(([d, o]) => ({ hari: d, pnl: o.pnl, trades: o.trades, wins: o.wins, losses: o.losses })), []))]);
    out.push(['LOG_SINYAL_TERBARU (20)', clean(safe(() => (window.__SIGLOGS ? window.__SIGLOGS() : []).slice(0, 20), []))]);
    out.push(['TRADE_TERTUTUP_TERBARU (10)', clean((fx.history || []).slice(0, 10))]);
    out.push(['BERITA_KALENDER', clean(safe(() => (fx.news || []).slice(-12), []))]);
    const curve = fx.curve || []; out.push(['EQUITY_CURVE', { jumlah_titik: curve.length, titik_terakhir: clean(curve[curve.length - 1] || null) }]);
    out.push(['MTF_MENTAH (trend AO per TF)', clean(mtf.map(t => ({ tf: t.tf, valid: t.valid, dir: t.dir, above: t.above, below: t.below, n: t.n, abovePct: t.abovePct, belowPct: t.belowPct, ao: t.ao, barTime: t.barTime })))]);
    return { ok: true, out, now };
  }
  function buildContext(){
    const c = collect();
    if (!c.ok) return 'DATA EA/FIRESTORE: BELUM TERSEDIA (dashboard belum menerima dokumen akun / belum ada akun terpilih). Katakan apa adanya.\n';
    let txt = '', total = 0;
    for (const [title, data] of c.out) {
      const sec = '### ' + title + '\n' + (typeof data === 'string' ? data : JSON.stringify(data)) + '\n';
      if (total + sec.length > MAX_CHARS) { txt += '### (dipotong karena batas ukuran: "' + title + '" dan seterusnya tidak disertakan)\n'; break; }
      txt += sec; total += sec.length;
    }
    return txt;
  }
  function buildPrompt(){ return RULES + '\n\n' + KAMUS + '\n\n===== DATA EA/FIRESTORE (dibuat saat pesan dikirim) =====\n' + buildContext() + '===== AKHIR DATA =====\n\nPertanyaan pengguna:'; }
  async function buildPromptFresh(){
    try { const fx = FX(); if (fx && fx.eco) await Promise.race([fx.eco.refreshNow('account'), new Promise(r => setTimeout(r, 4000))]); } catch (e) { /* lanjut dengan data yang ada */ }
    return buildPrompt();
  }
  window.__FXAI = { buildContext, buildPrompt, buildPromptFresh, collect };
})();
