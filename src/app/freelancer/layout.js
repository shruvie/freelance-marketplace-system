'use client';

import { motion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import AuthGuard from '@/components/AuthGuard';
import FreelancerShellNav from '@/components/FreelancerShellNav';

export default function FreelancerLayout({ children }) {
  const pathname = usePathname();
  const isChatPage = Boolean(pathname?.endsWith('/messages') || pathname?.endsWith('/discussion'));

  return (
    <AuthGuard allowedRole="freelancer" requireOnboarding={true}>
      <div
        className={`bg-white lg:pl-[112px] ${
          isChatPage ? 'h-[calc(100dvh-76px)] overflow-hidden' : 'min-h-[calc(100dvh-76px)]'
        }`}
      >
        <div
          className={`mx-auto max-w-[1400px] px-6 pt-2 ${
            isChatPage ? 'pb-4 h-full flex flex-col min-h-0 overflow-hidden' : 'pb-6'
          }`}
        >
          <FreelancerShellNav />
          <main
            className={`min-w-0 w-full ${
              isChatPage ? 'flex-1 min-h-0 flex flex-col overflow-hidden' : ''
            }`}
          >
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className={isChatPage ? 'h-full min-h-0 flex-1 flex flex-col' : 'h-full'}
            >
              {children}
            </motion.div>
          </main>
        </div>
      </div>
    </AuthGuard>
  );
}
