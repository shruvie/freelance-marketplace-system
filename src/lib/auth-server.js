import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { getDbPool } from '@/lib/db';
import { validateEmail, validatePassword, validateFullName } from '@/lib/auth-validation';
import { consumeOtp, ensureEmailVerificationSchema, sendVerificationOtp } from '@/lib/email-otp';

const ACCESS_EXPIRE_SECONDS = (Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES) || 10080) * 60;
const REFRESH_EXPIRE_SECONDS = (Number(process.env.REFRESH_TOKEN_EXPIRE_DAYS) || 7) * 86400;

function getJwtSecret() {
  return process.env.JWT_SECRET || 'your_jwt_secret_here';
}

function getJwtRefreshSecret() {
  return process.env.JWT_REFRESH_SECRET || 'your_jwt_refresh_secret_here';
}

function b64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function b64UrlDecode(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Buffer.from(s, 'base64');
}

export function signJwt(payload, secret, expiresInSeconds) {
  const header = b64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const nowSec = Math.floor(Date.now() / 1000);
  const body = b64UrlEncode(
    JSON.stringify({
      ...payload,
      exp: nowSec + expiresInSeconds,
    })
  );
  const signingInput = `${header}.${body}`;
  const sig = crypto.createHmac('sha256', secret).update(signingInput).digest();
  return `${signingInput}.${b64UrlEncode(sig)}`;
}

export function verifyJwt(token, secret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  try {
    const signingInput = `${headerB64}.${payloadB64}`;
    const expectedSig = crypto.createHmac('sha256', secret).update(signingInput).digest();
    const actualSig = b64UrlDecode(sigB64);
    if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
      return null;
    }
    const payload = JSON.parse(b64UrlDecode(payloadB64).toString('utf8'));
    if (payload.exp && Math.floor(Date.now() / 1000) >= Number(payload.exp)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function parseStdB64NoPad(s) {
  let padded = s;
  while (padded.length % 4) padded += '=';
  return Buffer.from(padded, 'base64');
}

function verifyArgon2Phc(plainPassword, phcHash) {
  if (typeof crypto.argon2Sync !== 'function') {
    return false;
  }
  const parts = String(phcHash).split('$').filter(Boolean);
  if (parts.length < 4) return false;
  const algo = parts[0];
  if (!['argon2id', 'argon2i', 'argon2d'].includes(algo)) return false;

  let paramIndex = 1;
  if (parts[paramIndex]?.startsWith('v=')) paramIndex += 1;
  const paramsRaw = parts[paramIndex];
  const saltB64 = parts[paramIndex + 1];
  const tagB64 = parts[paramIndex + 2];
  if (!paramsRaw || !saltB64 || !tagB64) return false;

  const params = {};
  for (const kv of paramsRaw.split(',')) {
    const [k, v] = kv.split('=');
    if (k && v) params[k] = Number(v);
  }
  if (!params.m || !params.t || !params.p) return false;

  const nonce = parseStdB64NoPad(saltB64);
  const expectedTag = parseStdB64NoPad(tagB64);
  const derived = crypto.argon2Sync(algo, {
    message: Buffer.from(plainPassword, 'utf8'),
    nonce,
    parallelism: params.p,
    tagLength: expectedTag.length,
    memory: params.m,
    passes: params.t,
  });
  return crypto.timingSafeEqual(derived, expectedTag);
}

export async function verifyPassword(plainPassword, hashedPassword) {
  if (!plainPassword || !hashedPassword) return false;
  const h = String(hashedPassword);
  if (h.startsWith('$argon2')) {
    return verifyArgon2Phc(plainPassword, h);
  }
  if (h.startsWith('$2a$') || h.startsWith('$2b$') || h.startsWith('$2y$')) {
    return bcrypt.compare(plainPassword, h);
  }
  return false;
}

export function hashPassword(plainPassword) {
  if (typeof crypto.argon2Sync === 'function') {
    const salt = crypto.randomBytes(16);
    const tag = crypto.argon2Sync('argon2id', {
      message: Buffer.from(plainPassword, 'utf8'),
      nonce: salt,
      parallelism: 4,
      tagLength: 32,
      memory: 65536,
      passes: 3,
    });
    const saltB64 = salt.toString('base64').replace(/=+$/, '');
    const tagB64 = tag.toString('base64').replace(/=+$/, '');
    return `$argon2id$v=19$m=65536,t=3,p=4$${saltB64}$${tagB64}`;
  }
  return bcrypt.hashSync(plainPassword, 10);
}

function issueTokenPair(user) {
  const accessToken = signJwt({ sub: user.email, role: user.role }, getJwtSecret(), ACCESS_EXPIRE_SECONDS);
  const refreshToken = signJwt({ sub: user.email }, getJwtRefreshSecret(), REFRESH_EXPIRE_SECONDS);
  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: 'bearer',
  };
}

function sanitizeProfile(pr) {
  if (!pr) return null;
  return {
    profile_image: pr.profile_image || null,
    bio: pr.bio || null,
    location: pr.location || null,
    hourly_rate: pr.hourly_rate != null ? Number(pr.hourly_rate) : null,
    experience_years: pr.experience_years != null ? Number(pr.experience_years) : null,
    title: pr.title || null,
    employment_status: pr.employment_status || null,
    portfolio_url: pr.portfolio_url || null,
    linkedin_url: pr.linkedin_url || null,
    github_url: pr.github_url || null,
    skills: Array.isArray(pr.skills) ? pr.skills : null,
    services_offered: pr.services_offered || null,
    preferred_project_type: pr.preferred_project_type || null,
    min_budget: pr.min_budget != null ? Number(pr.min_budget) : null,
    availability: pr.availability || null,
    expected_hours: pr.expected_hours || null,
    phone: pr.phone || null,
    timezone: pr.timezone || null,
    client_type: pr.client_type || null,
    company_name: pr.company_name || null,
    is_company_public: pr.is_company_public !== false,
    industry: pr.industry || null,
    company_size: pr.company_size || null,
    website: pr.website || null,
    company_description: pr.company_description || null,
    project_duration: pr.project_duration || null,
    freelancers_needed: pr.freelancers_needed != null ? Number(pr.freelancers_needed) : null,
    preferred_experience_level: pr.preferred_experience_level || null,
    freelancer_location_pref: pr.freelancer_location_pref || null,
    communication_pref: pr.communication_pref || null,
    country: pr.country || null,
    currency: pr.currency || null,
    payment_method: pr.payment_method || null,
  };
}

export async function getFullUserByIdOrEmail(db, { id = null, email = null }) {
  const userRes = id
    ? await db.query(`SELECT * FROM users WHERE id = $1 LIMIT 1`, [id])
    : await db.query(
        `SELECT * FROM users WHERE LOWER(email) = LOWER($1) ORDER BY (email = $1) DESC LIMIT 1`,
        [String(email || '').trim()]
      );
  const u = userRes.rows[0];
  if (!u) return null;

  const [profRes, skillsRes] = await Promise.all([
    db.query(`SELECT * FROM profiles WHERE user_id = $1 LIMIT 1`, [u.id]),
    db.query(
      `SELECT s.id, s.name
       FROM skills s
       JOIN freelancer_skills fs ON fs.skill_id = s.id
       WHERE fs.user_id = $1`,
      [u.id]
    ),
  ]);

  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    is_active: Boolean(u.is_active),
    is_verified: Boolean(u.is_verified),
    onboarding_status: u.onboarding_status || 'NOT_STARTED',
    onboarding_step: Number(u.onboarding_step || 1),
    onboarding_completed_at: u.onboarding_completed_at ? new Date(u.onboarding_completed_at).toISOString() : null,
    email_verified_at: u.email_verified_at ? new Date(u.email_verified_at).toISOString() : null,
    profile: sanitizeProfile(profRes.rows[0] || null),
    skills: skillsRes.rows.map((s) => ({ id: s.id, name: s.name })),
  };
}

export async function loginWithPasswordInDb({ email, password }) {
  const cleanEmail = String(email || '').trim();
  if (!cleanEmail || !password) {
    const err = new Error('Email and password are required');
    err.status = 400;
    throw err;
  }

  await ensureEmailVerificationSchema();
  const db = getDbPool();
  const res = await db.query(
    `SELECT id, email, name, hashed_password, role, is_active, email_verified_at
     FROM users
     WHERE LOWER(email) = LOWER($1)
     ORDER BY (email = $1) DESC
     LIMIT 1`,
    [cleanEmail]
  );
  const user = res.rows[0];
  if (!user || !(await verifyPassword(password, user.hashed_password))) {
    const err = new Error('Incorrect email or password');
    err.status = 400;
    throw err;
  }
  if (!user.is_active) {
    const err = new Error('Inactive user account');
    err.status = 400;
    throw err;
  }
  if (!user.email_verified_at) {
    const err = new Error('Please verify your email to continue');
    err.status = 403;
    err.code = 'EMAIL_NOT_VERIFIED';
    throw err;
  }

  return issueTokenPair(user);
}

export async function registerUserInDb({ email, password, fullName, role = 'freelancer', clientIp = null }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim();
  // Admin accounts are never created through public sign-up.
  const cleanRole = ['client', 'freelancer'].includes(String(role || '').toLowerCase())
    ? String(role).toLowerCase()
    : 'freelancer';

  if (!cleanEmail || !password || !cleanName) {
    const err = new Error('Email, password, and full name are required');
    err.status = 400;
    throw err;
  }
  const invalid =
    validateFullName(cleanName) ||
    validateEmail(cleanEmail) ||
    validatePassword(password, { email: cleanEmail, fullName: cleanName });
  if (invalid) {
    const err = new Error(invalid);
    err.status = 400;
    throw err;
  }

  // Must run before the insert so the one-time backfill can't mark this new account verified.
  await ensureEmailVerificationSchema();
  const db = getDbPool();
  const existing = await db.query(
    `SELECT id, email_verified_at FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [cleanEmail]
  );
  if (existing.rows.length) {
    if (existing.rows[0].email_verified_at) {
      const err = new Error('Email already registered');
      err.status = 400;
      throw err;
    }
    // Signed up before but never verified: resend the code instead of blocking.
    // The stored password/name are NOT changed, so nobody can take over an unverified account.
    let otpSent = false;
    try {
      await sendVerificationOtp(cleanEmail, { ip: clientIp });
      otpSent = true;
    } catch (err) {
      otpSent = Boolean(err.retryAfter); // a code sent moments ago is still valid
      if (!otpSent) console.error('Sign-up OTP resend failed:', err.message);
    }
    return { email: cleanEmail, otpSent, verificationRequired: true, existingUnverified: true };
  }

  const hashed = hashPassword(password);
  const ins = await db.query(
    `INSERT INTO users (email, name, hashed_password, role, onboarding_status, onboarding_step, is_active, is_verified, created_at)
     VALUES ($1, $2, $3, $4, 'NOT_STARTED', 1, true, false, NOW())
     RETURNING id`,
    [cleanEmail, cleanName, hashed, cleanRole]
  );
  const userId = ins.rows[0].id;
  await db.query(`INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [userId]);

  let otpSent = false;
  try {
    await sendVerificationOtp(cleanEmail, { ip: clientIp });
    otpSent = true;
  } catch (err) {
    console.error('Sign-up OTP not sent:', err.message);
  }

  const created = await getFullUserByIdOrEmail(db, { id: userId });
  return { ...created, otpSent, verificationRequired: true };
}

/** Sets a new password after a valid reset code, then signs the user in. */
export async function resetPasswordWithOtpInDb({ email, code, password }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const db = getDbPool();
  const res = await db.query(`SELECT id, name, is_active FROM users WHERE LOWER(email) = $1 LIMIT 1`, [cleanEmail]);
  const user = res.rows[0];
  // Check the password rules before using up the code, so a weak password doesn't cost a code.
  const weak = validatePassword(password, { email: cleanEmail, fullName: user?.name || '' });
  if (weak) {
    const err = new Error(weak);
    err.status = 400;
    throw err;
  }
  await consumeOtp(cleanEmail, code, 'reset_password');
  if (!user || !user.is_active) {
    const err = new Error('This account can’t be reset. Contact support.');
    err.status = 400;
    throw err;
  }
  await db.query(`UPDATE users SET hashed_password = $1 WHERE id = $2`, [hashPassword(password), user.id]);
  return sessionAfterEmailVerification(cleanEmail);
}

/** Issues a session right after a successful email OTP: owning the inbox proves identity. */
export async function sessionAfterEmailVerification(email) {
  const db = getDbPool();
  const res = await db.query(
    `SELECT id, email, role, is_active, email_verified_at FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [String(email || '').trim()]
  );
  const user = res.rows[0];
  if (!user || !user.is_active || !user.email_verified_at) return null;
  return issueTokenPair(user);
}

export async function loginWithGoogleInDb({ token, role = 'freelancer' }) {
  if (!token) {
    const err = new Error('Google token is required');
    err.status = 400;
    throw err;
  }

  // Only accept tokens Google issued to *this* app (prevents token substitution from other sites).
  const expectedClientId = String(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '').trim();
  const issuedForUs = (info) =>
    Boolean(expectedClientId) && (info?.aud === expectedClientId || info?.azp === expectedClientId);

  let userInfo = null;
  try {
    const infoResp = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`);
    if (infoResp.ok && issuedForUs(await infoResp.json())) {
      const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) userInfo = await resp.json();
    }
  } catch (_) {}

  if (!userInfo) {
    try {
      const idResp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`);
      if (idResp.ok) {
        const info = await idResp.json();
        if (issuedForUs(info)) userInfo = info;
      }
    } catch (_) {}
  }

  const googleVerified = userInfo && (userInfo.email_verified === true || userInfo.email_verified === 'true');
  if (!userInfo || !userInfo.email || !googleVerified) {
    const err = new Error('Invalid Google token or email not provided');
    err.status = 400;
    throw err;
  }

  const cleanEmail = String(userInfo.email).trim().toLowerCase();
  const displayName = userInfo.name || userInfo.given_name || 'Google User';
  const cleanRole = ['client', 'freelancer'].includes(String(role || '').toLowerCase())
    ? String(role).toLowerCase()
    : 'freelancer';

  await ensureEmailVerificationSchema();
  const db = getDbPool();
  const existingRes = await db.query(
    `SELECT id, email, role, is_active FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [cleanEmail]
  );

  let user = existingRes.rows[0];
  if (!user) {
    const randomPwd = crypto.randomBytes(18).toString('base64');
    const hashed = hashPassword(randomPwd);
    const ins = await db.query(
      `INSERT INTO users (email, name, hashed_password, role, onboarding_status, onboarding_step, is_active, is_verified, email_verified_at, created_at)
       VALUES ($1, $2, $3, $4, 'NOT_STARTED', 1, true, false, NOW(), NOW())
       RETURNING id, email, role, is_active`,
      [cleanEmail, displayName, hashed, cleanRole]
    );
    user = ins.rows[0];
    await db.query(`INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [user.id]);
  } else {
    await db.query(`INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [user.id]);
    // Google has confirmed this person owns the address.
    await db.query(`UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = $1`, [user.id]);
  }

  return issueTokenPair(user);
}

export async function refreshAccessTokenInDb(refreshToken) {
  const payload = verifyJwt(refreshToken, getJwtRefreshSecret());
  const email = payload?.sub;
  if (!email) {
    const err = new Error('Invalid or expired refresh token');
    err.status = 401;
    throw err;
  }
  const db = getDbPool();
  const res = await db.query(
    `SELECT id, email, role, is_active FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [email]
  );
  const user = res.rows[0];
  if (!user || !user.is_active) {
    const err = new Error('Invalid or expired refresh token');
    err.status = 401;
    throw err;
  }
  return issueTokenPair(user);
}

const AUTH_CACHE_TTL_MS = 10000;
const authUserCache = globalThis.__authUserCache || (globalThis.__authUserCache = new Map());

export function invalidateAuthUserCache(email = null) {
  if (!email) {
    authUserCache.clear();
    return;
  }
  authUserCache.delete(String(email).trim().toLowerCase());
}

export async function getUserFromAuthHeader(authHeader) {
  if (!authHeader || !String(authHeader).startsWith('Bearer ')) return null;
  const token = String(authHeader).slice(7).trim();
  const payload = verifyJwt(token, getJwtSecret());
  if (!payload?.sub) return null;

  const cacheKey = String(payload.sub).trim().toLowerCase();
  const cached = authUserCache.get(cacheKey);
  if (cached && cached.exp > Date.now()) {
    return cached.user;
  }

  const db = getDbPool();
  const fullUser = await getFullUserByIdOrEmail(db, { email: payload.sub });
  if (!fullUser || !fullUser.is_active) {
    authUserCache.delete(cacheKey);
    return null;
  }
  authUserCache.set(cacheKey, { user: fullUser, exp: Date.now() + AUTH_CACHE_TTL_MS });
  return fullUser;
}

export async function startOnboardingInDb(user) {
  const db = getDbPool();
  if (user.onboarding_status === 'NOT_STARTED') {
    const nextStep = !user.onboarding_step || user.onboarding_step < 1 ? 1 : user.onboarding_step;
    await db.query(
      `UPDATE users SET onboarding_status = 'IN_PROGRESS', onboarding_step = $1 WHERE id = $2`,
      [nextStep, user.id]
    );
  }
  invalidateAuthUserCache(user.email);
  return getFullUserByIdOrEmail(db, { id: user.id });
}

const ALLOWED_ONBOARDING_PROFILE_FIELDS = new Set([
  'title', 'bio', 'experience_years', 'employment_status', 'portfolio_url',
  'linkedin_url', 'github_url', 'skills', 'services_offered', 'preferred_project_type',
  'min_budget', 'hourly_rate', 'availability', 'expected_hours', 'location',
  'phone', 'timezone', 'client_type', 'company_name', 'is_company_public',
  'industry', 'company_size', 'website', 'company_description', 'project_duration',
  'freelancers_needed', 'preferred_experience_level', 'freelancer_location_pref',
  'communication_pref', 'country', 'currency', 'payment_method',
]);

export async function updateOnboardingStepInDb(user, payload) {
  const step = parseInt(payload?.step, 10);
  if (isNaN(step) || step < 1) {
    const err = new Error('Step number must be at least 1');
    err.status = 400;
    throw err;
  }

  const db = getDbPool();
  await db.query(`INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [user.id]);

  const setClauses = [];
  const values = [];
  let idx = 1;
  for (const [k, v] of Object.entries(payload || {})) {
    if (k === 'step' || !ALLOWED_ONBOARDING_PROFILE_FIELDS.has(k) || v === undefined || v === null) continue;
    setClauses.push(`${k} = $${idx}`);
    values.push(v);
    idx += 1;
  }
  if (setClauses.length > 0) {
    values.push(user.id);
    await db.query(`UPDATE profiles SET ${setClauses.join(', ')} WHERE user_id = $${idx}`, values);
  }

  const nextStep = Math.min(Math.max(step + 1, Number(user.onboarding_step || 1)), 7);
  await db.query(
    `UPDATE users
     SET onboarding_status = CASE WHEN onboarding_status = 'NOT_STARTED' THEN 'IN_PROGRESS' ELSE onboarding_status END,
         onboarding_step = $1
     WHERE id = $2`,
    [nextStep, user.id]
  );

  invalidateAuthUserCache(user.email);
  return getFullUserByIdOrEmail(db, { id: user.id });
}

export async function completeOnboardingInDb(user) {
  const db = getDbPool();
  if (user.onboarding_status === 'COMPLETED') return user;

  const p = user.profile;
  if (!p) {
    const err = new Error('Cannot complete onboarding: profile has not been created.');
    err.status = 400;
    throw err;
  }

  const role = String(user.role || '').toLowerCase();
  if (role === 'freelancer') {
    const missing = [];
    if (!p.title || !String(p.title).trim()) missing.push('title');
    if (!p.skills || p.skills.length === 0) missing.push('skills');
    if (!p.location || !String(p.location).trim()) missing.push('location');
    if (missing.length) {
      const err = new Error(`Incomplete freelancer onboarding. Missing required fields: ${missing.join(', ')}.`);
      err.status = 400;
      throw err;
    }
  } else if (role === 'client') {
    const missing = [];
    if (!p.company_name && !p.client_type) missing.push('company_name or client_type');
    if (!p.location || !String(p.location).trim()) missing.push('location');
    if (missing.length) {
      const err = new Error(`Incomplete client onboarding. Missing required fields: ${missing.join(', ')}.`);
      err.status = 400;
      throw err;
    }
  }

  await db.query(
    `UPDATE users
     SET onboarding_status = 'COMPLETED', onboarding_step = 7, onboarding_completed_at = NOW()
     WHERE id = $1`,
    [user.id]
  );
  invalidateAuthUserCache(user.email);
  return getFullUserByIdOrEmail(db, { id: user.id });
}
