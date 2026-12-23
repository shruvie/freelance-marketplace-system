'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Clock, Lock, MessageSquare } from 'lucide-react';
import { api } from '@/lib/api';
import { SkeletonRegion, DetailSkeleton } from '@/components/Skeleton';
import ProjectContractMilestonesView from '@/components/workflow/ProjectContractMilestonesView';
import DirectChat from '@/components/workflow/DirectChat';
import ProjectOverviewCard, { AboutClient } from '@/components/workflow/ProjectOverviewCard';
import WorkflowStepper from '@/components/workflow/WorkflowStepper';

// Freelancer side of the project stages: the client's "Review proposals & hire" stage is skipped.
const FREELANCER_STEPS = [
  { id: 'details', label: 'Project details' },
  { id: 'milestones_contract', label: 'Contract & milestones' },
  { id: 'completed', label: 'Completed' },
];

// ProjectOverviewCard expects camelCase. The Next.js proxy already returns that shape;
// the Python API (snake_case) is mapped.
function toCardProject(p) {
  if (!p) return null;
  if ('createdAt' in p || 'budgetType' in p) return p;
  const c = p.client || {};
  return {
    id: p.id,
    title: p.title,
    description: p.description,
    category: p.category,
    budget: p.budget,
    budgetType: p.budget_type,
    hourlyMin: p.hourly_min,
    hourlyMax: p.hourly_max,
    experienceLevel: p.experience_level,
    estimatedDuration: p.estimated_duration,
    skills: p.skills || [],
    status: p.status,
    deadline: p.deadline,
    createdAt: p.created_at,
    client: {
      id: c.id,
      displayName: c.display_name,
      companyName: c.company_name,
      companyVisibility: c.company_visibility,
    },
  };
}

function CompletedSummary({ contract, closure }) {
  const done = contract.status === 'completed';
  const money = (n) => `${contract.currency || 'INR'} ${Number(n || 0).toLocaleString()}`;
  return (
    <section className="bg-white border border-gray-200/80 rounded-2xl p-6 sm:p-7 space-y-5">
      <div className="flex items-center gap-3">
        {done ? <CheckCircle2 className="w-6 h-6 text-emerald-600" /> : <Clock className="w-6 h-6 text-amber-500" />}
        <div>
          <h2 className="text-[17px] font-medium text-gray-900">
            {done ? 'Project completed' : 'Project not completed yet'}
          </h2>
          <p className="text-[13px] text-gray-500">
            {done
              ? 'All work on this contract has been delivered and closed.'
              : 'This unlocks once the client closes the contract.'}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-[#F5F7F8] border border-gray-200/80">
        <div>
          <p className="text-[11.5px] text-gray-500">Agreed price</p>
          <p className="text-[16px] font-medium text-gray-900 mt-0.5">{money(contract.agreedPrice)}</p>
        </div>
        <div>
          <p className="text-[11.5px] text-gray-500">Confirmed paid</p>
          <p className="text-[16px] font-medium text-emerald-700 mt-0.5">{money(closure?.confirmedAmount)}</p>
        </div>
        <div>
          <p className="text-[11.5px] text-gray-500">Milestones</p>
          <p className="text-[16px] font-medium text-gray-900 mt-0.5">
            {closure?.completedMilestones || 0} of {closure?.totalMilestones || 0} completed
          </p>
        </div>
      </div>
    </section>
  );
}

/**
 * Freelancer's view of one project, with the same stage tabs as the client's project page.
 * Give `projectId` (from a proposal) and/or `contractId` (from a contract link).
 * Stages: Project details → Contract & milestones (unlocks once a contract exists) → Completed.
 */
export default function FreelancerProjectStages({ projectId: projectIdProp = null, contractId: contractIdProp = null, proposalId = null }) {
  const [project, setProject] = useState(null);
  const [proposal, setProposal] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [contractId, setContractId] = useState(contractIdProp);
  const [loading, setLoading] = useState(true);
  const [selectedStep, setSelectedStep] = useState(null);
  const [me, setMe] = useState(null);
  const [thread, setThread] = useState([]);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const me = await api.auth.me().catch(() => null);
        let ws = null;
        if (contractIdProp) ws = await api.contracts.getWorkspace(contractIdProp).catch(() => null);
        const pid = projectIdProp || ws?.contract?.projectId || null;

        const myProposals = me?.id ? await api.proposals.getAll(me.id).catch(() => []) : [];
        const mine =
          (Array.isArray(myProposals) ? myProposals : []).find((p) =>
            proposalId ? String(p.id) === String(proposalId) : String(p.projectId) === String(pid)
          ) || null;

        // Opened from a proposal: pick up its contract, if the client has made one.
        const cid = contractIdProp || mine?.contractId || null;
        if (!ws && cid) ws = await api.contracts.getWorkspace(cid).catch(() => null);

        const p = pid ? await api.projects.getById(pid).catch(() => null) : null;
        const clientId = p?.client?.id ?? p?.client_id ?? ws?.contract?.client?.id ?? mine?.clientId ?? null;
        const rows =
          me?.id && clientId ? await api.messages.getThread(me.id, clientId).catch(() => []) : [];
        if (!active) return;
        setMe(me);
        // Only this project's messages (older direct messages have no project).
        setThread(
          (Array.isArray(rows) ? rows : []).filter(
            (m) => m.projectId == null || String(m.projectId) === String(pid)
          )
        );
        setProposal(mine);
        setWorkspace(ws);
        setContractId(cid);
        setProject(toCardProject(p));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [projectIdProp, contractIdProp, proposalId]);

  const contract = workspace?.contract || null;
  const isCompleted = contract?.status === 'completed';
  // No contract yet → still on Project details. Contract → Contract & milestones. Completed → Completed.
  const currentIndex = isCompleted ? 2 : contract ? 1 : 0;
  const activeStep =
    selectedStep && FREELANCER_STEPS.findIndex((s) => s.id === selectedStep) <= currentIndex
      ? selectedStep
      : FREELANCER_STEPS[currentIndex].id;

  const clientInfo = project?.client || {};
  const clientId = clientInfo.id ?? contract?.client?.id ?? proposal?.clientId ?? null;
  const clientName =
    (clientInfo.companyVisibility !== 'confidential' && clientInfo.companyName) ||
    clientInfo.displayName ||
    proposal?.clientName ||
    'the client';
  // The freelancer can chat once the client has written first (or a contract exists).
  const clientMessaged = thread.some((m) => String(m.senderId) === String(clientId));
  const canChat = Boolean(clientId && (clientMessaged || contract));
  const lastMessage = thread.length > 0 ? thread[thread.length - 1] : null;

  const highlight = contract
    ? {
        label: 'Agreed price',
        value: `${contract.currency || 'INR'} ${Number(contract.agreedPrice || 0).toLocaleString()}`,
      }
    : {
        label: 'Your proposal',
        value: proposal
          ? `₹${Number(proposal.bidAmount || 0).toLocaleString()} · ${proposal.status || 'In Review'}`
          : '—',
      };

  if (loading) {
    return (
      <SkeletonRegion label="Loading project">
        <DetailSkeleton />
      </SkeletonRegion>
    );
  }

  return (
    <div className="space-y-5 pb-10">
      <WorkflowStepper
        steps={FREELANCER_STEPS}
        currentIndex={currentIndex}
        activeId={activeStep}
        finished={isCompleted}
        onSelect={setSelectedStep}
      />

      {activeStep === 'details' &&
        (project ? (
          // Borderless layout: a line on the right of the project section, a line under About the Client,
          // and the chat card below it.
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
            <div className="xl:col-span-8 min-w-0 xl:pr-8 xl:border-r xl:border-gray-200/80">
              <ProjectOverviewCard project={project} highlight={highlight} bare />
            </div>
            <div className="xl:col-span-4 xl:sticky xl:top-[92px] space-y-6">
              {project.client && (
                <div className="pb-6 border-b border-gray-200/80">
                  <AboutClient client={project.client} bare />
                </div>
              )}
              {clientId && (
                  <section
                    className={`space-y-3 rounded-2xl border p-4 ${
                      canChat ? 'bg-white border-gray-200/80' : 'bg-[#F5F7F8] border-gray-200/70'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          canChat ? 'bg-emerald-50 text-emerald-600' : 'bg-white text-gray-400'
                        }`}
                      >
                        {canChat ? <MessageSquare className="w-4.5 h-4.5" /> : <Lock className="w-4 h-4" />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[14px] font-medium text-gray-900">Messages with {clientName}</p>
                        <p className="text-[12.5px] text-gray-500 line-clamp-2">
                          {canChat
                            ? lastMessage
                              ? `${String(lastMessage.senderId) === String(me?.id) ? 'You: ' : ''}${lastMessage.message || 'Sent a file'}`
                              : 'Start the conversation about this project.'
                            : 'Chat opens once the client messages you about this proposal.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canChat}
                      onClick={() => setChatOpen(true)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium cursor-pointer disabled:bg-gray-200 disabled:text-gray-500 disabled:cursor-not-allowed"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Open chat
                    </button>
                  </section>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-gray-200/80 bg-white p-10 text-center text-sm text-gray-500">
            This project is no longer available.
          </div>
        ))}

      {/* Same Contract & milestones view as the client, in freelancer mode
          (upload deliverables, confirm payments, accept the contract). */}
      {activeStep === 'milestones_contract' && contractId && (
        <ProjectContractMilestonesView
          role="freelancer"
          projectId={project?.id ?? contract?.projectId}
          projectContracts={[
            {
              id: Number(contractId),
              ...(contract || {}),
              freelancerName: contract?.freelancer?.name || me?.name,
            },
          ]}
          onRefreshParent={() =>
            api.contracts
              .getWorkspace(contractId)
              .then((ws) => ws && setWorkspace(ws))
              .catch(() => {})
          }
        />
      )}

      {activeStep === 'completed' && contract && (
        <CompletedSummary contract={contract} closure={workspace?.closureSummary} />
      )}

      {/* Project chat drawer — same chat as the Messages page. Framer-motion drops the transform
          once x settles at 0, so offer sidebars opened from inside it still cover the screen. */}
      <AnimatePresence>
        {chatOpen && me && clientId && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setChatOpen(false)}
              className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              className="relative z-10 h-full w-full max-w-[640px] bg-white border-l border-gray-200/80 shadow-2xl flex flex-col pt-5 overflow-hidden"
            >
              <DirectChat
                className="h-full min-h-0 flex-1"
                user={me}
                partner={{
                  partnerId: clientId,
                  partnerName: clientName,
                  partnerAvatar: clientInfo.profileImage || null,
                  partnerRole: 'client',
                  projectId: project?.id ?? null,
                  projectTitle: project?.title,
                  proposalId: proposal?.id ?? null,
                }}
                rolePrefix="freelancer"
                backHiddenClass=""
                onBack={() => setChatOpen(false)}
                onSent={(msg) => msg && setThread((prev) => [...prev, msg])}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
