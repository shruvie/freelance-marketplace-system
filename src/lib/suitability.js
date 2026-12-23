// Rule-based freelancer suitability checker.
//
// Before a freelancer can submit a proposal, the project's mandatory
// requirements are compared with the freelancer's profile:
//   1. Mandatory skills: every skill the client marked as mandatory must be
//      listed in the freelancer's profile skills.
//      Projects posted before mandatory skills existed have none marked, so
//      all of their listed skills count as mandatory.
//   2. Experience: the freelancer's years of experience must meet the
//      project's required level. Years come from the work history on the
//      profile when there is one; the typed "years of experience" number is
//      only used when the profile has no work history.
// If every rule passes the freelancer is eligible; otherwise the missing
// requirements are returned so they can be shown to the freelancer.
// The client still makes the final hiring decision.
//
// Plain functions with no server imports, so the same rules run in the
// proxy (enforcement) and in the browser (showing the result before applying).

// Minimum years of experience for each project level.
export const LEVEL_MIN_YEARS = {
  beginner: 0,
  intermediate: 2,
  expert: 5,
};

export function minYearsForLevel(level) {
  const key = String(level || '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(LEVEL_MIN_YEARS, key) ? LEVEL_MIN_YEARS[key] : 0;
}

// "Node.js", "node js" and "NodeJS" all compare equal.
export function normalizeSkill(skill) {
  return String(skill || '')
    .toLowerCase()
    .replace(/[\s._-]+/g, '');
}

export function toSkillList(value) {
  if (Array.isArray(value)) return value.map((s) => String(s || '').trim()).filter(Boolean);
  if (typeof value === 'string') {
    const raw = value.trim();
    if (!raw) return [];
    if (raw.startsWith('[')) {
      try {
        return toSkillList(JSON.parse(raw));
      } catch (_) {
        /* fall through to comma split */
      }
    }
    return raw.replace(/[{}"']/g, '').split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

function monthIndex(value) {
  const m = /^(\d{4})-(\d{1,2})/.exec(String(value || ''));
  if (!m) return null;
  return Number(m[1]) * 12 + (Number(m[2]) - 1);
}

// Total years covered by work history entries ({ start: 'YYYY-MM', end, current }),
// counting overlapping jobs once. Returns null when there is no usable entry.
export function yearsFromWorkHistory(entries, now = new Date()) {
  if (!Array.isArray(entries)) return null;
  const nowIdx = now.getFullYear() * 12 + now.getMonth();
  const ranges = entries
    .map((e) => {
      const start = monthIndex(e?.start);
      if (start === null) return null;
      const end = e?.current || !e?.end ? nowIdx : monthIndex(e.end);
      if (end === null || end < start) return null;
      return [start, Math.min(end, nowIdx) + 1];
    })
    .filter(Boolean)
    .sort((a, b) => a[0] - b[0]);
  if (!ranges.length) return null;
  let months = 0;
  let [curStart, curEnd] = ranges[0];
  for (const [s, e] of ranges.slice(1)) {
    if (s <= curEnd) curEnd = Math.max(curEnd, e);
    else {
      months += curEnd - curStart;
      [curStart, curEnd] = [s, e];
    }
  }
  months += curEnd - curStart;
  return Math.round((months / 12) * 10) / 10;
}

/**
 * @param {{ skills?: string[], mandatorySkills?: string[]|null, experienceLevel?: string }} project
 * @param {{ skills?: string[], experienceYears?: number|null, workExperience?: object[] }} freelancer
 * @returns {{ eligible: boolean, missingSkills: string[], experience: { required: string|null, requiredYears: number, years: number|null, met: boolean }, missing: string[] }}
 */
export function checkSuitability(project = {}, freelancer = {}) {
  const have = new Set(toSkillList(freelancer.skills).map(normalizeSkill));
  const required =
    project.mandatorySkills === null || project.mandatorySkills === undefined
      ? toSkillList(project.skills)
      : toSkillList(project.mandatorySkills);
  const missingSkills = required.filter((s) => !have.has(normalizeSkill(s)));

  const requiredLevel = project.experienceLevel ? String(project.experienceLevel) : null;
  const requiredYears = minYearsForLevel(requiredLevel);
  const historyYears = yearsFromWorkHistory(freelancer.workExperience);
  const rawYears = freelancer.experienceYears;
  const years =
    historyYears !== null
      ? historyYears
      : rawYears === null || rawYears === undefined || rawYears === '' || isNaN(Number(rawYears))
      ? null
      : Number(rawYears);
  const experienceMet = requiredYears === 0 || (years !== null && years >= requiredYears);

  const missing = missingSkills.map((s) => `Mandatory skill: ${s}`);
  if (!experienceMet) {
    missing.push(
      `${requiredLevel} level needs ${requiredYears}+ years of experience` +
        (years === null
          ? ' (no work history on your profile)'
          : historyYears !== null
          ? ` (your work history: ${years} year${years === 1 ? '' : 's'})`
          : ` (your profile: ${years})`)
    );
  }

  return {
    eligible: missing.length === 0,
    missingSkills,
    experience: { required: requiredLevel, requiredYears, years, met: experienceMet },
    missing,
  };
}
