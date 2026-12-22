import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="bg-black text-white py-16 border-t border-gray-800">
      <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-4 gap-12">
        <div className="col-span-1 md:col-span-1">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-8 h-8 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded flex items-center justify-center">
              <div className="w-3 h-3 bg-white rounded-sm"></div>
            </div>
            <span className="font-extrabold text-xl tracking-tight">Freloz</span>
          </div>
          <p className="text-gray-400 text-sm leading-relaxed mb-6">
            Connecting innovative businesses with verified talent, structured offers, and transparent milestone execution.
          </p>
        </div>

        <div>
          <h4 className="font-semibold text-lg mb-4">Marketplace</h4>
          <ul className="space-y-3 text-sm text-gray-400">
            <li><Link href="/freelancers" className="hover:text-emerald-400 transition-colors">Find Freelancers</Link></li>
            <li><Link href="/projects" className="hover:text-emerald-400 transition-colors">Find Projects</Link></li>
            <li><Link href="/#categories" className="hover:text-emerald-400 transition-colors">Specializations</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-semibold text-lg mb-4">Platform</h4>
          <ul className="space-y-3 text-sm text-gray-400">
            <li><Link href="/#features" className="hover:text-emerald-400 transition-colors">Features</Link></li>
            <li><Link href="/#how-it-works" className="hover:text-emerald-400 transition-colors">How It Works</Link></li>
            <li><Link href="/blogs" className="hover:text-emerald-400 transition-colors">Blogs</Link></li>
            <li><Link href="/#faq" className="hover:text-emerald-400 transition-colors">FAQ</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-semibold text-lg mb-4">Company</h4>
          <ul className="space-y-3 text-sm text-gray-400">
            <li><Link href="/about" className="hover:text-emerald-400 transition-colors">About Us</Link></li>
            <li><Link href="/contact" className="hover:text-emerald-400 transition-colors">Contact</Link></li>
            <li><Link href="/help" className="hover:text-emerald-400 transition-colors">Help Center</Link></li>
            <li><Link href="/admin" className="hover:text-emerald-400 transition-colors text-emerald-400/90 font-medium">Admin Portal</Link></li>
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 mt-16 pt-8 border-t border-gray-800 flex flex-col md:flex-row items-center justify-between text-xs text-gray-500">
        <p>&copy; {new Date().getFullYear()} Freloz Inc. All rights reserved.</p>
        <div className="flex items-center gap-4 mt-4 md:mt-0">
          <Link href="/help" className="hover:text-white transition-colors">Support &amp; Policies</Link>
          <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
          <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
        </div>
      </div>
    </footer>
  );
}
