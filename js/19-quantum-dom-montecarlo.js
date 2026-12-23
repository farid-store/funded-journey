
/* ===== Quantum DOM · Mode Monte Carlo (prediksi harga + uji sinyal) =====
   Memakai data yang SUDAH dikumpulkan mesin Quantum DOM tiap pair (candle, ATR, tekanan buyer/seller,
   order book, zona Supply/Demand, likuiditas EQH/EQL) -> simulasi jalur harga -> probabilitas & sinyal. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const ML = !!window.__MLITE;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LSK = 'qmc_';
const LS = (k, d) => { try { const v = localStorage.getItem(LSK + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const SS = (k, v) => { try { localStorage.setItem(LSK + k, JSON.stringify(v)); } catch (e) { } };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- RNG ---------- */
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gauss(rng) { let u = 0; while (u === 0) u = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307179586 * rng()); }
const sessOf = t => { const h = new Date(t).getUTCHours(); return h < 8 ? 0 : h < 13 ? 1 : 2; };
const rhoOf = dt => Math.pow(0.5, dt / (8 * 3600e3)); /* volatilitas kembali ke rata-rata jangka panjang, half-life 8 jam */
const bucketOf = t => { const d = new Date(t); return d.getUTCDay() * 24 + d.getUTCHours(); }; /* jam-dalam-minggu (UTC) */
const volSd = Hmin => clamp(0.18 + 0.10 * Math.log2(1 + Hmin / 30), 0.18, 0.5); /* ketidakpastian rezim volatilitas: makin panjang horizon makin lebar */
const blockLen = H => H >= 6 ? clamp(Math.round(H / 3), 3, 10) : 1; /* block bootstrap: menjaga autokorelasi & klaster volatilitas */
/* pola volatilitas per jam-dalam-minggu dari candle H1 (termasuk pembukaan pasar Senin) */
function buildHow(c) {
  const n = c.length; if (n < 24 * 10) return null; const sA = new Float64Array(168), nA = new Uint16Array(168); let tot = 0, m = 0;
  for (let i = 1; i < n; i++) { const a = Math.abs(Math.log(c[i].c / c[i - 1].c)); if (!(a >= 0)) continue; const b = bucketOf(c[i].t); sA[b] += a; nA[b]++; tot += a; m++; }
  const mean = tot / Math.max(1, m), out = new Float32Array(168);
  for (let b = 0; b < 168; b++) { if (nA[b] < 2 || !(mean > 0)) { out[b] = 1; continue; } const ratio = (sA[b] / nA[b]) / mean, w = nA[b] / (nA[b] + 2); out[b] = clamp(Math.pow(Math.max(ratio, 1e-3), w), 0.15, 8); }
  return out;
}

/* ---------- 1. Olah data -> parameter model ---------- */
function prep(Q, o) {
  const all = Q && Q.c; if (!all || all.length < 80 || !(Q.px > 0)) return null;
  const closed = all.slice(0, -1), ds = []; for (let i = Math.max(1, closed.length - 40); i < closed.length; i++) ds.push(closed[i].t - closed[i - 1].t); ds.sort((a, b) => a - b);
  const dt = ds[ds.length >> 1] || 60000, live = all[all.length - 1], c = closed.slice(-Math.min(closed.length, dt <= 300000 ? 1500 : 1000)), n = c.length, m = n - 1;
  const r = new Float64Array(m), pk = new Float64Array(m);
  for (let i = 1; i < n; i++) { r[i - 1] = Math.log(c[i].c / c[i - 1].c); const hl = Math.log(c[i].h / Math.max(c[i].l, 1e-12)); pk[i - 1] = hl * hl / (4 * Math.LN2); }
  /* volatilitas: EWMA close-to-close + Parkinson (high-low), digabung */
  const lam = 0.94, w0 = Math.min(20, m); let v = 0, u = 0; for (let i = 0; i < w0; i++) { v += r[i] * r[i]; u += pk[i]; } v /= w0; u /= w0;
  const sf = new Float64Array(m), zr = []; let sumR2 = 0, sumPk = 0;
  for (let i = 0; i < m; i++) {
    const s = Math.max(0.6 * Math.sqrt(v), 0.5 * Math.sqrt(v) + 0.5 * Math.sqrt(u)); sf[i] = s;
    if (i >= 20 && s > 0) zr.push(clamp(r[i] / s, -10, 10));
    v = lam * v + (1 - lam) * r[i] * r[i]; u = lam * u + (1 - lam) * pk[i]; sumR2 += r[i] * r[i]; sumPk += pk[i];
  }
  if (zr.length < 40) return null;
  const sig0 = Math.max(0.6 * Math.sqrt(v), 0.5 * Math.sqrt(v) + 0.5 * Math.sqrt(u)) || 1e-5;
  const sLR = Math.sqrt(0.5 * (sumR2 / m + sumPk / m)) || sig0;
  /* residu terstandarisasi (bootstrap): bentuk distribusi asli data (ekor tebal, skew) dipertahankan */
  let mz = 0; zr.forEach(x => mz += x); mz /= zr.length; let vz = 0; zr.forEach(x => vz += (x - mz) * (x - mz)); vz = Math.sqrt(vz / zr.length) || 1;
  const zc = new Float32Array(zr.length); let sk = 0, ku = 0; zr.forEach((x, i) => { const y = (x - mz) / vz; zc[i] = y; sk += y * y * y; ku += y * y * y * y; });
  sk /= zr.length; ku = ku / zr.length - 3;
  /* ATR (14) dan EMA dari candle tertutup */
  const atrA = new Float64Array(n), emaA = new Float64Array(n), emaN = Math.max(5, +Q.emaN || 50), ek = 2 / (emaN + 1); let at = 0, e = c[0].c;
  for (let i = 0; i < n; i++) { const tr = i ? Math.max(c[i].h - c[i].l, Math.abs(c[i].h - c[i - 1].c), Math.abs(c[i].l - c[i - 1].c)) : c[i].h - c[i].l; at = i < 14 ? (at * i + tr) / (i + 1) : (at * 13 + tr) / 14; atrA[i] = at; e = c[i].c * ek + e * (1 - ek); emaA[i] = e; }
  const px = Q.px, atr = Q.atr > 0 ? Q.atr : atrA[n - 1];
  /* bias arah dari data: tekanan buyer/seller (DOM + taker) + tren EMA + momentum */
  const hasStr = !!(Q.str && Number.isFinite(Q.str.buyer));
  let sv = 0, sb = 0; for (let i = Math.max(0, n - 20); i < n; i++) { sv += c[i].v; sb += c[i].tb; } const fi = sv > 0 ? 2 * sb / sv - 1 : 0;
  const press = hasStr ? (Q.str.buyer - 50) / 50 : Math.tanh(6 * fi);
  const ema = Number.isFinite(Q.emaV) ? Q.emaV : emaA[n - 1];
  const trend = Math.tanh((px - ema) / (1.5 * atr));
  const k10 = Math.min(10, m); let ms = 0; for (let i = m - k10; i < m; i++) ms += r[i];
  const mom = Math.tanh(ms / (sig0 * Math.sqrt(k10)) / 1.5);
  const bias = clamp(0.4 * press + 0.3 * trend + 0.3 * mom, -1, 1);
  /* pola volatilitas sesi (Asia/London/NY) dari candle yang terkumpul */
  const sm = [1, 1, 1]; let smOk = false;
  if (dt <= 2 * 3600e3) {
    const sA = [0, 0, 0], nA = [0, 0, 0]; for (let i = 0; i < m; i++) { const s = sessOf(c[i + 1].t); sA[s] += Math.abs(r[i]); nA[s]++; }
    const tot = (sA[0] + sA[1] + sA[2]) / m; if (nA.every(x => x >= 30) && tot > 0) { for (let s = 0; s < 3; s++) sm[s] = clamp(1 + 0.6 * ((sA[s] / nA[s]) / tot - 1), 0.7, 1.5); smOk = true; }
  }
  return { c, n, m, r, sf, zc, sig0, sLR, atr, px, dt, liveT: live.t, bias, comp: { press, trend, mom, fi, hasStr }, sm, smOk, sk, ku, atrA, emaA, tb: c.map(k => k.tb), vv: c.map(k => k.v), buyer: hasStr ? Q.str.buyer : null, ema };
}

/* parameter per langkah (volatilitas + drift) */
function steps(P, o) {
  const H = o.H, sig = new Float32Array(H + 1), mu = new Float32Array(H + 1), now = Date.now(), rho = rhoOf(P.dt);
  const f1 = clamp((P.liveT + P.dt - now) / P.dt, 0.15, 1); /* sisa waktu candle berjalan */
  const k = 0.12 * clamp(o.bias / 100, 0, 1), mu0 = P.bias * k * P.sig0, tau = Math.max(4, H);
  let sessFn = () => 1;
  if (o.sess && o.how && P.dt <= 4 * 3600e3) { const m0 = o.how[bucketOf(P.liveT)] || 1; sessFn = t => clamp((o.how[bucketOf(P.liveT + (t - 1) * P.dt)] || 1) / m0, 0.2, 12); }
  else if (o.sess && P.smOk) { const s0 = P.sm[sessOf(P.liveT)] || 1; sessFn = t => P.sm[sessOf(P.liveT + (t - 1) * P.dt)] / s0; }
  for (let t = 1; t <= H; t++) {
    let sg = Math.sqrt(P.sLR * P.sLR + (P.sig0 * P.sig0 - P.sLR * P.sLR) * Math.pow(rho, t - 1)) * sessFn(t) * o.vol;
    let mm = mu0 * Math.exp(-(t - 1) / tau);
    if (t === 1) { sg *= Math.sqrt(f1); mm *= f1; }
    sig[t] = sg; mu[t] = mm;
  }
  return { sig, mu, f1 };
}

/* zona SnD yang dipakai simulasi (pantul / tembus) */
function simZones(Q, px, atr, H, sig0) {
  const out = [], seen = new Set(), rng = Math.max(3 * atr, 3.2 * sig0 * Math.sqrt(Math.max(H, 1)) * px);
  const add = (z, fromActive) => {
    if (!z || z.broken || !(z.top > z.bot) || seen.has(z.key)) return; seen.add(z.key);
    const D = z.type === 'D', dist = D ? px - z.top : z.bot - px; if (dist <= 0 || dist > rng) return; /* hanya zona yang belum disentuh & masih dalam jangkauan */
    let ph = Number.isFinite(z.hold) ? z.hold / 100 : (z.tier === 'S' ? 0.6 : 0.45) * ((z.nT || 0) >= 2 ? 0.8 : 1);
    out.push({ sup: !D, bot: z.bot, top: z.top, mid: z.mid, ph: clamp(ph, 0.05, 0.95), key: z.key, tier: z.tier, hold: Math.round(ph * 100), dist, score: z.score, active: fromActive });
  };
  (Q.zones || []).forEach(z => add(z, true));
  (Q.all || []).forEach(z => add(z, false));
  out.sort((a, b) => a.dist - b.dist); return out.slice(0, 8);
}

/* ---------- 2. Simulasi ---------- */
function simulate(P, o, zones) {
  const H = o.H, N = o.N, W1 = H + 1, px0 = P.px, st = steps(P, o);
  const mat = new Float32Array(N * W1), hi = new Float32Array(N * W1), lo = new Float32Array(N * W1), pmax = new Float32Array(N), pmin = new Float32Array(N);
  const rng = mulberry32(o.seed >>> 0), zc = P.zc, nz = zc.length, Z = o.zone ? zones : [], zn = Z.length, used = new Uint8Array(zn || 1), lx0 = Math.log(px0), BL = blockLen(H), vs = volSd(H * P.dt / 60000);
  for (let p = 0; p < N; p++) {
    const b = p * W1; mat[b] = px0; hi[b] = px0; lo[b] = px0;
    let x = lx0, prev = px0, mx = px0, mn = px0, bl = 0, bi = 0; const vm = Math.exp(vs * gauss(rng) - vs * vs / 2);
    if (zn) used.fill(0);
    for (let t = 1; t <= H; t++) {
      if (bl <= 0) { bi = (rng() * nz) | 0; bl = BL; } const zz = zc[bi]; if (++bi >= nz) bi = 0; bl--;
      const sg = st.sig[t] * vm; let x1 = x + st.mu[t] + sg * zz, p1 = Math.exp(x1);
      for (let k = 0; k < zn; k++) {
        const z = Z[k];
        if (z.sup) { if (prev < z.bot && p1 >= z.bot) { const thru = p1 > z.top, ph = z.ph * (used[k] ? 0.6 : 1) * (thru ? 0.5 : 1); used[k] = 1; if (rng() < ph) { p1 = z.bot - 0.5 * Math.min(p1 - z.bot, z.top - z.bot); x1 = Math.log(p1); } } }
        else if (prev > z.top && p1 <= z.top) { const thru = p1 < z.bot, ph = z.ph * (used[k] ? 0.6 : 1) * (thru ? 0.5 : 1); used[k] = 1; if (rng() < ph) { p1 = z.top + 0.5 * Math.min(z.top - p1, z.top - z.bot); x1 = Math.log(p1); } }
      }
      /* ekstrem intrabar (jembatan Brownian) agar peluang sentuh level / TP / SL tidak diremehkan */
      const d = x1 - x, s2 = 2 * sg * sg, A = Math.sqrt(d * d - s2 * Math.log(rng() || 1e-12)), B = Math.sqrt(d * d - s2 * Math.log(rng() || 1e-12));
      const h = Math.exp((x + x1 + A) / 2), l = Math.exp((x + x1 - B) / 2);
      mat[b + t] = p1; hi[b + t] = h; lo[b + t] = l; if (h > mx) mx = h; if (l < mn) mn = l; x = x1; prev = p1;
    }
    pmax[p] = mx; pmin[p] = mn;
  }
  const S = { H, N, W1, px0, atr: P.atr, dt: P.dt, t0: P.liveT, mat, hi, lo, pmax, pmin, zones: Z, f1: st.f1, sigPath: st.sig };
  summarize(S); return S;
}
function summarize(S) {
  const { N, H, W1, mat, px0 } = S, tmp = new Float32Array(N), K = ['p02', 'p05', 'p25', 'p50', 'p75', 'p95', 'p98', 'mean', 'pUp']; K.forEach(k => S[k] = new Float32Array(W1));
  const qi = p => Math.min(N - 1, Math.max(0, Math.round(p * (N - 1))));
  for (let t = 0; t <= H; t++) {
    let s = 0, up = 0; for (let p = 0; p < N; p++) { const v = mat[p * W1 + t]; tmp[p] = v; s += v; if (v > px0) up++; }
    tmp.sort(); S.p02[t] = tmp[qi(.02)]; S.p05[t] = tmp[qi(.05)]; S.p25[t] = tmp[qi(.25)]; S.p50[t] = tmp[qi(.5)]; S.p75[t] = tmp[qi(.75)]; S.p95[t] = tmp[qi(.95)]; S.p98[t] = tmp[qi(.98)]; S.mean[t] = s / N; S.pUp[t] = up / N;
    if (t === H) S.term = Float32Array.from(tmp);
  }
}

/* ---------- 3. Uji rencana trade (TP vs SL) di semua jalur ---------- */
function evalPlan(S, side, entry, sl, tp) {
  const { N, H, W1, hi, lo, mat, px0, atr } = S, buy = side === 'BUY', risk = Math.abs(entry - sl), rr = Math.abs(tp - entry) / (risk || 1);
  if (!(risk > 0)) return null;
  const market = Math.abs(entry - px0) <= 0.1 * atr;
  let fill = market ? N : 0, tpC = 0, slC = 0, open = 0, sumR = 0, sumR2 = 0;
  for (let p = 0; p < N; p++) {
    const b = p * W1; let state = market ? 1 : 0, R = 0, done = false;
    for (let t = 1; t <= H; t++) {
      const h = hi[b + t], l = lo[b + t];
      if (state === 0) { const hit = buy ? (entry < px0 ? l <= entry : h >= entry) : (entry > px0 ? h >= entry : l <= entry); if (!hit) continue; state = 1; fill++; }
      const slHit = buy ? l <= sl : h >= sl, tpHit = buy ? h >= tp : l <= tp; /* bila keduanya dalam 1 candle, SL dianggap kena lebih dulu (konservatif) */
      if (slHit) { slC++; R = -1; done = true; break; }
      if (tpHit) { tpC++; R = rr; done = true; break; }
    }
    if (state === 1) { if (!done) { open++; R = (mat[b + H] - entry) * (buy ? 1 : -1) / risk; } sumR += R; sumR2 += R * R; }
  }
  const f = Math.max(1, fill), ev = sumR / f, sd = Math.sqrt(Math.max(0, sumR2 / f - ev * ev));
  return { side, entry, sl, tp, rr, risk, pFill: fill / N, pTP: tpC / f, pSL: slC / f, pOpen: open / f, ev, se: sd / Math.sqrt(f), fill, market };
}
function mcPlans(S, slk, rr) {
  const A = S.atr, px = S.px0, risk = slk * A;
  return ['BUY', 'SELL'].map(side => { const b = side === 'BUY'; return evalPlan(S, side, px, b ? px - risk : px + risk, b ? px + rr * risk : px - rr * risk); }).filter(Boolean);
}
function grade(pl) { if (!pl) return 'N'; if (pl.ev >= 0.25 && pl.pTP >= 0.45 && pl.ev - 2 * pl.se > 0) return 'A'; if (pl.ev >= 0.08 && pl.ev - pl.se > 0) return 'B'; return 'N'; }

function above(S, price) { const a = S.term; let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] <= price) lo = m + 1; else hi = m; } return 1 - lo / a.length; }

/* peluang sentuh level (dihitung dari ekstrem intrabar tiap jalur) */
function sortedExt(S) { if (!S._sx) { S._sx = Float32Array.from(S.pmax).sort(); S._sn = Float32Array.from(S.pmin).sort(); } }
function touch(S, L) {
  sortedExt(S); const up = L > S.px0, a = up ? S._sx : S._sn; let lo = 0, hi = a.length;
  if (up) { while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < L) lo = m + 1; else hi = m; } return (a.length - lo) / a.length; }
  while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] <= L) lo = m + 1; else hi = m; } return lo / a.length;
}
/* harga yang peluang disentuhnya = target (mis. 50%) */
function isoLevel(S, target, up) { sortedExt(S); const N = S.N, a = up ? S._sx : S._sn, i = up ? Math.min(N - 1, Math.floor((1 - target) * N)) : Math.min(N - 1, Math.floor(target * N)); return a[i]; }
/* kurva peluang sentuh kumulatif per candle + median waktu sentuh */
function levelStats(S, L) {
  const { N, H, W1, hi, lo } = S, up = L > S.px0, cnt = new Uint32Array(H + 1);
  for (let p = 0; p < N; p++) { const b = p * W1; for (let t = 1; t <= H; t++) { if (up ? hi[b + t] >= L : lo[b + t] <= L) { cnt[t]++; break; } } }
  const cum = new Float32Array(H + 1); let s = 0; for (let t = 1; t <= H; t++) { s += cnt[t]; cum[t] = s / N; }
  const pH = cum[H]; let tMed = null; if (pH > 0) for (let t = 1; t <= H; t++) if (cum[t] >= pH / 2) { tMed = t; break; }
  const q = k => cum[Math.max(1, Math.min(H, Math.ceil(H * k)))], ab = above(S, L);
  return { pt: pH, p1: q(0.25), p2: q(0.5), tMed, pClose: up ? ab : 1 - ab };
}

/* ---------- 4. Uji historis walk-forward (kalibrasi model pada data yang sama) ---------- */
function calibrate(P, H) {
  const { m, sf, r, zc, sLR, c, atrA, emaA, tb, vv } = P, rng = mulberry32(20260101 + H), NP = ML ? 150 : 250, step = Math.max(2, Math.round(H / 6)), sims = new Float32Array(NP), sg = new Float64Array(H), rho = rhoOf(P.dt), BL = blockLen(H), vs = volSd(H * P.dt / 60000);
  let n = 0, c50 = 0, c90 = 0, dn = 0, dh = 0, ups = 0;
  for (let i0 = 60; i0 + H <= m && n < 220; i0 += step) {
    let real = 0; for (let k = 0; k < H; k++) real += r[i0 + k];
    const poolN = Math.max(30, Math.min(zc.length, i0 - 20)), s0 = sf[i0];
    for (let t = 0; t < H; t++) sg[t] = Math.sqrt(sLR * sLR + (s0 * s0 - sLR * sLR) * Math.pow(rho, t));
    for (let p = 0; p < NP; p++) { const vm = Math.exp(vs * gauss(rng) - vs * vs / 2); let s = 0, bl = 0, bi = 0; for (let t = 0; t < H; t++) { if (bl <= 0) { bi = (rng() * poolN) | 0; bl = BL; } s += sg[t] * vm * zc[bi]; if (++bi >= poolN) bi = 0; bl--; } sims[p] = s; }
    sims.sort(); const q = pp => sims[Math.min(NP - 1, Math.round(pp * (NP - 1)))];
    n++; if (real >= q(.25) && real <= q(.75)) c50++; if (real >= q(.05) && real <= q(.95)) c90++; if (real > 0) ups++;
    /* arah: bias yang tersedia di masa lalu (taker candle + tren EMA + momentum) */
    let sv = 0, sb = 0; for (let j = Math.max(0, i0 - 19); j <= i0; j++) { sv += vv[j]; sb += tb[j]; }
    const fi = sv > 0 ? 2 * sb / sv - 1 : 0, trend = Math.tanh((c[i0].c - emaA[i0]) / (1.5 * Math.max(atrA[i0], 1e-9)));
    let ms = 0; for (let j = Math.max(0, i0 - 10); j < i0; j++) ms += r[j]; const mom = Math.tanh(ms / (Math.max(s0, 1e-9) * Math.sqrt(10)) / 1.5), b = 0.4 * Math.tanh(6 * fi) + 0.3 * trend + 0.3 * mom;
    if (Math.abs(b) >= 0.35) { dn++; if ((b > 0) === (real > 0)) dh++; }
  }
  return n >= 12 ? { n, c50: c50 / n, c90: c90 / n, dn, dir: dn ? dh / dn : null, base: ups / n } : null;
}


/* ---------- 5. Pemindai multi-horizon (peluang gerak N pips dalam beberapa jam) ---------- */
function simulateScan(P, o, cps) {
  const H = o.H, N = o.N, px0 = P.px, st = steps(P, o), rng = mulberry32(o.seed >>> 0), zc = P.zc, nz = zc.length, BL = blockLen(H), vs = volSd(H * P.dt / 60000), K = cps.length;
  const mx = cps.map(() => new Float32Array(N)), mn = cps.map(() => new Float32Array(N)), lx0 = Math.log(px0);
  for (let p = 0; p < N; p++) {
    let x = lx0, rmax = px0, rmin = px0, bl = 0, bi = 0, ci = 0; const vm = Math.exp(vs * gauss(rng) - vs * vs / 2);
    for (let t = 1; t <= H; t++) {
      if (bl <= 0) { bi = (rng() * nz) | 0; bl = BL; } const zz = zc[bi]; if (++bi >= nz) bi = 0; bl--;
      const sg = st.sig[t] * vm, x1 = x + st.mu[t] + sg * zz, d = x1 - x, s2 = 2 * sg * sg, A = Math.sqrt(d * d - s2 * Math.log(rng() || 1e-12)), B = Math.sqrt(d * d - s2 * Math.log(rng() || 1e-12));
      const h = Math.exp((x + x1 + A) / 2), l = Math.exp((x + x1 - B) / 2); if (h > rmax) rmax = h; if (l < rmin) rmin = l; x = x1;
      while (ci < K && cps[ci] === t) { mx[ci][p] = rmax; mn[ci][p] = rmin; ci++; }
    }
  }
  return { N, H, px0, cps, mx, mn, dt: P.dt, atr: P.atr, sig0: P.sig0, f1: st.f1 };
}
/* peluang menyentuh +T / -T / salah satu, per checkpoint (T dalam satuan harga) */
function scanProb(Sc, T) {
  const K = Sc.cps.length, up = new Float64Array(K), dn = new Float64Array(K), an = new Float64Array(K), U = Sc.px0 + T, D = Sc.px0 - T, N = Sc.N;
  for (let c = 0; c < K; c++) { const a = Sc.mx[c], b = Sc.mn[c]; let u = 0, d = 0, e = 0; for (let p = 0; p < N; p++) { const x = a[p] >= U, y = b[p] <= D; if (x) u++; if (y) d++; if (x || y) e++; } up[c] = u / N; dn[c] = d / N; an[c] = e / N; }
  return { up, dn, any: an };
}
/* uji historis walk-forward: peluang yang diprediksi model vs frekuensi nyata pada candle yang sama */
function backtestScan(P, o, cps, Ts) {
  const { c, m, sf, zc, sLR, dt } = P, H = o.H, K = cps.length, nT = Ts.length, NP = ML ? 120 : 200, rng = mulberry32(777 + H), BL = blockLen(H), vs = volSd(H * dt / 60000), rho = rhoOf(dt), how = o.sess ? o.how : null;
  const mk = () => Ts.map(() => new Float64Array(K)), pr = { up: mk(), dn: mk(), any: mk() }, ob = { up: mk(), dn: mk(), any: mk() };
  const mxA = cps.map(() => new Float32Array(NP)), mnA = cps.map(() => new Float32Array(NP)), sg = new Float64Array(H + 1), rmx = new Float64Array(H + 1), rmn = new Float64Array(H + 1);
  let n = 0; const stepO = Math.max(2, Math.round(H / 8));
  for (let i0 = 60; i0 + H <= m; i0 += stepO) {
    const px0 = c[i0].c, poolN = Math.max(30, Math.min(zc.length, i0 - 20)), s0 = sf[i0], m0 = how ? (how[bucketOf(c[i0].t + dt)] || 1) : 1;
    for (let t = 1; t <= H; t++) sg[t] = Math.sqrt(sLR * sLR + (s0 * s0 - sLR * sLR) * Math.pow(rho, t - 1)) * (how ? clamp((how[bucketOf(c[i0].t + t * dt)] || 1) / m0, 0.2, 12) : 1) * o.vol;
    for (let p = 0; p < NP; p++) {
      let x = 0, rmax = 0, rmin = 0, bl = 0, bi = 0, ci = 0; const vm = Math.exp(vs * gauss(rng) - vs * vs / 2);
      for (let t = 1; t <= H; t++) {
        if (bl <= 0) { bi = (rng() * poolN) | 0; bl = BL; } const zz = zc[bi]; if (++bi >= poolN) bi = 0; bl--;
        const s = sg[t] * vm, x1 = x + s * zz, d = x1 - x, s2 = 2 * s * s, A = Math.sqrt(d * d - s2 * Math.log(rng() || 1e-12)), B = Math.sqrt(d * d - s2 * Math.log(rng() || 1e-12));
        const h = (x + x1 + A) / 2, l = (x + x1 - B) / 2; if (h > rmax) rmax = h; if (l < rmin) rmin = l; x = x1;
        while (ci < K && cps[ci] === t) { mxA[ci][p] = Math.exp(rmax) * px0; mnA[ci][p] = Math.exp(rmin) * px0; ci++; }
      }
    }
    let hmax = -Infinity, lmin = Infinity; rmx[0] = rmn[0] = 0; for (let t = 1; t <= H; t++) { if (c[i0 + t].h > hmax) hmax = c[i0 + t].h; if (c[i0 + t].l < lmin) lmin = c[i0 + t].l; rmx[t] = hmax - px0; rmn[t] = px0 - lmin; }
    for (let ti = 0; ti < nT; ti++) { const T = Ts[ti]; for (let k = 0; k < K; k++) { let u = 0, d = 0, e = 0; const a = mxA[k], b = mnA[k], U = px0 + T, D = px0 - T; for (let p = 0; p < NP; p++) { const x = a[p] >= U, y = b[p] <= D; if (x) u++; if (y) d++; if (x || y) e++; }
      pr.up[ti][k] += u / NP; pr.dn[ti][k] += d / NP; pr.any[ti][k] += e / NP; const ru = rmx[cps[k]] >= T, rd = rmn[cps[k]] >= T; ob.up[ti][k] += ru ? 1 : 0; ob.dn[ti][k] += rd ? 1 : 0; ob.any[ti][k] += ru || rd ? 1 : 0; } }
    n++;
  }
  if (n < 12) return null; const norm = o2 => o2.map(a => Array.from(a, v => v / n));
  return { n, pr: { up: norm(pr.up), dn: norm(pr.dn), any: norm(pr.any) }, ob: { up: norm(ob.up), dn: norm(ob.dn), any: norm(ob.any) } };
}

const CORE = { prep, steps, simZones, simulate, summarize, evalPlan, mcPlans, grade, touch, isoLevel, levelStats, above, calibrate, mulberry32, buildHow, simulateScan, scanProb, backtestScan, bucketOf, rhoOf, volSd, blockLen };
window.__QMC_CORE = CORE;

/* ======================== UI ======================== */
const BAR = $('qmcBar'), PANEL = $('qmcPanel'), VIEW = $('view-qdom');
if (!BAR || !PANEL || !VIEW) return;

const DEF = { mode: 'classic', pair: 'gold', H: 24, N: ML ? 1000 : 2000, bias: 50, vol: 1, zone: true, sess: true, paths: false, slk: 1.2, rr: 1.5, hist: 60, rp: 'touch', planMode: 'hide', cpE: 0, cpS: 0, cpT: 0, lvIso: true, lvZone: true, lvLiq: true, lvGrid: false, lvKey: false, lvCustom: true, grid: '0.5,1,2', trkAuto: true, trf: 'pair', autoCal: true, pip: 0.1, scanT: '50,100,200,300,500', scanP: '0.25,0.5,1,2', scanN: '25,50,100,150,200', ptSize: 1, nasK: 0, scDir: false, view: 'simple', dpath: true, lock: true, minTgt: 50 };
const C = {}; Object.keys(DEF).forEach(k => { C[k] = LS(k, DEF[k]); });
const OK = { N: [500, 1000, 2000, 5000], hist: [40, 60, 100] };
if (C.mode !== 'mc') C.mode = 'classic'; if (C.pair !== 'nas') C.pair = 'gold';
Object.keys(OK).forEach(k => { C[k] = +C[k]; if (!OK[k].includes(C[k])) C[k] = DEF[k]; });
C.H = Math.round(+C.H); if (!(C.H >= 2 && C.H <= 480)) C.H = DEF.H;
if (!['touch', 'final', 'off'].includes(C.rp)) C.rp = 'touch'; if (!['hide', 'auto', 'custom'].includes(C.planMode)) C.planMode = 'hide'; if (C.trf !== 'all') C.trf = 'pair';
C.bias = clamp(+C.bias || 0, 0, 100); C.vol = clamp(+C.vol || 1, 0.6, 1.6); C.slk = clamp(+C.slk || 1.2, 0.4, 4); C.rr = clamp(+C.rr || 1.5, 0.8, 5);
['cpE', 'cpS', 'cpT'].forEach(k => { C[k] = +C[k] > 0 ? +C[k] : 0; }); ['paths', 'lvIso', 'lvZone', 'lvLiq', 'lvGrid', 'lvKey', 'lvCustom', 'trkAuto', 'zone', 'sess'].forEach(k => { C[k] = !!C[k]; }); C.grid = String(C.grid || DEF.grid); C.autoCal = C.autoCal !== false; C.scDir = !!C.scDir; C.pip = +C.pip > 0 ? clamp(+C.pip, 0.001, 10) : 0.1; C.scanT = String(C.scanT || DEF.scanT); C.scanP = String(C.scanP || DEF.scanP); C.scanN = String(C.scanN || DEF.scanN); C.ptSize = +C.ptSize > 0 ? clamp(+C.ptSize, 0.001, 1000) : 1; C.nasK = +C.nasK > 0 ? +C.nasK : 0; if (C.view !== 'pro') C.view = 'simple'; C.dpath = C.dpath !== false; C.lock = C.lock !== false; C.minTgt = +C.minTgt > 0 ? clamp(+C.minTgt, 1, 5000) : 50;
const save = () => Object.keys(DEF).forEach(k => SS(k, C[k]));
if (LS('ver', 1) < 2) { C.bias = 25; SS('ver', 2); SS('bias', 25); } /* v2: bobot bias arah diturunkan (uji tracker: tebakan arah belum terbukti) */
const PM = () => C.view === 'simple' ? 'hide' : C.planMode;
let CU = LS('custom', {}); if (!CU || typeof CU !== 'object' || Array.isArray(CU)) CU = {}; const saveCU = () => SS('custom', CU);
const TR = { snaps: LS('track', []) }; if (!Array.isArray(TR.snaps)) TR.snaps = []; TR.snaps = TR.snaps.filter(s => s && Array.isArray(s.L) && s.t0 && s.H && s.dt); const saveTR = () => SS('track', TR.snaps);
const KN = ['iso', 'zone', 'liq', 'grid', 'key', 'custom', 'plan'], KL = { iso: 'Level peluang', zone: 'Zona SnD', liq: 'Likuiditas', grid: 'Grid ATR', key: 'High/Low', custom: 'Kustom', plan: 'Rencana' };

const ST = { tgt: null, tgtKey: '', cyc: null, lastRes: null, dpPrev: null, dirSt: null, pe: {}, frozen: null, dp: null, ac: null, api: null, sim: null, P: null, plans: [], cplan: null, cerr: '', cls: null, lv: [], lvExtra: [], cal: null, calKey: '', key: '', lastCalc: 0, seedBump: 0, hover: null, dirty: true, msg: '', hl: null, pick: false, geom: null };
const isGold = s => /^(XAU|PAXG)/.test(s || ''), isNas = s => /^(QQQ|NAS|NDX|US100|NQ)/i.test(s || '');
function instFor(pair) { const L = window.__QDI || []; return L.find(a => pair === 'gold' ? isGold(a.Q.sym) : isNas(a.Q.sym)) || L[pair === 'gold' ? 0 : 1] || L[0] || null; }
const active = () => VIEW.classList.contains('active') && !document.hidden && C.mode === 'mc';
const decOf = v => v >= 100 ? 2 : v >= 1 ? 4 : 6;
function DK(sym) { return isNas(sym) && C.nasK > 0 ? C.nasK : 1; } /* faktor konversi harga QQQ -> NAS100 (1 = tanpa konversi) */
const f2 = v => { const q = ST.api && ST.api.Q, k = q ? DK(q.sym) : 1; return Number.isFinite(v) ? (v * k).toFixed(k !== 1 ? 1 : (q && q.dec != null ? q.dec : 2)) : '—'; };
const fp = (v, ref) => Number.isFinite(v) ? v.toFixed(decOf(ref || v)) : '—';
const sgn = (v, d = 2) => (v >= 0 ? '+' : '') + v.toFixed(d);
const pc = (v, d = 0) => (v * 100).toFixed(d) + '%';
const hhmm = t => new Date(t).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':');
const dtm = t => new Date(t).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).replace(/\./g, ':');
const durTxt = ms => { const m = Math.round(ms / 60000); return m < 90 ? m + ' mnt' : m < 2880 ? (m / 60).toFixed(m % 60 ? 1 : 0) + ' jam' : (m / 1440).toFixed(1) + ' hari'; };
const setH = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };

/* ---------- kerangka panel ---------- */
PANEL.innerHTML = `
<section class="card qmc-head">
  <div class="qmc-hrow">
    <div class="qmc-id"><b id="qmcSym">—</b><span class="qmc-tag" id="qmcTfTag">—</span><em id="qmcPx">—</em><span class="qmc-live wait" id="qmcLive">◌ Memuat…</span><span class="qmc-wk" id="qmcWk" hidden></span></div>
    <div class="qmc-ctls">
      <div class="qd-seg sm" id="qmcView" role="group" aria-label="Tampilan"><button type="button" data-v="simple" title="Ringkas &amp; mudah dipahami">🧭 Sederhana</button><button type="button" data-v="pro" title="Semua alat &amp; pengaturan">🛠 Lengkap</button></div>
      <div class="qd-seg" id="qmcTf" role="group" aria-label="Timeframe"><button data-v="1m">1m</button><button data-v="5m">5m</button><button data-v="15m">15m</button><button data-v="1h">1h</button><button data-v="4h">4h</button></div>
      <label class="qmc-fld"><span>Horizon</span><select id="qmcH" class="xin"><option value="12">12 candle</option><option value="24">24 candle</option><option value="48">48 candle</option><option value="96">96 candle</option><option value="240">240 candle</option><option value="480">480 candle</option></select></label>
      <div class="qd-seg sm qmc-hm" id="qmcHm" role="group" aria-label="Horizon dalam menit" title="Horizon prediksi dalam menit"><button type="button" data-m="10">10m</button><button type="button" data-m="15">15m</button><button type="button" data-m="30">30m</button><button type="button" data-m="45">45m</button><button type="button" data-m="60">60m</button></div>
      <div class="qd-seg sm" id="qmcLm" role="group" aria-label="Mode prediksi"><button type="button" data-v="lock" title="Prediksi dikunci selama satu horizon penuh, lalu dihitung ulang untuk siklus berikutnya">🔒 Kunci per siklus</button><button type="button" data-v="live" title="Dihitung ulang tiap 5 detik mengikuti data terbaru (berubah-ubah)">⚡ Live</button></div>
      <button type="button" class="btn ghost qmc-ib" id="qmcRe" title="Acak ulang jalur simulasi (seed baru)">🎲 Simulasi ulang</button>
      <button type="button" class="btn ghost qmc-ib qmc-pro" id="qmcSetBtn" aria-expanded="false">⚙ Pengaturan</button>
    </div>
  </div>
  <div class="qmc-cyc" id="qmcCyc" hidden>
    <div class="qmc-cyc-t" id="qmcCycT"></div>
    <div class="qmc-cbar"><i id="qmcCycF" style="--w:0%"></i></div>
    <div class="qmc-cyc-r" id="qmcCycR"></div>
  </div>
  <div class="qmc-nas" id="qmcNas" hidden>
    <span class="qmc-nasT"><b>QQQ ≠ NAS100.</b> Mesin ini membaca harga ETF QQQ. Masukkan harga NAS100 di MT5 Anda sekarang agar semua harga &amp; poin tampil dalam NAS100.</span>
    <input id="qmcNasIn" class="xin" type="text" inputmode="decimal" placeholder="mis. 29760" autocomplete="off">
    <button type="button" class="btn ghost qmc-ib" id="qmcNasSet">Samakan</button>
    <button type="button" class="btn ghost qmc-ib" id="qmcNasOff">Pakai harga QQQ</button>
    <span class="qmc-sdim" id="qmcNasSt"></span>
  </div>
  <div class="qmc-drawer qmc-pro" id="qmcDr" hidden>
    <label class="qmc-dr"><span>Jumlah simulasi</span><select id="qmcN" class="xin"><option value="500">500</option><option value="1000">1.000</option><option value="2000">2.000</option><option value="5000">5.000 (berat)</option></select></label>
    <label class="qmc-dr"><span>Bobot bias data <b id="qmcBiasL"></b></span><input id="qmcBias" type="range" min="0" max="100" step="5"></label>
    <label class="qmc-dr"><span>Skala volatilitas <b id="qmcVolL"></b></span><input id="qmcVol" type="range" min="0.6" max="1.6" step="0.05"></label>
    <label class="qmc-dr"><span>Panel kanan chart</span><select id="qmcRp" class="xin"><option value="touch">Profil peluang sentuh</option><option value="final">Sebaran harga akhir</option><option value="off">Mati</option></select></label>
    <label class="qmc-dr"><span>Candle riwayat di chart</span><select id="qmcHist" class="xin"><option value="40">40</option><option value="60">60</option><option value="100">100</option></select></label>
    <label class="qmc-dr"><span>SL rencana otomatis (× ATR)</span><input id="qmcSlk" class="xin" type="number" min="0.4" max="4" step="0.1"></label>
    <label class="qmc-dr"><span>RR rencana otomatis</span><input id="qmcRr" class="xin" type="number" min="0.8" max="5" step="0.1"></label>
    <label class="qmc-dr qmc-ck"><span>Zona SnD menahan / ditembus</span><input id="qmcZone" type="checkbox"></label>
    <label class="qmc-dr qmc-ck"><span>Pola volatilitas sesi</span><input id="qmcSess" type="checkbox"></label>
    <label class="qmc-dr qmc-ck"><span>Gambar jalur sampel</span><input id="qmcPaths" type="checkbox"></label>
    <label class="qmc-dr qmc-ck"><span>Garis ekspektasi searah (kurva)</span><input id="qmcDp" type="checkbox"></label>
    <label class="qmc-dr"><span>Ukuran 1 pip emas (USD)</span><input id="qmcPip" class="xin" type="number" min="0.001" max="10" step="0.01"></label>
    <label class="qmc-dr"><span>Ukuran 1 poin Nasdaq/indeks</span><input id="qmcPt" class="xin" type="number" min="0.001" max="1000" step="0.1"></label>
    <label class="qmc-dr qmc-ck"><span>Kalibrasi otomatis dari riwayat</span><input id="qmcAC" type="checkbox"></label>
    <div class="qmc-dr qmc-dfoot"><button type="button" class="btn ghost" id="qmcReset">Reset default</button></div>
  </div>
</section>
<section class="card qmc-sum" id="qmcSumCard">
  <div class="qmc-sm-top">
    <div class="qmc-sm-lh" id="qmcSumTop"></div>
    <div class="qmc-meter" id="qmcMeter" data-lv="lo">
      <div class="qmc-mt"><span id="qmcMtK">Keyakinan arah</span><div class="qmc-mv"><b id="qmcMtP">—</b><em id="qmcMtW"></em></div></div>
      <div class="qmc-mbar" title="Indeks gabungan: simulasi Monte Carlo + perilaku zona (respect/break) + rapor tebakan"><i id="qmcMtF" style="--w:0%"></i><u></u><u></u></div>
      <div class="qmc-mparts" id="qmcMtParts"></div>
    </div>
  </div>
  <div class="qmc-rx" id="qmcRx"></div>
  <div class="qmc-minrow"><span>🎯 Target minimal</span><input id="qmcMinIn" class="xin" type="number" min="1" max="5000" step="5"><span id="qmcMinU">pip</span><small>prop firm: profit kecil / durasi sangat singkat berisiko kena aturan tick-scalp — sesuaikan dengan aturan Anda</small></div>
  <div id="qmcSum"></div>
  <div class="qmc-far" id="qmcFarW">
    <div class="qmc-sm-t2">🎯 Peluang gerak jauh <small id="qmcFarS">peluang menyentuh ±target dari harga prediksi</small></div>
    <label class="qmc-farc"><span id="qmcFarL">Target (pip, pisah koma)</span><input id="qmcFarIn" class="xin" type="text" inputmode="decimal" autocomplete="off"></label>
    <div id="qmcFarB"></div>
  </div>
</section>
<div class="qmc-kpis qmc-pro" id="qmcK"></div>
<section class="card qmc-chartcard">
  <div class="qmc-box" id="qmcBox"><canvas id="qmcCv" aria-label="Chart peluang sentuh level Monte Carlo"></canvas></div>
  <div class="qmc-legend"><span><i class="lg fan90"></i>Rentang 90%</span><span><i class="lg fan50"></i>Rentang 50%</span><span><i class="lg med"></i>Median</span><span><i class="lg mean"></i>Rata-rata</span><span><i class="lg dem"></i>Demand</span><span><i class="lg sup"></i>Supply</span><span>Garis level = <b>% peluang tersentuh</b> dalam horizon</span></div>
</section>
<section class="card qmc-c qmc-wide qmc-pro" id="qmcScanCard">
  <div class="qmc-h">🔭 Pemindai peluang pips/poin <small id="qmcScSub">multi-horizon · M15 &amp; H1 sendiri, tidak tergantung TF chart</small></div>
  <div class="qmc-trctl">
    <label class="qmc-dr qmc-scin"><span id="qmcScTL">Target (pip)</span><input id="qmcScT" class="xin" type="text" inputmode="decimal" autocomplete="off"></label>
    <button type="button" class="qmc-tg" id="qmcScDir" title="Tampilkan peluang naik &amp; turun terpisah">↕ Detail arah</button>
    <button type="button" class="btn ghost qmc-ib" id="qmcScRe">↻ Muat ulang data</button>
  </div>
  <div id="qmcSc" class="qmc-sc qmc-sc-sc"></div>
</section>
<details class="card qmc-lvctl qmc-pro" id="qmcLvCtl" open>
  <summary>🎚 Level &amp; rencana yang digambar <small>tujuan utama: peluang harga menyentuh level</small></summary>
  <div class="qmc-lvbody">
    <div class="qmc-lvt">Level yang dihitung</div>
    <div class="qmc-tgs" id="qmcTgs">
      <button type="button" class="qmc-tg" data-k="lvIso" title="Harga yang peluang disentuhnya tepat 75%, 50%, 25%, 10% (atas &amp; bawah)">🎯 Level peluang 75/50/25/10%</button>
      <button type="button" class="qmc-tg" data-k="lvZone" title="Tepi dekat &amp; jauh zona Supply/Demand aktif">▦ Zona SnD</button>
      <button type="button" class="qmc-tg" data-k="lvLiq" title="Likuiditas terbuka (BSL/SSL, EQH/EQL)">💧 Likuiditas</button>
      <button type="button" class="qmc-tg" data-k="lvKey" title="High / Low dari candle riwayat yang tampil">⇅ High/Low riwayat</button>
      <button type="button" class="qmc-tg" data-k="lvGrid" title="Level pada kelipatan ATR dari harga sekarang">≡ Grid ATR</button>
      <button type="button" class="qmc-tg" data-k="lvCustom" title="Level buatan Anda">📍 Level kustom</button>
    </div>
    <div class="qmc-lvrow">
      <label class="qmc-dr"><span>Grid ATR (kelipatan, pisah koma)</span><input id="qmcGrid" class="xin" type="text" placeholder="0.5,1,2" autocomplete="off"></label>
    </div>
    <div class="qmc-lvt">Tambah level kustom</div>
    <div class="qmc-lvrow qmc-add">
      <input id="qmcLvIn" class="xin" type="text" inputmode="decimal" placeholder="harga, -60, +0.3% atau +60p (pip/poin)" autocomplete="off">
      <input id="qmcLvLb" class="xin" type="text" placeholder="label (opsional)" autocomplete="off">
      <button type="button" class="btn ghost qmc-ib" id="qmcLvAdd">＋ Tambah</button>
      <button type="button" class="btn ghost qmc-ib" id="qmcPick" title="Aktifkan lalu klik/tap di chart untuk menaruh level di harga itu">📍 Klik chart</button>
      <button type="button" class="btn ghost qmc-ib" id="qmcLvClr">Hapus semua</button>
    </div>
    <div class="qmc-cust" id="qmcCust"></div>
    <div class="qmc-note2" id="qmcLvMsg"></div>
    <div class="qmc-lvt">Rencana entry / SL / TP</div>
    <div class="qmc-lvrow">
      <div class="qd-seg" id="qmcPm" role="group" aria-label="Mode rencana"><button type="button" data-v="hide">Sembunyikan</button><button type="button" data-v="auto">Otomatis (ATR)</button><button type="button" data-v="custom">Custom</button></div>
    </div>
    <div class="qmc-lvrow qmc-cpf" id="qmcCpf" hidden>
      <label class="qmc-dr"><span>Entry (kosong = harga pasar)</span><input id="qmcCpE" class="xin" type="text" inputmode="decimal" autocomplete="off"></label>
      <label class="qmc-dr"><span>Stop loss</span><input id="qmcCpS" class="xin" type="text" inputmode="decimal" autocomplete="off"></label>
      <label class="qmc-dr"><span>Take profit</span><input id="qmcCpT" class="xin" type="text" inputmode="decimal" autocomplete="off"></label>
    </div>
  </div>
</details>
<section class="card qmc-c qmc-wide qmc-pro"><div class="qmc-h">🧲 Peluang harga menyentuh level <small id="qmcLvSub"></small></div><div id="qmcLv" class="qmc-sc qmc-sc-lv"></div></section>
<div class="qmc-cols qmc-pro">
  <section class="card qmc-c"><div class="qmc-h">🎯 Arah &amp; rencana</div><div id="qmcSig" class="qmc-sc"></div></section>
  <section class="card qmc-c"><div class="qmc-h">📍 Ekspektasi harga berikutnya</div><div id="qmcExp" class="qmc-sc"></div></section>
  <section class="card qmc-c qmc-wide"><div class="qmc-h">🧪 Data yang diolah &amp; uji historis</div><div id="qmcData" class="qmc-sc"></div></section>
</div>
<section class="card qmc-c qmc-wide qmc-pro">
  <div class="qmc-h">✅ Akurasi live · Before / After <small id="qmcTrN"></small></div>
  <div class="qmc-trctl">
    <label class="qmc-ck2"><input id="qmcTrAuto" type="checkbox"> Catat otomatis tiap beberapa candle</label>
    <div class="qd-seg sm" id="qmcTrF" role="group" aria-label="Cakupan"><button type="button" data-v="pair">Pair ini</button><button type="button" data-v="all">Semua pair</button></div>
    <button type="button" class="btn ghost qmc-ib" id="qmcTrNow">📌 Catat sekarang</button>
    <button type="button" class="btn ghost qmc-ib" id="qmcTrExp">⬇ Ekspor</button>
    <button type="button" class="btn ghost qmc-ib" id="qmcTrClr">🗑 Hapus riwayat</button>
  </div>
  <div id="qmcTr" class="qmc-sc qmc-sc-tr"></div>
</section>
<details class="card qmc-how qmc-pro"><summary>Cara kerja &amp; cara membaca</summary><div>
<p><b>Tujuan.</b> Mode ini menjawab satu pertanyaan: <i>berapa peluang harga menyentuh level X dalam N candle ke depan?</i> Setiap garis di chart diberi persentase peluang tersentuh (termasuk wick). Entry/SL/TP hanya opsional.</p>
<p><b>Sumber data.</b> Candle Binance (OHLC, volume, taker buy), ATR, tekanan buyer/seller (order book + arus taker), zona Supply/Demand beserta peluang tahan, dan likuiditas EQH/EQL dari mesin Quantum DOM pair yang dipilih.</p>
<p><b>Model.</b> Volatilitas dari EWMA return + estimator high-low, kembali ke rata-rata jangka panjang. Kejutan harga di-<i>bootstrap</i> dari residu historis pair itu (ekor tebal ikut). Drift kecil dari bias data (tekanan 40%, tren EMA 30%, momentum 30%) yang meluruh. Zona SnD bisa memantulkan atau ditembus jalur sesuai peluang tahannya. Ekstrem intrabar disimulasikan agar peluang sentuh tidak diremehkan.</p>
<p><b>Membaca peluang.</b> <b>Sentuh +¼H / +½H / +H</b> = peluang tersentuh dalam seperempat, setengah, dan seluruh horizon. <b>Median waktu</b> = kapan biasanya tersentuh bila memang tersentuh. <b>Close lewat</b> = peluang harga <i>ditutup</i> melewati level di akhir horizon (lebih sulit daripada sekadar sentuh). Profil di kanan chart = peluang sentuh untuk setiap harga. Arahkan kursor ke chart untuk melihat peluang di harga mana pun; aktifkan <b>📍 Klik chart</b> untuk menyimpan level di harga itu.</p>
<p><b>Level peluang.</b> 🎯 memberi harga yang tepat berpeluang 75%, 50%, 25%, 10% disentuh — cara tercepat melihat "sejauh apa harga realistis bergerak".</p>
<p><b>Before / After.</b> Tiap prediksi (level + pita harga) dicatat, lalu dinilai otomatis begitu horizonnya lewat memakai candle nyata. Tabel kalibrasi membandingkan peluang yang diprediksi dengan frekuensi nyata. Prediksi yang dicatat saling tumpang-tindih, jadi n efektifnya lebih kecil dari yang tertulis.</p></div></details>
<div class="note qmc-note">Simulasi probabilistik berbasis data historis &amp; order flow — bukan kepastian arah dan bukan rekomendasi. Probabilitas hanya sebaik data dan asumsinya (rezim volatilitas bisa berubah mendadak, berita high-impact tidak dimodelkan). Selalu pasang SL.</div>`;

const q = id => PANEL.querySelector('#' + id);

/* ---------- kontrol ---------- */
function syncControls() {
  { const sel = q('qmcH'); if (![...sel.options].some(o => +o.value === C.H)) { const o = document.createElement('option'); o.value = String(C.H); o.textContent = C.H + ' candle'; sel.appendChild(o); } sel.value = String(C.H); q('qmcDp').checked = !!C.dpath; }
  q('qmcN').value = String(C.N); q('qmcBias').value = C.bias; q('qmcVol').value = C.vol; q('qmcSlk').value = C.slk; q('qmcRr').value = C.rr; q('qmcHist').value = String(C.hist); q('qmcRp').value = C.rp;
  q('qmcZone').checked = !!C.zone; q('qmcSess').checked = !!C.sess; q('qmcPaths').checked = !!C.paths; q('qmcTrAuto').checked = !!C.trkAuto;
  q('qmcBiasL').textContent = C.bias + '%'; q('qmcVolL').textContent = '×' + (+C.vol).toFixed(2);
  BAR.querySelectorAll('#qmcMode button').forEach(b => b.classList.toggle('on', b.dataset.v === C.mode));
  BAR.querySelectorAll('#qmcPair button').forEach(b => b.classList.toggle('on', b.dataset.v === C.pair));
  q('qmcTgs').querySelectorAll('button').forEach(b => b.classList.toggle('on', !!C[b.dataset.k]));
  q('qmcPm').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === C.planMode));
  PANEL.dataset.view = C.view; q('qmcLm').querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.v === 'lock') === C.lock)); q('qmcView').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === C.view));
  q('qmcTrF').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === C.trf));
  q('qmcCpf').hidden = PM() !== 'custom'; q('qmcPick').classList.toggle('on', ST.pick);
  const set = (id, v) => { const e = q(id); if (e && document.activeElement !== e) e.value = v > 0 ? String(v) : ''; }; set('qmcCpE', C.cpE); set('qmcCpS', C.cpS); set('qmcCpT', C.cpT);
  const gi = q('qmcGrid'); if (document.activeElement !== gi) gi.value = C.grid;
  const pi = q('qmcPip'); if (document.activeElement !== pi) pi.value = C.pip; const pt = q('qmcPt'); if (pt && document.activeElement !== pt) pt.value = C.ptSize; q('qmcAC').checked = !!C.autoCal; q('qmcScDir').classList.toggle('on', !!C.scDir);
  const st = q('qmcScT'), tv = ST.api && !isGold(ST.api.Q.sym) ? C.scanN : C.scanT; if (st && document.activeElement !== st) st.value = tv; const fi = q('qmcFarIn'); if (fi && document.activeElement !== fi) fi.value = tv; const mi = q('qmcMinIn'); if (mi && document.activeElement !== mi) mi.value = C.minTgt;
}
function changed(recalc = true) { save(); syncControls(); if (recalc) { ST.key = ''; ST.cal = null; ST.calKey = ''; } else relevel(); ST.dirty = true; }
function relevel() { if (!ST.sim) return; try { derive(); paintCards(); } catch (e) { console.error('qmc relevel', e); } ST.dirty = true; }

/* ---------- mode klasik <-> Monte Carlo ---------- */
const CLASSIC = ['qsPreset', 'qsTop', 'qdDuo'].map($).filter(Boolean); const FOOT = VIEW.querySelector('.qd-foot'); if (FOOT) CLASSIC.push(FOOT);
function applyMode() {
  const mc = C.mode === 'mc';
  CLASSIC.forEach(e => e.classList.toggle('qmc-hide', mc)); PANEL.classList.toggle('qmc-hide', !mc); BAR.classList.toggle('mc', mc);
  const pr = BAR.querySelector('#qmcPair'); if (pr) pr.classList.toggle('qmc-hide', !mc);
  syncControls(); ST.key = ''; ST.dirty = true;
  setTimeout(() => { try { window.dispatchEvent(new Event('resize')); } catch (e) { } if (!mc) (window.__QDI || []).forEach(a => { try { a.refresh(); } catch (e) { } }); }, 30);
}
BAR.querySelector('#qmcMode').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.v === C.mode) return; C.mode = b.dataset.v; save(); applyMode(); });
BAR.querySelector('#qmcPair').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.v === C.pair) return; C.pair = b.dataset.v; ST.hover = null; ST.hl = null; changed(); });
q('qmcTf').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !ST.api) return; const t = ST.api.root.querySelector('#qdTfSeg button[data-v="' + b.dataset.v + '"]'); if (t) t.click(); ST.key = ''; ST.cal = null; ST.dirty = true; });
q('qmcH').onchange = e => { C.H = +e.target.value; changed(); };
q('qmcDp').onchange = e => { C.dpath = e.target.checked; changed(false); };
const TFMS_ = { '1m': 60e3, '5m': 300e3, '15m': 900e3, '1h': 3600e3, '4h': 14400e3 };
q('qmcHm').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled || !ST.api) return; const d = TFMS_[ST.api.Q.tf]; if (!d) return; C.H = clamp(Math.round(+b.dataset.m * 60000 / d), 2, 480); changed(); });
q('qmcN').onchange = e => { C.N = +e.target.value; changed(); };
q('qmcBias').oninput = e => { q('qmcBiasL').textContent = e.target.value + '%'; }; q('qmcBias').onchange = e => { C.bias = +e.target.value; changed(); };
q('qmcVol').oninput = e => { q('qmcVolL').textContent = '×' + (+e.target.value).toFixed(2); }; q('qmcVol').onchange = e => { C.vol = +e.target.value; changed(); };
q('qmcSlk').onchange = e => { C.slk = clamp(+e.target.value || 1.2, 0.4, 4); changed(false); }; q('qmcRr').onchange = e => { C.rr = clamp(+e.target.value || 1.5, 0.8, 5); changed(false); };
q('qmcHist').onchange = e => { C.hist = +e.target.value; changed(false); }; q('qmcRp').onchange = e => { C.rp = e.target.value; changed(false); };
q('qmcZone').onchange = e => { C.zone = e.target.checked; changed(); }; q('qmcSess').onchange = e => { C.sess = e.target.checked; changed(); };
q('qmcPaths').onchange = e => { C.paths = e.target.checked; changed(false); };
q('qmcLm').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const lk = b.dataset.v === 'lock'; if (lk === C.lock) return; C.lock = lk; ST.cyc = null; changed(); });
q('qmcRe').onclick = () => { ST.seedBump = (ST.seedBump + 1) % 100000; ST.key = ''; ST.dirty = true; };
q('qmcReset').onclick = () => { Object.keys(DEF).forEach(k => { if (!['mode', 'pair', 'planMode', 'cpE', 'cpS', 'cpT', 'lvIso', 'lvZone', 'lvLiq', 'lvGrid', 'lvKey', 'lvCustom', 'grid', 'trkAuto', 'trf'].includes(k)) C[k] = DEF[k]; }); changed(); };
q('qmcSetBtn').onclick = () => { const d = q('qmcDr'), o = d.hidden; d.hidden = !o; q('qmcSetBtn').setAttribute('aria-expanded', String(o)); };
q('qmcView').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.v === C.view) return; C.view = b.dataset.v; changed(false); setTimeout(() => { ST.dirty = true; }, 50); });
q('qmcTgs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; C[b.dataset.k] = !C[b.dataset.k]; changed(false); });
q('qmcGrid').onchange = e => { const v = String(e.target.value || '').split(/[,;\s]+/).map(Number).filter(x => x >= 0.1 && x <= 10).slice(0, 6); C.grid = v.length ? v.join(',') : DEF.grid; if (v.length) C.lvGrid = true; changed(false); };
q('qmcPm').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; C.planMode = b.dataset.v; changed(false); });
const num = s => { s = String(s == null ? '' : s).trim(); if (/\d,\d{3}(\.|$)/.test(s)) s = s.replace(/,/g, ''); else s = s.replace(',', '.'); const v = parseFloat(s); return v > 0 ? v : 0; };
[['qmcCpE', 'cpE'], ['qmcCpS', 'cpS'], ['qmcCpT', 'cpT']].forEach(([id, k]) => { q(id).onchange = e => { C[k] = num(e.target.value); changed(false); }; });
q('qmcTrF').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; C.trf = b.dataset.v; changed(false); paintTrack(); });
q('qmcTrAuto').onchange = e => { C.trkAuto = e.target.checked; save(); };
q('qmcNasSet').onclick = () => { const api = ST.api; if (!api) return; const v = num(q('qmcNasIn').value), px = api.Q.px; if (!(v > 0) || !(px > 0)) { setMsg('Isi harga NAS100 yang valid (mis. 29760).'); return; } const k = v / px; if (k < 2 || k > 500) { setMsg('Rasio NAS100 ÷ harga di mesin tidak wajar — periksa angkanya.'); return; } C.nasK = +k.toFixed(4); q('qmcNasIn').value = ''; SCN.key = ''; changed(false); paintScan(); };
q('qmcNasOff').onclick = () => { C.nasK = 0; SCN.key = ''; changed(false); paintScan(); };
q('qmcPt').onchange = e => { C.ptSize = clamp(+e.target.value || 1, 0.001, 1000); SCN.key = ''; changed(false); };
q('qmcPip').onchange = e => { C.pip = clamp(+e.target.value || 0.1, 0.001, 10); SCN.key = ''; changed(false); };
q('qmcAC').onchange = e => { C.autoCal = e.target.checked; AC.key = ''; changed(false); };
q('qmcScDir').onclick = () => { C.scDir = !C.scDir; save(); syncControls(); paintScan(); };
q('qmcScRe').onclick = () => scanLoad(true);
const setTargets = raw => { const v = String(raw || '').split(/[,;\s]+/).map(Number).filter(x => x > 0 && x < 100000).slice(0, 6).join(','); if (!v) { syncControls(); return; } if (ST.api && !isGold(ST.api.Q.sym)) C.scanN = v; else C.scanT = v; SCN.key = ''; SCN.btKey = ''; save(); syncControls(); scanCompute(); paintFar(); };
q('qmcFarIn').onchange = e => setTargets(e.target.value);
q('qmcMinIn').onchange = e => { C.minTgt = clamp(+e.target.value || 50, 1, 5000); ST.tgtKey = ''; changed(false); };
q('qmcScT').onchange = e => { const v = String(e.target.value || '').split(/[,;\s]+/).map(Number).filter(x => x > 0 && x < 100000).slice(0, 6).join(','); if (!v) { syncControls(); return; } if (ST.api && !isGold(ST.api.Q.sym)) C.scanN = v; else C.scanT = v; SCN.key = ''; SCN.btKey = ''; save(); syncControls(); scanCompute(); };

/* level kustom */
function parseLv(s, px) {
  s = String(s || '').trim(); if (!s) return null; if (/\d,\d{3}(\.|$)/.test(s)) s = s.replace(/,/g, ''); else s = s.replace(',', '.');
  const kk = DK(ST.api ? ST.api.Q.sym : ''); const mp = s.match(/^([+-])\s*([0-9]*\.?[0-9]+)\s*(?:pips?|poin|points?|pts?|p)$/i); if (mp) { const v = parseFloat(mp[2]) * uSize(ST.api ? ST.api.Q.sym : 'XAUUSDT'); return mp[1] === '+' ? px + v : px - v; }
  const m = s.match(/^([+-])\s*([0-9]*\.?[0-9]+)\s*(%?)$/); if (m) { const d = parseFloat(m[2]), v = m[3] ? px * d / 100 : d / kk; return m[1] === '+' ? px + v : px - v; }
  const v = parseFloat(s); return v > 0 && /^[0-9]*\.?[0-9]+$/.test(s) ? v / kk : null;
}
function addCustom(price, label) {
  const api = ST.api; if (!api || !(price > 0)) return false; const sym = api.Q.sym, arr = CU[sym] = CU[sym] || [];
  if (arr.length >= 12) { setMsg('Maksimal 12 level kustom per pair — hapus salah satu dulu.'); return false; }
  arr.push({ p: +price.toFixed(decOf(price) + 1), l: String(label || '').slice(0, 24) }); saveCU(); C.lvCustom = true; changed(false); return true;
}
function setMsg(t) { const m = q('qmcLvMsg'); m.textContent = t || ''; if (t) setTimeout(() => { if (m.textContent === t) m.textContent = ''; }, 4500); }
q('qmcLvAdd').onclick = () => {
  const api = ST.api; if (!api || !api.Q.px) { setMsg('Data harga belum siap.'); return; } const v = parseLv(q('qmcLvIn').value, api.Q.px);
  if (!v || v <= 0) { setMsg('Format tidak dikenali. Contoh: 29700 · -60 · +0.3% · +60p'); return; }
  if (addCustom(v, q('qmcLvLb').value)) { q('qmcLvIn').value = ''; q('qmcLvLb').value = ''; }
};
q('qmcLvIn').addEventListener('keydown', e => { if (e.key === 'Enter') q('qmcLvAdd').click(); });
q('qmcLvClr').onclick = () => { if (!ST.api) return; CU[ST.api.Q.sym] = []; saveCU(); changed(false); };
q('qmcCust').addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (!b || !ST.api) return; const a = CU[ST.api.Q.sym] || []; a.splice(+b.dataset.i, 1); saveCU(); changed(false); });
function setPick(on) { ST.pick = !!on; q('qmcPick').classList.toggle('on', ST.pick); const bx = q('qmcBox'); if (bx) bx.style.cursor = ST.pick ? 'crosshair' : ''; if (ST.pick) setMsg('Klik / tap di area chart untuk menaruh level.'); ST.dirty = true; }
q('qmcPick').onclick = () => setPick(!ST.pick);

/* ---------- level ---------- */
function bestPlan() { const L = ST.plans.slice().sort((a, b) => b.ev - a.ev); return L[0] || null; }
function gridList(str) { return String(str || '').split(/[,;\s]+/).map(Number).filter(x => x >= 0.1 && x <= 10).slice(0, 6); }
function levelsFor(S, Q) {
  const px = S.px0, A = S.atr, nh = Math.min(C.hist, Q.c.length), mk = (cls, kind, label, price, ex) => Object.assign({ cls, kind, label, p: price, up: price > px, near: true, id: kind + '|' + price.toFixed(4) }, ex || {});
  const iso = [], zone = [], liq = [], grid = [], gridX = [], key = [], cust = [], plan = [];
  [0.75, 0.5, 0.25, 0.1].forEach(t => { const rt = calInv(t, ST.ac), u = isoLevel(S, rt, true), d = isoLevel(S, rt, false); if (u > px) iso.push(mk('iso', 'iso', `Peluang ${Math.round(t * 100)}% ↑`, u, { tgt: t })); if (d < px) iso.push(mk('iso', 'iso', `Peluang ${Math.round(t * 100)}% ↓`, d, { tgt: t })); });
  S.zones.forEach(z => { const near = z.sup ? z.bot : z.top, far = z.sup ? z.top : z.bot, nm = `${z.sup ? 'Supply' : 'Demand'} ${z.tier === 'M' ? 'M' : 'S'}`, cls = z.tier === 'M' ? 'zm' : z.sup ? 'sup' : 'dem';
    zone.push(mk(cls, 'zone', `${nm} · tepi ${z.sup ? 'bawah' : 'atas'} (tahan ${z.hold}%)`, near, { sup: z.sup, hold: z.hold })); zone.push(mk(cls, 'zone', `${nm} · tepi ${z.sup ? 'atas' : 'bawah'} (tembus)`, far, { sup: z.sup, near: false })); });
  ((Q.ana && Q.ana.liq && Q.ana.liq.open) || []).filter(o => o.price > 0).sort((a, b) => Math.abs(a.price - px) - Math.abs(b.price - px)).slice(0, 6).forEach(o => liq.push(mk('liq', 'liq', `${o.type} ${o.kind}`, o.price)));
  gridList(C.grid).forEach(k => { grid.push(mk('grid', 'grid', `+${k} ATR`, px + k * A)); grid.push(mk('grid', 'grid', `−${k} ATR`, px - k * A)); });
  [0.5, 1, 2].forEach(k => { gridX.push(mk('grid', 'grid', `+${k} ATR`, px + k * A)); gridX.push(mk('grid', 'grid', `−${k} ATR`, px - k * A)); });
  if (nh > 5) { let hh = -Infinity, ll = Infinity; for (let i = Q.c.length - nh; i < Q.c.length; i++) { if (Q.c[i].h > hh) hh = Q.c[i].h; if (Q.c[i].l < ll) ll = Q.c[i].l; } if (hh > px + 0.05 * A) key.push(mk('key', 'key', `High ${nh} candle`, hh)); if (ll < px - 0.05 * A) key.push(mk('key', 'key', `Low ${nh} candle`, ll)); }
  (CU[Q.sym] || []).forEach((c, i) => cust.push(mk('custom', 'custom', c.l || 'Level kustom', c.p, { ci: i })));
  if (PM() === 'custom') { const e = C.cpE > 0 ? C.cpE : null; if (e) plan.push(mk('plen', 'plan', 'Entry', e)); if (C.cpS > 0) plan.push(mk('plsl', 'plan', 'SL', C.cpS)); if (C.cpT > 0) plan.push(mk('pltp', 'plan', 'TP', C.cpT)); }
  else if (PM() === 'auto') { const b = bestPlan(); if (b && grade(b) !== 'N') { plan.push(mk('plen', 'plan', `${b.side} entry`, b.entry)); plan.push(mk('plsl', 'plan', 'SL', b.sl)); plan.push(mk('pltp', 'plan', 'TP', b.tp)); } }
  const on = k => C.view === 'simple' ? (k === 'lvCustom') : !!C[k];
  if (ST.tgt && PM() === 'hide') { plan.push(mk('pltp', 'plan', '🎯 Target', ST.tgt.price)); plan.push(mk('plsl', 'plan', 'Batal', ST.tgt.inval)); }
  const show = [...(on('lvIso') ? iso : []), ...(on('lvZone') ? zone : []), ...(on('lvLiq') ? liq : []), ...(on('lvGrid') ? grid : []), ...(on('lvKey') ? key : []), ...(on('lvCustom') ? cust : []), ...plan].filter(l => Number.isFinite(l.p) && l.p > 0 && Math.abs(l.p - px) > 1e-9);
  const extra = [...(on('lvIso') ? [] : iso), ...(on('lvGrid') ? [] : gridX)].filter(l => Number.isFinite(l.p) && l.p > 0 && Math.abs(l.p - px) > 1e-9);
  return { show: show.slice(0, 48), extra };
}

/* ---------- Garis ekspektasi searah: skenario arah dengan peluang terbesar (kurva, bukan garis lurus) ---------- */
function dirPath(S, forceUp, prev) {
  const { N, H, W1, mat, px0 } = S, up = forceUp == null ? S.pUp[H] >= 0.5 : forceUp, idx = [];
  for (let p = 0; p < N; p++) if ((mat[p * W1 + H] > px0) === up) idx.push(p);
  const stp = Math.max(1, Math.ceil(idx.length / 1200)), sub = []; for (let i = 0; i < idx.length; i += stp) sub.push(idx[i]);
  const n = sub.length; if (n < 20) return null;
  const med = new Float32Array(H + 1), lo = new Float32Array(H + 1), hi = new Float32Array(H + 1), tmp = new Float32Array(n); med[0] = lo[0] = hi[0] = px0;
  for (let t = 1; t <= H; t++) { for (let i = 0; i < n; i++) tmp[i] = mat[sub[i] * W1 + t]; tmp.sort(); med[t] = tmp[n >> 1]; lo[t] = tmp[Math.floor(n * 0.25)]; hi[t] = tmp[Math.floor(n * 0.75)]; }
  /* peredaman: gerakan yang diproyeksikan (relatif harga sekarang) dirata-ratakan dengan hitungan sebelumnya agar kurva tidak melompat tiap hitung ulang */
  const A = 0.3; if (prev && prev.med && prev.med.length === H + 1) for (let t = 1; t <= H; t++) { med[t] = px0 + (1 - A) * prev.med[t] + A * (med[t] - px0); lo[t] = px0 + (1 - A) * prev.lo[t] + A * (lo[t] - px0); hi[t] = px0 + (1 - A) * prev.hi[t] + A * (hi[t] - px0); }
  /* jalur representatif: paling dekat ke median skenario, tetapi tetap memakai jalur yang sama selama masih hampir sama baiknya (anti-berkedip) */
  const dist = pi => { let d = 0; const b = pi * W1; for (let t = 1; t <= H; t++) { const e = mat[b + t] - med[t]; d += e * e; } return d; };
  let best = sub[0], bd = Infinity; for (let i = 0; i < n; i++) { const d = dist(sub[i]); if (d < bd) { bd = d; best = sub[i]; } }
  if (prev && prev.repIdx != null && sub.indexOf(prev.repIdx) >= 0 && dist(prev.repIdx) <= bd * 1.35 + 1e-9) best = prev.repIdx;
  const rep = new Float32Array(H + 1); for (let t = 0; t <= H; t++) rep[t] = mat[best * W1 + t];
  const pAt = t => up ? S.pUp[t] : 1 - S.pUp[t], marks = [];
  [10, 15, 20, 30, 45, 60].forEach(m => { const t = Math.round(m * 60000 / S.dt); if (t >= 1 && t <= H && !marks.some(k => k.t === t)) marks.push({ m, t, price: med[t], p: pAt(t), lo: lo[t], hi: hi[t] }); });
  if (!marks.length || marks[marks.length - 1].t !== H && H * S.dt <= 60 * 60000) marks.push({ m: Math.round(H * S.dt / 60000), t: H, price: med[H], p: pAt(H), lo: lo[H], hi: hi[H] });
  const off = a => { const o = new Float32Array(H + 1); for (let t = 0; t <= H; t++) o[t] = a[t] - px0; return o; };
  return { up, p: pAt(H), med, lo, hi, rep, marks, n, H, repIdx: best, off: { med: off(med), lo: off(lo), hi: off(hi) } };
}
const hstr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function derive() {
  const S = ST.sim, api = ST.api; if (!S || !api) return; const Q = api.Q;
  ST.plans = PM() === 'auto' ? mcPlans(S, C.slk, C.rr) : []; ST.cplan = null; ST.cerr = '';
  if (PM() === 'custom') { const e = C.cpE > 0 ? C.cpE : S.px0, sl = C.cpS, tp = C.cpT; if (sl > 0 && tp > 0) { const buy = tp > e; if (buy ? sl < e : sl > e) ST.cplan = evalPlan(S, buy ? 'BUY' : 'SELL', e, sl, tp); else ST.cerr = 'SL harus berada di sisi berlawanan dari TP terhadap entry.'; } else ST.cerr = 'Isi SL dan TP (entry boleh kosong = harga pasar).'; }
  ST.cls = null; const sg = Q.sig;
  if (PM() !== 'hide' && sg && sg.plan && sg.plan.tps && sg.plan.tps[0] && ['READY', 'WATCH', 'APPROACH'].includes(sg.state)) { const r = evalPlan(S, sg.plan.side, sg.plan.entry, sg.plan.sl, sg.plan.tps[0].p); if (r) ST.cls = Object.assign(r, { state: sg.state, score: sg.score, grade: sg.grade }); }
  try {
    const dk = [Q.sym, Q.tf, S.H].join('|'), pU = S.pUp[S.H]; let up = pU >= 0.5; const ds = ST.dirSt;
    if (ds && ds.key === dk) { up = ds.up; if (up && pU <= 0.475) up = false; else if (!up && pU >= 0.525) up = true; } /* histeresis: arah tidak berbalik karena selisih tipis */
    ST.dirSt = { key: dk, up }; const pv = ST.dpPrev && ST.dpPrev.key === dk && ST.dpPrev.up === up ? ST.dpPrev : null;
    ST.dp = dirPath(S, up, pv && { med: pv.med, lo: pv.lo, hi: pv.hi, repIdx: pv.repIdx }); ST.dpPrev = ST.dp ? { key: dk, up, med: ST.dp.off.med, lo: ST.dp.off.lo, hi: ST.dp.off.hi, repIdx: ST.dp.repIdx } : null;
  } catch (e) { ST.dp = null; console.error('qmc dirPath', e); }
  ST.ac = getAC();
  try { const tk = [C.lock && ST.cyc ? ST.cyc.at : ST.lastCalc, C.minTgt, SCN.sym === Q.sym && SCN.k15 ? 1 : 0, C.pair, C.pip, C.ptSize, C.nasK, S.H].join('|'); if (!ST.tgt || ST.tgtKey !== tk) { ST.tgt = targetPlan(S, Q); ST.tgtKey = tk; } } catch (e) { ST.tgt = null; console.error('qmc target', e); }
  const L = levelsFor(S, Q);
  L.show.forEach(l => { Object.assign(l, levelStats(S, l.p)); l.pr = l.pt; if (ST.ac && ST.ac.on) { l.pt = calP(l.pt, ST.ac); l.p1 = calP(l.p1, ST.ac); l.p2 = calP(l.p2, ST.ac); } });
  L.extra.forEach(l => { l.pt = touch(S, l.p); l.pr = l.pt; }); ST.lv = L.show; ST.lvExtra = L.extra;
}

/* ---------- hitung ---------- */
function compute() {
  const api = instFor(C.pair); ST.api = api; if (!api) { ST.msg = 'Mesin Quantum DOM belum siap…'; ST.sim = null; return; }
  const Q = api.Q;
  if (Q.err) { ST.msg = Q.err; ST.sim = null; return; }
  if (!Q.c || Q.c.length < 80 || !(Q.px > 0)) { ST.msg = `Menunggu data ${Q.sym} dari Binance… (butuh ≥ 80 candle)`; ST.sim = null; return; }
  const lastT = Q.c[Q.c.length - 2].t, pk = [C.pair, Q.sym, Q.tf, C.H, C.N, C.bias, C.vol, C.zone ? 1 : 0, C.sess ? 1 : 0, ST.seedBump, C.lock ? 1 : 0].join('|'), key = C.lock ? pk : [C.pair, Q.sym, Q.tf, Q.c.length, lastT, C.H, C.N, C.bias, C.vol, C.zone ? 1 : 0, C.sess ? 1 : 0, ST.seedBump].join('|'), now = Date.now();
  if (C.lock) { if (ST.cyc && ST.cyc.pk === pk && now < ST.cyc.end && ST.sim && key === ST.key) return; /* prediksi dikunci sampai horizon berakhir */ }
  else if (key === ST.key && now - ST.lastCalc < 5000) return;
  const o = { H: C.H, N: C.N, bias: C.bias, vol: C.vol, zone: C.zone, sess: C.sess, seed: hstr(Q.sym + '|' + Q.tf + '|' + C.H) ^ (ST.seedBump * 2654435761) };
  /* tekanan buyer/seller diperhalus (EMA) agar bias tidak bergoyang mengikuti order book tiap detik */
  const pr0 = Q.str && Number.isFinite(Q.str.buyer) ? Q.str.buyer : null; let Qs = Q; if (pr0 != null) { const e0 = ST.pe[Q.sym]; ST.pe[Q.sym] = e0 == null ? pr0 : e0 + 0.3 * (pr0 - e0); Qs = Object.assign({}, Q, { str: Object.assign({}, Q.str, { buyer: ST.pe[Q.sym] }) }); }
  const P = prep(Qs, o); if (!P) { ST.msg = 'Data belum cukup untuk simulasi.'; ST.sim = null; return; }
  const TFMS = { '1m': 60e3, '5m': 300e3, '15m': 900e3, '1h': 3600e3, '4h': 14400e3 }[Q.tf];
  if (TFMS && Math.abs(P.dt - TFMS) / TFMS > 0.05) { ST.msg = `Memuat ulang data ${Q.tf}…`; ST.sim = null; ST.key = ''; return; } /* TF baru dipilih, candle lama belum terganti */
  const zones = simZones(Q, P.px, P.atr, C.H, P.sig0), S = simulate(P, o, zones);
  { const oc = ST.cyc, os = ST.sim; /* nilai siklus sebelumnya (before/after) saat berakhir alami */
    if (C.lock && oc && os && oc.pk === pk && now >= oc.end && ST.dp) { const H0 = os.H, need = os.t0 + (H0 - 1) * os.dt, kk = Q.c.find(k => k.t === need) || Q.c[Q.c.length - 2], real = kk.c; ST.lastRes = { at: oc.at, end: oc.end, sym: Q.sym, up: ST.dp.up, p: ST.dp.p, real, px0: os.px0, med: os.p50[H0], realUp: real > os.px0, in50: real >= os.p25[H0] && real <= os.p75[H0], in90: real >= os.p05[H0] && real <= os.p95[H0] }; } }
  ST.P = P; ST.sim = S; ST.key = key; ST.lastCalc = now; ST.msg = ''; ST.cyc = C.lock ? { pk, t0: S.t0, end: S.t0 + S.H * S.dt, at: now } : null;
  derive();
  const ck = [Q.sym, Q.tf, lastT, C.H].join('|'); if (ck !== ST.calKey) { ST.calKey = ck; ST.cal = undefined; setTimeout(() => { try { if (ST.calKey === ck) { ST.cal = calibrate(P, C.H); paintCards(); } } catch (e) { console.error('qmc calib', e); } }, 60); }
  if (C.trkAuto) trackAuto(S, P, Q);
  paintCards(); ST.dirty = true;
}

/* ---------- pip, kalibrasi otomatis, pemindai multi-horizon ---------- */
const uSize = sym => isGold(sym) ? (C.pip > 0 ? C.pip : 0.1) : (C.ptSize > 0 ? C.ptSize : 1) / DK(sym), uLab = sym => isGold(sym) ? 'pip' : 'poin', pipOf = uSize;
function distTxt(d, px, sym) { return `${Math.round(d / uSize(sym)).toLocaleString('id-ID')} ${uLab(sym)}`; }
function weekendNote(sym) {
  if (!isGold(sym)) return ''; const d = new Date(), dow = d.getUTCDay(), h = d.getUTCHours(), closed = dow === 6 || (dow === 0 && h < 22) || (dow === 5 && h >= 22);
  return closed ? 'Akhir pekan: pasar emas global tutup, volatilitas sangat rendah. Lonjakan saat pembukaan (Minggu 22:00 UTC = Senin 05:00 WIB) tidak bisa diprediksi dari data akhir pekan; model hanya memperkirakannya lewat pola jam-per-minggu dari 42 hari terakhir.' : '';
}
/* Platt scaling: logit(p') = a + b·logit(p), dilatih dari level yang sudah dinilai di tracker (ridge ke identitas) */
const AC = { key: '', v: null };
const logit = p => { p = clamp(p, 0.002, 0.998); return Math.log(p / (1 - p)); };
const calP = (p, ac) => (!ac || !ac.on) ? p : 1 / (1 + Math.exp(-(ac.a + ac.b * logit(p))));
const calInv = (p, ac) => (!ac || !ac.on) ? p : clamp(1 / (1 + Math.exp(-((logit(p) - ac.a) / ac.b))), 0.002, 0.998);
function getAC() {
  const api = ST.api; if (!api || !C.autoCal) return null; const sym = api.Q.sym, tf = api.Q.tf, res = TR.snaps.filter(s => s.r && s.s === sym && s.f === tf), key = sym + '|' + tf + '|' + res.length;
  if (AC.key === key && AC.v) return AC.v; AC.key = key;
  const xs = [], ys = []; res.forEach(s => s.L.forEach((l, i) => { xs.push(logit(l[1])); ys.push(s.r.h[i] ? 1 : 0); })); const n = xs.length;
  if (n < 120 || res.length < 4) return AC.v = { on: false, n, snaps: res.length };
  let a = 0, b = 1; const lam = 40;
  for (let it = 0; it < 60; it++) {
    let ga = lam * a, gb = lam * (b - 1), Haa = lam, Hab = 0, Hbb = lam;
    for (let i = 0; i < n; i++) { const p = 1 / (1 + Math.exp(-(a + b * xs[i]))), w = p * (1 - p) + 1e-9, e = p - ys[i]; ga += e; gb += e * xs[i]; Haa += w; Hab += w * xs[i]; Hbb += w * xs[i] * xs[i]; }
    const det = Haa * Hbb - Hab * Hab; if (!(Math.abs(det) > 1e-12)) break; const da = (Hbb * ga - Hab * gb) / det, db = (-Hab * ga + Haa * gb) / det; a -= da; b -= db; if (Math.abs(da) + Math.abs(db) < 1e-7) break;
  }
  return AC.v = { on: true, a: clamp(a, -1.5, 1.5), b: clamp(b, 0.3, 1.5), n, snaps: res.length };
}

/* Pemindai: simulasi pada candle M15 (≤12 jam) dan H1 (24–48 jam), pola volatilitas jam-per-minggu, uji historis */
const SCN = { sym: '', k15: null, k1h: null, how: null, at: 0, loading: false, err: '', res: null, key: '', calcAt: 0, bt: null, btKey: '', btBusy: false };
const SC_COLS = [['15 mnt', 'A', 1], ['30 mnt', 'A', 2], ['1 jam', 'A', 4], ['2 jam', 'A', 8], ['4 jam', 'A', 16], ['8 jam', 'A', 32], ['12 jam', 'A', 48], ['24 jam', 'B', 24], ['48 jam', 'B', 48]];
const SC_A = SC_COLS.filter(c => c[1] === 'A').map(c => c[2]), SC_B = SC_COLS.filter(c => c[1] === 'B').map(c => c[2]);
const toC = (rows, ofs) => rows.map(k => ({ t: +k[0], o: +k[1] + ofs, h: +k[2] + ofs, l: +k[3] + ofs, c: +k[4] + ofs, v: +k[5], tb: +k[9] }));
async function fjs(url) { const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 12000); try { const r = await fetch(url, { signal: ac.signal }); return await r.json(); } finally { clearTimeout(tm); } }
async function getKl(api, itv) {
  const sym = api.Q.sym, first = api.Q.host === 'spot' ? 'spot' : 'fut', order = [first, first === 'fut' ? 'spot' : 'fut'], base = { fut: 'https://fapi.binance.com/fapi/v1/', spot: 'https://api.binance.com/api/v3/' }; let last;
  for (const h of order) { try { const d = await fjs(`${base[h]}klines?symbol=${sym}&interval=${itv}&limit=1000`); if (Array.isArray(d) && d.length > 100) return d; last = new Error((d && d.msg) || 'respon tidak valid'); } catch (e) { last = e; } }
  throw last || new Error('gagal memuat');
}
async function scanLoad(force) {
  const api = ST.api; if (!api || SCN.loading) return; if (!force && SCN.sym === api.Q.sym && Date.now() - SCN.at < 300000) return;
  SCN.loading = true; paintScan();
  try {
    const sym = api.Q.sym, [a, b] = await Promise.all([getKl(api, '15m'), getKl(api, '1h')]); if (!ST.api || ST.api.Q.sym !== sym) return;
    SCN.sym = sym; SCN.k15 = a; SCN.k1h = b; SCN.at = Date.now(); SCN.err = ''; SCN.key = ''; SCN.btKey = ''; SCN.how = buildHow(b.slice(0, -1).map(k => ({ t: +k[0], c: +k[4] })));
  } catch (e) { SCN.err = String((e && e.message) || e); SCN.at = Date.now() - 240000; /* coba lagi ±1 menit */ }
  finally { SCN.loading = false; scanCompute(); paintScan(); if (ST.sim) relevel(); }
}
function scanTargets(api) {
  const px = api.Q.px, gold = isGold(api.Q.sym), pp = uSize(api.Q.sym), raw = String(gold ? C.scanT : C.scanN).split(/[,;\s]+/).map(Number).filter(x => x > 0).slice(0, 6);
  return raw.map(v => gold ? { v, T: v * pp, lab: v + ' pip', sub: '$' + (v * pp).toFixed(v * pp >= 10 ? 0 : 1) } : { v, T: v * pp, lab: v + ' poin', sub: (v * pp / px * 100).toFixed(2) + '%' });
}
function scanCompute() {
  const api = ST.api; if (!api || !SCN.k15 || !SCN.k1h || SCN.sym !== api.Q.sym || !(api.Q.px > 0)) return;
  const ofs = api.Q.ofs || 0, now = Date.now(), tg = scanTargets(api); if (!tg.length) return;
  const l15 = SCN.k15[SCN.k15.length - 2][0], l1h = SCN.k1h[SCN.k1h.length - 2][0];
  const key = [SCN.sym, l15, l1h, C.vol, C.bias, C.sess ? 1 : 0, C.pip, tg.map(t => t.v).join(','), Math.round(ofs * 100), SCN.how ? 1 : 0].join('|');
  if (key === SCN.key && now - SCN.calcAt < 30000) return;
  const pq = { px: api.Q.px, emaN: 50, str: api.Q.str }, o = { N: ML ? 800 : 2000, bias: C.bias, vol: C.vol, sess: C.sess, how: SCN.how, seed: (l15 / 1000 | 0) ^ 0x51ed27 };
  const PA = prep(Object.assign({ c: toC(SCN.k15, ofs) }, pq), o), PB = prep(Object.assign({ c: toC(SCN.k1h, ofs) }, pq), o); if (!PA || !PB) { SCN.err = 'Data TF besar belum cukup.'; return; }
  const oA = Object.assign({ H: 48 }, o), oB = Object.assign({ H: 48 }, o), ScA = simulateScan(PA, oA, SC_A), ScB = simulateScan(PB, oB, SC_B);
  const rows = tg.map(t => { const a = scanProb(ScA, t.T), b = scanProb(ScB, t.T); return { t, up: [...a.up, ...b.up], dn: [...a.dn, ...b.dn], any: [...a.any, ...b.any] }; });
  SCN.res = { rows, px: api.Q.px, sigA: PA.sig0, sigB: PB.sig0, atrA: PA.atr, nA: PA.m, nB: PB.m, how: !!SCN.how, bias: PB.bias, t: now }; SCN.key = key; SCN.calcAt = now; SCN.err = '';
  const bk = [SCN.sym, l15, l1h, C.vol, C.sess ? 1 : 0, tg.map(t => t.T.toFixed(3)).join(','), SCN.how ? 1 : 0].join('#');
  if (bk !== SCN.btKey && !SCN.btBusy) { SCN.btKey = bk; SCN.btBusy = true; SCN.bt = null; setTimeout(() => { try { const Ts = tg.map(t => t.T), bA = backtestScan(PA, oA, SC_A, Ts), bB = backtestScan(PB, oB, SC_B, Ts); SCN.bt = bA || bB ? { A: bA, B: bB } : null; } catch (e) { console.error('qmc bt', e); } SCN.btBusy = false; paintScan(); }, 80); }
  paintScan();
}
function paintScan() {
  const el = q('qmcSc'); if (!el) return; const api = ST.api; if (!api) return; const sym = api.Q.sym, gold = isGold(sym);
  q('qmcScTL').textContent = gold ? 'Target (pip, pisah koma)' : 'Target (poin, pisah koma)';
  if (!SCN.res || SCN.sym !== sym) { setH(el, `<div class="qmc-sub">${SCN.loading ? 'Memuat candle M15 &amp; H1 dari Binance…' : SCN.err ? 'Gagal memuat data TF besar: ' + esc(SCN.err) + ' — mencoba lagi otomatis.' : 'Menunggu data…'}</div>`); return; }
  const R = SCN.res, bt = SCN.bt, A = R.atrA, wk = weekendNote(sym), n1 = SC_A.length;
  const mapc = SC_COLS.map((c, i) => ({ layer: c[1], k: c[1] === 'A' ? SC_COLS.slice(0, i).filter(d => d[1] === 'A').length : SC_COLS.slice(0, i).filter(d => d[1] === 'B').length }));
  const hist = (kind, ti, ci) => { if (!bt) return null; const m = mapc[ci], b = m.layer === 'A' ? bt.A : bt.B; return b ? b.ob[kind][ti][m.k] : null; };
  const cell = (p, h, kind) => `<span class="qmc-hc ${kind}" style="--p:${Math.round(clamp(p, 0, 1) * 72)}%">${pc(p)}${h != null ? `<small class="${Math.abs(p - h) > 0.12 ? 'dv' : ''}">nyata ${pc(h)}</small>` : ''}</span>`;
  let grid = `<div class="qmc-sg"><span class="qmc-sh">Target</span>${SC_COLS.map(c => `<span class="qmc-sh">${c[0]}</span>`).join('')}`;
  R.rows.forEach((r, ti) => {
    const sub = `${r.t.sub} · ${(r.t.T / A).toFixed(1)} ATR M15`, lab = (k, t) => `<span class="qmc-sl"><b>${t}</b><small>${sub}</small></span>`;
    grid += lab('any', `${r.t.lab} <em>↕ salah satu</em>`) + r.any.map((p, ci) => cell(p, hist('any', ti, ci), 'any')).join('');
    if (C.scDir) { grid += lab('up', `${r.t.lab} <em class="pos">↑ naik</em>`) + r.up.map((p, ci) => cell(p, hist('up', ti, ci), 'up')).join(''); grid += lab('dn', `${r.t.lab} <em class="neg">↓ turun</em>`) + r.dn.map((p, ci) => cell(p, hist('dn', ti, ci), 'dn')).join(''); }
  }); grid += '</div>';
  const key = R.rows.find(r => r.t.v === 100) || R.rows[Math.min(1, R.rows.length - 1)], ix = gold ? [2, 4, 6, 7] : [0, 2, 4, 6];
  const t50 = R.rows.map(r => { const i = r.any.findIndex(p => p >= 0.5); return `<span class="qmc-kd"><b>${r.t.lab}</b> 50% dalam ${i < 0 ? '&gt; 48 jam' : SC_COLS[i][0]}</span>`; }).join('');
  let ev = ''; if (bt) { let sp = 0, so = 0, nn = 0, nW = 0; ['A', 'B'].forEach(L => { const b = bt[L]; if (!b) return; nW = Math.max(nW, b.n); b.pr.any.forEach((row, ti) => row.forEach((p, k) => { sp += p; so += b.ob.any[ti][k]; nn++; })); }); if (nn) ev = `Uji historis walk-forward (model sama dijalankan mundur pada ${bt.A ? bt.A.n : 0} titik M15 ≈ 10 hari &amp; ${bt.B ? bt.B.n : 0} titik H1 ≈ 42 hari): rata-rata prediksi <b>${pc(sp / nn)}</b> vs frekuensi nyata <b>${pc(so / nn)}</b> — ${Math.abs(sp - so) / nn <= 0.04 ? '✓ sejalan' : sp > so ? '⚠ model cenderung optimis (peluang terlalu tinggi)' : '⚠ model cenderung pesimis (peluang terlalu rendah)'}. Sel bertanda oranye = prediksi vs nyata berselisih &gt; 12 poin.`; } else ev = SCN.btBusy || !bt ? 'Uji historis sedang dihitung…' : '';
  try { paintFar(); } catch (e) { }
  setH(el, `${wk ? `<div class="qmc-warn">⏸ ${esc(wk)}</div>` : ''}<div class="qmc-sub">Peluang <b>harga menyentuh ±${key.t.lab}</b> (termasuk wick) dari harga sekarang <b>${f2(R.px)}</b>: ${ix.map(i => `${SC_COLS[i][0]} <b>${pc(key.any[i])}</b>`).join(' · ')} <span class="qmc-sdim">(salah satu arah)</span></div>
    <div class="qmc-tw">${grid}</div><div class="qmc-kds">${t50}</div>
    <div class="qmc-sub">${ev}</div>
    <div class="qmc-sub qmc-sdim">Data: ${R.nA} candle M15 &amp; ${R.nB} candle H1 · σ M15 ${pc(R.sigA, 3)}/candle · σ H1 ${pc(SCN.res.sigB, 3)}/jam · ${R.how ? 'pola volatilitas jam-per-minggu aktif' : 'pola jam-per-minggu belum tersedia'} · bias data ${sgn(R.bias)}. Kolom 30 mnt–12 jam memakai M15, 24–48 jam memakai H1. Berita high-impact tidak dimodelkan.</div>`);
}
setInterval(() => { if (C.mode !== 'mc' || !VIEW.classList.contains('active') || document.hidden) return; try { scanLoad(false); scanCompute(); } catch (e) { console.error('qmc scan', e); } }, 5000);

/* ---------- Before / After tracker ---------- */
const KC = { iso: 0, sup: 1, dem: 1, zm: 1, liq: 2, grid: 3, key: 4, custom: 5, plen: 6, plsl: 6, pltp: 6 };
function trackLog(S, P, Q, force) {
  const live = Q.c[Q.c.length - 1], dup = TR.snaps.some(s => s.s === Q.sym && s.f === Q.tf && s.H === S.H && s.t0 === S.t0); if (dup) return false;
  const L = []; ST.lv.concat(ST.lvExtra).forEach(l => { if (!(l.pt >= 0)) return; if (l.p > S.px0 ? l.p <= live.h : l.p >= live.l) return; /* sudah tersentuh di candle berjalan sebelum prediksi */ L.push([+l.p.toFixed(5), +(l.pr != null ? l.pr : l.pt).toFixed(3), KC[l.cls] == null ? 3 : KC[l.cls]]); });
  if (!L.length) return false; const H = S.H;
  TR.snaps.push({ k: DK(Q.sym), s: Q.sym, f: Q.tf, H, dt: S.dt, t0: S.t0, ts: Date.now(), px: S.px0, a: S.atr, ofs: Q.ofs || 0, b: [S.p05[H], S.p25[H], S.p50[H], S.p75[H], S.p95[H]].map(v => +v.toFixed(5)), u: +S.pUp[H].toFixed(3), L, r: null });
  if (TR.snaps.length > 300) { const i = TR.snaps.findIndex(s => s.r); TR.snaps.splice(i >= 0 ? i : 0, 1); } saveTR(); return true;
}
function trackAuto(S, P, Q) {
  if (Q.stale || !(Date.now() - (Q.lastMsg || 0) < 20000 || Q.wsOk)) return;
  const last = TR.snaps.reduce((m, s) => s.s === Q.sym && s.f === Q.tf && s.H === S.H ? Math.max(m, s.t0) : m, 0);
  if (S.t0 - last >= Math.max(1, Math.round(S.H / 4)) * S.dt) trackLog(S, P, Q);
}
function trackResolve() {
  const now = Date.now(); let ch = false;
  for (let i = TR.snaps.length - 1; i >= 0; i--) {
    const s = TR.snaps[i]; if (s.r) continue; const end = s.t0 + s.H * s.dt; if (now < end + 4000) continue;
    const api = (window.__QDI || []).find(a => a.Q.sym === s.s); if (!api || api.Q.tf !== s.f || !api.Q.c || api.Q.c.length < 10) continue;
    const c = api.Q.c, lastNeed = s.t0 + (s.H - 1) * s.dt; if (c[c.length - 1].t < lastNeed) { if (now > end + 1200 * s.dt) { TR.snaps.splice(i, 1); ch = true; } continue; }
    if (c[0].t > s.t0) { TR.snaps.splice(i, 1); ch = true; continue; } /* data terlalu pendek untuk menilai */
    const win = c.filter(k => k.t >= s.t0 && k.t <= lastNeed); if (win.length < 0.6 * s.H) { TR.snaps.splice(i, 1); ch = true; continue; }
    const sh = (api.Q.ofs || 0) - (s.ofs || 0); let mx = -Infinity, mn = Infinity; win.forEach(k => { if (k.h > mx) mx = k.h; if (k.l < mn) mn = k.l; });
    const h = s.L.map(l => { const L = l[0] + sh; return L > s.px + sh ? (mx >= L ? 1 : 0) : (mn <= L ? 1 : 0); });
    s.r = { c: win[win.length - 1].c - sh, h, n: win.length }; ch = true;
  }
  if (ch) { saveTR(); paintTrack(); }
}
function trackStats(f) {
  const R = TR.snaps.filter(s => s.r && f(s)), bins = Array.from({ length: 10 }, () => ({ n: 0, sp: 0, sy: 0 })), kd = {}; let n = 0, sb = 0, sy = 0, sp = 0, bn = 0, c50 = 0, c90 = 0, err = 0, dn = 0, dh = 0;
  R.forEach(s => {
    s.L.forEach((l, i) => { const p = l[1], y = s.r.h[i] ? 1 : 0, b = Math.min(9, Math.floor(p * 10)); bins[b].n++; bins[b].sp += p; bins[b].sy += y; n++; sb += (p - y) * (p - y); sy += y; sp += p; const k = KN[l[2]] || 'grid', o = kd[k] || (kd[k] = { n: 0, sp: 0, sy: 0 }); o.n++; o.sp += p; o.sy += y; });
    const c = s.r.c; if (Number.isFinite(c)) { bn++; if (c >= s.b[1] && c <= s.b[3]) c50++; if (c >= s.b[0] && c <= s.b[4]) c90++; err += Math.abs(c - s.b[2]) / (s.a || 1); if (s.u >= 0.55 || s.u <= 0.45) { dn++; if ((c > s.px) === (s.u > 0.5)) dh++; } }
  });
  const yb = n ? sy / n : 0, b0 = yb * (1 - yb), brier = n ? sb / n : null; let ece = 0; bins.forEach(b => { if (b.n) ece += b.n * Math.abs(b.sp / b.n - b.sy / b.n); }); if (n) ece /= n;
  return { R, n, bins, kd, brier, skill: b0 > 0 && brier != null ? 1 - brier / b0 : null, sp: n ? sp / n : null, sy: n ? yb : null, ece: n ? ece : null, bn, c50: bn ? c50 / bn : null, c90: bn ? c90 / bn : null, err: bn ? err / bn : null, dn, dir: dn ? dh / dn : null };
}
function paintTrack() { paintTrack0(); try { paintSummary(); paintFar(); } catch (e) { console.error('qmc sum', e); } }
function paintTrack0() {
  const el = q('qmcTr'); if (!el) return; const sym = ST.api ? ST.api.Q.sym : '', f = C.trf === 'pair' ? (s => s.s === sym) : (() => true), st = trackStats(f), pend = TR.snaps.filter(s => !s.r && f(s)), now = Date.now();
  q('qmcTrN').textContent = `· ${st.R.length} dinilai · ${pend.length} menunggu`;
  if (!st.R.length) { const nx = pend.reduce((m, s) => Math.min(m, s.t0 + s.H * s.dt), Infinity); setH(el, `<div class="qmc-sub">Belum ada prediksi yang selesai dinilai. ${C.trkAuto ? 'Pencatatan otomatis aktif — prediksi pertama dinilai setelah horizonnya lewat' + (Number.isFinite(nx) ? ` (paling cepat ${hhmm(nx)} WIB, ${nx > now ? 'sekitar ' + durTxt(nx - now) + ' lagi' : 'segera'})` : '') + '.' : 'Aktifkan “Catat otomatis” atau tekan “Catat sekarang”.'} Halaman harus tetap terbuka (atau dibuka lagi sebelum data candle lama habis) agar prediksi bisa dinilai.</div>`); return; }
  const gap = st.sp - st.sy, small = st.n < 60;
  let verdict = small ? `Sampel masih kecil (${st.n} level) — anggap indikatif saja.` : Math.abs(gap) <= 0.04 ? '✓ Peluang sentuh yang diprediksi sejalan dengan frekuensi nyata.' : gap > 0 ? `⚠ Model cenderung OPTIMIS: memprediksi sentuh ${pc(st.sp)} tapi nyatanya ${pc(st.sy)}. Coba turunkan skala volatilitas (mis. ×${Math.max(0.6, C.vol - 0.1).toFixed(2)}).` : `⚠ Model cenderung PESIMIS: memprediksi sentuh ${pc(st.sp)} tapi nyatanya ${pc(st.sy)}. Coba naikkan skala volatilitas (mis. ×${Math.min(1.6, C.vol + 0.1).toFixed(2)}).`;
  const chips = [['Prediksi dinilai', `${st.R.length} · ${st.n} level`], ['Rata-rata prediksi vs nyata', `${pc(st.sp)} vs ${pc(st.sy)}`], ['Selisih kalibrasi (ECE)', `${(st.ece * 100).toFixed(1)} poin`], ['Skill vs tebakan rata-rata', st.skill == null ? '—' : sgn(st.skill)], ['Pita 50% / 90% tercakup', st.bn ? `${pc(st.c50)} / ${pc(st.c90)}` : '—'], ['Arah benar (|P↑−50%| ≥ 5)', st.dn ? `${pc(st.dir)} (n=${st.dn})` : '—'], ['Error median', st.err == null ? '—' : st.err.toFixed(2) + ' ATR']];
  const rel = st.bins.map((b, i) => b.n ? `<div class="qmc-r qmc-r5r"><span>${i * 10}–${i * 10 + 10}%</span><span>${b.n}</span><span>${pc(b.sp / b.n)}</span><span class="qmc-pb two"><i class="pr" style="--w:${(b.sp / b.n * 100).toFixed(0)}%"></i><i class="ob" style="--w:${(b.sy / b.n * 100).toFixed(0)}%"></i></span><b class="${Math.abs(b.sp / b.n - b.sy / b.n) <= 0.08 ? 'pos' : 'neg'}">${pc(b.sy / b.n)}</b></div>` : '').join('');
  const kdr = Object.keys(st.kd).map(k => { const o = st.kd[k]; return `<span class="qmc-kd"><b>${KL[k] || k}</b> ${o.n} · pred ${pc(o.sp / o.n)} · nyata ${pc(o.sy / o.n)}</span>`; }).join('');
  const rows = st.R.slice(-6).reverse().map(s => {
    const kk = s.k || 1, hit = s.r.h.reduce((a, b) => a + (b ? 1 : 0), 0), n = s.L.length, avg = s.L.reduce((a, l) => a + l[1], 0) / n, c = s.r.c, in50 = c >= s.b[1] && c <= s.b[3], in90 = c >= s.b[0] && c <= s.b[4];
    const idx = s.L.map((l, i) => i).sort((a, b) => s.L[b][0] - s.L[a][0]), stp = Math.max(1, Math.ceil(idx.length / 10));
    const ch = idx.filter((_, k) => k % stp === 0).map(i => `<span class="qmc-cc ${s.r.h[i] ? 'y' : 'n'}" title="prediksi ${pc(s.L[i][1])}, ${s.r.h[i] ? 'tersentuh' : 'tidak tersentuh'}">${fp(s.L[i][0] * kk, s.px * kk)} · ${pc(s.L[i][1])} ${s.r.h[i] ? '✓' : '✗'}</span>`).join('');
    return `<div class="qmc-ba"><div class="qmc-bb1"><b>Before</b> ${dtm(s.ts)} WIB · ${esc(s.s)} ${esc(s.f)} +${s.H}c · harga ${fp(s.px * kk, s.px * kk)} · pita 90% ${fp(s.b[0] * kk, s.px * kk)}–${fp(s.b[4] * kk, s.px * kk)} · P↑ ${pc(s.u)}</div><div class="qmc-bb2"><b>After</b> hasil ${fp(c * kk, s.px * kk)} (${sgn((c / s.px - 1) * 100)}%) · ${in50 ? 'dalam pita 50% ✓' : in90 ? 'dalam pita 90% ◐' : 'di luar pita 90% ✗'} · level tersentuh ${hit}/${n} (prediksi rata-rata ${pc(avg)})</div><div class="qmc-cch">${ch}</div></div>`; }).join('');
  setH(el, `<div class="qmc-kv qmc-kv3">${chips.map(c => `<div><span>${c[0]}</span><b>${c[1]}</b></div>`).join('')}</div><div class="qmc-sub">${verdict}</div>
    <div class="qmc-sub"><b>Tabel kalibrasi</b> — peluang yang diprediksi vs frekuensi tersentuh sebenarnya (hijau = selisih ≤ 8 poin)</div>
    <div class="qmc-tw"><div class="qmc-r qmc-r5r qmc-th"><span>Prediksi</span><span>n</span><span>Rata-rata</span><span>Prediksi ▮ / Nyata ▮</span><span>Nyata</span></div>${rel}</div>
    <div class="qmc-kds">${kdr}</div><div class="qmc-sub"><b>Before / After terbaru</b></div>${rows}`);
}
q('qmcTrNow').onclick = () => { const S = ST.sim, api = ST.api; if (!S || !api) { setMsg('Simulasi belum siap.'); return; } const ok = trackLog(S, ST.P, api.Q, true); setMsg(ok ? 'Prediksi dicatat — akan dinilai otomatis setelah horizon lewat.' : 'Prediksi untuk candle ini sudah tercatat.'); paintTrack(); };
q('qmcTrClr').onclick = () => { if (!TR.snaps.length || confirm('Hapus semua riwayat prediksi & penilaian?')) { TR.snaps = []; saveTR(); paintTrack(); } };
q('qmcTrExp').onclick = () => { try { const b = new Blob([JSON.stringify({ exported: new Date().toISOString(), snapshots: TR.snaps }, null, 1)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'monte-carlo-tracker.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); } catch (e) { setMsg('Ekspor gagal di perangkat ini.'); } };

/* ---------- kartu & tabel ---------- */
function bar(v) { const w = clamp(Math.abs(v), 0, 1) * 50; return `<i class="qmc-bb ${v >= 0 ? 'p' : 'n'}" style="--w:${w}%"></i>`; }
const DOT = { iso: 'iso', sup: 'sup', dem: 'dem', zm: 'zm', liq: 'liq', grid: 'grid', key: 'key', custom: 'custom', plen: 'plen', plsl: 'plsl', pltp: 'pltp' };
function paintCards() {
  const S = ST.sim, api = ST.api; if (!S || !api) return;
  const Q = api.Q, H = S.H, px = S.px0, A = S.atr, med = S.p50[H], mdA = (med - px) / A, pUp = S.pUp[H], P = ST.P;
  const dir = pUp >= .55 && mdA >= .1 ? 'NAIK' : pUp <= .45 && mdA <= -.1 ? 'TURUN' : 'SIDEWAYS', dcls = dir === 'NAIK' ? 'pos' : dir === 'TURUN' ? 'neg' : '';
  /* KPI */
  const cand = ST.lv.filter(l => l.near && ['zone', 'liq', 'custom', 'key', 'plan'].includes(l.kind)), pool = cand.length ? cand : ST.lv;
  const upL = pool.filter(l => l.up).sort((a, b) => a.p - b.p)[0], dnL = pool.filter(l => !l.up).sort((a, b) => b.p - a.p)[0];
  const lvK = (t, l, cl) => [t, l ? f2(l.p) : '—', l ? `${l.label} · sentuh <b>${pc(l.pt)}</b> · ${(Math.abs(l.p - px) / A).toFixed(1)} ATR · ${distTxt(Math.abs(l.p - px), px, Q.sym)}` : 'tidak ada level aktif', cl];
  const kp = [
    ['Harga sekarang', f2(Q.px > 0 ? Q.px : px), `${Q.sym} · ${Q.tf} · ATR ${f2(A)}${C.lock && ST.cyc ? ' · prediksi dari ' + f2(px) : ''}`, ''],
    [`Ekspektasi +${H} candle`, f2(med), `median · ${sgn(mdA)} ATR (${sgn((med / px - 1) * 100)}%) · ≈ ${durTxt(H * S.dt)}`, dcls],
    ['Rentang 50% jalur', `${f2(S.p25[H])} – ${f2(S.p75[H])}`, `90%: ${f2(S.p05[H])} – ${f2(S.p95[H])}`, ''],
    ['Peluang naik / turun', `${pc(pUp)} / ${pc(1 - pUp)}`, `arah dominan: ${dir}`, dcls],
    lvK('Level atas terdekat', upL, 'pos'), lvK('Level bawah terdekat', dnL, 'neg')
  ];
  setH(q('qmcK'), kp.map(k => `<div class="qmc-k"><span>${k[0]}</span><b class="${k[3]}">${k[1]}</b><small>${k[2]}</small></div>`).join(''));

  /* tabel peluang sentuh */
  const k1 = Math.max(1, Math.ceil(H / 4)), k2 = Math.max(1, Math.ceil(H / 2));
  const lv = ST.lv.slice().sort((a, b) => b.p - a.p); let rowsH = '', shown = false;
  const nowRow = `<div class="qmc-now"><span>▶ Harga sekarang</span><b>${f2(px)}</b></div>`;
  lv.forEach(l => { if (!shown && l.p < px) { rowsH += nowRow; shown = true; }
    rowsH += `<div class="qmc-r qmc-r8 ${ST.hl === l.id ? 'hl' : ''}" data-id="${esc(l.id)}"><span class="qmc-lbl" title="${esc(l.label)}"><i class="qmc-dot d-${DOT[l.cls] || 'grid'}"></i>${esc(l.label)}</span><b>${f2(l.p)}</b><span>${l.up ? '+' : '−'}${(Math.abs(l.p - px) / A).toFixed(2)} ATR<small>${distTxt(Math.abs(l.p - px), px, Q.sym)}</small></span><span>${pc(l.p1)}</span><span>${pc(l.p2)}</span><span class="qmc-pb"><i style="--w:${(l.pt * 100).toFixed(0)}%"></i><em>${pc(l.pt)}</em></span><span>${l.tMed ? `+${l.tMed}c · ${durTxt(l.tMed * S.dt)}` : '—'}</span><span>${pc(l.pClose)}</span></div>`; });
  if (!shown) rowsH += nowRow;
  let sh2 = 0; for (let t = 1; t <= H; t++) sh2 += S.sigPath[t] * S.sigPath[t]; const sigH = Math.sqrt(sh2) * px, pp = pipOf(Q.sym), ac = ST.ac;
  const hint = ` · 1σ horizon ≈ ${distTxt(sigH, px, Q.sym)} (100 ${uLab(Q.sym)} = ${(100 * pp / sigH).toFixed(1)}σ)`;
  const acs = !C.autoCal ? '' : ac && ac.on ? ` · kalibrasi otomatis AKTIF (n=${ac.n})` : ` · kalibrasi otomatis menunggu data (${ac ? ac.n : 0}/120 level)`;
  q('qmcLvSub').textContent = `· dalam +${H} candle (≈ ${durTxt(H * S.dt)})${hint}${acs} · ${lv.length} level`;
  setH(q('qmcLv'), lv.length ? `<div class="qmc-tw"><div class="qmc-r qmc-r8 qmc-th"><span>Level</span><span>Harga</span><span>Jarak</span><span>Sentuh +${k1}c</span><span>Sentuh +${k2}c</span><span>Sentuh +${H}c</span><span>Median waktu</span><span>Close lewat</span></div>${rowsH}</div>${pp && 100 * pp > 4 * sigH ? `<div class="qmc-sub" style="color:var(--amber)">⚠ Horizon ${H} candle (≈ ${durTxt(H * S.dt)}) terlalu pendek untuk 100 ${uLab(Q.sym)} (= ${(100 * pp / sigH).toFixed(1)}σ). Gunakan <b>Pemindai peluang</b> di atas atau horizon yang lebih panjang.</div>` : ''}<div class="qmc-sub">Sentuh = peluang harga menyentuh level (termasuk wick). Median waktu = kapan biasanya tersentuh bila memang tersentuh. Close lewat = peluang candle <i>ditutup</i> melewati level di akhir horizon.</div>` : `<div class="qmc-sub">Tidak ada level yang dipilih. Aktifkan salah satu level di “Level &amp; rencana yang digambar”.</div>`);

  /* arah & rencana */
  const cm = P.comp, why = [];
  why.push(`Bias data ${sgn(P.bias)} (${P.bias >= .15 ? 'condong naik' : P.bias <= -.15 ? 'condong turun' : 'netral'}): ${cm.hasStr ? `tekanan buyer ${P.buyer.toFixed(0)}%` : 'tekanan dari taker candle'}, harga ${px >= P.ema ? 'di atas' : 'di bawah'} EMA${Q.emaN || 50}, momentum ${cm.mom >= .1 ? 'naik' : cm.mom <= -.1 ? 'turun' : 'datar'}.`);
  why.push(`Pada +${H} candle: median ${sgn(mdA)} ATR, peluang naik ${pc(pUp)}; 90% jalur berakhir di ${f2(S.p05[H])} – ${f2(S.p95[H])}.`);
  const i50u = isoLevel(S, 0.5, true), i50d = isoLevel(S, 0.5, false); why.push(`Harga realistis dalam horizon ini: peluang 50% menyentuh ${f2(i50u)} (atas) atau ${f2(i50d)} (bawah).`);
  const planRow = (p, tag) => !p ? '' : `<div class="qmc-r qmc-r7"><b class="${p.side === 'BUY' ? 'pos' : 'neg'}">${tag || p.side}</b><span>${f2(p.entry)}</span><span class="neg">${f2(p.sl)}</span><span class="pos">${f2(p.tp)}</span><span>${pc(p.pTP)}</span><span>${pc(p.pSL)}</span><b class="${p.ev >= 0 ? 'pos' : 'neg'}">${sgn(p.ev)}R</b></div>`;
  const th = `<div class="qmc-r qmc-r7 qmc-th"><span>Sisi</span><span>Entry</span><span>SL</span><span>TP</span><span>P(TP)</span><span>P(SL)</span><span>EV</span></div>`;
  let body = '';
  if (PM() === 'hide') body = `<div class="qmc-sub">Rencana entry / SL / TP disembunyikan — fokus pada peluang sentuh level. Pilih <b>Otomatis</b> atau <b>Custom</b> di “Level &amp; rencana yang digambar” bila ingin menguji rencana.</div>`;
  else {
    if (PM() === 'auto') { const best = bestPlan(), gr = grade(best); body += `<div class="qmc-vd ${gr !== 'N' ? best.side : 'N'}"><span class="qmc-badge ${gr !== 'N' ? best.side : 'N'}">${gr !== 'N' ? `${best.side === 'BUY' ? '▲ BUY' : '▼ SELL'} · ${gr === 'A' ? 'KUAT' : 'SEDANG'}` : 'NETRAL'}</span><em>${gr !== 'N' ? `EV ${sgn(best.ev)}R · P(TP) ${pc(best.pTP)}` : 'Tidak ada edge statistik yang jelas'}</em></div><div class="qmc-tw">${th}${ST.plans.map(p => planRow(p)).join('')}</div><div class="qmc-sub">SL ${C.slk.toFixed(1)}×ATR, TP ${C.rr.toFixed(1)}R, masuk di harga pasar. Bila SL dan TP tersentuh di candle yang sama, SL dianggap lebih dulu.</div>`; }
    if (PM() === 'custom') { const c = ST.cplan; body += c ? `<div class="qmc-vd ${c.side}"><span class="qmc-badge ${c.side}">${c.side === 'BUY' ? '▲ BUY' : '▼ SELL'} custom</span><em>EV ${sgn(c.ev)}R ± ${c.se.toFixed(2)} · RR ${c.rr.toFixed(2)}</em></div><div class="qmc-tw">${th}${planRow(c, c.side)}</div><div class="qmc-sub">${c.pFill < 0.995 ? `Peluang entry terisi ${pc(c.pFill)} · ` : 'Entry di harga pasar · '}P(TP) ${pc(c.pTP)} · P(SL) ${pc(c.pSL)} · belum selesai di akhir horizon ${pc(c.pOpen)}.</div>` : `<div class="qmc-sub">${esc(ST.cerr || 'Isi SL dan TP di “Level & rencana yang digambar”.')}</div>`; }
    if (ST.cls) { const c = ST.cls; body += `<div class="qmc-sub">Uji sinyal klasik — ${c.side} ${c.state === 'READY' ? 'SIAP' : c.state === 'WATCH' ? 'PANTAU' : 'MENDEKATI'}${c.grade ? ' · ' + esc(c.grade) : ''} · skor ${c.score}${c.pFill < 0.995 ? ` · entry terisi ${pc(c.pFill)}` : ''}</div><div class="qmc-tw">${planRow(c)}</div><div class="qmc-sub">${c.ev >= 0.08 ? '✓ Simulasi mendukung rencana klasik.' : c.ev < 0 ? '✕ Simulasi tidak mendukung rencana klasik (EV negatif).' : '◐ Dukungan simulasi lemah (EV mendekati nol).'}</div>`; }
  }
  setH(q('qmcSig'), `<div class="qmc-vd N"><span class="qmc-badge ${dir === 'NAIK' ? 'BUY' : dir === 'TURUN' ? 'SELL' : 'N'}">Arah: ${dir}</span><em>peluang naik ${pc(pUp)} · median ${sgn(mdA)} ATR @+${H}c</em></div><ul class="qmc-why">${why.map(w => `<li>${esc(w)}</li>`).join('')}</ul>${body}`);

  /* ekspektasi harga */
  const ks = Array.from(new Set([1, 2, 3, Math.round(H / 4), Math.round(H / 2), H].filter(k => k >= 1 && k <= H))).sort((a, b) => a - b);
  setH(q('qmcExp'), `<div class="qmc-tw"><div class="qmc-r qmc-r6 qmc-th"><span>Candle</span><span>Waktu WIB</span><span>Median</span><span>50%</span><span>90%</span><span>P↑</span></div>${ks.map(k => `<div class="qmc-r qmc-r6"><b>+${k}</b><span>${hhmm(S.t0 + k * S.dt)}</span><b class="${S.p50[k] >= px ? 'pos' : 'neg'}">${f2(S.p50[k])}</b><span>${f2(S.p25[k])}–${f2(S.p75[k])}</span><span>${f2(S.p05[k])}–${f2(S.p95[k])}</span><span class="${S.pUp[k] >= .5 ? 'pos' : 'neg'}">${pc(S.pUp[k])}</span></div>`).join('')}</div><div class="qmc-sub">Waktu = penutupan candle ke-N (candle berjalan = +1). Pita 50% memuat separuh jalur simulasi; 90% memuat sembilan dari sepuluh.</div>`);

  /* data */
  const cal = ST.cal, g = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`;
  const cb = (v, nom) => { const d = v - nom; return `${pc(v)} <small class="${Math.abs(d) <= .07 ? 'pos' : 'neg'}">(target ${pc(nom)})</small>`; };
  const calTxt = cal === undefined ? '<div class="qmc-sub">Menghitung uji historis…</div>' : !cal ? '<div class="qmc-sub">Uji historis belum bisa dihitung (candle kurang untuk horizon ini).</div>' :
    `<div class="qmc-kv">${g('Uji walk-forward', cal.n + ' titik')}${g('Pita 50% tercakup', cb(cal.c50, .5))}${g('Pita 90% tercakup', cb(cal.c90, .9))}${g('Arah bias benar (|bias| ≥ 0,35)', cal.dir == null ? '—' : `${pc(cal.dir)} <small>(n=${cal.dn}, naik ${pc(cal.base)})</small>`)}</div><div class="qmc-sub">${cal.c90 < .82 ? '⚠ Pita 90% sering terlampaui di data historis — model cenderung meremehkan risiko; naikkan skala volatilitas.' : cal.c90 > .97 ? 'Pita 90% terlalu lebar di data historis — boleh turunkan skala volatilitas.' : '✓ Pita probabilitas cukup terkalibrasi pada data historis pair ini.'} ${cal.dn && cal.dn < 30 ? 'Sampel arah masih kecil — jangan terlalu dipercaya.' : ''}</div>`;
  setH(q('qmcData'), `<div class="qmc-datag"><div><div class="qmc-kv">${g('Candle terpakai', P.m + ' (' + Q.tf + ')')}${g('σ model / σ jangka panjang', `${pc(P.sig0, 3)} / ${pc(P.sLR, 3)}`)}${g('Skew · kurtosis residu', `${sgn(P.sk)} · ${sgn(P.ku, 1)}`)}${g('Simulasi · horizon', `${S.N.toLocaleString('id-ID')} · ${H} candle`)}${g('Pola sesi', P.smOk ? `Asia ×${P.sm[0].toFixed(2)} · LDN ×${P.sm[1].toFixed(2)} · NY ×${P.sm[2].toFixed(2)}` : 'tidak dipakai (TF besar / data kurang)')}${g('Zona dalam simulasi', S.zones.length ? S.zones.length + (C.zone ? '' : ' (dimatikan)') : '0')}${g('Kalibrasi otomatis', !C.autoCal ? 'mati' : ST.ac && ST.ac.on ? `aktif · a=${ST.ac.a.toFixed(2)} · b=${ST.ac.b.toFixed(2)} (n=${ST.ac.n})` : `menunggu data (${ST.ac ? ST.ac.n : 0}/120 level)`)}${g('Pola volatilitas', SCN.how ? 'jam-per-minggu (H1 42 hari)' : P.smOk ? 'sesi Asia/London/NY' : 'tidak dipakai')}</div>
    <div class="qmc-sub">Komponen bias (−1 … +1)</div>
    <div class="qmc-bi"><span>${cm.hasStr ? 'Tekanan buyer/seller' : 'Taker candle'}</span>${bar(cm.press)}<b>${sgn(cm.press)}</b></div>
    <div class="qmc-bi"><span>Tren vs EMA</span>${bar(cm.trend)}<b>${sgn(cm.trend)}</b></div>
    <div class="qmc-bi"><span>Momentum</span>${bar(cm.mom)}<b>${sgn(cm.mom)}</b></div>
    <div class="qmc-bi tot"><span>Bias gabungan</span>${bar(P.bias)}<b>${sgn(P.bias)}</b></div></div><div><div class="qmc-sub"><b>Uji historis walk-forward</b> (model dijalankan mundur pada candle terkumpul)</div>${calTxt}</div></div>`);

  /* chip level kustom */
  const cu = CU[Q.sym] || [];
  setH(q('qmcCust'), cu.length ? cu.map((c, i) => { const l = ST.lv.find(x => x.kind === 'custom' && x.ci === i); return `<span class="qmc-cchip"><i class="qmc-dot d-custom"></i><b>${esc(c.l || 'Level')}</b> ${f2(c.p)}${l ? ` · <em>${pc(l.pt)}</em>` : ''}<button type="button" data-i="${i}" aria-label="Hapus level">×</button></span>`; }).join('') : `<span class="qmc-sub">Belum ada level kustom untuk ${esc(Q.sym)}.</span>`);
  paintTrack();
}


/* ---------- Pencatat reaksi zona (berjalan diam-diam): respect / break candle / FVG / IFVG ---------- */
const RX = { ev: LS('react', []), pend: LS('reactp', []), last: {}, recent: {}, W: 10, K: 1.0 };
if (!Array.isArray(RX.ev)) RX.ev = []; if (!Array.isArray(RX.pend)) RX.pend = [];
const saveRX = () => { SS('react', RX.ev.slice(-800)); SS('reactp', RX.pend.slice(-60)); };
function fvgAt(c, i) { if (i < 2 || !c[i] || !c[i - 2]) return null; if (c[i].l > c[i - 2].h) return { dir: 'bull', lo: c[i - 2].h, hi: c[i].l }; if (c[i].h < c[i - 2].l) return { dir: 'bear', lo: c[i].h, hi: c[i - 2].l }; return null; }
/* zona yang dipantau: SnD dari mesin + SnR (swing high/low terbuka) */
function rxZones(Q, px, A) {
  const out = [], seen = new Set(), lim = 6 * A;
  (Q.zones || []).concat(Q.all || []).forEach(z => { if (!z || z.broken || !(z.top > z.bot) || seen.has(z.key)) return; seen.add(z.key); const sup = z.type === 'S', dist = sup ? z.bot - px : px - z.top; if (dist > lim || dist < -A) return; out.push({ kind: 'D', s: sup ? 'S' : 'D', bot: z.bot, top: z.top, near: sup ? z.bot : z.top, far: sup ? z.top : z.bot, hold: Number.isFinite(z.hold) ? Math.round(z.hold) : null, tier: z.tier, dist }); });
  ((Q.ana && Q.ana.liq && Q.ana.liq.open) || []).forEach(o => { if (!(o.price > 0)) return; const sup = o.price > px, h = 0.1 * A, dist = Math.abs(o.price - px); if (dist > lim) return; out.push({ kind: 'R', s: sup ? 'S' : 'D', bot: o.price - h, top: o.price + h, near: sup ? o.price - h : o.price + h, far: sup ? o.price + h : o.price - h, hold: null, dist }); });
  return out.sort((a, b) => a.dist - b.dist).slice(0, 14);
}
function rxResolve(p, c, lastIdx) {
  const i0 = c.findIndex(k => k.t === p.t0); if (i0 < 0) return 'X'; const sup = p.s === 'S', A = p.atr; let fvgReact = false;
  for (let i = i0; i <= lastIdx && i <= i0 + RX.W; i++) {
    const k = c[i], beyond = sup ? k.c > p.far + 0.05 * A : k.c < p.far - 0.05 * A;
    if (beyond) { let ifvg = false; for (let j = Math.max(2, i - 15); j <= i && !ifvg; j++) { const g = fvgAt(c, j); if (!g || (sup ? g.dir !== 'bear' : g.dir !== 'bull')) continue; if (g.hi >= p.bot - 0.3 * A && g.lo <= p.top + 0.3 * A && (sup ? k.c > g.hi : k.c < g.lo)) ifvg = true; } return ifvg ? 'BI' : 'B'; }
    const g = fvgAt(c, i); if (g && (sup ? g.dir === 'bear' : g.dir === 'bull')) fvgReact = true;
    const ref = i === i0 ? k.c : (sup ? k.l : k.h); /* candle sentuhan: ukur dari close (low/high bisa terjadi sebelum sentuhan) */
    if ((sup ? p.near - ref : ref - p.near) >= RX.K * A) return fvgReact ? 'RF' : 'R';
  }
  return lastIdx >= i0 + RX.W ? 'X' : null;
}
function rxScan(api) {
  const Q = api.Q, c = Q.c; if (!c || c.length < 60 || !Q.tf || !(Q.px > 0)) return; const lastIdx = c.length - 2, kk = Q.sym + '|' + Q.tf, lastT = c[lastIdx].t, dt = c[lastIdx].t - c[lastIdx - 1].t; let ch = false;
  for (let n = RX.pend.length - 1; n >= 0; n--) { const p = RX.pend[n]; if (p.sym !== Q.sym || p.tf !== Q.tf) continue; const out = rxResolve(p, c, lastIdx); if (out === null) continue; RX.pend.splice(n, 1); if (out !== 'X') RX.ev.push({ t: p.t0, s: p.sym, f: p.tf, k: p.kind, z: p.s, o: out, h: p.hold }); ch = true; }
  const prevT = RX.last[kk]; RX.last[kk] = lastT; if (prevT == null || lastT <= prevT || lastT - prevT > 3 * dt) { if (ch) { if (RX.ev.length > 800) RX.ev.splice(0, RX.ev.length - 800); saveRX(); } return; } /* hanya candle baru yang berurutan (tanpa backfill agar tidak bias) */
  const cur = c[lastIdx], prev = c[lastIdx - 1], A = Q.atr > 0 ? Q.atr : Math.max(1e-9, cur.h - cur.l);
  rxZones(Q, prev.c, A).forEach(z => {
    const sup = z.s === 'S', touched = sup ? (prev.h < z.bot && cur.h >= z.bot) : (prev.l > z.top && cur.l <= z.top); if (!touched) return;
    const key = `${Q.sym}|${Q.tf}|${z.kind}${z.s}|${z.near.toFixed(3)}`; if (RX.recent[key] && lastT - RX.recent[key] < (RX.W + 3) * dt) return; RX.recent[key] = lastT;
    RX.pend.push({ sym: Q.sym, tf: Q.tf, t0: cur.t, kind: z.kind, s: z.s, near: z.near, far: z.far, bot: z.bot, top: z.top, hold: z.hold, atr: A }); ch = true;
  });
  if (ch) { for (let n = RX.pend.length - 1; n >= 0; n--) { const p = RX.pend[n]; if (p.sym !== Q.sym || p.tf !== Q.tf) continue; const out = rxResolve(p, c, lastIdx); if (out === null) continue; RX.pend.splice(n, 1); if (out !== 'X') RX.ev.push({ t: p.t0, s: p.sym, f: p.tf, k: p.kind, z: p.s, o: out, h: p.hold }); } if (RX.ev.length > 800) RX.ev.splice(0, RX.ev.length - 800); saveRX(); }
}
function rxTick() { try { (window.__QDI || []).forEach(a => rxScan(a)); } catch (e) { console.error('qmc rx', e); } }
setInterval(rxTick, 3000);
window.__QMC_RX = { RX, rxScan, rxTick };
function rxStats(sym, tf) {
  let evs = RX.ev.filter(e => e.s === sym && e.f === tf), scope = `${sym} ${tf}`; if (evs.length < 15) { const e2 = RX.ev.filter(e => e.s === sym); if (e2.length > evs.length) { evs = e2; scope = `${sym} semua TF`; } }
  const mk = () => ({ n: 0, R: 0, RF: 0, B: 0, BI: 0 }), T = mk(), M = { D: { S: mk(), D: mk() }, R: { S: mk(), D: mk() } }, K = { D: mk(), R: mk() };
  evs.forEach(e => { [T, K[e.k], M[e.k] && M[e.k][e.z]].forEach(o => { if (o) { o.n++; o[e.o]++; } }); });
  return { T, M, K, scope, pend: RX.pend.filter(p => p.sym === sym && p.tf === tf).length };
}
const rxResp = (o, prior) => (o.R + o.RF + 8 * prior) / (o.n + 8); /* tingkat respect, dihaluskan ke prior */
/* meter keyakinan arah (indeks 0-100) */
function meterCalc() {
  const S = ST.sim, api = ST.api; if (!S || !api) return null; const Q = api.Q, H = S.H, px = Q.px > 0 ? Q.px : S.px0, A = S.atr, pUp = S.pUp[H];
  const st = trackStats(s => s.s === Q.sym && s.f === Q.tf), rx = rxStats(Q.sym, Q.tf), dir = pUp >= 0.57 ? 'up' : pUp <= 0.43 ? 'dn' : 'flat', zs = rxZones(Q, px, A);
  const ahead = (sup) => zs.filter(z => (z.s === 'S') === sup && (sup ? z.bot - px : px - z.top) >= -0.2 * A).sort((a, b) => a.dist - b.dist)[0];
  const info = z => z ? { z, o: rx.M[z.kind][z.s], pr: rxResp(rx.M[z.kind][z.s], z.hold != null ? z.hold / 100 : 0.5) } : null;
  const supA = info(ahead(true)), demA = info(ahead(false));
  let e1, e2 = 0.5, why = '';
  if (dir === 'flat') { e1 = clamp(1 - Math.abs(pUp - 0.5) / 0.07, 0, 1) * 0.6; if (supA && demA) { e2 = (supA.pr + demA.pr) / 2; why = 'zona atas & bawah cenderung menahan harga'; } }
  else { e1 = clamp(Math.abs(pUp - 0.5) / 0.25, 0, 1);
    if (dir === 'up') { if (supA && supA.z.dist <= 3 * A) { e2 = 1 - supA.pr; why = `Supply/SnR di atas ${(supA.pr * 100).toFixed(0)}% menahan → ${(e2 * 100).toFixed(0)}% tembus`; } else if (demA) { e2 = demA.pr; why = `Demand/SnR di bawah ${(demA.pr * 100).toFixed(0)}% menahan`; } }
    else { if (demA && demA.z.dist <= 3 * A) { e2 = 1 - demA.pr; why = `Demand/SnR di bawah ${(demA.pr * 100).toFixed(0)}% menahan → ${(e2 * 100).toFixed(0)}% tembus`; } else if (supA) { e2 = supA.pr; why = `Supply/SnR di atas ${(supA.pr * 100).toFixed(0)}% menahan`; } } }
  const e3 = st.dn >= 20 ? clamp((st.dir - 0.4) / 0.3, 0, 1) : 0.5, evidence = rx.T.n >= 20 || st.dn >= 20;
  let pct = 100 * (0.4 * e1 + 0.4 * e2 + 0.2 * e3); pct = clamp(pct, 3, evidence ? 97 : 62);
  return { pct, dir, e1, e2, e3, why, rx, st, evidence, supA, demA };
}
function paintMeter() {
  const m = meterCalc(), P = q('qmcMtP'); if (!m || !P) return; const lv = m.pct >= 60 ? 'hi' : m.pct >= 35 ? 'mid' : 'lo', word = lv === 'hi' ? 'Tinggi' : lv === 'mid' ? 'Sedang' : 'Rendah', mt = q('qmcMeter');
  const txt = m.pct.toFixed(0) + '%'; if (P.textContent !== txt) P.textContent = txt; q('qmcMtF').style.setProperty('--w', m.pct.toFixed(1) + '%'); if (mt.dataset.lv !== lv) mt.dataset.lv = lv;
  q('qmcMtW').textContent = word; q('qmcMtK').textContent = m.dir === 'flat' ? 'Keyakinan skenario SIDEWAYS' : 'Keyakinan arah ' + (m.dir === 'up' ? 'NAIK' : 'TURUN');
  setH(q('qmcMtParts'), `<span title="Seberapa tegas simulasi Monte Carlo condong ke satu arah">MC ${(m.e1 * 100).toFixed(0)}%</span><span title="Seberapa mendukung perilaku zona SnD/SnR di depan harga">Zona ${(m.e2 * 100).toFixed(0)}%</span><span title="Rapor tebakan arah dari tracker (netral 50% bila belum cukup riwayat)">Rapor ${(m.e3 * 100).toFixed(0)}%</span>${m.evidence ? '' : '<span class="w" title="Riwayat reaksi &amp; tebakan masih sedikit sehingga indeks dibatasi maks 62%">data awal · maks 62%</span>'}${m.why ? `<small>${esc(m.why)}</small>` : ''}`);
  const rx = m.rx, T = rx.T, f = (o, nm) => o.n ? `<span class="qmc-rxc"><b>${nm}</b> respect <i class="${(o.R + o.RF) / o.n >= 0.5 ? 'pos' : 'neg'}">${pc((o.R + o.RF) / o.n)}</i> (${o.R + o.RF}/${o.n}) · FVG ${o.RF} · break ${o.B + o.BI} (IFVG ${o.BI})</span>` : `<span class="qmc-rxc"><b>${nm}</b> belum ada sentuhan</span>`;
  setH(q('qmcRx'), `<div class="qmc-rxh">🔎 Catatan reaksi live <small>${esc(rx.scope)} · mencatat diam-diam tiap harga menyentuh zona</small></div><div class="qmc-rxl">${f(rx.K.D, 'SnD')}${f(rx.K.R, 'SnR')}<span class="qmc-rxc"><b>Dipantau</b> ${rx.pend} sentuhan menunggu hasil</span></div>${T.n ? '' : '<div class="qmc-rxn">Belum ada sentuhan zona yang selesai dinilai — biarkan halaman terbuka, catatan terkumpul sendiri dan keyakinan makin tajam.</div>'}`);
}
setInterval(() => { if (C.mode === 'mc' && VIEW.classList.contains('active') && !document.hidden) { try { paintMeter(); } catch (e) { console.error('qmc meter', e); } } }, 1000);


/* ---------- Peluang gerak jauh (≥50 pip): horizon ini + 1/4/12/24 jam ---------- */
function anyTouch(S, T) { let c = 0; const U = S.px0 + T, D = S.px0 - T; for (let p = 0; p < S.N; p++) if (S.pmax[p] >= U || S.pmin[p] <= D) c++; return c / S.N; }
function paintFar() {
  const el = q('qmcFarB'); if (!el) return; const S = ST.sim, api = ST.api; if (!S || !api) { setH(el, ''); return; }
  const Q = api.Q, gold = isGold(Q.sym); q('qmcFarL').textContent = gold ? 'Target (pip, pisah koma)' : 'Target (poin, pisah koma)';
  const tg = scanTargets(api); if (!tg.length) { setH(el, ''); return; }
  const H = S.H, dur = durTxt(H * S.dt), u = uSize(Q.sym), lab = uLab(Q.sym); let sh2 = 0; for (let t = 1; t <= H; t++) sh2 += S.sigPath[t] * S.sigPath[t]; const sigH = Math.sqrt(sh2) * S.px0;
  const R = SCN.res && SCN.sym === Q.sym ? SCN.res : null, cols = [['1 jam', 2], ['4 jam', 4], ['12 jam', 6], ['24 jam', 7]];
  const cell = p => p == null ? '<span class="qmc-fc na">…</span>' : `<span class="qmc-fc" style="--p:${Math.round(clamp(p, 0, 1) * 72)}%">${p < 0.005 ? '<1%' : pc(p)}</span>`;
  const rows = tg.map(t => { const pn = anyTouch(S, t.T), r = R ? R.rows.find(x => Math.abs(x.t.T - t.T) < 1e-9) : null; const k = t.T / sigH; return `<div class="qmc-far-r"><b>${t.lab}<small>${k.toFixed(1)}σ horizon ini</small></b>${cell(pn)}${cols.map(c => cell(r ? r.any[c[1]] : null)).join('')}</div>`; }).join('');
  setH(el, `<div class="qmc-far-t"><div class="qmc-far-r qmc-far-h"><span>Target ±</span><span>${dur} (horizon ini)</span>${cols.map(c => `<span>${c[0]}</span>`).join('')}</div>${rows}</div><div class="qmc-sub">Dalam ${dur}, gerak normal (1σ) ≈ <b>${distTxt(sigH, S.px0, Q.sym)}</b>.${anyTouch(S, tg[0].T) < 0.1 ? ` Target ${tg[0].lab} berpeluang kecil di horizon ini — itu hasil hitungan, bukan batas model.` : ''} Kolom jam memakai candle M15/H1 dan menunjukkan kapan target besar mulai realistis. Angka = peluang menyentuh ±target (salah satu arah).${R ? '' : ' <i>Memuat data jam dari Binance…</i>'}</div>`);
}


/* ---------- Struktur & Target trade: SnR/SnD + FVG/IFVG (M15/H1 + chart) -> satu target searah ---------- */
function atrArr(c) { const n = c.length, a = new Float64Array(n); let at = 0; for (let i = 0; i < n; i++) { const tr = i ? Math.max(c[i].h - c[i].l, Math.abs(c[i].h - c[i - 1].c), Math.abs(c[i].l - c[i - 1].c)) : c[i].h - c[i].l; at = i < 14 ? (at * i + tr) / (i + 1) : (at * 13 + tr) / 14; a[i] = at; } return a; }
function structOf(c, tf) {
  const n = c.length, out = []; if (n < 30) return out; const at = atrArr(c);
  for (let i = 2; i < n - 1; i++) {
    const a = c[i - 2], b = c[i]; let g = null; if (b.l > a.h) g = { dir: 'bull', lo: a.h, hi: b.l }; else if (b.h < a.l) g = { dir: 'bear', lo: b.h, hi: a.l };
    if (!g || g.hi - g.lo < 0.35 * at[i]) continue;
    let entered = false, flipped = false;
    for (let j = i + 1; j < n; j++) { const k = c[j]; if (g.dir === 'bull') { if (k.l <= g.hi) entered = true; if (k.c < g.lo) { flipped = true; break; } } else { if (k.h >= g.lo) entered = true; if (k.c > g.hi) { flipped = true; break; } } }
    out.push({ kind: flipped ? 'IFVG' : 'FVG', dir: g.dir, lo: g.lo, hi: g.hi, tf, unfilled: !entered, flipped });
  }
  for (let i = 3; i < n - 4; i++) {
    if (c[i].h > Math.max(c[i - 1].h, c[i - 2].h, c[i - 3].h) && c[i].h >= Math.max(c[i + 1].h, c[i + 2].h, c[i + 3].h)) { let sw = false; for (let j = i + 4; j < n; j++) if (c[j].h > c[i].h) { sw = true; break; } if (!sw) out.push({ kind: 'SNR', dir: 'hi', lo: c[i].h, hi: c[i].h, tf }); }
    if (c[i].l < Math.min(c[i - 1].l, c[i - 2].l, c[i - 3].l) && c[i].l <= Math.min(c[i + 1].l, c[i + 2].l, c[i + 3].l)) { let sw = false; for (let j = i + 4; j < n; j++) if (c[j].l < c[i].l) { sw = true; break; } if (!sw) out.push({ kind: 'SNR', dir: 'lo', lo: c[i].l, hi: c[i].l, tf }); }
  }
  return out;
}
const HS = { key: '', v: [] };
function htfStruct(api) {
  const Q = api.Q, ofs = Q.ofs || 0, ok = SCN.sym === Q.sym, l15 = ok && SCN.k15 ? SCN.k15[SCN.k15.length - 2][0] : 0, l1h = ok && SCN.k1h ? SCN.k1h[SCN.k1h.length - 2][0] : 0, lc = Q.c && Q.c.length > 1 ? Q.c[Q.c.length - 2].t : 0, key = [Q.sym, Q.tf, l15, l1h, lc, Math.round(ofs * 100)].join('|');
  if (HS.key === key) return HS.v; let v = [];
  try { if (l15) v = v.concat(structOf(toC(SCN.k15, ofs), 'M15')); if (l1h) v = v.concat(structOf(toC(SCN.k1h, ofs), 'H1')); if (Q.tf !== '15m' && Q.tf !== '1h' && Q.c.length > 60) v = v.concat(structOf(Q.c.slice(-600), String(Q.tf).toUpperCase())); } catch (e) { console.error('qmc struct', e); }
  HS.key = key; HS.v = v; return v;
}
function targetPlan(S, Q) {
  const api = ST.api, px0 = S.px0, pxL = Q.px > 0 ? Q.px : px0, A = S.atr, u = uSize(Q.sym), lab = uLab(Q.sym), minD = Math.max(1, C.minTgt) * u, ac = ST.ac, rx = rxStats(Q.sym, Q.tf), H = S.H, tfL = String(Q.tf).toUpperCase();
  const items = [], seen = new Set();
  (Q.zones || []).concat(Q.all || []).forEach(z => { if (!z || z.broken || !(z.top > z.bot) || seen.has(z.key)) return; seen.add(z.key); const sup = z.type === 'S'; items.push({ kind: 'SND', role: sup ? 'res' : 'sup', lo: z.bot, hi: z.top, hold: Number.isFinite(z.hold) ? Math.round(z.hold) : null, tf: tfL, label: `${sup ? 'Supply' : 'Demand'} ${z.tier === 'M' ? 'M' : 'S'} ${tfL}` }); });
  ((Q.ana && Q.ana.liq && Q.ana.liq.open) || []).forEach(o => { if (o.price > 0) items.push({ kind: 'SNR', role: o.price > pxL ? 'res' : 'sup', lo: o.price, hi: o.price, tf: tfL, label: `${o.type} ${o.kind}` }); });
  htfStruct(api).forEach(x => {
    if (x.kind === 'SNR') items.push({ kind: 'SNR', role: x.dir === 'hi' ? 'res' : 'sup', lo: x.lo, hi: x.hi, tf: x.tf, label: `Swing ${x.dir === 'hi' ? 'high' : 'low'} ${x.tf}` });
    else if (x.kind === 'FVG' && x.unfilled) { if (x.dir === 'bear' && pxL < x.lo) items.push({ kind: 'FVG', role: 'magnetUp', lo: x.lo, hi: x.hi, tf: x.tf, label: `FVG bearish ${x.tf} belum terisi` }); else if (x.dir === 'bull' && pxL > x.hi) items.push({ kind: 'FVG', role: 'magnetDn', lo: x.lo, hi: x.hi, tf: x.tf, label: `FVG bullish ${x.tf} belum terisi` }); }
    else if (x.kind === 'IFVG') { if (x.dir === 'bull' && pxL < x.lo) items.push({ kind: 'IFVG', role: 'res', lo: x.lo, hi: x.hi, tf: x.tf, label: `IFVG ${x.tf} (resistance)` }); else if (x.dir === 'bear' && pxL > x.hi) items.push({ kind: 'IFVG', role: 'sup', lo: x.lo, hi: x.hi, tf: x.tf, label: `IFVG ${x.tf} (support)` }); }
  });
  const resp = it => { const m = rx.M[it.kind === 'SND' ? 'D' : 'R'][it.role === 'res' ? 'S' : 'D']; return rxResp(m, it.hold != null ? it.hold / 100 : 0.5); };
  const TB = { SND: 0.9, IFVG: 0.85, FVG: 0.8, SNR: 0.7, MIN: 0.25 };
  const build = up => {
    const out = items.filter(it => up ? ((it.role === 'res' || it.role === 'magnetUp') && it.lo >= pxL + minD) : ((it.role === 'sup' || it.role === 'magnetDn') && it.hi <= pxL - minD)).map(it => Object.assign({}, it, { price: up ? it.lo : it.hi }));
    out.push({ kind: 'MIN', role: 'min', lo: up ? pxL + minD : pxL - minD, hi: up ? pxL + minD : pxL - minD, price: up ? pxL + minD : pxL - minD, tf: '', label: `Jarak minimum ${C.minTgt} ${lab}` });
    const dirProb = up ? S.pUp[H] : 1 - S.pUp[H];
    const sup = items.filter(it => up ? ((it.role === 'sup' || it.role === 'magnetDn') && it.hi <= pxL + 0.2 * A && it.hi >= pxL - 4 * A) : ((it.role === 'res' || it.role === 'magnetUp') && it.lo >= pxL - 0.2 * A && it.lo <= pxL + 4 * A)).sort((a, b) => up ? b.hi - a.hi : a.lo - b.lo)[0] || null;
    const sc = out.map(c => {
      const p = calP(touch(S, c.price), ac), obs = items.filter(it => (up ? (it.role === 'res' && it.lo > pxL + 0.1 * A && it.lo < c.price - 0.05 * A) : (it.role === 'sup' && it.hi < pxL - 0.1 * A && it.hi > c.price + 0.05 * A))).map(it => ({ it, r: resp(it) })).sort((a, b) => up ? a.it.lo - b.it.lo : b.it.hi - a.it.hi);
      let clear = 1; obs.forEach(o => { if (o.it.kind !== 'SND') clear *= (1 - 0.5 * o.r); }); /* zona SnD sudah ikut dalam simulasi */
      return Object.assign(c, { p, obs, clear, score: p * (0.55 + 0.25 * TB[c.kind] + 0.1 * clear + 0.1 * (sup ? 1 : 0)) });
    }).filter(c => c.p > 0.002).sort((a, b) => b.score - a.score);
    return { best: sc[0] || null, sup, dirProb };
  };
  const U = build(true), D = build(false); if (!U.best && !D.best) return null;
  const vU = U.best ? U.best.score * (0.85 + 0.3 * U.dirProb) : -1, vD = D.best ? D.best.score * (0.85 + 0.3 * D.dirProb) : -1, pref = ST.dp ? ST.dp.up : S.pUp[H] >= 0.5;
  let up = vU >= vD; if (U.best && D.best && Math.abs(vU - vD) / Math.max(vU, vD) < 0.12) up = pref; /* selisih tipis: ikut arah garis ekspektasi */
  const W = up ? U : D, O = up ? D : U, c = W.best, price = c.price;
  /* level batal (invalidasi): struktur terdekat di belakang harga */
  const back = items.filter(it => up ? ((it.role === 'sup' || it.role === 'magnetDn') && it.hi < pxL - 0.5 * A && it.hi > pxL - 5 * A) : ((it.role === 'res' || it.role === 'magnetUp') && it.lo > pxL + 0.5 * A && it.lo < pxL + 5 * A)).sort((a, b) => up ? b.hi - a.hi : a.lo - b.lo)[0];
  let inval = back ? (up ? back.lo - 0.15 * A : back.hi + 0.15 * A) : (up ? pxL - 1.5 * A : pxL + 1.5 * A); if (up ? inval >= px0 : inval <= px0) inval = up ? px0 - 1.5 * A : px0 + 1.5 * A;
  const plan = (up ? price > px0 : price < px0) ? evalPlan(S, up ? 'BUY' : 'SELL', px0, inval, price) : null, ls = levelStats(S, price), cal = v => calP(v, ac);
  return { up, price, pips: Math.abs(price - pxL) / u, p: c.p, pRaw: touch(S, price), p1: cal(ls.p1), p2: cal(ls.p2), tMin: ls.tMed ? ls.tMed * S.dt / 60000 : null, kind: c.kind, label: c.label, tf: c.tf, item: c, obs: c.obs.slice(0, 3), support: W.sup, inval, backLabel: back ? back.label : null, plan, dirProb: W.dirProb, alt: O.best ? { up: !up, price: O.best.price, p: O.best.p, label: O.best.label, pips: Math.abs(O.best.price - pxL) / u } : null, lab, minTgt: C.minTgt };
}

/* ---------- Ringkasan sederhana (bahasa awam) ---------- */
function wordP(p) { return p >= 0.7 ? 'sangat mungkin' : p >= 0.4 ? 'mungkin' : p >= 0.15 ? 'kecil' : 'sangat kecil'; }
function paintSummary() {
  const el = q('qmcSum'); if (!el) return; const S = ST.sim, api = ST.api;
  if (!S || !api) { setH(q('qmcSumTop'), `<div class="qmc-sm-head"><div class="qmc-sm-k">KESIMPULAN</div><div class="qmc-sm-t">Menunggu data…</div><div class="qmc-sm-s">${esc(ST.msg || '')}</div></div>`); setH(el, ''); return; }
  const Q = api.Q, H = S.H, px = S.px0, pxL = Q.px > 0 ? Q.px : S.px0, A = S.atr, ac = ST.ac, dur = durTxt(H * S.dt), pUp = S.pUp[H], med = S.p50[H], str = Math.abs(pUp - 0.5), cy = C.lock && ST.cyc ? ST.cyc : null, win = cy ? `sampai ${hhmm(cy.end)} (${dur})` : `dalam ${dur} ke depan`;
  const st = trackStats(s => s.s === Q.sym && s.f === Q.tf), dirProven = st.dn >= 30 && st.dir >= 0.6, dirBad = st.dn >= 20 && st.dir < 0.52;
  const dir = pUp >= 0.57 ? 'up' : pUp <= 0.43 ? 'dn' : 'flat';
  const iso = (t, up) => isoLevel(S, calInv(t, ac), up), u50 = iso(0.5, true), d50 = iso(0.5, false);
  const head = dir === 'up' ? `Cenderung NAIK, area tujuan sekitar ${f2(med)}` : dir === 'dn' ? `Cenderung TURUN, area tujuan sekitar ${f2(med)}` : `Cenderung SIDEWAYS di sekitar ${f2(S.p25[H])} – ${f2(S.p75[H])}`;
  const icon = dir === 'up' ? '↗' : dir === 'dn' ? '↘' : '↔';
  const sub = `${win.charAt(0).toUpperCase() + win.slice(1)}: separuh simulasi berakhir di ${f2(S.p25[H])} – ${f2(S.p75[H])}, dan 9 dari 10 berakhir di ${f2(S.p05[H])} – ${f2(S.p95[H])}.`;
  /* peta tujuan */
  const lad = []; [[0.75, 'terdekat'], [0.5, 'realistis'], [0.25, 'jauh'], [0.10, 'ekstrem'], [0.03, 'sangat jauh']].forEach(([t, w]) => { lad.push({ price: iso(t, true), p: t, up: true, lab: `Naik · ${w}` }); lad.push({ price: iso(t, false), p: t, up: false, lab: `Turun · ${w}` }); });
  ST.lv.filter(l => l.kind === 'custom').forEach(l => lad.push({ price: l.p, p: l.pt, up: l.up, lab: l.label || 'Level Anda' }));
  const dpS = ST.dp;
  const L = lad.filter(l => Math.abs(l.price - pxL) > 1e-9).sort((a, b) => b.price - a.price); let rows = '', shown = false;
  const nowR = `<div class="qmc-lad now"><span>▶ Harga sekarang</span><b>${f2(pxL)}</b></div>`;
  L.forEach(l => { if (!shown && l.price < pxL) { rows += nowR; shown = true; } rows += `<div class="qmc-lad ${l.up ? 'u' : 'd'}${dpS && l.up !== dpS.up ? ' dim' : ''}"><span class="qmc-lad-l">${l.up ? '▲' : '▼'} ${esc(l.lab)}<small><b>${f2(l.price)}</b> · ${distTxt(Math.abs(l.price - pxL), pxL, Q.sym)}</small></span><span class="qmc-lad-b"><i style="--w:${(clamp(l.p, 0, 1) * 100).toFixed(0)}%"></i></span><span class="qmc-lad-p"><b>${pc(l.p)}</b><em>${wordP(l.p)}</em></span></div>`; }); if (!shown) rows += nowR;
  /* pergerakan besar (pemindai) */
  let big = ''; const R = SCN.res; if (R && SCN.sym === Q.sym) { const r = R.rows.find(x => x.t.v === 100) || R.rows[Math.min(1, R.rows.length - 1)]; if (r) { const ci = SC_COLS.findIndex(c => c[0] === '4 jam'); if (ci >= 0) big = `Gerakan besar: peluang harga menyentuh ±${r.t.lab} dalam 4 jam ≈ <b>${pc(r.any[ci])}</b> (salah satu arah).`; } }
  /* rapor alat */
  const cell = (ok, txt) => `<span class="qmc-tr ${ok}">${txt}</span>`;
  const lvTxt = st.n >= 100 ? (Math.abs(st.sp - st.sy) <= 0.05 ? cell('good', `Peluang level: prediksi ${pc(st.sp)} vs nyata ${pc(st.sy)} — cukup akurat`) : cell('warn', `Peluang level: prediksi ${pc(st.sp)} vs nyata ${pc(st.sy)} — ${st.sp > st.sy ? 'agak optimis' : 'agak pesimis'}`)) : cell('na', `Peluang level: belum cukup riwayat (${st.n}/100 level)`);
  const dirTxt = st.dn >= 20 ? (dirProven ? cell('good', `Tebakan arah: ${pc(st.dir)} benar (n=${st.dn}) — mulai terbukti`) : cell(dirBad ? 'bad' : 'warn', `Tebakan arah: ${pc(st.dir)} benar (n=${st.dn}) — belum terbukti, jangan dijadikan satu-satunya dasar`)) : cell('na', `Tebakan arah: belum cukup riwayat (${st.dn}/20)`);
  const bandTxt = st.bn >= 12 ? cell(st.c90 >= 0.8 ? 'good' : 'warn', `Rentang 90% tepat ${pc(st.c90)} (n=${st.bn})`) : cell('na', 'Rentang: menunggu riwayat');
  setH(q('qmcSumTop'), `<div class="qmc-sm-arrow ${dir}">${icon}</div><div class="qmc-sm-head"><div class="qmc-sm-k">KESIMPULAN · ${esc(Q.sym)} · ${cy ? 'prediksi ' + hhmm(cy.at) + ' → ' + hhmm(cy.end) : dur + ' ke depan'}</div><div class="qmc-sm-t">${head}</div><div class="qmc-sm-s">${sub}</div></div>`); paintMeter();

  const tg = ST.tgt, labU = uLab(Q.sym); let tgtHtml = '';
  if (tg) {
    const mc = meterCalc(), rate = tg.p >= 0.6 ? 'peluang bagus' : tg.p >= 0.45 ? 'peluang cukup' : tg.p >= 0.3 ? 'peluang lemah' : 'peluang rendah', rq = tg.p >= 0.6 ? 'good' : tg.p >= 0.45 ? 'ok' : 'bad';
    const wl = { SND: `zona SnD, tahan ${tg.item.hold != null ? tg.item.hold + '%' : '—'}`, SNR: 'swing SnR yang belum tersapu', FVG: 'gap (imbalance) belum terisi — harga cenderung kembali mengisinya', IFVG: 'FVG yang sudah ditembus kini menjadi level pantul', MIN: 'tidak ada struktur di jarak ini, memakai jarak minimum' }[tg.kind];
    const why = [`<li><b>Struktur:</b> ${esc(tg.label)} @ ${f2(tg.price)} — ${wl}.</li>`];
    why.push(tg.obs.length ? `<li><b>Hambatan di jalan:</b> ${tg.obs.map(o => `${esc(o.it.label)} ${f2(o.it.lo)} (menahan ${pc(o.r)})`).join(' · ')}.</li>` : '<li><b>Jalan ke target:</b> tidak ada SnR/IFVG besar yang menghalangi.</li>');
    why.push(tg.support ? `<li><b>Penyangga di belakang harga:</b> ${esc(tg.support.label)} ${f2(tg.up ? tg.support.hi : tg.support.lo)} — mendukung arah ${tg.up ? 'naik' : 'turun'}.</li>` : '<li><b>Penyangga:</b> belum ada struktur dekat di belakang harga.</li>');
    why.push(`<li><b>Arah:</b> peluang ${tg.up ? 'naik' : 'turun'} ${pc(tg.dirProb)}${mc ? ` · keyakinan ${mc.pct.toFixed(0)}%` : ''}.${tg.alt ? ` Sisi berlawanan: ${f2(tg.alt.price)} (${pc(tg.alt.p)}) — ${tg.alt.p < tg.p - 0.05 ? 'lebih lemah' : 'sebanding, jangan terlalu yakin'}.` : ''}</li>`);
    const rrWarn = tg.plan && tg.plan.rr < 1 ? `<div class="qmc-tg-warn">⚠ RR hanya ${tg.plan.rr.toFixed(1)}: level batal (${f2(tg.inval)}) jauh dibanding target — pertimbangkan SL Anda sendiri yang lebih dekat.</div>` : '';
    const warn = rrWarn + (tg.p < 0.4 ? `<div class="qmc-tg-warn">⚠ Peluang menyentuh target ≥${tg.minTgt} ${labU} dalam ${dur} hanya ${pc(tg.p)}. Untuk target sebesar ini horizon lebih panjang lebih realistis — lihat tabel <b>Peluang gerak jauh</b> (kolom jam) atau perpanjang horizon.</div>` : '');
    tgtHtml = `<div class="qmc-tg-card ${tg.up ? 'u' : 'd'}"><div class="qmc-tg-h"><span class="qmc-tg-dir">${tg.up ? '▲ NAIK' : '▼ TURUN'}</span><div><div class="qmc-tg-k">TARGET (≥ ${tg.minTgt} ${labU})</div><div class="qmc-tg-pxr"><b>${f2(tg.price)}</b><em>${tg.up ? '+' : '−'}${Math.round(tg.pips)} ${labU}</em></div></div></div>
      <div class="qmc-tg-pr ${rq}"><div class="qmc-tg-pb"><i style="--w:${(clamp(tg.p, 0, 1) * 100).toFixed(0)}%"></i></div><b>${pc(tg.p)}</b><span>${rate} tersentuh ${win}</span></div>
      <div class="qmc-tg-kv"><div><span>Waktu median</span><b>${tg.tMin ? '~' + durTxt(tg.tMin * 60000) : '—'}</b></div><div><span>Tercapai sebelum batal</span><b>${tg.plan ? pc(tg.plan.pTP) : '—'}</b></div><div><span>Level batal</span><b>${f2(tg.inval)}<small> ${distTxt(Math.abs(tg.inval - pxL), pxL, Q.sym)}</small></b></div><div><span>RR</span><b>${tg.plan ? tg.plan.rr.toFixed(1) : '—'}</b></div></div>
      <div class="qmc-tg-why"><div class="qmc-sm-t2" style="margin:8px 0 4px">Kenapa target ini?</div><ul>${why.join('')}</ul></div>${warn}
      <div class="qmc-sub">Target ≥ ${tg.minTgt} ${labU} membantu menghindari profit kecil / durasi sangat singkat (tick scalping) — tetap cek aturan prop firm Anda.</div></div>`;
  } else tgtHtml = '<div class="qmc-sub">Target belum bisa dihitung (data struktur belum siap).</div>';
  setH(el, `<div class="qmc-sm-bar" title="Dari ${S.N.toLocaleString('id-ID')} simulasi"><i class="up" style="width:${(pUp * 100).toFixed(1)}%"><b>${pc(pUp)}</b>&nbsp;<span class="qmc-bl">berakhir DI ATAS ${f2(px)}</span><span class="qmc-bs">naik</span></i><i class="dn" style="width:${((1 - pUp) * 100).toFixed(1)}%"><b>${pc(1 - pUp)}</b>&nbsp;<span class="qmc-bl">DI BAWAH</span><span class="qmc-bs">turun</span></i></div>
    <div class="qmc-sm-grid">
      <div class="qmc-sm-col"><div class="qmc-sm-t2" style="margin-top:8px">🎯 Target trade <small>satu arah, struktur SnR/SnD &amp; FVG/IFVG</small></div>${tgtHtml}
        <details class="qmc-lad-det"><summary>🗺 Peta level kedua arah (opsional)</summary><div class="qmc-sm-note">Peluang <b>menyentuh</b> level, bukan berakhir di sana. Level dekat hampir selalu tersentuh di <b>kedua arah</b> — itu ukuran jarak gerak, bukan arah.</div><div class="qmc-ladw">${rows}</div></details></div>
      <div class="qmc-sm-col">
        ${dpS ? `<div class="qmc-dp"><div class="qmc-sm-t2" style="margin-top:8px">📈 Garis ekspektasi searah <small>skenario arah dengan peluang terbesar</small></div><div class="qmc-dp-h ${dpS.up ? 'u' : 'd'}"><b>${dpS.up ? '▲ NAIK' : '▼ TURUN'} ${pc(dpS.p)}</b><span>${Math.abs(dpS.p - 0.5) >= 0.07 ? 'cukup condong' : dpS.p < 0.5 ? 'belum tegas — arah ditahan agar garis tidak bolak-balik' : 'belum tegas — selisih tipis'}</span></div><div class="qmc-dp-t">${dpS.marks.map(m => `<div class="qmc-dp-r"><span>${m.m} mnt</span><b>${f2(m.price)}</b><span class="${dpS.up ? 'pos' : 'neg'}">${dpS.up ? '+' : '−'}${distTxt(Math.abs(m.price - px), px, Q.sym)}</span><span>${pc(m.p)} ${dpS.up ? 'di atas' : 'di bawah'}</span></div>`).join('')}</div><div class="qmc-sub">Kurva = harga tengah (median) dari simulasi yang berakhir ${dpS.up ? 'naik' : 'turun'}; garis tipis = satu jalur representatif. Ini <b>skenario</b>, bukan ramalan pasti — makin tipis selisih peluangnya, makin lemah. ${C.lock ? 'Prediksi <b>dikunci per siklus</b>: tidak berubah sampai horizon berakhir, lalu dihitung ulang.' : 'Mode live: garis diperhalus dan arahnya tidak berbalik kecuali selisih peluang &gt; 2,5 poin.'}</div></div>` : ''}
        <div class="qmc-sm-t2">💡 Intinya</div>
        <ul class="qmc-sm-say"><li>Gerak realistis (peluang 50% tersentuh): ke atas sampai <b>${f2(u50)}</b>, ke bawah sampai <b>${f2(d50)}</b> — itu rentang, bukan arah.</li>${big ? `<li>${big}</li>` : ''}<li>Makin jauh levelnya, makin kecil peluang tersentuh. Ini <b>simulasi ${S.N.toLocaleString('id-ID')} jalur harga</b> dari data pasar terbaru, bukan ramalan pasti.</li></ul>
        <div class="qmc-sm-t2">🧪 Seberapa bisa dipercaya? <small>dinilai dari prediksi sebelumnya</small></div>
        <div class="qmc-sm-trust">${lvTxt}${bandTxt}${dirTxt}</div>
        <div class="qmc-sub">Paling berguna untuk melihat <b>seberapa jauh harga realistis bergerak</b> dan <b>peluang menyentuh level</b> — bukan untuk menebak arah saja. Selalu pasang SL.</div>
      </div>
    </div>`);
}
q('qmcLv').addEventListener('click', e => { const r = e.target.closest('[data-id]'); if (!r) return; ST.hl = ST.hl === r.dataset.id ? null : r.dataset.id; ST.dirty = true; try { paintCards(); } catch (x) { } });

/* ---------- kepala (harga live, status feed) ---------- */
function paintHead() {
  const api = ST.api; if (!api) return; const Q = api.Q;
  const a = q('qmcSym'), b = q('qmcTfTag'), c = q('qmcPx'), l = q('qmcLive');
  if (a.textContent !== Q.sym) a.textContent = Q.sym; if (b.textContent !== Q.tf) b.textContent = Q.tf;
  const px = Q.px ? f2(Q.px) : '—'; if (c.textContent !== px) c.textContent = px;
  let st = 'wait', tx = '◌ Memuat…'; if (Q.err) { st = 'bad'; tx = '✕ Gagal memuat'; } else if (Q.stale) { st = 'warn'; tx = '◐ Feed senyap'; } else if (Q.wsOk && Date.now() - (Q.lastMsg || 0) < 15000) { st = 'ok'; tx = '● Live'; } else if (Q.c && Q.c.length) { st = 'warn'; tx = '◐ Polling'; }
  if (l.className !== 'qmc-live ' + st) l.className = 'qmc-live ' + st; if (l.textContent !== tx) l.textContent = tx;
  q('qmcTf').querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.v === Q.tf));
  { const dd = TFMS_[Q.tf]; if (dd) q('qmcHm').querySelectorAll('button').forEach(b => { const m = +b.dataset.m, dis = m * 60000 / dd < 2; if (b.disabled !== dis) b.disabled = dis; b.classList.toggle('on', Math.abs(C.H * dd / 60000 - m) < 0.51); }); }
  const DTMS = { '1m': 60e3, '5m': 300e3, '15m': 900e3, '1h': 3600e3, '4h': 14400e3 }[Q.tf]; if (DTMS) q('qmcH').querySelectorAll('option').forEach(o => { const t = `${o.value} candle · ${durTxt(+o.value * DTMS)}`; if (o.textContent !== t) o.textContent = t; });
  if (!ST.sim) paintSummary();
  const nr = q('qmcNas'), isQ = /^QQQ/i.test(Q.sym); if (nr) { nr.hidden = !isQ; if (isQ) { const k = DK(Q.sym), st = k > 1 ? `Aktif: 1 QQQ = ${k.toFixed(2)} poin NAS100 · NAS100 ≈ ${(Q.px * k).toFixed(1)}. Samakan ulang bila selisih mulai terasa (rasio berubah pelan).` : 'Belum disamakan — angka masih dalam harga QQQ.'; const se = q('qmcNasSt'); if (se.textContent !== st) se.textContent = st; } }
  { const mu = q('qmcMinU'), ut = uLab(Q.sym); if (mu && mu.textContent !== ut) mu.textContent = ut; }
  const tl = q('qmcScTL'), want = isGold(Q.sym) ? 'Target (pip, pisah koma)' : 'Target (poin, pisah koma)'; if (tl && tl.textContent !== want) { tl.textContent = want; syncControls(); }
  { const cy = q('qmcCyc'), S0 = ST.sim, now = Date.now(), mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    if (cy && S0) { cy.hidden = false; const T = q('qmcCycT'), F = q('qmcCycF'), R = q('qmcCycR'), c = ST.cyc;
      if (C.lock && c) { const tot = Math.max(1, c.end - c.t0), left0 = c.end - now, fr = clamp(1 - left0 / tot, 0, 1), tx = `🔒 Prediksi ${hhmm(c.at)} → ${hhmm(c.end)} WIB · sisa ${mmss(left0)} · prediksi baru ${hhmm(c.end)}`; if (T.textContent !== tx) T.textContent = tx; F.style.setProperty('--w', (fr * 100).toFixed(1) + '%'); }
      else { const tx = '⚡ Mode live — dihitung ulang tiap 5 detik, garis akan berubah mengikuti data'; if (T.textContent !== tx) T.textContent = tx; F.style.setProperty('--w', '0%'); }
      const r = ST.lastRes && ST.lastRes.sym === Q.sym ? ST.lastRes : null, rt = r ? `Siklus lalu ${hhmm(r.at)}→${hhmm(r.end)}: prediksi ${r.up ? '▲' : '▼'} ${pc(r.p)} · hasil ${r.realUp ? '▲' : '▼'} (${distTxt(Math.abs(r.real - r.med), r.px0, Q.sym)} dari target) · ${r.up === r.realUp ? '✓ arah benar' : '✗ arah meleset'} · ${r.in50 ? 'dalam pita 50%' : r.in90 ? 'dalam pita 90%' : 'di luar pita 90%'}` : ''; if (R.textContent !== rt) R.textContent = rt; } else if (cy) cy.hidden = true; }
  const wk = q('qmcWk'), wn = weekendNote(Q.sym); if (wk) { wk.hidden = !wn; if (wn && wk.textContent !== '⏸ Akhir pekan — pasar emas tutup') { wk.textContent = '⏸ Akhir pekan — pasar emas tutup'; wk.title = wn; } }
  BAR.querySelectorAll('#qmcPair button').forEach(x => { const inst = instFor(x.dataset.v), s = inst ? inst.Q.sym : ''; const sm = x.querySelector('small'); if (sm && sm.textContent !== s) sm.textContent = s; });
}

/* ---------- chart ---------- */
let colCache = null, colAt = 0;
function colors() {
  const now = Date.now(); if (colCache && now - colAt < 1500) return colCache; const cs = getComputedStyle(document.documentElement), g = (n, d) => (cs.getPropertyValue(n).trim() || d);
  colAt = now; return colCache = { text: g('--text', '#eef3ff'), muted: g('--muted', '#a7b6dc'), faint: g('--faint', '#7384b4'), line: g('--line2', '#25345f'), green: g('--green', '#2df5a3'), red: g('--red', '#ff4b6e'), gold: g('--gold', '#ffc94a'), cyan: g('--cyan', '#35e0ff'), purple: g('--purple', '#a98bff'), amber: g('--amber', '#ffb02e'), surface: g('--surface', '#0d1428') };
}
const lvCol = (l, col) => ({ iso: col.cyan, sup: col.red, dem: col.green, zm: col.amber, liq: col.amber, grid: col.muted, key: col.purple, custom: col.gold, plen: col.text, plsl: col.red, pltp: col.green }[l.cls] || col.muted);
function draw() {
  const cv = q('qmcCv'), box = q('qmcBox'); if (!cv || !box) return; const W = box.clientWidth, HH = box.clientHeight; if (W < 60 || HH < 60) return;
  const d = Math.min(ML ? 1.5 : 2, devicePixelRatio || 1); if (cv.width !== Math.round(W * d) || cv.height !== Math.round(HH * d)) { cv.width = Math.round(W * d); cv.height = Math.round(HH * d); }
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, HH); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const col = colors(), S = ST.sim, api = ST.api;
  if (!S || !api) { g.fillStyle = col.muted; g.font = '12px sans-serif'; g.fillText(ST.msg || 'Menunggu data…', 16, 28); return; }
  const Q = api.Q, all = Q.c, small = W < 520, fs = small ? 9 : 10, nh = Math.min(C.hist, all.length), hist = all.slice(all.length - nh), H = S.H;
  const AX = small ? 52 : 62, HW = C.rp === 'off' || W < 600 ? 0 : Math.round(clamp(W * 0.13, 70, 130)), left = 4, pt = 14, pb = 22, plotW = W - AX - HW - left, ph = HH - pt - pb;
  const cw = plotW / (nh + H + 1), X = i => left + (i + 0.5) * cw, ko = clamp(Math.round((all[all.length - 1].t - S.t0) / S.dt), 0, H), ox = nh - 1 - ko, x0 = X(ox), nowX = X(nh - 1), px = S.px0;
  let lo = Infinity, hi = -Infinity; hist.forEach(k => { if (k.l < lo) lo = k.l; if (k.h > hi) hi = k.h; }); for (let t = 1; t <= H; t++) { if (S.p95[t] > hi) hi = S.p95[t]; if (S.p05[t] < lo) lo = S.p05[t]; } if (Q.px > hi) hi = Q.px; if (Q.px < lo) lo = Q.px;
  ST.lv.forEach(l => { if (l.kind === 'custom' || l.kind === 'plan') { const lim = 40 * S.atr; if (l.p > hi && l.p < hi + lim) hi = l.p; if (l.p < lo && l.p > lo - lim) lo = l.p; } });
  const pad = (hi - lo) * 0.07 || 1; lo -= pad; hi += pad; const Y = p => pt + (hi - p) / (hi - lo) * ph, xe = left + plotW;
  ST.geom = { left, plotW, pt, ph, lo, hi, HW, AX, W };
  g.save(); g.beginPath(); g.rect(0, 0, W, HH); g.clip();
  /* grid + sumbu harga */
  g.font = fs + 'px sans-serif'; g.lineWidth = 1; for (let i = 0; i <= 5; i++) { const y = Math.round(pt + ph * i / 5) + .5, p = hi - (hi - lo) * i / 5; g.globalAlpha = .18; g.strokeStyle = col.line; g.beginPath(); g.moveTo(left, y); g.lineTo(xe + HW, y); g.stroke(); g.globalAlpha = 1; g.fillStyle = col.muted; g.textAlign = 'right'; g.fillText(f2(p), W - 4, y + 3); }
  g.textAlign = 'left';
  g.globalAlpha = .05; g.fillStyle = col.cyan; g.fillRect(x0, pt, xe - x0, ph); g.globalAlpha = 1;
  g.strokeStyle = col.muted; g.globalAlpha = .55; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(Math.round(nowX) + .5, pt); g.lineTo(Math.round(nowX) + .5, pt + ph); g.stroke(); if (ko > 0) { g.strokeStyle = col.gold; g.beginPath(); g.moveTo(Math.round(x0) + .5, pt); g.lineTo(Math.round(x0) + .5, pt + ph); g.stroke(); } g.setLineDash([]); g.globalAlpha = 1;
  /* zona SnD (kotak) */
  S.zones.forEach(z => { if (C.view === 'simple' || (!C.lvZone && !C.zone)) return; if (z.top < lo || z.bot > hi) return; const c0 = z.tier === 'M' ? col.amber : z.sup ? col.red : col.green, y1 = Y(z.top), y2 = Y(z.bot), h = Math.max(2, y2 - y1); g.globalAlpha = .1; g.fillStyle = c0; g.fillRect(left, y1, plotW, h); g.globalAlpha = .5; g.strokeStyle = c0; g.lineWidth = 1; g.strokeRect(left + .5, y1 + .5, plotW - 1, h - 1); g.globalAlpha = .9; g.fillStyle = c0; g.font = '700 ' + (fs - .5) + 'px sans-serif'; g.fillText(`${z.sup ? 'SUPPLY' : 'DEMAND'} · tahan ${z.hold}%`, left + 4, Math.max(pt + 9, y1 + 10)); g.globalAlpha = 1; });
  /* pita kepercayaan */
  const band = (a, b, al, c0) => { g.beginPath(); g.moveTo(x0, Y(px)); for (let t = 1; t <= H; t++) g.lineTo(X(ox + t), Y(S[b][t])); for (let t = H; t >= 1; t--) g.lineTo(X(ox + t), Y(S[a][t])); g.closePath(); g.globalAlpha = al; g.fillStyle = c0; g.fill(); g.globalAlpha = 1; };
  band('p05', 'p95', .10, col.cyan); band('p25', 'p75', .18, col.cyan);
  ['p05', 'p95'].forEach(k => { g.beginPath(); g.moveTo(x0, Y(px)); for (let t = 1; t <= H; t++) g.lineTo(X(ox + t), Y(S[k][t])); g.globalAlpha = .45; g.strokeStyle = col.cyan; g.lineWidth = 1; g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; });
  if (C.paths && C.view !== 'simple') { const ns = ML ? 20 : 40, stp = Math.max(1, Math.floor(S.N / ns)); g.lineWidth = 1; for (let p = 0; p < S.N && p / stp < ns; p += stp) { const b = p * S.W1; g.beginPath(); g.moveTo(x0, Y(px)); for (let t = 1; t <= H; t++) g.lineTo(X(ox + t), Y(S.mat[b + t])); g.globalAlpha = .12; g.strokeStyle = S.mat[b + H] >= px ? col.green : col.red; g.stroke(); } g.globalAlpha = 1; }
  g.beginPath(); g.moveTo(x0, Y(px)); for (let t = 1; t <= H; t++) g.lineTo(X(ox + t), Y(S.mean[t])); g.strokeStyle = col.muted; g.lineWidth = 1.2; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]);
  g.beginPath(); g.moveTo(x0, Y(px)); for (let t = 1; t <= H; t++) g.lineTo(X(ox + t), Y(S.p50[t])); g.strokeStyle = col.gold; g.lineWidth = 2.2; g.stroke();
  hist.forEach((k, i) => { const x = X(i), up = k.c >= k.o, c0 = up ? col.green : col.red, bw = Math.max(1, cw * .66); g.strokeStyle = c0; g.fillStyle = c0; g.lineWidth = 1; g.beginPath(); g.moveTo(x, Y(k.h)); g.lineTo(x, Y(k.l)); g.stroke(); const y1 = Y(Math.max(k.o, k.c)), y2 = Y(Math.min(k.o, k.c)); g.fillRect(x - bw / 2, y1, bw, Math.max(1, y2 - y1)); });

  const yp = Math.round(Y(Q.px || px)) + .5; g.strokeStyle = col.text; g.globalAlpha = .5; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(left, yp); g.lineTo(xe + HW, yp); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  /* level + persentase peluang sentuh */
  const occ = []; const place = (y, force) => { for (const dy of [0, 12, -12, 24, -24, 36, -36]) { const yy = y + dy; if (yy < pt + 8 || yy > pt + ph - 2) continue; if (!occ.some(o => Math.abs(o - yy) < 12)) { occ.push(yy); return yy; } } return force ? y : null; };
  const order = { custom: 0, plan: 1, iso: 2, zone: 3, liq: 4, key: 5, grid: 6 };
  const tag = (txt, y, c0, force, hl, L) => { const yy = place(y, force); if (yy == null) return; g.font = '700 ' + (fs - .5) + 'px sans-serif'; const w = g.measureText(txt).width + 9, bx = L ? left + 3 : xe - w - 3; g.globalAlpha = .92; g.fillStyle = col.surface; g.fillRect(bx, yy - 9, w, 13); if (hl || L) { g.globalAlpha = 1; g.strokeStyle = c0; g.lineWidth = hl ? 1.2 : 1; g.strokeRect(bx + .5, yy - 8.5, w - 1, 12); } g.globalAlpha = 1; g.fillStyle = c0; g.textAlign = L ? 'left' : 'right'; g.fillText(txt, L ? bx + 4 : xe - 7, yy); g.textAlign = 'left'; };
  ST.lv.filter(l => l.p >= lo && l.p <= hi).sort((a, b) => (order[a.kind] - order[b.kind]) || (Math.abs(a.p - px) - Math.abs(b.p - px))).forEach(l => {
    const c0 = lvCol(l, col), y = Y(l.p), hl = ST.hl === l.id, pr = clamp(l.pt, 0, 1);
    if (l.kind !== 'zone' || hl) { g.strokeStyle = c0; g.globalAlpha = hl ? 1 : 0.28 + 0.55 * pr; g.lineWidth = hl ? 2 : 1.1; g.setLineDash(l.kind === 'iso' ? [5, 4] : l.kind === 'grid' || l.kind === 'key' ? [2, 4] : l.kind === 'plan' ? [7, 3] : []); g.beginPath(); g.moveTo(left, Math.round(y) + .5); g.lineTo(xe, Math.round(y) + .5); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    const txt = l.kind === 'iso' ? `${l.up ? '▲' : '▼'} ${pc(l.pt)} · ${f2(l.p)}` : `${l.label.replace(/ \((tahan|tembus).*\)$/, '')} · ${pc(l.pt)}`;
    tag(txt, y - 2, c0, l.kind === 'custom' || l.kind === 'plan' || hl, hl, l.kind === 'plan');
  });
  /* garis ekspektasi searah: kurva median skenario + satu jalur representatif */
  { const dp = ST.dp; if (C.dpath && dp && dp.H === H) { const dc = dp.up ? col.green : col.red, strong = Math.abs(dp.p - 0.5) >= 0.07;
    g.lineJoin = 'round'; g.beginPath(); g.moveTo(x0, Y(px)); for (let t = 1; t <= H; t++) g.lineTo(X(ox + t), Y(dp.rep[t])); g.strokeStyle = col.text; g.globalAlpha = 0.5; g.lineWidth = 1.2; g.stroke();
    g.beginPath(); g.moveTo(x0, Y(px)); for (let t = 1; t <= H; t++) g.lineTo(X(ox + t), Y(dp.med[t])); g.strokeStyle = dc; g.globalAlpha = strong ? 1 : 0.65; g.lineWidth = strong ? 3 : 2.2; g.setLineDash(strong ? [] : [7, 4]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    let mk = []; dp.marks.forEach((m, i) => { const xx = X(ox + m.t), last = i === dp.marks.length - 1; while (mk.length && last && xx - X(ox + mk[mk.length - 1].t) < 112) mk.pop(); if (!mk.length || last || xx - X(ox + mk[mk.length - 1].t) >= 112) mk.push(m); }); if (plotW < 420) mk = mk.slice(-1);
    mk.forEach((m, i) => { const x = X(ox + m.t), y = Y(m.price); g.fillStyle = col.surface; g.beginPath(); g.arc(x, y, 4.5, 0, 6.2832); g.fill(); g.strokeStyle = dc; g.lineWidth = 2; g.stroke();
      const txt = `${m.m}m · ${f2(m.price)} · ${pc(m.p)}`; g.font = '700 ' + (fs - .5) + 'px sans-serif'; const w = g.measureText(txt).width + 8, up = dp.up, ty = up ? y - 17 : y + 7, tx = clamp(x - w / 2, left + 2, xe - w - 2);
      g.globalAlpha = 0.9; g.fillStyle = col.surface; g.fillRect(tx, ty, w, 13); g.globalAlpha = 1; g.strokeStyle = dc; g.lineWidth = 1; g.strokeRect(tx + .5, ty + .5, w - 1, 12); g.fillStyle = col.text; g.textAlign = 'left'; g.fillText(txt, tx + 4, ty + 10); }); g.lineJoin = 'miter'; } }

  /* level kustom yang jauh di luar chart: tampilkan penanda di tepi */
  ST.lv.filter(l => l.kind === 'custom' && (l.p > hi || l.p < lo)).forEach((l, i) => { const up = l.p > hi, txt = `${up ? '▲' : '▼'} ${l.label} ${f2(l.p)} · ${pc(l.pt)} (di luar chart)`; g.font = '700 ' + (fs - .5) + 'px sans-serif'; const w = g.measureText(txt).width + 8, y = up ? pt + 3 + i * 14 : pt + ph - 16 - i * 14; g.globalAlpha = .92; g.fillStyle = col.surface; g.fillRect(xe - w - 3, y, w, 13); g.globalAlpha = 1; g.strokeStyle = col.gold; g.lineWidth = 1; g.strokeRect(xe - w - 2.5, y + .5, w - 1, 12); g.fillStyle = col.gold; g.textAlign = 'left'; g.fillText(txt, xe - w + 1, y + 10); });
  /* label harga sekarang di sumbu */
  g.fillStyle = col.gold; g.fillRect(W - AX + 1, yp - 8, AX - 2, 15); g.fillStyle = '#10131c'; g.font = '700 ' + fs + 'px sans-serif'; g.textAlign = 'right'; g.fillText(f2(Q.px || px), W - 5, yp + 3); g.textAlign = 'left';
  /* panel kanan: profil peluang sentuh / sebaran harga akhir */
  if (HW > 0) {
    const hx = xe + 6, wmax = HW - 12;
    if (C.rp === 'touch') {
      const NB = Math.max(24, Math.round(ph / 5)); g.globalAlpha = .13; g.strokeStyle = col.line; g.lineWidth = 1; [0.25, 0.5, 0.75, 1].forEach(f => { g.beginPath(); g.moveTo(hx + f * wmax, pt); g.lineTo(hx + f * wmax, pt + ph); g.stroke(); }); g.globalAlpha = 1;
      for (let b = 0; b < NB; b++) { const pa = lo + (b + 1) / NB * (hi - lo), pb2 = lo + b / NB * (hi - lo), pm = (pa + pb2) / 2, p = Math.abs(pm - px) < (hi - lo) / NB ? 1 : touch(S, pm), w = p * wmax, y1 = Y(pa), y2 = Y(pb2); g.globalAlpha = .55; g.fillStyle = pm >= px ? col.green : col.red; g.fillRect(hx, y1 + .5, w, Math.max(1, y2 - y1 - 1)); }
      g.globalAlpha = 1; g.fillStyle = col.muted; g.font = (fs - 1) + 'px sans-serif'; g.fillText('% sentuh', hx, pt + 8); g.fillText('25 50 75 100%', hx, pt + ph + 11);
    } else if (S.term) {
      const NB = Math.max(16, Math.round(ph / 7)), cnt = new Float32Array(NB), st = (hi - lo) / NB; for (let i = 0; i < S.term.length; i++) { const b = Math.floor((S.term[i] - lo) / st); if (b >= 0 && b < NB) cnt[b]++; } let mx = 1; for (let b = 0; b < NB; b++) if (cnt[b] > mx) mx = cnt[b];
      for (let b = 0; b < NB; b++) { if (!cnt[b]) continue; const pm = lo + (b + .5) * st, w = cnt[b] / mx * wmax, y1 = Y(lo + (b + 1) * st), y2 = Y(lo + b * st); g.globalAlpha = .55; g.fillStyle = pm >= px ? col.green : col.red; g.fillRect(hx, y1 + .5, w, Math.max(1, y2 - y1 - 1)); }
      g.globalAlpha = 1; [[S.p50[H], col.gold], [S.p25[H], col.cyan], [S.p75[H], col.cyan]].forEach(([p, c0]) => { if (p < lo || p > hi) return; g.strokeStyle = c0; g.lineWidth = 1.2; g.beginPath(); g.moveTo(hx - 3, Y(p)); g.lineTo(hx + wmax, Y(p)); g.stroke(); }); g.fillStyle = col.muted; g.font = (fs - 1) + 'px sans-serif'; g.fillText('Harga akhir +' + H + 'c', hx, pt + 8);
    }
  }
  /* sumbu waktu */
  g.fillStyle = col.muted; g.font = fs + 'px sans-serif'; g.textAlign = 'center'; const ty = HH - 6; g.fillText('SEKARANG', clamp(nowX, 28, xe - 28), ty); if (ko > 0) { g.fillStyle = col.gold; g.fillText('PREDIKSI ' + hhmm(S.t0), clamp(x0, 40, xe - 40), ty - 11); g.fillStyle = col.muted; }
  [.25, .5, .75, 1].forEach(f => { const t = Math.max(1, Math.round(H * f)), x = X(ox + t); if (x > xe - 12 && f < 1) return; g.fillText(hhmm(S.t0 + t * S.dt), clamp(x, 20, xe - 14), ty); });
  const ph0 = Math.floor(nh / 2); if (ph0 > 4) g.fillText(hhmm(hist[nh - 1 - ph0].t), X(nh - 1 - ph0), ty); g.textAlign = 'left';
  /* hover: peluang sentuh di harga kursor + detail candle */
  const hv = ST.hover; if (hv && hv.x >= left && hv.x <= xe) { const idx = Math.round((hv.x - left) / cw - .5), t = idx - ox, inY = hv.y >= pt && hv.y <= pt + ph, hp = hi - (hv.y - pt) / ph * (hi - lo);
    g.strokeStyle = col.text; g.globalAlpha = .35; g.lineWidth = 1; g.beginPath(); g.moveTo(X(idx), pt); g.lineTo(X(idx), pt + ph); g.stroke(); g.globalAlpha = 1;
    let lines = null;
    if (t >= 1 && t <= H) { lines = [`+${t} candle · ${hhmm(S.t0 + t * S.dt)} WIB`, `P95  ${f2(S.p95[t])}`, `P75  ${f2(S.p75[t])}`, `Median ${f2(S.p50[t])}`, `P25  ${f2(S.p25[t])}`, `P05  ${f2(S.p05[t])}`, `Naik ${pc(S.pUp[t])}`]; [S.p95[t], S.p75[t], S.p50[t], S.p25[t], S.p05[t]].forEach((p, i) => { g.fillStyle = i === 2 ? col.gold : col.cyan; g.beginPath(); g.arc(X(idx), Y(p), 3, 0, 6.2832); g.fill(); }); }
    else if (idx >= 0 && idx < nh) { const k = hist[idx]; lines = [hhmm(k.t) + ' WIB', `O ${f2(k.o)}`, `H ${f2(k.h)}`, `L ${f2(k.l)}`, `C ${f2(k.c)}`]; }
    if (inY) { const pr = Math.abs(hp - px) < 1e-9 ? 1 : touch(S, hp); g.strokeStyle = col.gold; g.globalAlpha = .6; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(left, hv.y); g.lineTo(xe, hv.y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; const tx = `${f2(hp)} · sentuh ${pc(pr)}`; g.font = '700 ' + fs + 'px sans-serif'; const w = g.measureText(tx).width + 10; g.fillStyle = col.gold; g.fillRect(left + 4, hv.y - 8, w, 15); g.fillStyle = '#10131c'; g.fillText(tx, left + 9, hv.y + 3); if (lines) lines.push(`@${f2(hp)}: sentuh ${pc(pr)}`); }
    if (lines) { g.font = '600 ' + fs + 'px sans-serif'; let w = 0; lines.forEach(s => { w = Math.max(w, g.measureText(s).width); }); w += 14; const h = lines.length * 13 + 8; let bx = X(idx) + 10, by = clamp(hv.y - h / 2, pt, pt + ph - h); if (bx + w > xe + HW) bx = X(idx) - w - 10; g.globalAlpha = .94; g.fillStyle = col.surface; g.fillRect(bx, by, w, h); g.globalAlpha = .8; g.strokeStyle = col.line; g.strokeRect(bx + .5, by + .5, w - 1, h - 1); g.globalAlpha = 1; lines.forEach((s, i) => { g.fillStyle = i === 0 ? col.gold : (s[0] === '@' ? col.cyan : col.text); g.fillText(s, bx + 7, by + 14 + i * 13); }); } }
  g.restore();
}
(function bindHover() {
  const box = q('qmcBox'); if (!box) return; const rel = e => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, set = e => { ST.hover = rel(e); ST.dirty = true; };
  box.addEventListener('pointermove', set); box.addEventListener('pointerleave', () => { ST.hover = null; ST.dirty = true; });
  box.addEventListener('pointerdown', e => { ST.pd = { x: e.clientX, y: e.clientY }; set(e); });
  box.addEventListener('pointerup', e => {
    const G = ST.geom; if (ST.pick && ST.pd && G && Math.hypot(e.clientX - ST.pd.x, e.clientY - ST.pd.y) < 8) { const p = rel(e); if (p.x >= G.left && p.x <= G.left + G.plotW && p.y >= G.pt && p.y <= G.pt + G.ph) { const price = G.hi - (p.y - G.pt) / G.ph * (G.hi - G.lo); if (addCustom(price, '')) setPick(false); } }
    if (e.pointerType === 'touch') setTimeout(() => { ST.hover = null; ST.dirty = true; }, 2500);
  });
})();

/* ---------- loop ---------- */
setInterval(() => { try { trackResolve(); } catch (e) { console.error('qmc resolve', e); } }, 5000);
setInterval(() => {
  if (!VIEW.classList.contains('active') || document.hidden) return;
  if (C.mode !== 'mc') return;
  try { compute(); paintHead(); } catch (e) { console.error('qmc', e); }
}, 1000);
(function loop(ts) { if (active() && (ST.dirty || (ts - (ST.last || 0) > 1000)) && ts - (ST.last || 0) > (ML ? 140 : 80)) { ST.dirty = false; ST.last = ts; try { draw(); } catch (e) { console.error('qmc draw', e); } } requestAnimationFrame(loop); })(0);
if (window.ResizeObserver) new ResizeObserver(() => { ST.dirty = true; }).observe(q('qmcBox'));
addEventListener('resize', () => { ST.dirty = true; });
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => { if (b.dataset.view === 'qdom') setTimeout(() => { ST.key = ''; ST.dirty = true; if (C.mode === 'mc') { try { compute(); paintHead(); } catch (e) { } } }, 80); }));
applyMode();
})();

