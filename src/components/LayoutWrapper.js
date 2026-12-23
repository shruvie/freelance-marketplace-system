'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { GoogleOAuthProvider } from '@react-oauth/google';
import Navbar from './Navbar';
import Footer from './Footer';

export default function LayoutWrapper({ children }) {
  const pathname = usePathname();
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    setHasToken(Boolean(typeof window !== 'undefined' && localStorage.getItem('token')));
  }, [pathname]);

  const isAuthPage = ['/login', '/register', '/forgot-password', '/onboarding'].includes(pathname);
  const isWorkspaceRoute = Boolean(
    pathname?.startsWith('/client') ||
      pathname?.startsWith('/freelancer') ||
      pathname?.startsWith('/admin') ||
      pathname?.startsWith('/contracts')
  );
  const hideFooter = isAuthPage || pathname === '/ai' || isWorkspaceRoute || hasToken;

  return (
    <GoogleOAuthProvider clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "missing_client_id"}>
      {!isAuthPage && <Navbar />}
      <main className="flex-1 h-full">
        {children}
      </main>
      {!hideFooter && <Footer />}
    </GoogleOAuthProvider>
  );
}
