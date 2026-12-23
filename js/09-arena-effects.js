
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const FX = () => window.__FX;
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const M = n => FX().fmt.money(n);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lowAuto = reduce || (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || window.__MOBILE;
  let lowfx = localStorage.getItem('fx_low') !== null ? localStorage.getItem('fx_low') === '1' : !!lowAuto;

  /* ================= tilt 3D (kartu miring mengikuti kursor) ================= */
  if (fine && !reduce) {
    let cur = null;
    const off = t => { if (!t) return; t.classList.remove('on'); t.style.removeProperty('--rx'); t.style.removeProperty('--ry'); };
    document.addEventListener('pointermove', e => {
      if (lowfx) return;
      const t = e.target.closest ? e.target.closest('.tilt') : null;
      if (cur && cur !== t) off(cur);
      cur = t; if (!t) return;
      const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      t.style.setProperty('--ry', (x * 6).toFixed(2) + 'deg'); t.style.setProperty('--rx', (-y * 6).toFixed(2) + 'deg'); t.classList.add('on');
    }, { passive: true });
    document.addEventListener('pointerleave', () => { off(cur); cur = null; }, true);
  }

  /* ================= HUD game: HP / Shield / XP / rank ================= */
  const RANKS = [[1, 'LEGEND', '👑'], [.75, 'PLATINUM', '💠'], [.5, 'GOLD', '🥇'], [.25, 'SILVER', '🥈'], [0, 'BRONZE', '🥉'], [-1e9, 'RECRUIT', '🪖']];
  function streakOf(h) {
    const L = [...h].sort((a, b) => (b.closeTime || 0) - (a.closeTime || 0)).slice(0, 60);
    if (!L.length) return { n: 0, win: true };
    const win = (+L[0].netProfit || 0) > 0; let n = 0;
    for (const t of L) { const w = (+t.netProfit || 0) > 0; if (w !== win || (+t.netProfit || 0) === 0) break; n++; }
    return { n, win };
  }
  function updateGame() {
    const fx = FX(), a = fx.account, set = (id, v) => { const e = $(id); if (e) e.textContent = v; }, w = (id, f) => { const e = $(id); if (e) e.style.width = (clamp(f, 0, 1) * 100).toFixed(1) + '%'; };
    if (!a) { ['barHp', 'barSh', 'barXp'].forEach(i => w(i, 0)); ['valHp', 'valSh', 'valXp'].forEach(i => set(i, '—')); set('plRank', 'RANK —'); set('plStreak', ''); return; }
    const dLim = +a.dailyLossLimitPct || 0, oLim = +a.overallLossLimitPct || 0;
    const dUse = dLim > 0 ? (+a.dailyLossPct || 0) / dLim : 0, oUse = oLim > 0 ? (+a.overallLossPct || 0) / oLim : 0;
    const hp = clamp(1 - oUse, 0, 1), sh = clamp(1 - dUse, 0, 1);
    w('barHp', hp); w('barSh', sh);
    set('valHp', `${(hp * 100).toFixed(0)}% · ${M(Math.max(0, +a.overallRoomMoney || 0))}`);
    set('valSh', `${(sh * 100).toFixed(0)}% · ${M(Math.max(0, +a.dailyRoomMoney || 0))}`);
    const pp = fx.profitPctOf(a), tgt = +a.profitTargetPct || 0, xp = tgt > 0 && pp != null ? pp / tgt : 0;
    w('barXp', xp); set('valXp', pp == null ? '—' : `${pp.toFixed(2)}% / ${tgt || '—'}%`);
    const rk = RANKS.find(r => xp >= r[0]) || RANKS[RANKS.length - 1];
    set('plRank', `${rk[2]} ${rk[1]}`);
    const st = streakOf(fx.history);
    set('plStreak', st.n >= 3 ? (st.win ? `🔥 ${st.n} win streak` : `🧊 ${st.n} loss streak`) : '');
    $('barHp').parentElement.style.opacity = hp < .3 ? .9 : 1;
  }

  /* ================= quest board + integritas data ================= */
  function renderQuests() {
    const el = $('questBoard'); if (!el) return;
    const fx = FX(), a = fx.account; if (!a) { el.innerHTML = ''; return; }
    const s = fx.stats(), pp = fx.profitPctOf(a), tgt = +a.profitTargetPct || 0, oLim = +a.overallLossLimitPct || 0;
    const hp = oLim > 0 ? clamp(1 - (+a.overallLossPct || 0) / oLim, 0, 1) : 1, st = streakOf(fx.history), td = fx.tradingDays(), pf = +s.profitFactor || 0;
    const Q = [
      ['🎯 Capai target profit', pp == null ? '—' : `${pp.toFixed(2)}% / ${tgt}%`, tgt > 0 && pp != null ? pp / tgt : 0],
      ['❤ Jaga HP ≥ 50%', `${(hp * 100).toFixed(0)}%`, hp / .5],
      ['🔥 Win streak 3', `${st.win ? st.n : 0} / 3`, st.win ? st.n / 3 : 0],
      ['📅 Konsisten 5 hari trading', `${td} / 5`, td / 5],
      ['💎 Profit factor ≥ 1.5', pf ? pf.toFixed(2) : '—', pf / 1.5],
    ];
    el.innerHTML = Q.map(q => { const f = clamp(q[2], 0, 1); return `<div class="quest tilt ${f >= 1 ? 'done' : ''}"><div class="qt"><span>${q[0]}</span></div><div class="qv">${q[1]}</div><div class="riskbar"><i style="width:${(f * 100).toFixed(0)}%;background:${f >= 1 ? 'var(--green)' : 'var(--gold)'}"></i></div></div>`; }).join('');
  }
  function integrityHtml() {
    const fx = FX(), a = fx.account; if (!a) return '';
    const c = fx.coverage(); let cls = 'ok', ic = '🛰️', title = 'History lengkap & konsisten', msg;
    if (!c.trades && !c.dailyDocs) { cls = 'warn'; ic = '📭'; title = 'History belum tersinkron'; msg = 'Belum ada trade tertutup di Firestore. Kalender, portfolio, dan analitik akan kosong sampai EA mengirim riwayat (lihat cara melengkapi).'; }
    else if (c.gap == null) { cls = 'warn'; ic = '❔'; title = 'Modal acuan belum diketahui'; msg = `Tercatat ${c.trades} trade. EA belum mengirim modal acuan (InpInitialBalance), jadi kelengkapan riwayat tidak bisa diverifikasi.`; }
    else if (!c.ok) { cls = 'warn'; ic = '🧩'; title = 'History belum lengkap'; msg = `Tercatat ${c.trades} trade · ${c.days} hari · sejak ${c.firstDay || '—'}. Saldo awal hasil rekonstruksi <b>${M(c.recStart)}</b> ≠ modal acuan EA <b>${M(c.start)}</b> (selisih ${M(c.gap)}). Penyebab umum: trade lama belum pernah dikirim EA, atau ada deposit/withdraw/payout (tidak tercatat sebagai trade).`; }
    else msg = `${c.trades} trade · ${c.days} hari sejak ${c.firstDay || '—'}. Saldo awal rekonstruksi ${M(c.recStart)} cocok dengan modal acuan EA ${M(c.start)}.`;
    return `<div class="integrity card ${cls}"><div class="ic">${ic}</div><div><h4>${title}</h4><p>${msg}</p></div><button class="btn ${cls === 'warn' ? 'primary' : 'ghost'}" data-open-diag>Cara melengkapi</button></div>`;
  }
  function renderIntegrity() { const h = integrityHtml(); ['integrityCard', 'covBox'].forEach(id => { const e = $(id); if (e) e.innerHTML = h; }); }
  document.addEventListener('click', e => { if (e.target.closest('[data-open-diag]')) $('diagBtn').click(); });

  /* ================= ARENA 3D (Three.js) ================= */
  const Arena = (() => {
    let T = null, ready = false, failed = false, loading = false, renderer, scene, camera, coinG, sideM, halo, label, progG, progKey = '', wrap, canvas, tipEl, ro, io;
    const N = 24, R = 5.4, pillars = [], beacons = [];
    let W = 0, Hh = 0, az = .6, azT = .6, el = .5, dist = 19, lastInteract = 0, drag = null, raf = 0, lastT = 0, visible = false, low = lowfx, needs = true, ray = null, mouse = null, labelKey = '', hover = -1;

    const loadThree = () => new Promise((res, rej) => {
      if (window.THREE) return res();
      const urls = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js']; let i = 0;
      const next = () => { if (i >= urls.length) return rej(new Error('three.js gagal dimuat')); const s = document.createElement('script'); s.src = urls[i++]; s.onload = () => window.THREE ? res() : next(); s.onerror = next; document.head.appendChild(s); };
      next();
    });
    const hex = c => new T.Color(c);

    function coinTex() {
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
      const gr = g.createRadialGradient(100, 90, 10, 128, 128, 128); gr.addColorStop(0, '#fff3c4'); gr.addColorStop(.5, '#f0c04d'); gr.addColorStop(1, '#a77a1b');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(90,60,5,.55)'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke();
      g.fillStyle = '#4a3000'; g.font = '700 118px "Chakra Petch",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FX', 128, 138);
      const tx = new T.CanvasTexture(c); tx.center.set(.5, .5); tx.rotation = Math.PI / 2; return tx;
    }
    function build() {
      scene = new T.Scene(); scene.fog = new T.FogExp2(0x050914, .028);
      camera = new T.PerspectiveCamera(42, 1, .1, 220);
      scene.add(new T.AmbientLight(0x7080b0, .9));
      const key = new T.DirectionalLight(0xffe2a8, 1.15); key.position.set(6, 12, 5); scene.add(key);
      const cy = new T.PointLight(0x35e0ff, 1.2, 34); cy.position.set(-8, 4, -5); scene.add(cy);
      const gd = new T.PointLight(0xffc94a, 1.6, 14); gd.position.set(0, 2.4, 0); scene.add(gd);
      const plat = new T.Mesh(new T.CylinderGeometry(8.2, 8.8, .6, 72), new T.MeshStandardMaterial({ color: 0x0b1330, metalness: .7, roughness: .4 })); plat.position.y = -.3; scene.add(plat);
      const rim = new T.Mesh(new T.TorusGeometry(8.35, .07, 10, 160), new T.MeshBasicMaterial({ color: 0xffc94a })); rim.rotation.x = Math.PI / 2; rim.position.y = .02; scene.add(rim);
      const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d');
      g.fillStyle = '#070d22'; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(53,224,255,.5)'; g.lineWidth = 1.5;
      for (let i = 0; i <= 16; i++) { const p = i * 32; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 512); g.moveTo(0, p); g.lineTo(512, p); g.stroke(); }
      g.strokeStyle = 'rgba(255,201,74,.55)'; g.lineWidth = 2; [120, 200, 250].forEach(r => { g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); });
      const floor = new T.Mesh(new T.CircleGeometry(8.15, 72), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv) })); floor.rotation.x = -Math.PI / 2; floor.position.y = .01; scene.add(floor);
      const ped = new T.Mesh(new T.CylinderGeometry(1.5, 1.9, .7, 6), new T.MeshStandardMaterial({ color: 0x1b2748, metalness: .8, roughness: .3, flatShading: true })); ped.position.y = .35; scene.add(ped);
      coinG = new T.Group(); coinG.position.y = 2.15; scene.add(coinG);
      const cg = new T.CylinderGeometry(1.15, 1.15, .22, 48); cg.rotateX(Math.PI / 2);
      sideM = new T.MeshStandardMaterial({ color: 0xffc94a, metalness: .95, roughness: .22, emissive: 0x3a2300 });
      const capM = new T.MeshStandardMaterial({ map: coinTex(), metalness: .8, roughness: .3, emissive: 0x2a1a00 });
      coinG.add(new T.Mesh(cg, [sideM, capM, capM]));
      halo = new T.Mesh(new T.TorusGeometry(1.55, .025, 8, 96), new T.MeshBasicMaterial({ color: 0x35e0ff })); coinG.add(halo);
      const lc = document.createElement('canvas'); lc.width = 512; lc.height = 160; const lt = new T.CanvasTexture(lc);
      const sp = new T.Sprite(new T.SpriteMaterial({ map: lt, transparent: true, depthTest: false })); sp.scale.set(4.6, 1.44, 1); sp.position.set(0, 4.9, 0); sp.renderOrder = 10; scene.add(sp);
      label = { sp, c: lc, t: lt };
      const bg = new T.BoxGeometry(.62, 1, .62);
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2 - Math.PI / 2;
        const m = new T.Mesh(bg, new T.MeshStandardMaterial({ color: 0x2df5a3, emissive: 0x2df5a3, emissiveIntensity: .35, metalness: .35, roughness: .45, flatShading: true }));
        m.position.set(Math.cos(a) * R, .005, Math.sin(a) * R); m.scale.y = .01; m.visible = false; m.userData = { cur: .01, tgt: .01, trade: null }; scene.add(m); pillars.push(m);
      }
      const og = new T.OctahedronGeometry(.34);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const b = new T.Mesh(og, new T.MeshStandardMaterial({ color: 0x2df5a3, emissive: 0x2df5a3, emissiveIntensity: .6, metalness: .5, roughness: .3, flatShading: true }));
        b.position.set(Math.cos(a) * 3, 2.6, Math.sin(a) * 3); b.visible = false; b.userData = { a, y: 2.6 }; scene.add(b); beacons.push(b);
      }
      const sa = new Float32Array(480 * 3);
      for (let i = 0; i < 480; i++) { const u = Math.random() * 6.283, v = Math.acos(2 * Math.random() - 1), r = 45 + Math.random() * 30; sa[i * 3] = r * Math.sin(v) * Math.cos(u); sa[i * 3 + 1] = Math.abs(r * Math.cos(v)) * .7 + 4; sa[i * 3 + 2] = r * Math.sin(v) * Math.sin(u); }
      const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sa, 3));
      scene.add(new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: .45, transparent: true, opacity: .8, fog: false })));
      progG = new T.Group(); scene.add(progG);
      ray = new T.Raycaster(); mouse = new T.Vector2();
    }
    function drawLabel(l1, l2, col) {
      const k = l1 + l2 + col; if (k === labelKey) return; labelKey = k;
      const g = label.c.getContext('2d'); g.clearRect(0, 0, 512, 160);
      g.fillStyle = 'rgba(3,6,16,.72)'; g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.moveTo(24, 10); g.lineTo(488, 10); g.lineTo(504, 26); g.lineTo(504, 150); g.lineTo(8, 150); g.lineTo(8, 26); g.closePath(); g.fill(); g.stroke();
      g.textAlign = 'center'; g.fillStyle = '#7384b4'; g.font = '700 26px "Chakra Petch",Arial,sans-serif'; g.fillText('EQUITY', 256, 50);
      g.fillStyle = col; g.font = '700 56px "JetBrains Mono",monospace'; g.fillText(l1, 256, 108); g.fillStyle = '#a7b6dc'; g.font = '600 24px "JetBrains Mono",monospace'; g.fillText(l2, 256, 140);
      label.t.needsUpdate = true;
    }
    function setProgress(f) {
      const k = f.toFixed(3); if (k === progKey) return; progKey = k;
      while (progG.children.length) { const o = progG.children.pop(); o.geometry.dispose(); o.material.dispose(); }
      const mk = (th, col, op) => { const m = new T.Mesh(new T.RingGeometry(2.25, 2.45, 72, 1, 0, th), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, side: T.DoubleSide })); m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.y = .05; return m; };
      progG.add(mk(Math.PI * 2, 0x35e0ff, .16)); if (f > .002) progG.add(mk(Math.max(.01, f * Math.PI * 2), f >= 1 ? 0x2df5a3 : 0xffc94a, .95));
    }
    function sync() {
      if (!ready) return; const fx = FX(), a = fx.account;
      const hud = $('arenaInfo');
      if (!a) { pillars.forEach(p => { p.visible = false; }); beacons.forEach(b => { b.visible = false; }); if (hud) hud.textContent = ''; wake(); return; }
      const h = [...fx.history].sort((x, y) => (y.closeTime || 0) - (x.closeTime || 0)).slice(0, N).reverse(), k = h.length, mx = Math.max(1, ...h.map(t => Math.abs(+t.netProfit || 0)));
      pillars.forEach((p, i) => {
        const t = h[i - (N - k)]; const u = p.userData;
        if (!t) { p.visible = false; u.trade = null; return; }
        const n = +t.netProfit || 0, col = n >= 0 ? 0x2df5a3 : 0xff4b6e;
        if (!p.visible) { u.cur = .01; p.visible = true; }
        p.material.color.setHex(col); p.material.emissive.setHex(col); u.tgt = .35 + Math.abs(n) / mx * 3.6; u.trade = t;
      });
      const pos = (a.positions || []).slice(0, 8), mp = Math.max(1, ...pos.map(x => Math.abs(+x.profit || 0)));
      beacons.forEach((b, i) => {
        const x = pos[i]; if (!x) { b.visible = false; return; }
        const pr = +x.profit || 0, col = pr >= 0 ? 0x2df5a3 : 0xff4b6e; b.visible = true; b.material.color.setHex(col); b.material.emissive.setHex(col);
        b.userData.y = 2.5 + clamp(pr / mp, -1, 1) * 1.0; b.userData.a = (i / Math.max(pos.length, 1)) * Math.PI * 2;
      });
      const eq = +a.equity || 0, fl = +a.floatingProfit || 0, st = +a.startingBalance || 0, tg = st * (1 + (+a.profitTargetPct || 0) / 100);
      sideM.emissive.setHex(fl >= 0 ? 0x3a2300 : 0x4a0a14);
      drawLabel(M(eq), `float ${fl >= 0 ? '+' : ''}${M(fl)}`, fl >= 0 ? '#ffc94a' : '#ff6b87');
      setProgress(tg > st ? clamp((eq - st) / (tg - st), 0, 1) : 0);
      const pp = fx.profitPctOf(a);
      if (hud) hud.textContent = `${k} trade · ${pos.length} posisi${pp == null ? '' : ` · ${pp >= 0 ? '+' : ''}${pp.toFixed(2)}% vs modal`}`;
      wake();
    }
    function place() {
      camera.position.set(dist * Math.cos(el) * Math.sin(az), dist * Math.sin(el) + 1.5, dist * Math.cos(el) * Math.cos(az)); camera.lookAt(0, 1.6, 0);
    }
    function frame(ts) {
      raf = 0; if (!ready || !visible) return;
      if (ts - lastT < (low ? 50 : 25)) { raf = requestAnimationFrame(frame); return; }
      const dt = Math.min(.06, (ts - lastT) / 1000 || .016); lastT = ts;
      let moving = false;
      pillars.forEach(p => { const u = p.userData; if (!p.visible) return; const d = u.tgt - u.cur; if (Math.abs(d) > .004) { u.cur += d * Math.min(1, dt * 6); moving = true; p.scale.y = Math.max(.01, u.cur); p.position.y = u.cur / 2; } });
      if (!low) {
        if (!drag && ts - lastInteract > 3500) azT += dt * .13;
        coinG.rotation.y += dt * .9; halo.rotation.x += dt * .4;
        beacons.forEach(b => { if (!b.visible) return; b.userData.a += dt * .35; b.position.set(Math.cos(b.userData.a) * 3, b.userData.y + Math.sin(ts / 500 + b.userData.a * 3) * .12, Math.sin(b.userData.a) * 3); b.rotation.y += dt * 1.4; });
      } else beacons.forEach(b => { if (b.visible) b.position.y = b.userData.y; });
      az += (azT - az) * Math.min(1, dt * 5);
      place(); renderer.render(scene, camera);
      if (visible && (!low || moving || drag || needs)) { needs = false; raf = requestAnimationFrame(frame); }
    }
    function wake() { needs = true; if (!raf && ready && visible) raf = requestAnimationFrame(frame); }
    function resize() {
      if (!ready) return; W = wrap.clientWidth; Hh = wrap.clientHeight; if (!W || !Hh) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1 : 1.75)); renderer.setSize(W, Hh, false);
      camera.aspect = W / Hh; camera.updateProjectionMatrix(); dist = clamp(24 / Math.min(1, camera.aspect * .7 + .2), 24, 36); wake();
    }
    function hit(e) {
      const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, camera); const hs = ray.intersectObjects(pillars.filter(p => p.visible)); return hs.length ? hs[0].object : null;
    }
    function bind() {
      canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, az: azT, el }; lastInteract = performance.now(); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* abaikan */ } wake(); });
      canvas.addEventListener('pointermove', e => {
        if (drag) { azT = drag.az - (e.clientX - drag.x) * .008; el = clamp(drag.el + (e.clientY - drag.y) * .004, .22, 1.05); lastInteract = performance.now(); wake(); return; }
        const o = hit(e), t = o && o.userData.trade;
        if (t) { const r = wrap.getBoundingClientRect(); tipEl.textContent = `${t.symbol} ${String(t.type).toUpperCase()} ${(+t.volume || 0).toFixed(2)} lot · ${M(t.netProfit)}`; tipEl.style.left = (e.clientX - r.left) + 'px'; tipEl.style.top = (e.clientY - r.top) + 'px'; tipEl.classList.add('show'); } else tipEl.classList.remove('show');
      });
      const end = () => { drag = null; wake(); };
      canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('pointerleave', () => tipEl.classList.remove('show'));
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; wrap.classList.add('nogl'); });
    }
    async function init() {
      if (ready || failed || loading) return; wrap = $('arena'); canvas = $('arenaCanvas'); tipEl = $('arenaTip'); if (!wrap || !canvas) return; if (lowfx && window.__MOBILE) { wrap.classList.add('nogl'); const f0 = $('arenaFb'); if (f0) f0.textContent = 'Scene 3D dimatikan di mode hemat HP supaya ringan. Tekan tombol FX untuk menyalakan.'; return; } wrap.classList.remove('nogl'); loading = true;
      try {
        await loadThree(); T = window.THREE;
        renderer = new T.WebGLRenderer({ canvas, antialias: !low, alpha: true, powerPreference: 'low-power' }); renderer.setClearColor(0x000000, 0);
        build(); ready = true; bind();
        ro = new ResizeObserver(resize); ro.observe(wrap);
        io = new IntersectionObserver(es => { visible = es[0].isIntersecting && !document.hidden; if (visible) { resize(); wake(); } }, { threshold: .02 }); io.observe(wrap);
        document.addEventListener('visibilitychange', () => { visible = !document.hidden && wrap.getBoundingClientRect().height > 0; if (visible) wake(); });
        resize(); sync();
      } catch (e) { failed = true; wrap.classList.add('nogl'); const f = $('arenaFb'); if (f) f.textContent = 'Scene 3D tidak bisa dimuat (' + (e.message || e) + '). Semua data tetap tersedia di tab lain.'; console.warn('arena', e); }
      loading = false;
    }
    return { init, sync, wake, setLow(v) { low = v; if (ready) { resize(); wake(); } }, get ready() { return ready; }, get failed() { return failed; } };
  })();

  /* ================= tombol FX & notifikasi ================= */
  function applyLow() {
    document.body.classList.toggle('lowfx', lowfx); document.documentElement.classList.toggle('mlite', lowfx); window.__MLITE = lowfx; const b = $('fxBtn'); if (b) { b.classList.toggle('on', lowfx); b.textContent = lowfx ? '🎞 FX: HEMAT' : '🎞 FX: PENUH'; }
    Arena.setLow(lowfx); if (!lowfx) Arena.init();
  }
  $('fxBtn')?.addEventListener('click', () => { lowfx = !lowfx; localStorage.setItem('fx_low', lowfx ? '1' : '0'); applyLow(); FX().toast(lowfx ? 'Mode hemat: animasi 3D diminimalkan' : 'Mode penuh: animasi 3D aktif'); });
  $('notifBtn')?.addEventListener('click', () => {
    if (!window.Notification) { FX().toast('Browser ini tidak mendukung notifikasi'); return; }
    Notification.requestPermission().then(p => FX().toast(p === 'granted' ? 'Notifikasi aktif' : 'Notifikasi ditolak / diblokir'));
  });
  $('arenaRecenter')?.addEventListener('click', () => Arena.wake());

  /* ================= kait ke siklus render utama ================= */
  const base = window.__FXUI.update;
  window.__FXUI.update = function () { base(); try { updateGame(); renderQuests(); renderIntegrity(); Arena.sync(); } catch (e) { console.warn('ui3', e); } };
  document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => setTimeout(() => { Arena.wake(); }, 60)));
  applyLow(); Arena.init(); window.__FXUI.update();
})();

