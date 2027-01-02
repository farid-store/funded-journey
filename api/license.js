'use strict';

const crypto = require('crypto');
const admin = require('firebase-admin');

const OWNER_KEY = String(process.env.PARTNERS_ADMIN_KEY || '').trim();
const LICENSE_COOKIE = 'gbc_license_session';
const ADMIN_COOKIE = 'gbc_admin_session';
const LICENSES = 'gbcLicenses';
const ACTIVATIONS = 'gbcLicenseActivations';
const REGISTERED_MEMBERS = 'gbcRegisteredMembers';
const AUDIT = 'gbcLicenseAudit';
const SETTINGS = 'gbcSettings';
const LICENSE_REQUESTS = 'gbcLicenseRequests';

const MEMBER_ACCESS_TIERS = ['NONE', 'MEMBER', 'VERIFIED', 'VVIP'];
const ACCOUNT_ACCESS_TIERS = ['MEMBER', 'VERIFIED', 'VVIP', 'OWNER_ONLY'];
function isMemberAccessTier(value) { return MEMBER_ACCESS_TIERS.includes(String(value || '').toUpperCase()); }
function isAccountAccessTier(value) { return ACCOUNT_ACCESS_TIERS.includes(String(value || '').toUpperCase()); }
function legacyMemberAccessTier(level) {
  if (!Number.isInteger(level) || level < 0) return 'NONE';
  if (level <= 33) return 'MEMBER';
  if (level <= 66) return 'VERIFIED';
  return 'VVIP';
}
function legacyAccountAccessTier(level) {
  if (!Number.isInteger(level) || level < 0 || level > 101) return 'OWNER_ONLY';
  if (level === 0) return 'MEMBER';
  if (level <= 34) return 'VERIFIED';
  if (level <= 67) return 'VVIP';
  return 'OWNER_ONLY';
}
const SESSION_MAX_SECONDS = 30 * 24 * 60 * 60;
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
    publicPortfolio: { enabled: false, accountId: '', displayName: 'Golden Break Capital · Live Portfolio' },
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
  const publicPortfolioInput = input.publicPortfolio && typeof input.publicPortfolio === 'object' ? input.publicPortfolio : {};
  const publicPortfolioAccountId = String(publicPortfolioInput.accountId || '').trim();
  const publicPortfolio = {
    enabled: publicPortfolioInput.enabled === true,
    accountId: /^[A-Za-z0-9_-]{1,64}$/.test(publicPortfolioAccountId) ? publicPortfolioAccountId : '',
    displayName: cleanText(publicPortfolioInput.displayName, 90, 'Golden Break Capital · Live Portfolio')
  };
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
    publicPortfolio,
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
  const refreshedExp = Math.min(Math.floor(Date.now() / 1000) + SESSION_MAX_SECONDS, data.expiresAt ? Math.floor(Date.parse(data.expiresAt) / 1000) : Infinity);
  setCookie(res, LICENSE_COOKIE, signPayload({ uid: user.uid, licenseId: String(payload.licenseId), exp: refreshedExp }, 'license'), Math.max(0, refreshedExp - Math.floor(Date.now() / 1000)));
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
      startsAt: now.toISOString(), expiresAt, maxActivations, activatedUids: [], activationCount: 0, licenseKeyEnc: encryptLicenseKey(key),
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
    lastUsedAt: data.lastUsedAt || '',
    keyAvailable: !!(data.licenseKeyEnc || data.requestId)
  };
}



function encryptLicenseKey(value) {
  if (!OWNER_KEY) fail('PARTNERS_ADMIN_KEY belum dikonfigurasi di Vercel.', 503);
  const key = crypto.createHash('sha256').update(OWNER_KEY).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
  return [iv.toString('base64'), cipher.getAuthTag().toString('base64'), encrypted.toString('base64')].join('.');
}

function decryptLicenseKey(value) {
  const parts = String(value || '').split('.');
  if (parts.length !== 3 || !OWNER_KEY) fail('Data license key terenkripsi tidak valid.', 500);
  const key = crypto.createHash('sha256').update(OWNER_KEY).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parts[0], 'base64'));
  decipher.setAuthTag(Buffer.from(parts[1], 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(parts[2], 'base64')), decipher.final()]).toString('utf8');
}

function gmailBase64Url(value) {
  return Buffer.from(value).toString('base64').replace(/=/g, '').replace(/\\+/g, '-').replace(/\\//g, '_');
}

async function sendLicenseEmail(requestData, licenseData) {
  const clientId = String(process.env.GMAIL_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.GMAIL_CLIENT_SECRET || '').trim();
  const refreshToken = String(process.env.GMAIL_REFRESH_TOKEN || '').trim();
  const sender = String(process.env.GMAIL_SENDER_EMAIL || 'farid04siddiq@gmail.com').trim().toLowerCase();
  if (!clientId || !clientSecret || !refreshToken) {
    fail('Gmail API belum dikonfigurasi. Isi GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, dan GMAIL_REFRESH_TOKEN di Vercel.', 503);
  }
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token'
    }).toString()
  });
  const tokenData = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !tokenData.access_token) {
    console.error('[gbc-gmail-token]', tokenData.error || tokenResponse.status);
    fail('Autorisasi Gmail gagal. Periksa OAuth client dan refresh token.', 502);
  }
  const recipient = String(requestData.email || '').trim().toLowerCase();
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(recipient)) fail('Email penerima request tidak valid.', 400);
  const expiry = licenseData.expiresAt
    ? new Date(licenseData.expiresAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })
    : 'Tidak terbatas';
  const key = String(licenseData.licenseKey || '');
  const name = cleanText(requestData.fullName, 100, 'Trader');
  const broker = cleanText(requestData.broker, 100, '—');
  const escapeHtml = value => String(value || '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const html = `<!doctype html><html><body style="margin:0;padding:32px 12px;background:#080b10;font-family:Arial,sans-serif;color:#e9edf2"><div style="max-width:600px;margin:0 auto;background:#10151d;border:1px solid #303846;border-radius:14px;overflow:hidden"><div style="padding:28px 32px;border-bottom:1px solid #303846"><div style="font-size:12px;letter-spacing:3px;color:#c8a96b;font-weight:bold">GOLDEN BREAK CAPITAL</div><div style="font-size:11px;letter-spacing:2px;color:#8490a0;margin-top:8px">TRADING INTELLIGENCE</div></div><div style="padding:32px"><div style="font-size:11px;letter-spacing:2px;color:#c8a96b">LICENSE APPROVAL</div><h1 style="font-size:25px;line-height:1.3;margin:12px 0;color:#fff">Your license has been approved.</h1><p style="color:#b5bfcc;line-height:1.7">Hello ${escapeHtml(name)}, your access request has been approved. Your Golden Break Capital license details are below.</p><div style="margin:26px 0;padding:20px;background:#090d13;border:1px solid #665638;border-radius:10px"><div style="font-size:10px;letter-spacing:2px;color:#c8a96b;margin-bottom:10px">YOUR LICENSE KEY</div><div style="font-family:monospace;font-size:18px;letter-spacing:1px;color:#fff;word-break:break-all">${escapeHtml(key)}</div></div><table style="width:100%;border-collapse:collapse;color:#c4ccd6;font-size:13px"><tr><td style="padding:9px 0;color:#8490a0">Account</td><td style="padding:9px 0;text-align:right">${escapeHtml(recipient)}</td></tr><tr><td style="padding:9px 0;color:#8490a0">Broker / Prop Firm</td><td style="padding:9px 0;text-align:right">${escapeHtml(broker)}</td></tr><tr><td style="padding:9px 0;color:#8490a0">Plan</td><td style="padding:9px 0;text-align:right">${escapeHtml(licenseData.planName || 'Full Access')}</td></tr><tr><td style="padding:9px 0;color:#8490a0">Valid until</td><td style="padding:9px 0;text-align:right">${escapeHtml(expiry)}</td></tr></table><p style="margin:28px 0 8px;color:#b5bfcc;line-height:1.7">Open your Golden Break Capital terminal, sign in using this email address, and enter the license key to activate your access.</p><a href="https://funded-journey-nu.vercel.app/" style="display:inline-block;margin-top:14px;padding:13px 20px;background:#c8a96b;color:#111;text-decoration:none;font-weight:bold;border-radius:6px">ACCESS TRADING TERMINAL</a><p style="margin-top:30px;font-size:11px;color:#788493;line-height:1.6">This message was sent automatically by Golden Break Capital. Keep your license key private and do not share it with others.</p></div><div style="padding:18px 32px;border-top:1px solid #303846;color:#687585;font-size:10px;letter-spacing:1px">GOLDEN BREAK CAPITAL · PRIVATE MEMBER ACCESS</div></div></body></html>`;
  const subject = 'Golden Break Capital | Your License Has Been Approved';
  const mime = [
    'From: Golden Break Capital <' + sender + '>',
    'To: ' + recipient,
    'Subject: ' + subject,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(html, 'utf8').toString('base64')
  ].join('\\r\\n');
  const sendResponse = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tokenData.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: gmailBase64Url(mime) })
  });
  const sendData = await sendResponse.json().catch(() => ({}));
  if (!sendResponse.ok || !sendData.id) {
    console.error('[gbc-gmail-send]', sendData.error && sendData.error.message || sendResponse.status);
    fail('License sudah dibuat, tetapi email gagal dikirim. Gunakan RESEND EMAIL setelah konfigurasi Gmail diperbaiki.', 502);
  }
  return { messageId: sendData.id, sender };
}

async function approveAndSendLicense(requestId, services) {
  const { db } = services;
  if (!/^[A-Za-z0-9_-]{8,100}$/.test(requestId)) fail('Request lisensi tidak valid.');
  const requestRef = db.collection(LICENSE_REQUESTS).doc(requestId);
  let requestData, licenseData;
  await db.runTransaction(async tx => {
    const requestSnap = await tx.get(requestRef);
    if (!requestSnap.exists) fail('Request lisensi tidak ditemukan.', 404);
    requestData = requestSnap.data() || {};
    if (requestData.status === 'rejected') fail('Request yang ditolak tidak dapat disetujui.');
    if ((requestData.licenseKeyEnc || requestData.licenseKey) && requestData.licenseId) {
      licenseData = {
        licenseKey: requestData.licenseKeyEnc ? decryptLicenseKey(requestData.licenseKeyEnc) : requestData.licenseKey,
        licenseId: requestData.licenseId,
        keyMask: requestData.keyMask,
        planId: requestData.planId,
        planName: requestData.planName,
        expiresAt: requestData.expiresAt || null,
        maxActivations: requestData.maxActivations || 1
      };
      tx.update(requestRef, { status: 'approved', emailStatus: 'sending', emailAttemptedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
      return;
    }
    const settings = await getSettings(db);
    const plan = settings.plans.find(p => p.id === 'full' && p.enabled) || settings.plans.find(p => p.enabled);
    if (!plan) fail('Tidak ada plan aktif untuk menerbitkan lisensi.', 409);
    const key = randomKey();
    const hash = crypto.createHash('sha256').update(key).digest('hex');
    const now = new Date();
    const expiresAt = plan.durationDays > 0 ? new Date(now.getTime() + plan.durationDays * 86400000).toISOString() : null;
    const keyMask = 'GBC-••••-••••-' + key.slice(-4);
    const licenseRef = db.collection(LICENSES).doc(hash);
    tx.create(licenseRef, {
      keyMask, planId: plan.id, planName: plan.name, status: 'active',
      startsAt: now.toISOString(), expiresAt, maxActivations: plan.maxActivations,
      activatedUids: [], activationCount: 0, licenseKeyEnc: encryptLicenseKey(key), features: plan.features,
      note: 'Approved license request ' + requestId,
      assignedEmail: String(requestData.email || '').trim().toLowerCase(),
      emailRestricted: true, createdAt: now.toISOString(), createdBy: 'owner',
      lastUsedAt: null, updatedAt: now.toISOString(), requestId
    });
    licenseData = { licenseKey: key, licenseId: hash, keyMask, planId: plan.id, planName: plan.name, expiresAt, maxActivations: plan.maxActivations };
    tx.update(requestRef, {
      status: 'approved', licenseKeyEnc: encryptLicenseKey(key), licenseId: hash, keyMask,
      planId: plan.id, planName: plan.name, expiresAt,
      maxActivations: plan.maxActivations, emailStatus: 'sending',
      emailAttemptedAt: now.toISOString(), updatedAt: now.toISOString(), reviewedBy: 'owner'
    });
  });
  requestData = (await requestRef.get()).data() || requestData;
  licenseData = Object.assign({}, licenseData || {}, {
    licenseKey: requestData.licenseKeyEnc ? decryptLicenseKey(requestData.licenseKeyEnc) : requestData.licenseKey,
    licenseId: requestData.licenseId,
    keyMask: requestData.keyMask,
    planId: requestData.planId,
    planName: requestData.planName,
    expiresAt: requestData.expiresAt || null,
    maxActivations: requestData.maxActivations || 1
  });
  try {
    const sent = await sendLicenseEmail(requestData, licenseData);
    const sentAt = new Date().toISOString();
    await requestRef.set({ emailStatus: 'sent', emailSentAt: sentAt, emailMessageId: sent.messageId, emailSender: sent.sender, emailError: '', updatedAt: sentAt }, { merge: true });
    await writeAudit(db, 'license.request.email-sent', requestId, { email: requestData.email, licenseId: licenseData.licenseId, messageId: sent.messageId });
    return { ok: true, emailStatus: 'sent', email: requestData.email, keyMask: licenseData.keyMask };
  } catch (error) {
    const failedAt = new Date().toISOString();
    await requestRef.set({ emailStatus: 'failed', emailError: cleanText(error.message, 240, 'Email gagal dikirim.'), updatedAt: failedAt }, { merge: true });
    await writeAudit(db, 'license.request.email-failed', requestId, { email: requestData.email, licenseId: licenseData.licenseId, error: cleanText(error.message, 180, '') });
    throw error;
  }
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
    const snap = await db.collection(LICENSE_REQUESTS).orderBy('createdAt', 'desc').get();
    return { ok: true, items: snap.docs.map(d => { const data = d.data() || {}; return { id: d.id, ...data, licenseIssued: !!(data.licenseKeyEnc || data.licenseKey), licenseKey: undefined, licenseKeyEnc: undefined }; }) };
  }

  if (action === 'admin:request-update') {
    const id = String(body.id || '');
    const status = String(body.status || '');
    if (!/^[A-Za-z0-9_-]{8,100}$/.test(id) || !['reviewing', 'rejected'].includes(status)) fail('Request atau status tidak valid.');
    const ref = db.collection(LICENSE_REQUESTS).doc(id);
    const snap = await ref.get();
    if (!snap.exists) fail('Request lisensi tidak ditemukan.', 404);
    if (((snap.data() || {}).licenseKeyEnc || (snap.data() || {}).licenseKey) && status === 'rejected') fail('Request yang sudah memiliki license key tidak dapat ditolak. Cabut lisensi dari tab License Keys jika diperlukan.', 409);
    await ref.set({ status, adminNote: cleanText(body.adminNote, 300, ''), updatedAt: new Date().toISOString(), reviewedBy: 'owner' }, { merge: true });
    await writeAudit(db, 'license.request.' + status, id, { email: snap.data().email || '' });
    return { ok: true };
  }

  if (action === 'admin:request-approve-send' || action === 'admin:request-resend') {
    return approveAndSendLicense(String(body.id || ''), services);
  }

  if (action === 'admin:request-whatsapp-link') {
    const id = String(body.id || '');
    if (!/^[A-Za-z0-9_-]{8,100}$/.test(id)) fail('Request lisensi tidak valid.');
    const snap = await db.collection(LICENSE_REQUESTS).doc(id).get();
    if (!snap.exists) fail('Request lisensi tidak ditemukan.', 404);
    const data = snap.data() || {};
    if (!(data.licenseKeyEnc || data.licenseKey) || !data.licenseId) fail('Terbitkan license key terlebih dahulu sebelum mengirim WhatsApp.', 409);
    const rawPhone = String(data.whatsappNumber || '').replace(/[^0-9]/g, '');
    const phone = rawPhone.startsWith('0') ? '62' + rawPhone.slice(1) : rawPhone.startsWith('8') ? '62' + rawPhone : rawPhone;
    if (!/^62[0-9]{8,13}$/.test(phone)) fail('Nomor WhatsApp belum valid atau belum diisi.', 400);
    const key = data.licenseKeyEnc ? decryptLicenseKey(data.licenseKeyEnc) : String(data.licenseKey);
    const expiry = data.expiresAt ? new Date(data.expiresAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }) : 'Tidak terbatas';
    const message = [
      'GOLDEN BREAK CAPITAL',
      '',
      'Halo ' + String(data.fullName || 'Trader') + ',',
      'Request lisensi Anda telah disetujui. Berikut detail akses Trading Terminal:',
      '',
      'LICENSE KEY: ' + key,
      'Email akun: ' + String(data.email || ''),
      'Broker / Prop Firm: ' + String(data.broker || '—'),
      'Plan: ' + String(data.planName || 'Full Access'),
      'Berlaku hingga: ' + expiry,
      '',
      'Silakan login menggunakan email tersebut dan masukkan license key untuk aktivasi.',
      'Akses: https://funded-journey-nu.vercel.app/',
      '',
      'Mohon jaga kerahasiaan license key ini dan jangan membagikannya kepada pihak lain.',
      '— Golden Break Capital'
    ].join('\n');
    return { ok: true, url: 'https://wa.me/' + phone + '?text=' + encodeURIComponent(message), phone };
  }

  if (action === 'admin:list') {
    const snap = await db.collection(LICENSES).orderBy('createdAt', 'desc').limit(250).get();
    const items = snap.docs.map(d => safeLicense(d.data(), d.id));
    return { ok: true, items };
  }

  if (action === 'admin:registered-members') {
    const snap = await db.collection(REGISTERED_MEMBERS).orderBy('lastSeenAt', 'desc').limit(1000).get();
    const merged = new Map(snap.docs.map(d => [d.id, { id: d.id, ...d.data() }]));
    // Backfill the admin view from Firebase Auth metadata so members who signed in before this feature are not omitted.
    try {
      let pageToken;
      for (let page = 0; page < 20; page++) {
        const batch = await services.auth.listUsers(1000, pageToken);
        for (const u of batch.users) {
          const lastLoginAt = u.metadata && u.metadata.lastSignInTime ? new Date(u.metadata.lastSignInTime).toISOString() : '';
          if (!lastLoginAt) continue;
          const old = merged.get(u.uid) || {};
          merged.set(u.uid, { ...old, id: u.uid, uid: u.uid, email: String(u.email || old.email || '').toLowerCase(), displayName: u.displayName || old.displayName || '', photoURL: u.photoURL || old.photoURL || '', providerIds: (u.providerData || []).map(p => p.providerId).filter(Boolean), emailVerified: !!u.emailVerified, accessTier: isMemberAccessTier(old.accessTier) ? String(old.accessTier).toUpperCase() : legacyMemberAccessTier(old.memberLevel), createdAt: old.createdAt || (u.metadata.creationTime ? new Date(u.metadata.creationTime).toISOString() : ''), lastLoginAt: old.lastLoginAt || lastLoginAt, lastSeenAt: old.lastSeenAt || lastLoginAt, loginCount: Number(old.loginCount || 0) });
        }
        pageToken = batch.pageToken;
        if (!pageToken) break;
      }
    } catch (error) { console.warn('[gbc-member-backfill]', error && error.message || error); }
    for (const [uid, item] of merged.entries()) {
      item.uid = item.uid || uid;
      item.accessTier = isMemberAccessTier(item.accessTier) ? String(item.accessTier).toUpperCase() : legacyMemberAccessTier(item.memberLevel);
    }
    const items = [...merged.values()].sort((a, b) => Date.parse(b.lastSeenAt || 0) - Date.parse(a.lastSeenAt || 0)).slice(0, 500);
    return { ok: true, items };
  }
  if (action === 'admin:member-tier-update' || action === 'admin:member-level-update') {
    const uid = String(body.uid || '').trim();
    const accessTier = action === 'admin:member-level-update' ? legacyMemberAccessTier(Number(body.memberLevel)) : String(body.accessTier || '').toUpperCase();
    if (!uid || uid.length > 128 || uid.includes('/') || !isMemberAccessTier(accessTier)) fail('UID atau member tier tidak valid. Pilih NONE, MEMBER, VERIFIED, atau VVIP.', 400);
    const authUser = await services.auth.getUser(uid).catch(error => {
      if (error && error.code === 'auth/user-not-found') return null;
      throw error;
    });
    if (!authUser || !authUser.email || !authUser.emailVerified) fail('Member harus memiliki akun dengan email terverifikasi.', 400);
    const now = new Date().toISOString();
    await db.collection(REGISTERED_MEMBERS).doc(uid).set({
      uid, email: String(authUser.email).toLowerCase(), emailVerified: true,
      displayName: authUser.displayName || '', accessTier,
      accessTierUpdatedAt: now, accessTierUpdatedBy: 'owner', updatedAt: now
    }, { merge: true });
    await writeAudit(db, 'member.access-tier.update', uid, { accessTier });
    return { ok: true, uid, accessTier };
  }

  if (action === 'admin:account-access-list') {
    const snap = await db.collection('accounts').get();
    const items = [];
    const pending = [];
    const now = new Date().toISOString();
    let defaultedToOwnerOnly = 0;
    const asIso = value => value && typeof value.toDate === 'function' ? value.toDate().toISOString() : (typeof value === 'string' ? value : null);
    for (const doc of snap.docs) {
      const data = doc.data() || {};
      const hasTier = isAccountAccessTier(data.minimumAccessTier);
      const minimumAccessTier = hasTier ? String(data.minimumAccessTier).toUpperCase() : legacyAccountAccessTier(data.memberLevel);
      const minimumAccessTierUpdatedAt = asIso(data.minimumAccessTierUpdatedAt);
      if (!hasTier) {
        if (minimumAccessTier === 'OWNER_ONLY') defaultedToOwnerOnly++;
        pending.push(batch => batch.set(doc.ref, { minimumAccessTier, minimumAccessTierUpdatedAt: now, minimumAccessTierUpdatedBy: 'owner' }, { merge: true }));
      }
      items.push({
        id: doc.id, login: String(data.login || doc.id), accountLabel: String(data.accountLabel || ('MT5 ' + doc.id)),
        minimumAccessTier, minimumAccessTierUpdatedAt: minimumAccessTierUpdatedAt || (!hasTier ? now : null), updatedAt: asIso(data.updatedAt)
      });
    }
    for (let i = 0; i < pending.length; i += 400) {
      const batch = db.batch(); pending.slice(i, i + 400).forEach(write => write(batch)); await batch.commit();
    }
    items.sort((a, b) => a.accountLabel.localeCompare(b.accountLabel, 'en'));
    return { ok: true, items, defaultedToOwnerOnly, migratedAccessTiers: pending.length };
  }

  if (action === 'admin:account-tier-update' || action === 'admin:account-access-update') {
    const id = String(body.accountId || '').trim();
    const minimumAccessTier = action === 'admin:account-access-update' ? legacyAccountAccessTier(Number(body.memberLevel)) : String(body.minimumAccessTier || '').toUpperCase();
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || !isAccountAccessTier(minimumAccessTier)) fail('ID akun atau minimum access tier tidak valid. Pilih MEMBER, VERIFIED, VVIP, atau OWNER_ONLY.', 400);
    const ref = db.collection('accounts').doc(id), snap = await ref.get();
    if (!snap.exists) fail('Akun MT5 tidak ditemukan.', 404);
    const now = new Date().toISOString();
    await ref.set({ minimumAccessTier, minimumAccessTierUpdatedAt: now, minimumAccessTierUpdatedBy: 'owner' }, { merge: true });
    await writeAudit(db, 'mt5.account-access-tier.update', id, { minimumAccessTier });
    return { ok: true, accountId: id, minimumAccessTier };
  }

  if (action === 'admin:member-delete') {
    const uid = String(body.uid || '').trim();
    if (!uid || uid.length > 128 || uid.includes('/')) fail('UID member tidak valid.', 400);
    const memberRef = db.collection(REGISTERED_MEMBERS).doc(uid);
    const memberSnap = await memberRef.get();
    const memberData = memberSnap.exists ? memberSnap.data() || {} : {};
    const authUser = await services.auth.getUser(uid).catch(error => {
      if (error && error.code === 'auth/user-not-found') return null;
      throw error;
    });
    const email = String((authUser && authUser.email) || memberData.email || '').trim();
    if (email) fail('Member dengan email tidak boleh dihapus melalui aksi ini.', 403);
    const isAnonymousAuth = !!authUser && !authUser.email && !authUser.phoneNumber && !(authUser.providerData || []).length;
    if (authUser && !isAnonymousAuth) fail('Akun tanpa email ini bukan Anonymous Authentication. Akun Firebase tidak dihapus.', 409);
    let authDeleted = false;
    if (isAnonymousAuth) {
      await services.auth.deleteUser(uid);
      authDeleted = true;
    }
    if (memberSnap.exists) await memberRef.delete();
    await writeAudit(db, 'member.delete-no-email', uid, { authDeleted, registryDeleted: memberSnap.exists });
    return { ok: true, authDeleted, registryDeleted: memberSnap.exists };
  }

  if (action === 'admin:members-delete-no-email') {
    const registrySnap = await db.collection(REGISTERED_MEMBERS).get();
    const registryUids = new Set();
    for (const doc of registrySnap.docs) {
      const data = doc.data() || {};
      if (!String(data.email || '').trim()) registryUids.add(doc.id);
    }

    const authUsers = new Map();
    let pageToken;
    for (let page = 0; page < 20; page++) {
      const batch = await services.auth.listUsers(1000, pageToken);
      for (const user of batch.users) authUsers.set(user.uid, user);
      pageToken = batch.pageToken;
      if (!pageToken) break;
    }

    const allCandidates = new Set(registryUids);
    const anonymousUids = new Set();
    for (const user of authUsers.values()) {
      const isAnonymous = !String(user.email || '').trim() && !String(user.phoneNumber || '').trim() && !(user.providerData || []).length;
      if (isAnonymous) {
        allCandidates.add(user.uid);
        anonymousUids.add(user.uid);
      }
    }

    const protectedUids = new Set();
    const candidateList = [...allCandidates];
    for (let i = 0; i < candidateList.length; i += 30) {
      const part = candidateList.slice(i, i + 30);
      const activations = await db.collection(ACTIVATIONS).where('uid', 'in', part).get().catch(() => null);
      if (!activations) fail('Tidak dapat memeriksa keterkaitan aktivasi lisensi. Pembersihan dibatalkan demi keamanan.', 503);
      for (const doc of activations.docs) protectedUids.add(String((doc.data() || {}).uid || ''));
    }

    const safeRegistryUids = [];
    const safeAnonymousUids = [];
    for (const uid of candidateList) {
      if (protectedUids.has(uid)) continue;
      const authUser = authUsers.get(uid);
      if (authUser && String(authUser.email || '').trim()) continue;
      safeRegistryUids.push(uid);
      if (anonymousUids.has(uid)) safeAnonymousUids.push(uid);
    }

    let authDeleted = 0, authFailed = 0, registryDeleted = 0;
    for (let i = 0; i < safeAnonymousUids.length; i += 1000) {
      const part = safeAnonymousUids.slice(i, i + 1000);
      if (typeof services.auth.deleteUsers === 'function') {
        const result = await services.auth.deleteUsers(part);
        authDeleted += Number(result.successCount || 0);
        authFailed += Number(result.failureCount || 0);
      } else {
        for (const uid of part) {
          try { await services.auth.deleteUser(uid); authDeleted++; }
          catch (error) { if (!(error && error.code === 'auth/user-not-found')) authFailed++; }
        }
      }
    }
    for (let i = 0; i < safeRegistryUids.length; i += 400) {
      const batch = db.batch();
      const part = safeRegistryUids.slice(i, i + 400);
      for (const uid of part) {
        const ref = db.collection(REGISTERED_MEMBERS).doc(uid);
        const snap = await ref.get();
        if (snap.exists && !String((snap.data() || {}).email || '').trim()) {
          batch.delete(ref);
          registryDeleted++;
        }
      }
      if (part.length) await batch.commit();
    }
    await writeAudit(db, 'member.bulk-delete-no-email', 'registered-members', {
      candidates: candidateList.length, authDeleted, authFailed, registryDeleted, protectedByActivation: protectedUids.size
    });
    return { ok: true, candidates: candidateList.length, authDeleted, authFailed, registryDeleted, protected: protectedUids.size };
  }

  if (action === 'admin:members') {
    const snap = await db.collection(ACTIVATIONS).orderBy('lastSeenAt', 'desc').limit(250).get();
    return { ok: true, items: snap.docs.map(d => ({ id: d.id, ...d.data() })) };
  }
  if (action === 'admin:key-details') {
    const id = String(body.id || '');
    if (!/^[a-f0-9]{64}$/.test(id)) fail('ID lisensi tidak valid.');
    const snap = await db.collection(LICENSES).doc(id).get();
    if (!snap.exists) fail('Lisensi tidak ditemukan.', 404);
    const data = snap.data() || {}; let requestData = {};
    if (data.requestId) { const rs = await db.collection(LICENSE_REQUESTS).doc(String(data.requestId)).get(); if (rs.exists) requestData = rs.data() || {}; }
    const encrypted = data.licenseKeyEnc || requestData.licenseKeyEnc;
    if (!encrypted && !requestData.licenseKey) fail('Key lama ini tidak memiliki salinan terenkripsi. Key lengkap hanya tersedia saat pertama kali dibuat.', 409);
    return { ok: true, key: encrypted ? decryptLicenseKey(encrypted) : String(requestData.licenseKey), member: { name: requestData.fullName || '', email: data.assignedEmail || requestData.email || '', broker: requestData.broker || '' }, planName: data.planName || requestData.planName || 'Full Access', expiresAt: data.expiresAt || requestData.expiresAt || null };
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

  if (action === 'admin:license-regenerate') {
    const id = String(body.id || '');
    if (!/^[a-f0-9]{64}$/.test(id)) fail('ID lisensi tidak valid.');
    const oldRef = db.collection(LICENSES).doc(id);
    const oldSnap = await oldRef.get();
    if (!oldSnap.exists) fail('Lisensi tidak ditemukan.', 404);
    const old = oldSnap.data() || {};
    const now = new Date().toISOString();
    const key = randomKey();
    const newId = crypto.createHash('sha256').update(key).digest('hex');
    const newRef = db.collection(LICENSES).doc(newId);
    const replacement = {
      ...old,
      keyMask: 'GBC-••••-••••-' + key.slice(-4),
      licenseKeyEnc: encryptLicenseKey(key),
      status: old.status || 'active',
      activatedUids: [],
      activationCount: 0,
      createdAt: now,
      createdBy: 'owner',
      lastUsedAt: null,
      updatedAt: now,
      replacedFrom: id
    };
    delete replacement.replacedBy;
    await db.runTransaction(async tx => {
      const current = await tx.get(oldRef);
      if (!current.exists) fail('Lisensi tidak ditemukan.', 404);
      tx.create(newRef, replacement);
      tx.set(oldRef, { status: 'revoked', replacedBy: newId, updatedAt: now }, { merge: true });
    });
    const activations = await db.collection(ACTIVATIONS).where('licenseId', '==', id).get();
    for (let i = 0; i < activations.docs.length; i += 400) {
      const batch = db.batch();
      activations.docs.slice(i, i + 400).forEach(doc => batch.delete(doc.ref));
      await batch.commit();
    }
    await writeAudit(db, 'license.regenerate-key', id, { replacementId: newId, removedActivations: activations.size });
    return { ok: true, key, keyMask: replacement.keyMask, id: newId, removedActivations: activations.size };
  }

  if (action === 'admin:license-delete') {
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
    await ref.delete();
    await writeAudit(db, 'license.delete', id, { removedActivations: activations.size, keyMask: (snap.data() || {}).keyMask || '' });
    return { ok: true, removedActivations: activations.size };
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

  if (action === 'admin:public-portfolio-save') {
    const enabled = body.enabled === true;
    const accountId = String(body.accountId || '').trim();
    if (enabled && !/^[A-Za-z0-9_-]{1,64}$/.test(accountId)) fail('Pilih satu akun MT5 yang valid untuk ditampilkan secara publik.', 400);
    if (accountId && !/^[A-Za-z0-9_-]{1,64}$/.test(accountId)) fail('ID akun MT5 tidak valid.', 400);
    if (enabled) {
      const accountSnap = await db.collection('accounts').doc(accountId).get();
      if (!accountSnap.exists) fail('Akun MT5 yang dipilih tidak ditemukan.', 404);
    }
    const publicPortfolio = {
      enabled,
      accountId: enabled ? accountId : '',
      displayName: cleanText(body.displayName, 90, 'Golden Break Capital · Live Portfolio')
    };
    await db.collection(SETTINGS).doc('portal').set({ publicPortfolio, updatedAt: new Date().toISOString(), updatedBy: 'owner' }, { merge: true });
    await writeAudit(db, 'public-portfolio.settings', enabled ? accountId : 'disabled', { enabled, displayName: publicPortfolio.displayName });
    return { ok: true, publicPortfolio };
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

    if (action === 'member:touch') {
      const user = await requireUser(req, services.auth);
      if (user.isAnonymous || !user.uid || !String(user.email || '').trim() || user.email_verified !== true) fail('Login dengan email terverifikasi diperlukan untuk mengakses data akun.', 401);
      const now = new Date().toISOString(), ref = services.db.collection(REGISTERED_MEMBERS).doc(user.uid);
      const authRecord = await services.auth.getUser(user.uid).catch(() => null);
      const providers = authRecord && Array.isArray(authRecord.providerData) ? authRecord.providerData.map(p => p.providerId).filter(Boolean) : [String(user.firebase?.sign_in_provider || 'unknown')];
      const patch = { uid:user.uid, email:String(user.email||'').toLowerCase(), emailVerified:user.email_verified===true, displayName:String((authRecord&&authRecord.displayName)||user.name||''), photoURL:String((authRecord&&authRecord.photoURL)||''), providerIds:providers, lastSeenAt:now, updatedAt:now };
      let accessTier = 'NONE';
      await services.db.runTransaction(async tx => {
        const snap=await tx.get(ref), old=snap.exists?(snap.data()||{}):{};
        if(!snap.exists)patch.createdAt=now;
        accessTier=isMemberAccessTier(old.accessTier)?String(old.accessTier).toUpperCase():legacyMemberAccessTier(old.memberLevel);
        patch.accessTier=accessTier;
        if(body.newSession===true){patch.lastLoginAt=now;patch.loginCount=services.FieldValue.increment(1);}
        tx.set(ref,patch,{merge:true});
      });
      return res.status(200).json({ ok:true, accessTier });
    }
    if (action === 'public:portfolio') {
      const settings = await getSettings(services.db);
      const config = settings.publicPortfolio || {};
      res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=20');
      if (config.enabled !== true || !config.accountId) {
        result = { ok: true, enabled: false, available: false };
      } else {
        await enforceRateLimit(services.db, req, 'public-portfolio', 300, 5 * 60 * 1000);
        const accountRef = services.db.collection('accounts').doc(config.accountId);
        const accountSnap = await accountRef.get();
        if (!accountSnap.exists) {
          result = { ok: true, enabled: true, available: false, message: 'Akun publik belum tersedia.' };
        } else {
          const account = accountSnap.data() || {};
          const historyRef = accountRef.collection('history');
          const [dailySnap, equitySnap] = await Promise.all([
            accountRef.collection('dailyPnl').get(),
            accountRef.collection('equityCurve').orderBy('ts', 'desc').limit(240).get()
          ]);
          const historySnap = dailySnap.size
            ? { docs: [], size: 0 }
            : await historyRef.orderBy('closeTime', 'desc').limit(5000).get();
          const safeNumber = value => {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : 0;
          };
          const toMillis = value => {
            if (value && typeof value.toMillis === 'function') return value.toMillis();
            if (value && typeof value.toDate === 'function') return value.toDate().getTime();
            if (value instanceof Date) return value.getTime();
            if (value && typeof value.seconds === 'number') return value.seconds * 1000;
            const parsed = Number(value);
            if (Number.isFinite(parsed) && parsed > 0) return parsed < 1e12 ? parsed * 1000 : parsed;
            const date = Date.parse(value || '');
            return Number.isFinite(date) ? date : 0;
          };
          const trades = historySnap.docs.map(doc => doc.data() || {});
          const daily = dailySnap.docs.map(doc => doc.data() || {}).sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
          let realizedPnl = 0, totalTrades = 0, wins = 0, losses = 0;
          let metricsCoverage = 'LATEST HISTORY SNAPSHOT';
          if (daily.length) {
            metricsCoverage = 'DAILY PNL AGGREGATES';
            daily.forEach(day => {
              realizedPnl += safeNumber(day.pnl);
              totalTrades += safeNumber(day.trades);
              wins += safeNumber(day.wins);
              losses += safeNumber(day.losses);
            });
          } else {
            trades.forEach(trade => {
              const pnl = safeNumber(trade.netProfit);
              realizedPnl += pnl;
              totalTrades += 1;
              if (pnl > 0) wins += 1;
              else if (pnl < 0) losses += 1;
            });
            metricsCoverage = historySnap.size < 5000 ? 'ALL AVAILABLE CLOSED TRADES' : 'LATEST 5,000 CLOSED TRADES';
          }
          const balance = safeNumber(account.balance);
          const equity = safeNumber(account.equity);
          const floatingPnl = Number.isFinite(Number(account.floatingProfit)) ? Number(account.floatingProfit) : equity - balance;
          const updatedAtMs = toMillis(account.updatedAt || account.receivedAt || account.webhookReceivedAt);
          const ageMs = updatedAtMs ? Math.max(0, Date.now() - updatedAtMs) : Infinity;
          const accountStatus = ageMs <= 45000 ? 'LIVE' : ageMs <= 120000 ? 'STALE' : 'OFFLINE';
          const currencyRaw = String(account.currency || 'USD').toUpperCase();
          const currency = /^[A-Z]{3}$/.test(currencyRaw) ? currencyRaw : 'USD';
          let equityCurve = equitySnap.docs.map(doc => {
            const point = doc.data() || {};
            return {
              ts: toMillis(point.ts || point.updatedAt || point.date),
              balance: safeNumber(point.balance),
              equity: safeNumber(point.equity || point.balance)
            };
          }).filter(point => point.ts > 0).sort((a, b) => a.ts - b.ts);
          if (!equityCurve.length) {
            const startingBalance = safeNumber(account.startingBalance) || Math.max(0, balance - realizedPnl);
            let running = startingBalance;
            if (daily.length) {
              daily.forEach(day => {
                running += safeNumber(day.pnl);
                const ts = Date.parse(String(day.date || '') + 'T12:00:00Z');
                if (Number.isFinite(ts)) equityCurve.push({ ts, balance: running, equity: running });
              });
            } else {
              trades.slice().sort((a, b) => safeNumber(a.closeTime) - safeNumber(b.closeTime)).forEach(trade => {
                running += safeNumber(trade.netProfit);
                const rawTime = safeNumber(trade.closeTime);
                const ts = rawTime > 0 ? (rawTime < 1e12 ? rawTime * 1000 : rawTime) : 0;
                if (ts) equityCurve.push({ ts, balance: running, equity: running });
              });
            }
          }
          if (updatedAtMs && (!equityCurve.length || updatedAtMs > equityCurve[equityCurve.length - 1].ts)) {
            equityCurve.push({ ts: updatedAtMs, balance, equity });
          }
          if (equityCurve.length > 180) {
            const source = equityCurve;
            equityCurve = Array.from({ length: 180 }, (_, index) => source[Math.round(index * (source.length - 1) / 179)]);
          }
          result = {
            ok: true,
            enabled: true,
            available: true,
            portfolio: {
              displayName: config.displayName,
              accountStatus,
              updatedAt: updatedAtMs ? new Date(updatedAtMs).toISOString() : null,
              currency,
              balance,
              equity,
              floatingPnl,
              realizedPnl,
              totalTrades,
              wins,
              losses,
              winRate: wins + losses > 0 ? wins / (wins + losses) * 100 : null,
              metricsCoverage,
              equityCurve
            }
          };
        }
      }
    } else if (action === 'public:settings') {
      const settings = await getSettings(services.db);
      result = {
        ok: true,
        globalEnabled: settings.globalEnabled,
        maintenance: settings.maintenance,
        landing: settings.landing,
        landingCustom: Object.fromEntries(Object.entries(settings.landing).filter(([k, v]) => v && v !== defaultSettings().landing[k])),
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
      const rawWhatsapp = String(body.whatsappNumber || '').replace(/[^0-9]/g, '');
      const whatsappNumber = rawWhatsapp.startsWith('0') ? '62' + rawWhatsapp.slice(1) : rawWhatsapp.startsWith('8') ? '62' + rawWhatsapp : rawWhatsapp;
      if (!fullName || !broker) fail('Nama lengkap dan nama broker/prop firm wajib diisi.', 400);
      if (!/^62[0-9]{8,13}$/.test(whatsappNumber)) fail('Nomor WhatsApp wajib diisi dengan nomor aktif yang valid.', 400);
      const prior = await services.db.collection(LICENSE_REQUESTS).where('uid', '==', user.uid).limit(20).get();
      if (prior.docs.some(doc => (doc.data() || {}).status === 'pending')) fail('Masih ada request lisensi Anda yang menunggu ditinjau admin.', 409);
      const now = new Date().toISOString();
      const ref = services.db.collection(LICENSE_REQUESTS).doc();
      await ref.create({ uid: user.uid, email, fullName, broker, whatsappNumber, accountId, status: 'pending', createdAt: now, updatedAt: now, source: 'landing' });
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
