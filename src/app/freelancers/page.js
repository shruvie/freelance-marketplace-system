'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Star, MapPin, Award, Search, Filter, ShieldCheck, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { api } from '@/lib/api';

export default function FreelancersPage() {
  const [freelancers, setFreelancers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const data = await api.freelancers.getAll();
        setFreelancers(data || []);
      } catch (err) {
        console.error("Failed to load freelancers:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const filteredFreelancers = freelancers.filter(f => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      (f.name && f.name.toLowerCase().includes(q)) ||
      (f.title && f.title.toLowerCase().includes(q)) ||
      (f.skills && f.skills.some(s => s.toLowerCase().includes(q)))
    );
  });

  return (
    <div className="min-h-screen bg-gray-50 pt-24 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-12 gap-4">
          <div>
            <h1 className="text-4xl font-medium text-gray-900 tracking-tight">Top AI Talent</h1>
            <p className="mt-2 text-base text-gray-600 font-medium">Hire elite AI engineers, researchers, and agents for your projects.</p>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5 pointer-events-none" />
              <input 
                type="text" 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search talent, skills..." 
                className="pl-10 pr-4 py-2 border border-gray-200 rounded-full focus:outline-none focus:ring-2 focus:ring-emerald-500 w-full md:w-64 bg-white text-sm font-medium"
              />
            </div>
            <Link 
              href="/client/find-freelancers"
              className="flex items-center gap-2 px-5 py-2 bg-emerald-600 text-white rounded-full hover:bg-emerald-700 text-sm font-medium transition-colors shadow-sm"
            >
              Hiring Workspace →
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
            <p className="text-sm font-medium text-gray-500">Fetching verified AI talent from database...</p>
          </div>
        ) : filteredFreelancers.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center text-gray-500">
            No talent found matching your criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredFreelancers.map((freelancer, index) => (
              <motion.div 
                key={freelancer.id}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.05 }}
                className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 hover:shadow-xl transition-all duration-300 group overflow-hidden relative"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-bl-full -mr-8 -mt-8 z-0 transition-transform group-hover:scale-110"></div>
                
                <div className="relative z-10">
                  <div className="flex items-start justify-between mb-6">
                    <div className="relative w-20 h-20 rounded-2xl overflow-hidden border-2 border-white shadow-md bg-gray-100">
                      <img 
                        src={freelancer.imageUrl} 
                        alt={freelancer.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-xl font-medium text-gray-900">{freelancer.hourlyRate}</span>
                      <div className="flex items-center gap-1 mt-1 text-amber-400">
                        <Star className="w-4 h-4 fill-current" />
                        <span className="text-sm font-medium text-gray-700">{Number(freelancer.rating).toFixed(1)}</span>
                        <span className="text-xs text-gray-400 font-medium">({freelancer.reviews})</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 mb-1">
                    <h3 className="text-xl font-medium text-gray-900 group-hover:text-emerald-600 transition-colors">
                      {freelancer.name}
                    </h3>
                    {freelancer.isVerified && <ShieldCheck className="w-4 h-4 text-emerald-600" />}
                  </div>
                  <p className="text-sm font-medium text-emerald-600 mb-2">{freelancer.title}</p>
                  <p className="text-xs text-gray-400 font-medium mb-4 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {freelancer.location}
                  </p>
                  
                  <p className="text-gray-600 text-sm mb-6 line-clamp-3 leading-relaxed">
                    {freelancer.bio}
                  </p>

                  <div className="flex flex-wrap gap-2 mb-8">
                    {freelancer.skills.slice(0, 3).map(skill => (
                      <span key={skill} className="px-3 py-1 bg-gray-50 text-gray-600 text-xs font-medium rounded-lg border border-gray-100">
                        {skill}
                      </span>
                    ))}
                    {freelancer.skills.length > 3 && (
                       <span className="px-3 py-1 bg-gray-50 text-gray-600 text-xs font-medium rounded-lg border border-gray-100">
                        +{freelancer.skills.length - 3}
                      </span>
                    )}
                  </div>

                  <Link 
                    href="/client/find-freelancers"
                    className="block w-full py-3 bg-gray-900 text-white rounded-xl text-center text-sm font-medium hover:bg-emerald-600 transition-colors duration-300"
                  >
                    View & Hire Profile
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
