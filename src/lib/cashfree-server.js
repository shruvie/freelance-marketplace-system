import { getDbPool, processCheckoutPaymentInDb } from '@/lib/db';
import { splitAmount } from '@/lib/platform-fees';

// Server-only: reads CASHFREE_SECRET_KEY. Never import this from a client component.
//
// Payments go through Cashfree Payment Gateway with Easy Split:
//   - the client pays the full amount at Cashfree checkout
//   - the order carries an order_split sending 90% to the freelancer's vendor account
//   - the platform keeps the 10% fee (see platform-fees.js)
// Freelancers create their vendor (payout) account from the Earnings page; only the
// Cashfree vendor id and status are stored here, never bank details.

const CURRENCY = 'INR';
const API_VERSION = '2023-08-01';
const MIN_AMOUNT_PAISE = 100; // ₹1

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function config() {
  const appId = process.env.CASHFREE_APP_ID;
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!appId || !secret) throw httpError('Cashfree is not configured on the server', 500);
  const sandbox = String(process.env.CASHFREE_ENV || 'sandbox').toLowerCase() !== 'production';
  return {
    appId,
    secret,
    sandbox,
    base: sandbox ? 'https://sandbox.cashfree.com/pg' : 'https://api.cashfree.com/pg',
  };
}

export async function cashfreeRequest(path, { method = 'GET', body } = {}) {
  const { appId, secret, base } = config();
  let res;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers: {
        'x-client-id': appId,
        'x-client-secret': secret,
        'x-api-version': API_VERSION,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
  } catch (err) {
    console.error('Cashfree network error:', err?.message);
    throw httpError('Could not reach Cashfree', 502);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('Cashfree API error:', res.status, data?.code, data?.message);
    if (res.status === 401) throw httpError('Cashfree authentication failed', 401);
    throw httpError(data?.message || 'Cashfree request failed', res.status >= 500 ? 502 : 400);
  }
  return data;
}

function toId(value) {
  const id = parseInt(value, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Check ownership before charging, and find the freelancer who receives the split.
async function resolvePayment(clientId, { proposalId, contractId, milestoneId }) {
  const db = getDbPool();
  let freelancerId = null;
  if (milestoneId) {
    const res = await db.query(
      `SELECT m.status, c.freelancer_id FROM milestones m
       JOIN contracts c ON m.contract_id = c.id
       WHERE m.id = $1 AND c.client_id = $2 AND ($3::int IS NULL OR c.id = $3::int)`,
      [milestoneId, clientId, contractId]
    );
    if (!res.rows.length) throw httpError('Milestone not found or unauthorized', 404);
    if (res.rows[0].status === 'paid') throw httpError('This milestone has already been paid', 400);
    freelancerId = res.rows[0].freelancer_id;
  } else if (contractId) {
    const res = await db.query(`SELECT freelancer_id FROM contracts WHERE id = $1 AND client_id = $2`, [contractId, clientId]);
    if (!res.rows.length) throw httpError('Contract not found or unauthorized', 404);
    freelancerId = res.rows[0].freelancer_id;
  } else if (proposalId) {
    const res = await db.query(
      `SELECT prop.freelancer_id FROM proposals prop
       JOIN projects p ON prop.project_id = p.id
       WHERE prop.id = $1 AND p.client_id = $2`,
      [proposalId, clientId]
    );
    if (!res.rows.length) throw httpError('Proposal not found or unauthorized', 404);
    freelancerId = res.rows[0].freelancer_id;
  } else {
    throw httpError('Either a contract, milestone or proposal is required to process payment', 400);
  }
  return freelancerId;
}

async function getVendor(userId) {
  if (!userId) return null;
  const res = await getDbPool().query(
    `SELECT to_jsonb(p) ->> 'cashfree_vendor_id' AS vendor_id, to_jsonb(p) ->> 'cashfree_vendor_status' AS vendor_status
     FROM profiles p WHERE p.user_id = $1 LIMIT 1`,
    [userId]
  );
  const row = res.rows[0];
  return row?.vendor_id ? { id: row.vendor_id, status: row.vendor_status || '' } : null;
}

// In live mode money is only split to a verified payout account. The sandbox never
// verifies test bank details, so there any created vendor can receive a split.
const UNUSABLE_STATUSES = new Set(['BLOCKED', 'DELETED']);
function vendorCanReceive(vendor, sandbox) {
  if (!vendor) return false;
  const status = String(vendor.status || '').toUpperCase();
  if (UNUSABLE_STATUSES.has(status)) return false;
  return sandbox || status === 'ACTIVE';
}

export async function createCashfreeOrder(user, body) {
  const { sandbox } = config();
  // `amount` is in paise (smallest currency unit), as the checkout screen sends it
  const paise = Number(body.amount);
  if (!Number.isInteger(paise) || paise < MIN_AMOUNT_PAISE) {
    throw httpError(`Amount must be a whole number of at least ${MIN_AMOUNT_PAISE} paise`, 400);
  }
  const target = {
    proposalId: toId(body.proposal_id),
    contractId: toId(body.contract_id),
    milestoneId: toId(body.milestone_id),
  };
  const freelancerId = await resolvePayment(user.id, target);
  const vendor = await getVendor(freelancerId);
  const split = splitAmount(paise / 100);
  const useSplit = vendorCanReceive(vendor, sandbox);

  const profile = (
    await getDbPool().query(`SELECT phone FROM profiles WHERE user_id = $1 LIMIT 1`, [user.id]).catch(() => ({ rows: [] }))
  ).rows[0];
  const phone = String(profile?.phone || '').replace(/\D/g, '').slice(-10);
  if (phone.length !== 10 && !sandbox) {
    throw httpError('Add a 10-digit phone number to your profile before paying', 400);
  }

  const orderId = `fm_${user.id}_${Date.now()}`;
  // What is being paid for travels in order_tags, so verification never trusts the browser for it.
  const order = await cashfreeRequest('/orders', {
    method: 'POST',
    body: {
      order_id: orderId,
      order_amount: split.amount,
      order_currency: CURRENCY,
      customer_details: {
        customer_id: `client_${user.id}`,
        customer_name: String(user.name || user.full_name || 'Client').slice(0, 100),
        customer_email: user.email || undefined,
        customer_phone: phone.length === 10 ? phone : '9999999999',
      },
      order_note: String(body.title || '').trim().slice(0, 200) || undefined,
      order_tags: {
        client_id: String(user.id),
        freelancer_id: String(freelancerId || ''),
        proposal_id: String(target.proposalId || ''),
        contract_id: String(target.contractId || ''),
        milestone_id: String(target.milestoneId || ''),
        split: useSplit ? 'vendor' : 'pending_vendor',
      },
      ...(useSplit ? { order_splits: [{ vendor_id: vendor.id, amount: split.freelancerAmount }] } : {}),
    },
  });

  return {
    order_id: order.order_id,
    payment_session_id: order.payment_session_id,
    amount: split.amount,
    currency: CURRENCY,
    mode: sandbox ? 'sandbox' : 'production',
    platform_fee: split.platformFee,
    freelancer_amount: split.freelancerAmount,
    split_to_freelancer: useSplit,
  };
}

export async function verifyCashfreePayment(user, body) {
  const orderId = String(body?.order_id || '').trim();
  if (!/^fm_\d+_\d+$/.test(orderId)) throw httpError('A valid order_id is required', 400);

  const order = await cashfreeRequest(`/orders/${encodeURIComponent(orderId)}`);
  const tags = order.order_tags || {};
  if (tags.client_id !== String(user.id)) throw httpError('This payment belongs to another account', 403);
  if (order.order_status !== 'PAID') {
    throw httpError(`Payment is not complete (status: ${order.order_status})`, 400);
  }

  const payments = await cashfreeRequest(`/orders/${encodeURIComponent(orderId)}/payments`);
  const paid = (Array.isArray(payments) ? payments : []).find((p) => p.payment_status === 'SUCCESS');
  if (!paid) throw httpError('No successful payment found for this order', 400);

  const split = splitAmount(order.order_amount);
  const splitToVendor = Array.isArray(order.order_splits) && order.order_splits.length > 0;

  return processCheckoutPaymentInDb({
    clientId: user.id,
    proposalId: tags.proposal_id || null,
    contractId: tags.contract_id || null,
    milestoneId: tags.milestone_id || null,
    amount: split.amount,
    title: order.order_note || '',
    description: `Paid via Cashfree (${paid.cf_payment_id})`,
    paymentMethod: 'cashfree',
    providerTxId: `cf_${paid.cf_payment_id}`,
    paymentReference: orderId,
    platformFee: split.platformFee,
    freelancerAmount: split.freelancerAmount,
    // 'split' = Cashfree settles the 90% to the freelancer's vendor account;
    // 'pending_vendor' = the freelancer had no payout account yet, so the platform holds it.
    splitStatus: splitToVendor ? 'split' : 'pending_vendor',
  });
}

// ---------- freelancer payout (vendor) account ----------

// One of Cashfree's fixed Easy Split business types; freelancers are professional service providers.
const FREELANCER_BUSINESS_TYPE = 'Professional Services (Doctors, Lawyers, Architects, CAs, and other Professionals)';
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

async function saveVendor(userId, vendorId, status) {
  try {
    await getDbPool().query(
      `UPDATE profiles SET cashfree_vendor_id = $1, cashfree_vendor_status = $2 WHERE user_id = $3`,
      [vendorId, status, userId]
    );
  } catch (err) {
    if (err?.code === '42703') {
      throw httpError('Payout accounts are not available yet: the database migration has not been run', 503);
    }
    throw err;
  }
}

function describeStatus(status) {
  const s = String(status || '').toUpperCase();
  if (s === 'ACTIVE') return 'Active: payments are split to your account';
  if (s === 'IN_BANK_VALIDATION') return 'Cashfree is verifying your bank details';
  if (s === 'BANK_VALIDATION_FAILED') return 'Cashfree could not verify these bank details';
  if (s === 'BLOCKED') return 'Blocked by Cashfree';
  return s || 'Not set up';
}

export async function getPayoutAccount(user) {
  const { sandbox } = config();
  const vendor = await getVendor(user.id);
  if (!vendor) return { exists: false, sandbox };
  let status = vendor.status;
  let details = {};
  try {
    const remote = await cashfreeRequest(`/easy-split/vendors/${encodeURIComponent(vendor.id)}`);
    status = remote.status || status;
    // Cashfree returns bank / upi either as one object or as a list of them.
    const bank = Array.isArray(remote.bank) ? remote.bank[0] : remote.bank;
    const upi = Array.isArray(remote.upi) ? remote.upi[0] : remote.upi;
    details = {
      name: remote.name || null,
      accountHolder: bank?.account_holder || upi?.account_holder || remote.name || null,
      // Only the last 4 digits are shown back; nothing is stored locally.
      bankLast4: bank?.account_number ? String(bank.account_number).slice(-4) : null,
      ifsc: bank?.ifsc || null,
      upi: upi?.vpa || null,
      settlement: remote.schedule_option?.settlement_schedule_message || null,
    };
    if (status !== vendor.status) await saveVendor(user.id, vendor.id, status);
  } catch (err) {
    console.warn('Could not refresh Cashfree vendor:', err.message);
  }
  return {
    exists: true,
    sandbox,
    vendorId: vendor.id,
    status,
    statusText: describeStatus(status),
    canReceive: vendorCanReceive({ status }, sandbox),
    ...details,
  };
}

export async function savePayoutAccount(user, body) {
  if (String(user.role || '').toLowerCase() !== 'freelancer') {
    throw httpError('Only freelancers can set up a payout account', 403);
  }
  const name = String(body.account_holder || '').trim();
  const phone = String(body.phone || '').replace(/\D/g, '').slice(-10);
  const pan = String(body.pan || '').trim().toUpperCase();
  const ifsc = String(body.ifsc || '').trim().toUpperCase();
  const accountNumber = String(body.account_number || '').replace(/\s/g, '');
  const upi = String(body.upi || '').trim();

  if (name.length < 3) throw httpError('Enter the account holder name as it appears at your bank', 400);
  if (phone.length !== 10) throw httpError('Enter a 10-digit phone number', 400);
  if (!PAN_RE.test(pan)) throw httpError('Enter a valid PAN (for example ABCDE1234F)', 400);
  const useBank = Boolean(accountNumber || ifsc);
  if (useBank) {
    if (!/^\d{6,18}$/.test(accountNumber)) throw httpError('Enter a valid bank account number', 400);
    if (!IFSC_RE.test(ifsc)) throw httpError('Enter a valid IFSC code (for example HDFC0001234)', 400);
  } else if (!/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upi)) {
    throw httpError('Enter bank account details or a valid UPI ID', 400);
  }

  const payout = useBank
    ? { bank: { account_number: accountNumber, account_holder: name, ifsc } }
    : { upi: { vpa: upi, account_holder: name } };
  const common = {
    name,
    email: user.email,
    phone,
    verify_account: true,
    dashboard_access: false,
    schedule_option: 1,
    kyc_details: { account_type: 'Individual', business_type: FREELANCER_BUSINESS_TYPE, pan },
    ...payout,
  };

  // Cashfree does not allow editing a vendor while its bank check is running, so new
  // details always create a fresh vendor account that replaces the stored one.
  const vendorId = `fl_${user.id}_${Date.now().toString(36)}`;
  const vendor = await cashfreeRequest('/easy-split/vendors', {
    method: 'POST',
    body: { vendor_id: vendorId, status: 'ACTIVE', ...common },
  });
  await saveVendor(user.id, vendor.vendor_id, vendor.status || 'IN_BANK_VALIDATION');
  return getPayoutAccount(user);
}
