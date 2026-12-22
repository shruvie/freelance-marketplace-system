import crypto from 'node:crypto';
import { isOwnProfileMediaUrl } from '@/lib/profile-media';

// Server-only: validates the freelancer profile showcase sections before they
// are stored in profiles.work_experience / profiles.past_projects (JSONB).

const MAX_ENTRIES = 30;
const MAX_PROJECT_IMAGES = 8;
// Keep in sync with PROJECT_TYPES in src/lib/profileOptions.js
const PROJECT_TYPES = ['Client project', 'Personal project', 'Freelance / contract', 'Open source'];
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

function httpErr(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const text = (v, max) => String(v ?? '').trim().slice(0, max);
const month = (v) => (MONTH_RE.test(String(v || '')) ? String(v) : null);
const entryId = (v) => (/^[A-Za-z0-9-]{6,40}$/.test(String(v || '')) ? String(v) : crypto.randomUUID());

function httpUrl(v) {
  const s = text(v, 500);
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

function list(value, label) {
  if (value == null) return [];
  if (!Array.isArray(value)) throw httpErr(`${label} must be a list`);
  if (value.length > MAX_ENTRIES) throw httpErr(`You can add up to ${MAX_ENTRIES} ${label.toLowerCase()} entries`);
  return value;
}

/** Professional (non-freelance) work history entries. */
export function sanitizeWorkExperience(value) {
  return list(value, 'Experience').map((raw) => {
    const role = text(raw?.role, 120);
    const company = text(raw?.company, 120);
    if (!role || !company) throw httpErr('Each experience needs a role and a company');
    const start = month(raw?.start);
    if (!start) throw httpErr(`Add a start month for ${role}`);
    const current = Boolean(raw?.current);
    const end = current ? null : month(raw?.end);
    if (!current && !end) throw httpErr(`Add an end month for ${role}, or mark it as current`);
    if (end && end < start) throw httpErr(`The end month for ${role} is before its start`);
    return {
      id: entryId(raw?.id),
      role,
      company,
      employmentType: text(raw?.employmentType, 40) || null,
      location: text(raw?.location, 120) || null,
      start,
      end,
      current,
      description: text(raw?.description, 1500) || null,
    };
  });
}

/** Projects the freelancer adds themselves (outside marketplace contracts). */
export function sanitizePastProjects(value, userId) {
  return list(value, 'Projects').map((raw) => {
    const title = text(raw?.title, 120);
    if (!title) throw httpErr('Each project needs a title');
    // All photos must be this user's own uploads; the cover is one of them.
    const rawImages = Array.isArray(raw?.images) ? raw.images : [];
    if (raw?.imageUrl && !rawImages.includes(raw.imageUrl)) rawImages.unshift(raw.imageUrl);
    if (rawImages.length > MAX_PROJECT_IMAGES) throw httpErr(`A project can have up to ${MAX_PROJECT_IMAGES} photos`);
    const images = [...new Set(rawImages.map(String))];
    if (images.some((u) => !isOwnProfileMediaUrl(userId, u, 'project'))) {
      throw httpErr(`A photo for ${title} could not be verified. Please upload it again.`);
    }
    const imageUrl = images.includes(raw?.imageUrl) ? raw.imageUrl : images[0] || null;
    const type = PROJECT_TYPES.includes(raw?.type) ? raw.type : null;
    const skills = Array.isArray(raw?.skills)
      ? [...new Set(raw.skills.map((s) => text(s, 60)).filter(Boolean))].slice(0, 12)
      : [];
    return {
      id: entryId(raw?.id),
      title,
      description: text(raw?.description, 2000) || null,
      role: text(raw?.role, 120) || null,
      client: text(raw?.client, 120) || null,
      skills,
      type,
      imageUrl,
      images,
      link: httpUrl(raw?.link),
      date: month(raw?.date),
    };
  });
}
