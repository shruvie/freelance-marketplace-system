'use client';

import Image from 'next/image';
import { Plus } from '@phosphor-icons/react';

export default function EmptyProjectsState({ onPost, compact = false }) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? 'py-4' : 'py-8'}`}>
      <div className={`w-full ${compact ? 'max-w-[300px]' : 'max-w-[380px]'} rounded-2xl overflow-hidden bg-black`}>
        <Image
          src="/empty-states/no-projects.png"
          alt=""
          width={1536}
          height={1024}
          sizes="(max-width: 640px) 90vw, 380px"
          className="w-full h-auto"
        />
      </div>
      <h3 className="mt-5 text-[16px] font-medium text-gray-900">No projects yet</h3>
      <p className="mt-1 max-w-sm text-[13px] text-gray-500">
        Post your first project to start receiving proposals from freelancers.
      </p>
      <button
        type="button"
        onClick={onPost}
        className="mt-4 inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition-colors"
      >
        <Plus weight="bold" className="w-4 h-4" /> Post a Project
      </button>
    </div>
  );
}
