// Serverless-функция для Vercel: POST /api/lead
import { handleLead } from '../lib/lead.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, error: 'method_not_allowed' });
    return;
  }
  const { status, body } = await handleLead(req.body);
  res.status(status).json(body);
}
