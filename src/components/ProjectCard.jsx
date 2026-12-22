'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { Bookmark, Clock, MapPin, Users, ArrowUpRight, Layers } from 'lucide-react';
import ClientIdentityBlock, { formatProjectBudget } from './ClientIdentityBlock';

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1];

export default function ProjectCard({
  project,
  index = 0,
  isSaved = false,
  onToggleSave,
  onSelect,
  onApply,
  showApplyButton = true,
}) {
  const { primary: budgetText, secondary: budgetLabel } = formatProjectBudget(project);
  const experienceLevel = project.experienceLevel || project.level;
  const duration = project.estimatedDuration || project.duration;
  const skills = Array.isArray(project.skills) ? project.skills : [];
  const location = project.client?.location || project.location;
  const proposalCount =
    typeof project.proposalCount === 'number' ? project.proposalCount : null;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      whileHover={{ y: -2 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index * 0.04, 0.2),
        ease: EASE_OUT_EXPO,
      }}
      onClick={() => onSelect?.(project)}
      className={`bg-white border border-gray-200/80 hover:border-gray-300/90 rounded-2xl p-6 relative transition-colors group ${
        onSelect ? 'cursor-pointer' : ''
      }`}
    >
      {/* Top Row: Highlighted Job Name First + Bookmark */}
      <div className="flex items-start justify-between gap-4 mb-2.5">
        <h2 className="text-[20px] font-medium text-emerald-700 group-hover:text-emerald-800 transition-colors leading-snug">
          {project.title}
        </h2>

        {onToggleSave && (
          <motion.button
            whileTap={{ scale: 0.92 }}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(project.id);
            }}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all shrink-0 cursor-pointer ${
              isSaved
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-[#F5F7F8] text-gray-600 hover:bg-gray-200/70'
            }`}
            aria-label={isSaved ? 'Remove bookmark' : 'Save job'}
          >
            {isSaved ? 'Saved' : 'Save'}
            <Bookmark
              className={`w-3.5 h-3.5 transition-transform ${
                isSaved ? 'fill-emerald-600 text-emerald-600 scale-110' : ''
              }`}
            />
          </motion.button>
        )}
      </div>

      {/* Client Identity (No company icon) */}
      <div className="mb-3.5">
        <ClientIdentityBlock project={project} showIcon={false} />
      </div>

      {/* Short Description Preview */}
      {project.description && (
        <p className="text-xs text-gray-500 leading-relaxed line-clamp-2 mb-4">
          {project.description}
        </p>
      )}

      {/* Metrics Row: Level, Duration, Proposal Count & Location */}
      {(experienceLevel || duration || proposalCount !== null || location) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-gray-500 mb-4">
          {experienceLevel && (
            <span className="inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-gray-400" />
              {experienceLevel}
            </span>
          )}
          {duration && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-gray-400" />
              {duration}
            </span>
          )}
          {proposalCount !== null && (
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-gray-400" />
              {proposalCount === 0
                ? 'Be the first to submit a proposal'
                : `${proposalCount} proposal${proposalCount === 1 ? '' : 's'}`}
            </span>
          )}
          {location && (
            <span className="inline-flex items-center gap-1 text-gray-500">
              <MapPin className="w-3.5 h-3.5 text-gray-400" />
              {location}
            </span>
          )}
        </div>
      )}

      {/* Skills Badges Only */}
      {skills.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-5">
          {skills.slice(0, 4).map((skill) => (
            <span
              key={skill}
              className="px-3 py-1 bg-emerald-50/70 text-emerald-700 text-xs font-medium rounded-full"
            >
              {skill}
            </span>
          ))}
          {skills.length > 4 && (
            <span className="text-xs font-medium text-gray-400 px-1">
              +{skills.length - 4} more
            </span>
          )}
        </div>
      )}

      {/* Footer: Budget & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-100">
        <div>
          <div className="text-lg font-medium text-gray-900">{budgetText}</div>
          <div className="text-[11px] text-gray-400 font-medium">{budgetLabel}</div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href={`/projects/${project.id}`}
            onClick={(e) => e.stopPropagation()}
            className="px-4 py-2.5 bg-[#F5F7F8] hover:bg-gray-200/70 text-gray-700 rounded-xl text-xs font-medium transition-colors inline-flex items-center gap-1"
          >
            View Project <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>

          {showApplyButton && onApply && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={(e) => {
                e.stopPropagation();
                onApply(project);
              }}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-medium transition-colors cursor-pointer"
            >
              Send Proposal
            </motion.button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
