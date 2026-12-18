'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

export default function AuthGuard({ children, allowedRole, requireOnboarding = true }) {
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const router = useRouter();

  useEffect(() => {
    let mounted = true;

    async function checkAuth() {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      if (!token) {
        if (mounted) {
          window.location.href = '/login';
        }
        return;
      }

      try {
        const user = await api.auth.me();
        if (!mounted) return;

        // Check if onboarding is required and completed
        if (requireOnboarding) {
          const isExplicitlyCompleted = user.onboarding_status === 'COMPLETED';
          const hasExistingProfile = user.role?.toLowerCase() === 'client'
            ? !!(user.profile?.company_name || user.profile?.client_type)
            : !!(user.profile?.title || (user.profile?.skills && user.profile.skills.length > 0));

          if (!isExplicitlyCompleted && !hasExistingProfile) {
            window.location.href = '/onboarding';
            return;
          }
        }

        // Check role authorization if specified
        if (allowedRole && user.role && user.role.toLowerCase() !== allowedRole.toLowerCase()) {
          const dest = user.role.toLowerCase() === 'client' 
            ? '/client/find-freelancers' 
            : '/freelancer/find-projects';
          window.location.href = dest;
          return;
        }

        setAuthorized(true);
        setChecking(false);
      } catch (err) {
        if (!mounted) return;
        localStorage.removeItem('token');
        window.location.href = '/login';
      }
    }

    checkAuth();

    return () => {
      mounted = false;
    };
  }, [allowedRole, requireOnboarding]);

  if (checking || !authorized) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-white">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-gray-500">Verifying session...</p>
        </div>
      </div>
    );
  }

  return children;
}

