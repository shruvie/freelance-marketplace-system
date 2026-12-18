'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { api, API_URL, getHeaders } from '@/lib/api';
import Link from 'next/link';
import { Briefcase, FileText, CheckCircle2, DollarSign, Clock, ArrowRight, ShieldCheck, Star, Loader2 } from 'lucide-react';
import ProjectCard from '@/components/ProjectCard';

export default function FreelancerDashboard() {
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboardData() {
      setLoading(true);
      try {
        const me = await api.auth.me().catch(() => null);
        setUser(me);
        const projList = await api.projects.getAll(me?.id ? { freelancer_id: me.id } : {}).catch(() => []);
        setProjects(projList ? projList.slice(0, 3) : []);

        const res = await fetch(`${API_URL}/proposals`, { headers: getHeaders() }).catch(() => null);
        if (res && res.ok) {
          const appList = await res.json();
          setApplications(appList ? appList.slice(0, 3) : []);
        }
      } catch (err) {
        console.error("Dashboard error:", err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
        <p className="text-sm font-medium text-gray-500">Loading your workspace...</p>
      </div>
    );
  }

  const profile = user?.profile || {};

  return (
    <div className="max-w-[1200px] mx-auto space-y-8 py-6">
      
      {/* Welcome Banner */}
      <div className="bg-white rounded-2xl p-8 border border-gray-100 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-medium text-emerald-600 uppercase tracking-wider">Freelancer Hub</span>
          <h1 className="text-3xl font-medium text-gray-900 mt-1">
            Welcome back, {user?.full_name || user?.name || 'Freelancer'}
          </h1>
          <p className="text-sm text-gray-500 font-medium mt-1">
            {profile.title || 'AI Specialist'} • Explore matching projects and manage your active proposals.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/freelancer/find-projects"
            className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium transition-colors shadow-xs"
          >
            Find Projects
          </Link>
          <Link
            href="/freelancer/profile"
            className="px-6 py-2.5 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-sm font-medium transition-colors"
          >
            View Profile
          </Link>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-medium">Hourly Rate</span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-medium text-gray-900">${profile.hourly_rate || '50'}/hr</div>
          <span className="text-xs text-gray-400 font-medium">Profile rate</span>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-medium">Proposals Submitted</span>
            <FileText className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-medium text-gray-900">{applications.length}</div>
          <span className="text-xs text-emerald-600 font-medium">Active in review</span>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-medium">Profile Completeness</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-medium text-gray-900">
            {profile.hourly_rate && profile.title ? '100%' : '75%'}
          </div>
          <span className="text-xs text-gray-400 font-medium">Verified status</span>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-medium">Job Success</span>
            <Star className="w-4 h-4 text-yellow-400 fill-current" />
          </div>
          <div className="text-2xl font-medium text-gray-900">5.0 ★</div>
          <span className="text-xs text-gray-400 font-medium">Top Rated AI Talent</span>
        </div>
      </div>

      {/* Main Grid: Projects & Proposals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Recommended Live Projects */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium text-gray-900">Recommended Live Projects</h2>
            <Link href="/freelancer/find-projects" className="text-xs font-medium text-emerald-600 hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-4">
            {projects.map((proj, idx) => (
              <ProjectCard
                key={proj.id}
                project={proj}
                index={idx}
                showApplyButton={false}
              />
            ))}
          </div>
        </div>

        {/* Recent Applications Activity */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium text-gray-900">Recent Applications</h2>
            <Link href="/freelancer/applications" className="text-xs font-medium text-emerald-600 hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 divide-y divide-gray-100">
            {applications.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <FileText className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                <p className="text-xs font-medium">No proposals submitted yet.</p>
                <Link href="/freelancer/find-projects" className="text-xs text-emerald-600 font-medium hover:underline mt-2 inline-block">
                  Submit your first proposal
                </Link>
              </div>
            ) : (
              applications.map((app) => (
                <div key={app.id} className="py-4 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-medium text-gray-900 truncate max-w-[200px]">{app.projectTitle}</h4>
                    <span className="text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">{app.status}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-gray-400 font-medium">
                    <span>Client: {app.clientName}</span>
                    <span className="text-gray-900">${app.bidAmount}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
