import { readMessageAttachments } from '@/lib/chat-attachments';
import { sanitizePastProjects, sanitizeWorkExperience } from '@/lib/profile-content';
import { isOwnProfileMediaUrl } from '@/lib/profile-media';
import { checkSuitability, toSkillList } from '@/lib/suitability';
import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';

function readLocalGeminiKey() {
  if (process.env.AI_API_KEY || process.env.GEMINI_API_KEY) {
    return (process.env.AI_API_KEY || process.env.GEMINI_API_KEY).trim();
  }
  try {
    const envPath = path.join(process.cwd(), '.env.local');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (trimmed.startsWith('GEMINI_API_KEY=') || trimmed.startsWith('AI_API_KEY=')) {
          return trimmed.split('=', 2)[1].trim();
        }
      }
    }
  } catch (_) {}
  return '';
}

let pool;

export function getDbPool() {
  if (globalThis.__pgPool) {
    return globalThis.__pgPool;
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set');
  globalThis.__pgPool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    max: 15,
    idleTimeoutMillis: 60000,
    connectionTimeoutMillis: 10000,
  });
  pool = globalThis.__pgPool;
  return globalThis.__pgPool;
}

function formatRelativePosted(isoOrDate) {
  if (!isoOrDate) return 'Recently posted';
  const date = new Date(isoOrDate);
  if (isNaN(date.getTime())) return 'Recently posted';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.max(0, Math.floor(diffMs / 60000));
  if (diffMins < 1) return 'Posted just now';
  if (diffMins < 60) return `Posted ${diffMins} minute${diffMins === 1 ? '' : 's'} ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `Posted ${diffHours} hour${diffHours === 1 ? '' : 's'} ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `Posted ${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
  return `Posted ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

function serializeProjectRow(row) {
  let attachmentList = [];
  if (row.attachments) {
    try {
      const parsed = JSON.parse(row.attachments);
      if (Array.isArray(parsed)) {
        attachmentList = parsed;
      } else if (Array.isArray(parsed?.files)) {
        attachmentList = parsed.files;
      }
    } catch (_) {
      if (typeof row.attachments === 'string' && row.attachments.startsWith('http')) {
        attachmentList = [row.attachments];
      }
    }
  }

  let skillList = [];
  if (Array.isArray(row.skills)) {
    skillList = row.skills.filter(Boolean);
  } else if (typeof row.skills === 'string') {
    skillList = row.skills.replace(/[{}"']/g, '').split(',').map(s => s.trim()).filter(Boolean);
  }

  const rawClientType = row.client_type || null;
  const isIndividual =
    (rawClientType && rawClientType.toLowerCase() === 'individual') ||
    (!rawClientType && !row.client_company);
  const isConfidential =
    Boolean(row.is_company_confidential) || row.is_company_public === false;

  // NEVER expose confidential or missing company names in public API payloads
  const publicCompanyName =
    !isIndividual && !isConfidential && row.client_company ? row.client_company : null;
  const companyVisibility = isConfidential
    ? 'confidential'
    : publicCompanyName
    ? 'public'
    : 'individual';

  const reviewCount = Number(row.client_review_count || 0);
  const clientRating =
    reviewCount > 0 && row.client_avg_rating != null
      ? Number(Number(row.client_avg_rating).toFixed(1))
      : null;
  const totalSpentVal = Number(row.client_total_spent || 0);

  const budgetType = (row.budget_type || 'fixed').toLowerCase() === 'hourly' ? 'hourly' : 'fixed';
  const isVerified = Boolean(row.client_is_verified || row.client_email_verified_at);

  return {
    id: row.id,
    client_id: row.client_id,
    title: row.title,
    description: row.description,
    category: row.category,
    status: row.status,
    budget: row.budget,
    price: row.budget,
    budgetType,
    projectType: budgetType === 'hourly' ? 'Hourly Rate' : 'Fixed Price',
    hourlyMin: row.hourly_min ?? null,
    hourlyMax: row.hourly_max ?? null,
    experienceLevel: row.experience_level || null,
    level: row.experience_level || null,
    estimatedDuration: row.estimated_duration || null,
    duration: row.estimated_duration || null,
    deadline: row.deadline ? new Date(row.deadline).toISOString() : null,
    skills: skillList,
    // Not set (older projects): every listed skill is treated as mandatory.
    mandatorySkills: row.mandatory_skills == null ? skillList : toSkillList(row.mandatory_skills),
    attachments: attachmentList,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    posted: formatRelativePosted(row.created_at),
    proposalCount: Number(row.proposal_count || 0),
    // Backwards-compatible public company field (strictly null when individual or confidential!)
    company: publicCompanyName,
    location: row.client_location || row.client_country || null,
    paymentVerified: isVerified,
    client: {
      id: row.client_id,
      displayName: row.client_name || 'Marketplace Client',
      clientType: rawClientType || (publicCompanyName ? 'Company' : 'Individual'),
      isIndividual,
      isVerified,
      profileImage: row.client_avatar || null,
      companyName: publicCompanyName,
      companyVisibility,
      location: row.client_location || row.client_country || null,
      industry: isConfidential ? null : row.client_industry || null,
      website: isConfidential ? null : row.client_website || null,
      memberSince: row.client_created_at
        ? new Date(row.client_created_at).getFullYear().toString()
        : null,
      jobsPostedCount: Number(row.client_jobs_count || 0),
      hiresCount: Number(row.client_contracts_count || 0),
      rating: clientRating,
      reviewCount,
      totalSpent: totalSpentVal > 0 ? totalSpentVal : null,
    },
  };
}

const PROJECT_BASE_SELECT = `
  SELECT p.id, p.client_id, p.title, p.description, p.category, p.budget,
         p.budget_type, p.hourly_min, p.hourly_max, p.experience_level,
         p.estimated_duration, p.skills, p.is_company_confidential,
         p.deadline, p.status, p.attachments, p.created_at,
         to_jsonb(p) -> 'mandatory_skills' as mandatory_skills,
         u.name as client_name, u.is_verified as client_is_verified,
         u.email_verified_at as client_email_verified_at, u.created_at as client_created_at,
         pr.profile_image as client_avatar,
         pr.location as client_location, pr.country as client_country,
         pr.client_type, pr.company_name as client_company,
         pr.is_company_public, pr.industry as client_industry, pr.website as client_website,
         (SELECT COUNT(*) FROM proposals prop WHERE prop.project_id = p.id) as proposal_count,
         (SELECT COUNT(*) FROM projects pj WHERE pj.client_id = u.id) as client_jobs_count,
         (SELECT COUNT(*) FROM contracts ct WHERE ct.client_id = u.id) as client_contracts_count,
         (SELECT AVG(rv.rating) FROM reviews rv WHERE rv.reviewee_id = u.id) as client_avg_rating,
         (SELECT COUNT(*) FROM reviews rv WHERE rv.reviewee_id = u.id) as client_review_count,
         (SELECT COALESCE(SUM(pay.amount), 0)
          FROM payments pay
          JOIN contracts c2 ON pay.contract_id = c2.id
          WHERE c2.client_id = u.id AND pay.status = 'completed') as client_total_spent
  FROM projects p
  LEFT JOIN users u ON p.client_id = u.id
  LEFT JOIN profiles pr ON u.id = pr.user_id
`;

export async function fetchProjectsFromDb(query = {}) {
  const db = getDbPool();
  const { q, category, minPrice, maxPrice, experienceLevel, freelancerId, clientId, includeAllStatuses, status } = query;

  let sql = `${PROJECT_BASE_SELECT} WHERE 1=1`;
  const params = [];

  if (clientId && !isNaN(parseInt(clientId))) {
    params.push(parseInt(clientId));
    sql += ` AND p.client_id = $${params.length}`;
  }

  if (status) {
    params.push(status);
    sql += ` AND p.status = $${params.length}`;
  } else if (!includeAllStatuses) {
    sql += ` AND p.status = 'open'`;
  }

  if (freelancerId && !isNaN(parseInt(freelancerId))) {
    params.push(parseInt(freelancerId));
    sql += ` AND NOT EXISTS (
      SELECT 1 FROM proposals pr_applied
      WHERE pr_applied.project_id = p.id
        AND pr_applied.freelancer_id = $${params.length}
    )`;
  }

  if (q) {
    params.push(`%${q.toLowerCase()}%`);
    sql += ` AND (LOWER(p.title) LIKE $${params.length}
      OR LOWER(p.description) LIKE $${params.length}
      OR LOWER(p.category) LIKE $${params.length}
      OR LOWER(COALESCE(u.name, '')) LIKE $${params.length}
      OR (pr.is_company_public IS NOT FALSE AND COALESCE(p.is_company_confidential, false) = false AND LOWER(COALESCE(pr.company_name, '')) LIKE $${params.length}))`;
  }

  if (category) {
    params.push(category);
    sql += ` AND p.category = $${params.length}`;
  }

  if (experienceLevel) {
    params.push(experienceLevel.toLowerCase());
    sql += ` AND LOWER(COALESCE(p.experience_level, '')) LIKE '%' || $${params.length} || '%'`;
  }

  if (minPrice) {
    params.push(parseFloat(minPrice));
    sql += ` AND p.budget >= $${params.length}`;
  }

  if (maxPrice) {
    params.push(parseFloat(maxPrice));
    sql += ` AND p.budget <= $${params.length}`;
  }

  sql += ` ORDER BY p.id DESC`;

  const res = await db.query(sql, params);
  return res.rows.map(serializeProjectRow);
}

export async function fetchProjectByIdFromDb(projectId) {
  const db = getDbPool();
  const id = parseInt(projectId);
  if (isNaN(id)) return null;
  const res = await db.query(`${PROJECT_BASE_SELECT} WHERE p.id = $1 LIMIT 1`, [id]);
  if (!res.rows.length) return null;
  return serializeProjectRow(res.rows[0]);
}

export async function fetchPublicClientProfileFromDb(clientId) {
  const db = getDbPool();
  const cid = parseInt(clientId);
  if (isNaN(cid)) return null;

  const res = await db.query(
    `SELECT u.id, u.name, u.role, u.is_verified, u.email_verified_at, u.created_at,
            pr.profile_image, pr.bio, pr.location, pr.country, pr.client_type,
            pr.company_name, pr.is_company_public, pr.industry, pr.company_size,
            pr.website, pr.company_description,
            (SELECT COUNT(*) FROM projects pj WHERE pj.client_id = u.id AND pj.status = 'open') as open_projects_count,
            (SELECT COUNT(*) FROM projects pj WHERE pj.client_id = u.id) as total_projects_count,
            (SELECT COUNT(*) FROM contracts ct WHERE ct.client_id = u.id) as hires_count,
            (SELECT AVG(rv.rating) FROM reviews rv WHERE rv.reviewee_id = u.id) as avg_rating,
            (SELECT COUNT(*) FROM reviews rv WHERE rv.reviewee_id = u.id) as review_count,
            (SELECT COALESCE(SUM(pay.amount), 0)
             FROM payments pay
             JOIN contracts c2 ON pay.contract_id = c2.id
             WHERE c2.client_id = u.id AND pay.status = 'completed') as total_spent
     FROM users u
     LEFT JOIN profiles pr ON u.id = pr.user_id
     WHERE u.id = $1 AND u.role = 'client'
     LIMIT 1`,
    [cid]
  );

  if (!res.rows.length) return null;
  const r = res.rows[0];
  const isIndividual =
    (r.client_type && r.client_type.toLowerCase() === 'individual') ||
    (!r.client_type && !r.company_name);
  const isConfidential = r.is_company_public === false;
  const publicCompanyName = !isIndividual && !isConfidential && r.company_name ? r.company_name : null;

  const projectsRes = await db.query(
    `${PROJECT_BASE_SELECT} WHERE p.client_id = $1 AND p.status = 'open' ORDER BY p.id DESC`,
    [cid]
  );

  return {
    id: r.id,
    displayName: r.name,
    isVerified: Boolean(r.is_verified || r.email_verified_at),
    profileImage: r.profile_image || null,
    clientType: r.client_type || (publicCompanyName ? 'Company' : 'Individual'),
    isIndividual,
    companyName: publicCompanyName,
    companyVisibility: isConfidential ? 'confidential' : (publicCompanyName ? 'public' : 'individual'),
    industry: isConfidential ? null : (r.industry || null),
    companySize: isConfidential ? null : (r.company_size || null),
    website: isConfidential ? null : (r.website || null),
    companyDescription: isConfidential ? null : (r.company_description || r.bio || null),
    location: r.location || r.country || null,
    memberSince: r.created_at ? new Date(r.created_at).getFullYear().toString() : null,
    openProjectsCount: Number(r.open_projects_count || 0),
    totalProjectsCount: Number(r.total_projects_count || 0),
    hiresCount: Number(r.hires_count || 0),
    rating: Number(r.review_count || 0) > 0 && r.avg_rating != null ? Number(Number(r.avg_rating).toFixed(1)) : null,
    reviewCount: Number(r.review_count || 0),
    totalSpent: Number(r.total_spent || 0) > 0 ? Number(r.total_spent) : null,
    openProjects: projectsRes.rows.map(serializeProjectRow),
  };
}

export async function reportProjectInDb({ projectId, reporterId = null, reason, details = '' }) {
  const db = getDbPool();
  const res = await db.query(
    `INSERT INTO project_reports (project_id, reporter_id, reason, details, created_at)
     VALUES ($1, $2, $3, $4, NOW())
     RETURNING id, project_id, reason, created_at`,
    [parseInt(projectId), reporterId ? parseInt(reporterId) : null, reason, details || null]
  );
  return res.rows[0];
}

export async function fetchFreelancersFromDb(query = {}) {
  const db = getDbPool();
  const { q, skill, minRate, maxRate } = query;

  let sql = `
    SELECT u.id, u.name, u.email, u.role, u.is_verified,
           p.title, p.bio, p.hourly_rate, p.experience_years, p.location, p.skills, p.profile_image,
           p.portfolio_url, p.github_url, p.linkedin_url, p.services_offered
    FROM users u
    JOIN profiles p ON u.id = p.user_id
    WHERE u.role = 'freelancer' AND (p.title IS NOT NULL OR p.hourly_rate IS NOT NULL)
  `;
  const params = [];

  if (q) {
    params.push(`%${q.toLowerCase()}%`);
    sql += ` AND (LOWER(u.name) LIKE $${params.length} OR LOWER(COALESCE(p.title, '')) LIKE $${params.length} OR LOWER(COALESCE(p.bio, '')) LIKE $${params.length})`;
  }

  if (minRate) {
    params.push(parseFloat(minRate));
    sql += ` AND p.hourly_rate >= $${params.length}`;
  }

  if (maxRate) {
    params.push(parseFloat(maxRate));
    sql += ` AND p.hourly_rate <= $${params.length}`;
  }

  sql += ` ORDER BY p.hourly_rate DESC NULLS LAST, u.id DESC`;

  const res = await db.query(sql, params);

  return res.rows.map((row, idx) => {
    let skillList = [];
    if (Array.isArray(row.skills)) {
      skillList = row.skills;
    } else if (typeof row.skills === 'string') {
      try {
        skillList = JSON.parse(row.skills);
      } catch (_) {
        skillList = row.skills.replace(/[{}"']/g, '').split(',').map(s => s.trim()).filter(Boolean);
      }
    }
    if (!skillList.length) {
      skillList = ['AI Engineer', 'Python', 'FastAPI'];
    }

    return {
      id: row.id,
      name: row.name || 'AI Specialist',
      email: row.email,
      title: row.title || 'AI & Full-Stack Developer',
      bio: row.bio || 'Experienced developer specializing in autonomous AI workflows, modern web frameworks, and robust API design.',
      hourlyRate: `₹${row.hourly_rate || 50}/hr`,
      rawRate: row.hourly_rate || 50,
      experienceYears: row.experience_years || 4,
      location: row.location || 'Remote',
      skills: skillList,
      imageUrl: row.profile_image || `https://images.unsplash.com/photo-${1534528741775 + (idx * 1000)}?auto=format&fit=crop&w=400&h=400&q=80`,
      rating: 4.8 + ((idx % 3) * 0.1),
      reviews: 20 + ((idx * 7) % 45),
      portfolioUrl: row.portfolio_url,
      githubUrl: row.github_url,
      linkedinUrl: row.linkedin_url,
      servicesOffered: row.services_offered,
      isVerified: row.is_verified || true
    };
  });
}

export async function fetchProposalsFromDb(freelancerId = null) {
  const db = getDbPool();
  const params = [];
  let sql = `
    SELECT pr.id, pr.freelancer_id, pr.proposed_price, pr.estimated_delivery, pr.status,
           COALESCE(pr.is_shortlisted, false) as is_shortlisted, pr.created_at, pr.cover_letter,
           p.id as project_id, p.client_id, p.title as project_title, p.category as project_category, p.budget as project_budget,
           p.budget_type, p.is_company_confidential,
           u.name as client_name, prof.profile_image as client_avatar, prof.company_name, prof.client_type, prof.is_company_public,
           (SELECT o.id FROM offers o WHERE o.project_id = p.id AND o.freelancer_id = pr.freelancer_id ORDER BY o.id DESC LIMIT 1) as offer_id,
           (SELECT o.status FROM offers o WHERE o.project_id = p.id AND o.freelancer_id = pr.freelancer_id ORDER BY o.id DESC LIMIT 1) as offer_status,
           (SELECT c.id FROM contracts c WHERE c.project_id = p.id AND c.freelancer_id = pr.freelancer_id ORDER BY c.id DESC LIMIT 1) as contract_id,
           (SELECT c.status FROM contracts c WHERE c.project_id = p.id AND c.freelancer_id = pr.freelancer_id ORDER BY c.id DESC LIMIT 1) as contract_status
    FROM proposals pr
    JOIN projects p ON pr.project_id = p.id
    JOIN users u ON p.client_id = u.id
    LEFT JOIN profiles prof ON u.id = prof.user_id
  `;
  if (freelancerId && !isNaN(parseInt(freelancerId))) {
    params.push(parseInt(freelancerId));
    sql += ` WHERE pr.freelancer_id = $1`;
  }
  sql += ` ORDER BY pr.id DESC`;

  const res = await db.query(sql, params);
  return res.rows.map(r => {
    const isIndividual = (r.client_type || '').toLowerCase() === 'individual' || (!r.client_type && !r.company_name);
    const isConf = Boolean(r.is_company_confidential) || r.is_company_public === false;
    const publicClientLabel = (!isIndividual && !isConf && r.company_name) ? r.company_name : r.client_name;
    const statusLabel =
      r.status === 'accepted'
        ? 'Accepted'
        : r.status === 'rejected'
        ? 'Rejected'
        : (r.status === 'shortlisted' || r.is_shortlisted)
        ? 'Shortlisted'
        : 'In Review';
    return {
      id: r.id,
      freelancerId: r.freelancer_id,
      projectId: r.project_id,
      clientId: r.client_id,
      projectTitle: r.project_title,
      clientName: publicClientLabel,
      clientAvatar: (!isConf && r.client_avatar) ? r.client_avatar : null,
      appliedDate: r.created_at ? new Date(r.created_at).toISOString().split('T')[0] : 'Today',
      status: statusLabel,
      rawStatus: r.status,
      isShortlisted: Boolean(r.is_shortlisted || r.status === 'shortlisted'),
      offerId: r.offer_id || null,
      offerStatus: r.offer_status || null,
      contractId: r.contract_id || null,
      contractStatus: r.contract_status || null,
      bidAmount: r.proposed_price,
      type: (r.budget_type || 'fixed') === 'hourly' ? 'Hourly' : 'Fixed',
      coverLetter: r.cover_letter,
      delivery: r.estimated_delivery
    };
  });
}

export async function fetchNotificationsFromDb(userId = null) {
  const db = getDbPool();
  let sql = `
    SELECT id, user_id, title, content, type, link_url, project_id, proposal_id, offer_id, contract_id, milestone_id, is_read, created_at
    FROM notifications
  `;
  const params = [];
  if (userId) {
    params.push(userId);
    sql += ` WHERE user_id = $${params.length}`;
  }
  sql += ` ORDER BY created_at DESC LIMIT 50`;
  
  const res = await db.query(sql, params);
  return res.rows.map(r => ({
    id: r.id,
    userId: r.user_id,
    title: r.title,
    content: r.content,
    type: r.type,
    linkUrl: r.link_url || null,
    projectId: r.project_id || null,
    proposalId: r.proposal_id || null,
    offerId: r.offer_id || null,
    contractId: r.contract_id || null,
    milestoneId: r.milestone_id || null,
    isRead: r.is_read,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
  }));
}

export async function markNotificationAsReadInDb(notifId) {
  const db = getDbPool();
  await db.query(`UPDATE notifications SET is_read = true WHERE id = $1`, [notifId]);
  return { success: true };
}

export async function markAllNotificationsAsReadInDb(userId = null) {
  const db = getDbPool();
  if (userId) {
    await db.query(`UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false`, [userId]);
  } else {
    await db.query(`UPDATE notifications SET is_read = true WHERE is_read = false`);
  }
  return { success: true };
}

export async function fetchConversationsFromDb(userId) {
  if (!userId) return [];
  const db = getDbPool();
  const uid = parseInt(userId);

  const sql = `
    SELECT m.id, m.sender_id, m.receiver_id, m.message, m.is_read, m.created_at,
           u.id as partner_id, u.name as partner_name, u.email as partner_email, u.role as partner_role,
           p.title as partner_title, p.company_name as partner_company, p.profile_image as partner_avatar
    FROM messages m
    JOIN users u ON u.id = CASE WHEN m.sender_id = $1 THEN m.receiver_id ELSE m.sender_id END
    LEFT JOIN profiles p ON p.user_id = u.id
    WHERE m.sender_id = $1 OR m.receiver_id = $1
    ORDER BY m.created_at DESC, m.id DESC
  `;

  const res = await db.query(sql, [uid]);
  const convMap = new Map();

  for (const row of res.rows) {
    const pid = row.partner_id;
    if (!convMap.has(pid)) {
      convMap.set(pid, {
        partnerId: pid,
        partnerName: row.partner_name || 'Marketplace User',
        partnerEmail: row.partner_email,
        partnerRole: row.partner_role || 'freelancer',
        partnerTitle: row.partner_title || row.partner_company || (row.partner_role === 'client' ? 'Verified Client' : 'AI Specialist'),
        partnerAvatar: row.partner_avatar || null,
        lastMessage: row.message,
        lastMessageAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
        lastSenderId: row.sender_id,
        unreadCount: 0,
      });
    }
    if (row.receiver_id === uid && !row.is_read) {
      convMap.get(pid).unreadCount += 1;
    }
  }

  return Array.from(convMap.values());
}

// markRead=false lets the list pre-load a thread without marking it seen.
export async function fetchThreadMessagesFromDb(userId, partnerId, { markRead = true } = {}) {
  const db = getDbPool();
  const uid = parseInt(userId);
  const pid = parseInt(partnerId);

  const sql = `
    SELECT id, sender_id, receiver_id, project_id, conversation_id, contract_id, message_type, event_type, metadata_json, message, attachments, is_read, created_at
    FROM messages
    WHERE (sender_id = $1 AND receiver_id = $2)
       OR (sender_id = $2 AND receiver_id = $1)
    ORDER BY created_at ASC, id ASC
  `;

  const res = await db.query(sql, [uid, pid]);

  // Mark incoming messages as read only when unread rows exist
  if (markRead && res.rows.some((r) => Number(r.receiver_id) === uid && !r.is_read)) {
    db.query(
      `UPDATE messages SET is_read = true WHERE sender_id = $1 AND receiver_id = $2 AND is_read = false`,
      [pid, uid]
    ).catch(() => {});
  }

  return res.rows.map(r => {
    let parsedMeta = null;
    if (r.metadata_json) {
      try {
        parsedMeta = JSON.parse(r.metadata_json);
      } catch {
        parsedMeta = null;
      }
    }
    return {
      id: r.id,
      senderId: r.sender_id,
      receiverId: r.receiver_id,
      projectId: r.project_id ?? null,
      conversationId: r.conversation_id ?? null,
      contractId: r.contract_id,
      messageType: r.message_type || 'user',
      eventType: r.event_type || null,
      metadata: parsedMeta,
      message: r.message,
      ...readMessageAttachments(r),
      isRead: r.is_read,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
    };
  });
}

export async function sendMessageInDb({ senderId, receiverId, message, contractId = null }) {
  const db = getDbPool();
  const res = await db.query(
    `INSERT INTO messages (sender_id, receiver_id, contract_id, message, is_read, created_at)
     VALUES ($1, $2, $3, $4, false, NOW())
     RETURNING id, sender_id, receiver_id, contract_id, message, is_read, created_at`,
    [parseInt(senderId), parseInt(receiverId), contractId, message]
  );
  const r = res.rows[0];
  return {
    id: r.id,
    senderId: r.sender_id,
    receiverId: r.receiver_id,
    contractId: r.contract_id,
    message: r.message,
    isRead: r.is_read,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
  };
}

export async function fetchContactsFromDb(excludeUserId = null) {
  const db = getDbPool();
  const params = [];
  let sql = `
    SELECT u.id, u.name, u.email, u.role, p.title, p.company_name, p.profile_image
    FROM users u
    LEFT JOIN profiles p ON p.user_id = u.id
    WHERE u.is_active = true
  `;
  if (excludeUserId) {
    params.push(parseInt(excludeUserId));
    sql += ` AND u.id != $1`;
  }
  sql += ` AND (p.title IS NOT NULL OR p.company_name IS NOT NULL OR u.id IN (1, 4, 9, 11, 37, 38, 39, 40, 41, 42, 43))
           ORDER BY u.id DESC LIMIT 20`;

  const res = await db.query(sql, params);
  return res.rows.map(r => ({
    partnerId: r.id,
    partnerName: r.name,
    partnerEmail: r.email,
    partnerRole: r.role,
    partnerTitle: r.title || r.company_name || (r.role === 'client' ? 'Verified Client' : 'AI Specialist'),
    partnerAvatar: r.profile_image || null,
  }));
}

async function resolveAiConversationId(userId, requestedConvId = null) {
  if (!userId) return null;
  const db = getDbPool();
  const uid = parseInt(userId);
  if (requestedConvId && !isNaN(parseInt(requestedConvId))) {
    const owned = await db.query(
      `SELECT id FROM ai_conversations WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [parseInt(requestedConvId), uid]
    );
    if (owned.rows.length > 0) return owned.rows[0].id;
  }
  const created = await db.query(
    `INSERT INTO ai_conversations (user_id, created_at) VALUES ($1, NOW()) RETURNING id`,
    [uid]
  );
  return created.rows[0].id;
}

export async function fetchAiConversationsFromDb(userId) {
  if (!userId) return [];
  const db = getDbPool();
  const uid = parseInt(userId);
  const res = await db.query(
    `SELECT c.id, c.created_at,
            (SELECT m1.content FROM ai_messages m1 WHERE m1.conversation_id = c.id AND m1.role = 'user' ORDER BY m1.id ASC LIMIT 1) as first_prompt,
            (SELECT m2.content FROM ai_messages m2 WHERE m2.conversation_id = c.id ORDER BY m2.id DESC LIMIT 1) as last_message,
            (SELECT m3.created_at FROM ai_messages m3 WHERE m3.conversation_id = c.id ORDER BY m3.id DESC LIMIT 1) as last_message_at,
            (SELECT COUNT(*) FROM ai_messages m4 WHERE m4.conversation_id = c.id) as message_count
     FROM ai_conversations c
     WHERE c.user_id = $1
       AND EXISTS (SELECT 1 FROM ai_messages m WHERE m.conversation_id = c.id)
     ORDER BY COALESCE((SELECT MAX(m5.created_at) FROM ai_messages m5 WHERE m5.conversation_id = c.id), c.created_at) DESC, c.id DESC
     LIMIT 30`,
    [uid]
  );
  return res.rows.map(r => ({
    id: r.id,
    title: r.first_prompt ? (r.first_prompt.length > 64 ? `${r.first_prompt.slice(0, 61)}...` : r.first_prompt) : 'New Chat',
    lastMessage: splitClientActionMarker(r.last_message).text,
    messageCount: Number(r.message_count || 0),
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    updatedAt: r.last_message_at
      ? new Date(r.last_message_at).toISOString()
      : (r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()),
  }));
}

export async function fetchAiHistoryFromDb(userId, conversationId = null) {
  if (!userId) return [];
  const db = getDbPool();
  const uid = parseInt(userId);
  let convId = conversationId ? parseInt(conversationId) : null;
  if (!convId || isNaN(convId)) {
    const latest = await db.query(
      `SELECT id FROM ai_conversations WHERE user_id = $1 ORDER BY id DESC LIMIT 1`,
      [uid]
    );
    if (latest.rows.length === 0) return [];
    convId = latest.rows[0].id;
  } else {
    const owned = await db.query(
      `SELECT id FROM ai_conversations WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [convId, uid]
    );
    if (owned.rows.length === 0) return [];
  }
  const res = await db.query(
    `SELECT id, role, content, created_at
     FROM ai_messages
     WHERE conversation_id = $1
     ORDER BY id ASC`,
    [convId]
  );
  return res.rows.map(r => {
    const { text, action } = splitClientActionMarker(r.content);
    return {
      id: r.id,
      role: r.role,
      content: text,
      clientAction: action,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    };
  });
}

export async function deleteAiConversationInDb(userId, conversationId) {
  if (!userId || !conversationId) return { success: false };
  const db = getDbPool();
  const uid = parseInt(userId);
  const cid = parseInt(conversationId);
  await db.query(
    `DELETE FROM ai_messages WHERE conversation_id IN (SELECT id FROM ai_conversations WHERE id = $1 AND user_id = $2)`,
    [cid, uid]
  );
  await db.query(`DELETE FROM ai_conversations WHERE id = $1 AND user_id = $2`, [cid, uid]);
  return { success: true };
}

export async function clearAiHistoryInDb(userId) {
  if (!userId) return { success: true };
  const db = getDbPool();
  const uid = parseInt(userId);
  await db.query(
    `DELETE FROM ai_messages WHERE conversation_id IN (SELECT id FROM ai_conversations WHERE user_id = $1)`,
    [uid]
  );
  await db.query(`DELETE FROM ai_conversations WHERE user_id = $1`, [uid]);
  return { success: true };
}

function formatBudgetShort(p) {
  if (p.budgetType === 'hourly') {
    return p.hourlyMin && p.hourlyMax
      ? `₹${p.hourlyMin}–₹${p.hourlyMax}/hr`
      : `₹${p.budget}/hr`;
  }
  return `₹${Number(p.budget || 0).toLocaleString()} Fixed`;
}

function buildSmartMarketplaceReply({ prompt, userName, userRole, profile, projects, notifications, freelancers, appliedProposals = [] }) {
  const q = (prompt || '').toLowerCase();
  const isClient = (userRole || '').toLowerCase() === 'client';

  // Extract budget threshold if user mentions numbers like "under 2000" or "above 1000"
  const underMatch = q.match(/(?:under|below|less than|<)\s*\$?(\d+)/);
  const aboveMatch = q.match(/(?:above|over|more than|min|>)\s*\$?(\d+)/);
  const maxBudget = underMatch ? parseFloat(underMatch[1]) : null;
  const minBudget = aboveMatch ? parseFloat(aboveMatch[1]) : null;

  // Queries asking which jobs the freelancer already applied to
  if (
    !isClient &&
    (q.includes('applied') || q.includes('my proposals') || q.includes('my applications') || q.includes('submitted'))
  ) {
    if (!appliedProposals || appliedProposals.length === 0) {
      return {
        reply: `You haven't submitted any proposals yet, ${userName || 'there'}. Ask me to show open jobs whenever you're ready to apply!`,
        suggestedProjects: [],
      };
    }
    const lines = appliedProposals
      .map(a => `• **${a.projectTitle}** — ₹${Number(a.bidAmount || 0).toLocaleString()} · ${a.delivery} (${a.status}) · Client: ${a.clientName}`)
      .join('\n');
    return {
      reply: `You have applied to **${appliedProposals.length} job${appliedProposals.length === 1 ? '' : 's'}**:\n\n${lines}`,
      suggestedProjects: appliedProposals.map(a => ({
        id: a.projectId,
        title: a.projectTitle,
        budget: a.bidAmount,
        budgetType: (a.type || '').toLowerCase() === 'hourly' ? 'hourly' : 'fixed',
        client: { companyVisibility: 'public', companyName: a.clientName, displayName: a.clientName },
        alreadyApplied: true,
      })),
    };
  }

  // Check notification / alert summary queries
  if (q.includes('notification') || q.includes('alert') || q.includes('unread') || q.includes('update')) {
    const unread = (notifications || []).filter(n => !n.isRead);
    if (!notifications || notifications.length === 0) {
      return {
        reply: `You currently have no notifications in your inbox, ${userName || 'there'}. As soon as clients respond to proposals or release escrow milestones, they'll appear here.`,
        suggestedProjects: [],
      };
    }
    const topItems = (unread.length > 0 ? unread : notifications).slice(0, 3);
    const lines = topItems.map(n => `• **${n.title}** — ${n.content}`).join('\n');
    return {
      reply: `You have **${unread.length} unread** notification${unread.length === 1 ? '' : 's'} (out of ${notifications.length} total):\n\n${lines}`,
      suggestedProjects: [],
    };
  }

  // Proposal / cover letter drafting
  if (q.includes('proposal') || q.includes('cover letter') || q.includes('draft') || q.includes('apply')) {
    const matched = projects.find(p =>
      p.title.toLowerCase().split(' ').some(w => w.length > 3 && q.includes(w))
    ) || projects[0];

    if (!matched) {
      return {
        reply: `I don't see any open projects to draft a proposal for right now. Check back soon or adjust your filters in Find Projects!`,
        suggestedProjects: [],
      };
    }

    const clientGreeting =
      matched.client?.companyVisibility === 'public' && matched.client?.companyName
        ? matched.client.companyName
        : matched.client?.displayName || 'there';
    const userSkills = Array.isArray(profile?.skills) && profile.skills.length
      ? profile.skills.slice(0, 3).join(', ')
      : (matched.skills || []).slice(0, 3).join(', ') || 'full-stack engineering';

    return {
      reply: `Here is a tailored proposal draft for **${matched.title}** (${formatBudgetShort(matched)}):\n\n> Hi ${clientGreeting},\n>\n> I carefully reviewed the scope for "${matched.title}" and would love to help deliver it. My background in ${userSkills} aligns closely with your requirements${matched.experienceLevel ? ` (${matched.experienceLevel} level)` : ''}.\n>\n> I can share an initial architecture breakdown within 48 hours and provide clean, well-tested milestone deliverables${matched.estimatedDuration ? ` over ${matched.estimatedDuration}` : ''}.\n>\n> Best regards,\n> ${userName || 'Freelancer'}\n\nClick the project card below to submit this directly!`,
      suggestedProjects: [matched],
    };
  }

  // Client looking for talent
  if (isClient && (q.includes('freelancer') || q.includes('talent') || q.includes('hire') || q.includes('developer') || q.includes('designer'))) {
    const words = q.split(/\W+/).filter(w => w.length > 2);
    let matches = freelancers.filter(f =>
      words.some(w =>
        (f.title || '').toLowerCase().includes(w) ||
        (f.name || '').toLowerCase().includes(w) ||
        (f.skills || []).some(s => s.toLowerCase().includes(w))
      )
    );
    if (matches.length === 0) matches = freelancers.slice(0, 3);
    const list = matches.slice(0, 3).map(f =>
      `• **${f.name}** — ${f.title} (${f.hourlyRate}, ${(f.skills || []).slice(0, 3).join(', ')})`
    ).join('\n');
    return {
      reply: `Here are verified specialists currently available on the platform:\n\n${list}`,
      suggestedProjects: [],
    };
  }

  // Project matching / search / recommendation
  if (
    q.includes('project') ||
    q.includes('job') ||
    q.includes('work') ||
    q.includes('recommend') ||
    q.includes('find') ||
    q.includes('fixed') ||
    q.includes('hourly') ||
    q.includes('skill') ||
    maxBudget !== null ||
    minBudget !== null
  ) {
    let matches = [...projects];

    if (q.includes('fixed')) matches = matches.filter(p => p.budgetType === 'fixed');
    if (q.includes('hourly')) matches = matches.filter(p => p.budgetType === 'hourly');
    if (maxBudget !== null) matches = matches.filter(p => Number(p.budget) <= maxBudget);
    if (minBudget !== null) matches = matches.filter(p => Number(p.budget) >= minBudget);

    const stopWords = new Set(['find', 'show', 'give', 'projects', 'project', 'jobs', 'job', 'with', 'for', 'best', 'matching', 'recommend', 'recommended', 'my', 'skills', 'under', 'above', 'fixed', 'hourly', 'open', 'the', 'and', 'some']);
    const keywords = q.split(/\W+/).filter(w => w.length > 1 && !stopWords.has(w) && !/^\d+$/.test(w));

    if (keywords.length > 0) {
      const kwMatches = matches.filter(p =>
        keywords.some(kw =>
          p.title.toLowerCase().includes(kw) ||
          p.description.toLowerCase().includes(kw) ||
          (p.category || '').toLowerCase().includes(kw) ||
          (p.skills || []).some(s => s.toLowerCase().includes(kw))
        )
      );
      if (kwMatches.length > 0) matches = kwMatches;
    } else if (Array.isArray(profile?.skills) && profile.skills.length > 0) {
      const profSkills = profile.skills.map(s => s.toLowerCase());
      matches.sort((a, b) => {
        const scoreA = (a.skills || []).filter(s => profSkills.some(ps => s.toLowerCase().includes(ps))).length;
        const scoreB = (b.skills || []).filter(s => profSkills.some(ps => s.toLowerCase().includes(ps))).length;
        return scoreB - scoreA;
      });
    }

    const top = matches.slice(0, 3);
    if (top.length === 0) {
      return {
        reply: `No open projects matched those criteria right now. Try broadening your budget range or keywords!`,
        suggestedProjects: [],
      };
    }

    const summaryLines = top.map(p => {
      const who =
        p.client?.companyVisibility === 'public' && p.client?.companyName
          ? p.client.companyName
          : p.client?.companyVisibility === 'confidential'
          ? `${p.client.displayName} (Confidential Company)`
          : `${p.client?.displayName || 'Client'} (Individual)`;
      return `• **${p.title}** — ${formatBudgetShort(p)} · ${who}`;
    }).join('\n');

    return {
      reply: `I found **${matches.length} open project${matches.length === 1 ? '' : 's'}** from the live marketplace:\n\n${summaryLines}\n\nTap any project below to open full details or submit a proposal.`,
      suggestedProjects: top,
    };
  }

  // Profile status / greeting / general help
  const openCount = projects.length;
  const unreadCount = (notifications || []).filter(n => !n.isRead).length;
  return {
    reply: `Hi ${userName || 'there'}! I'm your **Freelance Marketplace AI** assistant.\n\nRight now there are **${openCount} open project${openCount === 1 ? '' : 's'}** available${unreadCount > 0 ? ` and **${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}**` : ''}.\n\nAsk me to:\n• Recommend open jobs matching your skills\n• Filter projects by fixed price, hourly rate, or budget\n• Draft a tailored proposal cover letter for any listing\n• Summarize your unread notifications`,
    suggestedProjects: projects.slice(0, 2),
  };
}

function matchProjectsForPrompt(prompt, projects, profile) {
  const q = (prompt || '').toLowerCase();
  const underMatch = q.match(/(?:under|below|less than|<)\s*\$?(\d+)/);
  const aboveMatch = q.match(/(?:above|over|more than|min|>)\s*\$?(\d+)/);
  const maxBudget = underMatch ? parseFloat(underMatch[1]) : null;
  const minBudget = aboveMatch ? parseFloat(aboveMatch[1]) : null;

  let matches = [...projects];
  if (q.includes('fixed')) matches = matches.filter(p => p.budgetType === 'fixed');
  if (q.includes('hourly')) matches = matches.filter(p => p.budgetType === 'hourly');
  if (maxBudget !== null) matches = matches.filter(p => Number(p.budget) <= maxBudget);
  if (minBudget !== null) matches = matches.filter(p => Number(p.budget) >= minBudget);

  const stopWords = new Set(['find', 'show', 'give', 'projects', 'project', 'jobs', 'job', 'with', 'for', 'best', 'matching', 'recommend', 'recommended', 'my', 'skills', 'under', 'above', 'fixed', 'hourly', 'open', 'the', 'and', 'some', 'send', 'proposal', 'proposals', 'apply', 'all', 'altogether', 'to', 'available', 'right', 'now', 'help', 'me']);
  const keywords = q.split(/\W+/).filter(w => w.length > 1 && !stopWords.has(w) && !/^\d+$/.test(w));

  if (keywords.length > 0) {
    const kwMatches = matches.filter(p =>
      keywords.some(kw =>
        p.title.toLowerCase().includes(kw) ||
        p.description.toLowerCase().includes(kw) ||
        (p.category || '').toLowerCase().includes(kw) ||
        (p.skills || []).some(s => s.toLowerCase().includes(kw))
      )
    );
    if (kwMatches.length > 0) matches = kwMatches;
  } else if (Array.isArray(profile?.skills) && profile.skills.length > 0) {
    const profSkills = profile.skills.map(s => s.toLowerCase());
    matches.sort((a, b) => {
      const scoreA = (a.skills || []).filter(s => profSkills.some(ps => s.toLowerCase().includes(ps))).length;
      const scoreB = (b.skills || []).filter(s => profSkills.some(ps => s.toLowerCase().includes(ps))).length;
      return scoreB - scoreA;
    });
  }
  return matches.slice(0, 6);
}

export async function recordAiProposalMessageInDb({ userId, conversationId = null, submittedProjects = [] }) {
  const db = getDbPool();
  if (!submittedProjects.length) return null;
  const convId = userId ? await resolveAiConversationId(userId, conversationId) : null;
  const lines = submittedProjects
    .map(
      p =>
        `• **${p.title}** — ₹${Number(p.proposedPrice ?? p.budget ?? 0).toLocaleString()} · ${p.delivery || '1 to 2 weeks'} (In Review)`
    )
    .join('\n');

  const content = `You applied to **${submittedProjects.length} job${submittedProjects.length === 1 ? '' : 's'}**:\n\n${lines}`;

  let saved = null;
  if (convId) {
    const ins = await db.query(
      `INSERT INTO ai_messages (conversation_id, role, content, created_at)
       VALUES ($1, 'assistant', $2, NOW())
       RETURNING id, role, content, created_at`,
      [convId, content]
    );
    saved = ins.rows[0];
  }

  return {
    id: saved?.id || Date.now(),
    conversationId: convId,
    role: 'assistant',
    content,
    createdAt: saved?.created_at ? new Date(saved.created_at).toISOString() : new Date().toISOString(),
    suggestedProjects: submittedProjects.map(p => ({
      id: p.id,
      title: p.title,
      budget: p.proposedPrice ?? p.budget,
      budgetType: p.budgetType || 'fixed',
      budgetText: p.budgetText || `₹${Number(p.proposedPrice ?? p.budget ?? 0).toLocaleString()}`,
      clientLabel: p.clientLabel || 'Client',
      alreadyApplied: true,
    })),
  };
}


// ─── Client AI actions ────────────────────────────────────────────────────────
// The AI never performs client actions itself. It detects what the client wants
// and attaches an action; the chat UI renders live cards whose buttons call the
// regular authenticated APIs only after the client clicks.

const CLIENT_ACTION_MARKER = /\n?<!--client-action:([\s\S]*?)-->\s*$/;

function splitClientActionMarker(content) {
  const raw = String(content || '');
  const m = raw.match(CLIENT_ACTION_MARKER);
  if (!m) return { text: raw, action: null };
  let action = null;
  try {
    action = JSON.parse(m[1]);
  } catch (_) {}
  return { text: raw.replace(CLIENT_ACTION_MARKER, ''), action };
}

const PROJECT_CATEGORIES = [
  'Full-Stack Web',
  'AI / ML Engineering',
  'UI/UX Design',
  'Mobile Development',
  'Data Engineering',
  'DevOps & Cloud',
  'Security & FinTech',
];
const CATEGORY_HINTS = [
  ['AI / ML Engineering', /\b(ai|ml|machine learning|llm|gpt|chatbot|nlp|computer vision|model)\b/],
  ['Mobile Development', /\b(mobile|android|ios|flutter|react native|swift|kotlin|app store)\b/],
  ['UI/UX Design', /\b(ui|ux|design|figma|wireframe|prototype|logo|brand)\b/],
  ['Data Engineering', /\b(data|etl|pipeline|warehouse|analytics|sql|spark|airflow|dashboard)\b/],
  ['DevOps & Cloud', /\b(devops|aws|azure|gcp|cloud|docker|kubernetes|ci\/cd|terraform|deploy)\b/],
  ['Security & FinTech', /\b(security|pentest|fintech|payment gateway|blockchain|audit|compliance)\b/],
  ['Full-Stack Web', /\b(web|website|frontend|backend|full.?stack|next\.?js|react|node|django|landing page|ecommerce|e-commerce)\b/],
];
const KNOWN_SKILLS = [
  'React', 'Next.js', 'Node.js', 'TypeScript', 'JavaScript', 'Python', 'Django', 'FastAPI', 'Flask',
  'PostgreSQL', 'MongoDB', 'MySQL', 'Tailwind CSS', 'Figma', 'UI Design', 'UX Research', 'Flutter',
  'React Native', 'Swift', 'Kotlin', 'Android', 'iOS', 'AWS', 'Docker', 'Kubernetes', 'Terraform',
  'Machine Learning', 'LLM', 'OpenAI', 'LangChain', 'PyTorch', 'TensorFlow', 'Data Analysis', 'SQL',
  'Power BI', 'Tableau', 'Shopify', 'WordPress', 'PHP', 'Laravel', 'Java', 'Spring Boot', 'Go',
  'Rust', 'GraphQL', 'Firebase', 'Stripe', 'Razorpay', 'SEO', 'Content Writing', 'Copywriting',
];
const EXPERIENCE_LEVELS_AI = ['Beginner', 'Intermediate', 'Expert'];
const DURATIONS_AI = ['Less than 1 month', '1 to 3 months', '3 to 6 months', '6+ months'];

function detectClientIntent(q) {
  if (/\b(create|post|publish|make|start|add|new|list|write|draft)\b[\w\s]{0,30}\b(project|job|listing|gig|post|brief)\b/.test(q) ||
      /\b(i need|i want|looking for)\b[\w\s]{0,20}\b(someone|a freelancer|a developer|a designer|an engineer)\b/.test(q)) {
    return 'create_project';
  }
  if (/\b(complete|close|finish|wrap up|end|mark)\b[\w\s]{0,25}\b(project|contract|done|completed)\b/.test(q)) return 'complete';
  if (/\b(pay|payment|payments|release|escrow|fund|invoice)\b/.test(q) ||
      /\b(approve|review|check)\b[\w\s]{0,20}\b(milestone|milestones|deliverable|deliverables|submission|submissions|work)\b/.test(q)) {
    return 'payments';
  }
  if (/\b(contract|contracts|sign|signature|agreement)\b/.test(q)) return 'contracts';
  if (/\b(shortlist|shortlisted|proposal|proposals|applicant|applicants|candidate|candidates|bids?)\b/.test(q)) {
    return 'proposals';
  }
  return null;
}

function heuristicProjectDraft(message) {
  const raw = String(message || '').trim();
  const q = raw.toLowerCase();
  let title = raw
    .replace(/^(please\s+)?(can you\s+)?(help me\s+)?(create|post|publish|make|start|add|list)\s+(a|an|new|the)?\s*(new\s+)?(project|job|listing|gig|post)\s*(for|to|about|:|-)?\s*/i, '')
    .replace(/^(i need|i want|looking for)\s+(someone|a freelancer|a developer|a designer|an engineer)\s*(to|for|who can)?\s*/i, '')
    .replace(/^(please\s+)?(can you\s+)?(help me\s+)?(write|draft)\s+(a|an|the)?\s*(clear\s+)?(project|job)?\s*(scope|brief|post|description)?\s*(for|to|about|:|-)?\s*/i, '')
    .replace(/^(a|an|the)\s+/i, '')
    .split(/\.(?:\s|$)|\n|,?\s+with a budget|,?\s+budget|\s+for ₹|\s+for rs\.?|\s+under\s/i)[0]
    .trim();
  if (title.length < 4) title = 'New project';
  title = title.charAt(0).toUpperCase() + title.slice(1);
  if (title.length > 80) title = `${title.slice(0, 77).trim()}…`;

  const hourly = /\b(per hour|\/hr|\/hour|hourly)\b/.test(q);
  let budget = null;
  const money = q.match(/(?:₹|rs\.?|inr|budget(?: of| is)?|for|under|around)\s*([\d,]+(?:\.\d+)?)\s*(k|l|lakh|lakhs)?/i);
  if (money) {
    budget = parseFloat(money[1].replace(/,/g, ''));
    const unit = (money[2] || '').toLowerCase();
    if (unit === 'k') budget *= 1000;
    if (unit.startsWith('l')) budget *= 100000;
  }

  const category = (CATEGORY_HINTS.find(([, re]) => re.test(q)) || ['Full-Stack Web'])[0];
  const skills = KNOWN_SKILLS.filter((sk) => {
    const esc = sk.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z])${esc}([^a-z]|$)`).test(q);
  }).slice(0, 8);
  const experienceLevel = /\b(expert|senior|advanced)\b/.test(q) ? 'Expert' : /\b(beginner|junior|entry)\b/.test(q) ? 'Beginner' : 'Intermediate';
  const estimatedDuration = /\b(6\+? months|year)\b/.test(q)
    ? '6+ months'
    : /\b(3|4|5) ?(to|-) ?6 months\b/.test(q)
    ? '3 to 6 months'
    : /\b(week|weeks|days|urgent|asap)\b/.test(q)
    ? 'Less than 1 month'
    : '1 to 3 months';

  return {
    title,
    description: raw,
    category,
    budgetType: hourly ? 'hourly' : 'fixed',
    budget: budget || '',
    skills,
    experienceLevel,
    estimatedDuration,
  };
}

async function aiProjectDraft(message, geminiKey) {
  const base = heuristicProjectDraft(message);
  if (!geminiKey || geminiKey.length < 10) return base;
  const instruction = `Turn the client's request into a job post for a freelance marketplace. Reply with JSON only:
{"title": string (max 80 chars, specific), "description": string (120-250 words: goal, scope, deliverables, requirements; plain text with short paragraphs, no markdown headings), "category": one of ${JSON.stringify(PROJECT_CATEGORIES)}, "budgetType": "fixed" or "hourly", "budget": number in INR or null if not stated, "skills": array of 3-8 short skill names, "experienceLevel": one of ${JSON.stringify(EXPERIENCE_LEVELS_AI)}, "estimatedDuration": one of ${JSON.stringify(DURATIONS_AI)}}
Use only what the client said plus reasonable professional detail. Never invent a budget.
Client request: ${message}`;
  for (const modelName of ['gemini-flash-lite-latest', 'gemini-flash-latest']) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: instruction }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        }
      );
      if (!resp.ok) continue;
      const json = await resp.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) continue;
      const d = JSON.parse(text);
      return {
        title: String(d.title || base.title).slice(0, 120),
        description: String(d.description || base.description),
        category: PROJECT_CATEGORIES.includes(d.category) ? d.category : base.category,
        budgetType: d.budgetType === 'hourly' ? 'hourly' : 'fixed',
        budget: Number(d.budget) > 0 ? Number(d.budget) : base.budget,
        skills: Array.isArray(d.skills) && d.skills.length ? d.skills.map(String).slice(0, 8) : base.skills,
        experienceLevel: EXPERIENCE_LEVELS_AI.includes(d.experienceLevel) ? d.experienceLevel : base.experienceLevel,
        estimatedDuration: DURATIONS_AI.includes(d.estimatedDuration) ? d.estimatedDuration : base.estimatedDuration,
      };
    } catch (err) {
      console.error(`Gemini project draft (${modelName}):`, err?.message);
    }
  }
  return base;
}

function matchProjectIdsForPrompt(q, projects) {
  const stop = new Set(['project', 'projects', 'proposal', 'proposals', 'shortlist', 'contract', 'contracts', 'show', 'review', 'for', 'the', 'my', 'and', 'pay', 'payment', 'payments', 'complete', 'all', 'pending', 'approve', 'sign', 'milestone', 'milestones', 'candidates', 'applicants', 'please', 'can', 'you', 'me', 'help', 'with', 'on', 'of', 'to', 'mark', 'as', 'done', 'close', 'finish']);
  const words = q.split(/\W+/).filter((w) => w.length > 2 && !stop.has(w));
  if (!words.length) return [];
  return projects
    .filter((p) => words.some((w) => String(p.title || '').toLowerCase().includes(w)))
    .map((p) => p.id);
}

async function buildClientActionReply({ intent, message, userId, userName, geminiKey }) {
  const q = message.toLowerCase();
  const name = userName && userName !== 'there' ? userName.split(' ')[0] : '';
  if (intent === 'create_project') {
    const draft = await aiProjectDraft(message, geminiKey);
    return {
      reply: `Here's a draft job post${name ? `, ${name}` : ''}. Review the details, adjust anything you like, then click **Post project** to publish it.`,
      action: { type: 'create_project', draft },
    };
  }

  const ws = await fetchClientWorkspaceFromDb(userId).catch(() => null);
  const projects = ws?.projects || [];
  const projectIds = matchProjectIdsForPrompt(q, projects);
  const inScope = (pid) => !projectIds.length || projectIds.includes(pid);
  const scopeNote = projectIds.length
    ? ` for **${projects.filter((p) => projectIds.includes(p.id)).map((p) => p.title).join('**, **')}**`
    : '';

  if (intent === 'proposals') {
    const open = (ws?.proposals || []).filter(
      (p) => inScope(p.projectId) && ['pending', 'shortlisted'].includes(String(p.rawStatus || p.status).toLowerCase())
    );
    const shortlisted = open.filter((p) => p.isShortlisted).length;
    return {
      reply: open.length
        ? `You have **${open.length} proposal${open.length === 1 ? '' : 's'}** awaiting a decision${scopeNote}${shortlisted ? ` (${shortlisted} shortlisted)` : ''}. Star the ones you like to shortlist them, or open a project to send an offer.`
        : `There are no proposals waiting for review${scopeNote} right now.`,
      action: { type: 'proposals', projectIds },
    };
  }

  if (intent === 'contracts') {
    const pending = (ws?.contracts || []).filter((c) => inScope(c.projectId) && c.status === 'pending_acceptance');
    return {
      reply: pending.length
        ? `**${pending.length} contract${pending.length === 1 ? '' : 's'}** ${pending.length === 1 ? 'is' : 'are'} waiting for signature${scopeNote}. Open one to review the terms and sign.`
        : `No contracts are waiting for your signature${scopeNote}.`,
      action: { type: 'contracts', projectIds },
    };
  }

  if (intent === 'payments') {
    const activeIds = new Set((ws?.contracts || []).filter((c) => c.status === 'active').map((c) => c.id));
    const ms = (ws?.milestones || []).filter((m) => activeIds.has(m.contractId) && inScope(m.projectId));
    const toReview = ms.filter((m) => m.status === 'submitted').length;
    const toPay = ms.filter(
      (m) => ['approved', 'completed'].includes(m.status) && !['confirmed', 'pending_confirmation'].includes(m.paymentStatus)
    ).length;
    return {
      reply:
        toReview || toPay
          ? `Here's what needs your attention${scopeNote}: **${toReview}** submission${toReview === 1 ? '' : 's'} to review and **${toPay}** milestone${toPay === 1 ? '' : 's'} ready to pay.`
          : `Nothing is waiting for review or payment${scopeNote} right now.`,
      action: { type: 'payments', projectIds },
    };
  }

  if (intent === 'complete') {
    const active = (ws?.contracts || []).filter((c) => inScope(c.projectId) && c.status === 'active');
    return {
      reply: active.length
        ? `Here are your active projects${scopeNote}. A project can be completed once all its milestones are paid.`
        : `You have no active projects to complete${scopeNote}.`,
      action: { type: 'complete', projectIds },
    };
  }
  return null;
}

// ─── Profile ↔ project matching (freelancer "jobs matching my skills") ────────
const MATCH_GENERIC = new Set([
  'development', 'developer', 'develop', 'design', 'designer', 'services', 'service', 'management', 'manager',
  'engineer', 'engineering', 'expert', 'specialist', 'and', 'the', 'of', 'for', 'with', 'freelance', 'freelancer',
  'senior', 'junior', 'lead', 'consultant', 'consulting', 'professional', 'work', 'project', 'projects',
]);
const matchNorm = (v) => String(v || '').toLowerCase().replace(/[\/&+|,_.()-]+/g, ' ').replace(/[^a-z0-9#\s]/g, '').replace(/\s+/g, ' ').trim();
const matchWords = (v) => matchNorm(v).split(' ').filter((w) => w.length >= 2);

export function rankProjectsForProfile(projects, profile) {
  const skills = toSkillList(profile?.skills);
  const services = String(profile?.services_offered || '').split(',').map((v) => v.trim()).filter(Boolean);
  const titleWords = matchWords(profile?.title).filter((w) => !MATCH_GENERIC.has(w));
  if (!skills.length && !services.length && !titleWords.length) return { hasProfile: false, ranked: [] };

  const ranked = (projects || []).map((p) => {
    const projectSkills = (p.skills || []).map(matchNorm);
    const text = ` ${matchNorm([p.title, p.category, (p.skills || []).join(' '), p.description].join(' '))} `;
    const headline = new Set(matchWords([p.title, p.category, (p.skills || []).join(' ')].join(' ')));
    let score = 0;
    const matched = [];

    for (const sk of skills) {
      const n = matchNorm(sk);
      if (!n) continue;
      if (projectSkills.includes(n)) {
        score += 4;
        matched.push(sk);
      } else if (n.length >= 3 && text.includes(` ${n} `)) {
        score += 2;
        matched.push(sk);
      }
    }
    for (const sv of services) {
      const core = matchWords(sv).filter((w) => !MATCH_GENERIC.has(w));
      if (!core.length) continue;
      const hits = core.filter((w) => headline.has(w)).length;
      if (hits && hits / core.length >= 0.5) {
        score += 3;
        matched.push(sv);
      }
    }
    const titleHits = titleWords.filter((w) => headline.has(w)).length;
    score += Math.min(titleHits, 2);

    return { project: p, score, matched: [...new Set(matched)] };
  });

  ranked.sort((a, b) => b.score - a.score);
  return { hasProfile: true, ranked, skills, services };
}

const MATCH_MIN_SCORE = 3;

export async function generateAiChatReplyInDb({ userId, userName, userRole = 'freelancer', message, conversationId = null }) {
  const db = getDbPool();
  const trimmed = (message || '').trim();
  const convId = userId ? await resolveAiConversationId(userId, conversationId) : null;

  if (convId) {
    await db.query(
      `INSERT INTO ai_messages (conversation_id, role, content, created_at) VALUES ($1, 'user', $2, NOW())`,
      [convId, trimmed]
    );
  }

  if (String(userRole || '').toLowerCase() === 'client' && userId) {
    const intent = detectClientIntent(trimmed.toLowerCase());
    if (intent) {
      const built = await buildClientActionReply({
        intent,
        message: trimmed,
        userId,
        userName,
        geminiKey: readLocalGeminiKey(),
      }).catch((err) => {
        console.error('Client AI action failed:', err?.message);
        return null;
      });
      if (built) {
        let saved = null;
        if (convId) {
          const ins = await db.query(
            `INSERT INTO ai_messages (conversation_id, role, content, created_at)
             VALUES ($1, 'assistant', $2, NOW())
             RETURNING id, created_at`,
            [convId, `${built.reply}\n<!--client-action:${JSON.stringify(built.action)}-->`]
          );
          saved = ins.rows[0];
        }
        return {
          id: saved?.id || Date.now(),
          conversationId: convId,
          role: 'assistant',
          content: built.reply,
          clientAction: built.action,
          createdAt: saved?.created_at ? new Date(saved.created_at).toISOString() : new Date().toISOString(),
          suggestedProjects: [],
        };
      }
    }
  }

  // Gather live DB context (confidentiality strictly respected by fetchProjectsFromDb!)
  const [projects, notifications, freelancers, appliedProposals, profileRes] = await Promise.all([
    fetchProjectsFromDb(userRole === 'freelancer' && userId ? { freelancerId: userId } : {}).catch(() => []),
    userId ? fetchNotificationsFromDb(userId).catch(() => []) : Promise.resolve([]),
    userRole === 'client' ? fetchFreelancersFromDb().catch(() => []) : Promise.resolve([]),
    userId && userRole !== 'client' ? fetchProposalsFromDb(userId).catch(() => []) : Promise.resolve([]),
    userId
      ? db.query(`SELECT title, skills, services_offered, hourly_rate, location FROM profiles WHERE user_id = $1 LIMIT 1`, [parseInt(userId)]).catch(() => ({ rows: [] }))
      : Promise.resolve({ rows: [] }),
  ]);

  const profile = profileRes?.rows?.[0] || null;
  let replyText = null;
  let suggestedProjects = [];

  // "Jobs matching my skills": only projects that actually match the freelancer's profile.
  const lowerPrompt = trimmed.toLowerCase();
  const wantsMatch =
    String(userRole || '').toLowerCase() !== 'client' &&
    /\b(match|matches|matching|matched|my skills?|my profile|my services|recommend|recommended|suit|suited|suitable|best|for me|relevant|fit)\b/.test(lowerPrompt);
  let matchedProjects = null;
  let matchInfo = null;
  if (wantsMatch) {
    matchInfo = rankProjectsForProfile(projects, profile);
    matchedProjects = matchInfo.ranked.filter((r) => r.score >= MATCH_MIN_SCORE);
    if (!matchInfo.hasProfile) {
      replyText = `I can't match jobs yet because your profile has no skills or services, ${userName || 'there'}. Add them in **Profile → Skills & Services** and ask me again, or ask me to "show all open jobs".`;
    } else if (matchedProjects.length === 0) {
      const what = [...(matchInfo.skills || []), ...(matchInfo.services || [])].slice(0, 6).join(', ');
      replyText = `No open jobs match your skills${what ? ` (${what})` : ''} right now. I'll have more as clients post new work. You can also ask me to "show all open jobs" to browse everything.`;
    }
  }
  const projectsForAi = matchedProjects ? matchedProjects.map((r) => r.project) : projects;

  const geminiKey = readLocalGeminiKey();
  if (!replyText && geminiKey && geminiKey.length > 10) {
    for (const modelName of ['gemini-flash-lite-latest', 'gemini-flash-latest']) {
      try {
        const compactProjects = projectsForAi.slice(0, 10).map(p => ({
          id: p.id,
          title: p.title,
          ...(matchedProjects
            ? { matchesYourProfileOn: (matchedProjects.find((r) => r.project.id === p.id)?.matched || []).join(', ') }
            : {}),
          budget: formatBudgetShort(p),
          experienceLevel: p.experienceLevel,
          duration: p.estimatedDuration,
          skills: p.skills,
          client: p.client?.companyVisibility === 'public' ? p.client.companyName : p.client?.displayName,
          clientType: p.client?.companyVisibility,
        }));
        const compactApplied = appliedProposals.map(a => ({
          id: a.projectId,
          title: a.projectTitle,
          bid: `₹${a.bidAmount}`,
          status: a.status,
          client: a.clientName,
        }));
        const systemContext = `You are Freelance Marketplace AI Assistant helping ${userName || 'a user'} (role: ${userRole}). Answer concisely using ONLY this real database context. Never invent companies, ratings, or jobs. Note: the UI renders interactive proposal buttons directly below your reply whenever open projects are relevant.\nOpen unapplied projects: ${JSON.stringify(compactProjects)}\nJobs this user ALREADY applied to: ${JSON.stringify(compactApplied)}\nUnread notifications: ${notifications.filter(n => !n.isRead).length}${
          matchedProjects
            ? `\nIMPORTANT: The open projects above are ALREADY filtered to the ones that match this freelancer's profile (skills: ${(matchInfo.skills || []).join(', ') || 'none'}; services: ${(matchInfo.services || []).join(', ') || 'none'}; title: ${profile?.title || 'none'}), best match first. List only these, and for each say briefly which of their skills or services it matches (see matchesYourProfileOn). Do not mention any other projects.`
            : ''
        }`;

        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: `${systemContext}\n\nUser: ${trimmed}` }] }],
            }),
          }
        );
        if (resp.ok) {
          const json = await resp.json();
          const candidateText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (candidateText) {
            replyText = candidateText.trim();
            break;
          }
        }
      } catch (err) {
        console.error(`Gemini API (${modelName}) fallback:`, err?.message);
      }
    }
  }

  if (!replyText && matchedProjects) {
    const lines = matchedProjects
      .slice(0, 6)
      .map((r) => `• **${r.project.title}** — ${formatBudgetShort(r.project)} · matches ${r.matched.slice(0, 3).join(', ') || 'your profile'}`)
      .join('\n');
    replyText = `I found **${matchedProjects.length} open job${matchedProjects.length === 1 ? '' : 's'}** matching your skills and services:\n\n${lines}\n\nTap a project below to view it or send a proposal.`;
  }

  if (matchedProjects) {
    suggestedProjects = matchedProjects.slice(0, 6).map((r) => r.project);
  } else if (!replyText) {
    const smart = buildSmartMarketplaceReply({
      prompt: trimmed,
      userName,
      userRole,
      profile,
      projects,
      notifications,
      freelancers,
      appliedProposals,
    });
    replyText = smart.reply;
    suggestedProjects = smart.suggestedProjects;
  } else {
    const lower = trimmed.toLowerCase();
    if (lower.includes('applied') || lower.includes('my proposals') || lower.includes('my applications')) {
      suggestedProjects = appliedProposals.map(a => ({
        id: a.projectId,
        title: a.projectTitle,
        budget: a.bidAmount,
        budgetType: (a.type || '').toLowerCase() === 'hourly' ? 'hourly' : 'fixed',
        client: { companyVisibility: 'public', companyName: a.clientName, displayName: a.clientName },
        alreadyApplied: true,
      }));
    } else if (
      lower.includes('project') ||
      lower.includes('job') ||
      lower.includes('apply') ||
      lower.includes('proposal') ||
      lower.includes('fixed') ||
      lower.includes('hourly') ||
      lower.includes('recommend')
    ) {
      suggestedProjects = matchProjectsForPrompt(trimmed, projects, profile);
    }
  }

  let savedAssistant = null;
  if (convId) {
    const ins = await db.query(
      `INSERT INTO ai_messages (conversation_id, role, content, created_at)
       VALUES ($1, 'assistant', $2, NOW())
       RETURNING id, role, content, created_at`,
      [convId, replyText]
    );
    savedAssistant = ins.rows[0];
  }

  return {
    id: savedAssistant?.id || Date.now(),
    conversationId: convId,
    role: 'assistant',
    content: replyText,
    createdAt: savedAssistant?.created_at
      ? new Date(savedAssistant.created_at).toISOString()
      : new Date().toISOString(),
    suggestedProjects: suggestedProjects.map(p => ({
      id: p.id,
      title: p.title,
      budget: p.budget,
      budgetType: p.budgetType,
      budgetText: formatBudgetShort(p),
      experienceLevel: p.experienceLevel,
      estimatedDuration: p.estimatedDuration,
      skills: p.skills || [],
      alreadyApplied: Boolean(p.alreadyApplied),
      clientLabel:
        p.client?.companyVisibility === 'public' && p.client?.companyName
          ? p.client.companyName
          : p.client?.displayName || 'Client',
    })),
  };
}

export async function updateUserSettingsInDb(userId, payload = {}) {
  const db = getDbPool();
  const uid = parseInt(userId);
  if (isNaN(uid)) throw new Error('Invalid user ID');

  if (payload.name && payload.name.trim()) {
    await db.query(`UPDATE users SET name = $1, updated_at = NOW() WHERE id = $2`, [
      payload.name.trim(),
      uid,
    ]);
  }

  // Ensure profile exists
  const existing = await db.query(`SELECT id FROM profiles WHERE user_id = $1 LIMIT 1`, [uid]);
  if (existing.rows.length === 0) {
    await db.query(`INSERT INTO profiles (user_id) VALUES ($1)`, [uid]);
  }

  const allowedFields = {
    title: payload.title,
    bio: payload.bio,
    location: payload.location,
    hourly_rate: payload.hourly_rate !== undefined && payload.hourly_rate !== '' ? parseFloat(payload.hourly_rate) : undefined,
    experience_years: payload.experience_years !== undefined && payload.experience_years !== '' ? parseInt(payload.experience_years, 10) : undefined,
    availability: payload.availability,
    expected_hours: payload.expected_hours,
    portfolio_url: payload.portfolio_url,
    portfolio_label: payload.portfolio_label === undefined ? undefined : String(payload.portfolio_label || '').trim().slice(0, 60),
    github_url: payload.github_url,
    linkedin_url: payload.linkedin_url,
    skills: Array.isArray(payload.skills) ? payload.skills : undefined,
    client_type: payload.client_type,
    company_name: payload.client_type === 'Individual' ? null : payload.company_name,
    is_company_public: typeof payload.is_company_public === 'boolean' ? payload.is_company_public : undefined,
    industry: payload.industry,
    website: payload.website,
    company_description: payload.company_description,
    communication_pref: payload.communication_pref,
    services_offered: Array.isArray(payload.services_offered)
      ? payload.services_offered.map((s) => String(s).trim()).filter(Boolean).slice(0, 20).join(', ')
      : payload.services_offered,
  };

  // Profile images: only images this user uploaded through the signed upload.
  for (const [col, kind] of [['profile_image', 'avatar'], ['banner_image', 'banner']]) {
    const val = payload[col];
    if (val === undefined) continue;
    if (val && !isOwnProfileMediaUrl(uid, val, kind)) {
      const err = new Error('That image could not be verified. Please upload it again.');
      err.status = 400;
      throw err;
    }
    allowedFields[col] = val || null;
  }

  // Showcase sections stored as JSONB
  const jsonFields = {};
  if (payload.work_experience !== undefined) jsonFields.work_experience = sanitizeWorkExperience(payload.work_experience);
  if (payload.past_projects !== undefined) jsonFields.past_projects = sanitizePastProjects(payload.past_projects, uid);

  const sets = [];
  const params = [];
  for (const [col, val] of Object.entries(allowedFields)) {
    if (val !== undefined) {
      params.push(val === '' ? null : val);
      sets.push(`${col} = $${params.length}`);
    }
  }
  for (const [col, val] of Object.entries(jsonFields)) {
    params.push(JSON.stringify(val));
    sets.push(`${col} = $${params.length}::jsonb`);
  }

  if (sets.length > 0) {
    params.push(uid);
    try {
      await db.query(`UPDATE profiles SET ${sets.join(', ')} WHERE user_id = $${params.length}`, params);
    } catch (err) {
      // 42703 = undefined column: the profile showcase migration has not run yet.
      if (err?.code === '42703') {
        const e = new Error('This profile section needs a database update before it can be saved.');
        e.status = 503;
        throw e;
      }
      throw err;
    }
  }

  return { success: true, message: 'Settings saved' };
}

export async function createProjectInDb(payload = {}) {
  const db = getDbPool();
  const clientId = parseInt(payload.client_id);
  if (isNaN(clientId)) throw new Error('Valid client_id is required');
  if (!payload.title?.trim()) throw new Error('Project title is required');
  if (!payload.description?.trim()) throw new Error('Project description is required');

  const budgetType = payload.budget_type === 'hourly' ? 'hourly' : 'fixed';
  const hourlyMin = payload.hourly_min != null && payload.hourly_min !== '' ? parseFloat(payload.hourly_min) : null;
  const hourlyMax = payload.hourly_max != null && payload.hourly_max !== '' ? parseFloat(payload.hourly_max) : null;
  let budget = payload.budget != null && payload.budget !== '' ? parseFloat(payload.budget) : 0;
  if (budgetType === 'hourly' && (!budget || isNaN(budget))) {
    budget = hourlyMax || hourlyMin || 50;
  }
  if (!budget || isNaN(budget)) throw new Error('Valid project budget is required');

  const skills = Array.isArray(payload.skills)
    ? payload.skills.map(s => String(s).trim()).filter(Boolean)
    : typeof payload.skills === 'string'
    ? payload.skills.split(',').map(s => s.trim()).filter(Boolean)
    : [];
  const skillKeys = new Set(skills.map(s => s.toLowerCase()));
  const mandatorySkills = toSkillList(payload.mandatory_skills).filter(s => skillKeys.has(s.toLowerCase()));

  const baseValues = [
    clientId,
    payload.title.trim(),
    payload.description.trim(),
    payload.category || 'Full-Stack Web',
    budget,
    budgetType,
    hourlyMin,
    hourlyMax,
    payload.experience_level || 'Intermediate',
    payload.estimated_duration || '1 to 3 months',
    skills,
    Boolean(payload.is_company_confidential),
    payload.deadline || null,
  ];
  const insertSql = (withMandatory) => `INSERT INTO projects (
       client_id, title, description, category, budget, budget_type,
       hourly_min, hourly_max, experience_level, estimated_duration,
       skills, is_company_confidential, deadline,${withMandatory ? ' mandatory_skills,' : ''} status, created_at, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,${withMandatory ? ' $14,' : ''} 'open', NOW(), NOW())
     RETURNING id`;

  let ins;
  try {
    ins = await db.query(insertSql(true), [...baseValues, mandatorySkills]);
  } catch (err) {
    // 42703 = undefined column: the mandatory skills migration has not run yet.
    if (err?.code !== '42703') throw err;
    if (mandatorySkills.length) {
      const e = new Error('Mandatory skills are not available yet: the database migration has not been run');
      e.status = 503;
      throw e;
    }
    ins = await db.query(insertSql(false), baseValues);
  }

  return fetchProjectByIdFromDb(ins.rows[0].id);
}

export async function updateProjectStatusInDb(projectId, clientId, status) {
  const db = getDbPool();
  const pid = parseInt(projectId);
  const cid = parseInt(clientId);
  const allowed = ['open', 'in_progress', 'completed', 'cancelled'];
  if (isNaN(pid) || isNaN(cid)) throw new Error('Invalid project or client ID');
  if (!allowed.includes(status)) throw new Error('Invalid project status');

  const upd = await db.query(
    `UPDATE projects SET status = $1, updated_at = NOW() WHERE id = $2 AND client_id = $3 RETURNING id`,
    [status, pid, cid]
  );
  if (!upd.rows.length) throw new Error('Project not found or unauthorized');
  return fetchProjectByIdFromDb(pid);
}

export async function fetchClientWorkspaceFromDb(clientId) {
  const db = getDbPool();
  const cid = parseInt(clientId);
  if (isNaN(cid)) throw new Error('Valid client ID is required');

  const [
    userRes,
    projects,
    proposalsRes,
    contractsRes,
    milestonesRes,
    paymentsRes,
  ] = await Promise.all([
    db.query(
      `SELECT u.id, u.name, u.email, u.role, u.is_verified, u.email_verified_at, u.created_at,
              pr.profile_image, pr.location, pr.country, pr.client_type, pr.company_name,
              pr.is_company_public, pr.industry, pr.company_size, pr.website,
              pr.company_description, pr.communication_pref
       FROM users u
       LEFT JOIN profiles pr ON pr.user_id = u.id
       WHERE u.id = $1 LIMIT 1`,
      [cid]
    ),
    fetchProjectsFromDb({ clientId: cid, includeAllStatuses: true }),
    db.query(
      `SELECT prop.id, prop.freelancer_id, prop.project_id, prop.cover_letter,
              prop.proposed_price, prop.estimated_delivery, prop.status,
              COALESCE(prop.is_shortlisted, false) as is_shortlisted, prop.created_at,
              p.title as project_title, p.budget as project_budget, p.budget_type as project_budget_type,
              p.category as project_category, p.status as project_status,
              u.name as freelancer_name, u.email as freelancer_email, u.is_verified as freelancer_verified,
              pr.title as freelancer_title, pr.profile_image as freelancer_avatar,
              pr.hourly_rate as freelancer_hourly_rate, pr.skills as freelancer_skills,
              pr.location as freelancer_location, pr.experience_years as freelancer_experience_years,
              pr.availability as freelancer_availability, pr.bio as freelancer_bio,
              pr.portfolio_url as freelancer_portfolio_url, pr.github_url as freelancer_github_url,
              pr.linkedin_url as freelancer_linkedin_url,
              (SELECT ROUND(AVG(rv.rating)::numeric, 1) FROM reviews rv WHERE rv.reviewee_id = u.id) as freelancer_rating,
              (SELECT COUNT(*) FROM reviews rv WHERE rv.reviewee_id = u.id) as freelancer_review_count,
              (SELECT COUNT(*) FROM contracts ct WHERE ct.freelancer_id = u.id AND ct.status IN ('active', 'completed')) as freelancer_projects_count
       FROM proposals prop
       JOIN projects p ON prop.project_id = p.id
       JOIN users u ON prop.freelancer_id = u.id
       LEFT JOIN profiles pr ON pr.user_id = u.id
       WHERE p.client_id = $1
       ORDER BY prop.created_at DESC, prop.id DESC`,
      [cid]
    ),
    db.query(
      `SELECT c.id, c.client_id, c.freelancer_id, c.project_id, c.proposal_id,
              c.status, c.agreed_price, c.currency, c.latest_version_number, c.start_date, c.expected_completion_date,
              p.title as project_title, p.category as project_category, p.budget as project_budget,
              prop.proposed_price, prop.estimated_delivery,
              u.name as freelancer_name, u.email as freelancer_email,
              pr.title as freelancer_title, pr.profile_image as freelancer_avatar,
              (SELECT COUNT(*) FROM milestones m WHERE m.contract_id = c.id) as milestone_count,
              (SELECT COUNT(*) FROM milestones m WHERE m.contract_id = c.id AND (m.status = 'paid' OR m.payment_status = 'confirmed')) as paid_milestone_count,
              (SELECT COALESCE(SUM(m.amount), 0) FROM milestones m WHERE m.contract_id = c.id) as total_contract_value,
              (SELECT COALESCE(SUM(m.amount), 0) FROM milestones m WHERE m.contract_id = c.id AND (m.status = 'paid' OR m.payment_status = 'confirmed')) as paid_value,
              rv.id as review_id, rv.rating as review_rating, rv.comment as review_comment, rv.created_at as review_created_at
       FROM contracts c
       JOIN projects p ON c.project_id = p.id
       JOIN users u ON c.freelancer_id = u.id
       LEFT JOIN profiles pr ON pr.user_id = u.id
       LEFT JOIN proposals prop ON c.proposal_id = prop.id
       LEFT JOIN LATERAL (
         SELECT id, rating, comment, created_at
         FROM reviews
         WHERE contract_id = c.id AND reviewer_id = c.client_id
         ORDER BY created_at DESC, id DESC LIMIT 1
       ) rv ON true
       WHERE c.client_id = $1
       ORDER BY c.start_date DESC, c.id DESC`,
      [cid]
    ),
    db.query(
      `SELECT m.id, m.contract_id, m.title, m.description, m.amount,
              m.deadline, m.status, m.payment_status, m.submitted_at, m.approved_at,
              p.id as project_id, p.title as project_title,
              u.id as freelancer_id, u.name as freelancer_name, pr.profile_image as freelancer_avatar
       FROM milestones m
       JOIN contracts c ON m.contract_id = c.id
       JOIN projects p ON c.project_id = p.id
       JOIN users u ON c.freelancer_id = u.id
       LEFT JOIN profiles pr ON pr.user_id = u.id
       WHERE c.client_id = $1
       ORDER BY m.id DESC`,
      [cid]
    ),
    db.query(
      `SELECT pay.id, pay.contract_id, pay.milestone_id, pay.amount, pay.currency,
              pay.provider, pay.provider_tx_id, pay.status, pay.created_at,
              m.title as milestone_title,
              p.id as project_id, p.title as project_title,
              u.id as freelancer_id, u.name as freelancer_name, pr.profile_image as freelancer_avatar
       FROM payments pay
       JOIN contracts c ON pay.contract_id = c.id
       LEFT JOIN milestones m ON pay.milestone_id = m.id
       JOIN projects p ON c.project_id = p.id
       JOIN users u ON c.freelancer_id = u.id
       LEFT JOIN profiles pr ON pr.user_id = u.id
       WHERE c.client_id = $1
       ORDER BY pay.created_at DESC, pay.id DESC`,
      [cid]
    ),
  ]);

  const u = userRes.rows[0] || {};

  const proposals = proposalsRes.rows.map(r => {
    let skills = [];
    if (Array.isArray(r.freelancer_skills)) skills = r.freelancer_skills.filter(Boolean);
    else if (typeof r.freelancer_skills === 'string') {
      skills = r.freelancer_skills.replace(/[{}"']/g, '').split(',').map(s => s.trim()).filter(Boolean);
    }
    return {
      id: r.id,
      projectId: r.project_id,
      projectTitle: r.project_title,
      projectBudget: Number(r.project_budget || 0),
      projectBudgetType: r.project_budget_type || 'fixed',
      projectCategory: r.project_category || 'General',
      projectStatus: r.project_status || 'open',
      freelancerId: r.freelancer_id,
      freelancerName: r.freelancer_name || 'Freelancer',
      freelancerEmail: r.freelancer_email || '',
      freelancerVerified: Boolean(r.freelancer_verified),
      freelancerTitle: r.freelancer_title || 'Independent Specialist',
      freelancerAvatar: r.freelancer_avatar || null,
      freelancerHourlyRate: r.freelancer_hourly_rate != null ? Number(r.freelancer_hourly_rate) : null,
      freelancerLocation: r.freelancer_location || null,
      freelancerExperienceYears: r.freelancer_experience_years != null ? Number(r.freelancer_experience_years) : null,
      freelancerAvailability: r.freelancer_availability || null,
      freelancerBio: r.freelancer_bio || '',
      freelancerPortfolioUrl: r.freelancer_portfolio_url || null,
      freelancerGithubUrl: r.freelancer_github_url || null,
      freelancerLinkedinUrl: r.freelancer_linkedin_url || null,
      freelancerRating:
        Number(r.freelancer_review_count || 0) > 0 && r.freelancer_rating != null
          ? Number(Number(r.freelancer_rating).toFixed(1))
          : null,
      freelancerReviewCount: Number(r.freelancer_review_count || 0),
      freelancerProjectsCount: Number(r.freelancer_projects_count || 0),
      freelancerSkills: skills,
      coverLetter: r.cover_letter || '',
      proposedPrice: Number(r.proposed_price || 0),
      estimatedDelivery: r.estimated_delivery || '',
      status: r.status === 'shortlisted' ? 'pending' : (r.status || 'pending'),
      rawStatus: r.status || 'pending',
      isShortlisted: Boolean(r.is_shortlisted || r.status === 'shortlisted'),
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    };
  });

  const contracts = contractsRes.rows.map(r => ({
    id: r.id,
    clientId: r.client_id,
    freelancerId: r.freelancer_id,
    freelancerName: r.freelancer_name || 'Freelancer',
    freelancerEmail: r.freelancer_email || '',
    freelancerTitle: r.freelancer_title || 'Specialist',
    freelancerAvatar: r.freelancer_avatar || null,
    projectId: r.project_id,
    projectTitle: r.project_title,
    projectCategory: r.project_category || 'General',
    projectBudget: Number(r.project_budget || 0),
    proposalId: r.proposal_id,
    agreedAmount: Number(r.agreed_price || r.proposed_price || r.total_contract_value || r.project_budget || 0),
    currency: r.currency || 'INR',
    latestVersionNumber: Number(r.latest_version_number || 1),
    estimatedDelivery: r.estimated_delivery || null,
    status: r.status || 'active',
    milestoneCount: Number(r.milestone_count || 0),
    paidMilestoneCount: Number(r.paid_milestone_count || 0),
    paidValue: Number(r.paid_value || 0),
    startDate: r.start_date ? new Date(r.start_date).toISOString() : new Date().toISOString(),
    expectedCompletionDate: r.expected_completion_date ? new Date(r.expected_completion_date).toISOString() : null,
    clientReview: r.review_id
      ? {
          id: r.review_id,
          rating: Number(r.review_rating),
          comment: r.review_comment || '',
          createdAt: r.review_created_at ? new Date(r.review_created_at).toISOString() : null,
        }
      : null,
  }));

  const milestones = milestonesRes.rows.map(r => ({
    id: r.id,
    contractId: r.contract_id,
    projectId: r.project_id,
    projectTitle: r.project_title,
    freelancerId: r.freelancer_id,
    freelancerName: r.freelancer_name || 'Freelancer',
    freelancerAvatar: r.freelancer_avatar || null,
    title: r.title,
    description: r.description,
    amount: Number(r.amount || 0),
    deadline: r.deadline ? new Date(r.deadline).toISOString() : null,
    status: r.status || 'pending',
    paymentStatus: r.payment_status || (r.status === 'paid' ? 'confirmed' : 'unpaid'),
    submittedAt: r.submitted_at ? new Date(r.submitted_at).toISOString() : null,
    approvedAt: r.approved_at ? new Date(r.approved_at).toISOString() : null,
  }));

  const payments = paymentsRes.rows.map(r => ({
    id: r.id,
    contractId: r.contract_id,
    milestoneId: r.milestone_id,
    milestoneTitle: r.milestone_title || 'Contract Payment',
    projectId: r.project_id,
    projectTitle: r.project_title,
    freelancerId: r.freelancer_id,
    freelancerName: r.freelancer_name || 'Freelancer',
    freelancerAvatar: r.freelancer_avatar || null,
    amount: Number(r.amount || 0),
    currency: r.currency || 'INR',
    provider: r.provider || 'escrow',
    transactionId: r.provider_tx_id || `TX-${r.id}`,
    status: r.status || 'pending',
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
  }));

  const totalSpent = payments
    .filter(p => p.status === 'completed')
    .reduce((sum, p) => sum + p.amount, 0);

  const pendingEscrow = milestones
    .filter(m => m.status !== 'paid')
    .reduce((sum, m) => sum + m.amount, 0);

  return {
    profile: {
      id: u.id || cid,
      name: u.name || 'Client',
      email: u.email || '',
      isVerified: Boolean(u.is_verified || u.email_verified_at),
      avatar: u.profile_image || null,
      location: u.location || u.country || null,
      clientType: u.client_type || (u.company_name ? 'Company' : 'Individual'),
      companyName: u.company_name || null,
      isCompanyPublic: u.is_company_public !== false,
      industry: u.industry || null,
      companySize: u.company_size || null,
      website: u.website || null,
      companyDescription: u.company_description || null,
      communicationPref: u.communication_pref || null,
      memberSince: u.created_at ? new Date(u.created_at).toISOString() : null,
    },
    stats: {
      totalProjects: projects.length,
      openProjects: projects.filter(p => p.status === 'open').length,
      inProgressProjects: projects.filter(p => p.status === 'in_progress').length,
      completedProjects: projects.filter(p => p.status === 'completed').length,
      totalProposals: proposals.length,
      pendingProposals: proposals.filter(p => p.status === 'pending').length,
      activeContracts: contracts.filter(c => c.status === 'active').length,
      completedContracts: contracts.filter(c => c.status === 'completed').length,
      pendingMilestones: milestones.filter(m => m.status !== 'paid').length,
      totalSpent,
      pendingEscrow,
    },
    projects,
    proposals,
    contracts,
    milestones,
    payments,
  };
}

export async function respondToProposalInDb(proposalId, clientId, action) {
  const db = getDbPool();
  const propId = parseInt(proposalId);
  const cid = parseInt(clientId);
  if (isNaN(propId) || isNaN(cid)) throw new Error('Invalid proposal or client ID');
  if (!['accepted', 'rejected'].includes(action)) throw new Error('Invalid action');

  const check = await db.query(
    `SELECT prop.id, prop.freelancer_id, prop.project_id, prop.proposed_price,
            prop.estimated_delivery, prop.status, p.title as project_title, p.client_id
     FROM proposals prop
     JOIN projects p ON prop.project_id = p.id
     WHERE prop.id = $1 AND p.client_id = $2
     LIMIT 1`,
    [propId, cid]
  );
  if (!check.rows.length) throw new Error('Proposal not found or unauthorized');
  const row = check.rows[0];

  await db.query(`UPDATE proposals SET status = $1 WHERE id = $2`, [action, propId]);

  let contractId = null;
  if (action === 'accepted') {
    const existingContract = await db.query(
      `SELECT id FROM contracts WHERE proposal_id = $1 LIMIT 1`,
      [propId]
    );
    if (existingContract.rows.length) {
      contractId = existingContract.rows[0].id;
    } else {
      const insContract = await db.query(
        `INSERT INTO contracts (client_id, freelancer_id, project_id, proposal_id, status, start_date)
         VALUES ($1, $2, $3, $4, 'active', NOW())
         RETURNING id`,
        [cid, row.freelancer_id, row.project_id, propId]
      );
      contractId = insContract.rows[0].id;

      await db.query(
        `INSERT INTO milestones (contract_id, title, description, amount, status)
         VALUES ($1, $2, $3, $4, 'pending')`,
        [
          contractId,
          `Project Delivery — ${row.project_title}`,
          `Agreed scope (${row.estimated_delivery || 'Standard timeline'})`,
          Number(row.proposed_price || 0),
        ]
      );
    }

    await db.query(
      `UPDATE projects SET status = 'in_progress', updated_at = NOW() WHERE id = $1 AND status = 'open'`,
      [row.project_id]
    );

    await db.query(
      `INSERT INTO notifications (user_id, title, content, type, is_read, created_at)
       VALUES ($1, $2, $3, 'proposal', false, NOW())`,
      [
        row.freelancer_id,
        'Proposal Accepted!',
        `Your proposal for "${row.project_title}" was accepted and an active contract has been created.`,
      ]
    );
  } else {
    await db.query(
      `INSERT INTO notifications (user_id, title, content, type, is_read, created_at)
       VALUES ($1, $2, $3, 'proposal', false, NOW())`,
      [
        row.freelancer_id,
        'Proposal Update',
        `Your proposal for "${row.project_title}" was not selected for this engagement.`,
      ]
    );
  }

  return { success: true, status: action, contractId };
}

export async function toggleProposalShortlistInDb(proposalId, clientId, isShortlisted) {
  const db = getDbPool();
  const propId = parseInt(proposalId, 10);
  const cid = parseInt(clientId, 10);
  if (isNaN(propId) || isNaN(cid)) throw new Error('Invalid proposal or client ID');

  const check = await db.query(
    `SELECT prop.id, prop.freelancer_id, prop.project_id, prop.status,
            COALESCE(prop.is_shortlisted, false) as is_shortlisted,
            p.title as project_title
     FROM proposals prop
     JOIN projects p ON prop.project_id = p.id
     WHERE prop.id = $1 AND p.client_id = $2
     LIMIT 1`,
    [propId, cid]
  );
  if (!check.rows.length) throw new Error('Proposal not found or unauthorized');
  const row = check.rows[0];

  const wasShortlisted = Boolean(row.is_shortlisted);
  const nextVal = Boolean(isShortlisted);
  let nextStatus = row.status || 'pending';

  if (nextVal) {
    if (nextStatus === 'pending' || nextStatus === 'shortlisted') {
      nextStatus = 'shortlisted';
    }
    await db.query(
      `UPDATE proposals SET is_shortlisted = true, status = $1, shortlisted_at = COALESCE(shortlisted_at, NOW()) WHERE id = $2`,
      [nextStatus, propId]
    );
    if (!wasShortlisted) {
      await db.query(
        `INSERT INTO notifications (user_id, title, content, type, link_url, project_id, proposal_id, is_read, created_at)
         VALUES ($1, $2, $3, 'proposal_shortlisted', $4, $5, $6, false, NOW())`,
        [
          row.freelancer_id,
          'Proposal Shortlisted',
          `Your proposal for "${row.project_title}" has been shortlisted by the client. Please note: shortlisting opens pre-contract discussion and does not mean you have been hired yet.`,
          `/projects/${row.project_id}/discussion?proposal_id=${propId}`,
          row.project_id,
          propId,
        ]
      );
    }
  } else {
    if (nextStatus === 'shortlisted') {
      nextStatus = 'pending';
    }
    await db.query(
      `UPDATE proposals SET is_shortlisted = false, status = $1 WHERE id = $2`,
      [nextStatus, propId]
    );
  }

  return { success: true, id: propId, status: nextStatus, isShortlisted: nextVal };
}

export async function createMilestoneInDb({ contractId, clientId, title, description, amount, deadline }) {
  const db = getDbPool();
  const cId = parseInt(contractId);
  const uid = parseInt(clientId);
  const amt = parseFloat(amount);
  if (isNaN(cId) || isNaN(uid) || !title?.trim() || isNaN(amt) || amt <= 0) {
    throw new Error('Contract, title, and valid positive amount are required');
  }

  const check = await db.query(
    `SELECT id FROM contracts WHERE id = $1 AND client_id = $2 LIMIT 1`,
    [cId, uid]
  );
  if (!check.rows.length) throw new Error('Contract not found or unauthorized');

  const ins = await db.query(
    `INSERT INTO milestones (contract_id, title, description, amount, deadline, status)
     VALUES ($1, $2, $3, $4, $5, 'pending')
     RETURNING *`,
    [cId, title.trim(), (description || '').trim() || 'Deliverable milestone', amt, deadline || null]
  );
  return ins.rows[0];
}

export async function approveMilestoneInDb(milestoneId, clientId) {
  const db = getDbPool();
  const mid = parseInt(milestoneId);
  const cid = parseInt(clientId);
  if (isNaN(mid) || isNaN(cid)) throw new Error('Invalid milestone or client ID');

  const check = await db.query(
    `SELECT m.id, m.contract_id, m.title, m.amount, m.status,
            c.freelancer_id, p.title as project_title
     FROM milestones m
     JOIN contracts c ON m.contract_id = c.id
     JOIN projects p ON c.project_id = p.id
     WHERE m.id = $1 AND c.client_id = $2
     LIMIT 1`,
    [mid, cid]
  );
  if (!check.rows.length) throw new Error('Milestone not found or unauthorized');
  const row = check.rows[0];

  if (row.status === 'paid') {
    return { success: true, alreadyPaid: true };
  }

  await db.query(
    `UPDATE milestones SET status = 'paid', approved_at = NOW() WHERE id = $1`,
    [mid]
  );

  const txId = `ESCROW-${mid}-${Date.now().toString(36).toUpperCase()}`;
  const payRes = await db.query(
    `INSERT INTO payments (contract_id, milestone_id, amount, currency, provider, provider_tx_id, status, created_at)
     VALUES ($1, $2, $3, 'INR', 'escrow', $4, 'completed', NOW())
     RETURNING id, provider_tx_id, amount, status, created_at`,
    [row.contract_id, mid, Number(row.amount || 0), txId]
  );

  await db.query(
    `INSERT INTO notifications (user_id, title, content, type, is_read, created_at)
     VALUES ($1, $2, $3, 'payment', false, NOW())`,
    [
      row.freelancer_id,
      'Milestone Payment Released',
      `₹${Number(row.amount || 0).toLocaleString()} released for "${row.title}" (${row.project_title}).`,
    ]
  );

  return { success: true, payment: payRes.rows[0] };
}

function formatCheckoutResult(row) {
  return {
    success: true,
    contractId: row.contract_id,
    milestoneId: row.milestone_id,
    payment: {
      id: row.id,
      contractId: row.contract_id,
      milestoneId: row.milestone_id,
      amount: Number(row.amount || 0),
      currency: row.currency || 'INR',
      provider: row.provider,
      transactionId: row.provider_tx_id,
      status: row.status || 'completed',
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    },
  };
}

export async function processCheckoutPaymentInDb({
  clientId,
  projectId,
  proposalId = null,
  contractId = null,
  milestoneId = null,
  amount,
  title = '',
  description = '',
  paymentMethod = 'card',
  providerTxId = null,
  paymentReference = null,
  platformFee = null,
  freelancerAmount = null,
  splitStatus = null,
}) {
  const db = getDbPool();
  const cid = parseInt(clientId, 10);
  if (isNaN(cid) || cid <= 0) throw new Error('Valid client ID is required');

  const allowedMethods = ['card', 'upi', 'bank', 'escrow', 'razorpay', 'cashfree'];
  const rawMethod = String(paymentMethod || 'card').toLowerCase().trim();
  const provider = allowedMethods.includes(rawMethod) ? rawMethod : 'card';

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    // A gateway payment must be recorded only once, even if verification is retried
    if (providerTxId) {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [providerTxId]);
      const recorded = await client.query(
        `SELECT id, contract_id, milestone_id, amount, currency, provider, provider_tx_id, status, created_at
         FROM payments WHERE provider_tx_id = $1 LIMIT 1`,
        [providerTxId]
      );
      if (recorded.rows.length) {
        await client.query('COMMIT');
        return formatCheckoutResult(recorded.rows[0]);
      }
    }

    let targetContractId = contractId ? parseInt(contractId, 10) : null;
    let targetMilestoneId = milestoneId ? parseInt(milestoneId, 10) : null;
    let targetProjectId = projectId ? parseInt(projectId, 10) : null;
    let freelancerId = null;
    let projectTitle = 'Project';
    let newlyAcceptedProposalPrice = null;
    let createdNewContractFromProposal = false;

    if (targetContractId && !isNaN(targetContractId)) {
      const cRes = await client.query(
        `SELECT c.id, c.freelancer_id, c.project_id, p.title as project_title
         FROM contracts c
         JOIN projects p ON c.project_id = p.id
         WHERE c.id = $1 AND c.client_id = $2
         LIMIT 1`,
        [targetContractId, cid]
      );
      if (!cRes.rows.length) throw new Error('Contract not found or unauthorized');
      freelancerId = cRes.rows[0].freelancer_id;
      targetProjectId = cRes.rows[0].project_id;
      projectTitle = cRes.rows[0].project_title || 'Project';
    } else if (proposalId) {
      const propId = parseInt(proposalId, 10);
      if (isNaN(propId)) throw new Error('Invalid proposal ID');
      const pRes = await client.query(
        `SELECT prop.id, prop.freelancer_id, prop.project_id, prop.proposed_price,
                prop.estimated_delivery, p.title as project_title
         FROM proposals prop
         JOIN projects p ON prop.project_id = p.id
         WHERE prop.id = $1 AND p.client_id = $2
         LIMIT 1`,
        [propId, cid]
      );
      if (!pRes.rows.length) throw new Error('Proposal not found or unauthorized');
      const pRow = pRes.rows[0];
      freelancerId = pRow.freelancer_id;
      targetProjectId = pRow.project_id;
      projectTitle = pRow.project_title || 'Project';
      newlyAcceptedProposalPrice = Number(pRow.proposed_price || 0);

      await client.query(`UPDATE proposals SET status = 'accepted' WHERE id = $1`, [propId]);

      const existingContract = await client.query(
        `SELECT id FROM contracts WHERE proposal_id = $1 LIMIT 1`,
        [propId]
      );
      if (existingContract.rows.length) {
        targetContractId = existingContract.rows[0].id;
      } else {
        const insContract = await client.query(
          `INSERT INTO contracts (client_id, freelancer_id, project_id, proposal_id, status, start_date)
           VALUES ($1, $2, $3, $4, 'active', NOW())
           RETURNING id`,
          [cid, freelancerId, targetProjectId, propId]
        );
        targetContractId = insContract.rows[0].id;
        createdNewContractFromProposal = true;

        await client.query(
          `INSERT INTO notifications (user_id, title, content, type, is_read, created_at)
           VALUES ($1, $2, $3, 'proposal', false, NOW())`,
          [
            freelancerId,
            'Proposal Accepted!',
            `Your proposal for "${projectTitle}" was accepted and an active contract has been created.`,
          ]
        );
      }
    } else if (!targetMilestoneId) {
      throw new Error('Either a contract or proposal is required to process payment');
    }

    let payAmount = parseFloat(amount);
    let finalTitle = String(title || '').trim();

    if (targetMilestoneId && !isNaN(targetMilestoneId)) {
      const mRes = await client.query(
        `SELECT m.id, m.contract_id, m.title, m.amount, m.status,
                c.freelancer_id, c.project_id, p.title as project_title
         FROM milestones m
         JOIN contracts c ON m.contract_id = c.id
         JOIN projects p ON c.project_id = p.id
         WHERE m.id = $1 AND c.client_id = $2
         LIMIT 1`,
        [targetMilestoneId, cid]
      );
      if (!mRes.rows.length) throw new Error('Milestone not found or unauthorized');
      const mRow = mRes.rows[0];
      if (mRow.status === 'paid') throw new Error('This milestone has already been paid');

      targetContractId = mRow.contract_id;
      freelancerId = mRow.freelancer_id;
      targetProjectId = mRow.project_id;
      projectTitle = mRow.project_title || projectTitle;
      if (isNaN(payAmount) || payAmount <= 0) payAmount = Number(mRow.amount || 0);
      if (isNaN(payAmount) || payAmount <= 0) throw new Error('Valid payment amount is required');
      if (!finalTitle) finalTitle = mRow.title;

      await client.query(
        `UPDATE milestones SET status = 'paid', amount = $1, approved_at = NOW() WHERE id = $2`,
        [payAmount, targetMilestoneId]
      );
    } else {
      if (isNaN(payAmount) || payAmount <= 0) {
        payAmount = newlyAcceptedProposalPrice || 0;
      }
      if (!payAmount || payAmount <= 0) {
        throw new Error('Please enter a valid positive payment amount');
      }
      if (!finalTitle) {
        finalTitle = createdNewContractFromProposal
          ? `Contract Payment — ${projectTitle}`
          : `Project Payment — ${projectTitle}`;
      }
      const descText =
        String(description || '').trim() ||
        `Paid via ${provider.toUpperCase()} checkout for ${projectTitle}`;

      const msIns = await client.query(
        `INSERT INTO milestones (contract_id, title, description, amount, status, approved_at)
         VALUES ($1, $2, $3, $4, 'paid', NOW())
         RETURNING id`,
        [targetContractId, finalTitle, descText, payAmount]
      );
      targetMilestoneId = msIns.rows[0].id;

      // If hiring with a partial deposit below full bid, queue remaining balance milestone cleanly
      if (
        createdNewContractFromProposal &&
        newlyAcceptedProposalPrice > 0 &&
        payAmount < newlyAcceptedProposalPrice
      ) {
        const remaining = Number((newlyAcceptedProposalPrice - payAmount).toFixed(2));
        if (remaining > 0) {
          await client.query(
            `INSERT INTO milestones (contract_id, title, description, amount, status)
             VALUES ($1, $2, $3, $4, 'pending')`,
            [
              targetContractId,
              `Remaining Balance — ${projectTitle}`,
              'Remaining agreed contract balance due upon delivery',
              remaining,
            ]
          );
        }
      }
    }

    if (targetProjectId) {
      await client.query(
        `UPDATE projects SET status = 'in_progress', updated_at = NOW() WHERE id = $1 AND status = 'open'`,
        [targetProjectId]
      );
    }

    const txId = providerTxId || `PAY-${provider.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
    const payIns = await client.query(
      `INSERT INTO payments (contract_id, milestone_id, amount, currency, provider, provider_tx_id, status, created_at)
       VALUES ($1, $2, $3, 'INR', $4, $5, 'completed', NOW())
       RETURNING id, contract_id, milestone_id, amount, currency, provider, provider_tx_id, status, created_at`,
      [targetContractId, targetMilestoneId, payAmount, provider, txId]
    );

    // Platform fee / freelancer payout split (Cashfree). A savepoint keeps the payment
    // recorded even before the migration that adds these columns has run.
    if (platformFee != null || paymentReference) {
      await client.query('SAVEPOINT split_fields');
      try {
        await client.query(
          `UPDATE payments SET platform_fee = $1, freelancer_amount = $2, split_status = $3, payment_reference = $4 WHERE id = $5`,
          [platformFee, freelancerAmount, splitStatus, paymentReference, payIns.rows[0].id]
        );
        await client.query('RELEASE SAVEPOINT split_fields');
      } catch (err) {
        if (err?.code !== '42703') throw err;
        await client.query('ROLLBACK TO SAVEPOINT split_fields');
      }
    }

    if (freelancerId) {
      await client.query(
        `INSERT INTO notifications (user_id, title, content, type, is_read, created_at)
         VALUES ($1, $2, $3, 'payment', false, NOW())`,
        [
          freelancerId,
          'Payment Received',
          freelancerAmount != null
            ? `₹${payAmount.toLocaleString()} paid via ${provider.toUpperCase()} for "${finalTitle}" (${projectTitle}). After the ${Math.round((Number(platformFee) / payAmount) * 100)}% platform fee you receive ₹${Number(freelancerAmount).toLocaleString()}${splitStatus === 'pending_vendor' ? ' once you set up your payout account on the Earnings page' : ''}.`
            : `₹${payAmount.toLocaleString()} paid via ${provider.toUpperCase()} for "${finalTitle}" (${projectTitle}).`,
        ]
      );
    }

    await client.query('COMMIT');

    return formatCheckoutResult(payIns.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function deleteMilestoneInDb(milestoneId, clientId) {
  const db = getDbPool();
  const mid = parseInt(milestoneId, 10);
  const cid = parseInt(clientId, 10);
  if (isNaN(mid) || isNaN(cid)) throw new Error('Invalid milestone or client ID');

  const check = await db.query(
    `SELECT m.id, m.status
     FROM milestones m
     JOIN contracts c ON m.contract_id = c.id
     WHERE m.id = $1 AND c.client_id = $2
     LIMIT 1`,
    [mid, cid]
  );
  if (!check.rows.length) throw new Error('Milestone not found or unauthorized');
  if (check.rows[0].status === 'paid') {
    throw new Error('Paid milestones cannot be removed');
  }

  await db.query(`DELETE FROM milestones WHERE id = $1`, [mid]);
  return { success: true, deletedId: mid };
}

export async function completeContractInDb(contractId, clientId) {
  const db = getDbPool();
  const cId = parseInt(contractId);
  const uid = parseInt(clientId);
  if (isNaN(cId) || isNaN(uid)) throw new Error('Invalid contract or client ID');

  const upd = await db.query(
    `UPDATE contracts SET status = 'completed' WHERE id = $1 AND client_id = $2 RETURNING project_id`,
    [cId, uid]
  );
  if (!upd.rows.length) throw new Error('Contract not found or unauthorized');

  await db.query(
    `UPDATE projects SET status = 'completed', updated_at = NOW() WHERE id = $1 AND client_id = $2`,
    [upd.rows[0].project_id, uid]
  );

  return { success: true };
}

async function evaluateSuitability(db, project, freelancerId) {
  const prof = await db.query(
    `SELECT skills, experience_years, to_jsonb(profiles) -> 'work_experience' AS work_experience
     FROM profiles WHERE user_id = $1 LIMIT 1`,
    [freelancerId]
  );
  const row = prof.rows[0] || {};
  return checkSuitability(
    {
      skills: project.skills,
      mandatorySkills: project.mandatory_skills ?? null,
      experienceLevel: project.experience_level,
    },
    { skills: row.skills, experienceYears: row.experience_years, workExperience: row.work_experience }
  );
}

// Eligibility of one freelancer for one project, for showing before they apply.
export async function checkProposalEligibilityInDb(projectId, freelancerId) {
  const db = getDbPool();
  const pid = parseInt(projectId, 10);
  const fid = parseInt(freelancerId, 10);
  if (isNaN(pid) || pid <= 0 || isNaN(fid) || fid <= 0) {
    const err = new Error('Valid project and freelancer are required');
    err.status = 400;
    throw err;
  }
  const pRes = await db.query(
    `SELECT id, skills, experience_level, to_jsonb(projects) -> 'mandatory_skills' AS mandatory_skills
     FROM projects WHERE id = $1 LIMIT 1`,
    [pid]
  );
  if (!pRes.rows.length) {
    const err = new Error('Project not found');
    err.status = 404;
    throw err;
  }
  return { projectId: pid, ...(await evaluateSuitability(db, pRes.rows[0], fid)) };
}

export async function createProposalInDb({
  projectId,
  freelancerId,
  fallbackEmail = null,
  coverLetter = '',
  proposedPrice = null,
  estimatedDelivery = '2 weeks',
}) {
  const db = getDbPool();
  const pid = parseInt(projectId, 10);
  if (isNaN(pid) || pid <= 0) {
    const err = new Error('Valid project ID is required');
    err.status = 400;
    throw err;
  }

  let fid = freelancerId != null && !isNaN(parseInt(freelancerId, 10)) ? parseInt(freelancerId, 10) : null;
  let freelancerRow = null;
  if (fid && fid > 0) {
    const fRes = await db.query(`SELECT id, name, role FROM users WHERE id = $1 LIMIT 1`, [fid]);
    freelancerRow = fRes.rows[0] || null;
  }
  if (!freelancerRow && fallbackEmail) {
    const fRes = await db.query(`SELECT id, name, role FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`, [fallbackEmail]);
    freelancerRow = fRes.rows[0] || null;
    if (freelancerRow) fid = freelancerRow.id;
  }
  if (!freelancerRow) {
    const err = new Error('Please sign in with a valid freelancer account to submit a proposal');
    err.status = 401;
    throw err;
  }

  const pRes = await db.query(
    `SELECT id, client_id, title, budget, status, skills, experience_level,
            to_jsonb(projects) -> 'mandatory_skills' AS mandatory_skills
     FROM projects WHERE id = $1 LIMIT 1`,
    [pid]
  );
  if (!pRes.rows.length) {
    const err = new Error('Project not found');
    err.status = 404;
    throw err;
  }
  const project = pRes.rows[0];
  if (project.client_id === fid) {
    const err = new Error('You cannot submit a proposal to your own project');
    err.status = 400;
    throw err;
  }
  if (project.status && project.status !== 'open') {
    const err = new Error('This project is no longer accepting new proposals');
    err.status = 400;
    throw err;
  }

  const dup = await db.query(
    `SELECT id FROM proposals WHERE freelancer_id = $1 AND project_id = $2 LIMIT 1`,
    [fid, pid]
  );
  if (dup.rows.length) {
    const err = new Error('You have already submitted a proposal for this project');
    err.status = 409;
    throw err;
  }

  const suitability = await evaluateSuitability(db, project, fid);
  if (!suitability.eligible) {
    const err = new Error(
      `You do not meet this project's requirements: ${suitability.missing.join('; ')}`
    );
    err.status = 403;
    err.suitability = suitability;
    throw err;
  }

  const parsedNum = Number(String(proposedPrice ?? '').replace(/[^0-9.]/g, ''));
  const cleanPrice =
    Number.isFinite(parsedNum) && parsedNum > 0
      ? parsedNum
      : Number(project.budget) > 0
      ? Number(project.budget)
      : 400;
  const cleanCover =
    String(coverLetter || '').trim() || 'I am excited to submit my proposal for this project.';
  const cleanDelivery = String(estimatedDelivery || '').trim() || '2 weeks';

  const ins = await db.query(
    `INSERT INTO proposals (freelancer_id, project_id, cover_letter, proposed_price, estimated_delivery, status, created_at)
     VALUES ($1, $2, $3, $4, $5, 'pending', NOW())
     RETURNING id, freelancer_id, project_id, proposed_price, estimated_delivery, status, created_at`,
    [fid, pid, cleanCover, cleanPrice, cleanDelivery]
  );

  // Alert client asynchronously (ignore non-critical notification failure)
  await db
    .query(
      `INSERT INTO notifications (user_id, title, content, type, is_read, created_at)
       VALUES ($1, $2, $3, 'proposal', false, NOW())`,
      [
        project.client_id,
        'New Proposal Received',
        `${freelancerRow.name || 'A freelancer'} submitted a ₹${cleanPrice.toLocaleString()} proposal for "${project.title}".`,
      ]
    )
    .catch(() => {});

  return {
    message: 'Proposal submitted successfully',
    proposal: ins.rows[0],
  };
}
