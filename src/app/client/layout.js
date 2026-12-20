'use client';

import { motion } from 'framer-motion';
import AuthGuard from '@/components/AuthGuard';
import ClientShellNav from '@/components/ClientShellNav';

export default function ClientLayout({ children }) {
  return (
    <AuthGuard allowedRole="client" requireOnboarding={true}>
      <div className="min-h-screen bg-white lg:pl-[112px]">
        <div className="mx-auto max-w-[1400px] px-6 pt-2 pb-6">
          <ClientShellNav />
          <main className="min-w-0 w-full">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="h-full"
            >
              {children}
            </motion.div>
          </main>
        </div>
      </div>
    </AuthGuard>
  );
}
