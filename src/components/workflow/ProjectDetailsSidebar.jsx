import Sidebar from '@/components/workflow/Sidebar';

const formatPosted = (iso) => {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return 'Posted today';
  return `Posted ${days} day${days === 1 ? '' : 's'} ago`;
};

const money = (value) => `₹${Number(value || 0).toLocaleString()}`;

function Fact({ label, value, note, accent = false }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11.5px] text-gray-500">{label}</dt>
      <dd className={`text-[14px] font-medium mt-0.5 ${accent ? 'text-emerald-700' : 'text-gray-900'}`}>{value}</dd>
      {note && <dd className="text-[11px] text-gray-500">{note}</dd>}
    </div>
  );
}

export function ProjectDetailsPanel({ project, showHeading = true }) {
  if (!project) return null;
  const isHourly = project.budgetType === 'hourly';
  const hasRange = isHourly && project.hourlyMin != null && project.hourlyMax != null;
  const budget = hasRange ? `${money(project.hourlyMin)} – ${money(project.hourlyMax)}` : money(project.budget);
  const shortlisted = project.shortlistedCount ? ` (${project.shortlistedCount} shortlisted)` : '';

  return (
    <div className="space-y-5">
      {showHeading && (
        <div>
          <h2 className="text-[16px] font-medium text-gray-900">Project Details</h2>
        </div>
      )}

      <div>
        <h3 className="text-[17px] font-medium text-emerald-950 break-words">{project.title}</h3>
        <p className="text-[12px] text-gray-500 mt-1">
          {[project.category, formatPosted(project.createdAt)].filter(Boolean).join(' · ')}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 p-4 rounded-xl bg-[#F1F6F6] border border-gray-200/60">
        <Fact label="Budget" value={budget} note={isHourly ? 'Hourly rate' : 'Fixed price'} />
        <Fact label="Experience Level" value={project.experienceLevel || 'Not specified'} />
        <Fact label="Estimated Duration" value={project.estimatedDuration || 'Not specified'} />
        <Fact label="Proposals" value={`${project.proposalCount || 0} received${shortlisted}`} accent />
      </dl>

      <section className="space-y-2">
        <h4 className="text-[13.5px] font-medium text-gray-900">About the Project</h4>
        <p className="p-4 rounded-xl border border-gray-200/80 text-[13px] leading-relaxed text-gray-700 whitespace-pre-line break-words">
          {project.description}
        </p>
      </section>

      {project.skills?.length > 0 && (
        <section className="space-y-2.5">
          <h4 className="text-[13.5px] font-medium text-gray-900">Required Skills</h4>
          <ul className="flex flex-wrap gap-2">
            {project.skills.map((skill) => (
              <li
                key={skill}
                className="px-3 py-1 rounded-full bg-emerald-50 text-[12px] font-medium text-emerald-700"
              >
                {skill}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function ProjectDetailsSidebar({ project, onClose }) {
  return (
    <Sidebar title="Project Details" onClose={onClose}>
      <ProjectDetailsPanel project={project} showHeading={false} />
    </Sidebar>
  );
}
