'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FileText, CheckCircle2, Clock, DollarSign, ShieldCheck, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export default function FreelancerContracts() {
  const contracts = [
    {
      id: 1,
      title: "AI Powered ethics & civic app development",
      client: "Amazon / Public Sector Labs",
      status: "Active",
      rate: "$420.00",
      type: "Fixed Price",
      startDate: "Nov 10, 2026",
      milestones: "1 of 2 completed",
      progress: 50
    },
    {
      id: 2,
      title: "Next.js Dashboard for AI Analytics",
      client: "Google",
      status: "Completed",
      rate: "$1,500.00",
      type: "Hourly Contract",
      startDate: "Oct 1, 2026",
      milestones: "All milestones paid",
      progress: 100
    }
  ];

  return (
    <div className="max-w-5xl mx-auto py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-medium text-gray-900 tracking-tight">Active Contracts</h1>
          <p className="text-sm text-gray-500 mt-1 font-medium">Manage deliverables, escrow milestones, and client communications</p>
        </div>
        <Link 
          href="/freelancer/find-projects" 
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium transition-colors shadow-xs"
        >
          Explore More Jobs
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5">
        {contracts.map((c) => (
          <div key={c.id} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-xs space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  c.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-700'
                }`}>
                  {c.status}
                </span>
                <h3 className="text-lg font-medium text-gray-900 mt-2">{c.title}</h3>
                <p className="text-xs text-gray-500 font-medium">Client: {c.client} • Started {c.startDate}</p>
              </div>
              <div className="text-right">
                <div className="text-lg font-medium text-gray-900">{c.rate}</div>
                <div className="text-xs text-gray-400 font-medium">{c.type}</div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs text-gray-500 font-medium mb-1.5">
                <span>Milestones: {c.milestones}</span>
                <span>{c.progress}%</span>
              </div>
              <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${c.progress}%` }} />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-gray-50 text-xs font-medium">
              <span className="flex items-center gap-1 text-emerald-600">
                <ShieldCheck className="w-4 h-4" /> Escrow Funded & Protected
              </span>
              <button className="px-4 py-2 border border-gray-200 hover:bg-gray-50 rounded-xl transition-colors text-gray-700">
                View Contract Details
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
