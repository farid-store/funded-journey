// Personal-token proxy for public multi-user MatchTrader terminal.
// This route NEVER reads MT_TOKEN and NEVER stores/logs the supplied user token.
// Users authenticate with their own Match-Trader Trader API token.
const OK = /^\/v1\/(positions(\/[\w-]+\/close)?|account|account-summary|quotes|symbols)(\?[\w=&%.,-]*)?$/;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Vary', 'Origin');

  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin) {
    try {
      if (new URL(origin).host !== String(host || '')) {
        return res.status(403).json({ title: 'Cross-origin request tidak diizinkan' });
      }
    } catch (_) {
      return res.status(403).json({ title: 'Origin tidak valid' });
    }
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ title: 'Method tidak diizinkan' });
  }

  const auth = String(req.headers.authorization || '');
  const match = auth.match(/^Bearer\s+(.+)$/i);
  const userToken = match && match[1].trim();
  if (!userToken || userToken.length < 20 || userToken.length > 8192) {
    return res.status(401).json({ title: 'Masukkan token Trader API pribadi yang valid' });
  }

  const path = String(req.query.p || '');
  if (!OK.test(path)) {
    return res.status(400).json({ title: 'Path tidak diizinkan' });
  }

  const headers = {
    Authorization: 'Bearer ' + userToken,
    Accept: 'application/json',
    'User-Agent': 'Mozilla/5.0 (compatible; MatchTrader-Personal-Proxy/1.0)'
  };
  let body;
  if (req.method === 'POST') {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(req.body || {});
    if (body.length > 10000) {
      return res.status(413).json({ title: 'Request body terlalu besar' });
    }
    if (req.headers['idempotency-key']) {
      headers['Idempotency-Key'] = String(req.headers['idempotency-key']).slice(0, 80);
    }
  }

  try {
    const upstream = await fetch('https://trader-api.match-trader.com' + path, {
      method: req.method,
      headers,
      body
    });
    ['x-ratelimit-remaining-endpoint', 'x-ratelimit-remaining-global', 'retry-after', 'idempotent-replayed'].forEach(name => {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    });
    res.setHeader('x-mt-personal-proxy', '1');
    const upstreamDate = upstream.headers.get('date');
    if (upstreamDate) res.setHeader('x-upstream-date', upstreamDate);
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
    return res.status(upstream.status).send(await upstream.text());
  } catch (error) {
    return res.status(502).json({ title: 'Match-Trader upstream error', detail: String(error.message || 'Unknown error') });
  }
};
