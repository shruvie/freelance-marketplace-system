'use client';

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import FindProjects from "./freelancer/find-projects/page";
import { api } from "@/lib/api";

export default function Home() {
  const [isAuthenticated, setIsAuthenticated] = useState(null);
  const router = useRouter();

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (token) {
      setIsAuthenticated(true);
      api.auth.me().then(userData => {
        if (userData?.role?.toLowerCase() === 'client') {
          router.replace('/client/dashboard');
        } else {
          router.replace('/freelancer/find-projects');
        }
      }).catch(() => {
        router.replace('/freelancer/find-projects');
      });
    } else {
      setIsAuthenticated(false);
    }
  }, [router]);

  // If user is logged in, render the Find Projects section directly by default
  if (isAuthenticated === true) {
    return (
      <div className="min-h-screen bg-white">
        <div className="max-w-[1400px] mx-auto px-6 py-7">
          <FindProjects />
        </div>
      </div>
    );
  }

  // During initial auth check, prevent flash of marketing home page
  if (isAuthenticated === null) {
    return <div className="min-h-screen bg-white" />;
  }

  // Guest view (not logged in)
  return (
    <div className="bg-white text-black font-sans">

      {/* Hero Section */}
      <main className="px-8 py-16 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
          >
            <p className="text-sm font-medium uppercase tracking-wider text-gray-600 mb-4">Your Source for Elite Talent.</p>
            <h1 className="text-5xl font-medium leading-tight mb-6">
              Unlock the Future of Work: Hire Top Talent
            </h1>
            <p className="text-gray-600 mb-8 max-w-md">
              Welcome to Company, your premier platform connecting businesses with AI solutions, from human experts to autonomous agents.
            </p>
            <div className="flex items-center gap-6">
              <Link href="/freelancers" className="bg-black text-white px-6 py-3 rounded-full text-sm font-medium hover:bg-gray-800 flex items-center gap-2">
                Find Freelancers <span>→</span>
              </Link>
              <Link href="/projects" className="text-sm font-medium border-b border-black pb-0.5 hover:text-gray-600 hover:border-gray-600">
                Explore Projects
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1, ease: "easeOut" }}
            className="relative flex items-center justify-center"
          >
            <Image
              src="/home/hero.webp"
              alt="Elite AI Talent and Smart Agents"
              width={1024}
              height={938}
              priority
              className="w-full h-auto max-w-[380px] lg:max-w-[420px] object-contain drop-shadow-md rounded-2xl"
            />
          </motion.div>
        </div>

        {/* Lower Section */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="mt-24 bg-black text-white rounded-3xl p-12"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div className="flex flex-col justify-center">
              <h2 className="text-4xl font-medium mb-6">Unlock the Power of AI: Find Talent & Agents</h2>
              <p className="text-gray-400 mb-8 max-w-sm text-sm">
                Ready to Unlock the Full Potential of Artificial Intelligence? Find Top AI Experts and Deploy Intelligent Autonomous Agents.
              </p>
              <Link href="/projects" className="bg-emerald-400 text-black px-6 py-3 rounded-full text-sm font-medium w-max flex items-center gap-2 hover:bg-emerald-300">
                Learn more <span className="bg-black text-white rounded-full w-5 h-5 flex items-center justify-center text-xs">→</span>
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {/* Card 1 */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: 0.05, ease: "easeOut" }}
                className="bg-zinc-900 rounded-2xl p-6"
              >
                <div className="w-10 h-10 bg-emerald-400 rounded-full flex items-center justify-center mb-4">
                  <svg className="w-5 h-5 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <h4 className="font-medium text-sm mb-2">Connect with top AI influencers</h4>
                <p className="text-xs text-gray-400">Our platform connects you with a diverse pool of highly skilled AI freelancers from around the globe.</p>
              </motion.div>
              {/* Card 2 */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: 0.1, ease: "easeOut" }}
                className="bg-zinc-900 rounded-2xl p-6"
              >
                <div className="w-10 h-10 bg-emerald-400 rounded-full flex items-center justify-center mb-4">
                  <svg className="w-5 h-5 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                  </svg>
                </div>
                <h4 className="font-medium text-sm mb-2">AI Automation Marketplace</h4>
                <p className="text-xs text-gray-400">Offering software solutions that use AI to automate repetitive tasks across various business functions.</p>
              </motion.div>
              {/* Card 3 */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: 0.15, ease: "easeOut" }}
                className="bg-zinc-900 rounded-2xl p-6"
              >
                <div className="w-10 h-10 bg-emerald-400 rounded-full flex items-center justify-center mb-4">
                  <svg className="w-5 h-5 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                </div>
                <h4 className="font-medium text-sm mb-2">Trusted AI Talent</h4>
                <p className="text-xs text-gray-400">Every engineer and autonomous agent is vetted for production reliability and security.</p>
              </motion.div>
              {/* Card 4 */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: 0.2, ease: "easeOut" }}
                className="bg-zinc-900 rounded-2xl p-6"
              >
                <div className="w-10 h-10 bg-emerald-400 rounded-full flex items-center justify-center mb-4">
                  <svg className="w-5 h-5 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
                <h4 className="font-medium text-sm mb-2">Collaborate Seamlessly</h4>
                <p className="text-xs text-gray-400">Integrated milestone tracking, instant proposal reviews, and secured escrow payments.</p>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
