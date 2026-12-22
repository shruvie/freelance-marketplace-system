'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Calendar, Clock } from 'lucide-react';

const ARTICLES = [
  {
    id: 'shortlist-vs-hire',
    category: 'Hiring Workflow',
    title: 'Why Shortlisting Should Never Equal Immediate Hiring',
    summary:
      'Separating pre-contract discovery from formal agreement protects both clients and specialists from misaligned budgets, vague timelines, and accidental scope lock-in.',
    body: [
      'Most traditional marketplaces treat clicking a single proposal action as an instant binding engagement—often before deliverables, revision policies, or milestone splits are written down.',
      'On Freloz, shortlisting simply signals interest and opens a dedicated project discussion room. Both parties can exchange files, clarify architecture requirements, and negotiate structured offers across multiple clean versions before generating a locked v1 agreement.',
    ],
    date: 'Dec 18, 2026',
    readTime: '4 min read',
  },
  {
    id: 'versioned-offers',
    category: 'Contracts & Terms',
    title: 'Designing Structured Offers with Full Version History',
    summary:
      'How itemized milestone totals, revision terms, and explicit counteroffer histories replace messy email threads with verifiable agreements.',
    body: [
      'Keeping ordinary chat separate from commercial terms ensures a casual Slack-style message never accidentally alters your contract price or delivery deadline.',
      'Whenever either party proposes or counteroffers terms inside Freloz, server-side validation checks that milestone amounts add up cleanly to the total price and that dates align chronologically—while preserving every prior offer version for complete auditability.',
    ],
    date: 'Dec 12, 2026',
    readTime: '5 min read',
  },
  {
    id: 'milestone-ledgers',
    category: 'Delivery & Payments',
    title: 'Separating Deliverable Approvals from Payment Confirmation',
    summary:
      'Clear milestone state transitions alongside transparent external UPI and bank transfer tracking keep project delivery accountable.',
    body: [
      'Marking technical work approved and confirming financial settlement are two distinct events. Combining them into one button causes confusion during partial transfers or invoice reconciliation.',
      'Freloz separates deliverable review (Submitted, Revision Requested, Approved) from external payment tracking (Recorded, Pending Confirmation, Confirmed) so both client and freelancer share an exact record before closing any contract.',
    ],
    date: 'Dec 05, 2026',
    readTime: '4 min read',
  },
  {
    id: 'scoping-ai-builds',
    category: 'Engineering Guides',
    title: 'How to Scope Production RAG & AI Agent Projects Effectively',
    summary:
      'Practical milestone templates for evaluation datasets, retrieval pipelines, guardrail testing, and UI handoff.',
    body: [
      'AI projects stall most frequently when evaluation criteria remain informal. Defining concrete deliverables—such as golden test suites, latency budgets, and citation accuracy checks—per milestone keeps builds predictable.',
      'Use Freloz project scopes to break complex AI deliveries into testable increments with clear feedback windows at every step.',
    ],
    date: 'Nov 28, 2026',
    readTime: '6 min read',
  },
];

const CATEGORIES = ['All', 'Hiring Workflow', 'Contracts & Terms', 'Delivery & Payments', 'Engineering Guides'];

export default function BlogsPage() {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeId, setActiveId] = useState(ARTICLES[0].id);

  const visible = ARTICLES.filter((a) => selectedCategory === 'All' || a.category === selectedCategory);
  const activeArticle = visible.find((a) => a.id === activeId) || visible[0] || ARTICLES[0];

  return (
    <div className="bg-white min-h-screen">
      <main className="max-w-[1400px] mx-auto px-6 sm:px-8 py-14 space-y-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-gray-100 pb-8">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-xs font-medium text-emerald-700">
              <BookOpen className="w-3.5 h-3.5" />
              Freloz Editorial
            </span>
            <h1 className="text-4xl font-medium tracking-tight text-gray-900">
              Guides &amp; Insights on Structured Hiring
            </h1>
            <p className="text-sm sm:text-base text-gray-500">
              Practical perspectives on transparent offers, versioned contracts, AI project scoping, and accountable milestone delivery.
            </p>
          </div>
          <Link
            href="/projects"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-black hover:bg-gray-800 text-white text-sm font-medium transition-colors w-max shrink-0"
          >
            Find Projects <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1C1B20] text-white'
                    : 'bg-[#F5F7F8] text-gray-700 hover:bg-gray-200/70'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Editorial Grid: Article List + Reader Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 space-y-4">
            {visible.map((post) => {
              const selected = activeArticle?.id === post.id;
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => setActiveId(post.id)}
                  className={`w-full text-left rounded-2xl border p-6 transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#F5F7F8] border-gray-300'
                      : 'bg-white border-gray-200/80 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-gray-500 mb-2">
                    <span className="font-medium text-emerald-700">{post.category}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {post.readTime}
                    </span>
                  </div>
                  <h2 className="text-[18px] font-medium text-gray-900 mb-2">{post.title}</h2>
                  <p className="text-[13px] text-gray-600 leading-relaxed">{post.summary}</p>
                  <div className="mt-4 flex items-center justify-between text-xs text-gray-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {post.date}
                    </span>
                    <span className="font-medium text-emerald-700">Read article →</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Article Reader */}
          {activeArticle && (
            <article className="lg:col-span-6 bg-white border border-gray-200/80 rounded-3xl p-8 space-y-5 lg:sticky lg:top-24">
              <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                  {activeArticle.category}
                </span>
                <span>{activeArticle.date}</span>
                <span>·</span>
                <span>{activeArticle.readTime}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-medium text-gray-900 leading-snug">
                {activeArticle.title}
              </h2>
              <p className="text-sm font-medium text-gray-500 leading-relaxed">
                {activeArticle.summary}
              </p>
              <div className="border-t border-gray-100 pt-5 space-y-4 text-sm text-gray-700 leading-relaxed">
                {activeArticle.body.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
              <div className="pt-4 border-t border-gray-100 flex flex-wrap gap-3">
                <Link
                  href="/freelancers"
                  className="px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors"
                >
                  Explore Verified Talent
                </Link>
                <Link
                  href="/register"
                  className="px-5 py-2.5 rounded-full border border-gray-200 hover:bg-[#F5F7F8] text-gray-800 text-xs font-medium transition-colors"
                >
                  Create Freloz Account
                </Link>
              </div>
            </article>
          )}
        </div>
      </main>
    </div>
  );
}
