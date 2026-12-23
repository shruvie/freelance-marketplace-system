export const dynamic = 'force-dynamic';

import { 
  fetchProjectsFromDb,
  fetchProjectByIdFromDb,
  fetchPublicClientProfileFromDb,
  reportProjectInDb,
  fetchFreelancersFromDb, 
  fetchProposalsFromDb, 
  fetchNotificationsFromDb,
  markNotificationAsReadInDb,
  markAllNotificationsAsReadInDb,
  fetchConversationsFromDb,
  fetchThreadMessagesFromDb,
  sendMessageInDb,
  fetchContactsFromDb,
  fetchAiConversationsFromDb,
  fetchAiHistoryFromDb,
  deleteAiConversationInDb,
  clearAiHistoryInDb,
  recordAiProposalMessageInDb,
  generateAiChatReplyInDb,
  updateUserSettingsInDb,
  createProjectInDb,
  updateProjectStatusInDb,
  fetchClientWorkspaceFromDb,
  respondToProposalInDb,
  createMilestoneInDb,
  approveMilestoneInDb,
  deleteMilestoneInDb,
  completeContractInDb,
  createProposalInDb,
  checkProposalEligibilityInDb,
  toggleProposalShortlistInDb,
  getDbPool 
} from '@/lib/db';
import {
  loginWithPasswordInDb,
  registerUserInDb,
  loginWithGoogleInDb,
  refreshAccessTokenInDb,
  getUserFromAuthHeader,
  startOnboardingInDb,
  updateOnboardingStepInDb,
  completeOnboardingInDb,
  sessionAfterEmailVerification,
  resetPasswordWithOtpInDb,
} from '@/lib/auth-server';
import { handleWorkflowProxy } from '@/lib/workflow-proxy';
import { createProfileMediaUpload } from '@/lib/profile-media';
import { createDeliverableUpload } from '@/lib/deliverable-files';
import { sendPasswordResetOtp, sendVerificationOtp, verifyEmailOtp } from '@/lib/email-otp';

const BACKEND_URL = (process.env.BACKEND_API_URL || 'https://freelance-marketplace-backend-1.onrender.com/api').replace(/\/$/, '');

// Returns an error response unless the request is signed in as the given user
async function rejectUnlessUser(req, userId) {
  const user = await getUserFromAuthHeader(req.headers.get('authorization'));
  if (user && String(user.id) === String(userId)) return null;
  return new Response(JSON.stringify({ detail: user ? 'Not allowed' : 'Could not validate credentials' }), {
    status: user ? 403 : 401,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handle(req, { params }) {
  const resolvedParams = await params;
  const path = resolvedParams.path;
  const targetPath = Array.isArray(path) ? path.join('/') : (path || '');
  const url = new URL(req.url);

  // 0a. Direct Auth: POST /api/proxy/auth/login
  if (req.method === 'POST' && targetPath === 'auth/login') {
    try {
      const contentType = req.headers.get('content-type') || '';
      let email = '';
      let password = '';
      if (contentType.includes('application/json')) {
        const body = await req.json().catch(() => ({}));
        email = body.username || body.email || '';
        password = body.password || '';
      } else {
        const text = await req.text();
        const form = new URLSearchParams(text);
        email = form.get('username') || form.get('email') || '';
        password = form.get('password') || '';
      }
      const tokens = await loginWithPasswordInDb({ email, password });
      return new Response(JSON.stringify(tokens), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Login failed', code: err.code || undefined }), {
        status: err.status || 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 0b. Direct Auth: POST /api/proxy/auth/register
  if (req.method === 'POST' && targetPath === 'auth/register') {
    try {
      const body = await req.json().catch(() => ({}));
      const created = await registerUserInDb({
        email: body.email,
        password: body.password,
        fullName: body.full_name || body.name,
        role: body.role || 'freelancer',
        clientIp: getClientIp(req),
      });
      return new Response(JSON.stringify(created), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Registration failed' }), {
        status: err.status || 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 0b-ii. Email OTP: POST /api/proxy/auth/send-otp  { email }
  if (req.method === 'POST' && targetPath === 'auth/send-otp') {
    try {
      const body = await req.json().catch(() => ({}));
      const result = await sendVerificationOtp(body.email, { ip: getClientIp(req) });
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Could not send code', retryAfter: err.retryAfter }), {
        status: err.status || 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 0b-iii. Email OTP: POST /api/proxy/auth/verify-otp  { email, code }
  if (req.method === 'POST' && targetPath === 'auth/verify-otp') {
    try {
      const body = await req.json().catch(() => ({}));
      const result = await verifyEmailOtp(body.email, body.code);
      const tokens = await sessionAfterEmailVerification(body.email).catch(() => null);
      return new Response(JSON.stringify({ ...result, ...(tokens || {}) }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Verification failed' }), {
        status: err.status || 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 0b-iv. Forgot password: POST /api/proxy/auth/forgot-password  { email }
  if (req.method === 'POST' && targetPath === 'auth/forgot-password') {
    try {
      const body = await req.json().catch(() => ({}));
      const result = await sendPasswordResetOtp(body.email, { ip: getClientIp(req) });
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Could not send code', retryAfter: err.retryAfter }), {
        status: err.status || 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 0b-v. Reset password: POST /api/proxy/auth/reset-password  { email, code, password }
  if (req.method === 'POST' && targetPath === 'auth/reset-password') {
    try {
      const body = await req.json().catch(() => ({}));
      const tokens = await resetPasswordWithOtpInDb({ email: body.email, code: body.code, password: body.password });
      return new Response(JSON.stringify({ reset: true, ...(tokens || {}) }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Could not reset password' }), {
        status: err.status || 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 0c. Direct Auth: POST /api/proxy/auth/google
  if (req.method === 'POST' && targetPath === 'auth/google') {
    try {
      const body = await req.json().catch(() => ({}));
      const tokens = await loginWithGoogleInDb({
        token: body.token,
        role: body.role || 'freelancer',
      });
      return new Response(JSON.stringify(tokens), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Google login failed' }), {
        status: err.status || 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 0d. Direct Auth: POST /api/proxy/auth/refresh
  if (req.method === 'POST' && targetPath === 'auth/refresh') {
    try {
      const body = await req.json().catch(() => ({}));
      const tokens = await refreshAccessTokenInDb(body.refresh_token);
      return new Response(JSON.stringify(tokens), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Invalid or expired refresh token' }), {
        status: err.status || 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 0e. Direct User Profile & Onboarding Endpoints
  if (req.method === 'GET' && targetPath === 'users/me') {
    try {
      const user = await getUserFromAuthHeader(req.headers.get('authorization'));
      if (!user) {
        return new Response(JSON.stringify({ detail: 'Could not validate credentials' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(user), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Authentication error' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  if (req.method === 'GET' && targetPath === 'users/onboarding/status') {
    const user = await getUserFromAuthHeader(req.headers.get('authorization'));
    if (!user) {
      return new Response(JSON.stringify({ detail: 'Could not validate credentials' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify(user), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (req.method === 'POST' && targetPath === 'users/onboarding/start') {
    const user = await getUserFromAuthHeader(req.headers.get('authorization'));
    if (!user) {
      return new Response(JSON.stringify({ detail: 'Could not validate credentials' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const updated = await startOnboardingInDb(user);
    return new Response(JSON.stringify(updated), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (req.method === 'PUT' && targetPath === 'users/onboarding/step') {
    try {
      const user = await getUserFromAuthHeader(req.headers.get('authorization'));
      if (!user) {
        return new Response(JSON.stringify({ detail: 'Could not validate credentials' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const body = await req.json().catch(() => ({}));
      const updated = await updateOnboardingStepInDb(user, body);
      return new Response(JSON.stringify(updated), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Failed to save step' }), {
        status: err.status || 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  if (req.method === 'POST' && targetPath === 'users/onboarding/complete') {
    try {
      const user = await getUserFromAuthHeader(req.headers.get('authorization'));
      if (!user) {
        return new Response(JSON.stringify({ detail: 'Could not validate credentials' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const updated = await completeOnboardingInDb(user);
      return new Response(JSON.stringify(updated), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Failed to complete onboarding' }), {
        status: err.status || 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 1. Intercept GET /api/proxy/projects to return real, rich database projects
  if (req.method === 'GET' && (targetPath === 'projects' || targetPath === 'projects/')) {
    try {
      const q = url.searchParams.get('q') || '';
      const category = url.searchParams.get('category') || '';
      const minPrice = url.searchParams.get('minPrice') || '';
      const maxPrice = url.searchParams.get('maxPrice') || '';
      const experienceLevel = url.searchParams.get('experienceLevel') || '';
      const freelancerId = url.searchParams.get('freelancer_id') || '';
      const clientId = url.searchParams.get('client_id') || '';
      const includeAllStatuses = url.searchParams.get('include_all') === 'true';
      const status = url.searchParams.get('status') || '';

      const projects = await fetchProjectsFromDb({
        q,
        category,
        minPrice,
        maxPrice,
        experienceLevel,
        freelancerId,
        clientId,
        includeAllStatuses,
        status,
      });
      return new Response(JSON.stringify(projects), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error fetching projects from DB:', err);
    }
  }

  // 1b. Intercept GET /api/proxy/projects/:id
  if (req.method === 'GET' && /^projects\/\d+$/.test(targetPath)) {
    try {
      const projectId = parseInt(targetPath.split('/')[1]);
      const project = await fetchProjectByIdFromDb(projectId);
      if (!project) {
        return new Response(JSON.stringify({ detail: 'Project not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(project), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error fetching project detail from DB:', err);
    }
  }

  // 1b-ii. Intercept GET /api/proxy/projects/:id/eligibility (rule-based suitability check for the signed-in freelancer)
  if (req.method === 'GET' && /^projects\/\d+\/eligibility$/.test(targetPath)) {
    try {
      const authed = await getUserFromAuthHeader(req.headers.get('authorization')).catch(() => null);
      if (!authed?.id) {
        return new Response(JSON.stringify({ detail: 'Please sign in to check eligibility' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const result = await checkProposalEligibilityInDb(parseInt(targetPath.split('/')[1], 10), authed.id);
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Could not check eligibility' }), {
        status: err.status || 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 1c. Intercept POST /api/proxy/projects/:id/report
  if (req.method === 'POST' && /^projects\/\d+\/report$/.test(targetPath)) {
    try {
      const projectId = parseInt(targetPath.split('/')[1]);
      const body = await req.json();
      if (!body.reason?.trim()) {
        return new Response(JSON.stringify({ detail: 'Report reason is required' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const created = await reportProjectInDb({
        projectId,
        reporterId: body.reporter_id || null,
        reason: body.reason.trim(),
        details: body.details || '',
      });
      return new Response(JSON.stringify({ success: true, report: created }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error reporting project:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to submit report' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 1c-ii. Intercept POST /api/proxy/projects (create project directly in Neon PostgreSQL)
  if (req.method === 'POST' && (targetPath === 'projects' || targetPath === 'projects/')) {
    try {
      const body = await req.json();
      const project = await createProjectInDb(body);
      return new Response(JSON.stringify(project), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error creating project in DB:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to create project' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 1c-iii. Intercept PATCH /api/proxy/projects/:id/status
  if (req.method === 'PATCH' && /^projects\/\d+\/status$/.test(targetPath)) {
    try {
      const projectId = parseInt(targetPath.split('/')[1]);
      const body = await req.json();
      const updated = await updateProjectStatusInDb(projectId, body.client_id, body.status);
      return new Response(JSON.stringify(updated), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error updating project status:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to update project status' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 1e. Intercept GET /api/proxy/client/workspace?client_id=...
  if (req.method === 'GET' && targetPath === 'client/workspace') {
    try {
      const clientId = url.searchParams.get('client_id');
      if (!clientId) {
        return new Response(JSON.stringify({ detail: 'client_id is required' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const workspace = await fetchClientWorkspaceFromDb(clientId);
      return new Response(JSON.stringify(workspace), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error fetching client workspace:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to load client workspace' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 1f-ii. Intercept PATCH /api/proxy/proposals/:id/shortlist
  if (req.method === 'PATCH' && /^proposals\/\d+\/shortlist$/.test(targetPath)) {
    try {
      const proposalId = parseInt(targetPath.split('/')[1]);
      const body = await req.json();
      let clientId = body.client_id;
      if (!clientId && req.headers.get('authorization')) {
        const authed = await getUserFromAuthHeader(req.headers.get('authorization')).catch(() => null);
        if (authed?.id) clientId = authed.id;
      }
      const result = await toggleProposalShortlistInDb(proposalId, clientId, body.is_shortlisted);
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error updating proposal shortlist:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to update shortlist' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 1f. Intercept PATCH /api/proxy/proposals/:id (client accept / reject)
  if (req.method === 'PATCH' && /^proposals\/\d+$/.test(targetPath)) {
    try {
      const proposalId = parseInt(targetPath.split('/')[1]);
      const body = await req.json();
      const result = await respondToProposalInDb(proposalId, body.client_id, body.status || body.action);
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error responding to proposal:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to update proposal' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 1g. Intercept POST /api/proxy/milestones
  if (req.method === 'POST' && targetPath === 'milestones') {
    try {
      const body = await req.json();
      const created = await createMilestoneInDb({
        contractId: body.contract_id,
        clientId: body.client_id,
        title: body.title,
        description: body.description,
        amount: body.amount,
        deadline: body.deadline,
      });
      return new Response(JSON.stringify(created), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error creating milestone:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to create milestone' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 1h. Intercept PATCH /api/proxy/milestones/:id/approve
  if (req.method === 'PATCH' && /^milestones\/\d+\/approve$/.test(targetPath)) {
    try {
      const milestoneId = parseInt(targetPath.split('/')[1]);
      const body = await req.json();
      const result = await approveMilestoneInDb(milestoneId, body.client_id);
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error approving milestone:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to approve milestone' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 1h2. Intercept DELETE /api/proxy/milestones/:id
  if (req.method === 'DELETE' && /^milestones\/\d+$/.test(targetPath)) {
    try {
      const milestoneId = parseInt(targetPath.split('/')[1]);
      const body = await req.json().catch(() => ({}));
      const clientId = url.searchParams.get('client_id') || body.client_id;
      const result = await deleteMilestoneInDb(milestoneId, clientId);
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error deleting milestone:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to delete milestone' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 1i. Intercept PATCH /api/proxy/contracts/:id/complete
  if (req.method === 'PATCH' && /^contracts\/\d+\/complete$/.test(targetPath)) {
    try {
      const contractId = parseInt(targetPath.split('/')[1]);
      const body = await req.json();
      const result = await completeContractInDb(contractId, body.client_id);
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error completing contract:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to complete contract' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 1d. Intercept GET /api/proxy/clients/:id (public client profile respecting confidentiality)
  if (req.method === 'GET' && /^clients\/\d+$/.test(targetPath)) {
    try {
      const clientId = parseInt(targetPath.split('/')[1]);
      const clientProfile = await fetchPublicClientProfileFromDb(clientId);
      if (!clientProfile) {
        return new Response(JSON.stringify({ detail: 'Client profile not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(clientProfile), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error fetching public client profile:', err);
    }
  }

  // 2. Intercept GET /api/proxy/freelancers or /api/proxy/users/freelancers
  if (req.method === 'GET' && (targetPath === 'freelancers' || targetPath === 'users/freelancers')) {
    try {
      const q = url.searchParams.get('q') || '';
      const skill = url.searchParams.get('skill') || '';
      const minRate = url.searchParams.get('minRate') || '';
      const maxRate = url.searchParams.get('maxRate') || '';

      const freelancers = await fetchFreelancersFromDb({ q, skill, minRate, maxRate });
      return new Response(JSON.stringify(freelancers), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error fetching freelancers from DB:', err);
    }
  }

  // 3. Intercept GET /api/proxy/proposals
  if (req.method === 'GET' && targetPath === 'proposals') {
    try {
      let freelancerId = url.searchParams.get('freelancer_id');
      if (!freelancerId && req.headers.get('authorization')) {
        const authed = await getUserFromAuthHeader(req.headers.get('authorization')).catch(() => null);
        if (authed?.id) freelancerId = authed.id;
      }
      const proposals = await fetchProposalsFromDb(freelancerId);
      return new Response(JSON.stringify(proposals), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error fetching proposals from DB:', err);
    }
  }

  // 4. Intercept GET /api/proxy/notifications
  if (req.method === 'GET' && (targetPath === 'notifications' || targetPath === 'users/notifications')) {
    try {
      const userId = url.searchParams.get('user_id') ? parseInt(url.searchParams.get('user_id')) : null;
      const notifications = await fetchNotificationsFromDb(userId);
      return new Response(JSON.stringify(notifications), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error fetching notifications from DB:', err);
    }
  }

  // 5. Intercept PATCH/PUT /api/proxy/notifications/read-all
  if ((req.method === 'PATCH' || req.method === 'PUT' || req.method === 'POST') && targetPath === 'notifications/read-all') {
    try {
      const userId = url.searchParams.get('user_id') ? parseInt(url.searchParams.get('user_id')) : null;
      await markAllNotificationsAsReadInDb(userId);
      return new Response(JSON.stringify({ success: true, message: 'All notifications marked as read' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error marking all notifications as read:', err);
    }
  }

  // 5b. Intercept PATCH/PUT /api/proxy/notifications/:id/read
  if ((req.method === 'PATCH' || req.method === 'PUT') && targetPath.includes('notifications') && targetPath.includes('read')) {
    try {
      const segments = targetPath.split('/');
      const notifId = parseInt(segments[1]);
      if (!isNaN(notifId)) {
        await markNotificationAsReadInDb(notifId);
        return new Response(JSON.stringify({ success: true, message: 'Notification marked as read' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    } catch (err) {
      console.error('Error marking notification as read:', err);
    }
  }

  // 5c. Intercept GET /api/proxy/messages (conversations or thread)
  if (req.method === 'GET' && (targetPath === 'messages' || targetPath === 'messages/conversations' || targetPath.startsWith('messages/thread'))) {
    try {
      const userId = url.searchParams.get('user_id');
      const partnerId = url.searchParams.get('partner_id');

      const denied = await rejectUnlessUser(req, userId);
      if (denied) return denied;

      if (partnerId && userId) {
        const thread = await fetchThreadMessagesFromDb(userId, partnerId, {
          markRead: url.searchParams.get('mark_read') !== '0',
        });
        return new Response(JSON.stringify(thread), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (userId) {
        const conversations = await fetchConversationsFromDb(userId);
        return new Response(JSON.stringify(conversations), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    } catch (err) {
      console.error('Error fetching messages from DB:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to load messages' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 5d. Intercept POST /api/proxy/messages
  if (req.method === 'POST' && targetPath === 'messages') {
    try {
      const body = await req.json();
      const { sender_id, receiver_id, message, contract_id } = body;
      if (!sender_id || !receiver_id || !message?.trim()) {
        return new Response(JSON.stringify({ detail: 'sender_id, receiver_id and message are required' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const denied = await rejectUnlessUser(req, sender_id);
      if (denied) return denied;
      const created = await sendMessageInDb({
        senderId: sender_id,
        receiverId: receiver_id,
        message: message.trim(),
        contractId: contract_id || null,
      });
      return new Response(JSON.stringify(created), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error sending message in DB:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to send message' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 5e. Intercept GET /api/proxy/contacts
  if (req.method === 'GET' && targetPath === 'contacts') {
    try {
      const excludeUserId = url.searchParams.get('exclude_user_id');
      const contacts = await fetchContactsFromDb(excludeUserId);
      return new Response(JSON.stringify(contacts), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error fetching contacts from DB:', err);
    }
  }

  // 5e2. Intercept GET /api/proxy/ai/conversations
  if (req.method === 'GET' && targetPath === 'ai/conversations') {
    try {
      const userId = url.searchParams.get('user_id');
      const conversations = await fetchAiConversationsFromDb(userId);
      return new Response(JSON.stringify(conversations), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error fetching AI conversations:', err);
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 5e3. Intercept DELETE /api/proxy/ai/conversations/:id
  if (req.method === 'DELETE' && /^ai\/conversations\/\d+$/.test(targetPath)) {
    try {
      const convId = parseInt(targetPath.split('/')[2]);
      const userId = url.searchParams.get('user_id');
      await deleteAiConversationInDb(userId, convId);
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error deleting AI conversation:', err);
    }
  }

  // 5f. Intercept GET /api/proxy/ai/history
  if (req.method === 'GET' && targetPath === 'ai/history') {
    try {
      const userId = url.searchParams.get('user_id');
      const convId = url.searchParams.get('conversation_id');
      const messages = await fetchAiHistoryFromDb(userId, convId);
      return new Response(JSON.stringify(messages), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error fetching AI history:', err);
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 5g. Intercept DELETE /api/proxy/ai/history
  if (req.method === 'DELETE' && targetPath === 'ai/history') {
    try {
      const userId = url.searchParams.get('user_id');
      await clearAiHistoryInDb(userId);
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error clearing AI history:', err);
    }
  }

  // 5h. Intercept POST /api/proxy/ai/chat
  if (req.method === 'POST' && targetPath === 'ai/chat') {
    try {
      const body = await req.json();
      if (!body.message?.trim()) {
        return new Response(JSON.stringify({ detail: 'Message cannot be empty' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const result = await generateAiChatReplyInDb({
        userId: body.user_id || null,
        userName: body.user_name || null,
        userRole: body.user_role || 'freelancer',
        message: body.message,
        conversationId: body.conversation_id || null,
      });
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error in AI chat:', err);
      return new Response(JSON.stringify({ detail: err.message || 'AI chat failed' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 5i. Intercept POST /api/proxy/ai/applied (persist applied jobs summary in chat history)
  if (req.method === 'POST' && targetPath === 'ai/applied') {
    try {
      const body = await req.json();
      const result = await recordAiProposalMessageInDb({
        userId: body.user_id || null,
        conversationId: body.conversation_id || null,
        submittedProjects: body.submitted_projects || [],
      });
      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error recording applied jobs in AI chat:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to record applied jobs' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 5j. Intercept PATCH/PUT /api/proxy/users/settings
  if ((req.method === 'PATCH' || req.method === 'PUT') && targetPath === 'users/settings') {
    try {
      const body = await req.json();
      if (!body.user_id) {
        return new Response(JSON.stringify({ detail: 'user_id is required' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      // Only the signed-in user may change their own settings.
      const denied = await rejectUnlessUser(req, body.user_id);
      if (denied) return denied;
      const res = await updateUserSettingsInDb(body.user_id, body);
      return new Response(JSON.stringify(res), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error updating settings:', err);
      return new Response(JSON.stringify({ detail: err.message || 'Failed to save settings' }), {
        status: err.status || 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 5j. Signed upload for milestone deliverable files (freelancers only)
  if (req.method === 'POST' && targetPath === 'milestones/deliverable-upload') {
    try {
      const user = await getUserFromAuthHeader(req.headers.get('authorization'));
      if (!user) {
        return new Response(JSON.stringify({ detail: 'Could not validate credentials' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (user.role !== 'freelancer') {
        return new Response(JSON.stringify({ detail: 'Only freelancers can upload deliverables' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const body = await req.json().catch(() => ({}));
      const upload = createDeliverableUpload(user.id, body.file_name);
      return new Response(JSON.stringify(upload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Could not start upload' }), {
        status: err.status || 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 5k. Signed upload for profile images (photo, banner, project screenshots)
  if (req.method === 'POST' && targetPath === 'users/profile-media/upload') {
    try {
      const user = await getUserFromAuthHeader(req.headers.get('authorization'));
      if (!user) {
        return new Response(JSON.stringify({ detail: 'Could not validate credentials' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const body = await req.json().catch(() => ({}));
      const upload = createProfileMediaUpload(user.id, body.kind, body.file_name);
      return new Response(JSON.stringify(upload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ detail: err.message || 'Could not start upload' }), {
        status: err.status || 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // 6. Intercept POST proposal submission /api/proxy/projects/:id/proposals or /api/proxy/proposals
  if (req.method === 'POST' && targetPath.includes('proposals')) {
    try {
      const body = await req.json().catch(() => ({}));
      const segments = targetPath.split('/').filter(Boolean);
      const projectId =
        body.project_id ||
        (segments[0] === 'projects' && !isNaN(parseInt(segments[1], 10))
          ? parseInt(segments[1], 10)
          : null);

      let freelancerId = body.freelancer_id;
      const authHeader = req.headers.get('authorization');
      if ((!freelancerId || Number(freelancerId) <= 0) && authHeader) {
        const authedUser = await getUserFromAuthHeader(authHeader).catch(() => null);
        if (authedUser?.id) freelancerId = authedUser.id;
      }

      const result = await createProposalInDb({
        projectId,
        freelancerId,
        coverLetter: body.cover_letter || body.coverLetter,
        proposedPrice: body.proposed_price ?? body.price,
        estimatedDelivery: body.estimated_delivery || body.delivery,
      });

      return new Response(JSON.stringify(result), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      console.error('Error creating proposal in DB:', err);
      return new Response(
        JSON.stringify({
          detail: err.message || 'Failed to submit proposal',
          ...(err.suitability ? { suitability: err.suitability } : {}),
        }),
        {
          status: err.status || 400,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  }

  // 6b. Intercept post-proposal workflow endpoints (discussions, offers, contracts, milestones, external payments, public freelancer profile)
  const workflowResponse = await handleWorkflowProxy(req, targetPath, url);
  if (workflowResponse) {
    return workflowResponse;
  }

  // 7. Default proxy pass-through to Render backend
  const targetUrl = `${BACKEND_URL}/${targetPath}${url.search}`;

  const headers = new Headers();
  req.headers.forEach((value, key) => {
    const k = key.toLowerCase();
    if (k !== 'host' && k !== 'origin' && k !== 'referer' && k !== 'expect') {
      headers.set(key, value);
    }
  });
  headers.set('Origin', 'http://localhost:3000');

  const init = {
    method: req.method,
    headers,
  };

  if (!['GET', 'HEAD'].includes(req.method)) {
    const bodyBuffer = await req.arrayBuffer();
    if (bodyBuffer.byteLength > 0) {
      init.body = bodyBuffer;
    }
  }

  try {
    const response = await fetch(targetUrl, init);
    const data = await response.arrayBuffer();

    const resHeaders = new Headers();
    response.headers.forEach((value, key) => {
      const k = key.toLowerCase();
      if (k !== 'content-encoding' && k !== 'transfer-encoding' && k !== 'content-length') {
        resHeaders.set(key, value);
      }
    });

    return new Response(data, {
      status: response.status,
      headers: resHeaders,
    });
  } catch (err) {
    console.error("PROXY FETCH ERROR:", err, err?.cause);
    return new Response(JSON.stringify({ detail: err.message || 'Proxy error', cause: err?.cause?.message }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}


function getClientIp(req) {
  const fwd = req.headers.get('x-forwarded-for');
  return (fwd ? fwd.split(',')[0] : req.headers.get('x-real-ip') || '').trim().slice(0, 64) || null;
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
export const PATCH = handle;
