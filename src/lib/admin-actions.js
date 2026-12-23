// Admin moderation actions. Every action is restricted to admins by the route
// that calls runAdminAction, is written to activity_logs, and notifies the
// people affected.
import { getDbPool } from '@/lib/db';

function httpErr(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function notify(db, { userId, title, content, type, linkUrl = null, projectId = null, proposalId = null, contractId = null, milestoneId = null }) {
  if (!userId) return;
  await db
    .query(
      `INSERT INTO notifications (user_id, title, content, type, link_url, project_id, proposal_id, contract_id, milestone_id, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, NOW())`,
      [userId, title, content, type, linkUrl, projectId, proposalId, contractId, milestoneId]
    )
    .catch(() => {});
}

async function log(db, admin, { eventType, title, description, projectId = null, proposalId = null, contractId = null, milestoneId = null, metadata = null }) {
  await db.query(
    `INSERT INTO activity_logs (project_id, proposal_id, contract_id, milestone_id, actor_id, event_type, title, description, metadata_json, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
    [projectId, proposalId, contractId, milestoneId, admin.id, eventType, title, description, metadata ? JSON.stringify(metadata) : null]
  );
}

async function one(db, sql, params, notFound) {
  const res = await db.query(sql, params);
  if (!res.rows.length) throw httpErr(notFound, 404);
  return res.rows[0];
}

const reasonSuffix = (note) => (note ? ` Reason: ${note}` : '');

// ---------- users ----------
async function userAction(db, admin, id, action, note) {
  const user = await one(db, `SELECT id, name, email, role, is_active, is_verified FROM users WHERE id = $1`, [id], 'User not found');
  if (['suspend', 'reactivate'].includes(action)) {
    if (user.id === admin.id) throw httpErr('You cannot suspend your own account', 400);
    if (String(user.role).toLowerCase() === 'admin') throw httpErr('Admin accounts cannot be suspended here', 400);
  }
  const updates = {
    suspend: ['is_active = false', 'User suspended', `${user.name} (${user.email}) was suspended.`],
    reactivate: ['is_active = true', 'User reactivated', `${user.name} (${user.email}) was reactivated.`],
    verify: ['is_verified = true', 'User verified', `${user.name} (${user.email}) was marked as verified.`],
    unverify: ['is_verified = false', 'Verification removed', `${user.name} (${user.email}) is no longer marked as verified.`],
  }[action];
  if (!updates) throw httpErr('Unknown user action', 400);
  await db.query(`UPDATE users SET ${updates[0]} WHERE id = $1`, [user.id]);
  await log(db, admin, { eventType: `admin_user_${action}`, title: updates[1], description: updates[2] + reasonSuffix(note), metadata: { user_id: user.id } });
  if (action !== 'suspend') {
    await notify(db, { userId: user.id, title: updates[1], content: `An administrator updated your account: ${updates[1].toLowerCase()}.${reasonSuffix(note)}`, type: 'admin' });
  }
  return { message: updates[1] };
}

// ---------- projects ----------
async function projectAction(db, admin, id, action, note) {
  const project = await one(db, `SELECT id, title, status, client_id FROM projects WHERE id = $1`, [id], 'Project not found');
  if (action === 'close') {
    if (project.status !== 'open') throw httpErr('Only open projects can be closed', 409);
    await db.query(`UPDATE projects SET status = 'cancelled', updated_at = NOW() WHERE id = $1`, [id]);
    await log(db, admin, { eventType: 'admin_project_closed', title: 'Project closed by admin', description: `"${project.title}" was closed.${reasonSuffix(note)}`, projectId: id });
    await notify(db, { userId: project.client_id, title: 'Project closed by an administrator', content: `Your project "${project.title}" was closed and no longer accepts proposals.${reasonSuffix(note)}`, type: 'admin', projectId: id });
    return { message: 'Project closed' };
  }
  if (action === 'reopen') {
    if (project.status !== 'cancelled') throw httpErr('Only cancelled projects can be reopened', 409);
    await db.query(`UPDATE projects SET status = 'open', updated_at = NOW() WHERE id = $1`, [id]);
    await log(db, admin, { eventType: 'admin_project_reopened', title: 'Project reopened by admin', description: `"${project.title}" was reopened.${reasonSuffix(note)}`, projectId: id });
    await notify(db, { userId: project.client_id, title: 'Project reopened', content: `Your project "${project.title}" is open for proposals again.`, type: 'admin', projectId: id });
    return { message: 'Project reopened' };
  }
  throw httpErr('Unknown project action', 400);
}

// ---------- reports ----------
async function reportAction(db, admin, id, action, note) {
  const report = await one(
    db,
    `SELECT r.id, r.project_id, r.reason, pj.title, pj.status, pj.client_id
     FROM project_reports r LEFT JOIN projects pj ON pj.id = r.project_id WHERE r.id = $1`,
    [id],
    'Report not found'
  );
  if (action === 'dismiss') {
    await db.query(`DELETE FROM project_reports WHERE id = $1`, [id]);
    await log(db, admin, { eventType: 'admin_report_dismissed', title: 'Report dismissed', description: `Report on "${report.title}" (${report.reason}) was dismissed.${reasonSuffix(note)}`, projectId: report.project_id });
    return { message: 'Report dismissed' };
  }
  if (action === 'takedown') {
    if (report.status === 'open') {
      await db.query(`UPDATE projects SET status = 'cancelled', updated_at = NOW() WHERE id = $1`, [report.project_id]);
    }
    const removed = await db.query(`DELETE FROM project_reports WHERE project_id = $1`, [report.project_id]);
    await log(db, admin, {
      eventType: 'admin_project_taken_down',
      title: 'Reported project taken down',
      description: `"${report.title}" was taken down after ${removed.rowCount} report(s) (${report.reason}).${reasonSuffix(note)}`,
      projectId: report.project_id,
    });
    await notify(db, { userId: report.client_id, title: 'Project taken down', content: `Your project "${report.title}" was taken down after a review of user reports.${reasonSuffix(note)}`, type: 'admin', projectId: report.project_id });
    return { message: 'Project taken down' };
  }
  throw httpErr('Unknown report action', 400);
}

// ---------- proposals ----------
async function proposalAction(db, admin, id, action, note) {
  if (action !== 'reject') throw httpErr('Unknown proposal action', 400);
  const pr = await one(
    db,
    `SELECT pr.id, pr.status, pr.freelancer_id, pr.project_id, pj.title FROM proposals pr LEFT JOIN projects pj ON pj.id = pr.project_id WHERE pr.id = $1`,
    [id],
    'Proposal not found'
  );
  if (!['pending', 'shortlisted'].includes(pr.status)) throw httpErr('Only pending or shortlisted proposals can be rejected', 409);
  await db.query(`UPDATE proposals SET status = 'rejected' WHERE id = $1`, [id]);
  await log(db, admin, { eventType: 'admin_proposal_rejected', title: 'Proposal removed by admin', description: `Proposal #${id} on "${pr.title}" was rejected.${reasonSuffix(note)}`, projectId: pr.project_id, proposalId: id });
  await notify(db, { userId: pr.freelancer_id, title: 'Proposal removed by an administrator', content: `Your proposal for "${pr.title}" was removed.${reasonSuffix(note)}`, type: 'admin', projectId: pr.project_id, proposalId: id });
  return { message: 'Proposal rejected' };
}

// ---------- contracts ----------
async function contractAction(db, admin, id, action, note) {
  if (action !== 'cancel') throw httpErr('Unknown contract action', 400);
  if (!note) throw httpErr('Give a reason for cancelling the contract', 400);
  const c = await one(
    db,
    `SELECT c.id, c.status, c.client_id, c.freelancer_id, c.project_id, pj.title FROM contracts c LEFT JOIN projects pj ON pj.id = c.project_id WHERE c.id = $1`,
    [id],
    'Contract not found'
  );
  if (['completed', 'cancelled'].includes(c.status)) throw httpErr(`This contract is already ${c.status}`, 409);
  await db.query(`UPDATE contracts SET status = 'cancelled' WHERE id = $1`, [id]);
  await log(db, admin, { eventType: 'admin_contract_cancelled', title: 'Contract cancelled by admin', description: `Contract #${id} for "${c.title}" was cancelled. Reason: ${note}`, projectId: c.project_id, contractId: id });
  for (const userId of [c.client_id, c.freelancer_id]) {
    await notify(db, { userId, title: 'Contract cancelled by an administrator', content: `The contract for "${c.title}" was cancelled. Reason: ${note}`, type: 'admin', projectId: c.project_id, contractId: id });
  }
  return { message: 'Contract cancelled' };
}

// ---------- disputed payments ----------
async function paymentAction(db, admin, id, action, note) {
  if (!['confirm', 'reject'].includes(action)) throw httpErr('Unknown payment action', 400);
  if (!note) throw httpErr('Give a reason for the decision', 400);
  const pay = await one(
    db,
    `SELECT pay.*, c.client_id, c.freelancer_id, c.project_id, pj.title
     FROM payments pay
     LEFT JOIN contracts c ON c.id = pay.contract_id
     LEFT JOIN projects pj ON pj.id = c.project_id
     WHERE pay.id = $1`,
    [id],
    'Payment record not found'
  );
  if (pay.confirmation_status !== 'disputed') throw httpErr('Only disputed payments can be resolved', 409);

  if (action === 'confirm') {
    await db.query(
      `UPDATE payments SET status = 'completed', confirmation_status = 'confirmed', confirmed_by_id = $1, confirmed_at = NOW(),
              confirmation_note = $2 WHERE id = $3`,
      [admin.id, `Resolved by admin: ${note}`, id]
    );
  } else {
    await db.query(
      `UPDATE payments SET status = 'failed', confirmation_status = 'rejected', confirmed_by_id = $1, confirmed_at = NOW(),
              confirmation_note = $2 WHERE id = $3`,
      [admin.id, `Rejected by admin: ${note}`, id]
    );
  }

  // Recompute the milestone's payment status from its remaining payment records.
  if (pay.milestone_id) {
    const ms = (await db.query(`SELECT id, amount FROM milestones WHERE id = $1`, [pay.milestone_id])).rows[0];
    if (ms) {
      const pays = (await db.query(`SELECT amount, status, confirmation_status FROM payments WHERE milestone_id = $1`, [ms.id])).rows;
      const confirmed = pays.filter((p) => p.confirmation_status === 'confirmed').reduce((s, p) => s + Number(p.amount || 0), 0);
      const next = confirmed + 0.01 >= Number(ms.amount || 0)
        ? 'confirmed'
        : pays.some((p) => p.confirmation_status === 'disputed')
        ? 'disputed'
        : pays.some((p) => p.confirmation_status === 'pending_confirmation')
        ? 'pending_confirmation'
        : 'unpaid';
      await db.query(`UPDATE milestones SET payment_status = $1, updated_at = NOW() WHERE id = $2`, [next, ms.id]);
    }
  }

  const amount = `${pay.currency || 'INR'} ${Number(pay.amount || 0).toLocaleString()}`;
  const outcome = action === 'confirm' ? 'confirmed as paid' : 'rejected as not paid';
  await log(db, admin, {
    eventType: `admin_payment_${action === 'confirm' ? 'confirmed' : 'rejected'}`,
    title: 'Payment dispute resolved',
    description: `Payment ${pay.payment_reference || `#${id}`} (${amount}) was ${outcome}. Reason: ${note}`,
    projectId: pay.project_id,
    contractId: pay.contract_id,
    milestoneId: pay.milestone_id,
    metadata: { payment_id: id, outcome: action },
  });
  for (const userId of [pay.client_id, pay.freelancer_id]) {
    await notify(db, {
      userId,
      title: 'Payment dispute resolved',
      content: `An administrator reviewed the disputed payment ${pay.payment_reference || ''} (${amount}) for "${pay.title}" and ${outcome}. Reason: ${note}`,
      type: 'admin',
      linkUrl: pay.contract_id ? `/contracts/${pay.contract_id}?tab=payments` : null,
      projectId: pay.project_id,
      contractId: pay.contract_id,
      milestoneId: pay.milestone_id,
    });
  }
  return { message: 'Dispute resolved' };
}

const HANDLERS = {
  user: userAction,
  project: projectAction,
  report: reportAction,
  proposal: proposalAction,
  contract: contractAction,
  payment: paymentAction,
};

export async function runAdminAction(admin, { target, id, action, note }) {
  const handler = HANDLERS[target];
  if (!handler) throw httpErr('Unknown action target', 400);
  const rid = parseInt(id, 10);
  if (isNaN(rid) || rid <= 0) throw httpErr('A valid record id is required', 400);
  const cleanNote = String(note || '').trim().slice(0, 500);
  const db = getDbPool();
  return handler(db, admin, rid, String(action || '').toLowerCase(), cleanNote);
}
