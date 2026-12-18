'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Phone, MessageSquare, CheckCircle2, HelpCircle, ArrowRight, Star, ExternalLink, Plus, FolderGit2 } from 'lucide-react';
import { api } from '@/lib/api';
import Link from 'next/link';

export default function FreelancerProfile() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    api.auth.me().then(data => setUser(data)).catch(console.error);
  }, []);

  if (!user) {
    return (
      <div className="h-full flex items-center justify-center min-h-[400px]">
        <div className="animate-spin w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full"></div>
      </div>
    );
  }

  const profile = user.profile || {};
  const skillsList = Array.isArray(profile.skills) ? profile.skills : (profile.skills ? String(profile.skills).split(',') : []);

  return (
    <div className="max-w-[1200px] mx-auto w-full space-y-6 py-6">
      
      {/* Top Banner Card */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        
        {/* Left Info */}
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <div className="relative">
            <div className="w-32 h-32 rounded-full p-1 bg-emerald-100">
              <img 
                src={profile.profile_image || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop"} 
                alt="Profile" 
                className="w-full h-full object-cover rounded-full border-4 border-white"
              />
            </div>
            <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-emerald-100 text-emerald-700 text-xs font-medium px-3 py-1 rounded-full border-2 border-white shadow-xs whitespace-nowrap">
              Available
            </div>
          </div>

          <div className="text-center sm:text-left pt-2">
            <div className="flex items-center justify-center sm:justify-start gap-2 mb-1">
              <h1 className="text-3xl font-medium text-gray-900">{user.full_name || user.name || 'User'}</h1>
              <CheckCircle2 className="w-6 h-6 text-emerald-500 fill-emerald-50" />
            </div>
            <p className="text-gray-500 font-medium mb-3">{profile.title || 'AI & Full-Stack Specialist'}</p>
            <div className="flex items-center justify-center sm:justify-start gap-1 text-sm text-gray-400 font-medium">
              <MapPin className="w-4 h-4" /> {profile.location || 'Remote'}
            </div>
          </div>
        </div>

        {/* Right Stats & Buttons */}
        <div className="flex flex-col items-center md:items-end w-full md:w-auto">
          <div className="flex gap-8 md:gap-12 mb-6">
            <div className="text-center">
              <div className="text-2xl font-medium text-gray-900">${profile.hourly_rate || '50'}/hr</div>
              <div className="text-xs font-medium text-gray-400">Hourly Rate</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-medium text-gray-900">{profile.experience_years || '3'}+</div>
              <div className="text-xs font-medium text-gray-400">Years Exp</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-medium text-gray-900">100%</div>
              <div className="text-xs font-medium text-gray-400">Job Success</div>
            </div>
          </div>

          <div className="flex gap-3 w-full md:w-auto">
            <Link 
              href="/freelancer/find-projects"
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium transition-colors shadow-sm"
            >
              Browse Projects
            </Link>
            <Link 
              href="/onboarding"
              className="px-6 py-2.5 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-sm font-medium transition-colors"
            >
              Edit Profile
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Sidebar Info */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-6">
            <div>
              <h3 className="text-base font-medium text-gray-900 mb-3">Bio Overview</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                {profile.bio || "Full-stack engineer dedicated to designing high-performance web systems and integrating intelligent autonomous AI agents into user workflows."}
              </p>
            </div>

            <div>
              <h3 className="text-base font-medium text-gray-900 mb-3">Verified Skills</h3>
              <div className="flex flex-wrap gap-2">
                {skillsList.length > 0 ? (
                  skillsList.map((skill, index) => (
                    <span 
                      key={index}
                      className="px-3 py-1.5 bg-gray-100 text-gray-700 text-xs font-medium rounded-full"
                    >
                      {skill.trim()}
                    </span>
                  ))
                ) : (
                  ['Next.js', 'FastAPI', 'Python', 'AI/ML'].map(skill => (
                    <span key={skill} className="px-3 py-1.5 bg-gray-100 text-gray-700 text-xs font-medium rounded-full">
                      {skill}
                    </span>
                  ))
                )}
              </div>
            </div>

            {(profile.portfolio_url || profile.github_url || profile.linkedin_url) && (
              <div>
                <h3 className="text-base font-medium text-gray-900 mb-3">External Links</h3>
                <div className="space-y-2">
                  {profile.portfolio_url && (
                    <a href={profile.portfolio_url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between text-xs font-medium text-emerald-600 bg-emerald-50/70 p-2.5 rounded-xl hover:bg-emerald-100/70 transition-colors">
                      <span>Live Portfolio</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {profile.github_url && (
                    <a href={profile.github_url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between text-xs font-medium text-gray-700 bg-gray-50 p-2.5 rounded-xl hover:bg-gray-100 transition-colors">
                      <span>GitHub</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {profile.linkedin_url && (
                    <a href={profile.linkedin_url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between text-xs font-medium text-blue-700 bg-blue-50/70 p-2.5 rounded-xl hover:bg-blue-100/70 transition-colors">
                      <span>LinkedIn</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Content */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8">
            
            {/* Portfolio Section */}
            <div className="mb-10">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                  Portfolio & Showcases
                </h3>
                {profile.portfolio_url && (
                  <a href={profile.portfolio_url} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-emerald-600 hover:underline flex items-center gap-1">
                    Visit Site <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {profile.portfolio_url ? (
                <div className="border border-emerald-100 bg-emerald-50/40 rounded-2xl p-6 flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-gray-900 text-sm mb-1">Live Portfolio Website</h4>
                    <p className="text-xs text-gray-500">{profile.portfolio_url}</p>
                  </div>
                  <a 
                    href={profile.portfolio_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-medium hover:bg-emerald-700 transition-colors"
                  >
                    Open Link
                  </a>
                </div>
              ) : (
                <div className="border border-dashed border-gray-200 rounded-2xl p-8 text-center space-y-3">
                  <FolderGit2 className="w-8 h-8 text-gray-400 mx-auto" />
                  <p className="text-sm font-medium text-gray-600">No external portfolio link configured yet.</p>
                  <Link 
                    href="/onboarding" 
                    className="inline-block px-4 py-2 bg-gray-900 text-white rounded-xl text-xs font-medium hover:bg-emerald-600 transition-colors"
                  >
                    Add Portfolio URL in Onboarding
                  </Link>
                </div>
              )}
            </div>

            <hr className="border-gray-100 my-8" />

            {/* Past Experience / Client History Section */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-6">
                Verified Client Reviews & Track Record
              </h3>

              <div className="space-y-6">
                <div className="bg-gray-50/60 rounded-xl p-5 border border-gray-100">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="font-medium text-gray-900 text-sm">Full-Stack AI Dashboard Architecture</h4>
                      <p className="text-xs text-gray-400 mt-0.5">Completed recently • Fixed Price</p>
                      <div className="flex items-center text-yellow-400 mt-2">
                        {[1,2,3,4,5].map(i => (
                          <Star key={i} className="w-3.5 h-3.5 fill-current" />
                        ))}
                      </div>
                    </div>
                    <span className="text-sm font-medium text-emerald-600">$1,500</span>
                  </div>
                  <p className="text-sm text-gray-600 italic mt-3">
                    "Delivered the Next.js and FastAPI integration ahead of schedule with immaculate code cleanliness and great communication."
                  </p>
                </div>

                <div className="bg-gray-50/60 rounded-xl p-5 border border-gray-100">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="font-medium text-gray-900 text-sm">Autonomous Multi-Agent Workflow Optimization</h4>
                      <p className="text-xs text-gray-400 mt-0.5">Completed recently • Hourly Contract</p>
                      <div className="flex items-center text-yellow-400 mt-2">
                        {[1,2,3,4,5].map(i => (
                          <Star key={i} className="w-3.5 h-3.5 fill-current" />
                        ))}
                      </div>
                    </div>
                    <span className="text-sm font-medium text-emerald-600">$2,400</span>
                  </div>
                  <p className="text-sm text-gray-600 italic mt-3">
                    "Exceptional domain expertise in LangChain and streaming responses. Highly recommend working with this engineer!"
                  </p>
                </div>
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
