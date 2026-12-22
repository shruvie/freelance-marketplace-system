'use client';

import OfferNegotiationWorkspace from '@/components/workflow/OfferNegotiationWorkspace';
import ProjectDetailsSidebar from '@/components/workflow/ProjectDetailsSidebar';

/**
 * Header actions for a chat about a project, plus the offer/terms/project sidebars they open.
 * `panel` is null, 'project', 'offer' or 'propose'; `project` is opened from the project name link below the person's name.
 */
export default function ProjectChatActions({ discussion, rolePrefix, panel, onPanelChange, onOfferUpdated }) {
  const { project, freelancer, proposal, offer } = discussion;
  const close = () => onPanelChange(null);

  return (
    <>
      {freelancer && (
        <button
          type="button"
          onClick={() => onPanelChange('offer')}
          className="px-5 py-2 rounded-full bg-[#EFEFEF] hover:bg-gray-200/80 text-[13.5px] font-medium text-gray-900 transition-colors cursor-pointer"
        >
          View offer
        </button>
      )}

      {panel === 'project' && <ProjectDetailsSidebar project={project} onClose={close} />}
      {freelancer && (panel === 'offer' || panel === 'propose') && (
        <OfferNegotiationWorkspace
          key={panel}
          panel={panel}
          onClose={close}
          onOfferUpdated={onOfferUpdated}
          projectId={project.id}
          initialOfferId={offer?.id || null}
          initialProposalId={proposal?.id || null}
          initialFreelancerId={freelancer.id}
          rolePrefix={rolePrefix}
        />
      )}
    </>
  );
}
