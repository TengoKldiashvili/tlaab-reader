'use client';

import Image from 'next/image';
import React, { useState, useEffect, useRef } from 'react';
import { Menu, X, Sun, Moon, ExternalLink } from 'lucide-react';


export default function NavigationMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // Sync theme with client-side localStorage/media query on mount to avoid hydration mismatch
  useEffect(() => {
    const syncTheme = () => {
      const savedTheme = localStorage.getItem('theme');
      if (savedTheme === 'dark' || savedTheme === 'light') {
        setTheme(savedTheme as 'light' | 'dark');
      } else {
        const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        setTheme(systemDark ? 'dark' : 'light');
      }
    };
    setTimeout(syncTheme, 0);
  }, []);

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    localStorage.setItem('theme', nextTheme);
    
    if (nextTheme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    }
  };

  return (
    <div className="fixed z-50" style={{
      top: 'calc(1.5rem + env(safe-area-inset-top, 0px))',
      left: 'calc(1.5rem + env(safe-area-inset-left, 0px))'
    }} ref={menuRef}>
      {/* Premium subtle menu trigger */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2.5 rounded-full border border-[var(--border)] bg-[var(--card-bg)]/70 backdrop-blur-md text-[var(--muted)] hover:text-[var(--foreground)] transition-[color,background-color,border-color,box-shadow] duration-300 shadow-sm hover:shadow-md cursor-pointer focus:outline-none"
        aria-label="მენიუ"
      >
        {isOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
      </button>

      {/* Slide/Fade Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-12 left-0 w-56 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] backdrop-blur-lg shadow-xl py-2.5 animate-dropdown origin-top-left">
          <div className="flex items-center gap-2.5 px-4 pb-2.5" aria-label="tlaab">
            <Image
              src="/brand/tlaab-logo.svg"
              alt="tlaab"
              width={28}
              height={28}
              className="size-7 shrink-0"
            />
            <span className="text-xs font-medium tracking-[0.14em] text-[var(--foreground)]">
              tlaab
            </span>
          </div>

          <div className="h-px bg-[var(--border)] mb-2" />

          {/* Link to qr.tlaab.com */}
          <a
            href="https://qr.tlaab.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between px-4 py-2 text-xs font-mono tracking-wide text-[var(--foreground)] opacity-85 hover:opacity-100 hover:bg-[var(--background)] transition-[opacity,background-color]"
          >
            <span>Generate QR code</span>
            <ExternalLink className="w-3.5 h-3.5 stroke-1" />
          </a>



          <div className="h-px bg-[var(--border)] my-2" />

          {/* Theme switcher control row */}
          <button
            onClick={toggleTheme}
            className="w-full flex items-center justify-between px-4 py-2 text-xs font-mono tracking-wide text-[var(--foreground)] opacity-85 hover:opacity-100 hover:bg-[var(--background)] transition-[opacity,background-color] cursor-pointer text-left focus:outline-none"
          >
            <span>თემა (Theme)</span>
            <div className="flex items-center gap-1.5 text-[var(--muted)]">
              {theme === 'dark' ? (
                <>
                  <span className="text-[10px] uppercase font-bold opacity-80">მუქი</span>
                  <Moon className="w-3.5 h-3.5 fill-current" />
                </>
              ) : (
                <>
                  <span className="text-[10px] uppercase font-bold opacity-80">ღია</span>
                  <Sun className="w-3.5 h-3.5" />
                </>
              )}
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
