// Serverless-функция для Vercel: GET /api/reels?limit=12
import { handleReelsRequest } from '../lib/instagram.js';

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const { status, body } = await handleReelsRequest(url.searchParams);
  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=3600');
  res.status(status).json(body);
}
