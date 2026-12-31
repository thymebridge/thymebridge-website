// Takes each lead from the site and sends it to HighLevel.
// Email is sent separately by Web3Forms (see site.js).
// Set HIGHLEVEL_WEBHOOK in Vercel > Settings > Environment Variables.
module.exports = async function (req, res) {
  const hook = process.env.HIGHLEVEL_WEBHOOK || '';
  if (req.method === 'GET') return res.status(200).json({ ok: true, highlevel_connected: hook !== '' });
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });

  let body;
  try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; }
  catch (e) { body = null; }
  if (!body || typeof body !== 'object' || Array.isArray(body) || JSON.stringify(body).length > 20000) {
    return res.status(400).json({ ok: false, error: 'Bad request' });
  }
  if (body.website) return res.status(200).json({ ok: true }); // spam trap

  const lead = {};
  for (const [key, value] of Object.entries(body)) {
    if (key === 'website' || !/^[a-z0-9_]{1,40}$/i.test(key)) continue;
    if (value === null || typeof value === 'object') continue;
    const max = key === 'message' || key === 'job_description' ? 3000 : 300;
    lead[key] = String(value).replace(/[\r\0]/g, '').trim().slice(0, max);
  }
  if (!lead.full_name || (!lead.phone && !lead.email)) {
    return res.status(422).json({ ok: false, error: 'Name and a phone number or email are required' });
  }
  lead.received_at = new Date().toISOString();

  if (!hook) return res.status(503).json({ ok: false, error: 'HighLevel not connected yet' });
  try {
    const r = await fetch(hook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lead),
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) throw new Error('status ' + r.status);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('HighLevel failed:', e.message);
    return res.status(502).json({ ok: false, error: 'Could not deliver the lead' });
  }
};
