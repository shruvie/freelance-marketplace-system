'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Code2,
  Cpu,
  FileSignature,
  FolderKanban,
  Layers,
  MessageSquare,
  Palette,
  ShieldCheck,
  Sparkles,
  Wallet,
  Workflow,
  BarChart3,
} from 'lucide-react';
import FindProjects from './freelancer/find-projects/page';
import { api } from '@/lib/api';

const CATEGORIES = [
  {
    title: 'AI & LLM Engineering',
    desc: 'RAG pipelines, fine-tuning, custom evals, and autonomous AI workflows.',
    icon: Cpu,
    href: '/freelancers',
  },
  {
    title: 'Full-Stack Web Apps',
    desc: 'Production Next.js, FastAPI, PostgreSQL, and scalable REST architectures.',
    icon: Code2,
    href: '/freelancers',
  },
  {
    title: 'Product & UI/UX Design',
    desc: 'Design systems, interactive prototypes, and high-conversion web flows.',
    icon: Palette,
    href: '/freelancers',
  },
  {
    title: 'Data & Analytics',
    desc: 'ETL pipelines, BI dashboards, predictive modeling, and SQL engineering.',
    icon: BarChart3,
    href: '/projects',
  },
  {
    title: 'Automation & Integrations',
    desc: 'n8n, webhook orchestration, CRM syncing, and internal operational tools.',
    icon: Workflow,
    href: '/projects',
  },
  {
    title: 'Cloud & Architecture',
    desc: 'CI/CD pipelines, containerized microservices, security audits, and observability.',
    icon: Layers,
    href: '/freelancers',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Post a Scope or Submit a Proposal',
    desc: 'Clients define clear budgets and skills; verified specialists submit tailored timelines, rates, and cover letters.',
    icon: FolderKanban,
  },
  {
    step: '02',
    title: 'Shortlist & Discuss Separately',
    desc: 'Shortlisting opens direct pre-contract discussion without prematurely hiring anyone or locking commitment.',
    icon: MessageSquare,
  },
  {
    step: '03',
    title: 'Negotiate Structured Offers & Contracts',
    desc: 'Propose or counteroffer exact milestones, dates, deliverables, and payment terms with full version history and PDF drafts.',
    icon: FileSignature,
  },
  {
    step: '04',
    title: 'Deliver Milestones & Track Payments',
    desc: 'Mutual acceptance activates the contract workspace for file submissions, revisions, and verified external UPI/bank receipts.',
    icon: Wallet,
  },
];

const FAQS = [
  {
    q: 'Does shortlisting a proposal automatically hire a freelancer?',
    a: 'No. Shortlisting notifies the freelancer and opens pre-contract discussion. A contract becomes active only after structured terms are agreed, turned into a contract draft, and explicitly accepted on the exact same contract version by both parties.',
  },
  {
    q: 'Can either party negotiate pricing or milestones before signing?',
    a: 'Yes. Inside the project discussion sidebar or Offers page, either the client or freelancer can propose terms or submit counteroffers. Every offer version preserves its author, timestamp, milestone breakdown, and change summary.',
  },
  {
    q: 'How are contract drafts locked and amended later?',
    a: 'Once both client and freelancer accept the same contract version, that version locks against silent edits and unlocks the active workspace. Future changes go through a formal amendment workflow requiring mutual agreement.',
  },
  {
    q: 'How does Freloz handle milestone payments?',
    a: 'Freloz separates deliverable approval from payment confirmation. Clients record external UPI or bank transfer references with proof, and freelancers confirm receipt directly in the Payment Ledger—with clear activity history.',
  },
];

export default function Home() {
  const [isAuthenticated, setIsAuthenticated] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);
  const router = useRouter();

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    if (token) {
      setIsAuthenticated(true);
      api.auth
        .me()
        .then((userData) => {
          const r = userData?.role?.toLowerCase();
          if (r === 'admin') {
            router.replace('/admin');
          } else if (r === 'client') {
            router.replace('/client/dashboard');
          } else {
            router.replace('/freelancer/dashboard');
          }
        })
        .catch(() => {
          router.replace('/freelancer/dashboard');
        });
    } else {
      setIsAuthenticated(false);
    }
  }, [router]);

  // If user is logged in, show authenticated fallback while redirecting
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

  return (
    <div className="bg-white text-black font-sans">
      <main className="px-6 sm:px-8 pt-12 pb-24 max-w-[1400px] mx-auto space-y-24">
        {/* 1. Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center pt-4">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          >
            <p className="text-sm font-semibold text-gray-900 mb-3">
              Your Source for Elite Talent.
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold leading-[1.12] tracking-tight mb-5 text-black">
              Unlock the Future of <br className="hidden sm:inline" />
              Work: Hire Top Talent
            </h1>
            <p className="text-gray-600 text-[15px] leading-relaxed mb-8 max-w-md">
              Welcome to Freloz, your premier platform connecting businesses with AI solutions, from human experts to autonomous agents.
            </p>
            <div className="flex flex-wrap items-center gap-6">
              <Link
                href="/freelancers"
                className="bg-black text-white px-7 py-3.5 rounded-full text-sm font-medium hover:bg-gray-800 inline-flex items-center gap-3 transition-colors"
              >
                Find Freelancers <span>→</span>
              </Link>
              <Link
                href="/projects"
                className="text-sm font-medium text-black border-b border-black pb-0.5 hover:text-gray-600 hover:border-gray-600 transition-colors"
              >
                Explore Projects
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1, ease: 'easeOut' }}
            className="relative flex items-center justify-center"
          >
            <Image
              src="/home/hero.webp"
              alt="Freloz Elite AI Talent and Smart Specialists"
              width={1024}
              height={938}
              priority
              className="w-full h-auto max-w-[400px] lg:max-w-[460px] object-contain drop-shadow-md rounded-2xl"
            />
          </motion.div>
        </section>

        {/* 2. Dark Platform Feature Showcase (#features) */}
        <motion.section
          id="features"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="scroll-mt-24 bg-black text-white rounded-3xl p-8 sm:p-12"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="flex flex-col justify-center">
              <h2 className="text-3xl sm:text-4xl font-semibold text-white mb-5 leading-tight max-w-md">
                Unlock the Power of AI: Find Talent &amp; Agents
              </h2>
              <p className="text-gray-400 mb-8 max-w-sm text-sm leading-relaxed">
                Ready to Unlock the Full Potential of Artificial Intelligence? Find Top AI Experts and Deploy Intelligent Autonomous Agents.
              </p>
              <Link
                href="/projects"
                className="bg-[#00C48C] hover:bg-[#00B37E] text-white pl-6 pr-2 py-2 rounded-full text-sm font-medium w-max inline-flex items-center gap-4 transition-colors"
              >
                <span>Learn more</span>
                <span className="bg-black text-white rounded-full w-9 h-9 flex items-center justify-center text-sm">
                  →
                </span>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-[#1F1F1F] rounded-2xl p-6">
                <div className="w-10 h-10 bg-[#00C48C] rounded-full flex items-center justify-center mb-5 text-white">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
                  </svg>
                </div>
                <h4 className="font-medium text-sm text-white mb-2">Connect with top AI influencers</h4>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Our platform connects you with a diverse pool of highly skilled AI freelancers from around the globe.
                </p>
              </div>

              <div className="bg-[#1F1F1F] rounded-2xl p-6">
                <div className="w-10 h-10 bg-[#00C48C] rounded-full flex items-center justify-center mb-5 text-white">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                  </svg>
                </div>
                <h4 className="font-medium text-sm text-white mb-2">AI Automation Marketplace</h4>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Offering software solutions that use AI to automate repetitive tasks across various business functions.
                </p>
              </div>

              <div className="bg-[#1F1F1F] rounded-2xl p-6">
                <div className="w-10 h-10 bg-[#00C48C] rounded-full flex items-center justify-center mb-5 text-white">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                </div>
                <h4 className="font-medium text-sm text-white mb-2">Trusted by top Companies</h4>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Our platform connects you with a diverse pool of highly skilled AI freelancers from around the globe.
                </p>
              </div>

              <div className="bg-[#1F1F1F] rounded-2xl p-6">
                <div className="w-10 h-10 bg-[#00C48C] rounded-full flex items-center justify-center mb-5 text-white">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
                <h4 className="font-medium text-sm text-white mb-2">Collaborate with top Businesses</h4>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Our platform connects you with a diverse pool of highly growing companies.
                </p>
              </div>
            </div>
          </div>
        </motion.section>

        {/* 3. How Freloz Works (#how-it-works) */}
        <section id="how-it-works" className="scroll-mt-24 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-xl">
              <span className="text-xs font-medium uppercase tracking-wider text-emerald-600">
                How Freloz Works
              </span>
              <h2 className="text-3xl font-medium text-gray-900 mt-2">
                A disciplined hiring &amp; delivery pipeline
              </h2>
            </div>
            <Link
              href="/projects"
              className="text-sm font-medium text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1.5"
            >
              Browse open scopes <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {WORKFLOW_STEPS.map(({ step, title, desc, icon: Icon }) => (
              <div
                key={step}
                className="bg-[#F5F7F8] border border-gray-200/80 rounded-2xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-white border border-gray-200/80 flex items-center justify-center text-emerald-600">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-gray-400 tabular-nums">{step}</span>
                </div>
                <div>
                  <h3 className="text-[16px] font-medium text-gray-900 mb-2">{title}</h3>
                  <p className="text-[13px] text-gray-600 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Specialized Talent Categories (#categories) */}
        <section id="categories" className="scroll-mt-24 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-medium uppercase tracking-wider text-emerald-600">
                Categories
              </span>
              <h2 className="text-3xl font-medium text-gray-900 mt-2">
                Explore specialized expertise on Freloz
              </h2>
            </div>
            <Link
              href="/freelancers"
              className="px-5 py-2.5 rounded-full border border-gray-200 hover:bg-[#F5F7F8] text-sm font-medium text-gray-800 transition-colors w-max"
            >
              View All Talent
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {CATEGORIES.map(({ title, desc, icon: Icon, href }) => (
              <Link
                key={title}
                href={href}
                className="bg-white border border-gray-200/80 hover:border-emerald-300 rounded-2xl p-6 transition-all group block"
              >
                <div className="w-11 h-11 rounded-xl bg-[#F5F7F8] group-hover:bg-emerald-50 flex items-center justify-center text-gray-700 group-hover:text-emerald-600 transition-colors mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-[16px] font-medium text-gray-900 mb-1.5 flex items-center justify-between">
                  {title}
                  <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-emerald-600 transition-colors" />
                </h3>
                <p className="text-[13px] text-gray-500 leading-relaxed">{desc}</p>
              </Link>
            ))}
          </div>
        </section>

        {/* 5. Dual Portal Highlights: Clients vs Freelancers (#workflow) */}
        <section id="workflow" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-gray-200/80 rounded-3xl p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-medium">
                For Clients
              </span>
              <h3 className="text-2xl font-medium text-gray-900">
                Hire with clarity from first shortlist to final closure
              </h3>
              <ul className="space-y-3 text-sm text-gray-600 pt-2">
                {[
                  'Post public or confidential company projects in minutes',
                  'Shortlist proposals cleanly before opening structured offers',
                  'Preview and export formal PDF contracts before locking v1',
                  'Review submitted deliverables milestone-by-milestone with clear receipts',
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="px-6 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors"
              >
                Hire on Freloz
              </Link>
              <Link
                href="/freelancers"
                className="px-6 py-2.5 rounded-full border border-gray-200 hover:bg-[#F5F7F8] text-gray-800 text-sm font-medium transition-colors"
              >
                Browse Talent
              </Link>
            </div>
          </div>

          <div className="bg-[#F5F7F8] border border-gray-200/80 rounded-3xl p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <span className="inline-block px-3 py-1 rounded-full bg-white border border-gray-200 text-gray-700 text-xs font-medium">
                For Freelancers
              </span>
              <h3 className="text-2xl font-medium text-gray-900">
                Protect your scope, timeline, and milestone payouts
              </h3>
              <ul className="space-y-3 text-sm text-gray-600 pt-2">
                {[
                  'Discover filtered projects matching your rate, skills, and availability',
                  'Propose or counteroffer exact deliverables and milestone dates cleanly',
                  'Track every revision request, approval log, and contract amendment',
                  'Verify and confirm external UPI or bank transfer records in your ledger',
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="px-6 py-2.5 rounded-full bg-black hover:bg-gray-800 text-white text-sm font-medium transition-colors"
              >
                Join as Freelancer
              </Link>
              <Link
                href="/projects"
                className="px-6 py-2.5 rounded-full bg-white border border-gray-200 hover:bg-gray-100 text-gray-800 text-sm font-medium transition-colors"
              >
                Find Work
              </Link>
            </div>
          </div>
        </section>

        {/* 6. FAQ (#faq) & Final CTA */}
        <section id="faq" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-3">
            <span className="text-xs font-medium uppercase tracking-wider text-emerald-600">FAQ</span>
            <h2 className="text-3xl font-medium text-gray-900">Common questions about Freloz</h2>
            <p className="text-sm text-gray-500 leading-relaxed">
              Learn how Freloz structures pre-contract negotiation, contract versioning, and milestone verification.
            </p>
            <div className="pt-3">
              <Link
                href="/help"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 hover:underline"
              >
                Visit Help Center <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="bg-white border border-gray-200/80 rounded-2xl overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#FAFBFB] transition-colors cursor-pointer"
                  >
                    <span className="text-[15px] font-medium text-gray-900">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-gray-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 pt-1 text-[13.5px] text-gray-600 leading-relaxed border-t border-gray-100">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom CTA Strip */}
        <section className="bg-[#1C1B20] text-white rounded-3xl p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-medium">Ready to launch your next project on Freloz?</h2>
            <p className="text-sm text-gray-400">
              Create your client or freelancer account in minutes—or explore the live Admin portal to inspect platform modules.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/register"
              className="px-6 py-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-medium transition-colors"
            >
              Create Account
            </Link>
            <Link
              href="/login"
              className="px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors"
            >
              Sign In
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
