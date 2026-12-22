import Link from 'next/link';
import { Mail, ShieldCheck, MessageSquare, HelpCircle, ArrowRight } from 'lucide-react';

export const metadata = {
  title: 'Contact Us | Freloz',
  description: 'Get in touch with Freloz for privacy inquiries, account help, or marketplace support.',
};

export default function ContactPage() {
  return (
    <div className="bg-white min-h-screen">
      <main className="max-w-[1100px] mx-auto px-6 sm:px-8 py-14 space-y-12">
        <header className="border-b border-gray-100 pb-10 max-w-2xl space-y-4">
          <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-xs font-medium text-emerald-700">
            Contact &amp; Support
          </span>
          <h1 className="text-4xl sm:text-5xl font-medium tracking-tight text-gray-900">
            Get in touch with Freloz
          </h1>
          <p className="text-base text-gray-600 leading-relaxed">
            Reach out directly by email for account assistance, Google Sign-In questions, contract or dispute help, or personal data access and deletion requests.
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-[#F5F7F8] border border-gray-200/80 rounded-2xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700">
              <Mail className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-medium text-gray-900">Email Support &amp; Privacy</h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              For general support, account access issues, or privacy and data deletion inquiries:
            </p>
            <a
              href="mailto:shrutiverma10a@gmail.com"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:text-emerald-800 underline underline-offset-2 break-all"
            >
              shrutiverma10a@gmail.com
            </a>
          </div>

          <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center text-gray-700">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-medium text-gray-900">Privacy &amp; Data Requests</h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              Send deletion or data export requests from your registered email to{' '}
              <a href="mailto:shrutiverma10a@gmail.com" className="text-emerald-700 underline underline-offset-2">
                shrutiverma10a@gmail.com
              </a>
              . Requests are reviewed and processed within 30 days.
            </p>
            <Link
              href="/privacy"
              className="inline-flex items-center gap-1 text-sm font-medium text-gray-900 hover:text-emerald-700 pt-1"
            >
              Read Privacy Policy <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="bg-white border border-gray-200/80 rounded-2xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5F7F8] border border-gray-200/80 flex items-center justify-center text-gray-700">
              <HelpCircle className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-medium text-gray-900">Help Center &amp; Terms</h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              Learn how shortlisted discussions, versioned offers, contract locks and milestone tracking work across Freloz.
            </p>
            <div className="flex flex-wrap gap-4 pt-1 text-sm font-medium">
              <Link href="/help" className="text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1">
                <MessageSquare className="w-4 h-4" /> Help Center
              </Link>
              <Link href="/terms" className="text-gray-700 hover:text-gray-900 underline underline-offset-2">
                Terms of Service
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
