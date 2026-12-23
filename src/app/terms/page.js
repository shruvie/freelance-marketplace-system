import Link from 'next/link';
import LegalPage from '@/components/LegalPage';

export const metadata = {
  title: 'Terms of Service | Freloz',
  description: 'The terms that govern your use of the Freloz freelance marketplace.',
};

const sections = [
  {
    id: 'acceptance',
    title: 'Acceptance of these terms',
    body: (
      <>
        <p>
          These Terms of Service (&ldquo;Terms&rdquo;) govern your access to and use of the Freloz website, applications and
          related services (the &ldquo;Platform&rdquo;). By creating an account or using the Platform you agree to these Terms
          and to our <Link href="/privacy">Privacy Policy</Link>. If you do not agree, do not use the Platform.
        </p>
        <p>If you use the Platform on behalf of a company or other organization, you confirm that you are authorized to accept these Terms for it.</p>
      </>
    ),
  },
  {
    id: 'platform',
    title: 'What Freloz does',
    body: (
      <>
        <p>
          Freloz is a marketplace that connects clients who need work done (&ldquo;Clients&rdquo;) with independent
          professionals (&ldquo;Freelancers&rdquo;). We provide tools to post projects, submit proposals, negotiate structured
          offers, sign versioned contracts, track milestones and record payments.
        </p>
        <p>
          Freloz is not a party to the agreements made between Clients and Freelancers, and is not an employer, agent or
          staffing agency for either. Freelancers are independent contractors responsible for their own work, taxes and
          compliance.
        </p>
      </>
    ),
  },
  {
    id: 'accounts',
    title: 'Accounts',
    body: (
      <ul>
        <li>You must be at least 18 years old and able to form a binding contract to use the Platform.</li>
        <li>Provide accurate information and keep your profile, contact and payment details up to date.</li>
        <li>You may hold one account per role. Do not share your login or let anyone else use your account.</li>
        <li>You are responsible for activity under your account. Tell us promptly if you believe it has been compromised.</li>
        <li>If you sign in with Google, your use of that sign-in is also subject to Google&apos;s terms.</li>
      </ul>
    ),
  },
  {
    id: 'clients-freelancers',
    title: 'Projects, proposals and contracts',
    body: (
      <>
        <p>
          <strong>Clients</strong> must describe projects honestly, including scope, budget and deadlines, and must only post
          lawful work they intend to fund.
        </p>
        <p>
          <strong>Freelancers</strong> must represent their skills, experience and portfolio truthfully, and only submit work they
          have the right to deliver.
        </p>
        <p>
          A contract is formed when both parties accept the same contract version on the Platform. Accepted versions are locked
          and kept in the contract history; later changes require a new version accepted by both parties. Milestones,
          deliverables, deadlines, revisions, intellectual-property and confidentiality terms are as set out in the accepted
          contract.
        </p>
      </>
    ),
  },
  {
    id: 'payments',
    title: 'Payments and fees',
    body: (
      <>
        <p>
          Payments made through the Platform are processed by our third-party payment provider (Cashfree). Each payment is split: the freelancer receives 90% and the Platform keeps a 10% service fee. Freloz does not
          store your full card or bank details. You agree to that provider&apos;s terms when you pay or receive payment.
        </p>
        <ul>
          <li>Clients agree to pay the amounts set out in accepted contracts and milestones.</li>
          <li>Any platform or processing fees are shown before you confirm a payment.</li>
          <li>Each party is responsible for its own taxes arising from work and payments.</li>
          <li>Do not arrange to pay or be paid outside the Platform for work that started on it to avoid fees.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'conduct',
    title: 'Acceptable use',
    body: (
      <>
        <p>You agree not to:</p>
        <ul>
          <li>post false, misleading, defamatory, discriminatory or unlawful content;</li>
          <li>harass, threaten or spam other users, or use their contact details for unrelated marketing;</li>
          <li>impersonate anyone or misrepresent your identity, qualifications or affiliation;</li>
          <li>upload malware, or try to access accounts, data or systems you are not authorized to use;</li>
          <li>scrape, copy or resell Platform content or user data without our written permission;</li>
          <li>infringe anyone&apos;s intellectual property, privacy or other rights.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'content',
    title: 'Your content and intellectual property',
    body: (
      <>
        <p>
          You keep ownership of the content you post, such as your profile, portfolio images, project descriptions and messages.
          You grant Freloz a non-exclusive, worldwide, royalty-free licence to host, store, display and process that content only
          as needed to operate, secure and improve the Platform.
        </p>
        <p>
          Ownership of work delivered under a contract passes between Client and Freelancer as stated in that contract. The
          Freloz name, logo, software and design belong to Freloz and may not be used without permission.
        </p>
      </>
    ),
  },
  {
    id: 'ai-records',
    title: 'AI features and contract records',
    body: (
      <>
        <p>
          Some features use artificial intelligence to suggest matches, draft text or summarize information. AI output may be
          inaccurate or incomplete; review it before relying on it. You remain responsible for what you send, accept or sign.
        </p>
        <p>
          To make agreements verifiable, the Platform may record a cryptographic fingerprint (hash) of contract and payment
          events on a public blockchain. These records cannot be edited or deleted, but they do not contain your contract text or
          personal details.
        </p>
      </>
    ),
  },
  {
    id: 'disputes',
    title: 'Disputes between users',
    body: (
      <p>
        If a disagreement arises about a contract, the parties should first try to resolve it directly. Either party may raise a
        dispute on the Platform, and Freloz may review the contract history, messages and deliverables to help reach an outcome.
        Our role is to assist; we are not an arbitrator, and our decision on platform matters (such as releasing a recorded
        milestone) does not limit any legal rights you have against the other party.
      </p>
    ),
  },
  {
    id: 'termination',
    title: 'Suspension and termination',
    body: (
      <p>
        You may close your account at any time from your settings or by contacting us. We may suspend or close accounts that
        breach these Terms, create risk for other users, or where required by law. Obligations under active contracts, payment
        duties and the sections of these Terms that by their nature should continue will survive termination.
      </p>
    ),
  },
  {
    id: 'liability',
    title: 'Disclaimers and limitation of liability',
    body: (
      <>
        <p>
          The Platform is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;. We do not guarantee the quality, safety or
          legality of projects posted or work delivered, or that the Platform will be uninterrupted or error-free.
        </p>
        <p>
          To the fullest extent permitted by law, Freloz is not liable for indirect, incidental or consequential losses, or for
          loss of profits, data or goodwill, arising from your use of the Platform or dealings with other users. Nothing in these
          Terms excludes liability that cannot be excluded by law.
        </p>
      </>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    body: (
      <p>
        We may update these Terms as the Platform changes. We will post the new version here with a new &ldquo;Last
        updated&rdquo; date and, for material changes, tell you by email or in the app. Continuing to use the Platform after
        changes take effect means you accept them.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        Questions about these Terms? Email us at{' '}
        <a href="mailto:shrutiverma10a@gmail.com">shrutiverma10a@gmail.com</a>, or visit our{' '}
        <Link href="/contact">contact page</Link> or <Link href="/help">Help Center</Link>.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms of Service"
      intro="The rules for using Freloz as a client or a freelancer: how accounts, contracts, payments and disputes work on the platform."
      updated="December 22, 2026"
      sections={sections}
      related={{ href: '/privacy', label: 'Privacy Policy' }}
    />
  );
}
