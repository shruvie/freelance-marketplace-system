// Sends email through the Gmail API over HTTPS (works on Vercel and Render, unlike SMTP).
// Server-only: needs GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER.

let cachedToken = null; // { value, expiresAt }

function gmailConfig() {
  const clientId = process.env.GMAIL_CLIENT_ID?.trim();
  const clientSecret = process.env.GMAIL_CLIENT_SECRET?.trim();
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN?.trim();
  const sender = process.env.GMAIL_SENDER?.trim();
  const senderName = process.env.GMAIL_SENDER_NAME?.trim() || 'Freloz';
  if (!clientId || !clientSecret || !refreshToken || !sender) return null;
  return { clientId, clientSecret, refreshToken, sender, senderName };
}

export function isGmailConfigured() {
  return Boolean(gmailConfig());
}

async function getAccessToken(cfg) {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: cfg.refreshToken,
      grant_type: 'refresh_token',
    }).toString(),
  });
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok || !json.access_token) {
    // invalid_grant = refresh token revoked/expired (e.g. OAuth app left in "Testing").
    throw new Error(`Gmail auth failed: ${json.error || resp.status}${json.error_description ? ` (${json.error_description})` : ''}`);
  }
  cachedToken = { value: json.access_token, expiresAt: Date.now() + Number(json.expires_in || 3600) * 1000 };
  return cachedToken.value;
}

const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const encodeHeader = (s) => (/^[\x20-\x7E]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);
const stripHeaderBreaks = (s) => String(s || '').replace(/[\r\n]+/g, ' ').trim();

function buildMime({ from, to, subject, text, html }) {
  const boundary = `b_${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  return [
    `From: ${from}`,
    `To: ${stripHeaderBreaks(to)}`,
    `Subject: ${encodeHeader(stripHeaderBreaks(subject))}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    b64(text || ''),
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    b64(html || text || ''),
    `--${boundary}--`,
    '',
  ].join('\r\n');
}

export async function sendGmail({ to, subject, text, html }) {
  const cfg = gmailConfig();
  if (!cfg) throw new Error('Gmail is not configured (GMAIL_* environment variables missing)');
  const accessToken = await getAccessToken(cfg);
  const from = `${encodeHeader(stripHeaderBreaks(cfg.senderName))} <${cfg.sender}>`;
  const raw = Buffer.from(buildMime({ from, to, subject, text, html }), 'utf8').toString('base64url');

  const resp = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
  });
  if (!resp.ok) {
    if (resp.status === 401) cachedToken = null;
    const json = await resp.json().catch(() => ({}));
    throw new Error(`Gmail send failed: ${json?.error?.message || resp.status}`);
  }
  return resp.json();
}
