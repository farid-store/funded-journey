'use strict';
const crypto = require('crypto');
const admin = require('firebase-admin');

function fail(res, status, message) {
  return res.status(status).json({ ok: false, status: 'ERROR', error: message });
}
function hashFull(str) {
  let h = 0x811c9dc5;
  const s = 'GBC::FARID_SIDDIQ::2026::' + String(str);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
function decodeB64(value) {
  const b64 = String(value).replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(b64 + '='.repeat((4 - b64.length % 4) % 4), 'base64').toString('utf8');
}
function parseProof(rawUrl) {
  const url = new URL(String(rawUrl));
  const compact = url.searchParams.get('gbc') || url.searchParams.get('p');
  const legacyRaw = url.searchParams.get('verify');
  const legacySig = (url.searchParams.get('sig') || '').toLowerCase();
  if (compact) {
    const parts = compact.split('~');
    const sig = String(parts.pop() || '').toLowerCase();
    const body = parts.join('~');
    const checksumValid = sig.length === 6 && sig === hashFull(body).slice(0, 6);
    if (!checksumValid) return { checksumValid: false, type: '', data: null };
    if (parts[0] === 'P' && parts.length >= 14) {
      const [, id, login, trader, symbol, side, volume, net, entry, exit, sl, tp, date, currency, firm] = parts;
      return { checksumValid, type: 'PNL', data: { id, login, trader, symbol, side: side === 'S' ? 'SELL' : 'BUY', volume, net: Number(net), entry, exit, sl, tp, date, currency, firm } };
    }
    if (parts[0] === 'C' && parts.length >= 11) {
      const [, login, trader, firm, start, equity, target, winRate, count, date, currency, payoutAmount, payoutCount, payoutNetwork, payoutTx, payoutToken] = parts;
      return { checksumValid, type: 'CERT', data: { login, trader, firm, start: Number(start), equity: Number(equity), target: Number(target), winRate: Number(winRate), count: Number(count), date, currency, payoutAmount: Number(payoutAmount || 0), payoutCount: Number(payoutCount || 0), payoutNetwork, payoutTx, payoutToken } };
    }
    if (parts[0] === 'L' && parts.length >= 7) {
      const [, trader, total, count, firms, accounts, date] = parts;
      return { checksumValid, type: 'LIFE', data: { trader, total: Number(total), count: Number(count), firms: Number(firms), accounts: Number(accounts), date } };
    }
    return { checksumValid, type: '', data: null };
  }
  if (legacyRaw) {
    const checksumValid = legacySig === hashFull(legacyRaw);
    if (!checksumValid) return { checksumValid: false, type: '', data: null };
    try {
      const data = JSON.parse(decodeB64(legacyRaw));
      const type = String(data.t || '').toUpperCase();
      if (type === 'PNL') return { checksumValid, type, data: {
        id: data.id || data.ticket, login: data.login || data.lg, symbol: data.symbol || data.sy,
        side: String(data.side || data.sd || '').toUpperCase(), volume: data.volume != null ? data.volume : data.vl,
        net: data.net != null ? data.net : data.np, entry: data.entry != null ? data.entry : data.en,
        exit: data.exit != null ? data.exit : data.ex, sl: data.sl, tp: data.tp
      } };
      if (type === 'CERT') return { checksumValid, type, data: {
        login: data.login || data.lg, start: data.start != null ? data.start : data.sb,
        equity: data.equity != null ? data.equity : data.eq, count: data.count != null ? data.count : data.ct,
        winRate: data.winRate != null ? data.winRate : data.wr,
        payoutAmount: data.payoutAmount != null ? data.payoutAmount : data.po && data.po.totalNum,
        payoutCount: data.payoutCount != null ? data.payoutCount : data.po && data.po.count,
        payoutTx: data.payoutTx || data.po && data.po.txHash
      } };
      if (type === 'LIFE') return { checksumValid, type, data: {
        total: data.total != null ? data.total : data.life && data.life.totalNum,
        count: data.count != null ? data.count : data.life && data.life.count,
        firms: data.firms != null ? data.firms : data.life && data.life.firmCount,
        accounts: data.accounts != null ? data.accounts : data.life && data.life.accountCount
      } };
      return { checksumValid, type, data };
    } catch (_) { return { checksumValid: false, type: '', data: null }; }
  }
  return { checksumValid: false, type: '', data: null };
}
const norm = v => String(v == null ? '' : v).trim().toLowerCase();
const num = v => { const direct = Number(v); if (Number.isFinite(direct)) return direct; const cleaned = String(v == null ? '' : v).replace(/,/g, '').replace(/[^0-9.-]/g, ''); const parsed = Number(cleaned); return Number.isFinite(parsed) ? parsed : 0; };
const closeEnough = (a, b) => Math.abs(num(a) - num(b)) <= Math.max(0.011, Math.abs(num(b)) * 0.00001);
function accountLogin(data, id) {
  return norm(data.login || data.accountLogin || data.accountId || data.mt5Login || id);
}
async function getPayoutItems(db) {
  const snap = await db.collection('gbcPublic').doc('payoutRegistry').get();
  const items = snap.exists && snap.data() ? snap.data().items : [];
  return Array.isArray(items) ? items : [];
}
function payoutAccountMatch(item, login) {
  const wanted = norm(login);
  const values = [item.accountId, item.login, item.accountLabel].map(norm).filter(Boolean);
  if (values.includes(wanted)) return true;
  const digits = value => String(value || '').match(/\d{4,}/g) || [];
  const wantedDigits = new Set(digits(wanted));
  return wantedDigits.size > 0 && values.some(value => digits(value).some(part => wantedDigits.has(part)));
}
async function verifyPnl(db, d) {
  if (!d || !d.id || !d.login || !d.symbol) return { verified: false, reason: 'Payload transaksi tidak lengkap.' };
  let snap;
  try { snap = await db.collectionGroup('history').where('ticket', '==', String(d.id)).limit(5).get(); }
  catch (_) { return { verified: false, reason: 'Riwayat transaksi belum dapat dibaca.' }; }
  let docs = snap.docs;
  if (!docs.length && /^\d+$/.test(String(d.id))) {
    try { snap = await db.collectionGroup('history').where('ticket', '==', Number(d.id)).limit(5).get(); docs = snap.docs; } catch (_) {}
  }
  for (const doc of docs) {
    const row = doc.data() || {};
    const accountRef = doc.ref.parent.parent;
    const accountSnap = accountRef ? await accountRef.get() : null;
    const account = accountSnap && accountSnap.exists ? accountSnap.data() || {} : {};
    const login = accountLogin(account, accountRef ? accountRef.id : '');
    const rowTicket = norm(row.ticket || doc.id);
    const side = /sell/i.test(String(row.type || row.side || '')) ? 'SELL' : 'BUY';
    const net = row.netProfit != null ? row.netProfit : num(row.profit) + num(row.swap) + num(row.commission);
    const checks = [
      rowTicket === norm(d.id),
      login === norm(d.login) || norm(row.login || row.accountLogin) === norm(d.login),
      norm(row.symbol) === norm(d.symbol),
      side === String(d.side).toUpperCase(),
      closeEnough(row.volume, d.volume),
      closeEnough(row.openPrice, d.entry),
      closeEnough(row.closePrice, d.exit),
      closeEnough(net, d.net),
      !d.sl || d.sl === '-' || (row.sl != null || row.stopLoss != null) && closeEnough(row.sl != null ? row.sl : row.stopLoss, d.sl),
      !d.tp || d.tp === '-' || (row.tp != null || row.takeProfit != null) && closeEnough(row.tp != null ? row.tp : row.takeProfit, d.tp)
    ];
    if (checks.every(Boolean)) return { verified: true, reason: 'Checksum URL dan rekaman MT5 cocok.', source: 'accounts/{accountId}/history' };
  }
  return { verified: false, reason: 'Transaksi tidak ditemukan atau detailnya berbeda dari riwayat MT5.' };
}
async function findAccount(db, login) {
  const key = String(login || '').trim();
  if (!key) return null;
  const direct = await db.collection('accounts').doc(key).get();
  if (direct.exists) return direct;
  for (const field of ['login', 'accountId', 'mt5Login']) {
    try {
      const found = await db.collection('accounts').where(field, '==', key).limit(2).get();
      if (!found.empty) return found.docs[0];
    } catch (_) {}
  }
  return null;
}
function accountSnapshotMatches(account, d) {
  const start = account.startingBalance != null ? account.startingBalance : (account.initialBalance != null ? account.initialBalance : account.balance);
  const equity = account.equity != null ? account.equity : account.balance;
  if (start == null || equity == null) return false;
  return closeEnough(start, d.start != null ? d.start : d.sb) && closeEnough(equity, d.equity != null ? d.equity : d.eq);
}
async function verifyCert(db, d) {
  const login = d.login || d.lg;
  if (!login) return { verified: false, reason: 'Login akun pada sertifikat tidak tersedia.' };
  const accountSnap = await findAccount(db, login);
  if (!accountSnap || !accountSnapshotMatches(accountSnap.data() || {}, d)) {
    return { verified: false, reason: 'Akun atau snapshot balance/equity sertifikat tidak cocok dengan database.' };
  }
  const history = await accountSnap.ref.collection('history').get();
  const rows = history.docs.map(doc => doc.data() || {});
  const wins = rows.filter(row => num(row.netProfit != null ? row.netProfit : row.profit) > 0).length;
  const winRate = rows.length ? wins / rows.length * 100 : 0;
  const expectedCount = num(d.count != null ? d.count : d.ct);
  const expectedWinRate = num(d.winRate != null ? d.winRate : String(d.wr || '').replace('%', ''));
  if (rows.length !== expectedCount || !closeEnough(winRate, expectedWinRate)) {
    return { verified: false, reason: 'Jumlah trade atau win rate sertifikat tidak cocok dengan history database.' };
  }
  const amount = d.payoutAmount != null ? d.payoutAmount : num(d.po && d.po.totalNum);
  const count = d.payoutCount != null ? d.payoutCount : num(d.po && d.po.count);
  if (amount > 0 && count > 0) {
    const items = await getPayoutItems(db);
    const matched = items.filter(x => payoutAccountMatch(x, login));
    const total = matched.reduce((sum, x) => sum + num(x.amount), 0);
    const tx = String(d.payoutTx || d.po && d.po.txHash || '').replace(/^0x/i, '').toLowerCase();
    const txMatches = !tx || matched.some(x => String(x.txHash || '').replace(/^0x/i, '').toLowerCase() === tx);
    if (matched.length === count && closeEnough(total, amount) && txMatches) {
      return { verified: true, reason: 'Checksum URL, snapshot akun, history trade, dan payout registry cocok.', source: 'accounts/{accountId} + history + gbcPublic/payoutRegistry' };
    }
    return { verified: false, reason: 'Data payout sertifikat tidak cocok dengan payout registry.' };
  }
  return { verified: true, reason: 'Checksum URL, snapshot akun, dan agregat trade history cocok.', source: 'accounts/{accountId} + accounts/{accountId}/history' };
}
async function verifyLife(db, d) {
  const items = await getPayoutItems(db);
  const total = items.reduce((sum, x) => sum + num(x.amount), 0);
  const accounts = new Set(items.map(x => norm(x.login || x.accountId || x.accountLabel)).filter(Boolean));
  const firms = new Set(items.map(x => norm(x.firm)).filter(Boolean));
  const count = d.count != null ? num(d.count) : num(d.life && d.life.count);
  const amount = d.total != null ? num(d.total) : num(d.life && d.life.totalNum);
  const firmCount = d.firms != null ? num(d.firms) : num(d.life && d.life.firmCount);
  const accountCount = d.accounts != null ? num(d.accounts) : num(d.life && d.life.accountCount);
  if (items.length === count && closeEnough(total, amount) && firms.size === firmCount && accounts.size === accountCount && count > 0) {
    return { verified: true, reason: 'Checksum URL dan agregat payout lifetime cocok.', source: 'gbcPublic/payoutRegistry' };
  }
  return { verified: false, reason: 'Agregat lifetime tidak cocok dengan payout registry.' };
}
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  if (req.method !== 'POST') return fail(res, 405, 'Gunakan POST.');
  try {
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const now = Date.now();
    global.__gbcProofRate = global.__gbcProofRate || new Map();
    const prior = global.__gbcProofRate.get(ip) || [];
    const recent = prior.filter(ts => now - ts < 60000);
    if (recent.length >= 30) return fail(res, 429, 'Terlalu banyak permintaan verifikasi. Coba lagi sebentar.');
    recent.push(now); global.__gbcProofRate.set(ip, recent);
    if (!admin.apps.length) {
      const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
      if (!raw) return fail(res, 503, 'FIREBASE_SERVICE_ACCOUNT belum dikonfigurasi.');
      admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
    }
    const rawUrl = String(req.body && req.body.url || '');
    if (!rawUrl || rawUrl.length > 12000) return fail(res, 400, 'URL proof tidak valid.');
    const parsed = parseProof(rawUrl);
    if (!parsed.checksumValid) return res.status(200).json({ ok: true, verified: false, checksumValid: false, status: 'INVALID', reason: 'Checksum URL tidak valid.' });
    const db = admin.firestore();
    let result;
    if (parsed.type === 'PNL') result = await verifyPnl(db, parsed.data);
    else if (parsed.type === 'CERT') result = await verifyCert(db, parsed.data);
    else if (parsed.type === 'LIFE') result = await verifyLife(db, parsed.data);
    else result = { verified: false, reason: 'Jenis proof tidak dikenali.' };
    return res.status(200).json({
      ok: true,
      checksumValid: true,
      databaseMatched: result.verified === true,
      verified: result.verified === true,
      status: result.verified ? 'VERIFIED' : 'NOT VERIFIED',
      type: parsed.type,
      reason: result.reason,
      source: result.source || null
    });
  } catch (error) {
    console.error('[gbc-proof-verify]', error && error.message || error);
    return fail(res, 500, 'Verifikasi database gagal diproses. Coba kembali.');
  }
};
