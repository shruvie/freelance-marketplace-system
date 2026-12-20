'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import {
  Building2,
  Lock,
  ShieldCheck,
  MapPin,
  Globe,
  Settings,
  Briefcase,
  FileSignature,
  CreditCard,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function ClientProfilePage() {
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const me = await api.auth.me();
        const ws = await api.clients.getWorkspace(me.id);
        setWorkspace(ws);
      } catch (err) {
        if (err?.message !== 'Not authenticated') {
          toast.error(err.message || 'Failed to load client profile', { id: 'load-profile-err' });
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-44 rounded-2xl bg-[#F5F7F8] border border-gray-200/80 animate-pulse" />
        <div className="h-64 rounded-2xl bg-[#F5F7F8] border border-gray-200/80 animate-pulse" />
      </div>
    );
  }

  const profile = workspace?.profile || {};
  const stats = workspace?.stats || {};

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200/80 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-medium text-gray-900">{profile.name || 'Client Account'}</h1>
            {profile.isVerified && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-[12px] font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                Verified Account
              </span>
            )}
            <span className="px-2.5 py-0.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-gray-700 text-[12px] font-medium">
              {profile.clientType || 'Individual'} Client
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[13px] text-gray-500">
            {profile.companyName && (
              <span className="inline-flex items-center gap-1.5 text-gray-800 font-medium">
                {profile.isCompanyPublic ? (
                  <Building2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Lock className="w-4 h-4 text-gray-500" />
                )}
                {profile.companyName} ({profile.isCompanyPublic ? 'Public on listings' : 'Confidential on public listings'})
              </span>
            )}
            {profile.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {profile.location}
              </span>
            )}
            {profile.website && (
              <a
                href={profile.website.startsWith('http') ? profile.website : `https://${profile.website}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-emerald-600 hover:underline"
              >
                <Globe className="w-3.5 h-3.5" />
                {profile.website}
              </a>
            )}
          </div>
        </div>

        <Link
          href="/client/settings"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition-colors shrink-0"
        >
          <Settings className="w-4 h-4" />
          Edit Company & Privacy
        </Link>
      </div>

      {/* Real Activity Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12.5px] font-medium text-gray-500">Projects Posted</span>
            <Briefcase className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-[24px] font-medium text-gray-900">{stats.totalProjects || 0}</p>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12.5px] font-medium text-gray-500">Contracts</span>
            <FileSignature className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-[24px] font-medium text-gray-900">
            {(stats.activeContracts || 0) + (stats.completedContracts || 0)}
          </p>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12.5px] font-medium text-gray-500">Verified Spend</span>
            <CreditCard className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-[24px] font-medium text-gray-900">
            ${Number(stats.totalSpent || 0).toLocaleString()}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-3">
          <h2 className="text-[16px] font-medium text-gray-900">Organization & Project Preferences</h2>
          <div className="space-y-2.5 text-[13.5px]">
            <div className="flex justify-between py-2 border-b border-gray-200/70">
              <span className="text-gray-500">Primary Email</span>
              <span className="text-gray-900 font-medium">{profile.email || '—'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-200/70">
              <span className="text-gray-500">Industry</span>
              <span className="text-gray-900">{profile.industry || 'Not specified'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-200/70">
              <span className="text-gray-500">Communication Preference</span>
              <span className="text-gray-900">{profile.communicationPref || 'In-platform Messaging'}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-500">Member Since</span>
              <span className="text-gray-900">
                {profile.memberSince ? new Date(profile.memberSince).toLocaleDateString() : '—'}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-3">
          <h2 className="text-[16px] font-medium text-gray-900">About & Public Visibility</h2>
          <p className="text-[13.5px] text-gray-600 leading-relaxed">
            {profile.companyDescription ||
              'No company overview added yet. Update your company summary or confidentiality visibility anytime from Settings.'}
          </p>
          <div className="p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[12.5px] text-gray-600">
            {profile.clientType === 'Individual'
              ? 'As an individual client, your public display name is shown on your job listings with no empty company label.'
              : profile.isCompanyPublic
              ? `Your company name (${profile.companyName || 'set in Settings'}) appears publicly unless marked confidential per project.`
              : 'Your company name is confidential and hidden on all public project listings and public API responses.'}
          </div>
        </div>
      </div>
    </div>
  );
}
