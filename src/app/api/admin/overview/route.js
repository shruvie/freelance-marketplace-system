export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import { getUserFromAuthHeader } from '@/lib/auth-server';

async function safeQuery(db, sql, params = []) {
  try {
    const res = await db.query(sql, params);
    return res.rows || [];
  } catch (err) {
    console.warn('[admin/overview] query warning:', err.message);
    return [];
  }
}

export async function GET(req) {
  try {
    const currentUser = await getUserFromAuthHeader(req.headers.get('authorization'));
    if (!currentUser) {
      return NextResponse.json({ detail: 'Authentication required' }, { status: 401 });
    }
    if (String(currentUser.role || '').toLowerCase() !== 'admin') {
      return NextResponse.json({ detail: 'Admin access required' }, { status: 403 });
    }

    const db = getDbPool();

    const [
      userCountsRows,
      projectCountsRows,
      proposalCountsRows,
      contractCountsRows,
      paymentSummaryRows,
      users,
      projects,
      proposals,
      contracts,
      payments,
      reports,
      auditVersions,
      activityLogs,
    ] = await Promise.all([
      safeQuery(
        db,
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE LOWER(role) = 'client')::int AS clients,
                COUNT(*) FILTER (WHERE LOWER(role) = 'freelancer')::int AS freelancers,
                COUNT(*) FILTER (WHERE LOWER(role) = 'admin')::int AS admins
         FROM users`
      ),
      safeQuery(
        db,
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status = 'open')::int AS open_count,
                COUNT(*) FILTER (WHERE status = 'in_progress')::int AS active_count,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_count
         FROM projects`
      ),
      safeQuery(
        db,
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE COALESCE(is_shortlisted, false) = true OR LOWER(status) = 'shortlisted')::int AS shortlisted_count,
                COUNT(*) FILTER (WHERE LOWER(status) = 'accepted')::int AS accepted_count
         FROM proposals`
      ),
      safeQuery(
        db,
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status = 'active')::int AS active_count,
                COUNT(*) FILTER (WHERE status IN ('pending_acceptance', 'revision_requested', 'draft_review'))::int AS pending_count,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_count
         FROM contracts`
      ),
      safeQuery(
        db,
        `SELECT COUNT(*)::int AS total,
                COALESCE(SUM(amount) FILTER (WHERE confirmation_status = 'confirmed' OR status = 'paid'), 0)::float AS confirmed_volume,
                COUNT(*) FILTER (WHERE confirmation_status = 'disputed')::int AS disputed_count
         FROM payments`
      ),
      safeQuery(
        db,
        `SELECT u.id, u.name, u.email, u.role, u.is_verified, u.is_active, u.onboarding_status, u.created_at,
                p.title, p.location, p.company_name, p.hourly_rate
         FROM users u
         LEFT JOIN profiles p ON p.user_id = u.id
         ORDER BY u.id DESC
         LIMIT 100`
      ),
      safeQuery(
        db,
        `SELECT pj.id, pj.title, pj.category, pj.budget, pj.budget_type, pj.status, pj.created_at,
                pj.client_id, u.name AS client_name,
                (SELECT COUNT(*)::int FROM proposals pr WHERE pr.project_id = pj.id) AS proposal_count
         FROM projects pj
         LEFT JOIN users u ON u.id = pj.client_id
         ORDER BY pj.id DESC
         LIMIT 100`
      ),
      safeQuery(
        db,
        `SELECT pr.id, pr.project_id, pr.freelancer_id, pr.proposed_price, pr.estimated_delivery,
                pr.status, pr.is_shortlisted, pr.created_at,
                pj.title AS project_title, pj.client_id,
                uf.name AS freelancer_name, uc.name AS client_name
         FROM proposals pr
         LEFT JOIN projects pj ON pj.id = pr.project_id
         LEFT JOIN users uf ON uf.id = pr.freelancer_id
         LEFT JOIN users uc ON uc.id = pj.client_id
         ORDER BY pr.id DESC
         LIMIT 100`
      ),
      safeQuery(
        db,
        `SELECT c.id, c.project_id, c.client_id, c.freelancer_id, c.agreed_price, c.currency,
                c.status, c.latest_version_number, c.start_date, c.created_at,
                pj.title AS project_title,
                uc.name AS client_name, uf.name AS freelancer_name,
                (SELECT COUNT(*)::int FROM milestones m WHERE m.contract_id = c.id) AS milestone_count
         FROM contracts c
         LEFT JOIN projects pj ON pj.id = c.project_id
         LEFT JOIN users uc ON uc.id = c.client_id
         LEFT JOIN users uf ON uf.id = c.freelancer_id
         ORDER BY c.id DESC
         LIMIT 100`
      ),
      safeQuery(
        db,
        `SELECT pay.id, pay.contract_id, pay.milestone_id, pay.amount, pay.currency,
                pay.payment_method, pay.payment_reference, pay.confirmation_status, pay.status,
                pay.confirmation_note, pay.payment_date, pay.created_at,
                to_jsonb(pay) ->> 'platform_fee' AS platform_fee,
                to_jsonb(pay) ->> 'freelancer_amount' AS freelancer_amount,
                to_jsonb(pay) ->> 'split_status' AS split_status,
                pj.title AS project_title, m.title AS milestone_title
         FROM payments pay
         LEFT JOIN contracts c ON c.id = pay.contract_id
         LEFT JOIN projects pj ON pj.id = c.project_id
         LEFT JOIN milestones m ON m.id = pay.milestone_id
         ORDER BY pay.id DESC
         LIMIT 100`
      ),
      safeQuery(
        db,
        `SELECT r.id, r.project_id, r.reporter_id, r.reason, r.details, r.created_at,
                pj.title AS project_title, pj.status AS project_status, u.name AS reporter_name
         FROM project_reports r
         LEFT JOIN projects pj ON pj.id = r.project_id
         LEFT JOIN users u ON u.id = r.reporter_id
         ORDER BY r.id DESC
         LIMIT 50`
      ),
      safeQuery(
        db,
        `SELECT cv.id, cv.contract_id, cv.version_number, cv.status, cv.is_locked,
                cv.project_title, cv.total_price, cv.currency, cv.change_request_note, cv.created_at
         FROM contract_versions cv
         ORDER BY cv.id DESC
         LIMIT 50`
      ),
      safeQuery(
        db,
        `SELECT al.id, al.project_id, al.contract_id, al.offer_id, al.event_type,
                al.title, al.description, al.created_at, u.name AS actor_name
         FROM activity_logs al
         LEFT JOIN users u ON u.id = al.actor_id
         ORDER BY al.id DESC
         LIMIT 50`
      ),
    ]);

    return NextResponse.json({
      viewer: {
        id: currentUser.id,
        name: currentUser.name,
        email: currentUser.email,
        role: currentUser.role,
      },
      summary: {
        users: userCountsRows[0] || { total: 0, clients: 0, freelancers: 0, admins: 0 },
        projects: projectCountsRows[0] || { total: 0, open_count: 0, active_count: 0, completed_count: 0 },
        proposals: proposalCountsRows[0] || { total: 0, shortlisted_count: 0, accepted_count: 0 },
        contracts: contractCountsRows[0] || { total: 0, active_count: 0, pending_count: 0, completed_count: 0 },
        payments: paymentSummaryRows[0] || { total: 0, confirmed_volume: 0, disputed_count: 0 },
        reportsCount: reports.length,
        auditVersionsCount: auditVersions.length,
      },
      users,
      projects,
      proposals,
      contracts,
      payments,
      reports,
      auditVersions,
      activityLogs,
    });
  } catch (err) {
    console.error('[admin/overview] error:', err);
    return NextResponse.json(
      { detail: err.message || 'Failed to load admin overview' },
      { status: err.status || 500 }
    );
  }
}
