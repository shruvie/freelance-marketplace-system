import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white px-6 text-center">
      <h2 className="text-4xl font-extrabold text-gray-900 mb-2">404 - Page Not Found</h2>
      <p className="text-gray-500 mb-6 max-w-md">The page or resource you are looking for does not exist or has been moved.</p>
      <Link href="/" className="px-6 py-2.5 bg-black text-white rounded-full text-sm font-medium hover:bg-gray-800 transition-colors">
        Return Home
      </Link>
    </div>
  );
}

