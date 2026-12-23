import { getDbPool } from '@/lib/db';
import { attachmentOnlyText, createChatUpload, normalizeChatAttachment, readMessageAttachments } from '@/lib/chat-attachments';

function httpErr(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function parseJsonSafe(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function parseDateStrict(val, fieldName = 'date') {
  if (!val) throw httpErr(`${fieldName} is required`, 400);
  const s = String(val).trim();
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00.000Z`) : new Date(s);
  if (isNaN(d.getTime())) throw httpErr(`Invalid ${fieldName}: '${val}'`, 400);
  return d;
}

function validateOfferTerms({
  scopeSummary,
  deliverables,
  totalPrice,
  estimatedStartDate,
  completionDeadline,
  revisionPolicy,
  paymentArrangement,
  milestones,
}) {
  if (!String(scopeSummary || '').trim()) throw httpErr('Project scope is required', 400);
  if (!String(deliverables || '').trim()) throw httpErr('Project deliverables are required', 400);
  if (!String(paymentArrangement || '').trim()) throw httpErr('Payment arrangement is required', 400);

  const total = Number(totalPrice);
  if (!Number.isFinite(total) || total <= 0) {
    throw httpErr('Total agreed price must be a valid positive number', 400);
  }

  const startDt = parseDateStrict(estimatedStartDate, 'estimated_start_date');
  const endDt = parseDateStrict(completionDeadline, 'completion_deadline');
  if (endDt.getTime() < startDt.getTime()) {
    throw httpErr('Completion deadline cannot be earlier than estimated start date', 400);
  }

  if (!Array.isArray(milestones) || milestones.length === 0) {
    throw httpErr('At least one milestone is required', 400);
  }

  let msSum = 0;
  const parsedMilestones = milestones.map((m, idx) => {
    const title = String(m.title || '').trim();
    const msDeliv = String(m.deliverables || m.description || '').trim();
    if (!title) throw httpErr(`Milestone #${idx + 1} title is required`, 400);
    if (!msDeliv) throw httpErr(`Milestone '${title}' deliverables are required`, 400);
    const amt = Number(m.amount);
    if (!Number.isFinite(amt) || amt < 0) {
      throw httpErr(`Milestone '${title}' amount must be a valid non-negative number`, 400);
    }
    const dueDt = parseDateStrict(m.due_date || m.dueDate || m.deadline, `milestone '${title}' due_date`);
    if (dueDt.getTime() < startDt.getTime()) {
      throw httpErr(`Milestone '${title}' due date cannot be earlier than estimated start date`, 400);
    }
    if (dueDt.getTime() > endDt.getTime()) {
      throw httpErr(`Milestone '${title}' due date cannot be later than completion deadline`, 400);
    }
    msSum += amt;
    return {
      sortOrder: idx + 1,
      title,
      description: String(m.description || msDeliv).trim(),
      deliverables: msDeliv,
      amount: Math.round(amt * 100) / 100,
      dueDate: dueDt,
    };
  });

  if (Math.abs(Math.round(msSum * 100) - Math.round(total * 100)) > 1) {
    throw httpErr(
      `Milestone amounts (₹${msSum.toLocaleString(undefined, { minimumFractionDigits: 2 })}) must add up exactly to total agreed price (₹${total.toLocaleString(undefined, { minimumFractionDigits: 2 })})`,
      400
    );
  }

  return {
    total: Math.round(total * 100) / 100,
    startDt,
    endDt,
    parsedMilestones,
  };
}

async function fetchUserSummary(db, userId) {
  if (!userId) return null;
  const res = await db.query(
    `SELECT u.id, u.name, u.email, u.role, u.is_verified,
            p.title, p.company_name, p.is_company_public, p.location, p.country, p.profile_image, p.hourly_rate
     FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE u.id = $1 LIMIT 1`,
    [userId]
  );
  const u = res.rows[0];
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    is_verified: Boolean(u.is_verified),
    title: u.title || null,
    company_name: u.is_company_public !== false ? u.company_name || null : null,
    location: u.location || u.country || null,
    avatar: u.profile_image || null,
    hourly_rate: u.hourly_rate != null ? Number(u.hourly_rate) : null,
  };
}

async function assertProjectParticipant(db, projectId, user, { freelancerId = null, proposalId = null } = {}) {
  const pid = parseInt(projectId, 10);
  if (isNaN(pid)) throw httpErr('Invalid project ID', 400);

  const pRes = await db.query(`SELECT * FROM projects WHERE id = $1 LIMIT 1`, [pid]);
  const project = pRes.rows[0];
  if (!project) throw httpErr('Project not found', 404);

  const isClient = project.client_id === user.id;
  let proposal = null;
  let targetFreelancerId = null;

  if (proposalId) {
    const propRes = await db.query(
      `SELECT * FROM proposals WHERE id = $1 AND project_id = $2 LIMIT 1`,
      [parseInt(proposalId, 10), pid]
    );
    proposal = propRes.rows[0];
    if (!proposal) throw httpErr('Proposal not found for this project', 404);
    targetFreelancerId = proposal.freelancer_id;
  } else if (isClient) {
    if (freelancerId) {
      targetFreelancerId = parseInt(freelancerId, 10);
      const propRes = await db.query(
        `SELECT * FROM proposals WHERE project_id = $1 AND freelancer_id = $2 LIMIT 1`,
        [pid, targetFreelancerId]
      );
      proposal = propRes.rows[0] || null;
    } else {
      const propRes = await db.query(
        `SELECT * FROM proposals WHERE project_id = $1 ORDER BY COALESCE(is_shortlisted, false) DESC, id DESC LIMIT 1`,
        [pid]
      );
      proposal = propRes.rows[0] || null;
      targetFreelancerId = proposal ? proposal.freelancer_id : null;
    }
  } else {
    targetFreelancerId = user.id;
    const [propRes, offerRes, contractRes] = await Promise.all([
      db.query(`SELECT * FROM proposals WHERE project_id = $1 AND freelancer_id = $2 LIMIT 1`, [pid, user.id]),
      db.query(`SELECT id FROM offers WHERE project_id = $1 AND freelancer_id = $2 LIMIT 1`, [pid, user.id]),
      db.query(`SELECT id FROM contracts WHERE project_id = $1 AND freelancer_id = $2 LIMIT 1`, [pid, user.id]),
    ]);
    proposal = propRes.rows[0] || null;
    if (!proposal && !offerRes.rows.length && !contractRes.rows.length) {
      throw httpErr('Only the project client or participating freelancers can access this workspace', 403);
    }
  }

  if (!isClient && freelancerId && parseInt(freelancerId, 10) !== user.id) {
    throw httpErr('Unauthorized access to another freelancer thread', 403);
  }

  return { project, proposal, targetFreelancerId };
}

async function ensureProjectConversation(db, { projectId, clientId, freelancerId, proposalId = null, contractId = null }) {
  const existing = await db.query(
    `SELECT * FROM project_conversations WHERE project_id = $1 AND client_id = $2 AND freelancer_id = $3 LIMIT 1`,
    [projectId, clientId, freelancerId]
  );
  if (existing.rows.length) {
    const conv = existing.rows[0];
    if ((proposalId && !conv.proposal_id) || (contractId && !conv.contract_id)) {
      await db.query(
        `UPDATE project_conversations
         SET proposal_id = COALESCE(proposal_id, $1),
             contract_id = COALESCE(contract_id, $2),
             updated_at = NOW()
         WHERE id = $3`,
        [proposalId, contractId, conv.id]
      );
    }
    return conv;
  }

  const ins = await db.query(
    `INSERT INTO project_conversations (project_id, proposal_id, client_id, freelancer_id, contract_id, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
     ON CONFLICT (project_id, client_id, freelancer_id) DO UPDATE SET updated_at = NOW()
     RETURNING *`,
    [projectId, proposalId, clientId, freelancerId, contractId]
  );
  return ins.rows[0];
}

async function createNotification(db, { userId, title, content, type, linkUrl = null, projectId = null, proposalId = null, offerId = null, contractId = null, milestoneId = null }) {
  await db.query(
    `INSERT INTO notifications (user_id, title, content, type, link_url, project_id, proposal_id, offer_id, contract_id, milestone_id, is_read, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, false, NOW())`,
    [userId, title, content, type, linkUrl, projectId, proposalId, offerId, contractId, milestoneId]
  );
}

async function logActivity(db, {
  projectId = null,
  proposalId = null,
  conversationId = null,
  offerId = null,
  contractId = null,
  milestoneId = null,
  actorId = null,
  eventType,
  title,
  description = null,
  metadata = null,
  postSystemMessage = true,
  clientId = null,
  freelancerId = null,
}) {
  const metaStr = metadata ? JSON.stringify(metadata) : null;
  await db.query(
    `INSERT INTO activity_logs (project_id, proposal_id, conversation_id, offer_id, contract_id, milestone_id, actor_id, event_type, title, description, metadata_json, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())`,
    [projectId, proposalId, conversationId, offerId, contractId, milestoneId, actorId, eventType, title, description, metaStr]
  );

  if (postSystemMessage && conversationId && clientId && freelancerId) {
    const sender = actorId || clientId;
    const receiver = sender === clientId ? freelancerId : clientId;
    const msgText = description ? `${title}: ${description}` : title;
    await db.query(
      `INSERT INTO messages (sender_id, receiver_id, project_id, proposal_id, conversation_id, contract_id, message_type, event_type, metadata_json, message, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'system_event', $7, $8, $9, false, NOW())`,
      [sender, receiver, projectId, proposalId, conversationId, contractId, eventType, metaStr, msgText]
    );
  }
}

export async function getPublicFreelancerProfileFromDb(freelancerId) {
  const db = getDbPool();
  const fid = parseInt(freelancerId, 10);
  if (isNaN(fid)) return null;

  const res = await db.query(
    `SELECT u.id, u.name, u.role, u.is_verified, u.created_at,
            p.title, p.bio, p.location, p.country, p.hourly_rate, p.experience_years,
            p.availability, p.expected_hours, p.skills, p.services_offered,
            p.portfolio_url, p.github_url, p.linkedin_url, p.profile_image, p.employment_status,
            -- read through to_jsonb so the profile still loads before the showcase migration runs
            to_jsonb(p) -> 'work_experience' AS work_experience,
            to_jsonb(p) -> 'past_projects' AS past_projects,
            to_jsonb(p) ->> 'banner_image' AS banner_image,
            to_jsonb(p) ->> 'portfolio_label' AS portfolio_label,
            (SELECT COUNT(*) FROM contracts c WHERE c.freelancer_id = u.id AND c.status = 'completed') as completed_count,
            (SELECT COUNT(*) FROM contracts c WHERE c.freelancer_id = u.id AND c.status = 'active') as active_count,
            (SELECT AVG(r.rating) FROM reviews r WHERE r.reviewee_id = u.id) as avg_rating,
            (SELECT COUNT(*) FROM reviews r WHERE r.reviewee_id = u.id) as review_count
     FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE u.id = $1 AND u.role = 'freelancer' AND u.is_active = true
     LIMIT 1`,
    [fid]
  );
  if (!res.rows.length) return null;
  const r = res.rows[0];
  let skills = [];
  if (Array.isArray(r.skills)) skills = r.skills.filter(Boolean);
  else if (typeof r.skills === 'string') {
    skills = r.skills.replace(/[{}"']/g, '').split(',').map(s => s.trim()).filter(Boolean);
  }

  const reviewCount = Number(r.review_count || 0);

  // Contract history for the profile's "Client Projects" tab: completed work
  // first (with the client's review when one exists), then work in progress.
  const historyRes = await db.query(
    `SELECT c.id AS contract_id, c.status, c.closed_at, c.activated_at, c.created_at,
            pr.id AS project_id, pr.title, pr.description, pr.category, pr.skills, pr.attachments,
            rv.rating, rv.comment
     FROM contracts c
     JOIN projects pr ON pr.id = c.project_id
     LEFT JOIN LATERAL (
       SELECT rating, comment FROM reviews
       WHERE contract_id = c.id AND reviewee_id = c.freelancer_id
       ORDER BY created_at DESC LIMIT 1
     ) rv ON true
     WHERE c.freelancer_id = $1 AND c.status IN ('completed', 'active')
     ORDER BY (c.status = 'completed') DESC, COALESCE(c.closed_at, c.activated_at, c.created_at) DESC
     LIMIT 20`,
    [fid]
  );
  const workHistory = historyRes.rows.map((h) => {
    let projectSkills = [];
    if (Array.isArray(h.skills)) projectSkills = h.skills.filter(Boolean);
    else if (typeof h.skills === 'string') {
      projectSkills = h.skills.replace(/[{}"']/g, '').split(',').map(s => s.trim()).filter(Boolean);
    }
    let imageUrl = null;
    try {
      const parsed = h.attachments ? JSON.parse(h.attachments) : [];
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.files) ? parsed.files : [];
      const urls = list.map((a) => (typeof a === 'string' ? a : a?.url)).filter(Boolean);
      imageUrl = urls.find((u) => /\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(u)) || null;
    } catch (_) {}
    const finishedAt = h.closed_at || h.activated_at || h.created_at;
    return {
      contractId: h.contract_id,
      projectId: h.project_id,
      status: h.status,
      title: h.title,
      description: h.description || '',
      category: h.category || null,
      skills: projectSkills,
      imageUrl,
      date: finishedAt ? new Date(finishedAt).toISOString() : null,
      rating: h.rating != null ? Number(h.rating) : null,
      review: h.comment || null,
    };
  });

  return {
    id: r.id,
    name: r.name,
    role: r.role,
    isVerified: Boolean(r.is_verified),
    memberSince: r.created_at ? new Date(r.created_at).getFullYear().toString() : null,
    memberSinceDate: r.created_at ? new Date(r.created_at).toISOString() : null,
    employmentStatus: r.employment_status || null,
    workHistory,
    title: r.title || 'Independent Specialist',
    bio: r.bio || '',
    location: r.location || r.country || null,
    hourlyRate: r.hourly_rate != null ? Number(r.hourly_rate) : null,
    experienceYears: r.experience_years != null ? Number(r.experience_years) : null,
    availability: r.availability || null,
    expectedHours: r.expected_hours || null,
    skills,
    servicesOffered: r.services_offered || null,
    services: r.services_offered
      ? String(r.services_offered).split(',').map((s) => s.trim()).filter(Boolean)
      : [],
    banner: r.banner_image || null,
    workExperience: Array.isArray(r.work_experience) ? r.work_experience : [],
    pastProjects: Array.isArray(r.past_projects) ? r.past_projects : [],
    portfolioUrl: r.portfolio_url || null,
    portfolioLabel: r.portfolio_label || null,
    githubUrl: r.github_url || null,
    linkedinUrl: r.linkedin_url || null,
    avatar: r.profile_image || null,
    completedProjectsCount: Number(r.completed_count || 0),
    activeContractsCount: Number(r.active_count || 0),
    rating: reviewCount > 0 && r.avg_rating != null ? Number(Number(r.avg_rating).toFixed(1)) : null,
    reviewCount,
  };
}

async function serializeOffer(db, offerRow) {
  if (!offerRow) return null;
  const [projRes, client, freelancer, versRes] = await Promise.all([
    db.query(`SELECT id, title FROM projects WHERE id = $1 LIMIT 1`, [offerRow.project_id]),
    fetchUserSummary(db, offerRow.client_id),
    fetchUserSummary(db, offerRow.freelancer_id),
    db.query(`SELECT * FROM offer_versions WHERE offer_id = $1 ORDER BY version_number DESC`, [offerRow.id]),
  ]);
  const versions = versRes.rows;
  const versionIds = versions.map(v => v.id);
  let milestonesByVer = new Map();
  if (versionIds.length) {
    const msRes = await db.query(
      `SELECT * FROM offer_milestones WHERE offer_version_id = ANY($1::int[]) ORDER BY sort_order ASC, id ASC`,
      [versionIds]
    );
    for (const m of msRes.rows) {
      if (!milestonesByVer.has(m.offer_version_id)) milestonesByVer.set(m.offer_version_id, []);
      milestonesByVer.get(m.offer_version_id).push({
        id: m.id,
        sortOrder: m.sort_order,
        title: m.title,
        description: m.description,
        deliverables: m.deliverables,
        amount: Number(m.amount),
        dueDate: m.due_date ? new Date(m.due_date).toISOString() : null,
      });
    }
  }
  const usersById = {};
  if (client) usersById[client.id] = client;
  if (freelancer) usersById[freelancer.id] = freelancer;

  const contractRes = await db.query(
    `SELECT id, status FROM contracts WHERE offer_id = $1 ORDER BY id DESC LIMIT 1`,
    [offerRow.id]
  );
  const contract = contractRes.rows[0] || null;

  const serVer = (v) => {
    const author = usersById[v.author_id];
    const recipient = usersById[v.recipient_id];
    const responder = v.responded_by_id ? usersById[v.responded_by_id] : null;
    return {
      id: v.id,
      offerId: v.offer_id,
      versionNumber: v.version_number,
      parentVersionId: v.parent_version_id,
      authorId: v.author_id,
      authorName: author?.name || 'User',
      authorRole: author?.role || 'user',
      recipientId: v.recipient_id,
      recipientName: recipient?.name || 'User',
      status: v.status,
      scopeSummary: v.scope_summary,
      deliverables: v.deliverables,
      totalPrice: Number(v.total_price),
      currency: v.currency || 'INR',
      estimatedStartDate: v.estimated_start_date ? new Date(v.estimated_start_date).toISOString() : null,
      completionDeadline: v.completion_deadline ? new Date(v.completion_deadline).toISOString() : null,
      revisionPolicy: v.revision_policy,
      paymentArrangement: v.payment_arrangement,
      additionalTerms: v.additional_terms || null,
      changeSummary: v.change_summary || null,
      respondedById: v.responded_by_id || null,
      respondedByName: responder?.name || null,
      respondedAt: v.responded_at ? new Date(v.responded_at).toISOString() : null,
      responseNote: v.response_note || null,
      sentAt: v.sent_at ? new Date(v.sent_at).toISOString() : null,
      createdAt: v.created_at ? new Date(v.created_at).toISOString() : null,
      milestones: milestonesByVer.get(v.id) || [],
    };
  };

  const serVersions = versions.map(serVer);
  const currentV = serVersions.find(v => v.id === offerRow.current_version_id) || serVersions[0] || null;

  return {
    id: offerRow.id,
    projectId: offerRow.project_id,
    projectTitle: projRes.rows[0]?.title || `Project #${offerRow.project_id}`,
    proposalId: offerRow.proposal_id || null,
    conversationId: offerRow.conversation_id || null,
    client,
    freelancer,
    status: offerRow.status,
    latestVersionNumber: offerRow.latest_version_number,
    currentVersionId: offerRow.current_version_id,
    acceptedVersionId: offerRow.accepted_version_id || null,
    contractId: contract?.id || null,
    contractStatus: contract?.status || null,
    currentVersion: currentV,
    versions: serVersions,
    createdAt: offerRow.created_at ? new Date(offerRow.created_at).toISOString() : null,
    updatedAt: offerRow.updated_at ? new Date(offerRow.updated_at).toISOString() : null,
  };
}

export async function listMyProjectDiscussionsFromDb(user) {
  const db = getDbPool();
  const isClient = (user.role || '').toLowerCase() === 'client';
  const rows = await db.query(
    isClient
      ? `SELECT p.id as project_id, p.title as project_title, p.status as project_status, p.client_id,
                pr.id as proposal_id, pr.freelancer_id, pr.status as proposal_status,
                COALESCE(pr.is_shortlisted, false) as is_shortlisted
         FROM proposals pr
         JOIN projects p ON pr.project_id = p.id
         WHERE p.client_id = $1
         ORDER BY COALESCE(pr.is_shortlisted, false) DESC, pr.id DESC`
      : `SELECT p.id as project_id, p.title as project_title, p.status as project_status, p.client_id,
                pr.id as proposal_id, pr.freelancer_id, pr.status as proposal_status,
                COALESCE(pr.is_shortlisted, false) as is_shortlisted
         FROM proposals pr
         JOIN projects p ON pr.project_id = p.id
         WHERE pr.freelancer_id = $1
         ORDER BY COALESCE(pr.is_shortlisted, false) DESC, pr.id DESC`,
    [user.id]
  );

  const items = [];
  for (const r of rows.rows) {
    const partnerId = isClient ? r.freelancer_id : r.client_id;
    const [partner, convRes, offerRes, contractRes] = await Promise.all([
      fetchUserSummary(db, partnerId),
      db.query(
        `SELECT id FROM project_conversations WHERE project_id = $1 AND client_id = $2 AND freelancer_id = $3 LIMIT 1`,
        [r.project_id, r.client_id, r.freelancer_id]
      ),
      db.query(
        `SELECT id, status FROM offers WHERE project_id = $1 AND client_id = $2 AND freelancer_id = $3 ORDER BY id DESC LIMIT 1`,
        [r.project_id, r.client_id, r.freelancer_id]
      ),
      db.query(
        `SELECT id, status FROM contracts WHERE project_id = $1 AND client_id = $2 AND freelancer_id = $3 ORDER BY id DESC LIMIT 1`,
        [r.project_id, r.client_id, r.freelancer_id]
      ),
    ]);
    const convId = convRes.rows[0]?.id || null;
    let lastMessage = null;
    let lastMessageAt = null;
    let unreadCount = 0;
    if (convId) {
      const [lastRes, unreadRes] = await Promise.all([
        db.query(`SELECT message, created_at FROM messages WHERE conversation_id = $1 ORDER BY id DESC LIMIT 1`, [convId]),
        db.query(
          `SELECT COUNT(*) FROM messages WHERE conversation_id = $1 AND receiver_id = $2 AND is_read = false`,
          [convId, user.id]
        ),
      ]);
      lastMessage = lastRes.rows[0]?.message || null;
      lastMessageAt = lastRes.rows[0]?.created_at ? new Date(lastRes.rows[0].created_at).toISOString() : null;
      unreadCount = Number(unreadRes.rows[0]?.count || 0);
    }

    const normPropStatus =
      r.proposal_status === 'shortlisted' || (r.is_shortlisted && r.proposal_status === 'pending')
        ? 'shortlisted'
        : r.proposal_status;

    items.push({
      projectId: r.project_id,
      projectTitle: r.project_title,
      projectStatus: r.project_status,
      proposalId: r.proposal_id,
      proposalStatus: normPropStatus,
      isShortlisted: Boolean(r.is_shortlisted),
      conversationId: convId,
      partner,
      offerId: offerRes.rows[0]?.id || null,
      offerStatus: offerRes.rows[0]?.status || null,
      contractId: contractRes.rows[0]?.id || null,
      contractStatus: contractRes.rows[0]?.status || null,
      lastMessage,
      lastMessageAt,
      unreadCount,
    });
  }
  return items;
}

function serializeDiscussionMessage(m, sender) {
  return {
    id: m.id,
    conversationId: m.conversation_id,
    projectId: m.project_id,
    proposalId: m.proposal_id,
    contractId: m.contract_id,
    senderId: m.sender_id,
    senderName: sender?.name || 'User',
    senderRole: sender?.role || 'user',
    receiverId: m.receiver_id,
    messageType: m.message_type || 'user',
    eventType: m.event_type || null,
    metadata: parseJsonSafe(m.metadata_json, null),
    message: m.message,
    ...readMessageAttachments(m),
    isRead: Boolean(m.is_read),
    createdAt: m.created_at ? new Date(m.created_at).toISOString() : null,
  };
}

export async function getProjectDiscussionFromDb(projectId, user, { proposalId = null, freelancerId = null, markRead = true } = {}) {
  const db = getDbPool();
  const { project, proposal, targetFreelancerId } = await assertProjectParticipant(db, projectId, user, {
    proposalId,
    freelancerId,
  });
  const isClient = project.client_id === user.id;
  const clientUser = await fetchUserSummary(db, project.client_id);

  let candidates = [];
  if (isClient) {
    const cRes = await db.query(
      `SELECT pr.id as proposal_id, pr.freelancer_id, pr.proposed_price, pr.estimated_delivery, pr.status,
              COALESCE(pr.is_shortlisted, false) as is_shortlisted,
              u.name as freelancer_name, pf.title as freelancer_title, pf.profile_image as freelancer_avatar
       FROM proposals pr
       JOIN users u ON pr.freelancer_id = u.id
       LEFT JOIN profiles pf ON pf.user_id = u.id
       WHERE pr.project_id = $1
       ORDER BY COALESCE(pr.is_shortlisted, false) DESC, pr.id DESC`,
      [project.id]
    );
    candidates = cRes.rows.map(c => ({
      proposalId: c.proposal_id,
      freelancerId: c.freelancer_id,
      freelancerName: c.freelancer_name,
      freelancerTitle: c.freelancer_title || null,
      freelancerAvatar: c.freelancer_avatar || null,
      proposedPrice: Number(c.proposed_price || 0),
      estimatedDelivery: c.estimated_delivery,
      status: c.status === 'shortlisted' || (c.is_shortlisted && c.status === 'pending') ? 'shortlisted' : c.status,
      isShortlisted: Boolean(c.is_shortlisted),
    }));
  }

  const countRes = await db.query(
    `SELECT COUNT(*) AS total,
            COUNT(*) FILTER (WHERE COALESCE(is_shortlisted, false) OR status = 'shortlisted') AS shortlisted
     FROM proposals WHERE project_id = $1`,
    [project.id]
  );

  const projectObj = {
    id: project.id,
    title: project.title,
    category: project.category,
    budget: Number(project.budget || 0),
    budgetType: project.budget_type || 'fixed',
    hourlyMin: project.hourly_min ?? null,
    hourlyMax: project.hourly_max ?? null,
    experienceLevel: project.experience_level || null,
    skills: Array.isArray(project.skills) ? project.skills : [],
    createdAt: project.created_at ? new Date(project.created_at).toISOString() : null,
    proposalCount: Number(countRes.rows[0].total),
    // Only the client sees how many applicants are shortlisted
    shortlistedCount: isClient ? Number(countRes.rows[0].shortlisted) : null,
    estimatedDuration: project.estimated_duration || null,
    deadline: project.deadline ? new Date(project.deadline).toISOString() : null,
    status: project.status,
    description: project.description,
  };

  if (!targetFreelancerId) {
    return {
      project: projectObj,
      client: clientUser,
      freelancer: null,
      proposal: null,
      conversationId: null,
      messages: [],
      offer: null,
      contract: null,
      candidates,
    };
  }

  const freelancerUser = await fetchUserSummary(db, targetFreelancerId);
  const conv = await ensureProjectConversation(db, {
    projectId: project.id,
    clientId: project.client_id,
    freelancerId: targetFreelancerId,
    proposalId: proposal?.id || null,
  });

  const [msgsRes, offerRes, contractRes] = await Promise.all([
    db.query(
      `SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC, id ASC`,
      [conv.id]
    ),
    db.query(
      `SELECT * FROM offers WHERE project_id = $1 AND client_id = $2 AND freelancer_id = $3 ORDER BY id DESC LIMIT 1`,
      [project.id, project.client_id, targetFreelancerId]
    ),
    db.query(
      `SELECT id, status, current_version_id, latest_version_number FROM contracts WHERE project_id = $1 AND client_id = $2 AND freelancer_id = $3 ORDER BY id DESC LIMIT 1`,
      [project.id, project.client_id, targetFreelancerId]
    ),
  ]);

  if (markRead && msgsRes.rows.some((m) => Number(m.receiver_id) === Number(user.id) && !m.is_read)) {
    db.query(
      `UPDATE messages SET is_read = true WHERE conversation_id = $1 AND receiver_id = $2 AND is_read = false`,
      [conv.id, user.id]
    ).catch(() => {});
  }

  const usersById = {};
  if (clientUser) usersById[clientUser.id] = clientUser;
  if (freelancerUser) usersById[freelancerUser.id] = freelancerUser;

  const offer = offerRes.rows[0] ? await serializeOffer(db, offerRes.rows[0]) : null;
  const contractRow = contractRes.rows[0] || null;
  const propStatus = proposal
    ? proposal.status === 'shortlisted' || (proposal.is_shortlisted && proposal.status === 'pending')
      ? 'shortlisted'
      : proposal.status
    : null;

  return {
    project: projectObj,
    client: clientUser,
    freelancer: freelancerUser,
    proposal: proposal
      ? {
          id: proposal.id,
          proposedPrice: Number(proposal.proposed_price || 0),
          estimatedDelivery: proposal.estimated_delivery,
          coverLetter: proposal.cover_letter,
          status: propStatus,
          isShortlisted: Boolean(proposal.is_shortlisted),
          isHired: proposal.status === 'accepted' || contractRow?.status === 'active',
          createdAt: proposal.created_at ? new Date(proposal.created_at).toISOString() : null,
        }
      : null,
    conversationId: conv.id,
    messages: msgsRes.rows.map(m => serializeDiscussionMessage(m, usersById[m.sender_id])),
    offer,
    contract: contractRow
      ? {
          id: contractRow.id,
          status: contractRow.status,
          currentVersionId: contractRow.current_version_id,
          latestVersionNumber: contractRow.latest_version_number,
        }
      : null,
    candidates,
  };
}

export async function createDiscussionUploadInDb(projectId, user, { fileName, proposalId = null, freelancerId = null }) {
  const db = getDbPool();
  const { project, proposal, targetFreelancerId } = await assertProjectParticipant(db, projectId, user, {
    proposalId,
    freelancerId,
  });
  if (!targetFreelancerId) throw httpErr('Select a freelancer participant to message', 400);
  const conv = await ensureProjectConversation(db, {
    projectId: project.id,
    clientId: project.client_id,
    freelancerId: targetFreelancerId,
    proposalId: proposal?.id || null,
  });
  return createChatUpload(conv.id, fileName);
}

export async function sendProjectDiscussionMessageInDb(projectId, user, { message, attachment = null, proposalId = null, freelancerId = null }) {
  const db = getDbPool();
  const typedText = String(message || '').trim();
  if (!typedText && !attachment) throw httpErr('Message cannot be empty', 400);

  const { project, proposal, targetFreelancerId } = await assertProjectParticipant(db, projectId, user, {
    proposalId,
    freelancerId,
  });
  if (!targetFreelancerId) throw httpErr('Select a freelancer participant to message', 400);

  const conv = await ensureProjectConversation(db, {
    projectId: project.id,
    clientId: project.client_id,
    freelancerId: targetFreelancerId,
    proposalId: proposal?.id || null,
  });
  const receiverId = user.id === project.client_id ? targetFreelancerId : project.client_id;
  const savedAttachment = attachment ? normalizeChatAttachment(conv.id, attachment) : null;
  const text = typedText || attachmentOnlyText(savedAttachment.name);

  const [ins] = await Promise.all([
    db.query(
      `INSERT INTO messages (sender_id, receiver_id, project_id, proposal_id, conversation_id, contract_id, message_type, message, attachments, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'user', $7, $8, false, NOW())
       RETURNING *`,
      [
        user.id,
        receiverId,
        project.id,
        proposal?.id || null,
        conv.id,
        conv.contract_id || null,
        text,
        savedAttachment ? JSON.stringify([savedAttachment]) : null,
      ]
    ),
    createNotification(db, {
      userId: receiverId,
      title: `New message on ${project.title}`,
      content: `${user.name}: ${text.slice(0, 140)}`,
      type: 'discussion_message',
      linkUrl: `/projects/${project.id}/discussion?freelancer_id=${targetFreelancerId}`,
      projectId: project.id,
      proposalId: proposal?.id || null,
    }),
  ]);

  return serializeDiscussionMessage(ins.rows[0], user);
}

export async function listProjectOffersFromDb(projectId, user, { freelancerId = null } = {}) {
  const db = getDbPool();
  const { project, targetFreelancerId } = await assertProjectParticipant(db, projectId, user, { freelancerId });
  const params = [project.id];
  let sql = `SELECT * FROM offers WHERE project_id = $1`;
  if (project.client_id !== user.id) {
    params.push(user.id);
    sql += ` AND freelancer_id = $${params.length}`;
  } else if (freelancerId || targetFreelancerId) {
    params.push(parseInt(freelancerId || targetFreelancerId, 10));
    sql += ` AND freelancer_id = $${params.length}`;
  }
  sql += ` ORDER BY id DESC`;
  const res = await db.query(sql, params);
  return Promise.all(res.rows.map(o => serializeOffer(db, o)));
}

export async function getOfferDetailFromDb(offerId, user) {
  const db = getDbPool();
  const oid = parseInt(offerId, 10);
  if (isNaN(oid)) throw httpErr('Invalid offer ID', 400);
  const res = await db.query(`SELECT * FROM offers WHERE id = $1 LIMIT 1`, [oid]);
  const offer = res.rows[0];
  if (!offer) throw httpErr('Offer not found', 404);
  if (user.id !== offer.client_id && user.id !== offer.freelancer_id) {
    throw httpErr('Only authorized project participants can access this offer', 403);
  }
  return serializeOffer(db, offer);
}

function computeChangeSummary(prevVer, prevMilestones, total, msCount, endDt, userNote) {
  const diffs = [];
  if (prevVer && Math.abs(Number(prevVer.total_price) - total) > 0.01) {
    diffs.push(`Price ₹${Number(prevVer.total_price).toLocaleString()} -> ₹${total.toLocaleString()}`);
  }
  if (prevMilestones && prevMilestones.length !== msCount) {
    diffs.push(`Milestones ${prevMilestones.length} -> ${msCount}`);
  }
  if (prevVer?.completion_deadline) {
    const prevDate = new Date(prevVer.completion_deadline).toISOString().slice(0, 10);
    const nextDate = endDt.toISOString().slice(0, 10);
    if (prevDate !== nextDate) diffs.push(`Deadline ${prevDate} -> ${nextDate}`);
  }
  const auto = diffs.length ? diffs.join('; ') : 'Terms updated';
  return userNote && String(userNote).trim() ? `${String(userNote).trim()} (${auto})` : auto;
}

export async function createOfferInDb(user, payload) {
  const db = getDbPool();
  const { project, proposal, targetFreelancerId } = await assertProjectParticipant(db, payload.project_id, user, {
    freelancerId: payload.freelancer_id,
    proposalId: payload.proposal_id,
  });
  if (!targetFreelancerId) throw httpErr('Freelancer participant is required to propose terms', 400);

  const { total, startDt, endDt, parsedMilestones } = validateOfferTerms({
    scopeSummary: payload.scope_summary,
    deliverables: payload.deliverables,
    totalPrice: payload.total_price,
    estimatedStartDate: payload.estimated_start_date,
    completionDeadline: payload.completion_deadline,
    revisionPolicy: payload.revision_policy,
    paymentArrangement: payload.payment_arrangement,
    milestones: payload.milestones,
  });

  const conv = await ensureProjectConversation(db, {
    projectId: project.id,
    clientId: project.client_id,
    freelancerId: targetFreelancerId,
    proposalId: proposal?.id || null,
  });

  const recipientId = user.id === project.client_id ? targetFreelancerId : project.client_id;
  const saveAsDraft = Boolean(payload.save_as_draft);
  const initialStatus = saveAsDraft ? 'Draft' : 'Pending Response';
  const currency = String(payload.currency || 'INR').toUpperCase();

  const client = await db.connect();
  let offerId = null;
  try {
    await client.query('BEGIN');
    const existingRes = await client.query(
      `SELECT * FROM offers WHERE project_id = $1 AND client_id = $2 AND freelancer_id = $3 ORDER BY id DESC LIMIT 1 FOR UPDATE`,
      [project.id, project.client_id, targetFreelancerId]
    );
    const existing = existingRes.rows[0] || null;
    let nextNum = 1;
    let parentId = null;
    let changeSum = String(payload.change_summary || '').trim() || 'Initial offer terms proposed';

    if (existing) {
      if (existing.status === 'Pending Response') {
        throw httpErr('An offer is already pending response. Counteroffer or withdraw it instead.', 409);
      }
      if (existing.status === 'Accepted') {
        const cRes = await client.query(
          `SELECT id, status FROM contracts WHERE offer_id = $1 ORDER BY id DESC LIMIT 1`,
          [existing.id]
        );
        if (!cRes.rows.length || cRes.rows[0].status !== 'revision_requested') {
          throw httpErr('An accepted offer cannot be silently modified. Request contract changes or use an amendment.', 409);
        }
      }
      offerId = existing.id;
      const prevRes = existing.current_version_id
        ? await client.query(`SELECT * FROM offer_versions WHERE id = $1 LIMIT 1`, [existing.current_version_id])
        : { rows: [] };
      const prevVer = prevRes.rows[0] || null;
      if (prevVer && prevVer.status === 'Draft') {
        await client.query(`UPDATE offer_versions SET status = 'Superseded' WHERE id = $1`, [prevVer.id]);
      }
      const prevMs = prevVer
        ? (await client.query(`SELECT id FROM offer_milestones WHERE offer_version_id = $1`, [prevVer.id])).rows
        : [];
      nextNum = Number(existing.latest_version_number || 1) + 1;
      parentId = prevVer?.id || null;
      changeSum = prevVer
        ? computeChangeSummary(prevVer, prevMs, total, parsedMilestones.length, endDt, payload.change_summary)
        : changeSum;
      await client.query(
        `UPDATE offers SET latest_version_number = $1, status = $2, updated_at = NOW() WHERE id = $3`,
        [nextNum, initialStatus, offerId]
      );
    } else {
      const insOffer = await client.query(
        `INSERT INTO offers (project_id, proposal_id, conversation_id, client_id, freelancer_id, created_by_id, latest_version_number, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, 1, $7, NOW(), NOW())
         RETURNING id`,
        [project.id, proposal?.id || null, conv.id, project.client_id, targetFreelancerId, user.id, initialStatus]
      );
      offerId = insOffer.rows[0].id;
    }

    const insVer = await client.query(
      `INSERT INTO offer_versions (
         offer_id, version_number, parent_version_id, author_id, recipient_id, status,
         scope_summary, deliverables, total_price, currency, estimated_start_date, completion_deadline,
         revision_policy, payment_arrangement, additional_terms, change_summary, sent_at, created_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW())
       RETURNING id`,
      [
        offerId,
        nextNum,
        parentId,
        user.id,
        recipientId,
        initialStatus,
        String(payload.scope_summary).trim(),
        String(payload.deliverables).trim(),
        total,
        currency,
        startDt,
        endDt,
        String(payload.revision_policy || '').trim(),
        String(payload.payment_arrangement).trim(),
        String(payload.additional_terms || '').trim() || null,
        changeSum,
        saveAsDraft ? null : new Date(),
      ]
    );
    const verId = insVer.rows[0].id;

    for (const m of parsedMilestones) {
      await client.query(
        `INSERT INTO offer_milestones (offer_version_id, sort_order, title, description, deliverables, amount, due_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [verId, m.sortOrder, m.title, m.description, m.deliverables, m.amount, m.dueDate]
      );
    }

    await client.query(`UPDATE offers SET current_version_id = $1, updated_at = NOW() WHERE id = $2`, [verId, offerId]);

    if (!saveAsDraft) {
      const evType = nextNum === 1 ? 'offer_proposed' : 'offer_countered';
      const evTitle = nextNum === 1 ? `Offer v${nextNum} Proposed` : `Offer Revised (v${nextNum})`;
      await logActivity(client, {
        projectId: project.id,
        proposalId: proposal?.id || null,
        conversationId: conv.id,
        offerId,
        actorId: user.id,
        eventType: evType,
        title: evTitle,
        description: `${user.name} proposed ${currency} ${total.toLocaleString()} across ${parsedMilestones.length} milestone(s). ${changeSum}`,
        metadata: {
          offer_id: offerId,
          version_number: nextNum,
          total_price: total,
          currency,
          milestones_count: parsedMilestones.length,
          estimated_start_date: startDt.toISOString(),
          completion_deadline: endDt.toISOString(),
          scope_summary: String(payload.scope_summary || '').trim(),
          payment_arrangement: String(payload.payment_arrangement || '').trim(),
          revision_policy: String(payload.revision_policy || '').trim(),
        },
        clientId: project.client_id,
        freelancerId: targetFreelancerId,
      });
      await createNotification(client, {
        userId: recipientId,
        title: evTitle,
        content: `${user.name} sent structured offer terms (v${nextNum}, ${currency} ${total.toLocaleString()}) for "${project.title}".`,
        type: 'offer_proposed',
        linkUrl: `/projects/${project.id}/offers?offer_id=${offerId}`,
        projectId: project.id,
        proposalId: proposal?.id || null,
        offerId,
      });
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  return getOfferDetailFromDb(offerId, user);
}

export async function updateDraftOfferInDb(offerId, user, payload) {
  const db = getDbPool();
  const oid = parseInt(offerId, 10);
  const oRes = await db.query(`SELECT * FROM offers WHERE id = $1 LIMIT 1`, [oid]);
  const offer = oRes.rows[0];
  if (!offer) throw httpErr('Offer not found', 404);
  if (user.id !== offer.client_id && user.id !== offer.freelancer_id) throw httpErr('Unauthorized', 403);

  const vRes = await db.query(`SELECT * FROM offer_versions WHERE id = $1 LIMIT 1`, [offer.current_version_id]);
  const ver = vRes.rows[0];
  if (!ver || ver.status !== 'Draft') {
    throw httpErr('Only a Draft offer version can be edited directly. Create a counteroffer instead.', 409);
  }
  if (ver.author_id !== user.id) throw httpErr('Only the draft author can edit this draft', 403);

  const { total, startDt, endDt, parsedMilestones } = validateOfferTerms({
    scopeSummary: payload.scope_summary,
    deliverables: payload.deliverables,
    totalPrice: payload.total_price,
    estimatedStartDate: payload.estimated_start_date,
    completionDeadline: payload.completion_deadline,
    revisionPolicy: payload.revision_policy,
    paymentArrangement: payload.payment_arrangement,
    milestones: payload.milestones,
  });

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE offer_versions
       SET scope_summary = $1, deliverables = $2, total_price = $3, currency = $4,
           estimated_start_date = $5, completion_deadline = $6, revision_policy = $7,
           payment_arrangement = $8, additional_terms = $9,
           change_summary = COALESCE($10, change_summary)
       WHERE id = $11`,
      [
        String(payload.scope_summary).trim(),
        String(payload.deliverables).trim(),
        total,
        String(payload.currency || 'INR').toUpperCase(),
        startDt,
        endDt,
        String(payload.revision_policy || '').trim(),
        String(payload.payment_arrangement).trim(),
        String(payload.additional_terms || '').trim() || null,
        payload.change_summary ? String(payload.change_summary).trim() : null,
        ver.id,
      ]
    );
    await client.query(`DELETE FROM offer_milestones WHERE offer_version_id = $1`, [ver.id]);
    for (const m of parsedMilestones) {
      await client.query(
        `INSERT INTO offer_milestones (offer_version_id, sort_order, title, description, deliverables, amount, due_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [ver.id, m.sortOrder, m.title, m.description, m.deliverables, m.amount, m.dueDate]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  return getOfferDetailFromDb(oid, user);
}

export async function sendDraftOfferInDb(offerId, user) {
  const db = getDbPool();
  const oid = parseInt(offerId, 10);
  const oRes = await db.query(`SELECT * FROM offers WHERE id = $1 LIMIT 1`, [oid]);
  const offer = oRes.rows[0];
  if (!offer) throw httpErr('Offer not found', 404);
  if (user.id !== offer.client_id && user.id !== offer.freelancer_id) throw httpErr('Unauthorized', 403);

  const vRes = await db.query(`SELECT * FROM offer_versions WHERE id = $1 LIMIT 1`, [offer.current_version_id]);
  const ver = vRes.rows[0];
  if (!ver || ver.status !== 'Draft') throw httpErr('Only a Draft offer can be sent', 400);
  if (ver.author_id !== user.id) throw httpErr('Only the draft author can send this offer', 403);

  const projRes = await db.query(`SELECT title FROM projects WHERE id = $1 LIMIT 1`, [offer.project_id]);
  const projTitle = projRes.rows[0]?.title || 'Project';
  const conv = await ensureProjectConversation(db, {
    projectId: offer.project_id,
    clientId: offer.client_id,
    freelancerId: offer.freelancer_id,
    proposalId: offer.proposal_id,
  });

  await db.query(`UPDATE offer_versions SET status = 'Pending Response', sent_at = NOW() WHERE id = $1`, [ver.id]);
  await db.query(`UPDATE offers SET status = 'Pending Response', conversation_id = $1, updated_at = NOW() WHERE id = $2`, [conv.id, offer.id]);

  const msCountRes = await db.query(`SELECT COUNT(*) FROM offer_milestones WHERE offer_version_id = $1`, [ver.id]);
  const msCount = Number(msCountRes.rows[0]?.count || 0);

  await logActivity(db, {
    projectId: offer.project_id,
    proposalId: offer.proposal_id,
    conversationId: conv.id,
    offerId: offer.id,
    actorId: user.id,
    eventType: 'offer_proposed',
    title: `Offer v${ver.version_number} Proposed`,
    description: `${user.name} sent offer v${ver.version_number} for ${ver.currency} ${Number(ver.total_price).toLocaleString()}.`,
    metadata: {
      offer_id: offer.id,
      version_number: ver.version_number,
      total_price: Number(ver.total_price),
      currency: ver.currency || 'INR',
      milestones_count: msCount,
      estimated_start_date: ver.estimated_start_date ? new Date(ver.estimated_start_date).toISOString() : null,
      completion_deadline: ver.completion_deadline ? new Date(ver.completion_deadline).toISOString() : null,
      scope_summary: ver.scope_summary || null,
      payment_arrangement: ver.payment_arrangement || null,
      revision_policy: ver.revision_policy || null,
    },
    clientId: offer.client_id,
    freelancerId: offer.freelancer_id,
  });
  await createNotification(db, {
    userId: ver.recipient_id,
    title: `Offer v${ver.version_number} Received`,
    content: `${user.name} sent formal offer terms for "${projTitle}".`,
    type: 'offer_proposed',
    linkUrl: `/projects/${offer.project_id}/offers?offer_id=${offer.id}`,
    projectId: offer.project_id,
    proposalId: offer.proposal_id,
    offerId: offer.id,
  });

  return getOfferDetailFromDb(oid, user);
}

export async function counterofferInDb(offerId, user, payload) {
  const db = getDbPool();
  const oid = parseInt(offerId, 10);
  const oRes = await db.query(`SELECT * FROM offers WHERE id = $1 LIMIT 1`, [oid]);
  const offer = oRes.rows[0];
  if (!offer) throw httpErr('Offer not found', 404);
  if (user.id !== offer.client_id && user.id !== offer.freelancer_id) throw httpErr('Unauthorized', 403);

  const prevRes = await db.query(`SELECT * FROM offer_versions WHERE id = $1 LIMIT 1`, [offer.current_version_id]);
  const prevV = prevRes.rows[0];
  if (!prevV) throw httpErr('No base offer version found', 404);

  if (offer.status === 'Accepted') {
    const cRes = await db.query(`SELECT id, status FROM contracts WHERE offer_id = $1 ORDER BY id DESC LIMIT 1`, [offer.id]);
    if (!cRes.rows.length || cRes.rows[0].status !== 'revision_requested') {
      throw httpErr('This offer is already accepted and locked. Request contract changes or use an amendment.', 409);
    }
  } else if (prevV.status === 'Pending Response') {
    if (prevV.recipient_id !== user.id) {
      throw httpErr('Wait for the recipient to respond or withdraw your pending offer before proposing new terms.', 403);
    }
  } else if (!['Declined', 'Withdrawn', 'Counteroffered', 'Accepted'].includes(prevV.status)) {
    throw httpErr(`Cannot counteroffer from status '${prevV.status}'`, 400);
  }

  const { total, startDt, endDt, parsedMilestones } = validateOfferTerms({
    scopeSummary: payload.scope_summary,
    deliverables: payload.deliverables,
    totalPrice: payload.total_price,
    estimatedStartDate: payload.estimated_start_date,
    completionDeadline: payload.completion_deadline,
    revisionPolicy: payload.revision_policy,
    paymentArrangement: payload.payment_arrangement,
    milestones: payload.milestones,
  });

  const prevMs = (await db.query(`SELECT id FROM offer_milestones WHERE offer_version_id = $1`, [prevV.id])).rows;
  const changeSum = computeChangeSummary(prevV, prevMs, total, parsedMilestones.length, endDt, payload.change_summary);
  const nextNum = Number(offer.latest_version_number || prevV.version_number) + 1;
  const recipientId = user.id === offer.client_id ? offer.freelancer_id : offer.client_id;
  const saveAsDraft = Boolean(payload.save_as_draft);
  const newStatus = saveAsDraft ? 'Draft' : 'Pending Response';
  const currency = String(payload.currency || 'INR').toUpperCase();

  const conv = await ensureProjectConversation(db, {
    projectId: offer.project_id,
    clientId: offer.client_id,
    freelancerId: offer.freelancer_id,
    proposalId: offer.proposal_id,
  });
  const projTitle = (await db.query(`SELECT title FROM projects WHERE id = $1 LIMIT 1`, [offer.project_id])).rows[0]?.title || 'Project';

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    if (prevV.status === 'Pending Response') {
      await client.query(
        `UPDATE offer_versions SET status = 'Counteroffered', responded_by_id = $1, responded_at = NOW() WHERE id = $2`,
        [user.id, prevV.id]
      );
    } else if (prevV.status === 'Accepted') {
      await client.query(`UPDATE offer_versions SET status = 'Superseded' WHERE id = $1`, [prevV.id]);
    }

    const insVer = await client.query(
      `INSERT INTO offer_versions (
         offer_id, version_number, parent_version_id, author_id, recipient_id, status,
         scope_summary, deliverables, total_price, currency, estimated_start_date, completion_deadline,
         revision_policy, payment_arrangement, additional_terms, change_summary, sent_at, created_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW())
       RETURNING id`,
      [
        offer.id,
        nextNum,
        prevV.id,
        user.id,
        recipientId,
        newStatus,
        String(payload.scope_summary).trim(),
        String(payload.deliverables).trim(),
        total,
        currency,
        startDt,
        endDt,
        String(payload.revision_policy || '').trim(),
        String(payload.payment_arrangement).trim(),
        String(payload.additional_terms || '').trim() || null,
        changeSum,
        saveAsDraft ? null : new Date(),
      ]
    );
    const newVerId = insVer.rows[0].id;

    for (const m of parsedMilestones) {
      await client.query(
        `INSERT INTO offer_milestones (offer_version_id, sort_order, title, description, deliverables, amount, due_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [newVerId, m.sortOrder, m.title, m.description, m.deliverables, m.amount, m.dueDate]
      );
    }

    await client.query(
      `UPDATE offers SET latest_version_number = $1, current_version_id = $2, status = $3, updated_at = NOW() WHERE id = $4`,
      [nextNum, newVerId, newStatus, offer.id]
    );

    if (!saveAsDraft) {
      await logActivity(client, {
        projectId: offer.project_id,
        proposalId: offer.proposal_id,
        conversationId: conv.id,
        offerId: offer.id,
        actorId: user.id,
        eventType: 'offer_countered',
        title: `Counteroffer v${nextNum} Proposed`,
        description: `${user.name} counteroffered ${currency} ${total.toLocaleString()}. Changes: ${changeSum}`,
        metadata: {
          offer_id: offer.id,
          version_number: nextNum,
          total_price: total,
          currency,
          milestones_count: parsedMilestones.length,
          estimated_start_date: startDt.toISOString(),
          completion_deadline: endDt.toISOString(),
          scope_summary: String(payload.scope_summary || '').trim(),
          payment_arrangement: String(payload.payment_arrangement || '').trim(),
          revision_policy: String(payload.revision_policy || '').trim(),
        },
        clientId: offer.client_id,
        freelancerId: offer.freelancer_id,
      });
      await createNotification(client, {
        userId: recipientId,
        title: `Counteroffer v${nextNum} Received`,
        content: `${user.name} sent a counteroffer (v${nextNum}, ${currency} ${total.toLocaleString()}) on "${projTitle}".`,
        type: 'offer_countered',
        linkUrl: `/projects/${offer.project_id}/offers?offer_id=${offer.id}`,
        projectId: offer.project_id,
        proposalId: offer.proposal_id,
        offerId: offer.id,
      });
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  return getOfferDetailFromDb(oid, user);
}

export async function acceptOfferInDb(offerId, user, note = null) {
  const db = getDbPool();
  const oid = parseInt(offerId, 10);
  const oRes = await db.query(`SELECT * FROM offers WHERE id = $1 LIMIT 1`, [oid]);
  const offer = oRes.rows[0];
  if (!offer) throw httpErr('Offer not found', 404);
  if (user.id !== offer.client_id && user.id !== offer.freelancer_id) throw httpErr('Unauthorized', 403);

  const vRes = await db.query(`SELECT * FROM offer_versions WHERE id = $1 LIMIT 1`, [offer.current_version_id]);
  const ver = vRes.rows[0];
  if (!ver) throw httpErr('Offer version not found', 404);
  if (ver.status === 'Accepted') throw httpErr('This offer version has already been accepted', 409);
  if (ver.status !== 'Pending Response') throw httpErr(`Cannot accept an offer in '${ver.status}' state`, 400);
  if (ver.recipient_id !== user.id) throw httpErr('Only the offer recipient can accept this offer version', 403);

  const conv = await ensureProjectConversation(db, {
    projectId: offer.project_id,
    clientId: offer.client_id,
    freelancerId: offer.freelancer_id,
    proposalId: offer.proposal_id,
  });
  const projTitle = (await db.query(`SELECT title FROM projects WHERE id = $1 LIMIT 1`, [offer.project_id])).rows[0]?.title || 'Project';

  await db.query(
    `UPDATE offer_versions SET status = 'Accepted', responded_by_id = $1, responded_at = NOW(), response_note = $2 WHERE id = $3`,
    [user.id, note ? String(note).trim() : null, ver.id]
  );
  await db.query(
    `UPDATE offer_versions SET status = 'Superseded' WHERE offer_id = $1 AND id != $2 AND status = 'Draft'`,
    [offer.id, ver.id]
  );
  await db.query(
    `UPDATE offers SET status = 'Accepted', accepted_version_id = $1, updated_at = NOW() WHERE id = $2`,
    [ver.id, offer.id]
  );

  await logActivity(db, {
    projectId: offer.project_id,
    proposalId: offer.proposal_id,
    conversationId: conv.id,
    offerId: offer.id,
    actorId: user.id,
    eventType: 'offer_accepted',
    title: `Offer v${ver.version_number} Accepted`,
    description: `${user.name} accepted Offer v${ver.version_number} (${ver.currency} ${Number(ver.total_price).toLocaleString()}). Ready to generate contract draft for formal review and acceptance.`,
    metadata: { offer_id: offer.id, version_number: ver.version_number },
    clientId: offer.client_id,
    freelancerId: offer.freelancer_id,
  });
  await createNotification(db, {
    userId: ver.author_id,
    title: `Offer v${ver.version_number} Accepted`,
    content: `${user.name} accepted Offer v${ver.version_number} for "${projTitle}". Next step: generate and review the formal contract draft before activation.`,
    type: 'offer_accepted',
    linkUrl: `/projects/${offer.project_id}/offers?offer_id=${offer.id}`,
    projectId: offer.project_id,
    proposalId: offer.proposal_id,
    offerId: offer.id,
  });

  return getOfferDetailFromDb(oid, user);
}

export async function declineOfferInDb(offerId, user, note = null) {
  const db = getDbPool();
  const oid = parseInt(offerId, 10);
  const oRes = await db.query(`SELECT * FROM offers WHERE id = $1 LIMIT 1`, [oid]);
  const offer = oRes.rows[0];
  if (!offer) throw httpErr('Offer not found', 404);
  if (user.id !== offer.client_id && user.id !== offer.freelancer_id) throw httpErr('Unauthorized', 403);

  const vRes = await db.query(`SELECT * FROM offer_versions WHERE id = $1 LIMIT 1`, [offer.current_version_id]);
  const ver = vRes.rows[0];
  if (!ver || ver.status !== 'Pending Response') throw httpErr('Only a Pending Response offer can be declined', 400);
  if (ver.recipient_id !== user.id) throw httpErr('Only the offer recipient can decline this offer', 403);

  const cleanNote = note ? String(note).trim() : null;
  await db.query(
    `UPDATE offer_versions SET status = 'Declined', responded_by_id = $1, responded_at = NOW(), response_note = $2 WHERE id = $3`,
    [user.id, cleanNote, ver.id]
  );
  await db.query(`UPDATE offers SET status = 'Declined', updated_at = NOW() WHERE id = $1`, [offer.id]);

  const conv = await ensureProjectConversation(db, {
    projectId: offer.project_id,
    clientId: offer.client_id,
    freelancerId: offer.freelancer_id,
    proposalId: offer.proposal_id,
  });
  const projTitle = (await db.query(`SELECT title FROM projects WHERE id = $1 LIMIT 1`, [offer.project_id])).rows[0]?.title || 'Project';

  await logActivity(db, {
    projectId: offer.project_id,
    proposalId: offer.proposal_id,
    conversationId: conv.id,
    offerId: offer.id,
    actorId: user.id,
    eventType: 'offer_declined',
    title: `Offer v${ver.version_number} Declined`,
    description: `${user.name} declined Offer v${ver.version_number}.${cleanNote ? ` Note: ${cleanNote}` : ''}`,
    metadata: { offer_id: offer.id, version_number: ver.version_number },
    clientId: offer.client_id,
    freelancerId: offer.freelancer_id,
  });
  await createNotification(db, {
    userId: ver.author_id,
    title: `Offer v${ver.version_number} Declined`,
    content: `${user.name} declined Offer v${ver.version_number} on "${projTitle}".`,
    type: 'offer_declined',
    linkUrl: `/projects/${offer.project_id}/offers?offer_id=${offer.id}`,
    projectId: offer.project_id,
    proposalId: offer.proposal_id,
    offerId: offer.id,
  });

  return getOfferDetailFromDb(oid, user);
}

export async function withdrawOfferInDb(offerId, user, note = null) {
  const db = getDbPool();
  const oid = parseInt(offerId, 10);
  const oRes = await db.query(`SELECT * FROM offers WHERE id = $1 LIMIT 1`, [oid]);
  const offer = oRes.rows[0];
  if (!offer) throw httpErr('Offer not found', 404);
  if (user.id !== offer.client_id && user.id !== offer.freelancer_id) throw httpErr('Unauthorized', 403);

  const vRes = await db.query(`SELECT * FROM offer_versions WHERE id = $1 LIMIT 1`, [offer.current_version_id]);
  const ver = vRes.rows[0];
  if (!ver || !['Pending Response', 'Draft'].includes(ver.status)) {
    throw httpErr('Only a Draft or Pending Response offer can be withdrawn', 400);
  }
  if (ver.author_id !== user.id) throw httpErr('Only the offer sender can withdraw this offer', 403);

  const wasPending = ver.status === 'Pending Response';
  const cleanNote = note ? String(note).trim() : null;
  await db.query(
    `UPDATE offer_versions SET status = 'Withdrawn', responded_by_id = $1, responded_at = NOW(), response_note = $2 WHERE id = $3`,
    [user.id, cleanNote, ver.id]
  );
  await db.query(`UPDATE offers SET status = 'Withdrawn', updated_at = NOW() WHERE id = $1`, [offer.id]);

  if (wasPending) {
    const conv = await ensureProjectConversation(db, {
      projectId: offer.project_id,
      clientId: offer.client_id,
      freelancerId: offer.freelancer_id,
      proposalId: offer.proposal_id,
    });
    const projTitle = (await db.query(`SELECT title FROM projects WHERE id = $1 LIMIT 1`, [offer.project_id])).rows[0]?.title || 'Project';
    await logActivity(db, {
      projectId: offer.project_id,
      proposalId: offer.proposal_id,
      conversationId: conv.id,
      offerId: offer.id,
      actorId: user.id,
      eventType: 'offer_withdrawn',
      title: `Offer v${ver.version_number} Withdrawn`,
      description: `${user.name} withdrew Offer v${ver.version_number}.`,
      metadata: { offer_id: offer.id, version_number: ver.version_number },
      clientId: offer.client_id,
      freelancerId: offer.freelancer_id,
    });
    await createNotification(db, {
      userId: ver.recipient_id,
      title: `Offer v${ver.version_number} Withdrawn`,
      content: `${user.name} withdrew Offer v${ver.version_number} on "${projTitle}".`,
      type: 'offer_withdrawn',
      linkUrl: `/projects/${offer.project_id}/offers?offer_id=${offer.id}`,
      projectId: offer.project_id,
      proposalId: offer.proposal_id,
      offerId: offer.id,
    });
  }

  return getOfferDetailFromDb(oid, user);
}

async function computeClosureSummary(db, contract) {
  const [msRes, payRes, amRes] = await Promise.all([
    db.query(`SELECT * FROM milestones WHERE contract_id = $1 ORDER BY sort_order ASC, id ASC`, [contract.id]),
    db.query(`SELECT * FROM payments WHERE contract_id = $1`, [contract.id]),
    db.query(`SELECT COUNT(*) FROM contract_amendments WHERE contract_id = $1 AND status = 'pending_acceptance'`, [contract.id]),
  ]);
  const milestones = msRes.rows;
  const payments = payRes.rows;
  const pendingAmendments = Number(amRes.rows[0]?.count || 0);

  const completedOrApproved = milestones.filter(m => ['approved', 'completed', 'paid'].includes(m.status));
  const outstandingSubmissions = milestones.filter(m => m.status === 'submitted');
  const outstandingRevisions = milestones.filter(m => m.status === 'revision_requested');
  const unfinishedMs = milestones.filter(m => !['approved', 'completed', 'paid'].includes(m.status));

  const agreedAmount = Number(contract.agreed_price || milestones.reduce((s, m) => s + Number(m.amount || 0), 0) || 0);
  const confirmedAmount = payments
    .filter(p => p.confirmation_status === 'confirmed' || p.status === 'completed')
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const recordedAmount = payments
    .filter(p => p.confirmation_status !== 'disputed' && p.status !== 'failed')
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const disputedPayments = payments.filter(p => p.confirmation_status === 'disputed');
  const unconfirmedPayments = payments.filter(p => p.confirmation_status === 'pending_confirmation' && p.status !== 'completed');
  const outstandingAmount = Math.max(0, Math.round((agreedAmount - confirmedAmount) * 100) / 100);

  const blockingReasons = [];
  if (!['active', 'completed'].includes(contract.status)) {
    blockingReasons.push(`Contract is currently '${contract.status}' and must be active before closure.`);
  }
  if (pendingAmendments > 0) blockingReasons.push(`${pendingAmendments} pending contract amendment(s) must be resolved.`);
  if (unfinishedMs.length > 0) blockingReasons.push(`${unfinishedMs.length} milestone(s) are not yet approved or completed.`);
  if (outstandingSubmissions.length > 0) blockingReasons.push(`${outstandingSubmissions.length} milestone submission(s) await client review.`);
  if (outstandingRevisions.length > 0) blockingReasons.push(`${outstandingRevisions.length} milestone(s) have open revision requests.`);
  if (disputedPayments.length > 0) blockingReasons.push(`${disputedPayments.length} payment record(s) are marked disputed.`);
  if (unconfirmedPayments.length > 0) blockingReasons.push(`${unconfirmedPayments.length} payment record(s) await freelancer confirmation.`);
  if (outstandingAmount > 0.01) blockingReasons.push(`${contract.currency || 'INR'} ${outstandingAmount.toLocaleString()} remains unpaid or unconfirmed.`);

  return {
    totalMilestones: milestones.length,
    completedMilestones: completedOrApproved.length,
    outstandingSubmissions: outstandingSubmissions.length,
    outstandingRevisions: outstandingRevisions.length,
    unfinishedMilestones: unfinishedMs.length,
    agreedAmount: Math.round(agreedAmount * 100) / 100,
    recordedAmount: Math.round(recordedAmount * 100) / 100,
    confirmedAmount: Math.round(confirmedAmount * 100) / 100,
    outstandingAmount,
    unconfirmedPaymentsCount: unconfirmedPayments.length,
    disputedPaymentsCount: disputedPayments.length,
    pendingAmendmentsCount: pendingAmendments,
    finalContractVersion: contract.latest_version_number || 1,
    canClose: blockingReasons.length === 0 && contract.status === 'active',
    blockingReasons,
  };
}

export async function listMyContractsFromDb(user) {
  const db = getDbPool();
  const cRes = await db.query(
    `SELECT * FROM contracts WHERE client_id = $1 OR freelancer_id = $1 ORDER BY id DESC`,
    [user.id]
  );
  const out = [];
  for (const c of cRes.rows) {
    const [projRes, client, freelancer, msRes, payRes, verRes, accRes] = await Promise.all([
      db.query(`SELECT id, title FROM projects WHERE id = $1 LIMIT 1`, [c.project_id]),
      fetchUserSummary(db, c.client_id),
      fetchUserSummary(db, c.freelancer_id),
      db.query(`SELECT id, amount, status FROM milestones WHERE contract_id = $1`, [c.id]),
      db.query(`SELECT amount, status, confirmation_status FROM payments WHERE contract_id = $1`, [c.id]),
      c.current_version_id
        ? db.query(`SELECT id, total_price FROM contract_versions WHERE id = $1 LIMIT 1`, [c.current_version_id])
        : Promise.resolve({ rows: [] }),
      c.current_version_id
        ? db.query(`SELECT user_id, status FROM contract_acceptances WHERE contract_version_id = $1`, [c.current_version_id])
        : Promise.resolve({ rows: [] }),
    ]);
    const milestones = msRes.rows;
    const payments = payRes.rows;
    const accs = accRes.rows;
    const doneMs = milestones.filter(m => ['approved', 'completed', 'paid'].includes(m.status)).length;
    const confirmedVal = payments
      .filter(p => p.confirmation_status === 'confirmed' || p.status === 'completed')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const agreed = Number(
      c.agreed_price || verRes.rows[0]?.total_price || milestones.reduce((s, m) => s + Number(m.amount || 0), 0) || 0
    );

    out.push({
      id: c.id,
      projectId: c.project_id,
      projectTitle: projRes.rows[0]?.title || `Project #${c.project_id}`,
      status: c.status,
      agreedPrice: Math.round(agreed * 100) / 100,
      currency: c.currency || 'INR',
      confirmedValue: Math.round(confirmedVal * 100) / 100,
      milestoneCount: milestones.length,
      completedMilestoneCount: doneMs,
      latestVersionNumber: c.latest_version_number || 1,
      viewerRole: user.id === c.client_id ? 'client' : 'freelancer',
      acceptedByMe: accs.some(a => a.user_id === user.id && a.status === 'accepted'),
      clientAccepted: accs.some(a => a.user_id === c.client_id && a.status === 'accepted'),
      freelancerAccepted: accs.some(a => a.user_id === c.freelancer_id && a.status === 'accepted'),
      client,
      freelancer,
      startDate: c.start_date ? new Date(c.start_date).toISOString() : null,
      expectedCompletionDate: c.expected_completion_date ? new Date(c.expected_completion_date).toISOString() : null,
      activatedAt: c.activated_at ? new Date(c.activated_at).toISOString() : null,
      closedAt: c.closed_at ? new Date(c.closed_at).toISOString() : null,
    });
  }
  return out;
}

export async function getContractWorkspaceFromDb(contractId, user) {
  const db = getDbPool();
  const cid = parseInt(contractId, 10);
  if (isNaN(cid)) throw httpErr('Invalid contract ID', 400);
  const cRes = await db.query(`SELECT * FROM contracts WHERE id = $1 LIMIT 1`, [cid]);
  const contract = cRes.rows[0];
  if (!contract) throw httpErr('Contract not found', 404);
  if (user.id !== contract.client_id && user.id !== contract.freelancer_id) {
    throw httpErr('Only contract participants may access or modify this contract', 403);
  }

  const [projRes, client, freelancer, versRes, accsRes, msRes, subsRes, revsRes, paysRes, amsRes, conv] =
    await Promise.all([
      db.query(`SELECT * FROM projects WHERE id = $1 LIMIT 1`, [contract.project_id]),
      fetchUserSummary(db, contract.client_id),
      fetchUserSummary(db, contract.freelancer_id),
      db.query(`SELECT * FROM contract_versions WHERE contract_id = $1 ORDER BY version_number DESC`, [cid]),
      db.query(`SELECT * FROM contract_acceptances WHERE contract_id = $1`, [cid]),
      db.query(`SELECT * FROM milestones WHERE contract_id = $1 ORDER BY sort_order ASC, id ASC`, [cid]),
      db.query(`SELECT * FROM milestone_submissions WHERE contract_id = $1 ORDER BY created_at DESC, id DESC`, [cid]),
      db.query(
        `SELECT mr.* FROM milestone_reviews mr
         JOIN milestones m ON mr.milestone_id = m.id
         WHERE m.contract_id = $1 ORDER BY mr.created_at DESC`,
        [cid]
      ),
      db.query(`SELECT * FROM payments WHERE contract_id = $1 ORDER BY created_at DESC, id DESC`, [cid]),
      db.query(`SELECT * FROM contract_amendments WHERE contract_id = $1 ORDER BY amendment_number DESC`, [cid]),
      ensureProjectConversation(db, {
        projectId: contract.project_id,
        clientId: contract.client_id,
        freelancerId: contract.freelancer_id,
        proposalId: contract.proposal_id,
        contractId: cid,
      }),
    ]);

  const [msgsRes, logsRes, notifsRes, closureSummary] = await Promise.all([
    db.query(`SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC, id ASC`, [conv.id]),
    db.query(
      `SELECT * FROM activity_logs WHERE contract_id = $1 OR conversation_id = $2 ORDER BY created_at DESC, id DESC`,
      [cid, conv.id]
    ),
    db.query(
      `SELECT * FROM notifications WHERE user_id = $1 AND (contract_id = $2 OR project_id = $3) ORDER BY created_at DESC LIMIT 20`,
      [user.id, cid, contract.project_id]
    ),
    computeClosureSummary(db, contract),
  ]);

  const usersById = {};
  if (client) usersById[client.id] = client;
  if (freelancer) usersById[freelancer.id] = freelancer;

  const serVersions = versRes.rows.map(v => ({
    id: v.id,
    contractId: v.contract_id,
    versionNumber: v.version_number,
    sourceOfferVersionId: v.source_offer_version_id || null,
    amendmentId: v.amendment_id || null,
    status: v.status,
    isLocked: Boolean(v.is_locked),
    projectTitle: v.project_title,
    clientDetails: parseJsonSafe(v.client_details_json, {}),
    freelancerDetails: parseJsonSafe(v.freelancer_details_json, {}),
    scopeSummary: v.scope_summary,
    deliverables: v.deliverables,
    totalPrice: Number(v.total_price || 0),
    currency: v.currency || 'INR',
    estimatedStartDate: v.estimated_start_date ? new Date(v.estimated_start_date).toISOString() : null,
    completionDeadline: v.completion_deadline ? new Date(v.completion_deadline).toISOString() : null,
    milestones: parseJsonSafe(v.milestones_snapshot_json, []),
    revisionPolicy: v.revision_policy,
    paymentArrangement: v.payment_arrangement,
    additionalTerms: v.additional_terms || null,
    cancellationTerms: v.cancellation_terms,
    disputeTerms: v.dispute_terms,
    ipOwnershipTerms: v.ip_ownership_terms,
    confidentialityTerms: v.confidentiality_terms,
    acceptanceMechanismNote: v.acceptance_mechanism_note,
    changeRequestNote: v.change_request_note || null,
    changeRequestedById: v.change_requested_by_id || null,
    changeRequestedAt: v.change_requested_at ? new Date(v.change_requested_at).toISOString() : null,
    createdAt: v.created_at ? new Date(v.created_at).toISOString() : null,
    acceptances: accsRes.rows
      .filter(a => a.contract_version_id === v.id)
      .map(a => ({
        id: a.id,
        userId: a.user_id,
        userName: usersById[a.user_id]?.name || 'User',
        role: a.role,
        status: a.status,
        acknowledgmentText: a.acknowledgment_text,
        acceptanceNote: a.acceptance_note || null,
        acceptedAt: a.accepted_at ? new Date(a.accepted_at).toISOString() : null,
      })),
  }));

  const currentV = serVersions.find(v => v.id === contract.current_version_id) || serVersions[0] || null;
  const curAccs = currentV?.acceptances || [];
  const clientAccepted = curAccs.some(a => a.userId === contract.client_id && a.status === 'accepted');
  const freelancerAccepted = curAccs.some(a => a.userId === contract.freelancer_id && a.status === 'accepted');
  const acceptedByMe = curAccs.some(a => a.userId === user.id && a.status === 'accepted');

  const msTitleMap = {};
  msRes.rows.forEach(m => { msTitleMap[m.id] = m.title; });

  const serMilestones = msRes.rows.map(m => {
    const mSubs = subsRes.rows.filter(s => s.milestone_id === m.id);
    const mRevs = revsRes.rows.filter(r => r.milestone_id === m.id);
    const mPays = paysRes.rows.filter(p => p.milestone_id === m.id);
    const normStatus = m.status === 'pending' ? 'not_started' : (m.status === 'paid' ? 'completed' : (m.status || 'not_started'));
    const payStatus = m.payment_status || (m.status === 'paid' ? 'confirmed' : 'unpaid');
    return {
      id: m.id,
      contractId: m.contract_id,
      sortOrder: m.sort_order || 1,
      title: m.title,
      description: m.description,
      deliverables: m.deliverables || m.description,
      amount: Number(m.amount || 0),
      deadline: m.deadline ? new Date(m.deadline).toISOString() : null,
      status: normStatus,
      rawStatus: m.status,
      paymentStatus: payStatus,
      revisionCount: Number(m.revision_count || 0),
      submissionCount: mSubs.length,
      latestFeedback: mRevs[0]?.feedback || null,
      submittedAt: m.submitted_at ? new Date(m.submitted_at).toISOString() : null,
      approvedAt: m.approved_at ? new Date(m.approved_at).toISOString() : null,
      completedAt: m.completed_at ? new Date(m.completed_at).toISOString() : null,
      paymentsCount: mPays.length,
    };
  });

  const serSubmissions = subsRes.rows.map(s => ({
    id: s.id,
    milestoneId: s.milestone_id,
    milestoneTitle: msTitleMap[s.milestone_id] || `Milestone #${s.milestone_id}`,
    contractId: s.contract_id,
    versionNumber: s.version_number,
    submittedById: s.submitted_by_id,
    submittedByName: usersById[s.submitted_by_id]?.name || 'Freelancer',
    notes: s.notes,
    links: parseJsonSafe(s.links_json, []),
    attachments: parseJsonSafe(s.attachments_json, []),
    status: s.status,
    reviews: revsRes.rows
      .filter(r => r.submission_id === s.id)
      .map(r => ({
        id: r.id,
        decision: r.decision,
        feedback: r.feedback,
        reviewerId: r.reviewer_id,
        reviewerName: usersById[r.reviewer_id]?.name || 'Client',
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
      })),
    createdAt: s.created_at ? new Date(s.created_at).toISOString() : null,
  }));

  const serPayments = paysRes.rows.map(p => ({
    id: p.id,
    contractId: p.contract_id,
    milestoneId: p.milestone_id,
    milestoneTitle: p.milestone_id ? msTitleMap[p.milestone_id] || 'Milestone Payment' : 'Contract Payment',
    amount: Number(p.amount || 0),
    currency: p.currency || contract.currency || 'INR',
    provider: p.provider,
    paymentMethod: p.payment_method || p.provider || 'bank_transfer',
    paymentReference: p.payment_reference || p.provider_tx_id,
    paymentDate: p.payment_date ? new Date(p.payment_date).toISOString() : (p.created_at ? new Date(p.created_at).toISOString() : null),
    proofUrl: p.proof_url || null,
    notes: p.notes || null,
    paymentArrangement: p.payment_arrangement || contract.payment_arrangement,
    status: p.status,
    confirmationStatus: p.confirmation_status || (p.status === 'completed' ? 'confirmed' : 'pending_confirmation'),
    confirmedAt: p.confirmed_at ? new Date(p.confirmed_at).toISOString() : null,
    // Gateway payments: 10% platform fee, the rest paid out to the freelancer
    platformFee: p.platform_fee != null ? Number(p.platform_fee) : null,
    freelancerAmount: p.freelancer_amount != null ? Number(p.freelancer_amount) : null,
    splitStatus: p.split_status || null,
    confirmationNote: p.confirmation_note || null,
    createdAt: p.created_at ? new Date(p.created_at).toISOString() : null,
  }));

  const amIds = amsRes.rows.map(a => a.id);
  const amAccRows = amIds.length
    ? (await db.query(`SELECT * FROM contract_amendment_acceptances WHERE amendment_id = ANY($1::int[])`, [amIds])).rows
    : [];
  const serAmendments = amsRes.rows.map(am => ({
    id: am.id,
    contractId: am.contract_id,
    baseVersionId: am.base_version_id,
    amendmentNumber: am.amendment_number,
    proposedById: am.proposed_by_id,
    proposedByName: usersById[am.proposed_by_id]?.name || 'User',
    reason: am.reason,
    changes: parseJsonSafe(am.changes_json, {}),
    status: am.status,
    resultingVersionId: am.resulting_version_id || null,
    createdAt: am.created_at ? new Date(am.created_at).toISOString() : null,
    resolvedAt: am.resolved_at ? new Date(am.resolved_at).toISOString() : null,
    acceptances: amAccRows
      .filter(aa => aa.amendment_id === am.id)
      .map(aa => ({
        userId: aa.user_id,
        userName: usersById[aa.user_id]?.name || 'User',
        role: aa.role,
        status: aa.status,
        note: aa.note || null,
        acceptedAt: aa.accepted_at ? new Date(aa.accepted_at).toISOString() : null,
      })),
  }));

  const nextMs = serMilestones.find(m => !['approved', 'completed'].includes(m.status)) || null;
  const doneMsCount = serMilestones.filter(m => ['approved', 'completed'].includes(m.status)).length;
  const progressPct = serMilestones.length ? Math.round((doneMsCount / serMilestones.length) * 100) : 0;
  const proj = projRes.rows[0] || {};

  return {
    contract: {
      id: contract.id,
      projectId: contract.project_id,
      projectTitle: proj.title || `Project #${contract.project_id}`,
      projectCategory: proj.category || null,
      projectStatus: proj.status || null,
      proposalId: contract.proposal_id || null,
      offerId: contract.offer_id || null,
      conversationId: conv.id,
      status: contract.status,
      agreedPrice: Number(contract.agreed_price || currentV?.totalPrice || 0),
      currency: contract.currency || 'INR',
      paymentArrangement: contract.payment_arrangement || currentV?.paymentArrangement || null,
      revisionPolicy: contract.revision_policy || currentV?.revisionPolicy || null,
      currentVersionId: contract.current_version_id,
      latestVersionNumber: contract.latest_version_number || 1,
      startDate: contract.start_date ? new Date(contract.start_date).toISOString() : null,
      expectedCompletionDate: contract.expected_completion_date ? new Date(contract.expected_completion_date).toISOString() : null,
      activatedAt: contract.activated_at ? new Date(contract.activated_at).toISOString() : null,
      closedAt: contract.closed_at ? new Date(contract.closed_at).toISOString() : null,
      closureNotes: contract.closure_notes || null,
      client,
      freelancer,
      viewerRole: user.id === contract.client_id ? 'client' : 'freelancer',
      progressPct,
      nextMilestone: nextMs,
    },
    acceptanceState: {
      clientAccepted,
      freelancerAccepted,
      acceptedByCurrentUser: acceptedByMe,
      bothAccepted: clientAccepted && freelancerAccepted,
      records: curAccs,
    },
    currentVersion: currentV,
    versions: serVersions,
    amendments: serAmendments,
    milestones: serMilestones,
    submissions: serSubmissions,
    payments: serPayments,
    messages: msgsRes.rows.map(m => ({
      id: m.id,
      senderId: m.sender_id,
      senderName: usersById[m.sender_id]?.name || 'User',
      senderRole: usersById[m.sender_id]?.role || 'user',
      messageType: m.message_type || 'user',
      eventType: m.event_type || null,
      message: m.message,
      createdAt: m.created_at ? new Date(m.created_at).toISOString() : null,
    })),
    activityHistory: logsRes.rows.map(l => ({
      id: l.id,
      eventType: l.event_type,
      title: l.title,
      description: l.description,
      actorId: l.actor_id,
      actorName: l.actor_id && usersById[l.actor_id] ? usersById[l.actor_id].name : 'System',
      metadata: parseJsonSafe(l.metadata_json, null),
      createdAt: l.created_at ? new Date(l.created_at).toISOString() : null,
    })),
    notifications: notifsRes.rows.map(n => ({
      id: n.id,
      title: n.title,
      content: n.content,
      type: n.type,
      linkUrl: n.link_url || null,
      isRead: Boolean(n.is_read),
      createdAt: n.created_at ? new Date(n.created_at).toISOString() : null,
    })),
    closureSummary,
  };
}

export async function generateContractFromOfferInDb(user, { offerId, contractId = null }) {
  const db = getDbPool();
  const oid = parseInt(offerId, 10);
  const oRes = await db.query(`SELECT * FROM offers WHERE id = $1 LIMIT 1`, [oid]);
  const offer = oRes.rows[0];
  if (!offer) throw httpErr('Offer not found', 404);
  if (user.id !== offer.client_id && user.id !== offer.freelancer_id) {
    throw httpErr('Unauthorized to generate contract for this offer', 403);
  }
  if (offer.status !== 'Accepted' || !offer.accepted_version_id) {
    throw httpErr('Offer terms must be formally accepted before generating a contract draft.', 400);
  }

  const ovRes = await db.query(`SELECT * FROM offer_versions WHERE id = $1 LIMIT 1`, [offer.accepted_version_id]);
  const offerVer = ovRes.rows[0];
  if (!offerVer) throw httpErr('Accepted offer version not found', 404);

  const msRows = (
    await db.query(`SELECT * FROM offer_milestones WHERE offer_version_id = $1 ORDER BY sort_order ASC, id ASC`, [offerVer.id])
  ).rows;
  const projRow = (await db.query(`SELECT * FROM projects WHERE id = $1 LIMIT 1`, [offer.project_id])).rows[0];
  const [clientSummary, freelancerSummary, clientProfRes] = await Promise.all([
    fetchUserSummary(db, offer.client_id),
    fetchUserSummary(db, offer.freelancer_id),
    db.query(`SELECT is_company_public FROM profiles WHERE user_id = $1 LIMIT 1`, [offer.client_id]),
  ]);

  const isConf = Boolean(projRow?.is_company_confidential) || clientProfRes.rows[0]?.is_company_public === false;
  const confidentialityTerms =
    'Both parties agree to treat all non-public project briefs, source code, datasets, credentials, and commercial discussions as strictly confidential during the engagement and for 24 months following closure. ' +
    (isConf
      ? 'Additionally, client company identity is marked confidential on this project and must not be disclosed publicly without written consent.'
      : 'Portfolio showcase of non-confidential completed work requires mutual written permission.');
  const cancellationTerms =
    'Either party may request contract termination before completion with written notice recorded in the workspace. Work completed and approved up to the cancellation date remains payable per agreed milestone values; undelivered or unstarted milestones are cancelled without further liability.';
  const disputeTerms =
    'In the event of a deliverable or payment discrepancy, both parties agree to first attempt good-faith resolution using written milestone feedback and activity logs within 7 business days before escalating to platform dispute review.';
  const ipOwnershipTerms =
    'Upon full payment confirmation for an approved milestone or final contract deliverable, all intellectual property rights in the custom deliverables created specifically for this engagement transfer to the Client, excluding pre-existing open-source libraries or freelancer background tools disclosed in writing.';
  const acceptanceMechanismNote =
    "Explicit Platform Acceptance Record: Clicking 'Accept Contract Version' records the accepting user's ID, contract version number, UTC timestamp, and acknowledgment status in the platform audit ledger. This mutual record establishes agreed workspace terms and does NOT automatically constitute a regulated electronic signature (such as eSign or qualified digital signature) under local statutory law.";

  const msSnapshot = msRows.map(m => ({
    sort_order: m.sort_order,
    title: m.title,
    description: m.description,
    deliverables: m.deliverables,
    amount: Number(m.amount),
    due_date: m.due_date ? new Date(m.due_date).toISOString() : null,
  }));

  const existingRes = contractId
    ? await db.query(`SELECT * FROM contracts WHERE id = $1 LIMIT 1`, [parseInt(contractId, 10)])
    : await db.query(`SELECT * FROM contracts WHERE offer_id = $1 ORDER BY id DESC LIMIT 1`, [offer.id]);
  const existing = existingRes.rows[0] || null;

  if (existing) {
    if (user.id !== existing.client_id && user.id !== existing.freelancer_id) throw httpErr('Unauthorized', 403);
    if (['active', 'completed'].includes(existing.status)) {
      throw httpErr('This contract is already active or completed. Use the formal amendment workflow for changes.', 409);
    }
    if (existing.current_version_id) {
      const cvRes = await db.query(`SELECT * FROM contract_versions WHERE id = $1 LIMIT 1`, [existing.current_version_id]);
      const cv = cvRes.rows[0];
      if (cv && cv.source_offer_version_id === offerVer.id && cv.status === 'pending_acceptance') {
        return getContractWorkspaceFromDb(existing.id, user);
      }
    }
  }

  const client = await db.connect();
  let targetContractId = existing?.id || null;
  try {
    await client.query('BEGIN');
    let nextNum = 1;
    if (existing) {
      if (existing.current_version_id) {
        await client.query(
          `UPDATE contract_versions SET status = 'superseded' WHERE id = $1 AND status = 'pending_acceptance'`,
          [existing.current_version_id]
        );
      }
      nextNum = Number(existing.latest_version_number || 1) + 1;
      await client.query(
        `UPDATE contracts
         SET latest_version_number = $1, status = 'pending_acceptance', agreed_price = $2, currency = $3,
             payment_arrangement = $4, revision_policy = $5, start_date = $6, expected_completion_date = $7, updated_at = NOW()
         WHERE id = $8`,
        [
          nextNum,
          Number(offerVer.total_price),
          offerVer.currency,
          offerVer.payment_arrangement,
          offerVer.revision_policy,
          offerVer.estimated_start_date,
          offerVer.completion_deadline,
          targetContractId,
        ]
      );
    } else {
      const insC = await client.query(
        `INSERT INTO contracts (
           client_id, freelancer_id, project_id, proposal_id, offer_id, latest_version_number,
           agreed_price, currency, payment_arrangement, revision_policy, status,
           start_date, expected_completion_date, created_at, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, 1, $6, $7, $8, $9, 'pending_acceptance', $10, $11, NOW(), NOW())
         RETURNING id`,
        [
          offer.client_id,
          offer.freelancer_id,
          offer.project_id,
          offer.proposal_id,
          offer.id,
          Number(offerVer.total_price),
          offerVer.currency,
          offerVer.payment_arrangement,
          offerVer.revision_policy,
          offerVer.estimated_start_date,
          offerVer.completion_deadline,
        ]
      );
      targetContractId = insC.rows[0].id;
    }

    const insV = await client.query(
      `INSERT INTO contract_versions (
         contract_id, version_number, source_offer_version_id, created_by_id, status, is_locked,
         project_title, client_details_json, freelancer_details_json, scope_summary, deliverables,
         total_price, currency, estimated_start_date, completion_deadline, milestones_snapshot_json,
         revision_policy, payment_arrangement, additional_terms, cancellation_terms, dispute_terms,
         ip_ownership_terms, confidentiality_terms, acceptance_mechanism_note, created_at
       )
       VALUES ($1, $2, $3, $4, 'pending_acceptance', false, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, NOW())
       RETURNING id`,
      [
        targetContractId,
        nextNum,
        offerVer.id,
        user.id,
        projRow?.title || `Project #${offer.project_id}`,
        JSON.stringify(clientSummary || {}),
        JSON.stringify(freelancerSummary || {}),
        offerVer.scope_summary,
        offerVer.deliverables,
        Number(offerVer.total_price),
        offerVer.currency,
        offerVer.estimated_start_date,
        offerVer.completion_deadline,
        JSON.stringify(msSnapshot),
        offerVer.revision_policy,
        offerVer.payment_arrangement,
        offerVer.additional_terms || null,
        cancellationTerms,
        disputeTerms,
        ipOwnershipTerms,
        confidentialityTerms,
        acceptanceMechanismNote,
      ]
    );
    const verId = insV.rows[0].id;
    await client.query(`UPDATE contracts SET current_version_id = $1, updated_at = NOW() WHERE id = $2`, [
      verId,
      targetContractId,
    ]);

    const conv = await ensureProjectConversation(client, {
      projectId: offer.project_id,
      clientId: offer.client_id,
      freelancerId: offer.freelancer_id,
      proposalId: offer.proposal_id,
      contractId: targetContractId,
    });

    await logActivity(client, {
      projectId: offer.project_id,
      proposalId: offer.proposal_id,
      conversationId: conv.id,
      offerId: offer.id,
      contractId: targetContractId,
      actorId: user.id,
      eventType: 'contract_draft_generated',
      title: `Contract Draft v${nextNum} Generated`,
      description: `Contract v${nextNum} generated from accepted Offer v${offerVer.version_number} for formal review and dual acceptance.`,
      metadata: { contract_id: targetContractId, version_number: nextNum },
      clientId: offer.client_id,
      freelancerId: offer.freelancer_id,
    });

    for (const uid of [offer.client_id, offer.freelancer_id]) {
      await createNotification(client, {
        userId: uid,
        title: `Contract Draft v${nextNum} Ready for Review`,
        content: `Review and accept Contract v${nextNum} for "${projRow?.title || 'Project'}" before work begins.`,
        type: 'contract_draft_ready',
        linkUrl: `/contracts/${targetContractId}/review`,
        projectId: offer.project_id,
        proposalId: offer.proposal_id,
        offerId: offer.id,
        contractId: targetContractId,
      });
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  return getContractWorkspaceFromDb(targetContractId, user);
}

export async function getContractPdfDataFromDb(contractId, user, versionId = null) {
  const ws = await getContractWorkspaceFromDb(contractId, user);
  const ver = versionId
    ? ws.versions.find(v => Number(v.id) === Number(versionId))
    : ws.currentVersion;
  if (!ver) throw httpErr('Contract version not found', 404);
  return {
    contractId: ws.contract.id,
    ...ver,
  };
}

export async function requestContractChangesInDb(contractId, user, reason) {
  const db = getDbPool();
  const cid = parseInt(contractId, 10);
  if (!String(reason || '').trim()) throw httpErr('Please explain the requested changes', 400);

  const cRes = await db.query(`SELECT * FROM contracts WHERE id = $1 LIMIT 1`, [cid]);
  const contract = cRes.rows[0];
  if (!contract) throw httpErr('Contract not found', 404);
  if (user.id !== contract.client_id && user.id !== contract.freelancer_id) throw httpErr('Unauthorized', 403);

  const vRes = await db.query(`SELECT * FROM contract_versions WHERE id = $1 LIMIT 1`, [contract.current_version_id]);
  const ver = vRes.rows[0];
  if (!ver) throw httpErr('Current contract version not found', 404);
  if (ver.is_locked || ['active', 'completed', 'closed'].includes(contract.status)) {
    throw httpErr('Active or locked contracts cannot be changed via draft revision. Propose a formal amendment instead.', 409);
  }

  await db.query(
    `UPDATE contract_versions
     SET status = 'revision_requested', change_request_note = $1, change_requested_by_id = $2, change_requested_at = NOW()
     WHERE id = $3`,
    [String(reason).trim(), user.id, ver.id]
  );
  await db.query(`UPDATE contracts SET status = 'revision_requested', updated_at = NOW() WHERE id = $1`, [cid]);

  const conv = await ensureProjectConversation(db, {
    projectId: contract.project_id,
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
    proposalId: contract.proposal_id,
    contractId: cid,
  });
  const otherId = user.id === contract.client_id ? contract.freelancer_id : contract.client_id;

  await logActivity(db, {
    projectId: contract.project_id,
    proposalId: contract.proposal_id,
    conversationId: conv.id,
    offerId: contract.offer_id,
    contractId: cid,
    actorId: user.id,
    eventType: 'contract_revision_requested',
    title: `Changes Requested on Contract v${ver.version_number}`,
    description: `${user.name}: ${String(reason).trim()}`,
    metadata: { contract_id: cid, version_number: ver.version_number },
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
  });
  await createNotification(db, {
    userId: otherId,
    title: `Changes Requested on Contract v${ver.version_number}`,
    content: `${user.name} requested changes before acceptance: ${String(reason).trim()}`,
    type: 'contract_revision_requested',
    linkUrl: `/projects/${contract.project_id}/offers?offer_id=${contract.offer_id || ''}&contract_id=${cid}`,
    projectId: contract.project_id,
    proposalId: contract.proposal_id,
    offerId: contract.offer_id,
    contractId: cid,
  });

  return getContractWorkspaceFromDb(cid, user);
}

export async function acceptContractVersionInDb(contractId, user, payload = {}) {
  const db = getDbPool();
  const cid = parseInt(contractId, 10);
  if (payload && payload.acknowledgment_accepted === false) {
    throw httpErr('You must confirm that you have read and agree to this contract version', 400);
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const cRes = await client.query(`SELECT * FROM contracts WHERE id = $1 FOR UPDATE`, [cid]);
    const contract = cRes.rows[0];
    if (!contract) throw httpErr('Contract not found', 404);
    if (user.id !== contract.client_id && user.id !== contract.freelancer_id) {
      throw httpErr('Only contract participants may accept this contract', 403);
    }

    const targetVid = payload?.contract_version_id || contract.current_version_id;
    if (!targetVid || Number(targetVid) !== Number(contract.current_version_id)) {
      throw httpErr('You can only accept the current active draft version of this contract.', 409);
    }

    const vRes = await client.query(
      `SELECT * FROM contract_versions WHERE id = $1 AND contract_id = $2 FOR UPDATE`,
      [targetVid, cid]
    );
    const ver = vRes.rows[0];
    if (!ver) throw httpErr('Contract version not found', 404);
    if (ver.is_locked || contract.status === 'active') {
      throw httpErr('This contract version is already active and locked.', 409);
    }
    if (ver.status !== 'pending_acceptance' || !['pending_acceptance', 'draft_review'].includes(contract.status)) {
      throw httpErr(`Contract version v${ver.version_number} cannot be accepted in '${ver.status}' state.`, 400);
    }

    const dup = await client.query(
      `SELECT id FROM contract_acceptances WHERE contract_version_id = $1 AND user_id = $2 LIMIT 1`,
      [ver.id, user.id]
    );
    if (dup.rows.length) {
      throw httpErr('You have already recorded your acceptance for this contract version.', 409);
    }

    const role = user.id === contract.client_id ? 'client' : 'freelancer';
    const ackText = `I (${user.name}, ${role}) have reviewed Contract v${ver.version_number}, including milestones and payment terms, and record my platform acceptance of these exact terms.`;
    await client.query(
      `INSERT INTO contract_acceptances (contract_id, contract_version_id, user_id, role, status, acknowledgment_text, acceptance_note, accepted_at)
       VALUES ($1, $2, $3, $4, 'accepted', $5, $6, NOW())`,
      [cid, ver.id, user.id, role, ackText, payload?.acceptance_note ? String(payload.acceptance_note).trim() : null]
    );

    const accs = (
      await client.query(
        `SELECT user_id FROM contract_acceptances WHERE contract_version_id = $1 AND status = 'accepted'`,
        [ver.id]
      )
    ).rows;
    const acceptedIds = new Set(accs.map(a => a.user_id));
    const bothAccepted = acceptedIds.has(contract.client_id) && acceptedIds.has(contract.freelancer_id);

    const conv = await ensureProjectConversation(client, {
      projectId: contract.project_id,
      clientId: contract.client_id,
      freelancerId: contract.freelancer_id,
      proposalId: contract.proposal_id,
      contractId: cid,
    });
    const projTitle = (await client.query(`SELECT title FROM projects WHERE id = $1 LIMIT 1`, [contract.project_id])).rows[0]?.title || 'Project';
    const otherId = role === 'client' ? contract.freelancer_id : contract.client_id;

    if (bothAccepted) {
      await client.query(`UPDATE contract_versions SET is_locked = true, status = 'active' WHERE id = $1`, [ver.id]);
      await client.query(
        `UPDATE contracts
         SET status = 'active', activated_at = NOW(), agreed_price = $1, currency = $2,
             payment_arrangement = $3, revision_policy = $4, expected_completion_date = $5, updated_at = NOW()
         WHERE id = $6`,
        [
          Number(ver.total_price),
          ver.currency,
          ver.payment_arrangement,
          ver.revision_policy,
          ver.completion_deadline,
          cid,
        ]
      );

      const msCount = Number((await client.query(`SELECT COUNT(*) FROM milestones WHERE contract_id = $1`, [cid])).rows[0].count || 0);
      if (msCount === 0) {
        const msList = parseJsonSafe(ver.milestones_snapshot_json, []);
        for (let i = 0; i < msList.length; i++) {
          const m = msList[i];
          await client.query(
            `INSERT INTO milestones (contract_id, sort_order, title, description, deliverables, amount, deadline, status, payment_status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'not_started', 'unpaid')`,
            [
              cid,
              m.sort_order || i + 1,
              m.title,
              m.description || m.deliverables || m.title,
              m.deliverables || m.description || m.title,
              Number(m.amount),
              m.due_date ? new Date(m.due_date) : null,
            ]
          );
        }
      }

      await client.query(`UPDATE projects SET status = 'in_progress', updated_at = NOW() WHERE id = $1 AND status = 'open'`, [
        contract.project_id,
      ]);
      if (contract.proposal_id) {
        await client.query(`UPDATE proposals SET status = 'accepted' WHERE id = $1`, [contract.proposal_id]);
      }

      await logActivity(client, {
        projectId: contract.project_id,
        proposalId: contract.proposal_id,
        conversationId: conv.id,
        offerId: contract.offer_id,
        contractId: cid,
        actorId: user.id,
        eventType: 'contract_activated',
        title: `Contract v${ver.version_number} Activated & Locked`,
        description: `Both parties accepted Contract v${ver.version_number}. Workspace and milestones are now active.`,
        metadata: { contract_id: cid, version_number: ver.version_number },
        clientId: contract.client_id,
        freelancerId: contract.freelancer_id,
      });

      for (const uid of [contract.client_id, contract.freelancer_id]) {
        await createNotification(client, {
          userId: uid,
          title: `Contract v${ver.version_number} Is Now Active`,
          content: `Both parties accepted Contract v${ver.version_number} for "${projTitle}". The active contract workspace is unlocked.`,
          type: 'contract_activated',
          linkUrl: `/contracts/${cid}`,
          projectId: contract.project_id,
          proposalId: contract.proposal_id,
          offerId: contract.offer_id,
          contractId: cid,
        });
      }
    } else {
      await logActivity(client, {
        projectId: contract.project_id,
        proposalId: contract.proposal_id,
        conversationId: conv.id,
        offerId: contract.offer_id,
        contractId: cid,
        actorId: user.id,
        eventType: 'contract_accepted',
        title: `Contract v${ver.version_number} Accepted by ${role === 'client' ? 'Client' : 'Freelancer'}`,
        description: `${user.name} accepted Contract v${ver.version_number}. Waiting for the other party to review and accept.`,
        metadata: { contract_id: cid, version_number: ver.version_number },
        clientId: contract.client_id,
        freelancerId: contract.freelancer_id,
      });
      await createNotification(client, {
        userId: otherId,
        title: `${role === 'client' ? 'Client' : 'Freelancer'} Accepted Contract v${ver.version_number}`,
        content: `${user.name} accepted Contract v${ver.version_number} for "${projTitle}". Review and accept to activate.`,
        type: 'contract_accepted',
        linkUrl: `/contracts/${cid}/review`,
        projectId: contract.project_id,
        proposalId: contract.proposal_id,
        offerId: contract.offer_id,
        contractId: cid,
      });
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  return getContractWorkspaceFromDb(cid, user);
}

export async function proposeContractAmendmentInDb(contractId, user, payload) {
  const db = getDbPool();
  const cid = parseInt(contractId, 10);
  const cRes = await db.query(`SELECT * FROM contracts WHERE id = $1 LIMIT 1`, [cid]);
  const contract = cRes.rows[0];
  if (!contract) throw httpErr('Contract not found', 404);
  if (user.id !== contract.client_id && user.id !== contract.freelancer_id) throw httpErr('Unauthorized', 403);
  if (contract.status !== 'active') throw httpErr('Amendments can only be proposed for active locked contracts', 409);
  if (!String(payload.reason || '').trim()) throw httpErr('Amendment reason is required', 400);

  const openRes = await db.query(
    `SELECT id FROM contract_amendments WHERE contract_id = $1 AND status = 'pending_acceptance' LIMIT 1`,
    [cid]
  );
  if (openRes.rows.length) {
    throw httpErr('Resolve the existing pending amendment before proposing another', 409);
  }

  const { total, startDt, endDt, parsedMilestones } = validateOfferTerms({
    scopeSummary: payload.scope_summary,
    deliverables: payload.deliverables,
    totalPrice: payload.total_price,
    estimatedStartDate: payload.estimated_start_date,
    completionDeadline: payload.completion_deadline,
    revisionPolicy: payload.revision_policy,
    paymentArrangement: payload.payment_arrangement,
    milestones: payload.milestones,
  });

  const lastNum = Number(
    (await db.query(`SELECT COALESCE(MAX(amendment_number), 0) as m FROM contract_amendments WHERE contract_id = $1`, [cid])).rows[0].m || 0
  );
  const amNum = lastNum + 1;
  const changesObj = {
    scope_summary: String(payload.scope_summary).trim(),
    deliverables: String(payload.deliverables).trim(),
    total_price: total,
    currency: String(payload.currency || contract.currency || 'INR').toUpperCase(),
    estimated_start_date: startDt.toISOString(),
    completion_deadline: endDt.toISOString(),
    revision_policy: String(payload.revision_policy || '').trim(),
    payment_arrangement: String(payload.payment_arrangement).trim(),
    additional_terms: String(payload.additional_terms || '').trim() || null,
    milestones: parsedMilestones.map((m, i) => ({
      id: payload.milestones[i]?.id || null,
      sort_order: m.sortOrder,
      title: m.title,
      description: m.description,
      deliverables: m.deliverables,
      amount: m.amount,
      due_date: m.dueDate.toISOString(),
    })),
  };

  const insAm = await db.query(
    `INSERT INTO contract_amendments (contract_id, base_version_id, amendment_number, proposed_by_id, reason, changes_json, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'pending_acceptance', NOW())
     RETURNING id`,
    [cid, contract.current_version_id, amNum, user.id, String(payload.reason).trim(), JSON.stringify(changesObj)]
  );
  const amId = insAm.rows[0].id;
  const role = user.id === contract.client_id ? 'client' : 'freelancer';
  await db.query(
    `INSERT INTO contract_amendment_acceptances (amendment_id, user_id, role, status, note, accepted_at)
     VALUES ($1, $2, $3, 'accepted', 'Proposed amendment', NOW())`,
    [amId, user.id, role]
  );

  const otherId = role === 'client' ? contract.freelancer_id : contract.client_id;
  const conv = await ensureProjectConversation(db, {
    projectId: contract.project_id,
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
    proposalId: contract.proposal_id,
    contractId: cid,
  });
  await logActivity(db, {
    projectId: contract.project_id,
    proposalId: contract.proposal_id,
    conversationId: conv.id,
    contractId: cid,
    actorId: user.id,
    eventType: 'amendment_proposed',
    title: `Contract Amendment #${amNum} Proposed`,
    description: `${user.name} proposed an amendment: ${String(payload.reason).trim()}`,
    metadata: { contract_id: cid, amendment_id: amId },
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
  });
  await createNotification(db, {
    userId: otherId,
    title: `Contract Amendment #${amNum} Proposed`,
    content: `${user.name} proposed a formal amendment requiring your acceptance.`,
    type: 'contract_amended',
    linkUrl: `/contracts/${cid}`,
    projectId: contract.project_id,
    contractId: cid,
  });

  return getContractWorkspaceFromDb(cid, user);
}

export async function respondToAmendmentInDb(contractId, amendmentId, user, payload) {
  const db = getDbPool();
  const cid = parseInt(contractId, 10);
  const aid = parseInt(amendmentId, 10);
  const action = String(payload?.action || '').toLowerCase().trim();
  if (!['accept', 'decline'].includes(action)) throw httpErr("Action must be 'accept' or 'decline'", 400);

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const cRes = await client.query(`SELECT * FROM contracts WHERE id = $1 FOR UPDATE`, [cid]);
    const contract = cRes.rows[0];
    if (!contract) throw httpErr('Contract not found', 404);
    if (user.id !== contract.client_id && user.id !== contract.freelancer_id) throw httpErr('Unauthorized', 403);

    const amRes = await client.query(
      `SELECT * FROM contract_amendments WHERE id = $1 AND contract_id = $2 FOR UPDATE`,
      [aid, cid]
    );
    const am = amRes.rows[0];
    if (!am || am.status !== 'pending_acceptance') {
      throw httpErr('Amendment not found or no longer pending acceptance', 400);
    }

    const dup = await client.query(
      `SELECT id FROM contract_amendment_acceptances WHERE amendment_id = $1 AND user_id = $2 LIMIT 1`,
      [aid, user.id]
    );
    if (dup.rows.length) throw httpErr('You have already responded to this amendment', 409);

    const role = user.id === contract.client_id ? 'client' : 'freelancer';
    const otherId = role === 'client' ? contract.freelancer_id : contract.client_id;
    const conv = await ensureProjectConversation(client, {
      projectId: contract.project_id,
      clientId: contract.client_id,
      freelancerId: contract.freelancer_id,
      proposalId: contract.proposal_id,
      contractId: cid,
    });

    if (action === 'decline') {
      await client.query(
        `INSERT INTO contract_amendment_acceptances (amendment_id, user_id, role, status, note, accepted_at)
         VALUES ($1, $2, $3, 'declined', $4, NOW())`,
        [aid, user.id, role, payload?.note || null]
      );
      await client.query(`UPDATE contract_amendments SET status = 'declined', resolved_at = NOW() WHERE id = $1`, [aid]);
      await logActivity(client, {
        projectId: contract.project_id,
        conversationId: conv.id,
        contractId: cid,
        actorId: user.id,
        eventType: 'amendment_declined',
        title: `Contract Amendment #${am.amendment_number} Declined`,
        description: `${user.name} declined Amendment #${am.amendment_number}. Original locked contract remains unchanged.`,
        clientId: contract.client_id,
        freelancerId: contract.freelancer_id,
      });
      await createNotification(client, {
        userId: otherId,
        title: `Amendment #${am.amendment_number} Declined`,
        content: `${user.name} declined Amendment #${am.amendment_number}.`,
        type: 'contract_amended',
        linkUrl: `/contracts/${cid}`,
        projectId: contract.project_id,
        contractId: cid,
      });
      await client.query('COMMIT');
      return getContractWorkspaceFromDb(cid, user);
    }

    await client.query(
      `INSERT INTO contract_amendment_acceptances (amendment_id, user_id, role, status, note, accepted_at)
       VALUES ($1, $2, $3, 'accepted', $4, NOW())`,
      [aid, user.id, role, payload?.note || null]
    );
    const accRows = (
      await client.query(
        `SELECT user_id FROM contract_amendment_acceptances WHERE amendment_id = $1 AND status = 'accepted'`,
        [aid]
      )
    ).rows;
    const accIds = new Set(accRows.map(a => a.user_id));

    if (accIds.has(contract.client_id) && accIds.has(contract.freelancer_id)) {
      const baseVer = (await client.query(`SELECT * FROM contract_versions WHERE id = $1 LIMIT 1`, [contract.current_version_id])).rows[0];
      if (baseVer) {
        await client.query(`UPDATE contract_versions SET status = 'superseded' WHERE id = $1`, [baseVer.id]);
      }
      const changes = parseJsonSafe(am.changes_json, {});
      const nextNum = Number(contract.latest_version_number || 1) + 1;

      const insV = await client.query(
        `INSERT INTO contract_versions (
           contract_id, version_number, source_offer_version_id, amendment_id, created_by_id, status, is_locked,
           project_title, client_details_json, freelancer_details_json, scope_summary, deliverables,
           total_price, currency, estimated_start_date, completion_deadline, milestones_snapshot_json,
           revision_policy, payment_arrangement, additional_terms, cancellation_terms, dispute_terms,
           ip_ownership_terms, confidentiality_terms, acceptance_mechanism_note, created_at
         )
         VALUES ($1, $2, $3, $4, $5, 'active', true, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, NOW())
         RETURNING id`,
        [
          cid,
          nextNum,
          baseVer?.source_offer_version_id || null,
          aid,
          user.id,
          baseVer?.project_title || `Contract #${cid}`,
          baseVer?.client_details_json || '{}',
          baseVer?.freelancer_details_json || '{}',
          changes.scope_summary,
          changes.deliverables,
          Number(changes.total_price),
          changes.currency,
          new Date(changes.estimated_start_date),
          new Date(changes.completion_deadline),
          JSON.stringify(changes.milestones || []),
          changes.revision_policy,
          changes.payment_arrangement,
          changes.additional_terms || null,
          baseVer?.cancellation_terms || '',
          baseVer?.dispute_terms || '',
          baseVer?.ip_ownership_terms || '',
          baseVer?.confidentiality_terms || '',
          baseVer?.acceptance_mechanism_note || '',
        ]
      );
      const newVid = insV.rows[0].id;
      await client.query(
        `UPDATE contracts
         SET current_version_id = $1, latest_version_number = $2, agreed_price = $3, currency = $4,
             payment_arrangement = $5, revision_policy = $6, expected_completion_date = $7, updated_at = NOW()
         WHERE id = $8`,
        [
          newVid,
          nextNum,
          Number(changes.total_price),
          changes.currency,
          changes.payment_arrangement,
          changes.revision_policy,
          new Date(changes.completion_deadline),
          cid,
        ]
      );

      const exMsRows = (await client.query(`SELECT * FROM milestones WHERE contract_id = $1`, [cid])).rows;
      const exMap = new Map(exMsRows.map(m => [m.id, m]));
      for (const m of changes.milestones || []) {
        const em = m.id ? exMap.get(Number(m.id)) : null;
        if (em) {
          if (!['approved', 'completed', 'paid'].includes(em.status) && em.payment_status !== 'confirmed') {
            await client.query(
              `UPDATE milestones SET title = $1, description = $2, deliverables = $3, amount = $4, deadline = $5, sort_order = $6 WHERE id = $7`,
              [m.title, m.description || m.deliverables, m.deliverables, Number(m.amount), new Date(m.due_date), m.sort_order, em.id]
            );
          }
        } else {
          await client.query(
            `INSERT INTO milestones (contract_id, sort_order, title, description, deliverables, amount, deadline, status, payment_status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'not_started', 'unpaid')`,
            [cid, m.sort_order, m.title, m.description || m.deliverables, m.deliverables, Number(m.amount), new Date(m.due_date)]
          );
        }
      }

      await client.query(
        `UPDATE contract_amendments SET status = 'accepted', resulting_version_id = $1, resolved_at = NOW() WHERE id = $2`,
        [newVid, aid]
      );

      await logActivity(client, {
        projectId: contract.project_id,
        conversationId: conv.id,
        contractId: cid,
        actorId: user.id,
        eventType: 'amendment_accepted',
        title: `Amendment #${am.amendment_number} Accepted — Contract v${nextNum} Active`,
        description: `Both parties accepted Amendment #${am.amendment_number}. Locked Contract v${nextNum} is now active.`,
        metadata: { contract_id: cid, version_number: nextNum, amendment_id: aid },
        clientId: contract.client_id,
        freelancerId: contract.freelancer_id,
      });
      for (const uid of [contract.client_id, contract.freelancer_id]) {
        await createNotification(client, {
          userId: uid,
          title: `Contract Updated to v${nextNum}`,
          content: `Amendment #${am.amendment_number} was accepted by both parties.`,
          type: 'contract_amended',
          linkUrl: `/contracts/${cid}`,
          projectId: contract.project_id,
          contractId: cid,
        });
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  return getContractWorkspaceFromDb(cid, user);
}

export async function getContractClosureSummaryFromDb(contractId, user) {
  const db = getDbPool();
  const cid = parseInt(contractId, 10);
  const cRes = await db.query(`SELECT * FROM contracts WHERE id = $1 LIMIT 1`, [cid]);
  const contract = cRes.rows[0];
  if (!contract) throw httpErr('Contract not found', 404);
  if (user.id !== contract.client_id && user.id !== contract.freelancer_id) throw httpErr('Unauthorized', 403);
  return computeClosureSummary(db, contract);
}

export async function closeContractInDb(contractId, user, closureNotes = null) {
  const db = getDbPool();
  const cid = parseInt(contractId, 10);
  const cRes = await db.query(`SELECT * FROM contracts WHERE id = $1 LIMIT 1`, [cid]);
  const contract = cRes.rows[0];
  if (!contract) throw httpErr('Contract not found', 404);
  if (user.id !== contract.client_id) throw httpErr('Only the contract client can close the contract', 403);
  if (contract.status === 'completed') return getContractWorkspaceFromDb(cid, user);

  const summary = await computeClosureSummary(db, contract);
  if (!summary.canClose) {
    throw httpErr(`Cannot close contract yet: ${summary.blockingReasons.join('; ')}`, 400);
  }

  await db.query(
    `UPDATE contracts SET status = 'completed', closed_at = NOW(), closed_by_id = $1, closure_notes = $2, updated_at = NOW() WHERE id = $3`,
    [user.id, closureNotes ? String(closureNotes).trim() : null, cid]
  );
  if (contract.current_version_id) {
    await db.query(`UPDATE contract_versions SET status = 'closed' WHERE id = $1`, [contract.current_version_id]);
  }
  await db.query(`UPDATE projects SET status = 'completed', updated_at = NOW() WHERE id = $1`, [contract.project_id]);

  const projTitle = (await db.query(`SELECT title FROM projects WHERE id = $1 LIMIT 1`, [contract.project_id])).rows[0]?.title || 'Project';
  const conv = await ensureProjectConversation(db, {
    projectId: contract.project_id,
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
    proposalId: contract.proposal_id,
    contractId: cid,
  });

  await logActivity(db, {
    projectId: contract.project_id,
    proposalId: contract.proposal_id,
    conversationId: conv.id,
    contractId: cid,
    actorId: user.id,
    eventType: 'contract_closed',
    title: 'Contract & Project Closed',
    description: `${user.name} closed Contract #${cid} (v${contract.latest_version_number || 1}) with all milestones and payments resolved.`,
    metadata: { contract_id: cid, final_version: contract.latest_version_number || 1 },
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
  });
  for (const uid of [contract.client_id, contract.freelancer_id]) {
    await createNotification(db, {
      userId: uid,
      title: 'Contract Completed & Closed',
      content: `Contract #${cid} for "${projTitle}" has been closed. All history remains preserved.`,
      type: 'contract_closed',
      linkUrl: `/contracts/${cid}`,
      projectId: contract.project_id,
      contractId: cid,
    });
  }

  return getContractWorkspaceFromDb(cid, user);
}

async function assertMilestoneParticipant(db, milestoneId, user, requiredRole = null) {
  const mid = parseInt(milestoneId, 10);
  if (isNaN(mid)) throw httpErr('Invalid milestone ID', 400);
  const mRes = await db.query(`SELECT * FROM milestones WHERE id = $1 LIMIT 1`, [mid]);
  const ms = mRes.rows[0];
  if (!ms) throw httpErr('Milestone not found', 404);
  const cRes = await db.query(`SELECT * FROM contracts WHERE id = $1 LIMIT 1`, [ms.contract_id]);
  const contract = cRes.rows[0];
  if (!contract) throw httpErr('Contract not found', 404);
  if (user.id !== contract.client_id && user.id !== contract.freelancer_id) {
    throw httpErr('Only contract participants can access this milestone', 403);
  }
  if (requiredRole === 'client' && user.id !== contract.client_id) {
    throw httpErr('Only the contract client can perform this action', 403);
  }
  if (requiredRole === 'freelancer' && user.id !== contract.freelancer_id) {
    throw httpErr('Only the contracted freelancer can perform this action', 403);
  }
  return { ms, contract };
}

function normMsStatus(raw) {
  if (raw === 'pending') return 'not_started';
  if (raw === 'paid') return 'completed';
  return raw || 'not_started';
}

export async function getMilestoneDetailFromDb(milestoneId, user) {
  const db = getDbPool();
  const { ms, contract } = await assertMilestoneParticipant(db, milestoneId, user);
  const [projRes, client, freelancer, subsRes, revsRes, paysRes] = await Promise.all([
    db.query(`SELECT title FROM projects WHERE id = $1 LIMIT 1`, [contract.project_id]),
    fetchUserSummary(db, contract.client_id),
    fetchUserSummary(db, contract.freelancer_id),
    db.query(`SELECT * FROM milestone_submissions WHERE milestone_id = $1 ORDER BY version_number DESC`, [ms.id]),
    db.query(`SELECT * FROM milestone_reviews WHERE milestone_id = $1 ORDER BY created_at DESC`, [ms.id]),
    db.query(`SELECT * FROM payments WHERE milestone_id = $1 ORDER BY created_at DESC`, [ms.id]),
  ]);

  const usersById = {};
  if (client) usersById[client.id] = client;
  if (freelancer) usersById[freelancer.id] = freelancer;

  const normStatus = normMsStatus(ms.status);
  const payStatus = ms.payment_status || (ms.status === 'paid' ? 'confirmed' : 'unpaid');

  return {
    milestone: {
      id: ms.id,
      contractId: ms.contract_id,
      projectId: contract.project_id,
      projectTitle: projRes.rows[0]?.title || `Project #${contract.project_id}`,
      sortOrder: ms.sort_order || 1,
      title: ms.title,
      description: ms.description,
      deliverables: ms.deliverables || ms.description,
      amount: Number(ms.amount || 0),
      currency: contract.currency || 'INR',
      paymentArrangement: contract.payment_arrangement,
      deadline: ms.deadline ? new Date(ms.deadline).toISOString() : null,
      status: normStatus,
      paymentStatus: payStatus,
      revisionCount: Number(ms.revision_count || 0),
      submittedAt: ms.submitted_at ? new Date(ms.submitted_at).toISOString() : null,
      approvedAt: ms.approved_at ? new Date(ms.approved_at).toISOString() : null,
      completedAt: ms.completed_at ? new Date(ms.completed_at).toISOString() : null,
    },
    contract: {
      id: contract.id,
      status: contract.status,
      agreedPrice: Number(contract.agreed_price || 0),
      currency: contract.currency || 'INR',
      paymentArrangement: contract.payment_arrangement,
      revisionPolicy: contract.revision_policy,
      latestVersionNumber: contract.latest_version_number || 1,
      client,
      freelancer,
      viewerRole: user.id === contract.client_id ? 'client' : 'freelancer',
    },
    submissions: subsRes.rows.map(s => ({
      id: s.id,
      versionNumber: s.version_number,
      submittedById: s.submitted_by_id,
      submittedByName: usersById[s.submitted_by_id]?.name || 'Freelancer',
      notes: s.notes,
      links: parseJsonSafe(s.links_json, []),
      attachments: parseJsonSafe(s.attachments_json, []),
      status: s.status,
      createdAt: s.created_at ? new Date(s.created_at).toISOString() : null,
      reviews: revsRes.rows
        .filter(r => r.submission_id === s.id)
        .map(r => ({
          id: r.id,
          decision: r.decision,
          feedback: r.feedback,
          reviewerId: r.reviewer_id,
          reviewerName: usersById[r.reviewer_id]?.name || 'Client',
          createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
        })),
    })),
    revisionHistory: revsRes.rows
      .filter(r => r.decision === 'revision_requested')
      .map(r => ({
        id: r.id,
        submissionId: r.submission_id,
        decision: r.decision,
        feedback: r.feedback,
        reviewerName: usersById[r.reviewer_id]?.name || 'Client',
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
      })),
    approvalHistory: revsRes.rows
      .filter(r => r.decision === 'approved')
      .map(r => ({
        id: r.id,
        submissionId: r.submission_id,
        decision: r.decision,
        feedback: r.feedback,
        reviewerName: usersById[r.reviewer_id]?.name || 'Client',
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
      })),
    payments: paysRes.rows.map(p => ({
      id: p.id,
      amount: Number(p.amount || 0),
      currency: p.currency || contract.currency || 'INR',
      paymentMethod: p.payment_method || p.provider || 'bank_transfer',
      paymentReference: p.payment_reference || p.provider_tx_id,
      paymentDate: p.payment_date ? new Date(p.payment_date).toISOString() : (p.created_at ? new Date(p.created_at).toISOString() : null),
      proofUrl: p.proof_url || null,
      notes: p.notes || null,
      paymentArrangement: p.payment_arrangement || contract.payment_arrangement,
      status: p.status,
      confirmationStatus: p.confirmation_status || (p.status === 'completed' ? 'confirmed' : 'pending_confirmation'),
      confirmedAt: p.confirmed_at ? new Date(p.confirmed_at).toISOString() : null,
      // Gateway payments: 10% platform fee, the rest paid out to the freelancer
      platformFee: p.platform_fee != null ? Number(p.platform_fee) : null,
      freelancerAmount: p.freelancer_amount != null ? Number(p.freelancer_amount) : null,
      splitStatus: p.split_status || null,
      confirmationNote: p.confirmation_note || null,
      createdAt: p.created_at ? new Date(p.created_at).toISOString() : null,
    })),
  };
}

export async function startMilestoneInDb(milestoneId, user) {
  const db = getDbPool();
  const { ms, contract } = await assertMilestoneParticipant(db, milestoneId, user, 'freelancer');
  if (contract.status !== 'active') throw httpErr('Contract must be active before starting milestone work', 409);
  const cur = normMsStatus(ms.status);
  if (!['not_started', 'revision_requested'].includes(cur)) {
    throw httpErr(`Cannot start work when milestone is '${cur}'`, 400);
  }
  await db.query(`UPDATE milestones SET status = 'in_progress', updated_at = NOW() WHERE id = $1`, [ms.id]);
  const conv = await ensureProjectConversation(db, {
    projectId: contract.project_id,
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
    proposalId: contract.proposal_id,
    contractId: contract.id,
  });
  await logActivity(db, {
    projectId: contract.project_id,
    conversationId: conv.id,
    contractId: contract.id,
    milestoneId: ms.id,
    actorId: user.id,
    eventType: 'milestone_started',
    title: `Milestone Started: ${ms.title}`,
    description: `${user.name} moved milestone '${ms.title}' to In Progress.`,
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
  });
  return getMilestoneDetailFromDb(ms.id, user);
}

export async function submitMilestoneInDb(milestoneId, user, payload) {
  const db = getDbPool();
  const { ms, contract } = await assertMilestoneParticipant(db, milestoneId, user, 'freelancer');
  if (contract.status !== 'active') throw httpErr('Contract must be active before submitting deliverables', 409);
  const notes = String(payload?.notes || '').trim();
  if (!notes) throw httpErr('Submission notes are required', 400);
  const cur = normMsStatus(ms.status);
  if (!['not_started', 'in_progress', 'revision_requested'].includes(cur)) {
    throw httpErr(`Cannot submit deliverables when milestone status is '${cur}'`, 400);
  }

  const lastVer = Number(
    (await db.query(`SELECT COALESCE(MAX(version_number), 0) as m FROM milestone_submissions WHERE milestone_id = $1`, [ms.id])).rows[0].m || 0
  );
  const nextVer = lastVer + 1;
  const links = (payload?.links || []).filter(l => String(l?.url || '').trim());
  const attachments = (payload?.attachments || []).filter(a => String(a?.url || a?.name || '').trim());

  const insSub = await db.query(
    `INSERT INTO milestone_submissions (milestone_id, contract_id, submitted_by_id, version_number, notes, links_json, attachments_json, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'submitted', NOW())
     RETURNING id`,
    [ms.id, contract.id, user.id, nextVer, notes, JSON.stringify(links), JSON.stringify(attachments)]
  );
  await db.query(`UPDATE milestones SET status = 'submitted', submitted_at = NOW(), updated_at = NOW() WHERE id = $1`, [ms.id]);

  const conv = await ensureProjectConversation(db, {
    projectId: contract.project_id,
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
    proposalId: contract.proposal_id,
    contractId: contract.id,
  });
  await logActivity(db, {
    projectId: contract.project_id,
    conversationId: conv.id,
    contractId: contract.id,
    milestoneId: ms.id,
    actorId: user.id,
    eventType: 'milestone_submitted',
    title: `Deliverable v${nextVer} Submitted: ${ms.title}`,
    description: `${user.name} submitted deliverables for '${ms.title}'.`,
    metadata: { milestone_id: ms.id, submission_id: insSub.rows[0].id, version_number: nextVer },
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
  });
  await createNotification(db, {
    userId: contract.client_id,
    title: `Deliverable Submitted: ${ms.title}`,
    content: `${user.name} submitted work (v${nextVer}) for '${ms.title}'. Review and approve or request revisions.`,
    type: 'milestone_submitted',
    linkUrl: `/contracts/${contract.id}/milestones/${ms.id}`,
    projectId: contract.project_id,
    contractId: contract.id,
    milestoneId: ms.id,
  });

  return getMilestoneDetailFromDb(ms.id, user);
}

export async function reviewMilestoneInDb(milestoneId, user, payload) {
  const db = getDbPool();
  const { ms, contract } = await assertMilestoneParticipant(db, milestoneId, user, 'client');
  if (contract.status !== 'active') throw httpErr('Contract must be active to review submissions', 409);
  const cur = normMsStatus(ms.status);
  if (cur !== 'submitted') throw httpErr("Only a 'submitted' milestone can be reviewed", 400);

  const decision = String(payload?.decision || '').toLowerCase().trim();
  const feedback = String(payload?.feedback || '').trim();
  if (!['approved', 'revision_requested'].includes(decision)) {
    throw httpErr("Decision must be 'approved' or 'revision_requested'", 400);
  }
  if (decision === 'revision_requested' && !feedback) {
    throw httpErr('Written feedback is required when requesting a revision', 400);
  }

  const subRes = await db.query(
    `SELECT * FROM milestone_submissions WHERE milestone_id = $1 ORDER BY version_number DESC LIMIT 1`,
    [ms.id]
  );
  const latestSub = subRes.rows[0];
  if (!latestSub) throw httpErr('No submission found for this milestone', 400);

  await db.query(
    `INSERT INTO milestone_reviews (milestone_id, submission_id, reviewer_id, decision, feedback, created_at)
     VALUES ($1, $2, $3, $4, $5, NOW())`,
    [ms.id, latestSub.id, user.id, decision, feedback || null]
  );

  const conv = await ensureProjectConversation(db, {
    projectId: contract.project_id,
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
    proposalId: contract.proposal_id,
    contractId: contract.id,
  });

  if (decision === 'approved') {
    await db.query(`UPDATE milestone_submissions SET status = 'approved' WHERE id = $1`, [latestSub.id]);
    // Do NOT alter payment_status!
    await db.query(`UPDATE milestones SET status = 'approved', approved_at = NOW(), updated_at = NOW() WHERE id = $1`, [ms.id]);
    await logActivity(db, {
      projectId: contract.project_id,
      conversationId: conv.id,
      contractId: contract.id,
      milestoneId: ms.id,
      actorId: user.id,
      eventType: 'milestone_approved',
      title: `Milestone Approved: ${ms.title}`,
      description: `${user.name} approved submission v${latestSub.version_number} for '${ms.title}'. Payment tracking remains separate until external payment is recorded and confirmed.`,
      metadata: { milestone_id: ms.id, submission_id: latestSub.id },
      clientId: contract.client_id,
      freelancerId: contract.freelancer_id,
    });
    await createNotification(db, {
      userId: contract.freelancer_id,
      title: `Milestone Approved: ${ms.title}`,
      content: `${user.name} approved '${ms.title}' (payment status: ${ms.payment_status || 'unpaid'}).`,
      type: 'milestone_approved',
      linkUrl: `/contracts/${contract.id}/milestones/${ms.id}`,
      projectId: contract.project_id,
      contractId: contract.id,
      milestoneId: ms.id,
    });
  } else {
    await db.query(`UPDATE milestone_submissions SET status = 'revision_requested' WHERE id = $1`, [latestSub.id]);
    await db.query(
      `UPDATE milestones SET status = 'revision_requested', revision_count = COALESCE(revision_count, 0) + 1, updated_at = NOW() WHERE id = $1`,
      [ms.id]
    );
    await logActivity(db, {
      projectId: contract.project_id,
      conversationId: conv.id,
      contractId: contract.id,
      milestoneId: ms.id,
      actorId: user.id,
      eventType: 'milestone_revision_requested',
      title: `Revision Requested: ${ms.title}`,
      description: `${user.name} requested revisions on submission v${latestSub.version_number}: ${feedback}`,
      metadata: { milestone_id: ms.id, submission_id: latestSub.id },
      clientId: contract.client_id,
      freelancerId: contract.freelancer_id,
    });
    await createNotification(db, {
      userId: contract.freelancer_id,
      title: `Revision Requested: ${ms.title}`,
      content: `${user.name} requested changes on '${ms.title}': ${feedback}`,
      type: 'milestone_revision_requested',
      linkUrl: `/contracts/${contract.id}/milestones/${ms.id}`,
      projectId: contract.project_id,
      contractId: contract.id,
      milestoneId: ms.id,
    });
  }

  return getMilestoneDetailFromDb(ms.id, user);
}

export async function completeMilestoneInDb(milestoneId, user) {
  const db = getDbPool();
  const { ms, contract } = await assertMilestoneParticipant(db, milestoneId, user, 'client');
  if (normMsStatus(ms.status) !== 'approved') {
    throw httpErr("Only an 'approved' milestone can be marked Completed", 400);
  }
  await db.query(`UPDATE milestones SET status = 'completed', completed_at = NOW(), updated_at = NOW() WHERE id = $1`, [ms.id]);
  const conv = await ensureProjectConversation(db, {
    projectId: contract.project_id,
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
    proposalId: contract.proposal_id,
    contractId: contract.id,
  });
  await logActivity(db, {
    projectId: contract.project_id,
    conversationId: conv.id,
    contractId: contract.id,
    milestoneId: ms.id,
    actorId: user.id,
    eventType: 'milestone_completed',
    title: `Milestone Completed: ${ms.title}`,
    description: `${user.name} marked milestone '${ms.title}' as Completed.`,
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
  });
  return getMilestoneDetailFromDb(ms.id, user);
}

export async function recordExternalPaymentInDb(contractId, user, payload) {
  const db = getDbPool();
  const cid = parseInt(contractId, 10);
  const cRes = await db.query(`SELECT * FROM contracts WHERE id = $1 LIMIT 1`, [cid]);
  const contract = cRes.rows[0];
  if (!contract) throw httpErr('Contract not found', 404);
  if (user.id !== contract.client_id) throw httpErr('Only the contract client can record external payments', 403);
  if (!['active', 'completed'].includes(contract.status)) {
    throw httpErr('Payments can only be recorded for active contracts', 409);
  }

  const method = String(payload?.payment_method || '').toLowerCase().trim();
  if (!['upi', 'bank_transfer', 'other'].includes(method)) {
    throw httpErr("payment_method must be 'upi', 'bank_transfer', or 'other'", 400);
  }
  const ref = String(payload?.payment_reference || '').trim();
  if (!ref) throw httpErr('Payment reference / UTR / transaction ID is required', 400);
  const amt = Number(payload?.amount);
  if (!Number.isFinite(amt) || amt <= 0) throw httpErr('Payment amount must be greater than 0', 400);
  const payDt = parseDateStrict(payload?.payment_date, 'payment_date');

  let ms = null;
  if (payload?.milestone_id) {
    const mRes = await db.query(`SELECT * FROM milestones WHERE id = $1 AND contract_id = $2 LIMIT 1`, [
      parseInt(payload.milestone_id, 10),
      cid,
    ]);
    ms = mRes.rows[0];
    if (!ms) throw httpErr('Milestone not found on this contract', 404);
  }

  const currency = String(payload?.currency || contract.currency || 'INR').toUpperCase();
  const ins = await db.query(
    `INSERT INTO payments (
       contract_id, milestone_id, amount, currency, provider, provider_tx_id, status,
       payment_method, payment_reference, payment_date, proof_url, notes, payment_arrangement,
       recorded_by_id, confirmation_status, created_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, 'recorded', $7, $8, $9, $10, $11, $12, $13, 'pending_confirmation', NOW())
     RETURNING *`,
    [
      cid,
      ms?.id || null,
      Math.round(amt * 100) / 100,
      currency,
      method,
      ref,
      method,
      ref,
      payDt,
      String(payload?.proof_url || '').trim() || null,
      String(payload?.notes || '').trim() || null,
      contract.payment_arrangement,
      user.id,
    ]
  );
  const pay = ins.rows[0];

  if (ms) {
    await db.query(`UPDATE milestones SET payment_status = 'pending_confirmation', updated_at = NOW() WHERE id = $1`, [ms.id]);
  }

  const conv = await ensureProjectConversation(db, {
    projectId: contract.project_id,
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
    proposalId: contract.proposal_id,
    contractId: cid,
  });
  const label = ms ? `milestone '${ms.title}'` : `Contract #${cid}`;
  await logActivity(db, {
    projectId: contract.project_id,
    conversationId: conv.id,
    contractId: cid,
    milestoneId: ms?.id || null,
    actorId: user.id,
    eventType: 'payment_recorded',
    title: 'External Payment Recorded',
    description: `${user.name} recorded an external ${method.toUpperCase()} payment of ${currency} ${amt.toLocaleString()} for ${label} (Ref: ${ref}). Pending freelancer receipt confirmation.`,
    metadata: { payment_id: pay.id, amount: Number(pay.amount), reference: ref },
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
  });
  await createNotification(db, {
    userId: contract.freelancer_id,
    title: 'External Payment Recorded — Confirm Receipt',
    content: `${user.name} recorded ${currency} ${amt.toLocaleString()} via ${method.toUpperCase()} (Ref: ${ref}). Please confirm once received.`,
    type: 'payment_recorded',
    linkUrl: `/contracts/${cid}?tab=payments`,
    projectId: contract.project_id,
    contractId: cid,
    milestoneId: ms?.id || null,
  });

  return {
    id: pay.id,
    contractId: pay.contract_id,
    milestoneId: pay.milestone_id,
    amount: Number(pay.amount),
    currency: pay.currency,
    paymentMethod: pay.payment_method,
    paymentReference: pay.payment_reference,
    paymentDate: pay.payment_date ? new Date(pay.payment_date).toISOString() : null,
    proofUrl: pay.proof_url,
    notes: pay.notes,
    status: pay.status,
    confirmationStatus: pay.confirmation_status,
  };
}

export async function confirmExternalPaymentInDb(paymentId, user, payload) {
  const db = getDbPool();
  const pid = parseInt(paymentId, 10);
  const pRes = await db.query(`SELECT * FROM payments WHERE id = $1 LIMIT 1`, [pid]);
  const pay = pRes.rows[0];
  if (!pay) throw httpErr('Payment record not found', 404);

  const cRes = await db.query(`SELECT * FROM contracts WHERE id = $1 LIMIT 1`, [pay.contract_id]);
  const contract = cRes.rows[0];
  if (!contract || user.id !== contract.freelancer_id) {
    throw httpErr('Only the contracted freelancer can confirm or dispute payment receipt', 403);
  }
  const action = String(payload?.action || '').toLowerCase().trim();
  const note = String(payload?.note || '').trim();
  if (!['confirm', 'dispute'].includes(action)) throw httpErr("Action must be 'confirm' or 'dispute'", 400);
  if (action === 'dispute' && !note) throw httpErr('Please explain why this payment record is disputed', 400);
  if (pay.confirmation_status === 'confirmed') throw httpErr('This payment has already been confirmed', 409);

  const ms = pay.milestone_id
    ? (await db.query(`SELECT * FROM milestones WHERE id = $1 LIMIT 1`, [pay.milestone_id])).rows[0]
    : null;
  const conv = await ensureProjectConversation(db, {
    projectId: contract.project_id,
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
    proposalId: contract.proposal_id,
    contractId: contract.id,
  });

  if (action === 'confirm') {
    await db.query(
      `UPDATE payments
       SET status = 'completed', confirmation_status = 'confirmed', confirmed_by_id = $1, confirmed_at = NOW(), confirmation_note = $2
       WHERE id = $3`,
      [user.id, note || null, pid]
    );
    if (ms) {
      const mPays = (await db.query(`SELECT id, amount, status, confirmation_status FROM payments WHERE milestone_id = $1`, [ms.id])).rows;
      const confirmedSum = mPays
        .filter(p => p.id === pid || p.confirmation_status === 'confirmed' || p.status === 'completed')
        .reduce((s, p) => s + Number(p.amount || 0), 0);
      const nextPayStatus = confirmedSum + 0.01 >= Number(ms.amount || 0) ? 'confirmed' : 'pending_confirmation';
      await db.query(`UPDATE milestones SET payment_status = $1, updated_at = NOW() WHERE id = $2`, [nextPayStatus, ms.id]);
    }

    await logActivity(db, {
      projectId: contract.project_id,
      conversationId: conv.id,
      contractId: contract.id,
      milestoneId: ms?.id || null,
      actorId: user.id,
      eventType: 'payment_confirmed',
      title: 'Payment Receipt Confirmed',
      description: `${user.name} confirmed receipt of ${pay.currency} ${Number(pay.amount).toLocaleString()} (Ref: ${pay.payment_reference}).`,
      metadata: { payment_id: pid, amount: Number(pay.amount) },
      clientId: contract.client_id,
      freelancerId: contract.freelancer_id,
    });
    await createNotification(db, {
      userId: contract.client_id,
      title: 'Payment Confirmed by Freelancer',
      content: `${user.name} confirmed receipt of ${pay.currency} ${Number(pay.amount).toLocaleString()} (Ref: ${pay.payment_reference}).`,
      type: 'payment_confirmed',
      linkUrl: `/contracts/${contract.id}?tab=payments`,
      projectId: contract.project_id,
      contractId: contract.id,
      milestoneId: ms?.id || null,
    });
    return { id: pid, status: 'completed', confirmationStatus: 'confirmed', confirmedAt: new Date().toISOString() };
  }

  await db.query(
    `UPDATE payments SET status = 'disputed', confirmation_status = 'disputed', confirmation_note = $1 WHERE id = $2`,
    [note, pid]
  );
  if (ms) {
    await db.query(`UPDATE milestones SET payment_status = 'disputed', updated_at = NOW() WHERE id = $1`, [ms.id]);
  }
  await logActivity(db, {
    projectId: contract.project_id,
    conversationId: conv.id,
    contractId: contract.id,
    milestoneId: ms?.id || null,
    actorId: user.id,
    eventType: 'payment_disputed',
    title: 'Payment Record Disputed',
    description: `${user.name} flagged payment Ref ${pay.payment_reference}: ${note}`,
    metadata: { payment_id: pid },
    clientId: contract.client_id,
    freelancerId: contract.freelancer_id,
  });
  await createNotification(db, {
    userId: contract.client_id,
    title: 'Payment Record Flagged',
    content: `${user.name} flagged payment Ref ${pay.payment_reference}: ${note}`,
    type: 'payment_disputed',
    linkUrl: `/contracts/${contract.id}?tab=payments`,
    projectId: contract.project_id,
    contractId: contract.id,
    milestoneId: ms?.id || null,
  });
  return { id: pid, status: 'disputed', confirmationStatus: 'disputed', confirmedAt: null };
}

export async function getContractReviewFromDb(contractId, user) {
  const db = getDbPool();
  const cid = parseInt(contractId, 10);
  if (isNaN(cid)) throw httpErr('Invalid contract ID', 400);

  const cRes = await db.query(`SELECT id, client_id, freelancer_id FROM contracts WHERE id = $1 LIMIT 1`, [cid]);
  const contract = cRes.rows[0];
  if (!contract) throw httpErr('Contract not found', 404);
  if (user.id !== contract.client_id && user.id !== contract.freelancer_id) {
    throw httpErr('Not authorized to view contract review', 403);
  }

  const rRes = await db.query(
    `SELECT r.id, r.contract_id, r.reviewer_id, r.reviewee_id, r.rating, r.comment, r.created_at,
            u.name AS reviewer_name
     FROM reviews r
     JOIN users u ON u.id = r.reviewer_id
     WHERE r.contract_id = $1 AND r.reviewer_id = $2
     ORDER BY r.created_at DESC, r.id DESC
     LIMIT 1`,
    [cid, user.id]
  );
  const row = rRes.rows[0];
  if (!row) return { review: null };
  return {
    review: {
      id: row.id,
      contractId: row.contract_id,
      reviewerId: row.reviewer_id,
      revieweeId: row.reviewee_id,
      reviewerName: row.reviewer_name || 'User',
      rating: Number(row.rating),
      comment: row.comment || '',
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    },
  };
}

export async function submitContractReviewInDb(contractId, user, payload) {
  const db = getDbPool();
  const cid = parseInt(contractId, 10);
  if (isNaN(cid)) throw httpErr('Invalid contract ID', 400);

  const cRes = await db.query(
    `SELECT c.*, p.title AS project_title
     FROM contracts c
     JOIN projects p ON p.id = c.project_id
     WHERE c.id = $1
     LIMIT 1`,
    [cid]
  );
  const contract = cRes.rows[0];
  if (!contract) throw httpErr('Contract not found', 404);
  if (user.id !== contract.client_id && user.id !== contract.freelancer_id) {
    throw httpErr('Only contract participants can submit a review', 403);
  }

  const rating = parseInt(payload?.rating, 10);
  if (isNaN(rating) || rating < 1 || rating > 5) {
    throw httpErr('Please select a rating between 1 and 5 stars', 400);
  }
  const comment = String(payload?.comment || '').trim();
  const revieweeId = user.id === contract.client_id ? contract.freelancer_id : contract.client_id;

  const existing = await db.query(
    `SELECT id FROM reviews WHERE contract_id = $1 AND reviewer_id = $2 ORDER BY id DESC LIMIT 1`,
    [cid, user.id]
  );

  let savedRow;
  let isNew = false;
  if (existing.rows.length > 0) {
    const upd = await db.query(
      `UPDATE reviews SET rating = $1, comment = $2 WHERE id = $3 RETURNING *`,
      [rating, comment || null, existing.rows[0].id]
    );
    savedRow = upd.rows[0];
  } else {
    isNew = true;
    const ins = await db.query(
      `INSERT INTO reviews (reviewer_id, reviewee_id, contract_id, rating, comment, created_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING *`,
      [user.id, revieweeId, cid, rating, comment || null]
    );
    savedRow = ins.rows[0];
  }

  if (isNew) {
    await createNotification(db, {
      userId: revieweeId,
      title: 'New Work Review Received',
      content: `${user.name || 'Client'} left a ${rating}-star review for "${contract.project_title}".`,
      type: 'contract_review',
      linkUrl: user.id === contract.client_id ? `/freelancer/profile` : `/client/dashboard`,
      projectId: contract.project_id,
      contractId: cid,
    }).catch(() => {});
  }

  return {
    review: {
      id: savedRow.id,
      contractId: savedRow.contract_id,
      reviewerId: savedRow.reviewer_id,
      revieweeId: savedRow.reviewee_id,
      reviewerName: user.name || 'Client',
      rating: Number(savedRow.rating),
      comment: savedRow.comment || '',
      createdAt: savedRow.created_at ? new Date(savedRow.created_at).toISOString() : new Date().toISOString(),
    },
  };
}
