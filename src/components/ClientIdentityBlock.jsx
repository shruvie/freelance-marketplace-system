'use client';

import Link from 'next/link';
import { Building2, User, Lock, ShieldCheck } from 'lucide-react';

export function formatProjectBudget(project) {
  if (!project) return { primary: '$0', secondary: 'Fixed Price' };
  const isHourly = (project.budgetType || '').toLowerCase() === 'hourly';
  if (isHourly) {
    if (project.hourlyMin && project.hourlyMax) {
      return {
        primary: `₹${Number(project.hourlyMin).toLocaleString()} – ₹${Number(project.hourlyMax).toLocaleString()}/hr`,
        secondary: 'Hourly Rate',
      };
    }
    return {
      primary: `₹${Number(project.budget ?? project.price ?? 0).toLocaleString()}/hr`,
      secondary: 'Hourly Rate',
    };
  }
  return {
    primary: `₹${Number(project.budget ?? project.price ?? 0).toLocaleString()}`,
    secondary: 'Fixed Price',
  };
}

export default function ClientIdentityBlock({ project, compact = false, showIcon = false }) {
  const client = project?.client || {};
  const clientId = client.id || project?.client_id;
  const displayName = client.displayName || 'Client';
  const visibility = client.companyVisibility || (project?.company ? 'public' : 'individual');
  const publicCompanyName = visibility === 'public' ? (client.companyName || project?.company) : null;
  const isVerified = Boolean(client.isVerified);
  const clientType = client.clientType;

  const profileHref = clientId ? `/clients/${clientId}` : null;

  const renderIcon = () => {
    if (!showIcon) return null;
    if (visibility === 'public' && publicCompanyName) {
      return (
        <div className="w-10 h-10 bg-[#F5F7F8] rounded-xl flex items-center justify-center text-gray-700 shrink-0 font-medium text-sm">
          {publicCompanyName.charAt(0).toUpperCase()}
        </div>
      );
    }
    if (visibility === 'confidential') {
      return (
        <div className="w-10 h-10 bg-[#F5F7F8] rounded-xl flex items-center justify-center text-gray-500 shrink-0">
          <Lock className="w-4 h-4" />
        </div>
      );
    }
    return (
      <div className="w-10 h-10 bg-[#F5F7F8] rounded-xl flex items-center justify-center text-emerald-700 shrink-0 font-medium text-sm">
        {client.profileImage ? (
          <img
            src={client.profileImage}
            alt={displayName}
            className="w-full h-full object-cover rounded-xl"
          />
        ) : (
          displayName.charAt(0).toUpperCase()
        )}
      </div>
    );
  };

  const renderNameLine = () => {
    // Case A: Public Company Client
    if (visibility === 'public' && publicCompanyName) {
      return (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {profileHref ? (
              <Link
                href={profileHref}
                onClick={(e) => e.stopPropagation()}
                className="font-medium text-gray-900 hover:text-emerald-600 transition-colors truncate"
              >
                {publicCompanyName}
              </Link>
            ) : (
              <span className="font-medium text-gray-900 truncate">{publicCompanyName}</span>
            )}
            {isVerified && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full"
                title="Verified Client"
              >
                <ShieldCheck className="w-3 h-3" /> Verified
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 font-medium mt-0.5 flex items-center gap-1.5 flex-wrap">
            <span>Posted by {displayName}</span>
            {clientType && !compact && (
              <>
                <span className="text-gray-300">•</span>
                <span>{clientType}</span>
              </>
            )}
            {project?.posted && (
              <>
                <span className="text-gray-300">•</span>
                <span className="text-gray-400">{project.posted}</span>
              </>
            )}
          </p>
        </div>
      );
    }

    // Case C: Confidential Company Identity (never expose company name!)
    if (visibility === 'confidential') {
      return (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {profileHref ? (
              <Link
                href={profileHref}
                onClick={(e) => e.stopPropagation()}
                className="font-medium text-gray-900 hover:text-emerald-600 transition-colors truncate"
              >
                {displayName}
              </Link>
            ) : (
              <span className="font-medium text-gray-900 truncate">{displayName}</span>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-600 bg-[#F5F7F8] px-2 py-0.5 rounded-full">
              <Lock className="w-3 h-3 text-gray-400" /> Confidential Company
            </span>
            {isVerified && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full"
                title="Verified Client"
              >
                <ShieldCheck className="w-3 h-3" /> Verified
              </span>
            )}
          </div>
          <p className="text-xs text-gray-400 font-medium mt-0.5">
            {project?.posted || 'Recently posted'}
          </p>
        </div>
      );
    }

    // Case B: Individual Client (no company name, no empty company labels or placeholders)
    return (
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          {profileHref ? (
            <Link
              href={profileHref}
              onClick={(e) => e.stopPropagation()}
              className="font-medium text-gray-900 hover:text-emerald-600 transition-colors truncate"
            >
              Posted by {displayName}
            </Link>
          ) : (
            <span className="font-medium text-gray-900 truncate">Posted by {displayName}</span>
          )}
          <span className="text-[11px] font-medium text-gray-600 bg-[#F5F7F8] px-2 py-0.5 rounded-full">
            Individual Client
          </span>
          {isVerified && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full"
              title="Verified Client"
            >
              <ShieldCheck className="w-3 h-3" /> Verified
            </span>
          )}
        </div>
        <p className="text-xs text-gray-400 font-medium mt-0.5">
          {project?.posted || 'Recently posted'}
        </p>
      </div>
    );
  };

  return (
    <div className="flex items-center gap-3 min-w-0">
      {renderIcon()}
      {renderNameLine()}
    </div>
  );
}
