import Link from 'next/link';
import { ArrowRight, CheckCircle2, FileSignature, ShieldCheck, Users } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="bg-white min-h-screen">
      <main className="max-w-[1400px] mx-auto px-6 sm:px-8 py-14 space-y-16">
        {/* Intro */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center border-b border-gray-100 pb-12">
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-block px-3 py-1 rounded-full bg-[#F5F7F8] border border-gray-200/80 text-xs font-medium text-emerald-700">
              About Freloz
            </span>
            <h1 className="text-4xl sm:text-5xl font-medium tracking-tight text-gray-900 leading-tight">
              Built for accountable agreements between clients &amp; independent talent
            </h1>
            <p className="text-base text-gray-600 leading-relaxed max-w-2xl">
              Freloz brings clarity to modern technical contracting. Instead of informal chat promises or opaque marketplace rules, we structure every step—from shortlisted discussions and versioned offers to locked agreements, milestone deliverables, and transparent external payment ledgers.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/projects"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-black hover:bg-gray-800 text-white text-sm font-medium transition-colors"
              >
                Find Projects <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/freelancers"
                className="px-6 py-3 rounded-full border border-gray-200 hover:bg-[#F5F7F8] text-gray-800 text-sm font-medium transition-colors"
              >
                Find Talent
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            {[
              { label: 'Clear Negotiation', value: 'Versioned Offers', icon: FileSignature },
              { label: 'Contract Protection', value: 'Mutual Lock v1', icon: ShieldCheck },
              { label: 'Active Workspaces', value: 'Full Audit Log', icon: Users },
              { label: 'Payment Clarity', value: 'Direct Receipts', icon: CheckCircle2 },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="bg-[#F5F7F8] border border-gray-200/80 rounded-2xl p-5 space-y-2">
                <Icon className="w-5 h-5 text-emerald-600" />
                <p className="text-base font-medium text-gray-900">{value}</p>
                <p className="text-xs text-gray-500">{label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Core Pillars */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-2.5">
            <h2 className="text-lg font-medium text-gray-900">1. Explicit Hiring Boundaries</h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              Shortlisting opens discussion without assuming commitment. Contracts activate only after both parties explicitly accept the identical final contract version.
            </p>
          </div>
          <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-2.5">
            <h2 className="text-lg font-medium text-gray-900">2. Server-Validated Milestone Terms</h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              Every offer checks that itemized milestone budgets equal the agreed total price and validates delivery dates before generating contract PDFs.
            </p>
          </div>
          <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-2.5">
            <h2 className="text-lg font-medium text-gray-900">3. Transparent Execution &amp; Ledger</h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              Submissions, revisions, approvals, and external transfer confirmations stay recorded independently so closures happen with zero ambiguity.
            </p>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-[#1C1B20] text-white rounded-3xl p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl font-medium">Want to explore more articles or browse live work?</h2>
            <p className="text-sm text-gray-400 mt-1">
              Read hiring guides on our blog or sign in to start negotiating projects on Freloz.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/blogs"
              className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors"
            >
              Read Blogs
            </Link>
            <Link
              href="/register"
              className="px-5 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-medium transition-colors"
            >
              Join Freloz
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
