'use client';

import React, { useTransition } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, BookOpen, Users, ExternalLink } from 'lucide-react';
import { logoutAction } from '@/app/studio/actions';

interface AdminNavbarProps {
  user: {
    name: string;
    role: 'admin' | 'author';
  };
}

export default function AdminNavbar({ user }: AdminNavbarProps) {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      await logoutAction();
    });
  };

  return (
    <nav className="w-full border-b border-neutral-200 dark:border-neutral-800 bg-white/70 dark:bg-black/70 backdrop-blur-md sticky top-0 z-40 px-6 py-4 flex items-center justify-between">
      <div className="flex items-center gap-8">
        {/* Title */}
        <Link href="/studio" className="font-mono font-bold tracking-widest text-sm hover:opacity-75 transition-opacity">
          TLAAB STUDIO
        </Link>

        {/* Links */}
        <div className="hidden sm:flex items-center gap-5 text-xs font-mono">
          <Link
            href="/studio"
            className={`flex items-center gap-1.5 transition-colors ${
              pathname === '/studio' || pathname.startsWith('/studio/articles')
                ? 'text-neutral-900 dark:text-neutral-100 font-bold'
                : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>სტატიები</span>
          </Link>

          {user.role === 'admin' && (
            <Link
              href="/studio/authors"
              className={`flex items-center gap-1.5 transition-colors ${
                pathname.startsWith('/studio/authors')
                  ? 'text-neutral-900 dark:text-neutral-100 font-bold'
                  : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>ავტორები</span>
            </Link>
          )}
        </div>
      </div>

      <div className="flex items-center gap-5 text-xs font-mono">
        {/* User Badge */}
        <div className="flex flex-col text-right">
          <span className="text-neutral-900 dark:text-neutral-100 font-medium">{user.name}</span>
          <span className="text-[10px] text-neutral-400 uppercase tracking-widest">
            {user.role === 'admin' ? 'ადმინისტრატორი' : 'ავტორი'}
          </span>
        </div>

        {/* Action Link to site */}
        <Link
          href="/"
          target="_blank"
          className="p-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors border border-neutral-100 dark:border-neutral-950 rounded-full"
          title="საიტზე გადასვლა"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>

        {/* Logout */}
        <button
          onClick={handleLogout}
          disabled={isPending}
          className="flex items-center gap-1.5 text-red-500 hover:text-red-600 font-medium transition-colors cursor-pointer"
          title="გასვლა"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">გასვლა</span>
        </button>
      </div>
    </nav>
  );
}
