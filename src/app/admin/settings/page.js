'use client';

import Link from 'next/link';
import { ShieldCheck, Database, KeyRound, ArrowUpRight } from 'lucide-react';
import { AdminAuthPrompt, useAdminOverview } from '@/components/admin/AdminSectionView';

export default function AdminSettingsPage() {
  const { data, authRequired } = useAdminOverview();
  const s = data?.summary || {};

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/admin"
          className="px-3.5 py-1.5 rounded-full text-[12px] font-medium border bg-white text-gray-700 border-gray-200/80 hover:bg-[#F5F7F8]"
        >
          Hub Overview
        </Link>
        <Link
          href="/admin/settings"
          className="px-3.5 py-1.5 rounded-full text-[12px] font-medium border bg-[#1C1B20] text-white border-[#1C1B20]"
        >
          Settings
        </Link>
      </div>

      {authRequired && <AdminAuthPrompt />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-emerald-600" />
            <h2 className="text-[16px] font-medium text-gray-900">Marketplace Operational Status</h2>
          </div>
          <div className="space-y-2.5 text-[13px]">
            <div className="flex justify-between py-2 border-b border-gray-100">
              <span className="text-gray-500">Registered Users</span>
              <span className="font-medium text-gray-900">{s.users?.total ?? '—'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-100">
              <span className="text-gray-500">Posted Projects</span>
              <span className="font-medium text-gray-900">{s.projects?.total ?? '—'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-100">
              <span className="text-gray-500">Contracts Tracked</span>
              <span className="font-medium text-gray-900">{s.contracts?.total ?? '—'}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-500">Payment Tracking Model</span>
              <span className="font-medium text-emerald-700">External Direct Transfer Ledger (MVP)</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-emerald-600" />
            <h2 className="text-[16px] font-medium text-gray-900">Role Access &amp; Switcher</h2>
          </div>
          <p className="text-[13px] text-gray-600 leading-relaxed">
            Use the Admin Control Center to jump across all client, freelancer, and system views. Logging in with an <code className="px-1.5 py-0.5 rounded bg-[#F5F7F8]">admin</code> account lets you inspect protected client and freelancer routes without role redirection.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Open Admin Hub
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-gray-200/80 hover:bg-[#F5F7F8] text-gray-700 text-[12.5px] font-medium"
            >
              Login / Switch Role <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
