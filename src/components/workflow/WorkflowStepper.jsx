'use client';

import { Check } from 'lucide-react';

/**
 * Chevron stage tabs shared by the client and freelancer project views.
 * - Stages before `currentIndex` are done (✓); the last stage is done when `finished`.
 * - Stages after `currentIndex` are locked: grey text, not clickable.
 */
export default function WorkflowStepper({ steps, currentIndex, activeId, finished = false, onSelect }) {
  return (
    <div className="rounded-xl border border-gray-200/80 bg-gray-200/75 overflow-x-auto">
      <div className={`flex ${steps.length > 3 ? 'min-w-[780px]' : 'min-w-[600px]'} w-full items-stretch`}>
        {steps.map((step, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === steps.length - 1;
          const isActive = step.id === activeId;
          const isDone = idx < currentIndex || (isLast && finished);
          const isLocked = idx > currentIndex;

          const clipPath = isFirst
            ? 'polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)'
            : isLast
            ? 'polygon(0 0, 100% 0, 100% 100%, 0 100%, 14px 50%)'
            : 'polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)';

          const stateCls = isActive
            ? 'bg-emerald-600 text-white cursor-pointer'
            : isLocked
            ? 'bg-white text-gray-400 cursor-not-allowed'
            : 'bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900 cursor-pointer';

          return (
            <button
              key={step.id}
              type="button"
              disabled={isLocked}
              aria-disabled={isLocked}
              aria-current={isActive ? 'step' : undefined}
              title={isLocked ? 'Complete the current stage to unlock this' : undefined}
              onClick={() => !isLocked && onSelect(step.id)}
              style={{
                clipPath,
                marginLeft: isFirst ? 0 : '-13px',
                zIndex: steps.length - idx,
              }}
              className={`relative flex-1 h-11 flex items-center justify-center gap-1.5 text-[13px] font-medium transition-colors whitespace-nowrap select-none ${
                isFirst ? 'pl-4 pr-6' : isLast ? 'pl-6 pr-4' : 'pl-6 pr-6'
              } ${stateCls}`}
            >
              {isDone && (
                <Check className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-emerald-600'}`} />
              )}
              <span>{step.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
