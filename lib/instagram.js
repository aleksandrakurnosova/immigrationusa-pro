// Загрузка Reels через официальный Instagram API with Instagram Login
// (graph.instagram.com). Basic Display API закрыт Meta в декабре 2024 года,
// поэтому нужен профессиональный аккаунт (Business или Creator) и токен
// с правом instagram_business_basic.

const API_HOST = 'https://graph.instagram.com';
const FIELDS = [
  'id',
  'caption',
  'media_type',
  'media_product_type',
  'media_url',
  'thumbnail_url',
  'permalink',
  'timestamp',
].join(',');

let cache = { at: 0, payload: null };
let lastRefresh = 0;

function config() {
  return {
    token: process.env.IG_ACCESS_TOKEN || '',
    version: process.env.IG_API_VERSION || 'v23.0',
    ttl: Number(process.env.IG_CACHE_MINUTES || 15) * 60 * 1000,
  };
}

async function getJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const message = body.error?.message || `Instagram API ответил ${res.status}`;
    throw new Error(message);
  }
  return body;
}

// Долгоживущий токен живёт 60 дней; продлеваем его не чаще раза в сутки.
async function maybeRefreshToken(token) {
  const day = 24 * 60 * 60 * 1000;
  if (Date.now() - lastRefresh < day) return;
  lastRefresh = Date.now();
  try {
    const url = `${API_HOST}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`;
    const body = await getJson(url);
    if (body.access_token) process.env.IG_ACCESS_TOKEN = body.access_token;
  } catch (err) {
    console.warn('[instagram] не удалось продлить токен:', err.message);
  }
}

function normalize(item) {
  return {
    id: item.id,
    caption: (item.caption || '').trim(),
    permalink: item.permalink,
    thumbnail: item.thumbnail_url || (item.media_type === 'IMAGE' ? item.media_url : ''),
    video: item.media_type === 'VIDEO' ? item.media_url : '',
    timestamp: item.timestamp,
  };
}

export async function getReels({ limit = 12 } = {}) {
  const { token, version, ttl } = config();
  if (!token) {
    return { connected: false, username: '', items: [] };
  }

  if (cache.payload && Date.now() - cache.at < ttl) {
    return { ...cache.payload, items: cache.payload.items.slice(0, limit) };
  }

  maybeRefreshToken(token);

  const auth = `access_token=${encodeURIComponent(token)}`;
  const [profile, media] = await Promise.all([
    getJson(`${API_HOST}/${version}/me?fields=username&${auth}`),
    getJson(`${API_HOST}/${version}/me/media?fields=${FIELDS}&limit=50&${auth}`),
  ]);

  const items = (media.data || [])
    .filter((m) => m.media_product_type === 'REELS' && m.permalink)
    .map(normalize)
    .filter((m) => m.thumbnail);

  const payload = { connected: true, username: profile.username || '', items };
  cache = { at: Date.now(), payload };
  return { ...payload, items: items.slice(0, limit) };
}

export async function handleReelsRequest(searchParams) {
  const limit = Math.min(Math.max(Number(searchParams.get('limit')) || 12, 1), 24);
  try {
    return { status: 200, body: await getReels({ limit }) };
  } catch (err) {
    console.error('[instagram]', err.message);
    return { status: 200, body: { connected: false, error: 'unavailable', username: '', items: [] } };
  }
}
