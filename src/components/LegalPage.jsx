import Link from 'next/link';

/**
 * Shared layout for legal pages.
 * sections: [{ id, title, body: ReactNode }]
 */
export default function LegalPage({ eyebrow, title, intro, updated, sections, related }) {
  return (
    <div className="bg-white min-h-screen">
      <main className="max-w-[1200px] mx-auto px-6 sm:px-8 py-14">
        <header className="border-b border-gray-100 pb-10 max-w-3xl">
          <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-xs font-medium text-emerald-700">{eyebrow}</span>
          <h1 className="mt-4 text-4xl sm:text-5xl font-medium tracking-tight text-gray-900">{title}</h1>
          <p className="mt-4 text-base text-gray-600 leading-relaxed">{intro}</p>
          <p className="mt-4 text-sm text-gray-500">Last updated: {updated}</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-12 pt-10">
          <nav aria-label="On this page" className="hidden lg:block">
            <div className="sticky top-24 space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-gray-400 mb-3">On this page</p>
              {sections.map((s, i) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className="block py-1.5 text-sm text-gray-600 hover:text-emerald-700 transition-colors"
                >
                  {i + 1}. {s.title}
                </a>
              ))}
              {related && (
                <Link href={related.href} className="block pt-5 text-sm font-medium text-emerald-700 hover:text-emerald-800">
                  {related.label} →
                </Link>
              )}
            </div>
          </nav>

          <article className="max-w-3xl space-y-10">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-24">
                <h2 className="text-xl font-medium text-gray-900 mb-3">
                  {i + 1}. {s.title}
                </h2>
                <div className="space-y-3 text-[15px] text-gray-600 leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_strong]:font-medium [&_strong]:text-gray-900 [&_a]:text-emerald-700 [&_a]:underline [&_a]:underline-offset-2">
                  {s.body}
                </div>
              </section>
            ))}
          </article>
        </div>
      </main>
    </div>
  );
}
