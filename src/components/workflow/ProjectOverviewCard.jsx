'use client';

import { BadgeCheck, Building2, Copy, ExternalLink, Lock, Paperclip, Star, User } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_STYLE = {
  open: { label: 'Open', cls: 'bg-sky-50 text-sky-600' },
  in_progress: { label: 'In progress', cls: 'bg-amber-50 text-amber-600' },
  completed: { label: 'Completed', cls: 'bg-emerald-50 text-emerald-700' },
  cancelled: { label: 'Cancelled', cls: 'bg-red-50 text-red-600' },
};

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const formatBudget = (p) =>
  p?.budgetType === 'hourly' && p?.hourlyMin && p?.hourlyMax
    ? `₹${p.hourlyMin}–₹${p.hourlyMax}/hr`
    : `₹${Number(p?.budget || 0).toLocaleString()}`;

/**
 * Project details card shared by the client and freelancer project views.
 * `project` uses camelCase fields; `highlight` is the fourth stat ({ label, value }).
 */
/** "About the Client" card for the freelancer view. Hides company details the client keeps confidential. */
export function AboutClient({ client, bare = false }) {
  const isPublic = client.companyVisibility === 'public';
  const name =
    client.companyVisibility === 'confidential'
      ? `${client.displayName || 'Client'} (Confidential)`
      : (isPublic && client.companyName) || client.displayName || 'Individual client';
  const rows = [
    ['Client type', client.clientType],
    ['Location', client.location],
    ['Industry', isPublic ? client.industry : null],
    ['Jobs posted', client.jobsPostedCount ? String(client.jobsPostedCount) : null],
    ['Hires', client.hiresCount ? String(client.hiresCount) : null],
    ['Total spent', client.totalSpent > 0 ? `₹${Number(client.totalSpent).toLocaleString()}` : null],
    ['Member since', client.memberSince],
  ].filter(([, v]) => v);
  const website = isPublic && client.website ? client.website : null;
  // Bare: no box and no row lines, just spacing.
  const rowPad = bare ? 'py-2' : 'px-4 py-3';

  return (
    <section className={bare ? 'space-y-3' : 'bg-white border border-gray-200/80 rounded-2xl p-6 space-y-3'}>
      <h2 className="text-[16px] font-medium text-gray-900">About the Client</h2>
      <div className={bare ? 'space-y-1 text-[13px]' : 'rounded-xl border border-gray-200/80 divide-y divide-gray-200/70 text-[13px]'}>
        <div className={`flex items-center gap-3 ${rowPad}`}>
          <span className="w-10 h-10 rounded-full bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center overflow-hidden shrink-0">
            {client.profileImage && isPublic ? (
              <img src={client.profileImage} alt="" className="w-full h-full object-cover" />
            ) : client.companyVisibility === 'confidential' ? (
              <Lock className="w-4 h-4 text-gray-400" />
            ) : (
              <User className="w-4 h-4 text-gray-400" />
            )}
          </span>
          <div className="min-w-0">
            <p className="font-medium text-gray-900 truncate">{name}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px]">
              {client.isVerified ? (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <BadgeCheck className="w-3.5 h-3.5" /> Verified
                </span>
              ) : (
                <span className="text-gray-400">Not verified</span>
              )}
              {client.reviewCount > 0 && client.rating != null ? (
                <span className="inline-flex items-center gap-1 text-gray-700">
                  <Star className="w-3.5 h-3.5 text-yellow-400 fill-current" />
                  {client.rating} ({client.reviewCount})
                </span>
              ) : (
                <span className="text-gray-400">No reviews yet</span>
              )}
            </div>
          </div>
        </div>
        {rows.map(([k, v]) => (
          <div key={k} className={`flex items-center justify-between gap-3 ${rowPad}`}>
            <span className="text-gray-500 shrink-0">{k}</span>
            <span className="font-medium text-gray-900 text-right truncate">{v}</span>
          </div>
        ))}
        {website && (
          <div className={`flex items-center justify-between gap-3 ${rowPad}`}>
            <span className="text-gray-500 shrink-0">Website</span>
            <a
              href={website.startsWith('http') ? website : `https://${website}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline truncate"
            >
              {website.replace(/^https?:\/\//, '')} <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

export default function ProjectOverviewCard({ project, highlight, bare = false }) {
  const st = STATUS_STYLE[project.status] || { label: project.status, cls: 'bg-gray-100 text-gray-700' };

  return (
    <section
      className={bare ? 'space-y-6' : 'bg-white border border-gray-200/80 rounded-2xl p-6 sm:p-7 space-y-6'}
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[12px] font-medium text-gray-700">
            #{project.id}
          </span>
          <span className={`inline-flex items-center justify-center px-3.5 py-1 rounded-full text-[12px] font-medium ${st.cls}`}>
            {st.label}
          </span>
          {project.client?.companyVisibility === 'confidential' ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[12px] font-medium text-gray-600">
              <Lock className="w-3 h-3" /> Confidential
            </span>
          ) : (
            project.client?.companyName && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-[12px] font-medium text-gray-600">
                <Building2 className="w-3 h-3 text-emerald-600" /> {project.client.companyName}
              </span>
            )
          )}
        </div>

        <h1 className="text-[22px] sm:text-[24px] font-medium text-gray-900 tracking-tight">
          {project.title}
        </h1>
        <p className="text-[13px] text-gray-500">
          {project.category} · {project.posted || `Posted ${formatDate(project.createdAt)}`}
        </p>
      </div>

      {/* Highlights Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80">
        <div>
          <p className="text-[11.5px] text-gray-500">Budget</p>
          <p className="text-[16px] font-medium text-gray-900 mt-0.5">{formatBudget(project)}</p>
          <p className="text-[11px] text-gray-400">
            {project.budgetType === 'hourly' ? 'Hourly range' : 'Fixed price'}
          </p>
        </div>
        <div>
          <p className="text-[11.5px] text-gray-500">Experience Level</p>
          <p className="text-[16px] font-medium text-gray-900 mt-0.5">
            {project.experienceLevel || 'Intermediate'}
          </p>
        </div>
        <div>
          <p className="text-[11.5px] text-gray-500">Estimated Duration</p>
          <p className="text-[16px] font-medium text-gray-900 mt-0.5">
            {project.estimatedDuration || 'Flexible'}
          </p>
        </div>
        <div>
          <p className="text-[11.5px] text-gray-500">{highlight.label}</p>
          <p className="text-[16px] font-medium text-emerald-700 mt-0.5">{highlight.value}</p>
        </div>
      </div>

      {/* Project Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          <div className="space-y-2">
            <h2 className="text-[14.5px] font-medium text-gray-900">About the Project</h2>
            <div className="p-4 rounded-xl bg-white border border-gray-200/80">
              <p className="text-[13.5px] text-gray-700 leading-relaxed whitespace-pre-line">
                {project.description || 'No description provided.'}
              </p>
            </div>
          </div>

          {project.skills?.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-[14.5px] font-medium text-gray-900">Required Skills</h2>
              <div className="flex flex-wrap gap-1.5">
                {project.skills.map((skill) => (
                  <span
                    key={skill}
                    className="px-3 py-1 rounded-full bg-emerald-50/70 text-emerald-700 text-[12px] font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {project.attachments?.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-[14.5px] font-medium text-gray-900">Attachments</h2>
              <div className="space-y-2">
                {project.attachments.map((att, idx) => (
                  <a
                    key={idx}
                    href={att}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#F5F7F8] border border-gray-200/80 text-[13px] font-medium text-gray-700 hover:text-emerald-700"
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <Paperclip className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="truncate">{String(att)}</span>
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="space-y-2">
          <h2 className="text-[14.5px] font-medium text-gray-900">Listing Details</h2>
          <div className="rounded-xl border border-gray-200/80 divide-y divide-gray-200/70 text-[13px]">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-gray-500">Posted Date</span>
              <span className="font-medium text-gray-900">{formatDate(project.createdAt)}</span>
            </div>
            {project.deadline && (
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-gray-500">Target Deadline</span>
                <span className="font-medium text-gray-900">{formatDate(project.deadline)}</span>
              </div>
            )}
            <div className="flex items-center justify-between px-4 py-3 gap-3">
              <span className="text-gray-500 shrink-0">Client Identity</span>
              <span className="font-medium text-gray-900 text-right truncate">
                {project.client?.companyVisibility === 'confidential'
                  ? `${project.client?.displayName || 'Client'} (Confidential)`
                  : project.client?.companyName || project.client?.displayName || 'Individual Client'}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-gray-500">Project ID</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(String(project.id));
                  toast.success('Project ID copied');
                }}
                className="inline-flex items-center gap-1.5 font-medium text-gray-900 hover:text-emerald-600 cursor-pointer"
              >
                #{project.id} <Copy className="w-3.5 h-3.5 text-gray-400" />
              </button>
            </div>
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}
