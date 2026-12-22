import Link from 'next/link';
import LegalPage from '@/components/LegalPage';

export const metadata = {
  title: 'Privacy Policy | Freloz',
  description: 'How Freloz collects, uses and protects your personal data.',
};

const sections = [
  {
    id: 'introduction',
    title: 'Introduction',
    body: (
      <p>
        This Privacy Policy explains how Freloz (&ldquo;we&rdquo;, &ldquo;us&rdquo;) collects, uses, shares and protects personal
        data when you use our freelance marketplace (the &ldquo;Platform&rdquo;). It applies to clients, freelancers and visitors.
        Please read it together with our <Link href="/terms">Terms of Service</Link>.
      </p>
    ),
  },
  {
    id: 'collect',
    title: 'Data we collect',
    body: (
      <ul>
        <li>
          <strong>Account data:</strong> name, email address, password (stored only as a secure hash), role and, if you use Google
          sign-in, the basic profile information Google shares with us.
        </li>
        <li>
          <strong>Profile data:</strong> title, bio, location, skills, services, hourly rate, availability, work experience,
          portfolio projects and links, profile photo and banner. For clients, company details you choose to add.
        </li>
        <li>
          <strong>Marketplace activity:</strong> projects, proposals, offers, contract versions, milestones, deliverables, reviews,
          disputes and messages, including files you attach.
        </li>
        <li>
          <strong>Payment data:</strong> payment amounts, status and references. Card and bank details are handled by our payment
          provider, not stored by us.
        </li>
        <li>
          <strong>Technical data:</strong> sign-in tokens, device and browser information, IP address and basic usage logs needed
          to run and secure the Platform.
        </li>
      </ul>
    ),
  },
  {
    id: 'use',
    title: 'How we use your data',
    body: (
      <ul>
        <li>to create and secure your account and keep you signed in;</li>
        <li>to show your public profile to clients and match projects with freelancers;</li>
        <li>to run proposals, contracts, milestones, payments, messages and disputes;</li>
        <li>to send service emails such as verification codes, password resets and activity notifications;</li>
        <li>to provide AI features such as matching suggestions and drafting help;</li>
        <li>to prevent fraud and abuse, enforce our Terms and meet legal obligations;</li>
        <li>to understand how the Platform is used and improve it.</li>
      </ul>
    ),
  },
  {
    id: 'visible',
    title: 'What other users can see',
    body: (
      <p>
        Freelancer profiles (name, photo, banner, title, location, skills, services, experience, portfolio projects, links,
        ratings and completed marketplace work) are visible to other users and may be visible to visitors. Your email address and
        payment details are not shown on your public profile. Messages, offers and contracts are visible to the parties involved
        and, where needed to resolve a dispute or investigate abuse, to our administrators.
      </p>
    ),
  },
  {
    id: 'sharing',
    title: 'Service providers we share data with',
    body: (
      <>
        <p>We do not sell your personal data. We share it only with providers who help us run the Platform, for that purpose:</p>
        <ul>
          <li><strong>Hosting and database</strong> providers that store and serve the Platform and its data.</li>
          <li><strong>Cloudinary</strong> for storing profile images, portfolio images and chat attachments.</li>
          <li><strong>Razorpay</strong> for processing payments.</li>
          <li><strong>Google</strong> for Google sign-in, and Google Gemini for AI features. Text you submit to an AI feature is sent to it to generate a response.</li>
          <li><strong>Email delivery</strong> providers for service emails.</li>
          <li>
            <strong>A public blockchain (Polygon)</strong> where we may record hashes of contract and payment events. These hashes
            do not reveal your contract text or personal details.
          </li>
        </ul>
        <p>We may also disclose data where required by law, or to protect the rights, safety and property of our users or Freloz.</p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies and local storage',
    body: (
      <p>
        We use your browser&apos;s storage to keep you signed in and to remember recently loaded pages so the app stays fast. We do
        not use third-party advertising cookies. You can clear this storage by signing out or through your browser settings.
      </p>
    ),
  },
  {
    id: 'retention',
    title: 'How long we keep data',
    body: (
      <p>
        We keep account and profile data while your account is open. Contract, payment and dispute records may be kept for longer
        where needed for legal, tax or accounting purposes, or to resolve disputes. Blockchain hashes are permanent by design.
        When data is no longer needed we delete or anonymize it.
      </p>
    ),
  },
  {
    id: 'security',
    title: 'Security',
    body: (
      <p>
        We protect your data with measures such as encrypted connections (HTTPS), hashed passwords, signed access tokens, access
        checks on every request and signed, validated file uploads. No system is perfectly secure, so please use a strong, unique
        password and tell us if you suspect unauthorized access.
      </p>
    ),
  },
  {
    id: 'rights',
    title: 'Your rights and choices',
    body: (
      <>
        <p>Depending on where you live, you may have the right to:</p>
        <ul>
          <li>access the personal data we hold about you and get a copy of it;</li>
          <li>correct inaccurate data, most of which you can edit directly on your profile and settings;</li>
          <li>delete your account and data, subject to records we must keep;</li>
          <li>object to or restrict certain processing, and withdraw consent where we rely on it;</li>
          <li>complain to your local data protection authority.</li>
        </ul>
        <p>To make a request, contact us using the details below. We may need to verify your identity first.</p>
      </>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: <p>The Platform is not intended for anyone under 18, and we do not knowingly collect their personal data.</p>,
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: (
      <p>
        We may update this policy as the Platform changes. We will post the new version here with a new &ldquo;Last
        updated&rdquo; date and, for material changes, notify you by email or in the app.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact us',
    body: (
      <p>
        For privacy questions or requests, reach us through our <Link href="/contact">contact page</Link> or the{' '}
        <Link href="/help">Help Center</Link>.
      </p>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy Policy"
      intro="What personal data Freloz collects, why we collect it, who we share it with and the choices you have."
      updated="December 22, 2026"
      sections={sections}
      related={{ href: '/terms', label: 'Terms of Service' }}
    />
  );
}
