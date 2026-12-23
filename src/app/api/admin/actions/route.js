export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getUserFromAuthHeader } from '@/lib/auth-server';
import { runAdminAction } from '@/lib/admin-actions';

// POST /api/admin/actions  { target, id, action, note }
// Admin-only moderation: suspend/verify users, close projects, handle reports,
// reject proposals, cancel contracts and resolve disputed payments.
export async function POST(req) {
  const currentUser = await getUserFromAuthHeader(req.headers.get('authorization')).catch(() => null);
  if (!currentUser) {
    return NextResponse.json({ detail: 'Authentication required' }, { status: 401 });
  }
  if (String(currentUser.role || '').toLowerCase() !== 'admin') {
    return NextResponse.json({ detail: 'Admin access required' }, { status: 403 });
  }
  try {
    const body = await req.json().catch(() => ({}));
    const result = await runAdminAction(currentUser, body || {});
    return NextResponse.json(result);
  } catch (err) {
    if (!err.status) console.error('[admin/actions]', err);
    return NextResponse.json({ detail: err.status ? err.message : 'Action failed' }, { status: err.status || 500 });
  }
}
