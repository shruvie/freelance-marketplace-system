'use client';

import Image from 'next/image';

/**
 * Shared layout for login, signup and onboarding.
 * Phones: a short image banner above the content.
 * Tablet and up: image fixed on the left, content scrolls on the right.
 */
export default function AuthShell({ imageSrc, imageAlt = '', align = 'center', children }) {
  return (
    <div className="min-h-screen w-full bg-white flex flex-col md:flex-row">
      <aside className="shrink-0 w-full md:w-5/12 lg:w-1/2 p-3 sm:p-4 md:h-screen md:sticky md:top-0">
        <div className="relative w-full h-36 sm:h-52 md:h-full rounded-3xl overflow-hidden bg-emerald-900">
          <Image
            src={imageSrc}
            alt={imageAlt}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover object-[center_35%]"
          />
        </div>
      </aside>

      <section
        className={`flex-1 min-w-0 flex justify-center px-5 sm:px-10 lg:px-16 xl:px-24 ${
          align === 'top' ? 'items-start' : 'items-center py-8 md:py-12'
        }`}
      >
        {children}
      </section>
    </div>
  );
}
