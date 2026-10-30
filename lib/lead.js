// Приём заявок с формы: проверка данных (имя, телефон или email) и доставка в Telegram.
// Нужны переменные окружения TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID.
// Без них заявка не теряется молча: клиент получает not_configured
// и предлагает посетителю написать в мессенджер.

const PHONE = /^[0-9+()\-\s]{7,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function line(value, max) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function parse(body) {
  if (!body) return {};
  if (typeof body === 'object') return body;
  try {
    return JSON.parse(body);
  } catch (_) {
    return {};
  }
}

export async function handleLead(rawBody) {
  const data = parse(rawBody);

  // Скрытое поле-ловушка: его заполняют только боты
  if (data.company) return { status: 200, body: { ok: true } };

  const name = line(data.name, 80);
  // «Телефон или Email»; поле phone — для совместимости со старой формой
  const contact = line(data.contact ?? data.phone, 120);
  const message = String(data.message ?? '').trim().slice(0, 1000);
  const page = line(data.page, 40);

  if (name.length < 2 || !(PHONE.test(contact) || EMAIL.test(contact))) {
    return { status: 400, body: { ok: false, error: 'invalid' } };
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.warn('[lead] доставка не настроена: нет TELEGRAM_BOT_TOKEN или TELEGRAM_CHAT_ID');
    return { status: 503, body: { ok: false, error: 'not_configured' } };
  }

  const text = [
    'Новая заявка с сайта Ksusha California',
    `Имя: ${name}`,
    `Контакт: ${contact}`,
    message ? `Сообщение: ${message}` : null,
    page ? `Страница: ${page}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
    });
    if (!res.ok) throw new Error(`Telegram ответил ${res.status}`);
    return { status: 200, body: { ok: true } };
  } catch (err) {
    console.error('[lead]', err.message);
    return { status: 502, body: { ok: false, error: 'delivery_failed' } };
  }
}
