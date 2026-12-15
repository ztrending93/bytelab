/**
 * Cloudflare Pages Function: POST /api/lien-he
 *
 * Nhận form "Mời cà phê setup" ở /services và gửi tin nhắn Telegram cho chủ site.
 * Không cần n8n hay server riêng: Cloudflare Pages tự deploy thư mục `functions/`.
 *
 * Biến môi trường (Cloudflare Pages → Settings → Variables and Secrets, loại Secret):
 *   TELEGRAM_BOT_TOKEN  token bot lấy từ @BotFather
 *   TELEGRAM_CHAT_ID    chat id của chủ site (hoặc của nhóm nhận thông báo)
 * Thiếu một trong hai biến → trả 503, form phía trình duyệt tự chuyển sang
 * chế độ sao chép / gửi email.
 *   TURNSTILE_SECRET_KEY  secret key của widget Turnstile (chống bot)
 * Thiếu biến này → bỏ qua bước xác minh (chỉ ghi cảnh báo vào log), form vẫn gửi được.
 */

interface Env {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  TURNSTILE_SECRET_KEY?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

const LIMITS: Record<string, number> = {
  name: 100,
  channel: 20,
  contact: 120,
  plan: 40,
  planLabel: 80,
  description: 2000,
};

const CHANNELS = new Set(['Zalo', 'Telegram', 'Email']);

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Phải khớp `action` khi render widget ở src/pages/services.astro. */
const TURNSTILE_ACTION = 'lien-he';
const TURNSTILE_TOKEN_MAX = 2048;

type TurnstileResult = 'ok' | 'rejected' | 'unavailable';

/** Xác minh token Turnstile phía server. Token chỉ dùng được một lần, hết hạn sau 5 phút. */
async function verifyTurnstile(token: string, secret: string, ip: string | null): Promise<TurnstileResult> {
  if (!token || token.length > TURNSTILE_TOKEN_MAX) return 'rejected';

  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set('remoteip', ip);

  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(5000),
    });
    const result = (await res.json()) as {
      success?: boolean;
      action?: string;
      'error-codes'?: string[];
    };
    if (result.success && result.action === TURNSTILE_ACTION) return 'ok';

    const codes = result['error-codes'] ?? [];
    console.warn('Turnstile rejected', codes.join(',') || `action=${result.action}`);
    // Lỗi cấu hình hoặc lỗi phía Cloudflare, không phải lỗi của khách.
    const ourFault = ['missing-input-secret', 'invalid-input-secret', 'internal-error'];
    return codes.some((c) => ourFault.includes(c)) ? 'unavailable' : 'rejected';
  } catch (err) {
    console.error('Turnstile siteverify error', err);
    return 'unavailable';
  }
}

export async function onRequestPost({ request, env }: PagesContext): Promise<Response> {
  // Chỉ nhận request từ chính site (chặn trang khác dùng endpoint này để spam).
  const origin = request.headers.get('Origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return json(403, { ok: false, error: 'origin' });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(400, { ok: false, error: 'body' });
  }

  // Honeypot: bot điền ô ẩn "website" → giả vờ thành công, không gửi gì.
  if (String(form.get('website') ?? '').trim()) {
    return json(200, { ok: true });
  }

  const data: Record<string, string> = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    data[key] = String(form.get(key) ?? '').trim().slice(0, max);
  }

  if (!data.name || !data.contact || !data.description) {
    return json(422, { ok: false, error: 'missing' });
  }
  if (!CHANNELS.has(data.channel)) data.channel = 'Khác';

  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return json(503, { ok: false, error: 'not_configured' });
  }

  if (env.TURNSTILE_SECRET_KEY) {
    const verdict = await verifyTurnstile(
      String(form.get('cf-turnstile-response') ?? ''),
      env.TURNSTILE_SECRET_KEY,
      request.headers.get('CF-Connecting-IP'),
    );
    if (verdict === 'rejected') return json(403, { ok: false, error: 'turnstile' });
    if (verdict === 'unavailable') return json(503, { ok: false, error: 'turnstile_unavailable' });
  } else {
    console.warn('TURNSTILE_SECRET_KEY chưa đặt: bỏ qua xác minh chống bot');
  }

  const sentAt = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
  const text = [
    '☕ <b>Bài toán mới từ bytelab.vn/services</b>',
    '',
    `<b>Họ tên:</b> ${escapeHtml(data.name)}`,
    `<b>Liên hệ (${escapeHtml(data.channel)}):</b> ${escapeHtml(data.contact)}`,
    `<b>Gói:</b> ${escapeHtml(data.planLabel || data.plan || 'chưa chọn')}`,
    '',
    '<b>Mô tả bài toán:</b>',
    escapeHtml(data.description),
    '',
    `<i>${escapeHtml(sentAt)}</i>`,
  ].join('\n');

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });
    if (!res.ok) {
      console.error('Telegram sendMessage failed', res.status, await res.text());
      return json(502, { ok: false, error: 'telegram' });
    }
  } catch (err) {
    console.error('Telegram sendMessage error', err);
    return json(502, { ok: false, error: 'telegram' });
  }

  return json(200, { ok: true });
}
