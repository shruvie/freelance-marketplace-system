import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import LayoutWrapper from "@/components/LayoutWrapper";
import { Toaster } from "react-hot-toast";

// Poppins is self-hosted from public/fonts (no Google Fonts request).
const poppins = localFont({
  src: [
    { path: "../../public/fonts/poppins/Poppins-400.woff2", weight: "400", style: "normal" },
    { path: "../../public/fonts/poppins/Poppins-500.woff2", weight: "500", style: "normal" },
    { path: "../../public/fonts/poppins/Poppins-600.woff2", weight: "600", style: "normal" },
    { path: "../../public/fonts/poppins/Poppins-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata = {
  title: "Freelance Marketplace",
  description: "Find Top AI Talent & Agents",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${poppins.variable} h-full antialiased font-sans`}
    >
      <body className="min-h-full flex flex-col bg-white text-gray-900">
        <Script
          src="https://www.googletagmanager.com/gtm.js?id=GTM-WDT4MB7W"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
          `}
        </Script>
        <Script id="microsoft-clarity" strategy="afterInteractive">
          {`
            (function(c,l,a,r,i,t,y){
                c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
            })(window, document, "clarity", "script", "zx1y9evojs");
          `}
        </Script>
        <Toaster position="bottom-left" />
        <LayoutWrapper>
          {children}
        </LayoutWrapper>
      </body>
    </html>
  );
}
