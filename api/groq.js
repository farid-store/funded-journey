// Proxy opsional untuk Vercel: menyembunyikan GROQ_API_KEY dari browser.
// Set environment variable GROQ_API_KEY di Vercel, lalu isi "Endpoint" di tab Setelan dengan /api/groq
export const config = { maxDuration: 60 };

const hits = new Map();

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: { message: 'Method not allowed' } });

  // Hanya terima panggilan dari situs sendiri, maksimal 20 permintaan/menit per IP.
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  let from = '';
  try { from = new URL(req.headers.origin || req.headers.referer || '').host; } catch (_) {}
  if (from !== host) return res.status(403).json({ error: { message: 'Akses ditolak.' } });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim(), now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (recent.length >= 20) return res.status(429).json({ error: { message: 'Terlalu banyak permintaan. Coba 1 menit lagi.' } });
  hits.set(ip, recent.concat(now));

  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(500).json({ error: { message: 'GROQ_API_KEY belum diset di Vercel.' } });

  try {
    const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body
    });
    const text = await r.text();
    res.status(r.status).setHeader('Content-Type', 'application/json').send(text);
  } catch (e) {
    res.status(502).json({ error: { message: 'Proxy gagal: ' + e.message } });
  }
}
