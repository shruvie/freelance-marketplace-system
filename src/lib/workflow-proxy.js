import { getUserFromAuthHeader } from '@/lib/auth-server';
import { generateContractPdfBuffer } from '@/lib/pdf-generator';
import {
  getPublicFreelancerProfileFromDb,
  listMyProjectDiscussionsFromDb,
  getProjectDiscussionFromDb,
  sendProjectDiscussionMessageInDb,
  createDiscussionUploadInDb,
  listProjectOffersFromDb,
  getOfferDetailFromDb,
  createOfferInDb,
  updateDraftOfferInDb,
  sendDraftOfferInDb,
  counterofferInDb,
  acceptOfferInDb,
  declineOfferInDb,
  withdrawOfferInDb,
  listMyContractsFromDb,
  getContractWorkspaceFromDb,
  generateContractFromOfferInDb,
  getContractPdfDataFromDb,
  requestContractChangesInDb,
  acceptContractVersionInDb,
  proposeContractAmendmentInDb,
  respondToAmendmentInDb,
  getContractClosureSummaryFromDb,
  closeContractInDb,
  getMilestoneDetailFromDb,
  startMilestoneInDb,
  submitMilestoneInDb,
  reviewMilestoneInDb,
  completeMilestoneInDb,
  recordExternalPaymentInDb,
  confirmExternalPaymentInDb,
  getContractReviewFromDb,
  submitContractReviewInDb,
} from '@/lib/workflow-db';
import { createCashfreeOrder, verifyCashfreePayment, getPayoutAccount, savePayoutAccount } from '@/lib/cashfree-server';

function jsonRes(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function requireAuthUser(req) {
  const user = await getUserFromAuthHeader(req.headers.get('authorization'));
  if (!user) {
    const err = new Error('Could not validate credentials');
    err.status = 401;
    throw err;
  }
  return user;
}

export async function handleWorkflowProxy(req, targetPath, url) {
  const method = req.method;
  const cleanPath = String(targetPath || '').replace(/\/+$/, '');

  try {
    // Public Freelancer Profile
    let m = cleanPath.match(/^users\/freelancers\/(\d+)\/public$/);
    if (method === 'GET' && m) {
      const profile = await getPublicFreelancerProfileFromDb(m[1]);
      if (!profile) return jsonRes({ detail: 'Freelancer profile not found' }, 404);
      return jsonRes(profile, 200);
    }

    // Discussions
    if (method === 'GET' && cleanPath === 'discussions/my') {
      const user = await requireAuthUser(req);
      return jsonRes(await listMyProjectDiscussionsFromDb(user), 200);
    }

    m = cleanPath.match(/^discussions\/projects\/(\d+)$/);
    if (method === 'GET' && m) {
      const user = await requireAuthUser(req);
      const proposalId = url.searchParams.get('proposal_id');
      const freelancerId = url.searchParams.get('freelancer_id');
      const markRead = url.searchParams.get('mark_read') !== '0';
      return jsonRes(await getProjectDiscussionFromDb(m[1], user, { proposalId, freelancerId, markRead }), 200);
    }

    m = cleanPath.match(/^discussions\/projects\/(\d+)\/messages$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(
        await sendProjectDiscussionMessageInDb(m[1], user, {
          message: body.message,
          attachment: body.attachment || null,
          proposalId: body.proposal_id || null,
          freelancerId: body.freelancer_id || null,
        }),
        201
      );
    }

    m = cleanPath.match(/^discussions\/projects\/(\d+)\/uploads$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(
        await createDiscussionUploadInDb(m[1], user, {
          fileName: body.file_name,
          proposalId: body.proposal_id || null,
          freelancerId: body.freelancer_id || null,
        }),
        201
      );
    }

    // Offers
    m = cleanPath.match(/^offers\/projects\/(\d+)$/);
    if (method === 'GET' && m) {
      const user = await requireAuthUser(req);
      const freelancerId = url.searchParams.get('freelancer_id');
      return jsonRes(await listProjectOffersFromDb(m[1], user, { freelancerId }), 200);
    }

    m = cleanPath.match(/^offers\/(\d+)$/);
    if (method === 'GET' && m) {
      const user = await requireAuthUser(req);
      return jsonRes(await getOfferDetailFromDb(m[1], user), 200);
    }

    if (method === 'POST' && cleanPath === 'offers') {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await createOfferInDb(user, body), 201);
    }

    m = cleanPath.match(/^offers\/(\d+)\/draft$/);
    if (method === 'PUT' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await updateDraftOfferInDb(m[1], user, body), 200);
    }

    m = cleanPath.match(/^offers\/(\d+)\/send$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      return jsonRes(await sendDraftOfferInDb(m[1], user), 200);
    }

    m = cleanPath.match(/^offers\/(\d+)\/counteroffer$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await counterofferInDb(m[1], user, body), 201);
    }

    m = cleanPath.match(/^offers\/(\d+)\/accept$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await acceptOfferInDb(m[1], user, body?.note || null), 200);
    }

    m = cleanPath.match(/^offers\/(\d+)\/decline$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await declineOfferInDb(m[1], user, body?.note || null), 200);
    }

    m = cleanPath.match(/^offers\/(\d+)\/withdraw$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await withdrawOfferInDb(m[1], user, body?.note || null), 200);
    }

    // Contracts & Versions & Acceptances & Amendments & Closure
    if (method === 'GET' && cleanPath === 'contracts') {
      const user = await requireAuthUser(req);
      return jsonRes(await listMyContractsFromDb(user), 200);
    }

    if (method === 'POST' && cleanPath === 'contracts/generate-from-offer') {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(
        await generateContractFromOfferInDb(user, {
          offerId: body.offer_id,
          contractId: body.contract_id || null,
        }),
        201
      );
    }

    m = cleanPath.match(/^contracts\/(\d+)\/pdf$/);
    if (method === 'GET' && m) {
      const user = await requireAuthUser(req);
      const versionId = url.searchParams.get('version_id');
      const data = await getContractPdfDataFromDb(m[1], user, versionId);
      const pdfBuf = generateContractPdfBuffer(data);
      const filename = `contract-${m[1]}-v${data.versionNumber}.pdf`;
      return new Response(pdfBuf, {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Content-Length': String(pdfBuf.length),
        },
      });
    }

    m = cleanPath.match(/^contracts\/(\d+)\/request-changes$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await requestContractChangesInDb(m[1], user, body.reason), 200);
    }

    m = cleanPath.match(/^contracts\/(\d+)\/accept$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await acceptContractVersionInDb(m[1], user, body), 200);
    }

    m = cleanPath.match(/^contracts\/(\d+)\/amendments$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await proposeContractAmendmentInDb(m[1], user, body), 201);
    }

    m = cleanPath.match(/^contracts\/(\d+)\/amendments\/(\d+)\/respond$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await respondToAmendmentInDb(m[1], m[2], user, body), 200);
    }

    m = cleanPath.match(/^contracts\/(\d+)\/closure-summary$/);
    if (method === 'GET' && m) {
      const user = await requireAuthUser(req);
      return jsonRes(await getContractClosureSummaryFromDb(m[1], user), 200);
    }

    m = cleanPath.match(/^contracts\/(\d+)\/close$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await closeContractInDb(m[1], user, body?.closure_notes || null), 200);
    }

    m = cleanPath.match(/^contracts\/(\d+)\/payments$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await recordExternalPaymentInDb(m[1], user, body), 201);
    }

    m = cleanPath.match(/^contracts\/(\d+)\/reviews?$/);
    if (m) {
      const user = await requireAuthUser(req);
      if (method === 'GET') {
        return jsonRes(await getContractReviewFromDb(m[1], user), 200);
      }
      if (method === 'POST') {
        const body = await req.json().catch(() => ({}));
        return jsonRes(await submitContractReviewInDb(m[1], user, body), 201);
      }
    }

    m = cleanPath.match(/^contracts\/(\d+)$/);
    if (method === 'GET' && m) {
      const user = await requireAuthUser(req);
      return jsonRes(await getContractWorkspaceFromDb(m[1], user), 200);
    }

    // Milestones & Submissions & Reviews
    m = cleanPath.match(/^milestones\/(\d+)$/);
    if (method === 'GET' && m) {
      const user = await requireAuthUser(req);
      return jsonRes(await getMilestoneDetailFromDb(m[1], user), 200);
    }

    m = cleanPath.match(/^milestones\/(\d+)\/start$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      return jsonRes(await startMilestoneInDb(m[1], user), 200);
    }

    m = cleanPath.match(/^milestones\/(\d+)\/submit$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await submitMilestoneInDb(m[1], user, body), 201);
    }

    m = cleanPath.match(/^milestones\/(\d+)\/review$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await reviewMilestoneInDb(m[1], user, body), 200);
    }

    m = cleanPath.match(/^milestones\/(\d+)\/complete$/);
    if (method === 'POST' && m) {
      const user = await requireAuthUser(req);
      return jsonRes(await completeMilestoneInDb(m[1], user), 200);
    }

    // Cashfree Checkout (Easy Split: 10% platform fee, 90% to the freelancer)
    if (method === 'POST' && cleanPath === 'payments/create-order') {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await createCashfreeOrder(user, body), 201);
    }

    if (method === 'POST' && cleanPath === 'payments/verify-payment') {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await verifyCashfreePayment(user, body), 200);
    }

    // Freelancer payout account (Cashfree Easy Split vendor)
    if (cleanPath === 'payouts/account' && (method === 'GET' || method === 'POST')) {
      const user = await requireAuthUser(req);
      if (method === 'GET') return jsonRes(await getPayoutAccount(user), 200);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await savePayoutAccount(user, body), 200);
    }

    // External Payment Confirmation
    m = cleanPath.match(/^payments\/(\d+)\/confirm$/);
    if (method === 'PATCH' && m) {
      const user = await requireAuthUser(req);
      const body = await req.json().catch(() => ({}));
      return jsonRes(await confirmExternalPaymentInDb(m[1], user, body), 200);
    }

    return null;
  } catch (err) {
    return jsonRes({ detail: err.message || 'Workflow request failed' }, err.status || 400);
  }
}
