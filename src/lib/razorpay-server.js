import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { getDbPool, processCheckoutPaymentInDb } from '@/lib/db';

// Server-only: reads RAZORPAY_KEY_SECRET. Never import this from a client component.

// Amounts across the marketplace are entered and stored in USD.
const CURRENCY = 'USD';
const MIN_AMOUNT = 100; // smallest currency unit (cents / paise)

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function getKeys() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw httpError('Razorpay is not configured on the server', 500);
  return { keyId, keySecret };
}

function getClient() {
  const { keyId, keySecret } = getKeys();
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

async function callRazorpay(request) {
  try {
    return await request();
  } catch (err) {
    console.error('Razorpay API error:', err?.statusCode, err?.error?.description || err?.message);
    if (err?.statusCode === 401) throw httpError('Razorpay authentication failed', 401);
    throw httpError(err?.error?.description || 'Razorpay request failed', 500);
  }
}

function toId(value) {
  const id = parseInt(value, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Check ownership before charging, so a payment is never taken that cannot be recorded.
async function assertPayable(clientId, { proposalId, contractId, milestoneId }) {
  const db = getDbPool();
  if (milestoneId) {
    const res = await db.query(
      `SELECT m.status FROM milestones m
       JOIN contracts c ON m.contract_id = c.id
       WHERE m.id = $1 AND c.client_id = $2 AND ($3::int IS NULL OR c.id = $3::int)`,
      [milestoneId, clientId, contractId]
    );
    if (!res.rows.length) throw httpError('Milestone not found or unauthorized', 404);
    if (res.rows[0].status === 'paid') throw httpError('This milestone has already been paid', 400);
  } else if (contractId) {
    const res = await db.query(`SELECT id FROM contracts WHERE id = $1 AND client_id = $2`, [contractId, clientId]);
    if (!res.rows.length) throw httpError('Contract not found or unauthorized', 404);
  } else if (proposalId) {
    const res = await db.query(
      `SELECT prop.id FROM proposals prop
       JOIN projects p ON prop.project_id = p.id
       WHERE prop.id = $1 AND p.client_id = $2`,
      [proposalId, clientId]
    );
    if (!res.rows.length) throw httpError('Proposal not found or unauthorized', 404);
  } else {
    throw httpError('Either a contract, milestone or proposal is required to process payment', 400);
  }
}

export async function createRazorpayOrder(user, body) {
  // `amount` is in the smallest currency unit
  const amount = Number(body.amount);
  if (!Number.isInteger(amount) || amount < MIN_AMOUNT) {
    throw httpError(`Amount must be a whole number of at least ${MIN_AMOUNT} (smallest currency unit)`, 400);
  }

  const target = {
    proposalId: toId(body.proposal_id),
    contractId: toId(body.contract_id),
    milestoneId: toId(body.milestone_id),
  };
  await assertPayable(user.id, target);

  // What is being paid for travels in the order notes, so verification never trusts the browser for it.
  const order = await callRazorpay(() =>
    getClient().orders.create({
      amount,
      currency: CURRENCY,
      receipt: `fm_${user.id}_${Date.now()}`,
      notes: {
        client_id: String(user.id),
        proposal_id: String(target.proposalId || ''),
        contract_id: String(target.contractId || ''),
        milestone_id: String(target.milestoneId || ''),
        title: String(body.title || '').trim().slice(0, 200),
      },
    })
  );

  // The key ID is public by design (the checkout modal needs it); the secret stays here.
  return { order_id: order.id, amount: order.amount, currency: order.currency, key_id: getKeys().keyId };
}

export function isValidSignature(orderId, paymentId, signature, secret) {
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest();
  const received = Buffer.from(String(signature), 'hex');
  return received.length === expected.length && crypto.timingSafeEqual(expected, received);
}

export async function verifyRazorpayPayment(user, body) {
  const {
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  } = body;
  if (![orderId, paymentId, signature].every((v) => typeof v === 'string' && v)) {
    throw httpError('razorpay_order_id, razorpay_payment_id and razorpay_signature are required', 400);
  }
  if (!isValidSignature(orderId, paymentId, signature, getKeys().keySecret)) {
    throw httpError('Payment signature verification failed', 400);
  }

  const razorpay = getClient();
  const order = await callRazorpay(() => razorpay.orders.fetch(orderId));
  const notes = order.notes || {};
  if (notes.client_id !== String(user.id)) {
    throw httpError('This payment belongs to another account', 403);
  }

  // Accounts without auto-capture leave payments 'authorized', which Razorpay later refunds.
  let payment = await callRazorpay(() => razorpay.payments.fetch(paymentId));
  if (payment.status === 'authorized') {
    payment = await callRazorpay(() => razorpay.payments.capture(paymentId, payment.amount, payment.currency));
  }
  if (payment.status !== 'captured') {
    throw httpError(`Payment is not complete (status: ${payment.status})`, 400);
  }

  return processCheckoutPaymentInDb({
    clientId: user.id,
    proposalId: notes.proposal_id || null,
    contractId: notes.contract_id || null,
    milestoneId: notes.milestone_id || null,
    amount: Number(order.amount) / 100,
    title: notes.title || '',
    description: `Paid via Razorpay (${paymentId})`,
    paymentMethod: 'razorpay',
    providerTxId: paymentId,
  });
}
