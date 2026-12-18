'use client';

import { useState, useEffect } from 'react';
import { Search, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { api } from '@/lib/api';
import ProjectCard from '@/components/ProjectCard';

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const data = await api.projects.getAll();
        setProjects(data || []);
      } catch (err) {
        console.error('Failed to load projects:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const filteredProjects = projects.filter((p) => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      (p.title && p.title.toLowerCase().includes(q)) ||
      (p.description && p.description.toLowerCase().includes(q)) ||
      (p.client?.displayName && p.client.displayName.toLowerCase().includes(q)) ||
      (p.client?.companyVisibility === 'public' &&
        p.client?.companyName &&
        p.client.companyName.toLowerCase().includes(q)) ||
      (p.category && p.category.toLowerCase().includes(q)) ||
      (p.skills && p.skills.some((s) => s.toLowerCase().includes(q)))
    );
  });

  return (
    <div className="min-h-screen bg-white pt-10 pb-12">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-medium text-gray-900 tracking-tight">Discover Projects</h1>
            <p className="mt-1.5 text-sm text-gray-500 font-medium">
              Explore active opportunities from verified individual clients and companies.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search projects, skills..."
                className="pl-10 pr-4 py-2.5 bg-[#F5F7F8] focus:bg-white border border-transparent focus:border-emerald-500 rounded-full outline-none w-full md:w-64 text-sm font-medium transition-all"
              />
            </div>
            <Link
              href="/freelancer/find-projects"
              className="px-5 py-2.5 bg-emerald-600 text-white rounded-full hover:bg-emerald-700 text-sm font-medium transition-colors shrink-0"
            >
              Freelancer Portal →
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
            <p className="text-sm font-medium text-gray-500">Fetching live projects from database...</p>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="bg-white border border-gray-200/80 rounded-2xl p-12 text-center text-gray-500">
            No projects found matching your criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5">
            {filteredProjects.map((project, index) => (
              <ProjectCard
                key={project.id}
                project={project}
                index={index}
                showApplyButton={false}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
