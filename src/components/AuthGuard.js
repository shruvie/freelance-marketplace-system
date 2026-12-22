'use client';
import { WorkspaceShellSkeleton } from '@/components/Skeleton';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';

// Last user this tab verified, bound to the token it was verified with.
// Only written from the effect below (never during SSR/hydration), so a guard
// that remounts on a client-side navigation (e.g. /ai -> /client/projects) can
// render its children at once instead of a full-screen "Verifying session..."
// spinner. The effect still re-verifies on every mount; the backend enforces
// auth on every API call regardless.
let lastVerified = null; // { tokenKey, user }

function currentTokenKey() {
  if (typeof window === 'undefined') return null;
  const token = localStorage.getItem('token');
  return token ? token.slice(-24) : null;
}

// Returns null when the user may see the page, otherwise the path to send them to.
function resolveRedirect(user, allowedRole, requireOnboarding) {
  if (requireOnboarding) {
    const isExplicitlyCompleted = user.onboarding_status === 'COMPLETED';
    const hasExistingProfile = user.role?.toLowerCase() === 'client'
      ? !!((user.profile?.company_name || user.profile?.client_type) && user.profile?.location)
      : !!(user.profile?.title || (user.profile?.skills && user.profile.skills.length > 0));

    if (!isExplicitlyCompleted && !hasExistingProfile) return '/onboarding';
  }

  const normalizedRole = user.role?.toLowerCase();
  if (
    allowedRole &&
    normalizedRole &&
    normalizedRole !== 'admin' &&
    normalizedRole !== allowedRole.toLowerCase()
  ) {
    return normalizedRole === 'client' ? '/client/dashboard' : '/freelancer/dashboard';
  }
  return null;
}

function isKnownAuthorized(allowedRole, requireOnboarding) {
  if (!lastVerified) return false;
  if (lastVerified.tokenKey !== currentTokenKey()) return false;
  return resolveRedirect(lastVerified.user, allowedRole, requireOnboarding) === null;
}

export default function AuthGuard({ children, allowedRole, requireOnboarding = true }) {
  const [authorized, setAuthorized] = useState(() => isKnownAuthorized(allowedRole, requireOnboarding));

  useEffect(() => {
    let mounted = true;

    const onAuthExpired = () => {
      if (!mounted) return;
      lastVerified = null;
      localStorage.removeItem('token');
      localStorage.removeItem('refresh_token');
      api.auth.clearCache?.();
      toast.error('Your session expired. Please sign in again.', { id: 'auth-expired' });
      window.location.href = '/login';
    };
    window.addEventListener('auth-expired', onAuthExpired);

    async function checkAuth() {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      if (!token) {
        lastVerified = null;
        if (mounted) {
          window.location.href = '/login';
        }
        return;
      }

      try {
        const user = await api.auth.me();
        if (!mounted) return;

        const redirect = resolveRedirect(user, allowedRole, requireOnboarding);
        if (redirect) {
          window.location.href = redirect;
          return;
        }

        // me() may have refreshed the token, so read the key after it resolves.
        lastVerified = { tokenKey: currentTokenKey(), user };
        setAuthorized(true);
      } catch (err) {
        if (!mounted) return;
        lastVerified = null;
        localStorage.removeItem('token');
        localStorage.removeItem('refresh_token');
        api.auth.clearCache?.();
        window.location.href = '/login';
      }
    }

    checkAuth();

    return () => {
      mounted = false;
      window.removeEventListener('auth-expired', onAuthExpired);
    };
  }, [allowedRole, requireOnboarding]);

  if (!authorized) {
    // Role layouts (with allowedRole) render the sidebar shell; standalone pages don't.
    return <WorkspaceShellSkeleton withSidebar={Boolean(allowedRole)} />;
  }

  return children;
}
