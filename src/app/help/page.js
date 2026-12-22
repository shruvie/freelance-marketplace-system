import Link from 'next/link';
import { ArrowRight, CheckCircle2, FileSignature, Mail, ShieldCheck } from 'lucide-react';

export const metadata = {
  title: 'Help Center | Freloz',
  description: 'Guides and support information for using Freloz as a client or freelancer.',
};

const GUIDES = [
  {
    title: 'Account & Google Sign-In',
    description:
      'Create an account with email/password or Google Sign-In, pick your Freelancer or Client role, and complete onboarding before posting projects or submitting proposals.',
    icon: CheckCircle2,
  },
  {
    title: 'Shortlists, Discussions & Versioned Offers',
    description:
      'Shortlisting a proposal opens direct pre-contract discussion in Messages. Either party can propose or counterpropose itemized milestones, deadlines and pricing before generating a formal contract draft.',
    icon: FileSignature,
  },
  {
    title: 'Contract Acceptance, Milestones & Payment Tracking',
    description:
      'Contracts activate only once both parties accept the exact same version. Deliverables are reviewed independently of payment confirmation so external UPI or bank transfer receipts stay accurately tracked.',
    icon: ShieldCheck,
  },
];

export default function HelpPage() {
  return (
    <div className="bg-white min-h-screen">
      <main className="max-w-[1100px] mx-auto px-6 sm:px-8 py-14 space-y-12">
        <header className="border-b border-gray-100 pb-10 max-w-2xl space-y-4">
          <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-xs font-medium text-emerald-700">
            Help Center
          </span>
          <h1 className="text-4xl sm:text-5xl font-medium tracking-tight text-gray-900">
            Support &amp; Platform Guides
          </h1>
          <p className="text-base text-gray-600 leading-relaxed">
            Everything you need to know about signing in, negotiating offers, managing milestones and protecting your privacy on Freloz.
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {GUIDES.map(({ title, description, icon: Icon }) => (
            <div key={title} className="bg-[#F5F7F8] border border-gray-200/80 rounded-2xl p-6 space-y-3">
              <Icon className="w-5 h-5 text-emerald-600" />
              <h2 className="text-lg font-medium text-gray-900">{title}</h2>
              <p className="text-sm text-gray-600 leading-relaxed">{description}</p>
            </div>
          ))}
        </section>

        <section className="border border-gray-200/80 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="text-xl font-medium text-gray-900">Need direct assistance?</h2>
            <p className="text-sm text-gray-600">
              Email us at{' '}
              <a href="mailto:shrutiverma10a@gmail.com" className="text-emerald-700 font-medium underline underline-offset-2">
                shrutiverma10a@gmail.com
              </a>{' '}
              or review our legal policies.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/privacy"
              className="px-5 py-2.5 rounded-full border border-gray-200 hover:bg-[#F5F7F8] text-sm font-medium text-gray-800 transition-colors"
            >
              Privacy Policy
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-black hover:bg-gray-800 text-white text-sm font-medium transition-colors"
            >
              <Mail className="w-4 h-4" /> Contact Page <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
