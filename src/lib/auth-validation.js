// Shared sign-up validation. Imported by the register form (live feedback) and by
// registerUserInDb on the server (the real gate), so both always apply the same rules.

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com', '10minutemail.com',
  '10minutemail.net', 'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'tempmail.net', 'tempmailo.com',
  'throwawaymail.com', 'yopmail.com', 'yopmail.net', 'getnada.com', 'nada.email', 'trashmail.com',
  'dispostable.com', 'maildrop.cc', 'mintemail.com', 'fakeinbox.com', 'mohmal.com', 'emailondeck.com',
  'mailnesia.com', 'mytemp.email', 'tempinbox.com', 'burnermail.io', 'spamgourmet.com', 'moakt.com',
  'tempr.email', 'discard.email', 'mailcatch.com', 'inboxkitten.com', 'emailfake.com', 'fakemail.net',
  'mail.tm', 'mail.gw', 'dropmail.me', 'tmail.ws', 'tmpmail.org', 'tmpmail.net', 'harakirimail.com',
  'mailpoof.com', 'spambox.us', 'trash-mail.com', 'wegwerfmail.de', 'einrot.com', 'byom.de',
]);

// Common misspellings of big providers → the intended domain.
const DOMAIN_TYPOS = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmali.com': 'gmail.com', 'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.cm': 'gmail.com',
  'gmail.om': 'gmail.com', 'gmail.in': 'gmail.com', 'gmaill.com': 'gmail.com', 'gmal.com': 'gmail.com',
  'yahoo.co': 'yahoo.com', 'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'yahoo.con': 'yahoo.com',
  'hotmal.com': 'hotmail.com', 'hotmial.com': 'hotmail.com', 'hotmail.co': 'hotmail.com', 'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com', 'outloo.com': 'outlook.com', 'outlook.co': 'outlook.com', 'outlook.con': 'outlook.com',
  'icloud.co': 'icloud.com', 'iclod.com': 'icloud.com', 'redifmail.com': 'rediffmail.com',
};

const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password123', 'passw0rd', 'p@ssw0rd', 'p@ssword1', 'qwerty123', 'qwerty@123',
  'admin123', 'admin@123', 'welcome1', 'welcome@123', 'letmein1', 'iloveyou1', 'abc@1234', 'abcd@1234',
  'test@1234', 'india@123', 'pass@1234', 'password@1', 'password@123', 'qwertyuiop', '12345678',
  '123456789', '1234567890', 'freelance1', 'freelancer1', 'freloz123', 'freloz@123',
]);

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 64;

const LOCAL_RE = /^[a-z0-9](?:[a-z0-9._%+-]*[a-z0-9_%+-])?$/;
const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

/** Returns an error message, or '' when the email is acceptable. */
export function validateEmail(rawEmail) {
  const email = normalizeEmail(rawEmail);
  if (!email) return 'Enter your email address';
  if (/\s/.test(String(rawEmail || '').trim())) return 'Email cannot contain spaces';
  if (email.length > 254) return 'Email is too long';
  const parts = email.split('@');
  if (parts.length !== 2) return 'Enter a valid email like name@example.com';
  const [local, domain] = parts;
  if (!local || local.length > 64) return 'The part before @ must be 1–64 characters';
  if (local.includes('..')) return 'Email cannot contain two dots in a row';
  if (!LOCAL_RE.test(local)) {
    return 'Only letters, numbers and . _ % + - are allowed before @, and it can’t start or end with a dot';
  }
  const labels = domain.split('.');
  if (labels.length < 2 || labels.some((l) => !LABEL_RE.test(l))) return 'Enter a valid email domain like example.com';
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,24}$/.test(tld)) return 'Enter a valid email domain like example.com';
  if (DOMAIN_TYPOS[domain]) return `Did you mean ${local}@${DOMAIN_TYPOS[domain]}?`;
  if (DISPOSABLE_DOMAINS.has(domain)) return 'Disposable or temporary email addresses aren’t allowed';
  return '';
}

/** Each rule with whether it passes, for the live checklist. */
export function passwordChecks(password, { email = '', fullName = '' } = {}) {
  const pw = String(password || '');
  const lower = pw.toLowerCase();
  const local = normalizeEmail(email).split('@')[0] || '';
  const nameParts = String(fullName || '')
    .toLowerCase()
    .split(/\s+/)
    .filter((p) => p.length >= 3);
  const personal =
    (local.length >= 3 && lower.includes(local)) || nameParts.some((p) => lower.includes(p));

  return [
    { id: 'length', label: `${PASSWORD_MIN}–${PASSWORD_MAX} characters`, ok: pw.length >= PASSWORD_MIN && pw.length <= PASSWORD_MAX },
    { id: 'upper', label: 'An uppercase letter', ok: /[A-Z]/.test(pw) },
    { id: 'lower', label: 'A lowercase letter', ok: /[a-z]/.test(pw) },
    { id: 'number', label: 'A number', ok: /\d/.test(pw) },
    { id: 'symbol', label: 'A symbol (!@#$…)', ok: /[^A-Za-z0-9\s]/.test(pw) },
    {
      id: 'safe',
      label: 'No spaces, name or email, not a common password',
      ok:
        pw.length > 0 &&
        !/\s/.test(pw) &&
        !personal &&
        !COMMON_PASSWORDS.has(lower) &&
        !/(.)\1{3,}/.test(pw),
    },
  ];
}

/** Returns the first failing rule as a message, or '' when the password is acceptable. */
export function validatePassword(password, context = {}) {
  if (!password) return 'Enter a password';
  const failed = passwordChecks(password, context).find((c) => !c.ok);
  if (!failed) return '';
  if (failed.id === 'safe') {
    if (/\s/.test(password)) return 'Password cannot contain spaces';
    if (/(.)\1{3,}/.test(password)) return 'Password cannot repeat the same character 4+ times';
    if (COMMON_PASSWORDS.has(String(password).toLowerCase())) return 'This password is too common';
    return 'Password cannot contain your name or email';
  }
  return `Password needs: ${failed.label.toLowerCase()}`;
}

export function validateFullName(name) {
  const n = String(name || '').trim().replace(/\s+/g, ' ');
  if (n.length < 2) return 'Enter your full name';
  if (n.length > 60) return 'Name must be 60 characters or fewer';
  if (!/^[\p{L}][\p{L}\p{M} .'-]*$/u.test(n)) return 'Name can only contain letters, spaces, . \' and -';
  return '';
}
