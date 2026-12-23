'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BankIcon,
  CircleNotchIcon,
  PencilSimpleIcon,
  XIcon,
} from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { PLATFORM_FEE_PERCENT } from '@/lib/platform-fees';

const INPUT =
  'w-full h-10 px-3 rounded-xl border border-gray-200 bg-white text-[13px] text-gray-900 outline-none focus:border-emerald-600';

const EMPTY = { account_holder: '', phone: '', pan: '', account_number: '', ifsc: '', upi: '' };

// Freelancer payout account (Cashfree Easy Split vendor), shown as a compact summary card;
// the setup form opens in a popup. Bank details go straight to Cashfree through the server;
// the marketplace keeps only the vendor id and status.
export default function PayoutAccountCard() {
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [method, setMethod] = useState('bank');
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.payouts
      .getAccount()
      .then((a) => !cancelled && setAccount(a))
      .catch(() => !cancelled && setAccount(null))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload =
        method === 'bank'
          ? { ...form, upi: '' }
          : { ...form, account_number: '', ifsc: '' };
      const saved = await api.payouts.saveAccount(payload);
      setAccount(saved);
      setEditing(false);
      setForm(EMPTY);
      toast.success('Payout account submitted to Cashfree');
    } catch (err) {
      toast.error(err.message || 'Could not save payout account');
    } finally {
      setSaving(false);
    }
  };

  const close = () => !saving && setEditing(false);

  return (
    <>
      <div className="bg-white border border-gray-200/80 rounded-2xl p-5 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <BankIcon weight="fill" className="w-6 h-6 text-emerald-600 shrink-0" aria-hidden="true" />
            <span className="text-[14px] font-medium text-gray-900">Payout details</span>
          </div>
          {!loading && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F5F7F8] hover:bg-gray-200/70 border border-gray-200/80 text-[12px] font-medium text-gray-700 cursor-pointer"
            >
              {account?.exists ? (
                <>
                  <PencilSimpleIcon weight="bold" className="w-3 h-3" aria-hidden="true" /> Edit
                </>
              ) : (
                'Set up'
              )}
            </button>
          )}
        </div>

        {loading ? (
          <CircleNotchIcon weight="bold" className="w-4 h-4 animate-spin text-gray-400" aria-label="Loading" />
        ) : account?.exists ? (
          <dl className="space-y-2 text-[13px]">
            {[
              ['Account holder', account.accountHolder || account.name],
              ['Account', account.bankLast4 ? `•••• ${account.bankLast4}` : null],
              ['IFSC', account.ifsc],
              ['UPI ID', account.upi],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <dt className="text-gray-500">{k}</dt>
                  <dd className="font-medium text-gray-900 truncate">{v}</dd>
                </div>
              ))}
            {!account.bankLast4 && !account.upi && !account.accountHolder && !account.name && (
              <p className="text-gray-500">Details unavailable right now.</p>
            )}
          </dl>
        ) : (
          <div className="space-y-1.5">
            <p className="text-[17px] font-semibold text-gray-900">Not set up</p>
            <p className="text-[12px] text-amber-700">
              Payments to you are held by the platform until you add a bank account or UPI ID.
            </p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {editing && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={close}
              className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-medium text-gray-900">
                    {account?.exists ? 'Change payout account' : 'Set up payouts'}
                  </h2>
                  <p className="text-[12.5px] text-gray-500 mt-0.5">
                    Clients pay through Cashfree. You receive {100 - PLATFORM_FEE_PERCENT}% of each payment in this
                    account; the platform keeps a {PLATFORM_FEE_PERCENT}% fee.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close"
                  className="p-1.5 rounded-full text-gray-400 hover:bg-[#F5F7F8] hover:text-gray-700 cursor-pointer"
                >
                  <XIcon weight="bold" className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={save} className="space-y-3">
                <div className="grid sm:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[12px] text-gray-600">Account holder name</span>
                    <input required value={form.account_holder} onChange={set('account_holder')} className={INPUT} />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[12px] text-gray-600">Phone</span>
                    <input required inputMode="numeric" value={form.phone} onChange={set('phone')} placeholder="10 digits" className={INPUT} />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[12px] text-gray-600">PAN</span>
                    <input required value={form.pan} onChange={set('pan')} placeholder="ABCDE1234F" className={`${INPUT} uppercase`} />
                  </label>
                </div>

                <div className="flex gap-2">
                  {[
                    ['bank', 'Bank account'],
                    ['upi', 'UPI ID'],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setMethod(key)}
                      className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium border cursor-pointer ${
                        method === key ? 'border-emerald-600 text-emerald-700 bg-emerald-50' : 'border-gray-200 text-gray-600'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {method === 'bank' ? (
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[12px] text-gray-600">Account number</span>
                      <input required inputMode="numeric" value={form.account_number} onChange={set('account_number')} className={INPUT} />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[12px] text-gray-600">IFSC</span>
                      <input required value={form.ifsc} onChange={set('ifsc')} placeholder="HDFC0001234" className={`${INPUT} uppercase`} />
                    </label>
                  </div>
                ) : (
                  <label className="block space-y-1 max-w-sm">
                    <span className="text-[12px] text-gray-600">UPI ID</span>
                    <input required value={form.upi} onChange={set('upi')} placeholder="name@bank" className={INPUT} />
                  </label>
                )}

                <p className="text-[11.5px] text-gray-500">
                  These details are sent to Cashfree to create your payout account. The marketplace does not store your bank details.
                </p>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    {saving && <CircleNotchIcon weight="bold" className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    Save payout account
                  </button>
                  <button
                    type="button"
                    onClick={close}
                    disabled={saving}
                    className="px-4 py-2 rounded-xl border border-gray-200 text-[13px] font-medium text-gray-700 hover:bg-[#F5F7F8] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
