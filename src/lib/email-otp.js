// Email OTP verification for sign-up. Codes are 6 digits, stored only as an HMAC,
// expire after 10 minutes and allow 5 wrong attempts. Sends are rate limited per
// email and per IP using the database, so limits hold across serverless instances.

import crypto from 'crypto';
import { getDbPool } from '@/lib/db';
import { isGmailConfigured, sendGmail } from '@/lib/gmail';

const OTP_TTL_MIN = 10;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SEC = 60;
const MAX_SENDS_PER_EMAIL_HOUR = 5;
const MAX_SENDS_PER_IP_HOUR = 20;

let schemaReady = null;

export function ensureEmailVerificationSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = getDbPool();
      await db.query(`
        CREATE TABLE IF NOT EXISTS email_otps (
          id SERIAL PRIMARY KEY,
          email TEXT NOT NULL,
          purpose TEXT NOT NULL DEFAULT 'verify_email',
          code_hash TEXT NOT NULL,
          ip TEXT,
          attempts INT NOT NULL DEFAULT 0,
          expires_at TIMESTAMPTZ NOT NULL,
          consumed_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )`);
      await db.query(`CREATE INDEX IF NOT EXISTS email_otps_email_idx ON email_otps (email, created_at DESC)`);
      await db.query(`CREATE TABLE IF NOT EXISTS app_migrations (name TEXT PRIMARY KEY, ran_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
      // One-time: accounts that existed before email verification are treated as verified.
      const claimed = await db.query(
        `INSERT INTO app_migrations (name) VALUES ('email_verification_v1') ON CONFLICT DO NOTHING RETURNING name`
      );
      if (claimed.rows.length) {
        await db.query(
          `UPDATE users SET email_verified_at = COALESCE(created_at, NOW()) WHERE email_verified_at IS NULL`
        );
      }
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

function secret() {
  return process.env.JWT_SECRET || 'dev-otp-secret';
}

// Verification codes keep the original key so codes issued before reset support still work.
function otpKey(email, purpose) {
  return purpose === 'verify_email' ? email : `${purpose}:${email}`;
}

function hashCode(email, code) {
  return crypto.createHmac('sha256', secret()).update(`${email}:${code}`).digest('hex');
}

function httpError(message, status = 400, extra = {}) {
  const err = new Error(message);
  err.status = status;
  Object.assign(err, extra);
  return err;
}

const PURPOSES = {
  verify_email: {
    subject: (code) => `${code} is your Freloz verification code`,
    intro: 'Use this code to verify your email address:',
    outro: "If you didn't create a Freloz account, you can ignore this email.",
  },
  reset_password: {
    subject: (code) => `${code} is your Freloz password reset code`,
    intro: 'Use this code to reset your Freloz password:',
    outro: "If you didn't ask to reset your password, you can ignore this email. Your password won't change.",
  },
};

function otpEmail(code, purpose = 'verify_email') {
  const copy = PURPOSES[purpose] || PURPOSES.verify_email;
  const text = `${copy.intro} ${code}. It expires in ${OTP_TTL_MIN} minutes. ${copy.outro}`;
  const html = `<!doctype html><html><body style="margin:0;background:#f6f7f9;font-family:Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#ffffff;border-radius:16px;padding:32px">
      <tr><td style="font-size:20px;font-weight:bold;color:#111827">Freloz</td></tr>
      <tr><td style="padding-top:20px;font-size:15px;color:#374151;line-height:1.6">${copy.intro}</td></tr>
      <tr><td style="padding:20px 0"><div style="font-size:34px;letter-spacing:10px;font-weight:bold;color:#111827;background:#f0fdf4;border-radius:12px;padding:16px 0;text-align:center">${code}</div></td></tr>
      <tr><td style="font-size:13px;color:#6b7280;line-height:1.6">This code expires in ${OTP_TTL_MIN} minutes. ${copy.outro}</td></tr>
    </table>
  </td></tr></table></body></html>`;
  return { text, html };
}

/**
 * Sends a verification code to an unverified account. Always resolves the same way
 * whether or not the account exists, so the endpoint can't be used to probe emails.
 */
export function sendVerificationOtp(rawEmail, opts = {}) {
  return sendOtp(rawEmail, { ...opts, purpose: 'verify_email' });
}

export function sendPasswordResetOtp(rawEmail, opts = {}) {
  return sendOtp(rawEmail, { ...opts, purpose: 'reset_password' });
}

async function sendOtp(rawEmail, { ip = null, purpose = 'verify_email' } = {}) {
  if (!PURPOSES[purpose]) throw httpError('Invalid request');
  await ensureEmailVerificationSchema();
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email) throw httpError('Email is required');
  const db = getDbPool();

  const recent = await db.query(
    `SELECT
       COUNT(*) FILTER (WHERE email = $1) AS email_count,
       COUNT(*) FILTER (WHERE $2::text IS NOT NULL AND ip = $2) AS ip_count,
       MAX(created_at) FILTER (WHERE email = $1) AS last_sent
     FROM email_otps
     WHERE created_at > NOW() - INTERVAL '1 hour' AND (email = $1 OR ($2::text IS NOT NULL AND ip = $2))`,
    [email, ip]
  );
  const r = recent.rows[0] || {};
  if (r.last_sent) {
    const waitSec = RESEND_COOLDOWN_SEC - Math.floor((Date.now() - new Date(r.last_sent).getTime()) / 1000);
    if (waitSec > 0) throw httpError(`Please wait ${waitSec}s before requesting another code`, 429, { retryAfter: waitSec });
  }
  if (Number(r.email_count || 0) >= MAX_SENDS_PER_EMAIL_HOUR || Number(r.ip_count || 0) >= MAX_SENDS_PER_IP_HOUR) {
    throw httpError('Too many codes requested. Please try again in an hour.', 429);
  }

  const user = await db.query(
    `SELECT id, email_verified_at, is_active FROM users WHERE LOWER(email) = $1 LIMIT 1`,
    [email]
  );
  const target = user.rows[0];
  const eligible =
    purpose === 'reset_password' ? Boolean(target?.is_active) : Boolean(target && !target.email_verified_at);
  if (!eligible) {
    // Same response either way, so this can't be used to find out who has an account.
    return { sent: true, cooldown: RESEND_COOLDOWN_SEC };
  }

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await db.query(
    `UPDATE email_otps SET consumed_at = NOW() WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL`,
    [email, purpose]
  );
  await db.query(
    `INSERT INTO email_otps (email, purpose, code_hash, ip, expires_at)
     VALUES ($1, $2, $3, $4, NOW() + ($5 || ' minutes')::interval)`,
    [email, purpose, hashCode(otpKey(email, purpose), code), ip, String(OTP_TTL_MIN)]
  );

  if (isGmailConfigured()) {
    const { text, html } = otpEmail(code, purpose);
    try {
      await sendGmail({ to: email, subject: PURPOSES[purpose].subject(code), text, html });
    } catch (err) {
      console.error('OTP email failed:', err.message);
      throw httpError('We couldn’t send the email right now. Please try again shortly.', 502);
    }
  } else if (process.env.NODE_ENV !== 'production') {
    console.warn(`[dev] Gmail not configured. ${purpose} OTP for ${email}: ${code}`);
  } else {
    console.error('OTP email not sent: Gmail is not configured');
    throw httpError('Email verification is temporarily unavailable', 503);
  }
  return { sent: true, cooldown: RESEND_COOLDOWN_SEC };
}

/**
 * Checks and consumes a code. Throws a user-facing error when it's wrong/expired.
 * Any successful code also proves the person owns the inbox, so the email is marked verified.
 */
export async function consumeOtp(rawEmail, rawCode, purpose = 'verify_email') {
  await ensureEmailVerificationSchema();
  const email = String(rawEmail || '').trim().toLowerCase();
  const code = String(rawCode || '').replace(/\D/g, '');
  if (!email || code.length !== 6) throw httpError('Enter the 6-digit code');
  const db = getDbPool();

  const res = await db.query(
    `SELECT id, code_hash, attempts, expires_at FROM email_otps
     WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL
     ORDER BY created_at DESC LIMIT 1`,
    [email, purpose]
  );
  const otp = res.rows[0];
  if (!otp) throw httpError('No active code. Request a new one.');
  if (new Date(otp.expires_at).getTime() < Date.now()) {
    await db.query(`UPDATE email_otps SET consumed_at = NOW() WHERE id = $1`, [otp.id]);
    throw httpError('This code has expired. Request a new one.');
  }
  if (otp.attempts >= MAX_ATTEMPTS) {
    await db.query(`UPDATE email_otps SET consumed_at = NOW() WHERE id = $1`, [otp.id]);
    throw httpError('Too many wrong attempts. Request a new code.', 429);
  }

  const expected = Buffer.from(otp.code_hash, 'hex');
  const given = Buffer.from(hashCode(otpKey(email, purpose), code), 'hex');
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) {
    const upd = await db.query(
      `UPDATE email_otps SET attempts = attempts + 1 WHERE id = $1 RETURNING attempts`,
      [otp.id]
    );
    const left = MAX_ATTEMPTS - Number(upd.rows[0]?.attempts || MAX_ATTEMPTS);
    throw httpError(left > 0 ? `Incorrect code. ${left} attempt${left === 1 ? '' : 's'} left.` : 'Too many wrong attempts. Request a new code.');
  }

  await db.query(`UPDATE email_otps SET consumed_at = NOW() WHERE id = $1`, [otp.id]);
  await db.query(
    `UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()) WHERE LOWER(email) = $1`,
    [email]
  );
  return { verified: true, email };
}

export function verifyEmailOtp(rawEmail, rawCode) {
  return consumeOtp(rawEmail, rawCode, 'verify_email');
}
