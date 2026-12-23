
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const FX = () => window.__FX;
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const M = n => FX().fmt.money(n), P = n => FX().fmt.pct(n);
  const short = (s, n) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const C = { gold:'#ffc94a', green:'#2df5a3', red:'#ff4b6e', amber:'#ffb02e', blue:'#5aa8ff', purple:'#a98bff', gray:'#4d5b8a', navy:'#7a8ce0' };
  const tms2 = t => { t = Number(t || 0); return t && t < 1e12 ? t * 1000 : t; };

  /* ================= warna & scene isometrik (SVG, ringan) ================= */
  const rgb = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };
  const mix = (h, t, k) => { const a = rgb(h), b = rgb(t); return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',') + ')'; };
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a, p) => { const e = document.createElementNS(NS, t); if (a) for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };

  const scenes = new Set();
  let raf = 0;
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  function loop() {
    raf = 0; let more = false;
    scenes.forEach(s => { if (s.host.offsetParent !== null && s.step()) more = true; });
    if (more) raf = requestAnimationFrame(loop);
  }

  class Iso {
    constructor(host, o) {
      o = o || {};
      this.host = host; this.cols = o.cols || 7; this.rows = o.rows || 3; this.TW = o.tw || 72; this.TH = this.TW / 2; this.maxH = o.maxH || 130;
      this.map = new Map();
      const u = this.TW / 2, v = this.TH / 2;
      const W = (this.cols + this.rows) * u + 50, H = (this.cols + this.rows) * v + this.maxH + 60;
      this.ox = this.rows * u + 25; this.oy = this.maxH + 36;
      this.svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMax meet', role: 'img' });
      const floor = el('g', null, this.svg);
      for (let gy = 0; gy < this.rows; gy++) for (let gx = 0; gx < this.cols; gx++) {
        const cx = this.ox + (gx - gy) * u, cy = this.oy + (gx + gy) * v;
        el('polygon', { class: (gx + gy) % 2 ? 'iso-a' : 'iso-b', points: `${cx},${cy - v} ${cx + u},${cy} ${cx},${cy + v} ${cx - u},${cy}` }, floor);
      }
      this.layer = el('g', null, this.svg);
      host.appendChild(this.svg);
      this.empty = document.createElement('div'); this.empty.className = 'hero-empty'; host.appendChild(this.empty);
      scenes.add(this);
    }
    make() {
      const g = el('g', { class: 'blk' });
      const k = { g, l: el('polygon', null, g), r: el('polygon', null, g), t: el('polygon', null, g), lb: el('text', { class: 'lbl' }, g), vl: el('text', { class: 'val' }, g), ti: el('title', null, g), cur: 0, tgt: 0, dirty: true, color: '' };
      return k;
    }
    set(list, emptyMsg) {
      this.empty.textContent = (!list || !list.length) ? (emptyMsg || '') : '';
      const seen = new Set();
      (list || []).forEach(b => {
        seen.add(b.id);
        let k = this.map.get(b.id);
        if (!k) { k = this.make(); this.map.set(b.id, k); k.cur = reduce ? b.h : 0; }
        k.gx = b.gx; k.gy = b.gy; k.tgt = b.h; k.dirty = true;
        k.lb.textContent = short(b.label, 9); k.vl.textContent = b.val || ''; k.ti.textContent = b.tip || b.label || '';
        if (k.color !== b.color) {
          k.color = b.color;
          k.t.setAttribute('fill', mix(b.color, '#ffffff', .2)); k.l.setAttribute('fill', mix(b.color, '#000000', .2)); k.r.setAttribute('fill', mix(b.color, '#000000', .42));
        }
        k.g.setAttribute('class', 'blk' + (b.bob ? ' bob' : ''));
      });
      this.map.forEach((k, id) => { if (!seen.has(id)) { k.g.remove(); this.map.delete(id); } });
      [...this.map.values()].sort((a, b) => (a.gx + a.gy) - (b.gx + b.gy) || a.gx - b.gx).forEach(k => this.layer.appendChild(k.g));
      kick();
    }
    step() {
      let moving = false;
      this.map.forEach(k => {
        const d = k.tgt - k.cur;
        if (Math.abs(d) > .4) { k.cur += d * .14; moving = true; k.dirty = true; } else if (k.cur !== k.tgt) { k.cur = k.tgt; k.dirty = true; }
        if (k.dirty) { this.draw(k); k.dirty = false; }
      });
      return moving;
    }
    draw(k) {
      const u = this.TW / 2 * .8, v = this.TH / 2 * .8, cx = this.ox + (k.gx - k.gy) * this.TW / 2, cy = this.oy + (k.gx + k.gy) * this.TH / 2, h = k.cur;
      const f = n => n.toFixed(1);
      k.t.setAttribute('points', `${f(cx)},${f(cy - v - h)} ${f(cx + u)},${f(cy - h)} ${f(cx)},${f(cy + v - h)} ${f(cx - u)},${f(cy - h)}`);
      k.l.setAttribute('points', `${f(cx - u)},${f(cy)} ${f(cx)},${f(cy + v)} ${f(cx)},${f(cy + v - h)} ${f(cx - u)},${f(cy - h)}`);
      k.r.setAttribute('points', `${f(cx + u)},${f(cy)} ${f(cx)},${f(cy + v)} ${f(cx)},${f(cy + v - h)} ${f(cx + u)},${f(cy - h)}`);
      k.lb.setAttribute('x', f(cx)); k.lb.setAttribute('y', f(cy - v - h - 15));
      k.vl.setAttribute('x', f(cx)); k.vl.setAttribute('y', f(cy - v - h - 4));
    }
  }

  const SCENES = {
    overview: { cols: 7, rows: 3 }, mtf: { cols: 7, rows: 3 }, sig: { cols: 7, rows: 3 }, control: { cols: 6, rows: 3 }, positions: { cols: 8, rows: 3 }, orders: { cols: 8, rows: 3 },
    history: { cols: 8, rows: 2 }, analytics: { cols: 8, rows: 3 }, calendar: { cols: 7, rows: 6, tw: 56, maxH: 90 }, portfolio: { cols: 14, rows: 2, tw: 50 },
    risk: { cols: 6, rows: 3 }, wallet: { cols: 7, rows: 3 }, news: { cols: 10, rows: 2, tw: 58 }, accounts: { cols: 6, rows: 3 },
  };
  const iso = {};
  document.querySelectorAll('.hero[data-scene]').forEach(h => {
    const name = h.dataset.scene;
    iso[name] = new Iso(h.querySelector('.hero-scene'), SCENES[name]);
    if (fine && !reduce) {
      h.addEventListener('mousemove', e => { const r = h.getBoundingClientRect(); h.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 8 + 'deg'); h.style.setProperty('--rx', (-((e.clientY - r.top) / r.height - .5)) * 6 + 'deg'); h.querySelector('.hero-scene svg').style.setProperty('--rx', h.style.getPropertyValue('--rx')); h.querySelector('.hero-scene svg').style.setProperty('--ry', h.style.getPropertyValue('--ry')); }, { passive: true });
      h.addEventListener('mouseleave', () => { const s = h.querySelector('.hero-scene svg'); s.style.setProperty('--rx', '0deg'); s.style.setProperty('--ry', '0deg'); });
    }
  });

  const hn = (name, text) => { const e = $('hn-' + name); if (e) e.textContent = text || ''; };
  const scale = (v, lo, hi, a, b) => hi - lo < 1e-9 ? (a + b) / 2 : a + (v - lo) / (hi - lo) * (b - a);

  /* ================= isi tiap scene dari data realtime ================= */
  const HERO = {
    overview(fx) {
      const a = fx.account; if (!a) return;
      const start = +a.startingBalance || +a.balance || 0, bal = +a.balance || 0, eq = +a.equity || 0, goal = start * (1 + (+a.profitTargetPct || 0) / 100);
      const it = [['START', start, C.navy], ['BALANCE', bal, C.gold], ['EQUITY', eq, eq >= bal ? C.green : C.red], ['TARGET', goal, C.blue]];
      const vals = it.map(i => i[1]), mn = Math.min(...vals), mx = Math.max(...vals), pad = Math.max(mx - mn, mx * .004);
      iso.overview.set(it.map((x, i) => ({ id: x[0], gx: 1 + i * 1.5, gy: 1, h: scale(x[1], mn - pad * .8, mx + pad * .1, 22, 118), color: x[2], label: x[0], val: M(x[1]), bob: x[0] === 'EQUITY' })));
      const pp = FX().profitPctOf(a);
      hn('overview', pp == null ? '' : `Profit ${pp >= 0 ? '+' : ''}${P(pp)} dari modal`);
    },
    mtf(fx) {
      const mtf = (fx.account && fx.account.mtf) || [];
      if (!mtf.length) return iso.mtf.set([], 'Menunggu data multi-timeframe dari EA v4.12');
      iso.mtf.set(mtf.map((t, i) => ({ id: t.tf, gx: .8 + i * 1.15, gy: 1, h: t.valid ? 22 + Math.abs((+t.abovePct || 0) - (+t.belowPct || 0)) : 12, color: !t.valid ? C.gray : t.dir > 0 ? C.green : t.dir < 0 ? C.red : C.amber, label: t.tf, val: !t.valid ? 'n/a' : (t.dir > 0 ? 'UP ' + Math.round(t.abovePct) : t.dir < 0 ? 'DOWN ' + Math.round(t.belowPct) : 'NETRAL'), bob: !!(t.valid && t.dir !== 0) })));
      const v = mtf.filter(t => t.valid), up = v.filter(t => t.dir > 0).length, dn = v.filter(t => t.dir < 0).length;
      hn('mtf', v.length ? (up >= dn ? `UP ${up}/${v.length} TF` : `DOWN ${dn}/${v.length} TF`) : '');
    },
    sig(fx) {
      const list = (fx.account && fx.account.sig) || [];
      if (!list.length) return iso.sig.set([], 'Menunggu data sinyal dari EA v4.13');
      iso.sig.set(list.map((t, i) => {
        if (!t.valid) return { id: t.tf, gx: .7 + i * 1.0, gy: 1, h: 10, color: C.gray, label: t.tf, val: 'n/a' };
        const b = bestSide(t), o = b.o, buy = b.dir === 'buy', trig = o.stage === 'trigger';
        return { id: t.tf, gx: .7 + i * 1.0, gy: 1, h: o.stage === 'none' ? 10 : 18 + (+o.score || 0) * (o.stage === 'forming' ? .6 : 1.0), color: o.stage === 'none' ? C.gray : o.stage === 'forming' ? '#9ef0ff' : trig ? (buy ? C.green : C.red) : (buy ? C.blue : C.purple), label: t.tf, val: o.stage === 'none' ? '—' : `${buy ? 'BUY' : 'SELL'} ${o.score}`, bob: trig };
      }));
      const trigs = list.filter(t => t.valid && ['buy', 'sell'].some(d => (t[d] || {}).stage === 'trigger')).length;
      hn('sig', trigs ? `${trigs} TF trigger 🎯` : 'Belum ada trigger');
    },
    control(fx) {
      const a = fx.account; if (!a) return;
      const L = [['EA', a.eaEnabled !== false, C.amber], ['SYNC', a.syncEnabled !== false, C.amber], ['GUARD', !a.lockout && !a.lossGuardTriggered, C.red], ['NEWS', !a.newsBlackout, C.red]];
      iso.control.set(L.map((x, i) => ({ id: x[0], gx: 0.8 + i * 1.3, gy: 1, h: x[1] ? 56 : 20, color: x[1] ? C.green : x[2], label: x[0], val: x[1] ? 'OK' : (x[0] === 'EA' || x[0] === 'SYNC' ? 'OFF' : 'ALERT'), bob: x[1] })));
      const pend = (fx.commands || []).filter(c => c.status === 'pending' || c.status === 'sent').length;
      hn('control', pend ? `${pend} perintah menunggu EA…` : 'Semua perintah beres');
    },
    positions(fx) {
      const p = (fx.account && fx.account.positions) || [];
      const mx = Math.max(1, ...p.map(x => Math.abs(+x.profit || 0)));
      iso.positions.set(p.slice(0, 24).map((x, i) => ({ id: 'p' + x.ticket, gx: i % 8, gy: Math.floor(i / 8) % 3, h: 16 + Math.abs(+x.profit || 0) / mx * 96, color: (+x.profit || 0) >= 0 ? C.green : C.red, label: `${x.symbol} ${String(x.type || '')[0] ? String(x.type)[0].toUpperCase() : ''}`, val: M(x.profit), tip: `#${x.ticket} ${x.symbol} ${x.type} ${x.volume} lot` })), 'Belum ada pasukan di medan');
      hn('positions', p.length ? `${p.length} posisi · float ${M(fx.account.floatingProfit)}` : '');
    },
    orders(fx) {
      const o = (fx.account && fx.account.pendingOrders) || [];
      const mx = Math.max(.01, ...o.map(x => +x.volume || 0));
      iso.orders.set(o.slice(0, 24).map((x, i) => ({ id: 'o' + x.ticket, gx: i % 8, gy: Math.floor(i / 8) % 3, h: 20 + (+x.volume || 0) / mx * 80, color: String(x.type).includes('buy') ? C.green : C.red, label: String(x.type).replace('_', ' '), val: String(x.price), bob: true })), 'Tidak ada menara pengintai');
      hn('orders', o.length ? `${o.length} pending order` : '');
    },
    history(fx) {
      const h = fx.history.slice(0, 16).reverse();
      const mx = Math.max(1, ...h.map(t => Math.abs(+t.netProfit || 0)));
      iso.history.set(h.map((t, i) => ({ id: 't' + t.ticket, gx: i % 8, gy: Math.floor(i / 8), h: 12 + Math.abs(+t.netProfit || 0) / mx * 100, color: (+t.netProfit || 0) >= 0 ? C.green : C.red, label: t.symbol, val: M(t.netProfit), tip: `#${t.ticket} ${t.type} → ${M(t.netProfit)}` })), 'Belum ada pertempuran selesai');
      hn('history', h.length ? `${fx.history.length} trade tersimpan` : '');
    },
    analytics(fx) {
      const h = fx.history, w = h.filter(t => +t.netProfit > 0).length, l = h.filter(t => +t.netProfit < 0).length, s = fx.stats();
      if (!h.length) return iso.analytics.set([], 'Belum ada data perang');
      const mx = Math.max(w, l, 1), pf = Math.min(+s.profitFactor || 0, 3), wr = +s.winRate || 0;
      iso.analytics.set([
        { id: 'W', gx: 1, gy: 1, h: 16 + w / mx * 96, color: C.green, label: 'WIN', val: String(w) },
        { id: 'L', gx: 2.6, gy: 1, h: 16 + l / mx * 96, color: C.red, label: 'LOSS', val: String(l) },
        { id: 'PF', gx: 4.2, gy: 1, h: 16 + pf / 3 * 96, color: C.gold, label: 'P.FACTOR', val: (+s.profitFactor || 0).toFixed(2), bob: true },
        { id: 'WR', gx: 5.8, gy: 1, h: 16 + wr / 100 * 96, color: C.blue, label: 'WIN RATE', val: wr.toFixed(0) + '%' },
      ]);
      hn('analytics', `Net ${M(s.netProfit)}`);
    },
    calendar(fx) {
      const m = fx.calendarMonth, y = m.getFullYear(), mo = m.getMonth();
      const first = (new Date(Date.UTC(y, mo, 1)).getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
      const rows = []; let mx = 1;
      for (let d = 1; d <= days; d++) { const k = `${y}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`; const g = fx.daily.get(k); rows.push([d, g]); if (g) mx = Math.max(mx, Math.abs(+g.pnl || 0)); }
      let tot = 0;
      iso.calendar.set(rows.map(([d, g]) => { const idx = first + d - 1; if (g) tot += +g.pnl || 0; return { id: 'd' + d, gx: idx % 7, gy: Math.floor(idx / 7), h: g ? 8 + Math.abs(+g.pnl || 0) / mx * 78 : 3, color: g ? ((+g.pnl || 0) >= 0 ? C.green : C.red) : C.gray, label: String(d), val: g ? M(g.pnl) : '', tip: g ? `${g.trades} trades` : 'tidak ada trade' }; }));
      hn('calendar', `Bulan ini ${M(tot)}`);
    },
    portfolio(fx) {
      let c = []; try { c = fx.balanceCurve().slice(-14); } catch (e) { return; }
      if (c.length < 2) return iso.portfolio.set([], 'Gunung belum terbentuk — butuh data harian');
      const vs = c.map(p => p.balance), mn = Math.min(...vs), mx = Math.max(...vs); let peak = -Infinity;
      const bl = []; c.forEach((p, i) => {
        peak = Math.max(peak, p.balance); const dd = peak > 0 ? (peak - p.balance) / peak * 100 : 0;
        bl.push({ id: 'b' + i, gx: i, gy: 0.4, h: scale(p.balance, mn - (mx - mn) * .5 - 1, mx, 14, 120), color: C.gold, label: p.date.slice(5), val: i === c.length - 1 || i % 4 === 0 ? M(p.balance) : '', tip: M(p.balance) });
        bl.push({ id: 'd' + i, gx: i, gy: 1.4, h: 4 + Math.min(dd, 10) / 10 * 40, color: C.red, label: '', val: '', tip: `DD ${dd.toFixed(2)}%` });
      });
      iso.portfolio.set(bl);
      hn('portfolio', `${M(vs[vs.length - 1])}`);
    },
    risk(fx) {
      const a = fx.account; if (!a) return;
      const dl = +a.dailyLossLimitPct || 0, ol = +a.overallLossLimitPct || 0;
      const du = dl > 0 ? (+a.dailyLossPct || 0) / dl * 100 : 0, ou = ol > 0 ? (+a.overallLossPct || 0) / ol * 100 : 0;
      const col = u => u >= 90 ? C.red : u >= 70 ? C.amber : C.green;
      const ml = FX().marginOk(a) ? Math.min(+a.marginLevel / 500 * 100, 100) : 100;
      const room = +a.dailyRoomMoney > 0 ? Math.min((+a.openRiskMoney || 0) / +a.dailyRoomMoney * 100, 100) : 0;
      iso.risk.set([
        { id: 'D', gx: .8, gy: 1, h: 12 + Math.min(du, 100) / 100 * 108, color: col(du), label: 'DAILY', val: du.toFixed(0) + '%' },
        { id: 'O', gx: 2.1, gy: 1, h: 12 + Math.min(ou, 100) / 100 * 108, color: col(ou), label: 'OVERALL', val: ou.toFixed(0) + '%' },
        { id: 'R', gx: 3.4, gy: 1, h: 12 + room / 100 * 108, color: col(room), label: 'OPEN RISK', val: M(a.openRiskMoney) },
        { id: 'M', gx: 4.7, gy: 1, h: 12 + ml / 100 * 108, color: FX().marginOk(a) ? (+a.marginLevel < 120 ? C.red : C.blue) : C.gray, label: 'MARGIN', val: FX().marginOk(a) ? (+a.marginLevel).toFixed(0) + '%' : '—', bob: true },
      ]);
      hn('risk', a.lockout ? '🔒 LOCKOUT AKTIF' : a.lossGuardTriggered ? '⚠ Loss guard terpicu' : 'Pertahanan aman');
    },
    wallet(fx) {
      const w = fx.walletInfo(); const mx = Math.max(1, ...w.map(x => x.usd));
      const col = { 'usdt-trc20': C.red, 'usdt-erc20': C.navy, 'usdt-bep20': C.gold, btc: C.amber };
      iso.wallet.set(w.slice(0, 12).map((x, i) => ({ id: 'w' + i, gx: .8 + (i % 5) * 1.2, gy: 1 + Math.floor(i / 5), h: 16 + x.usd / mx * 100, color: col[x.net] || C.gold, label: x.label, val: M(x.usd), bob: true })), 'Brankas kosong');
      hn('wallet', w.length ? `Total ${M(w.reduce((s, x) => s + x.usd, 0))}` : '');
    },
    news(fx) {
      const now = Date.now(), L = (fx.news || []).map(n => ({ n, t: n.time && n.time.toMillis ? n.time.toMillis() : Number(n.time) })).filter(x => x.t > now - 3600e3).sort((a, b) => a.t - b.t).slice(0, 10);
      const hh = { high: 100, medium: 60, low: 30 }, cc = { high: C.red, medium: C.amber, low: C.gray };
      iso.news.set(L.map((x, i) => ({ id: 'n' + (x.n.id || i), gx: i, gy: 1, h: hh[x.n.impact] || 30, color: cc[x.n.impact] || C.gray, label: x.n.title, val: new Date(x.t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }), bob: x.n.impact === 'high' && x.t > now })), 'Tidak ada alarm terjadwal');
      hn('news', L.length ? `${L.length} event berikutnya` : '');
    },
    accounts(fx) {
      const ids = Object.keys(fx.accountsMeta), eqs = ids.map(i => +fx.accountsMeta[i].equity || 0), mx = Math.max(1, ...eqs), now = Date.now();
      iso.accounts.set(ids.slice(0, 12).map((id, i) => {
        const a = fx.accountsMeta[id], age = a.updatedAt && a.updatedAt.toMillis ? (now - a.updatedAt.toMillis()) / 1000 : Infinity;
        return { id: 'a' + id, gx: .8 + (i % 5) * 1.2, gy: 1 + Math.floor(i / 5), h: 30 + (+a.equity || 0) / mx * 90, color: age <= 45 ? C.green : age <= 120 ? C.amber : C.red, label: a.accountLabel || id, val: M(a.equity), bob: age <= 45 };
      }), 'Belum ada kastil');
      hn('accounts', ids.length ? `${ids.length} akun terhubung` : '');
    },
  };

  /* ================= HUD: resource chips dengan count-up ================= */
  function setNum(e, v, f) {
    if (!e) return;
    if (!Number.isFinite(v)) { e.textContent = '—'; e._v = undefined; return; }
    const from = e._v === undefined ? v : e._v; e._v = v;
    if (reduce || from === v) { e.textContent = f(v); return; }
    const t0 = performance.now(); cancelAnimationFrame(e._r);
    const stp = t => { const k = Math.min(1, (t - t0) / 650), z = 1 - Math.pow(1 - k, 3); e.textContent = f(from + (v - from) * z); if (k < 1) e._r = requestAnimationFrame(stp); };
    e._r = requestAnimationFrame(stp);
  }
  function updateHud() {
    const fx = FX(), a = fx.account;
    setNum($('hudBal'), a ? +a.balance : NaN, M);
    setNum($('hudEq'), a ? +a.equity : NaN, M);
    setNum($('hudFloat'), a ? +a.floatingProfit : NaN, v => (v >= 0 ? '+' : '') + M(v));
    if (a) {
      const fl = $('hudFloat'); fl.className = (+a.floatingProfit || 0) >= 0 ? 'pos' : 'neg';
      $('hudBalSub').textContent = a.startingBalance ? `modal acuan EA ${M(a.startingBalance)}` : '';
      const pp = fx.profitPctOf(a); $('hudEqSub').textContent = pp == null ? '' : `${pp >= 0 ? '+' : ''}${P(pp)} vs modal`;
      $('hudFloatSub').textContent = (a.positions || []).length + ' posisi terbuka';
      const mo = fx.marginOk(a); setNum($('hudMargin'), mo ? +a.marginLevel : NaN, v => v.toFixed(0) + '%'); $('hudMarginSub').textContent = mo ? `free ${M(a.marginFree)}` : 'tidak ada posisi';
    } else { ['hudBalSub', 'hudEqSub', 'hudFloatSub', 'hudMarginSub'].forEach(i => $(i).textContent = ''); setNum($('hudMargin'), NaN, String); }
    const stale = a && fx.receivedAt && (Date.now() - fx.receivedAt) / 1000 > 120;
    $('hudBal').style.opacity = stale ? .55 : 1;
  }

  /* ================= FEED HARGA XAU/USD REALTIME ================= */
  const Feed = {
    price: null, open: null, high: null, low: null, prev: null, status: 'connecting', srcName: '', lastMsg: 0, ticks: [], lastTickAt: 0, ws: null, idx: 0, fails: 0, poll: null, timer: null,
    sources: [
      { name: 'Binance XAUUSDT', ws: 'wss://fstream.binance.com/stream?streams=xauusdt@aggTrade/xauusdt@miniTicker', rest: 'https://fapi.binance.com/fapi/v1/ticker/24hr?symbol=XAUUSDT', parse: d => ({ price: +d.lastPrice, open: +d.openPrice, high: +d.highPrice, low: +d.lowPrice }) },
      { name: 'Binance PAXG (≈XAU)', ws: 'wss://stream.binance.com:9443/stream?streams=paxgusdt@trade/paxgusdt@miniTicker', rest: 'https://api.binance.com/api/v3/ticker/24hr?symbol=PAXGUSDT', parse: d => ({ price: +d.lastPrice, open: +d.openPrice, high: +d.highPrice, low: +d.lowPrice }) },
      { name: 'gold-api.com', rest: 'https://api.gold-api.com/price/XAU', parse: d => ({ price: +d.price }) },
    ],
    apply(p) {
      if (!Number.isFinite(p.price) || p.price <= 0) return;
      this.prev = this.price; this.price = p.price; this.lastMsg = Date.now();
      if (Number.isFinite(p.open) && p.open > 0) this.open = p.open;
      if (Number.isFinite(p.high) && p.high > 0) this.high = p.high;
      if (Number.isFinite(p.low) && p.low > 0) this.low = p.low;
      if (this.high == null || p.price > this.high) this.high = p.price;
      if (this.low == null || p.price < this.low) this.low = p.price;
      const now = Date.now();
      if (now - this.lastTickAt >= 1000) { this.lastTickAt = now; this.ticks.push(p.price); if (this.ticks.length > 90) this.ticks.shift(); }
      needPaint();
    },
    connect() {
      this.stopPoll();
      const s = this.sources[this.idx];
      if (!s.ws) return this.startPoll();
      this.status = 'connecting'; this.srcName = s.name; needPaint();
      let ws; try { ws = new WebSocket(s.ws); } catch (e) { return this.failed(); }
      this.ws = ws; let got = false;
      ws.onmessage = ev => {
        try {
          const m = JSON.parse(ev.data), d = m.data || m;
          if (d.e === 'aggTrade' || d.e === 'trade') this.apply({ price: +d.p });
          else if (d.e === '24hrMiniTicker') this.apply({ price: +d.c, open: +d.o, high: +d.h, low: +d.l });
          if (!got) { got = true; this.fails = 0; this.status = 'live'; needPaint(); }
        } catch (e) { /* abaikan */ }
      };
      ws.onerror = () => { try { ws.close(); } catch (e) { /* */ } };
      ws.onclose = () => { if (this.ws === ws) { this.ws = null; this.failed(); } };
    },
    failed() {
      this.fails++; this.status = 'connecting'; needPaint();
      if (this.fails >= 2) { this.idx = (this.idx + 1) % this.sources.length; this.fails = 0; if (this.idx === 0) return this.startPoll(); }
      setTimeout(() => this.connect(), Math.min(1000 * Math.pow(2, this.fails), 8000));
    },
    startPoll() {
      this.status = 'poll'; needPaint(); let si = 0;
      const run = async () => {
        for (let k = 0; k < this.sources.length; k++) {
          const s = this.sources[(si + k) % this.sources.length];
          try { const r = await fetch(s.rest, { cache: 'no-store' }); if (!r.ok) continue; this.apply(s.parse(await r.json())); this.srcName = s.name + ' (polling)'; si = (si + k) % this.sources.length; needPaint(); return; } catch (e) { /* coba berikutnya */ }
        }
        this.status = 'off'; needPaint();
      };
      run(); this.poll = setInterval(run, 3000);
      this.retryWs = setTimeout(() => { this.idx = 0; this.fails = 0; this.connect(); }, 60000);
    },
    stopPoll() { clearInterval(this.poll); clearTimeout(this.retryWs); this.poll = null; },
    start() {
      this.connect();
      this.timer = setInterval(() => { // watchdog: tidak ada data 12 dtk -> sambung ulang
        if (this.ws && this.status === 'live' && Date.now() - this.lastMsg > 12000) { try { this.ws.close(); } catch (e) { /* */ } }
      }, 4000);
    },
  };

  let paintQ = false;
  function needPaint() { if (!paintQ) { paintQ = true; requestAnimationFrame(paintTicker); } }
  let lastSpark = 0;
  function paintTicker() {
    paintQ = false;
    const f = Feed, pe = $('tkPrice'); if (!pe) return;
    if (f.price != null) {
      pe.textContent = f.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      if (f.prev != null && f.prev !== f.price) {
        const up = f.price > f.prev; pe.classList.remove('up', 'down'); void pe.offsetWidth; pe.classList.add(up ? 'up' : 'down');
        const gb = $('tkBar'); gb.classList.add('pulse'); clearTimeout(gb._t); gb._t = setTimeout(() => gb.classList.remove('pulse'), 900);
      }
      if (f.open) { const c = (f.price - f.open) / f.open * 100, ce = $('tkChg'); ce.textContent = (c >= 0 ? '▲ ' : '▼ ') + Math.abs(c).toFixed(2) + '%'; ce.className = 'tk-chg ' + (c >= 0 ? 'up' : 'down'); }
      if (f.high != null && f.low != null && f.high > f.low) $('tkRangeDot').style.left = Math.max(2, Math.min(98, (f.price - f.low) / (f.high - f.low) * 100)) + '%';
      $('tkHL').textContent = f.high != null ? `L ${f.low.toFixed(2)} · H ${f.high.toFixed(2)}` : '';
    }
    const se = $('tkSrc');
    se.textContent = f.status === 'live' ? '● LIVE · ' + f.srcName : f.status === 'poll' ? '◐ ' + f.srcName : f.status === 'off' ? '✕ offline' : '… menghubungkan';
    se.className = 'tk-src ' + (f.status === 'live' ? 'live' : f.status === 'poll' ? 'poll' : f.status === 'off' ? 'off' : '');
    const now = Date.now();
    if (now - lastSpark > 700 && f.ticks.length > 2) { lastSpark = now; sparkline(f.ticks); }
    paintBroker();
    renderMTF();
    renderSig();
  }
  function sparkline(t) {
    const w = 120, h = 46, mn = Math.min(...t), mx = Math.max(...t), sp = Math.max(mx - mn, 1e-6);
    const pts = t.map((v, i) => [i / (t.length - 1) * w, h - 4 - (v - mn) / sp * (h - 10)]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    $('tkSparkLine').setAttribute('d', d); $('tkSparkArea').setAttribute('d', d + ` L${w} ${h} L0 ${h} Z`);
  }
  function paintBroker() {
    const a = FX().account, e = $('tkBroker'); if (!e) return;
    if (!a || !(+a.bid > 0)) { e.innerHTML = 'Broker (EA): menunggu bid/ask — update EA ke v4.14'; return; }
    const dg = +a.bid > 1000 ? 2 : 5, age = a.priceTime ? Math.max(0, Math.round(Date.now() / 1000 - a.priceTime)) : null, sp = +a.pipSize > 0 ? ((+a.ask - +a.bid) / +a.pipSize).toFixed(1) : '';
    const diff = Feed.price != null ? ` · Δ feed ${(+a.bid - Feed.price >= 0 ? '+' : '') + (+a.bid - Feed.price).toFixed(2)}` : '';
    e.innerHTML = `Broker ${a.priceSymbol || ''}: <b>${(+a.bid).toFixed(dg)}</b> / <b>${(+a.ask).toFixed(dg)}</b>${sp ? ' · spr ' + sp + 'p' : ''}${age != null ? ' · ' + (age < 90 ? age + 'd' : Math.round(age / 60) + 'm') + ' lalu' : ''}${diff}`;
  }

  /* ================= diagnosa (mengapa balance tidak terbaca) ================= */
  const MUST = ['balance', 'equity', 'serverDay', 'dailyLossPct', 'overallLossPct', 'eaEnabled', 'bid', 'mtf', 'sig', 'lv'];
  function diagState() {
    const fx = FX(), d = fx.diag, a = fx.account, miss = a ? MUST.filter(k => a[k] === undefined || a[k] === null) : MUST;
    return { fx, d, a, miss };
  }
  function diagHint() {
    const { d, a, miss } = diagState();
    if (d.error) return /permission/i.test(d.error) ? 'Firestore Rules menolak pembacaan. Deploy file firestore.rules (allow read: if true) ATAU aktifkan Authentication → Anonymous di Firebase Console.' : 'Gagal terhubung ke Firestore. Cek internet & firebaseConfig.';
    if (d.accounts === 0) return 'Koleksi "accounts" kosong: EA belum mengirim snapshot. Cek: InpWebhookSecret = EA_WEBHOOK_SECRET Vercel, URL webhook di Allow WebRequest MT5, dan tab Experts (HTTP 200?).';
    if (!a) return 'Akun belum dimuat. Tunggu beberapa detik atau pilih akun di dropdown.';
    const gi = FX().guard(); if (gi.multi) return 'Ada lebih dari satu sumber yang menulis ke akun ini (EA lain / terminal lain / payload tes). Dashboard menampilkan sumber dominan dan mengabaikan sisanya. Buka Diagnosa untuk melihat sumbernya.';
    if (!Number.isFinite(+a.balance) || a.balance === null || a.balance === undefined) return 'Dokumen akun ada tetapi field "balance" tidak ada/bukan angka. Pastikan api/webhook.js versi baru sudah di-deploy dan EA v4.14 aktif.';
    if (miss.length) return 'Field berikut belum dikirim: ' + miss.join(', ') + '. Biasanya EA/webhook masih versi lama.';
    return '';
  }
  function diagHtml() {
    const { fx, d, a, miss } = diagState(), age = fx.receivedAt ? Math.round((Date.now() - fx.receivedAt) / 1000) + ' dtk lalu' : '—';
    const R = (k, v) => `<div class="diag-row"><b>${k}</b><span>${fx.fmt.esc(v)}</span></div>`;
    const h = diagHint(), gi = fx.guard(), cov = fx.coverage();
    const src = gi.clusters.map(c => `<div class="diag-row"><b>${c.active ? '✅ DIPAKAI' : '⛔ DIABAIKAN'}</b><span>balance ${fx.fmt.money(c.bal)} · equity ${fx.fmt.money(c.eq)} · ${c.n}x · EA ${fx.fmt.esc(c.ver || '?')}<br>${fx.fmt.esc(c.fp)}<br><button class="btn" data-pin="${fx.fmt.esc(c.fp)}" style="margin-top:6px;padding:4px 10px">📌 Pakai sumber ini</button></span></div>`).join('');
    const logs = gi.log.slice(0, 14).map(l => `<div class="${l.ok ? '' : 'rej'}"><span>${new Date(l.t).toLocaleTimeString('id-ID')}</span><span>${l.ok ? 'diterima' : 'ditolak'}</span><span>${fx.fmt.money(l.bal)} / ${fx.fmt.money(l.eq)} · ${fx.fmt.esc(l.ver || '?')}${l.why ? ' · ' + fx.fmt.esc(l.why) : ''}</span></div>`).join('');
    return R('Firestore', d.error ? '❌ ' + d.error : '✅ tidak ada error') + R('Auth anonim', d.auth) + R('Jumlah akun', d.accounts ?? '—') + R('Akun aktif', fx.accountId || '—') +
      R('Update terakhir', age) + R('Versi EA', a?.eaVersion || '— (EA lama?)') + R('balance (mentah)', a ? JSON.stringify(a.balance) + (a._balanceSrc ? ' [diturunkan dari ' + a._balanceSrc + ']' : '') : '—') +
      R('equity (mentah)', a ? JSON.stringify(a.equity) : '—') + R('hari server', a?.serverDay || '—') + R('Field belum ada', miss.length ? miss.join(', ') : 'tidak ada ✅') +
      R('History', fx.history.length + ' trade · ' + cov.days + ' hari · sejak ' + (cov.firstDay || '—')) + R('Feed XAU/USD', Feed.status + ' · ' + (Feed.srcName || '-')) +
      R('Snapshot ditolak', gi.rejected + ' (guard sumber ganda)') + R('Titik kurva dibuang', cov.curveDropped) +
      (h ? `<div class="diag-hint">💡 ${fx.fmt.esc(h)}</div>` : '<div class="diag-hint" style="background:var(--green-soft);border-color:rgba(45,245,163,.45);color:#c9ffe9">✅ Data akun terbaca normal.</div>') +
      (gi.clusters.length ? `<h4 style="margin:16px 0 4px;color:var(--gold);letter-spacing:.1em">SUMBER SNAPSHOT${gi.pinned ? ' (dipin)' : ''}</h4>${src}${gi.pinned ? '<button class="btn ghost" data-pin="" style="margin-top:8px">Lepas pin</button>' : ''}<div class="diag-log">${logs}</div>` : '') +
      `<h4 style="margin:16px 0 4px;color:var(--gold);letter-spacing:.1em">MELENGKAPI HISTORY</h4><div class="diag-hint" style="background:var(--cyan-soft);border-color:rgba(53,224,255,.4);color:#d3f6ff">
      EA hanya mengirim riwayat sejauh <code>InpHistoryLookbackDays</code> (default 3 hari) di tiap snapshot; dashboard hanya menyimpan apa yang pernah dikirim. Untuk mengisi riwayat lama:<br>
      1) Di MT5, ubah input EA <code>InpHistoryLookbackDays = 0</code> (0 = seluruh riwayat akun) lalu OK.<br>
      2) Tunggu 2–3 snapshot (±1 menit) sampai jumlah trade di dashboard berhenti bertambah.<br>
      3) Kembalikan ke 7–14 hari supaya payload ringan lagi. Data yang sudah masuk tetap tersimpan.<br>
      Jika tab Experts menampilkan HTTP 413/500 saat backfill, riwayatnya terlalu besar untuk satu request — kirim file <code>api/webhook.js</code> agar batas body/batch Firestore bisa disesuaikan.</div>`;
  }
  function paintBanner() {
    const b = $('diagBanner'); if (!b) return; const h = diagHint(), { d } = diagState();
    const early = d.accounts === null && !d.error && performance.now() < 9000;
    if (!h || early) { b.innerHTML = ''; return; }
    b.innerHTML = `<div class="alert ${d.error ? 'danger' : 'warn'}">🩺 <span><b>${FX().guard().multi ? 'Sumber data ganda terdeteksi.' : 'Data akun belum lengkap.'}</b> ${FX().fmt.esc(h)}</span><button class="abtn" id="diagOpen2">Detail</button></div>`;
    const o = $('diagOpen2'); if (o) o.onclick = openDiag;
  }
  function openDiag() { $('diagBody').innerHTML = diagHtml(); $('diagModalOverlay').classList.add('show'); }
  $('diagBtn')?.addEventListener('click', openDiag);
  $('diagBody')?.addEventListener('click', e => { const b = e.target.closest('[data-pin]'); if (!b) return; FX().guardPin(b.dataset.pin); $('diagBody').innerHTML = diagHtml(); });
  $('diagModalClose')?.addEventListener('click', () => $('diagModalOverlay').classList.remove('show'));
  $('diagModalOverlay')?.addEventListener('click', e => { if (e.target === $('diagModalOverlay')) $('diagModalOverlay').classList.remove('show'); });

  /* ================= MULTI-TIMEFRAME: trend + fibo (rule EA) ================= */
  const FN = ['SL', 'Wick', 'Entry A', 'OTE 1', 'OTE 2', 'Mid 50', 'Entry B', 'Body', 'TP1', 'TP2', 'TP3'];
  const FR = [-0.236, 0, 0.236, 0.336, 0.382, 0.5, 0.618, 1, 1.618, 2.618, 4.236];
  let mtfSel = 'H1', cardsSig = '', lastMtf = 0, calib = null, calibStamp = null;
  const dgt = v => v >= 1000 ? 2 : v >= 10 ? 3 : 5;
  const fp = v => Number(v).toLocaleString('en-US', { minimumFractionDigits: dgt(Math.abs(v)), maximumFractionDigits: dgt(Math.abs(v)) });
  const tloc = s => s ? new Date(s * 1000).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

  // harga acuan penanda: bid broker; di antara snapshot EA = feed live + kalibrasi selisih broker-feed
  function livePrice() {
    const a = FX().account;
    if (a && +a.bid > 0) {
      const gold = /XAU|GOLD/i.test(a.priceSymbol || '');
      if (gold && Feed.price != null) {
        if (a.priceTime !== calibStamp) { calibStamp = a.priceTime; calib = +a.bid - Feed.price; }
        if (calib != null && Math.abs(calib) < 60) return { p: Feed.price + calib, src: '≈ broker (feed live + kalibrasi)' };
      }
      return { p: +a.bid, src: 'bid broker (update tiap snapshot EA)' };
    }
    return { p: Feed.price, src: 'feed publik' };
  }

  function ladderHtml(f, isBuy, price, pip) {
    if (!f || !f.valid) return '<div class="mtf-empty">Range candle acuan = 0 atau data timeframe ini belum tersedia di MT5.</div>';
    const key = new Set([0, 1, 3, 4, 5, 7, f.tpIdx]);
    const rows = f.levels.map((p, i) => ({ i, p: +p })).sort((a, b) => b.p - a.p);
    const lo = Math.min(+f.levels[3], +f.levels[4]), hi = Math.max(+f.levels[3], +f.levels[4]);
    const has = price != null && Number.isFinite(price);
    let out = '', placed = !has;
    const prow = () => `<div class="lrow price"><span class="ln">HARGA</span><span class="lr"></span><span class="lp">${fp(price)}</span><span class="ld">${price >= lo && price <= hi ? 'di zona OTE ✔' : ''}</span></div>`;
    rows.forEach(r => {
      if (!placed && price >= r.p) { out += prow(); placed = true; }
      const role = r.i === 0 ? 'sl' : r.i >= 8 ? (r.i === f.tpIdx ? 'tp sel' : 'tp') : (r.i === 3 || r.i === 4) ? 'ote' : 'mid';
      let st = '';
      if (has) { if (r.i >= 8) st = (isBuy ? price >= r.p : price <= r.p) ? ' ✔ tercapai' : ''; if (r.i === 0) st = (isBuy ? price <= r.p : price >= r.p) ? ' ✖ terkena' : ''; }
      const d = has ? (r.p - price) / pip : null;
      out += `<div class="lrow ${role}${key.has(r.i) ? '' : ' dim'}"><span class="ln">${FN[r.i]}</span><span class="lr">${FR[r.i]}</span><span class="lp">${fp(r.p)}</span><span class="ld">${d == null ? '' : (d >= 0 ? '+' : '') + d.toFixed(1) + 'p'}${st}</span></div>`;
    });
    if (!placed) out += prow();
    const om = (+f.levels[3] + +f.levels[4]) / 2, risk = Math.abs(om - f.sl), rr = risk > 0 ? Math.abs(f.tp - om) / risk : 0;
    return `<div class="lsum"><span>SL <b>${fp(f.sl)}</b></span><span>TP <b>${fp(f.tp)}</b> (${FN[f.tpIdx]})</span><span>OTE <b>${fp(lo)}–${fp(hi)}</b></span><span>R:R @OTE <b>${rr.toFixed(2)}</b></span></div><div class="lad">${out}</div>`;
  }

  function cardHtml(t) {
    const cls = !t.valid ? 'na' : t.dir > 0 ? 'up' : t.dir < 0 ? 'down' : 'flat';
    const arrow = !t.valid ? '…' : t.dir > 0 ? '▲' : t.dir < 0 ? '▼' : '●';
    const txt = !t.valid ? 'menunggu data' : t.dir > 0 ? `UP ${Math.round(t.abovePct)}%` : t.dir < 0 ? `DOWN ${Math.round(t.belowPct)}%` : 'NETRAL';
    return `<button class="mtf-card ${cls}${t.tf === mtfSel ? ' sel' : ''}" data-tf="${t.tf}"><div class="mtf-tf">${t.tf}</div><div class="mtf-arrow">${arrow}</div><div class="mtf-dir">${txt}</div>`
      + (t.valid ? `<div class="trend-bar"><i style="width:${t.abovePct}%"></i></div><small>▲ ${t.above}/${t.n} · ▼ ${t.below}/${t.n} · AO ${(+t.ao).toFixed(2)}</small>` : '') + `</button>`;
  }

  function renderMTF(force) {
    if (activeView() !== 'mtf') return;
    const now = performance.now(); if (!force && now - lastMtf < 400) return; lastMtf = now;
    const fx = FX(), a = fx.account, cardsEl = $('mtfCards'); if (!cardsEl) return;
    const mtf = (a && a.mtf) || [];
    if (!mtf.length) {
      cardsSig = ''; $('mtfAlign').textContent = '';
      cardsEl.innerHTML = '<div class="mtf-empty" style="grid-column:1/-1">Data multi-timeframe belum diterima.<br>Pastikan EA sudah <b>v4.12</b> (input <code>InpEnableMTF = true</code>) dan <code>api/webhook.js</code> terbaru ter-deploy. Detail: tombol 🩺 Diagnosa.</div>';
      $('fiboPot').innerHTML = ''; $('fiboActive').innerHTML = ''; return;
    }
    if (!mtf.some(t => t.tf === mtfSel)) mtfSel = mtf[0].tf;
    const sig = JSON.stringify(mtf.map(t => [t.tf, t.valid, t.dir, t.above, t.below, +(+t.ao).toFixed(3)])) + mtfSel;
    if (sig !== cardsSig) { cardsSig = sig; cardsEl.innerHTML = mtf.map(cardHtml).join(''); }
    const v = mtf.filter(t => t.valid), up = v.filter(t => t.dir > 0).length, dn = v.filter(t => t.dir < 0).length, al = $('mtfAlign');
    al.textContent = !v.length ? '' : up > dn ? `Selaras UP ${up}/${v.length}` : dn > up ? `Selaras DOWN ${dn}/${v.length}` : `Campur ${up}↑ ${dn}↓`;
    al.className = 'tag ' + (up > dn ? 'buy' : dn > up ? 'sell' : 'neutral');

    const lp = livePrice(), pip = +a.pipSize > 0 ? +a.pipSize : 0.1, t = mtf.find(x => x.tf === mtfSel) || mtf[0];
    $('fiboPot').innerHTML = `<div class="fibo-head"><b>${t.tf}</b> · candle acuan: <b>${tloc(t.c1Time)}</b> &amp; <b>${tloc(t.c2Time)}</b> · bar berjalan ${tloc(t.barTime)}<br>`
      + `Harga penanda <b>${lp.p != null ? fp(lp.p) : '—'}</b> <em>${lp.src}</em> · trend ${t.valid ? (t.dir > 0 ? 'UP' : t.dir < 0 ? 'DOWN' : 'NETRAL') : 'n/a'}</div>`
      + `<div class="fibo-grid"><div class="fcol buy"><h4>🟢 BUY potensial</h4>${ladderHtml(t.buy, true, lp.p, pip)}</div><div class="fcol sell"><h4>🔴 SELL potensial</h4>${ladderHtml(t.sell, false, lp.p, pip)}</div></div>`;

    const gs = a.fibo || [];
    $('fiboActive').innerHTML = gs.length ? gs.map(g => {
      const isBuy = g.dir === 'buy';
      return `<div class="card panel gfibo"><div class="panel-title"><h3>${isBuy ? '🟢 BUY' : '🔴 SELL'} #${g.id} · ${g.tf}</h3><span>${g.active ? 'AKTIF' : 'NONAKTIF'} · BE ${g.be ? '✔' : '—'} · reentry ${g.reentry}/${g.maxReentry} · ${g.openPositions} posisi · ${g.lot} lot · dibuat ${tloc(g.created)}</span></div>`
        + ladderHtml({ valid: true, levels: g.levels, tpIdx: g.tpIdx, sl: g.sl, tp: g.tp }, isBuy, lp.p, pip) + `</div>`;
    }).join('') : '<div class="mtf-empty">Belum ada fibo aktif. Muncul otomatis begitu EA mengelola posisi (rule yang sama dengan level potensial di atas).</div>';
  }
  $('mtfCards')?.addEventListener('click', e => { const b = e.target.closest('[data-tf]'); if (!b) return; mtfSel = b.dataset.tf; cardsSig = ''; renderMTF(true); });

  /* ================= SINYAL: AO + STOCH + DIVERGENCE + KONTEKS + KALIBRASI ================= */
  const SIG_TFS = ['M1', 'M3', 'M5', 'M15', 'M30', 'H1'];
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  let sigSel = new Set(lsGet('fx_sig_tfs', ['M5', 'M15', 'M30', 'H1']));
  const sigOpt = Object.assign({ sound: true, notif: false, min: 60, calStage: 'trigger' }, lsGet('fx_sig_opt', {}));
  let sigRowLimit = 80, sigPrev = null, sigSigStr = '', sigLogs = [], sigUnsub = null, sigAcc = null, sigMode = '', lastSigLog = 0;

  function flagTxt(code) {
    const [k, pts, x1, x2, x3, x4] = String(code).split('|');
    switch (k) {
      case 'STO_ZONE': return 'Stoch di zona ekstrem (≤ level BUY / ≥ level SELL)';
      case 'STO_EXIT': return `Stoch baru keluar zona (${x1} bar lalu)`;
      case 'AO_SHIFT': return `AO berganti warna (${+x1 + 1} bar lalu)`;
      case 'AO_LIVE': return 'AO mulai berganti warna (bar berjalan, belum close)';
      case 'STO_X': return `Stoch K cross D (${+x1 + 1} bar lalu)`;
      case 'DIV': return `${x4 === '0' ? 'Potensi ' : ''}${x1 === '0' ? 'divergence reguler' : 'hidden divergence'} ${x2 === '0' ? 'AO' : 'Stoch'} (${x3} bar lalu${x4 === '0' ? ', belum terkonfirmasi' : ''})`;
      case 'OTE': return 'Harga di zona OTE fibo (rule EA)';
      case 'HTF': return String(pts).startsWith('-') ? 'Melawan trend AO H1/H4/D1' : 'Searah trend AO H1/H4/D1';
      case 'SWEEP': return `Liquidity sweep di ${x1} (wick menembus, close kembali)`;
      case 'CNDL': return 'Candle konfirmasi (engulfing / pin bar)';
      case 'LVL': return `Dekat level pendukung ${x1}`;
      case 'LVLB': return `Terhalang level ${x1} di dekat harga`;
      case 'REG_CT': return 'Melawan tren kuat (ADX tinggi)';
      case 'REG_TR': return 'Searah tren kuat (ADX tinggi)';
      case 'REG_RNG': return 'Pasar ranging (cocok utk reversal)';
      case 'VOL_LOW': return 'Volatilitas rendah (ATR di bawah rata-rata)';
      case 'VOL_HIGH': return 'Volatilitas sangat tinggi';
      case 'SPR': return 'Spread lebar dibanding ATR';
      case 'KZ': return `Kill zone ${x1}`;
      case 'SEPI': return 'Di luar sesi utama';
      case 'NEWS': return 'Jendela news aktif';
      case 'MTF_AL': return `Searah sinyal TF ${x1}`;
      case 'MTF_CF': return `Berlawanan dengan trigger TF ${x1}`;
      case 'F_STO': return `Stoch mendekati zona${+x1 > 0 ? ` (~${x1} bar lagi)` : ''}`;
      case 'F_AO': return 'Momentum AO melambat / mulai berbalik';
      case 'F_OTE': return 'Harga dekat zona OTE fibo';
      case 'F_DIV': return 'Potensi divergence (pivot belum terkonfirmasi)';
      default: return k;
    }
  }
  const flagItems = f => String(f || '').split(',').filter(Boolean).map(c => { const pts = c.split('|')[1]; return { txt: flagTxt(c), pts: +pts }; });

  const stageRank = o => (o.stage === 'trigger' ? 3000 : o.stage === 'watch' ? 2000 : o.stage === 'forming' ? 1000 : 0) + (+o.score || 0);
  function bestSide(t) { const b = t.buy || {}, s = t.sell || {}; return stageRank(b) >= stageRank(s) ? { dir: 'buy', o: b } : { dir: 'sell', o: s }; }

  /* ---- kalibrasi: peluang historis dari hasil outcome tracker ---- */
  const bucket = s => s >= 80 ? '80-100' : s >= 60 ? '60-79' : s >= 40 ? '40-59' : '0-39';
  const wilsonLow = (w, n) => { if (!n) return 0; const z = 1.96, p = w / n; return (p + z * z / (2 * n) - z * Math.sqrt((p * (1 - p) + z * z / (4 * n)) / n)) / (1 + z * z / n); };
  function agg(rows) {
    let tp = 0, sl = 0, to = 0, sum = 0, n = 0;
    rows.forEach(r => { if (!r.res) return; n++; if (r.res === 'tp') tp++; else if (r.res === 'sl') sl++; else to++; sum += +r.r || 0; });
    const dec = tp + sl;
    return { n, tp, sl, to, dec, wr: dec ? tp / dec : null, lo: dec ? wilsonLow(tp, dec) : null, exp: n ? sum / n : null };
  }
  function calibFor(tf, stage, score) {
    const base = sigLogs.filter(r => r.res && r.stage === stage);
    const a = agg(base.filter(r => r.tf === tf && bucket(r.score) === bucket(score)));
    if (a.dec >= 8) return { ...a, scope: `${tf} · skor ${bucket(score)}` };
    const b = agg(base.filter(r => r.tf === tf));
    if (b.dec >= 8) return { ...b, scope: `${tf} (semua skor)` };
    return { none: true, dec: Math.max(a.dec, b.dec) };
  }
  const pc = v => v == null ? '—' : (v * 100).toFixed(0) + '%';
  const rr1 = v => v == null ? '—' : (v >= 0 ? '+' : '') + v.toFixed(2) + 'R';

  function stoSvg(sto) {
    const k = sto.kBars || [], d = sto.dBars || [], w = 160, h = 62, y = v => h - 3 - Math.max(0, Math.min(100, v)) / 100 * (h - 6);
    if (k.length < 2) return '';
    const x = i => i / (k.length - 1) * (w - 8) + 2, line = a => a.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const bl = +sto.buyLv || 25, sl = +sto.sellLv || 75;
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><rect x="0" y="${y(bl)}" width="${w}" height="${h - y(bl)}" fill="rgba(61,242,166,.2)"/><rect x="0" y="0" width="${w}" height="${y(sl)}" fill="rgba(255,95,126,.2)"/>`
      + `<line x1="0" x2="${w}" y1="${y(bl)}" y2="${y(bl)}" stroke="rgba(61,242,166,.7)" stroke-dasharray="3 3"/><line x1="0" x2="${w}" y1="${y(sl)}" y2="${y(sl)}" stroke="rgba(255,95,126,.7)" stroke-dasharray="3 3"/><line x1="0" x2="${w}" y1="${y(50)}" y2="${y(50)}" stroke="rgba(255,255,255,.12)"/>`
      + `<polyline points="${line(d)}" fill="none" stroke="#fff" stroke-width="1.3" opacity=".75"/><polyline points="${line(k)}" fill="none" stroke="#ffd25e" stroke-width="2.2" stroke-linejoin="round"/>`
      + `<circle cx="${x(k.length - 1)}" cy="${y(k[k.length - 1])}" r="3.5" fill="#ffd25e"/></svg>`;
  }
  function aoSvg(ao) {
    const v = ao.bars || [], w = 160, h = 62;
    if (v.length < 3) return '';
    const mx = Math.max(1e-9, ...v.map(Math.abs)), bw = w / (v.length - 1), mid = h / 2;
    const sh = ao.shiftAgo >= 0 ? v.length - 2 - ao.shiftAgo + 0 : -1;
    let out = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><line x1="0" x2="${w}" y1="${mid}" y2="${mid}" stroke="rgba(255,255,255,.25)"/>`;
    for (let i = 1; i < v.length; i++) {
      const g = v[i] > v[i - 1], hh = Math.max(1.5, Math.abs(v[i]) / mx * (mid - 3)), yy = v[i] >= 0 ? mid - hh : mid;
      const xx = (i - 1) * bw + 1.5, hit = i === sh;
      out += `<rect x="${xx.toFixed(1)}" y="${yy.toFixed(1)}" width="${(bw - 3).toFixed(1)}" height="${hh.toFixed(1)}" rx="1.5" fill="${g ? '#3df2a6' : '#ff5f7e'}"${hit ? ' stroke="#fff" stroke-width="1.6"' : ''}/>`;
    }
    return out + '</svg>';
  }

  function ctxChips(t, dir) {
    const c = t.ctx || {}, ch = [];
    const reg = { trend_up: ['Tren naik', c.adxDir > 0 ? '' : 'warn'], trend_dn: ['Tren turun', ''], range: ['Ranging', ''], mid: ['Transisi', ''], na: ['', ''] }[c.reg] || ['', ''];
    if (reg[0]) ch.push(`<span class="cx${(dir === 'buy' && c.reg === 'trend_dn') || (dir === 'sell' && c.reg === 'trend_up') ? ' warn' : ''}">📈 ${reg[0]}${c.adx ? ' · ADX ' + (+c.adx).toFixed(0) : ''}</span>`);
    ch.push(`<span class="cx${c.sess === 'SEPI' ? ' warn' : c.kz ? ' ok' : ''}">🕒 ${c.sess}${c.kz ? ' · kill zone' : ''}</span>`);
    if (c.vol) ch.push(`<span class="cx${c.vol < .7 ? ' warn' : ''}">🌊 vol ${(+c.vol).toFixed(2)}x${c.atr ? ' · ATR ' + (+c.atr).toFixed(2) : ''}</span>`);
    if (c.spr) ch.push(`<span class="cx${c.spr > .2 ? ' warn' : ''}">↔ spread ${(c.spr * 100).toFixed(0)}% ATR</span>`);
    if (c.news) ch.push('<span class="cx bad">📰 news</span>');
    const sw = dir === 'buy' ? c.sweepB : c.sweepS, nr = dir === 'buy' ? c.nearB : c.nearS, bk = dir === 'buy' ? c.blkB : c.blkS;
    if (sw) ch.push(`<span class="cx ok">💧 sweep ${sw}</span>`);
    if (nr) ch.push(`<span class="cx ok">📍 dekat ${nr}</span>`);
    if (bk) ch.push(`<span class="cx warn">⛔ ${bk} di dekat</span>`);
    if (c.candle === (dir === 'buy' ? 1 : -1)) ch.push('<span class="cx ok">🕯 candle konfirmasi</span>');
    return ch.join('');
  }

  function sigCardHtml(t) {
    if (!t.valid) return `<div class="card sig-card tilt"><div class="sig-head"><span class="sig-tf">${t.tf}</span><span class="sig-pill none">menunggu data</span></div><div class="sig-note">Indikator timeframe ini belum siap di MT5 (riwayat belum dimuat).</div></div>`;
    const bs = bestSide(t), o = bs.o, buy = bs.dir === 'buy', trig = o.stage === 'trigger', watch = o.stage === 'watch', form = o.stage === 'forming', none = o.stage === 'none';
    const pill = trig ? (buy ? 'buy' : 'sell') : watch ? (buy ? 'bw' : 'sw') : form ? 'fm' : 'none';
    const label = none ? 'TIDAK ADA SETUP' : form ? `SETUP ${buy ? 'BUY' : 'SELL'} FORMING` : `${buy ? 'BUY' : 'SELL'} ${trig ? 'TRIGGER' : 'WATCH'}`;
    const ao = t.ao || {}, sto = t.sto || {};
    const aoTxt = ao.liveShift ? `bar berjalan → ${ao.liveCol > 0 ? 'HIJAU' : 'MERAH'}` : ao.shiftDir ? `${ao.shiftDir > 0 ? 'merah→hijau' : 'hijau→merah'} ${ao.shiftAgo + 1} bar lalu` : '—';
    const divs = (t.div || []).map(d => {
      const bull = d.t > 0, pot = d.conf === 0, tip = `${pot ? 'POTENSI (belum terkonfirmasi) · ' : ''}${bull ? 'Bullish' : 'Bearish'} ${d.kind ? 'hidden' : 'reguler'} ${d.osc ? 'Stoch' : 'AO'}: harga ${(+d.pB).toFixed(2)} → ${(+d.pA).toFixed(2)}, osilator ${(+d.oB).toFixed(2)} → ${(+d.oA).toFixed(2)}`;
      return `<span class="div-chip ${bull ? 'bull' : 'bear'}${d.kind ? ' hid' : ''}${pot ? ' pot' : ''}" title="${tip}">${bull ? '▲ Bullish' : '▼ Bearish'} ${d.kind ? 'Hidden' : 'Reguler'} · ${d.osc ? 'STO' : 'AO'} · ${d.ago} bar${pot ? ' · potensi' : ''}</span>`;
    }).join('') || '<span class="div-none">Tidak ada divergence segar (pivot terbaru ≤ batas usia).</span>';
    const flags = none ? '' : `<ul class="sig-flags">${flagItems(o.f).map(f => `<li><span>${f.txt}</span><b class="${f.pts < 0 ? 'neg' : ''}">${f.pts > 0 ? '+' : ''}${f.pts}</b></li>`).join('')}</ul>`;
    const barCol = trig ? (buy ? 'var(--green)' : 'var(--red)') : watch ? 'var(--blue)' : form ? '#9ef0ff' : 'var(--faint)';
    let cal = '';
    if (trig || watch) { const k = calibFor(t.tf, o.stage, +o.score || 0); cal = k.none ? `<div class="calib none">📊 Peluang historis: belum cukup data (${k.dec}/8 hasil terselesaikan)</div>` : `<div class="calib ${k.exp >= 0 ? 'ok' : 'bad'}">📊 ${k.scope}: menang <b>${pc(k.wr)}</b> (batas bawah ${pc(k.lo)}) · ekspektasi <b>${rr1(k.exp)}</b> · n=${k.n}</div>`; }
    return `<div class="card sig-card tilt ${!none && !form ? (buy ? 'buy' : 'sell') : ''}${trig ? ' trig' : ''}">
      <div class="sig-head"><span class="sig-tf">${t.tf}</span><span class="sig-pill ${pill}">${label}</span><span class="sig-score"><small>${form ? 'kesiapan' : 'skor'}</small>${none ? '—' : o.score}</span></div>
      <div class="riskbar" style="margin:0 0 10px"><i style="width:${none ? 0 : o.score}%;background:${barCol}"></i></div>
      <div class="sig-row">
        <div class="sig-box"><h5>Stochastic <em>K ${(+sto.k).toFixed(1)} · D ${(+sto.d).toFixed(1)}</em></h5>${stoSvg(sto)}</div>
        <div class="sig-box"><h5>AO <em>${aoTxt}</em></h5>${aoSvg(ao)}</div>
      </div>
      <div class="sig-div">${divs}</div>${cal}<div class="sig-ctx">${ctxChips(t, bs.dir)}</div>${flags}
      <div class="sig-note">Bias trend H1/H4/D1: ${t.bias > 0 ? '▲ UP' : t.bias < 0 ? '▼ DOWN' : 'netral'} · zona Stoch ${(+sto.buyLv || 25)} / ${(+sto.sellLv || 75)}</div>
    </div>`;
  }

  function beep() { try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.setValueAtTime(.12, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .4); o.start(); o.stop(c.currentTime + .42); } catch (e) { /* tanpa audio */ } }
  function sigAlerts(list) {
    const cur = {}; list.forEach(t => { if (!t.valid) return; ['buy', 'sell'].forEach(d => { cur[t.tf + '_' + d] = (t[d] || {}).stage || 'none'; }); });
    if (sigPrev) list.forEach(t => {
      if (!t.valid || !sigSel.has(t.tf)) return;
      ['buy', 'sell'].forEach(d => {
        const o = t[d] || {}, k = t.tf + '_' + d;
        if (o.stage === 'trigger' && sigPrev[k] !== 'trigger' && (+o.score || 0) >= sigOpt.min) {
          const msg = `🎯 ${t.tf} ${d === 'buy' ? 'BUY' : 'SELL'} TRIGGER · skor ${o.score}`;
          FX().toast(msg); if (sigOpt.sound) beep();
          if (sigOpt.notif && window.Notification && Notification.permission === 'granted') { try { new Notification('Golden Break Sinyal', { body: msg }); } catch (e) { /* abaikan */ } }
        }
      });
    });
    sigPrev = cur;
  }

  function resTag(r) {
    if (r.res === 'tp') return `<span class="tag buy">TP ✔ ${rr1(+r.r)}</span>`;
    if (r.res === 'sl') return `<span class="tag sell">SL ✖ ${rr1(+r.r)}</span>`;
    if (r.res === 'timeout') return `<span class="tag neutral">timeout ${rr1(+r.r)}</span>`;
    return (Date.now() - r.ts < 12 * 3600e3 && r.sl) ? '<span class="tag medium">dilacak…</span>' : '<span style="color:var(--faint)">—</span>';
  }
  function renderSigLog() {
    const el = $('sigLog'); if (!el) return;
    const fx = FX(), a = fx.account, lp = livePrice().p, pip = a && +a.pipSize > 0 ? +a.pipSize : 0.1;
    const head = '<thead><tr><th>Waktu</th><th>TF</th><th>Arah</th><th>Tahap</th><th>Skor</th><th>Entry</th><th>SL / TP</th><th>Hasil</th><th>Sejak sinyal</th><th>Konteks</th><th>Alasan</th></tr></thead>';
    const all = sigLogs.filter(r => sigSel.has(r.tf)), rows = all.slice(0, sigRowLimit); const sm = $('sigMore'); if (sm) { sm.style.display = all.length > sigRowLimit ? 'flex' : 'none'; sm.firstElementChild.textContent = `Tampilkan 80 lagi (${all.length - sigRowLimit} tersisa)`; }
    if (!rows.length) { el.innerHTML = head + '<tbody><tr><td class="empty" colspan="11">Belum ada sinyal tercatat untuk timeframe terpilih.</td></tr></tbody>'; return; }
    el.innerHTML = head + '<tbody>' + rows.map(r => {
      const buy = r.dir === 'buy', mv = lp != null && r.price && !r.res ? (buy ? lp - r.price : r.price - lp) / pip : null;
      return `<tr><td class="mono">${new Date(r.ts).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td><td class="strong">${r.tf}</td>`
        + `<td><span class="tag ${buy ? 'buy' : 'sell'}">${buy ? 'BUY' : 'SELL'}</span></td><td><span class="tag ${r.stage === 'trigger' ? 'high' : 'low'}">${r.stage}</span></td><td class="mono">${r.score}</td><td class="mono">${r.price}</td>`
        + `<td class="mono">${r.sl ? r.sl + ' / ' + r.tp + ' (' + (+r.rr).toFixed(1) + 'R)' : '—'}</td><td>${resTag(r)}</td>`
        + `<td class="mono ${mv == null ? '' : mv >= 0 ? 'pos' : 'neg'}">${mv == null ? '—' : (mv >= 0 ? '+' : '') + mv.toFixed(1) + 'p'}</td>`
        + `<td style="white-space:normal;min-width:120px;font-size:10.5px">${r.sess || ''}${r.reg ? ' · ' + r.reg : ''}</td>`
        + `<td style="white-space:normal;min-width:260px">${flagItems(r.f || r.flags).map(f => f.txt).join(' · ')}</td></tr>`;
    }).join('') + '</tbody>';
  }

  function calibTable(title, groups) {
    const rows = groups.map(g => {
      const x = agg(g.rows);
      if (!x.n) return `<tr><td class="strong">${g.label}</td><td class="mono" colspan="5" style="color:var(--faint)">belum ada hasil</td></tr>`;
      return `<tr><td class="strong">${g.label}</td><td class="mono">${x.n}</td><td class="mono"><span class="pos">${x.tp}</span>/<span class="neg">${x.sl}</span>/${x.to}</td>`
        + `<td><div class="mini"><i style="width:${x.wr == null ? 0 : x.wr * 100}%"></i></div></td><td class="mono">${pc(x.wr)} <small style="color:var(--faint)">(≥${pc(x.lo)})</small></td><td class="mono ${x.exp >= 0 ? 'pos' : 'neg'}">${rr1(x.exp)}</td></tr>`;
    }).join('');
    return `<div class="card table-card"><div class="table-scroll" style="max-height:none"><table style="min-width:0"><thead><tr><th>${title}</th><th>n</th><th>TP/SL/TO</th><th>Winrate</th><th></th><th>E[R]</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  }
  function renderCalib() {
    const el = $('calibBody'); if (!el) return;
    const st = sigOpt.calStage, all = sigLogs.filter(r => r.res), base = st === 'all' ? all : all.filter(r => r.stage === st);
    const pend = sigLogs.filter(r => !r.res && r.sl && Date.now() - r.ts < 12 * 3600e3).length, tot = agg(base);
    const grp = (keys, f) => keys.map(k => ({ label: k, rows: base.filter(r => f(r) === k) }));
    const sess = [...new Set(base.map(r => r.sess).filter(Boolean))];
    const regs = [...new Set(base.map(r => r.reg).filter(Boolean))];
    el.innerHTML = `<div class="fibo-head">Dari <b>${tot.n}</b> sinyal ${st === 'all' ? '' : st} yang sudah selesai (${pend} masih dilacak): TP <b class="pos">${tot.tp}</b> · SL <b class="neg">${tot.sl}</b> · timeout ${tot.to} · winrate ${pc(tot.wr)} · ekspektasi <b>${rr1(tot.exp)}</b>. `
      + `Hasil = menyentuh TP atau SL fibo (rule EA) lebih dulu, dilacak tick demi tick; timeout setelah ${30} candle TF sinyal. <em>Batas bawah</em> = interval Wilson 95%: makin kecil n, makin tidak pasti. Angka bagus dengan n kecil jangan dipercaya.</div>`
      + `<div class="calib-grid">${calibTable('Per timeframe', grp(SIG_TFS, r => r.tf))}${calibTable('Per skor', grp(['0-39', '40-59', '60-79', '80-100'], r => bucket(r.score)))}${calibTable('Per sesi', grp(sess, r => r.sess))}${calibTable('Per regime', grp(regs, r => r.reg))}${calibTable('Per arah', grp(['buy', 'sell'], r => r.dir))}</div>`;
  }

  function renderLevels() {
    const el = $('lvPanel'); if (!el) return;
    const a = FX().account, lv = (a && a.lv) || [];
    if (!lv.length) { el.innerHTML = '<div class="mtf-empty">Level kunci belum diterima (butuh EA v4.14).</div>'; return; }
    const lp = livePrice(), price = lp.p, pip = a && +a.pipSize > 0 ? +a.pipSize : 0.1;
    const rows = [...lv].sort((x, y) => y.p - x.p); let out = '', placed = price == null;
    const prow = () => `<div class="lrow price"><span class="ln">HARGA</span><span class="lr"></span><span class="lp">${fp(price)}</span><span class="ld">${lp.src.split(' ')[0]}</span></div>`;
    rows.forEach(r => {
      if (!placed && price >= r.p) { out += prow(); placed = true; }
      const d = price == null ? null : (r.p - price) / pip, role = r.t > 0 ? 'sl' : r.t < 0 ? 'tp' : 'mid';
      out += `<div class="lrow ${role}"><span class="ln">${r.n}</span><span class="lr">${r.t > 0 ? 'R' : r.t < 0 ? 'S' : '·'}</span><span class="lp">${fp(r.p)}</span><span class="ld">${d == null ? '' : (d >= 0 ? '+' : '') + d.toFixed(1) + 'p'}</span></div>`;
    });
    if (!placed) out += prow();
    el.innerHTML = `<div class="lad">${out}</div><div class="sig-note">R = level bertipe resistance (PDH, PWH, high sesi), S = support (PDL, PWL, low sesi), · = netral (open harian/mingguan, PDC, angka bulat). Dipakai EA untuk konfluens, deteksi liquidity sweep, dan penalti bila level menghalangi.</div>`;
  }

  function renderSig(force) {
    if (activeView() !== 'sig') return;
    const fx = FX(), a = fx.account, cardsEl = $('sigCards'); if (!cardsEl) return;
    const now = performance.now();
    if (force || now - lastSigLog > 900) { lastSigLog = now; renderSigLog(); renderLevels(); renderCalib(); }
    const list = (a && a.sig) || [];
    if (!list.length) {
      $('sigSummary').innerHTML = ''; sigSigStr = '';
      cardsEl.innerHTML = '<div class="mtf-empty" style="grid-column:1/-1">Data sinyal belum diterima.<br>Pastikan EA sudah <b>v4.14</b> (input <code>InpEnableSig = true</code>) dan <code>api/webhook.js</code> terbaru ter-deploy. Detail: tombol 🩺 Diagnosa.</div>';
      return;
    }
    const sel = list.filter(t => sigSel.has(t.tf));
    const sum = sel.map(t => {
      if (!t.valid) return '';
      const b = bestSide(t), o = b.o;
      if (o.stage === 'none') return `<span class="sig-sum"><b>${t.tf}</b> netral</span>`;
      const c = o.stage === 'trigger' ? (b.dir === 'buy' ? 'buy' : 'sell') : o.stage === 'watch' ? (b.dir === 'buy' ? 'bw' : 'sw') : 'fm';
      return `<span class="sig-sum ${c}"><b>${t.tf}</b> ${b.dir === 'buy' ? 'BUY' : 'SELL'} ${o.stage === 'trigger' ? '🎯' : o.stage === 'watch' ? '👀' : '⏳'} ${o.score}</span>`;
    }).join('');
    const sigStr = JSON.stringify(sel) + sum + sigLogs.length;
    if (force || sigStr !== sigSigStr) { sigSigStr = sigStr; $('sigSummary').innerHTML = sum || '<span class="div-none">Pilih minimal satu timeframe.</span>'; cardsEl.innerHTML = sel.map(sigCardHtml).join(''); }
  }
  function sigWatchLog() {
    const fx = FX(); if (!fx.db || !fx.accountId || (fx.accountId === sigAcc && sigMode === fx.eco.mode)) return;
    if (sigUnsub) { try { sigUnsub(); } catch (e) { /* abaikan */ } }
    sigAcc = fx.accountId; sigMode = fx.eco.mode; sigLogs = [];
    sigUnsub = fx.eco.signals(sigAcc, rows => { sigLogs = rows.map(d => { const x = { ...d }; x.ts = tms2(x.ts); return x; }); renderSigLog(); }, err => console.warn('signals', err));
  }
  window.__SIGLOGS = () => sigLogs;
  $('sigMore')?.addEventListener('click', () => { sigRowLimit += 80; renderSigLog(); });
  (function initSigUi() {
    const chips = $('sigTfChips'); if (!chips) return;
    const paint = () => { chips.innerHTML = SIG_TFS.map(tf => `<button class="tfchip${sigSel.has(tf) ? ' on' : ''}" data-tf="${tf}">${tf}</button>`).join(''); };
    paint();
    chips.addEventListener('click', e => { const b = e.target.closest('[data-tf]'); if (!b) return; sigSel.has(b.dataset.tf) ? sigSel.delete(b.dataset.tf) : sigSel.add(b.dataset.tf); localStorage.setItem('fx_sig_tfs', JSON.stringify([...sigSel])); paint(); renderSig(true); });
    const save = () => localStorage.setItem('fx_sig_opt', JSON.stringify(sigOpt));
    const cs = $('calibStage'); if (cs) { cs.value = sigOpt.calStage; cs.addEventListener('change', e => { sigOpt.calStage = e.target.value; save(); renderCalib(); }); }
    $('sigSound').checked = sigOpt.sound; $('sigNotif').checked = sigOpt.notif; $('sigMin').value = sigOpt.min;
    $('sigSound').addEventListener('change', e => { sigOpt.sound = e.target.checked; save(); if (sigOpt.sound) beep(); });
    $('sigNotif').addEventListener('change', e => { sigOpt.notif = e.target.checked; save(); if (sigOpt.notif && window.Notification && Notification.permission !== 'granted') Notification.requestPermission(); });
    $('sigMin').addEventListener('change', e => { sigOpt.min = Math.max(0, Math.min(100, +e.target.value || 0)); e.target.value = sigOpt.min; save(); });
  })();

  /* ================= update menyeluruh ================= */
  function activeView() { const v = document.querySelector('.view.active'); return v ? v.id.replace('view-', '') : ''; }
  function updateHero() { const n = activeView(), fx = FX(); if (n && HERO[n] && iso[n]) { try { HERO[n](fx); } catch (e) { console.warn('hero', n, e); } } }
  function update() { updateHud(); updateHero(); livePrice(); renderMTF(true); sigWatchLog(); sigAlerts((FX().account && FX().account.sig) || []); renderSig(true); paintBroker(); paintBanner(); if ($('diagModalOverlay').classList.contains('show')) $('diagBody').innerHTML = diagHtml(); }
  window.__FXUI = { update, diagChanged: () => { paintBanner(); } };
  document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => setTimeout(() => { updateHero(); renderMTF(true); renderSig(true); kick(); }, 0)));
  setInterval(() => { paintBanner(); paintBroker(); }, 3000);

  /* ================= parallax dunia + percikan ================= */
  const sp = document.querySelector('.sparks');
  if (sp && !reduce) for (let i = 0; i < 14; i++) { const s = document.createElement('i'); s.style.cssText = `left:${Math.random() * 100}%;animation-duration:${9 + Math.random() * 12}s;animation-delay:${-Math.random() * 18}s;scale:${.6 + Math.random() * .9}`; sp.appendChild(s); }
  if (fine && !reduce) document.addEventListener('mousemove', e => { const r = document.documentElement; r.style.setProperty('--px', (e.clientX / innerWidth - .5).toFixed(3)); r.style.setProperty('--py', (e.clientY / innerHeight - .5).toFixed(3)); }, { passive: true });

  Feed.start();
  update();
})();


