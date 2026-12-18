'use client';

import { motion } from 'framer-motion';
import AuthGuard from '@/components/AuthGuard';

export default function FreelancerLayout({ children }) {
  return (
    <AuthGuard allowedRole="freelancer" requireOnboarding={true}>
      <div className="flex min-h-screen bg-white">
        <main className="flex-1 w-full mx-auto max-w-[1400px] px-6 py-7">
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
    </AuthGuard>
  );
}
