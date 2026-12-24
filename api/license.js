'use strict';

const crypto = require('crypto');
const admin = require('firebase-admin');

const OWNER_KEY = String(process.env.PARTNERS_ADMIN_KEY || '').trim();
const LICENSE_COOKIE = 'gbc_license_session';
const ADMIN_COOKIE = 'gbc_admin_session';
const LICENSES = 'gbcLicenses';
const ACTIVATIONS = 'gbcLicenseActivations';
const AUDIT = 'gbcLicenseAudit';
const SETTINGS = 'gbcSettings';
const LICENSE_REQUESTS = 'gbcLicenseRequests';
const SESSION_MAX_SECONDS = 12 * 60 * 60;
const ADMIN_MAX_SECONDS = 6 * 60 * 60;

const FEATURE_SEED = [
  ['terminal', 'Terminal', 'Multi-account trading terminal'],
  ['overview', 'Overview', 'Account intelligence and live performance'],
  ['mtf', 'Trend MTF', 'Multi-timeframe market trend'],
  ['liq', 'Liquidity', 'Liquidity mapping and market flow'],
  ['kl', 'Key Levels', 'Key levels and structure'],
  ['qdom', 'Quantum DOM', 'Quantum DOM and order-flow analysis'],
  ['share', 'Share Center', 'Trade cards and sharing tools'],
  ['compliance', 'Compliance', 'Trading and prop-firm compliance'],
  ['sig', 'Signals', 'Signal monitoring'],
  ['control', 'Trade Control', 'Remote trade controls'],
  ['positions', 'Positions', 'Open positions'],
  ['orders', 'Orders', 'Pending orders'],
  ['history', 'Trade History', 'Closed trade history'],
  ['analytics', 'Analytics', 'Performance analytics'],
  ['calendar', 'Economic Calendar', 'Economic events'],
  ['portfolio', 'Portfolio', 'Multi-account portfolio'],
  ['edge', 'Edge Lab', 'Strategy and edge analysis'],
  ['backtest', 'Backtest Lab', 'Historical replay and backtesting'],
  ['journal', 'Trading Journal', 'Trade journal and notes'],
  ['challenge', 'Challenge', 'Trading challenges'],
  ['risk', 'Risk Manager', 'Risk and exposure controls'],
  ['wallet', 'Wallet', 'Payout wallet tools'],
  ['news', 'News', 'Market news and updates'],
  ['accounts', 'Accounts', 'Account manager'],
  ['intel', 'Command Intelligence', 'Trading command intelligence'],
  ['partner', 'Partners', 'Partner and promotion information']
];

function fail(message, status) {
  const e = new Error(message);
  e.status = status || 400;
  throw e;
}

function getServices() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) fail('FIREBASE_SERVICE_ACCOUNT belum dikonfigurasi di Vercel.', 503);
    let serviceAccount;
    try { serviceAccount = JSON.parse(raw); }
    catch (_) { fail('FIREBASE_SERVICE_ACCOUNT tidak valid.', 503); }
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }
  return { db: admin.firestore(), auth: admin.auth(), FieldValue: admin.firestore.FieldValue };
}

function bodyOf(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(String(req.body || '{}')); } catch (_) { return {}; }
}

function same(a, b) {
  const x = Buffer.from(String(a || ''), 'utf8');
  const y = Buffer.from(String(b || ''), 'utf8');
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  try { return new URL(origin).host === host; } catch (_) { return false; }
}

function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach(part => {
    const i = part.indexOf('=');
    if (i > 0) {
      const key = part.slice(0, i).trim();
      const value = part.slice(i + 1).trim();
      try { out[key] = decodeURIComponent(value); } catch (_) { out[key] = value; }
    }
  });
  return out;
}

function b64url(value) {
  return Buffer.from(value).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function unb64url(value) {
  const s = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(s + '='.repeat((4 - s.length % 4) % 4), 'base64').toString('utf8');
}

function signPayload(payload, purpose) {
  if (!OWNER_KEY) fail('PARTNERS_ADMIN_KEY belum dikonfigurasi di Vercel.', 503);
  const data = b64url(JSON.stringify(payload));
  const signature = crypto.createHmac('sha256', OWNER_KEY + ':' + purpose).update(data).digest('hex');
  return data + '.' + signature;
}

function readSignedCookie(req, name, purpose) {
  const token = parseCookies(req)[name];
  if (!token || !OWNER_KEY) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const expected = crypto.createHmac('sha256', OWNER_KEY + ':' + purpose).update(parts[0]).digest('hex');
  if (!same(expected, parts[1])) return null;
  try {
    const payload = JSON.parse(unb64url(parts[0]));
    if (!payload || !Number.isFinite(payload.exp) || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch (_) { return null; }
}

function setCookie(res, name, value, maxAge) {
  const cookie = name + '=' + encodeURIComponent(value) + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + maxAge;
  res.setHeader('Set-Cookie', cookie);
}

function clearCookie(res, name) {
  setCookie(res, name, '', 0);
}

async function requireUser(req, auth) {
  const header = String(req.headers.authorization || '');
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) fail('Login Firebase belum siap. Muat ulang halaman.', 401);
  try { return await auth.verifyIdToken(match[1].trim()); }
  catch (_) { fail('Sesi pengguna tidak valid. Muat ulang halaman.', 401); }
}

function normalizeKey(value) {
  return String(value || '').trim().toUpperCase().replace(/\s+/g, '');
}

function keyHash(value) {
  const key = normalizeKey(value);
  if (!/^GBC-(?:[A-F0-9]{8}-){4}[A-F0-9]{8}$/.test(key)) fail('Format LICENSE KEY tidak valid.', 400);
  return crypto.createHash('sha256').update(key).digest('hex');
}

function randomKey() {
  const raw = crypto.randomBytes(20).toString('hex').toUpperCase();
  return 'GBC-' + raw.match(/.{8}/g).join('-');
}

function defaultSettings() {
  const features = FEATURE_SEED.map(([id, title, description]) => ({ id, title, description, enabled: true }));
  return {
    globalEnabled: true,
    maintenance: false,
    landing: {
      eyebrow: 'GOLDEN BREAK CAPITAL · TRADING INTELLIGENCE',
      headline: 'A clearer view of every trading decision.',
      subheadline: 'One workspace for market structure, account intelligence, trade management, and historical analysis.',
      description: 'A focused trading environment built around data, discipline, and execution.',
      ctaLabel: 'ACCESS FULL TERMINAL',
      supportUrl: ''
    },
    announcement: { enabled: false, title: '', body: '' },
    features,
    plans: [{
      id: 'full',
      name: 'Full Access',
      description: 'Access to all enabled Golden Break Terminal tools.',
      durationDays: 30,
      maxActivations: 1,
      enabled: true,
      features: features.map(x => x.id)
    }]
  };
}

function cleanText(value, max, fallback) {
  const v = String(value == null ? '' : value).trim();
  return v ? v.slice(0, max) : (fallback || '');
}

function normalizeSettings(input) {
  const base = defaultSettings();
  if (!input || typeof input !== 'object') return base;
  const landing = input.landing && typeof input.landing === 'object' ? input.landing : {};
  const announcement = input.announcement && typeof input.announcement === 'object' ? input.announcement : {};
  const savedFeatures = Array.isArray(input.features) ? input.features : [];
  const features = base.features.map(f => {
    const found = savedFeatures.find(x => x && x.id === f.id);
    return { ...f, enabled: found && typeof found.enabled === 'boolean' ? found.enabled : f.enabled };
  });
  const savedPlans = Array.isArray(input.plans) ? input.plans : [];
  const plans = savedPlans
    .filter(p => p && /^[a-z0-9_-]{2,32}$/i.test(String(p.id || '')))
    .slice(0, 20)
    .map(p => ({
      id: String(p.id).toLowerCase(),
      name: cleanText(p.name, 50, 'Plan'),
      description: cleanText(p.description, 180, ''),
      durationDays: Math.max(0, Math.min(3650, Number.isFinite(Number(p.durationDays)) ? Math.floor(Number(p.durationDays)) : 30)),
      maxActivations: Math.max(1, Math.min(25, Number.isFinite(Number(p.maxActivations)) ? Math.floor(Number(p.maxActivations)) : 1)),
      enabled: p.enabled !== false,
      features: Array.isArray(p.features) ? p.features.filter(id => FEATURE_SEED.some(f => f[0] === id)) : features.filter(f => f.enabled).map(f => f.id)
    }));
  return {
    globalEnabled: input.globalEnabled !== false,
    maintenance: input.maintenance === true,
    landing: {
      eyebrow: cleanText(landing.eyebrow, 90, base.landing.eyebrow),
      headline: cleanText(landing.headline, 110, base.landing.headline),
      subheadline: cleanText(landing.subheadline, 260, base.landing.subheadline),
      description: cleanText(landing.description, 260, base.landing.description),
      ctaLabel: cleanText(landing.ctaLabel, 36, base.landing.ctaLabel),
      supportUrl: (() => {
        const url = cleanText(landing.supportUrl, 300, '');
        return !url || /^https:\/\//i.test(url) || /^mailto:/i.test(url) ? url : '';
      })()
    },
    announcement: {
      enabled: announcement.enabled === true,
      title: cleanText(announcement.title, 90, ''),
      body: cleanText(announcement.body, 260, '')
    },
    features,
    plans: plans.length ? plans : base.plans
  };
}

async function getSettings(db) {
  const snap = await db.collection(SETTINGS).doc('portal').get();
  return normalizeSettings(snap.exists ? snap.data() : null);
}

async function enforceRateLimit(db, req, action, limit, windowMs) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const address = forwarded || String(req.socket?.remoteAddress || req.headers['x-real-ip'] || 'unknown');
  const id = crypto.createHash('sha256').update(action + ':' + address).digest('hex');
  const ref = db.collection('gbcRateLimits').doc(id);
  const now = Date.now();
  await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const saved = snap.exists ? snap.data() || {} : {};
    const resetAt = Number(saved.resetAt) || 0;
    const count = resetAt > now ? Number(saved.count) || 0 : 0;
    if (count >= limit) fail('Terlalu banyak percobaan. Coba kembali setelah beberapa menit.', 429);
    tx.set(ref, {
      action,
      count: count + 1,
      resetAt: resetAt > now ? resetAt : now + windowMs,
      updatedAt: new Date(now).toISOString()
    }, { merge: true });
  });
}

async function writeAudit(db, action, targetId, details) {
  await db.collection(AUDIT).add({
    action: String(action).slice(0, 80),
    targetId: String(targetId || '').slice(0, 160),
    details: details && typeof details === 'object' ? details : {},
    actor: 'owner',
    createdAt: new Date().toISOString()
  });
}

function activeLicense(data, now) {
  if (!data || data.status !== 'active') return false;
  if (data.startsAt && Date.parse(data.startsAt) > now) return false;
  if (data.expiresAt && Date.parse(data.expiresAt) <= now) return false;
  return true;
}

async function activateLicense(req, res, body, services) {
  const { db, auth, FieldValue } = services;
  const user = await requireUser(req, auth);
  const hash = keyHash(body.key);
  const licenseRef = db.collection(LICENSES).doc(hash);
  const activationRef = db.collection(ACTIVATIONS).doc(hash + '_' + user.uid);
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  let licenseData;
  await db.runTransaction(async tx => {
    const snap = await tx.get(licenseRef);
    if (!snap.exists) fail('LICENSE KEY tidak ditemukan.', 404);
    const data = snap.data() || {};
    if (!activeLicense(data, now)) fail(data.status === 'paused' ? 'Lisensi sedang dijeda oleh admin.' : data.status === 'revoked' ? 'Lisensi sudah dicabut.' : 'Lisensi belum aktif atau sudah kedaluwarsa.', 403);
    const assignedEmail = String(data.assignedEmail || '').trim().toLowerCase();
    const accountEmail = String(user.email || '').trim().toLowerCase();
    if (data.emailRestricted === true && assignedEmail && assignedEmail !== accountEmail) fail('LICENSE KEY ini terikat ke email ' + assignedEmail + '.', 403);
    if (user.isAnonymous || !accountEmail || user.email_verified !== true) fail('Gunakan akun dengan email terverifikasi sebelum mengaktifkan lisensi.', 401);
    const activationSnap = await tx.get(activationRef);
    const uids = Array.isArray(data.activatedUids) ? data.activatedUids : [];
    if (!uids.includes(user.uid) && uids.length >= Math.max(1, Number(data.maxActivations) || 1)) {
      fail('Batas aktivasi lisensi sudah tercapai. Hubungi admin untuk reset aktivasi.', 409);
    }
    const nextUids = uids.includes(user.uid) ? uids : uids.concat(user.uid);
    tx.set(licenseRef, {
      activatedUids: nextUids,
      activationCount: nextUids.length,
      lastUsedAt: nowIso,
      updatedAt: nowIso
    }, { merge: true });
    tx.set(activationRef, {
      licenseId: hash,
      uid: user.uid,
      email: user.email || '',
      keyMask: data.keyMask || 'GBC-••••',
      planId: data.planId || 'full',
      planName: data.planName || 'Full Access',
      status: 'active',
      activatedAt: activationSnap.exists ? (activationSnap.data().activatedAt || nowIso) : nowIso,
      lastSeenAt: nowIso
    }, { merge: true });
    licenseData = data;
  });
  const expiry = licenseData.expiresAt ? Math.floor(Date.parse(licenseData.expiresAt) / 1000) : Infinity;
  const sessionExp = Math.min(Math.floor(now / 1000) + SESSION_MAX_SECONDS, expiry);
  const cookie = signPayload({ uid: user.uid, licenseId: hash, exp: sessionExp }, 'license');
  setCookie(res, LICENSE_COOKIE, cookie, Math.max(0, sessionExp - Math.floor(now / 1000)));
  const settings = await getSettings(db);
  const plan = settings.plans.find(p => p.id === (licenseData.planId || 'full'));
  const allowed = Array.isArray(licenseData.features) ? licenseData.features : (plan ? plan.features : settings.features.map(f => f.id));
  const features = settings.features.filter(f => f.enabled && allowed.includes(f.id)).map(f => f.id);
  return { ok: true, license: { planId: licenseData.planId || 'full', planName: licenseData.planName || 'Full Access', expiresAt: licenseData.expiresAt || null, features } };
}

async function checkSession(req, res, services, requestedTool) {
  const { db, auth } = services;

  // Owner sessions are signed server-side and take priority over member license sessions.
  // This lets the owner use the terminal without consuming a LICENSE KEY activation.
  const ownerSession = readSignedCookie(req, ADMIN_COOKIE, 'admin');
  if (ownerSession && ownerSession.role === 'owner') {
    return {
      ok: true,
      valid: true,
      owner: true,
      license: {
        planId: 'owner',
        planName: 'Owner Access',
        expiresAt: null,
        features: FEATURE_SEED.map(feature => feature[0])
      }
    };
  }

  const user = await requireUser(req, auth);
  if (user.isAnonymous || !user.email || user.email_verified !== true) fail('Login dengan akun yang emailnya sudah terverifikasi diperlukan.', 401);
  const payload = readSignedCookie(req, LICENSE_COOKIE, 'license');
  if (!payload || payload.uid !== user.uid || !payload.licenseId) {
    clearCookie(res, LICENSE_COOKIE);
    return { ok: false, valid: false, error: 'LICENSE_REQUIRED' };
  }
  const ref = db.collection(LICENSES).doc(String(payload.licenseId));
  const activationRef = db.collection(ACTIVATIONS).doc(String(payload.licenseId) + '_' + user.uid);
  const [licenseSnap, activationSnap, settings] = await Promise.all([ref.get(), activationRef.get(), getSettings(db)]);
  if (!licenseSnap.exists || !activationSnap.exists || !activeLicense(licenseSnap.data(), Date.now()) || settings.globalEnabled === false || settings.maintenance === true) {
    clearCookie(res, LICENSE_COOKIE);
    return { ok: false, valid: false, error: 'LICENSE_INACTIVE' };
  }
  const data = licenseSnap.data() || {};
  const assignedEmail = String(data.assignedEmail || '').trim().toLowerCase();
  if (data.emailRestricted === true && assignedEmail && assignedEmail !== String(user.email || '').trim().toLowerCase()) {
    clearCookie(res, LICENSE_COOKIE);
    return { ok: false, valid: false, error: 'LICENSE_EMAIL_MISMATCH' };
  }
  const allowed = Array.isArray(data.features) ? data.features : (settings.plans.find(p => p.id === data.planId)?.features || settings.features.map(f => f.id));
  const features = settings.features.filter(f => f.enabled && allowed.includes(f.id)).map(f => f.id);
  const lastSeenAt = new Date().toISOString();
  await activationRef.set({ lastSeenAt, email: user.email || '', lastTool: String(requestedTool || 'terminal').slice(0, 64), lastToolAt: lastSeenAt }, { merge: true });
  return {
    ok: true,
    valid: true,
    license: {
      planId: data.planId || 'full',
      planName: data.planName || 'Full Access',
      expiresAt: data.expiresAt || null,
      features
    }
  };
}

async function requireAdmin(req) {
  if (!OWNER_KEY) fail('PARTNERS_ADMIN_KEY belum dikonfigurasi di Vercel.', 503);
  const session = readSignedCookie(req, ADMIN_COOKIE, 'admin');
  if (!session || session.role !== 'owner') fail('Sesi admin berakhir. Masuk kembali.', 401);
}

async function createLicenses(body, services) {
  const { db } = services;
  const settings = await getSettings(db);
  const planId = String(body.planId || 'full').toLowerCase();
  const plan = settings.plans.find(p => p.id === planId && p.enabled);
  if (!plan) fail('Paket lisensi tidak ditemukan atau sedang dinonaktifkan.', 400);
  const count = Math.max(1, Math.min(50, Math.floor(Number(body.count) || 1)));
  const days = body.days === undefined || body.days === '' ? plan.durationDays : Math.max(0, Math.min(3650, Math.floor(Number(body.days) || 0)));
  const maxActivations = body.maxActivations === undefined || body.maxActivations === '' ? plan.maxActivations : Math.max(1, Math.min(25, Math.floor(Number(body.maxActivations) || 1)));
  const note = cleanText(body.note, 240, '');
  const assignedEmail = cleanText(body.assignedEmail, 180, '').toLowerCase();
  const now = new Date();
  const expiresAt = days > 0 ? new Date(now.getTime() + days * 86400000).toISOString() : null;
  const created = [];
  for (let i = 0; i < count; i++) {
    const key = randomKey();
    const hash = crypto.createHash('sha256').update(key).digest('hex');
    const keyMask = 'GBC-••••-••••-' + key.slice(-4);
    await db.collection(LICENSES).doc(hash).create({
      keyMask, planId, planName: plan.name, status: 'active',
      startsAt: now.toISOString(), expiresAt, maxActivations, activatedUids: [], activationCount: 0,
      features: plan.features, note, assignedEmail, emailRestricted: !!assignedEmail,
      createdAt: now.toISOString(), createdBy: 'owner', lastUsedAt: null, updatedAt: now.toISOString()
    });
    created.push({ key, keyMask, planId, planName: plan.name, expiresAt, maxActivations });
  }
  await writeAudit(db, 'license.create', created.map(x => x.keyMask).join(','), { count, planId, days, maxActivations });
  return { ok: true, keys: created };
}

function safeLicense(data, id) {
  const now = Date.now();
  return {
    id,
    keyMask: data.keyMask || 'GBC-••••',
    planId: data.planId || 'full',
    planName: data.planName || 'Full Access',
    status: data.status || 'active',
    expiresAt: data.expiresAt || null,
    startsAt: data.startsAt || null,
    maxActivations: Number(data.maxActivations) || 1,
    activationCount: Array.isArray(data.activatedUids) ? data.activatedUids.length : 0,
    assignedEmail: data.assignedEmail || '',
    emailRestricted: data.emailRestricted === true,
    note: data.note || '',
    createdAt: data.createdAt || '',
    lastUsedAt: data.lastUsedAt || ''
  };
}

async function adminAction(req, res, body, services) {
  const { db } = services;
  const action = body.action;
  if (action === 'admin:auth') {
    if (!OWNER_KEY) fail('PARTNERS_ADMIN_KEY belum dikonfigurasi di Vercel.', 503);
    await enforceRateLimit(db, req, 'admin-auth', 20, 15 * 60 * 1000);
    if (!same(body.key, OWNER_KEY)) fail('Kunci admin salah.', 401);
    const exp = Math.floor(Date.now() / 1000) + ADMIN_MAX_SECONDS;
    setCookie(res, ADMIN_COOKIE, signPayload({ role: 'owner', exp }, 'admin'), ADMIN_MAX_SECONDS);
    return { ok: true };
  }
  if (action === 'admin:logout') {
    clearCookie(res, ADMIN_COOKIE);
    return { ok: true };
  }
  await requireAdmin(req);

  // Lightweight cookie/session check; keep it independent from Firestore dashboard queries.
  if (action === 'admin:session') return { ok: true, authenticated: true, role: 'owner' };

  if (action === 'admin:stats') {
    const [total, active, paused, revoked, activations] = await Promise.all([
      db.collection(LICENSES).count().get(),
      db.collection(LICENSES).where('status', '==', 'active').count().get(),
      db.collection(LICENSES).where('status', '==', 'paused').count().get(),
      db.collection(LICENSES).where('status', '==', 'revoked').count().get(),
      db.collection(ACTIVATIONS).count().get()
    ]);
    return { ok: true, total: total.data().count, active: active.data().count, paused: paused.data().count, revoked: revoked.data().count, activations: activations.data().count };
  }

  if (action === 'admin:requests') {
    const snap = await db.collection(LICENSE_REQUESTS).orderBy('createdAt', 'desc').limit(300).get();
    return { ok: true, items: snap.docs.map(d => ({ id: d.id, ...d.data() })) };
  }

  if (action === 'admin:request-update') {
    const id = String(body.id || '');
    const status = String(body.status || '');
    if (!/^[A-Za-z0-9_-]{8,100}$/.test(id) || !['reviewing', 'approved', 'rejected'].includes(status)) fail('Request atau status tidak valid.');
    const ref = db.collection(LICENSE_REQUESTS).doc(id);
    const snap = await ref.get();
    if (!snap.exists) fail('Request lisensi tidak ditemukan.', 404);
    await ref.set({ status, adminNote: cleanText(body.adminNote, 300, ''), updatedAt: new Date().toISOString(), reviewedBy: 'owner' }, { merge: true });
    await writeAudit(db, 'license.request.' + status, id, { email: snap.data().email || '' });
    return { ok: true };
  }

  if (action === 'admin:list') {
    const snap = await db.collection(LICENSES).orderBy('createdAt', 'desc').limit(250).get();
    const items = snap.docs.map(d => safeLicense(d.data(), d.id));
    return { ok: true, items };
  }

  if (action === 'admin:members') {
    const snap = await db.collection(ACTIVATIONS).orderBy('lastSeenAt', 'desc').limit(250).get();
    return { ok: true, items: snap.docs.map(d => ({ id: d.id, ...d.data() })) };
  }

  if (action === 'admin:audit') {
    const snap = await db.collection(AUDIT).orderBy('createdAt', 'desc').limit(120).get();
    return { ok: true, items: snap.docs.map(d => ({ id: d.id, ...d.data() })) };
  }

  if (action === 'admin:create') return createLicenses(body, services);

  if (action === 'admin:update') {
    const id = String(body.id || '');
    if (!/^[a-f0-9]{64}$/.test(id)) fail('ID lisensi tidak valid.');
    const ref = db.collection(LICENSES).doc(id);
    const snap = await ref.get();
    if (!snap.exists) fail('Lisensi tidak ditemukan.', 404);
    const old = snap.data() || {};
    const patch = { updatedAt: new Date().toISOString() };
    if (body.status !== undefined) {
      if (!['active', 'paused', 'revoked'].includes(body.status)) fail('Status lisensi tidak valid.');
      patch.status = body.status;
    }
    if (body.note !== undefined) patch.note = cleanText(body.note, 240, '');
    if (body.maxActivations !== undefined) {
      const max = Math.max(1, Math.min(25, Math.floor(Number(body.maxActivations) || 1)));
      if (max < (Array.isArray(old.activatedUids) ? old.activatedUids.length : 0)) fail('Batas aktivasi tidak boleh lebih kecil dari jumlah aktivasi aktif.', 409);
      patch.maxActivations = max;
    }
    if (body.extendDays !== undefined) {
      const days = Math.max(1, Math.min(3650, Math.floor(Number(body.extendDays) || 0)));
      if (!days) fail('Jumlah hari perpanjangan tidak valid.');
      const base = old.expiresAt && Date.parse(old.expiresAt) > Date.now() ? Date.parse(old.expiresAt) : Date.now();
      patch.expiresAt = new Date(base + days * 86400000).toISOString();
      if (old.status === 'expired') patch.status = 'active';
    }
    await ref.set(patch, { merge: true });
    await writeAudit(db, 'license.update', id, { status: patch.status || old.status, noteChanged: body.note !== undefined, extendDays: body.extendDays || 0 });
    return { ok: true };
  }

  if (action === 'admin:reset') {
    const id = String(body.id || '');
    if (!/^[a-f0-9]{64}$/.test(id)) fail('ID lisensi tidak valid.');
    const ref = db.collection(LICENSES).doc(id);
    const snap = await ref.get();
    if (!snap.exists) fail('Lisensi tidak ditemukan.', 404);
    const activations = await db.collection(ACTIVATIONS).where('licenseId', '==', id).get();
    for (let i = 0; i < activations.docs.length; i += 400) {
      const batch = db.batch();
      activations.docs.slice(i, i + 400).forEach(doc => batch.delete(doc.ref));
      await batch.commit();
    }
    await ref.set({ activatedUids: [], activationCount: 0, updatedAt: new Date().toISOString() }, { merge: true });
    await writeAudit(db, 'license.reset-activations', id, { removed: activations.size });
    return { ok: true, removed: activations.size };
  }

  if (action === 'admin:member-block') {
    const id = String(body.licenseId || '');
    const uid = String(body.uid || '');
    if (!/^[a-f0-9]{64}$/.test(id) || !uid || uid.includes('/')) fail('Data aktivasi tidak valid.');
    const ref = db.collection(LICENSES).doc(id);
    await ref.set({ activatedUids: admin.firestore.FieldValue.arrayRemove(uid), updatedAt: new Date().toISOString() }, { merge: true });
    await db.collection(ACTIVATIONS).doc(id + '_' + uid).delete();
    const refreshed = await ref.get();
    const remaining = Array.isArray(refreshed.data()?.activatedUids) ? refreshed.data().activatedUids.length : 0;
    await ref.set({ activationCount: remaining }, { merge: true });
    await writeAudit(db, 'license.block-activation', id, { uid });
    return { ok: true };
  }

  if (action === 'admin:settings:get') return { ok: true, settings: await getSettings(db) };

  if (action === 'admin:settings:save') {
    const settings = normalizeSettings(body.settings);
    await db.collection(SETTINGS).doc('portal').set({ ...settings, updatedAt: new Date().toISOString(), updatedBy: 'owner' }, { merge: true });
    await writeAudit(db, 'portal.settings', 'portal', { changed: ['landing', 'announcement', 'globalEnabled', 'maintenance'] });
    return { ok: true, settings };
  }

  if (action === 'admin:plan-save') {
    const settings = await getSettings(db);
    const p = body.plan || {};
    const id = String(p.id || '').toLowerCase();
    if (!/^[a-z0-9_-]{2,32}$/.test(id)) fail('ID paket harus 2–32 karakter: huruf, angka, _ atau -.');
    const plan = {
      id,
      name: cleanText(p.name, 50, 'Plan'),
      description: cleanText(p.description, 180, ''),
      durationDays: Math.max(0, Math.min(3650, Math.floor(Number(p.durationDays) || 0))),
      maxActivations: Math.max(1, Math.min(25, Math.floor(Number(p.maxActivations) || 1))),
      enabled: p.enabled !== false,
      features: Array.isArray(p.features) ? p.features.filter(x => FEATURE_SEED.some(f => f[0] === x)) : settings.features.filter(f => f.enabled).map(f => f.id)
    };
    const plans = settings.plans.filter(x => x.id !== id).concat(plan);
    await db.collection(SETTINGS).doc('portal').set({ plans, updatedAt: new Date().toISOString(), updatedBy: 'owner' }, { merge: true });
    await writeAudit(db, 'plan.save', id, { name: plan.name, durationDays: plan.durationDays, maxActivations: plan.maxActivations });
    return { ok: true, plans };
  }

  if (action === 'admin:plan-delete') {
    const id = String(body.id || '').toLowerCase();
    if (!/^[a-z0-9_-]{2,32}$/.test(id)) fail('ID paket tidak valid.');
    const used = await db.collection(LICENSES).where('planId', '==', id).limit(1).get();
    if (!used.empty) fail('Paket masih dipakai oleh lisensi. Nonaktifkan paket agar tidak bisa dipakai untuk key baru.', 409);
    const settings = await getSettings(db);
    const plans = settings.plans.filter(x => x.id !== id);
    if (!plans.length) fail('Minimal harus ada satu paket.');
    await db.collection(SETTINGS).doc('portal').set({ plans, updatedAt: new Date().toISOString(), updatedBy: 'owner' }, { merge: true });
    await writeAudit(db, 'plan.delete', id, {});
    return { ok: true, plans };
  }

  if (action === 'admin:features-save') {
    const settings = await getSettings(db);
    const chosen = Array.isArray(body.features) ? body.features : [];
    const features = settings.features.map(f => {
      const item = chosen.find(x => x && x.id === f.id);
      return { ...f, enabled: item && typeof item.enabled === 'boolean' ? item.enabled : f.enabled };
    });
    await db.collection(SETTINGS).doc('portal').set({ features, updatedAt: new Date().toISOString(), updatedBy: 'owner' }, { merge: true });
    await writeAudit(db, 'features.update', 'features', { enabled: features.filter(f => f.enabled).length });
    return { ok: true, features };
  }

  fail('Aksi tidak dikenal.', 400);
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method tidak diizinkan.' });
  if (!originAllowed(req)) return res.status(403).json({ ok: false, error: 'Origin tidak diizinkan.' });

  try {
    const services = getServices();
    const body = req.method === 'GET' ? { action: String(req.query.action || '') } : bodyOf(req);
    const action = String(body.action || '');
    let result;

    if (action === 'public:settings') {
      const settings = await getSettings(services.db);
      result = {
        ok: true,
        globalEnabled: settings.globalEnabled,
        maintenance: settings.maintenance,
        landing: settings.landing,
        announcement: settings.announcement,
        features: settings.features.filter(f => f.enabled).map(({ id, title, description }) => ({ id, title, description })),
        plans: settings.plans.filter(p => p.enabled).map(({ id, name, description, durationDays }) => ({ id, name, description, durationDays }))
      };
    } else if (action === 'license:request') {
      const user = await requireUser(req, services.auth);
      const email = String(user.email || '').trim().toLowerCase();
      if (!email || user.email_verified !== true) fail('Gunakan akun Google dengan email terverifikasi untuk mengajukan lisensi.', 403);
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || String(req.socket?.remoteAddress || 'unknown');
      await enforceRateLimit(services.db, req, 'license-request:' + user.uid + ':' + ip, 3, 24 * 60 * 60 * 1000);
      const fullName = cleanText(body.fullName, 100, '');
      const broker = cleanText(body.broker, 100, '');
      const accountId = cleanText(body.accountId, 80, '');
      if (!fullName || !broker) fail('Nama lengkap dan nama broker/prop firm wajib diisi.', 400);
      const prior = await services.db.collection(LICENSE_REQUESTS).where('uid', '==', user.uid).limit(20).get();
      if (prior.docs.some(doc => (doc.data() || {}).status === 'pending')) fail('Masih ada request lisensi Anda yang menunggu ditinjau admin.', 409);
      const now = new Date().toISOString();
      const ref = services.db.collection(LICENSE_REQUESTS).doc();
      await ref.create({ uid: user.uid, email, fullName, broker, accountId, status: 'pending', createdAt: now, updatedAt: now, source: 'landing' });
      await writeAudit(services.db, 'license.request', ref.id, { email, broker });
      result = { ok: true, requestId: ref.id, status: 'pending' };
    } else if (action === 'verify') {
      if (OWNER_KEY === '') fail('Konfigurasi lisensi belum lengkap: PARTNERS_ADMIN_KEY belum tersedia.', 503);
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || String(req.socket?.remoteAddress || 'unknown');
      await enforceRateLimit(services.db, req, 'license-verify:' + ip, 12, 15 * 60 * 1000);
      const settings = await getSettings(services.db);
      if (!settings.globalEnabled || settings.maintenance) fail('Akses terminal sedang dinonaktifkan sementara. Silakan hubungi admin.', 503);
      result = await activateLicense(req, res, body, services);
      await writeAudit(services.db, 'license.activate', result.license.planId, { planName: result.license.planName });
    } else if (action === 'session') {
      if (OWNER_KEY === '') fail('Konfigurasi lisensi belum lengkap.', 503);
      result = await checkSession(req, res, services, body.tool);
    } else if (action === 'release') {
      const user = await requireUser(req, services.auth);
      const payload = readSignedCookie(req, LICENSE_COOKIE, 'license');
      if (payload && payload.uid === user.uid && payload.licenseId) {
        const id = String(payload.licenseId);
        const releasedAt = new Date().toISOString();
        await services.db.collection(LICENSES).doc(id).set({ activatedUids: admin.firestore.FieldValue.arrayRemove(user.uid), updatedAt: releasedAt }, { merge: true });
        await services.db.collection(ACTIVATIONS).doc(id + '_' + user.uid).set({ status: 'released', releasedAt, lastSeenAt: releasedAt }, { merge: true });
      }
      clearCookie(res, LICENSE_COOKIE);
      result = { ok: true };
    } else {
      result = await adminAction(req, res, body, services);
    }

    return res.status(200).json(result);
  } catch (error) {
    const status = Number(error && error.status) || 500;
    if (status >= 500) console.error('[gbc-license]', error && error.message || error);
    return res.status(status).json({ ok: false, error: error && error.message ? error.message : 'Terjadi kesalahan server.' });
  }
};
