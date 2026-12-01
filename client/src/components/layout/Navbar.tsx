'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/store/AuthContext';

const links = [
  { href: '/dashboard', text: 'Dashboard' },
  { href: '/interview/new', text: 'New interview' },
  { href: '/history', text: 'History' },
  { href: '/profile', text: 'Profile' },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <header className="no-print border-b border-slate-200 bg-white">
      <nav className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6" aria-label="Main">
        <Link href={user ? '/dashboard' : '/'} className="text-lg font-bold text-ink">
          Home<span className="text-brand-600">Page</span>
        </Link>
        {user ? (
          <div className="flex items-center gap-1 overflow-x-auto text-sm sm:gap-2">
            {[...links, ...(user.role === 'admin' ? [{ href: '/admin', text: 'Admin' }] : [])].map((l) => (
              <Link key={l.href} href={l.href} aria-current={pathname === l.href ? 'page' : undefined}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 font-medium ${pathname === l.href ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`}>
                {l.text}
              </Link>
            ))}
            <button className="btn-secondary ml-2 !py-1.5" onClick={async () => { await logout(); router.push('/login'); }}>Log out</button>
          </div>
        ) : (
          <div className="flex gap-2 text-sm">
            <Link href="/demo" className="rounded-md px-3 py-1.5 font-medium text-brand-700 hover:bg-brand-50">Free demo</Link>
            <Link href="/login" className="btn-secondary">Log in</Link>
            <Link href="/register" className="btn-primary">Create account</Link>
          </div>
        )}
      </nav>
    </header>
  );
}
