import Link from 'next/link';
import LegalPage from '@/components/LegalPage';

export const metadata = {
  title: 'Privacy Policy | Freloz',
  description: 'How Freloz collects, uses, stores, shares and protects your personal data.',
};

const sections = [
  {
    id: 'introduction',
    title: 'Introduction',
    body: (
      <p>
        This Privacy Policy explains how Freloz (&ldquo;we&rdquo;, &ldquo;us&rdquo;) collects, uses, stores, shares and
        protects personal information when you use our freelance marketplace website and services (the &ldquo;Platform&rdquo;).
        It applies to clients, freelancers and visitors. Please read it together with our{' '}
        <Link href="/terms">Terms of Service</Link>.
      </p>
    ),
  },
  {
    id: 'collect',
    title: 'Information we collect',
    body: (
      <ul>
        <li>
          <strong>Account data:</strong> full name, email address, password (stored only as a one-way cryptographic hash),
          account role (client or freelancer), and onboarding status.
        </li>
        <li>
          <strong>Profile details:</strong> professional title, bio, location, timezone, phone (if provided), skills, services
          offered, hourly rate, availability, work experience, portfolio projects/links, profile photo and banner. For clients,
          company name, industry, company size, website and hiring preferences you add.
        </li>
        <li>
          <strong>Project &amp; marketplace activity:</strong> posted projects, budgets, proposals, shortlisted status,
          structured offer versions, formal contract drafts and acceptances, milestones, submitted deliverables, written
          feedback, reviews, disputes and chat messages (including files you attach).
        </li>
        <li>
          <strong>Payment &amp; ledger data:</strong> agreed project/milestone amounts, payment arrangements, transfer references
          (such as external UPI or bank transfer references), uploaded payment receipts or proof, confirmation statuses and
          checkout transaction metadata. Full card or bank account credentials are processed by payment providers and are not
          stored by Freloz.
        </li>
        <li>
          <strong>Technical &amp; session data:</strong> authentication tokens, basic browser/device information, IP address and
          server logs needed to keep you signed in, enforce access control and protect the Platform.
        </li>
      </ul>
    ),
  },
  {
    id: 'google-signin',
    title: 'Google Sign-In & Google user data',
    body: (
      <>
        <p>
          If you choose to register or sign in using Google Sign-In, we use standard Google identity permissions (
          <code>openid</code>, <code>email</code>, <code>profile</code>) and receive only the following basic profile
          information from Google:
        </p>
        <ul>
          <li>your <strong>full name</strong> (to create or display your account name);</li>
          <li>your <strong>email address</strong> and <strong>email verification status</strong> (to create, identify and authenticate your account); and</li>
          <li>your <strong>profile picture URL</strong>, if available and requested for your account avatar.</li>
        </ul>
        <p>
          We do <strong>not</strong> request access to your Gmail messages, Google Drive, Contacts, Calendar or any private
          Google workspace data, and we never post on your behalf. Google user data is used strictly to authenticate your
          identity, create or link your Freloz account and run Platform features you initiate. We never sell Google user data
          or share it for third-party advertising.
        </p>
      </>
    ),
  },
  {
    id: 'use',
    title: 'How we use your information',
    body: (
      <ul>
        <li>
          <strong>Account creation &amp; authentication:</strong> to create your account, verify sign-in credentials (including
          Google Sign-In), issue signed session tokens and enforce role-based access control.
        </li>
        <li>
          <strong>Marketplace matching &amp; profiles:</strong> to display public freelancer and project profiles, support talent/project
          search and notify participants about relevant proposals or shortlists.
        </li>
        <li>
          <strong>Communication &amp; project management:</strong> to operate project conversations, pre-contract offer revisions,
          versioned contracts, contract acceptances, milestone submissions, approvals, external payment confirmations and
          dispute handling.
        </li>
        <li>
          <strong>Notifications &amp; support:</strong> to send in-app activity notifications, verification/account notices and
          respond to support requests.
        </li>
        <li>
          <strong>AI assistance:</strong> to provide optional AI-assisted drafting and marketplace suggestions when you use those
          tools.
        </li>
        <li>
          <strong>Security &amp; legal compliance:</strong> to detect fraud, prevent unauthorized access, maintain contract audit
          logs, enforce our Terms and comply with applicable laws.
        </li>
      </ul>
    ),
  },
  {
    id: 'storage-security',
    title: 'Storage and security',
    body: (
      <>
        <p>
          Account, profile, project, proposal, offer, contract, milestone, payment ledger and message records are stored in
          managed PostgreSQL databases hosted on cloud infrastructure. Uploaded profile media, portfolio images and chat file
          attachments are stored via Cloudinary. Short-lived session tokens and UI cache data are stored locally in your
          browser until you sign out or clear browser storage.
        </p>
        <p>
          We apply technical and organizational safeguards including encrypted HTTPS connections in transit, one-way Argon2id
          and bcrypt password hashing, HMAC-signed JWT access and refresh tokens, server-side authorization checks on every API
          endpoint and validated, signed file uploads. While no online system can guarantee absolute security, we encourage
          strong unique passwords and immediate reporting of any suspected unauthorized access.
        </p>
      </>
    ),
  },
  {
    id: 'sharing',
    title: 'Sharing of information',
    body: (
      <>
        <p>
          We do <strong>not</strong> sell or rent your personal information. We share information only as needed to operate
          the Platform:
        </p>
        <ul>
          <li>
            <strong>Other Marketplace users:</strong> Freelancer profiles (name, photo, title, location, skills, services,
            experience, portfolio links, ratings and completed work) and client project posts are visible to users and visitors
            to enable hiring. Your email address and payment references are hidden from public profiles. Chat messages, offers,
            contracts, deliverables and payment records are shared only with the participating client and freelancer (and
            authorized Platform administrators when resolving a dispute or moderating abuse).
          </li>
          <li>
            <strong>Infrastructure &amp; database providers:</strong> cloud hosting and PostgreSQL database services that store and
            serve the Platform.
          </li>
          <li>
            <strong>Cloudinary:</strong> for storing and delivering profile images and uploaded attachments.
          </li>
          <li>
            <strong>Google:</strong> Google Identity Services for Google Sign-In authentication, and Google Gemini API when you
            actively submit prompts to AI assistant features.
          </li>
          <li>
            <strong>Payment &amp; email services:</strong> Cashfree, which processes checkout payments and pays freelancers their share (it receives the payout bank or UPI details freelancers enter), and transactional
            email providers for account notices.
          </li>
          <li>
            <strong>Public verification records (Polygon):</strong> if blockchain verification hashes are recorded for contract
            events, only cryptographic hashes are stored on-chain—never your contract text, messages or personal contact details.
          </li>
          <li>
            <strong>Legal &amp; safety disclosures:</strong> where required by applicable law, subpoena or court order, or to
            protect the rights, safety and integrity of Freloz and our users.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'retention',
    title: 'Data retention and deletion',
    body: (
      <>
        <p>
          We retain your account, profile and marketplace information for as long as your account remains active or as needed to
          provide our services. Records related to executed contracts, milestone approvals, payment confirmations and resolved
          disputes may be retained longer where required for audit integrity, tax/accounting rules, fraud prevention or legal
          compliance. Immutable cryptographic hashes written to a public blockchain cannot be altered or erased.
        </p>
        <p>
          You can update most profile details directly from your account settings, and you may request account closure and
          deletion of your personal data at any time by emailing{' '}
          <a href="mailto:shrutiverma10a@gmail.com">shrutiverma10a@gmail.com</a> from your registered email address (or after
          verifying your identity). Upon verification, we delete or anonymize your personal data within 30 days, except for
          records we are legally required to retain.
        </p>
      </>
    ),
  },
  {
    id: 'rights',
    title: 'Your rights and choices',
    body: (
      <>
        <p>Depending on your location, you may have the right to:</p>
        <ul>
          <li>request access to and a copy of the personal data we hold about you;</li>
          <li>correct inaccurate or outdated profile details in your account settings;</li>
          <li>request deletion of your account and personal information;</li>
          <li>revoke Google account access from your Google Account permissions settings at any time;</li>
          <li>object to or restrict certain processing and withdraw consent where processing relies on consent.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies and browser storage',
    body: (
      <p>
        Freloz uses browser storage (such as <code>localStorage</code> and <code>sessionStorage</code>) strictly to maintain
        your login session tokens and cache workspace views so navigation remains responsive. We do not use third-party
        advertising or cross-site tracking cookies. You can clear browser storage at any time by signing out or clearing site
        data in your browser settings.
      </p>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: <p>The Platform is intended for users aged 18 and older, and we do not knowingly collect personal information from minors.</p>,
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: (
      <p>
        We may update this Privacy Policy as the Platform evolves. When we make changes, we will update the &ldquo;Last
        updated&rdquo; date below and notify you in the app or by email for material updates.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact information',
    body: (
      <p>
        If you have any questions about this Privacy Policy, Google user data practices, or would like to request data access
        or deletion, email us directly at{' '}
        <a href="mailto:shrutiverma10a@gmail.com">shrutiverma10a@gmail.com</a>. You can also visit our{' '}
        <Link href="/contact">Contact page</Link> or <Link href="/help">Help Center</Link>.
      </p>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy Policy"
      intro="What personal data Freloz collects (including via Google Sign-In), how we use, store and protect it, when it is shared, and how to request deletion or contact us."
      updated="December 22, 2026"
      sections={sections}
      related={{ href: '/terms', label: 'Terms of Service' }}
    />
  );
}
