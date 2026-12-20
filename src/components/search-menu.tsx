'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Search, X, Loader2 } from 'lucide-react';

interface SearchResult {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
}

export default function SearchMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const toggleOpen = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (!nextOpen) {
      setQuery('');
      setResults([]);
      setError(null);
    }
  };

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setQuery('');
        setResults([]);
        setError(null);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Escape key listener
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
        setQuery('');
        setResults([]);
        setError(null);
      }
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Debounced search fetch
  useEffect(() => {
    const trimmedQuery = query.trim();

    if (trimmedQuery.length < 2) {
      const resetTimer = window.setTimeout(() => {
        setResults([]);
        setError(null);
        setLoading(false);
      }, 0);

      return () => clearTimeout(resetTimer);
    }

    let active = true;
    const controller = new AbortController();
    const delayDebounce = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmedQuery)}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'ძებნა ვერ მოხერხდა');
        }
        if (active) setResults(data.results || []);
      } catch (err) {
        if (!active || controller.signal.aborted) return;
        const errorObj = err as Error;
        setError(errorObj.message || 'ძებნა ვერ მოხერხდა');
      } finally {
        if (active) setLoading(false);
      }
    }, 300); // 300ms debounce

    return () => {
      active = false;
      controller.abort();
      clearTimeout(delayDebounce);
    };
  }, [query]);

  return (
    <div
      className="fixed z-50"
      style={{
        top: 'calc(1.5rem + env(safe-area-inset-top, 0px))',
        right: 'calc(1.5rem + env(safe-area-inset-right, 0px))',
      }}
      ref={searchRef}
    >
      {/* Search trigger button */}
      <button
        onClick={toggleOpen}
        className="p-2.5 rounded-full border border-[var(--border)] bg-[var(--card-bg)]/70 backdrop-blur-md text-[var(--muted)] hover:text-[var(--foreground)] transition-[color,background-color,border-color,box-shadow] duration-300 shadow-sm hover:shadow-md cursor-pointer focus:outline-none"
        aria-label="სტატიის ძებნა"
        aria-expanded={isOpen}
      >
        {isOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
      </button>

      {/* Search panel dropdown */}
      {isOpen && (
        <div className="absolute top-12 right-0 w-80 max-w-[calc(100vw-3rem)] rounded-xl border border-[var(--border)] bg-[var(--card-bg)] backdrop-blur-lg shadow-xl p-4 animate-dropdown origin-top-right">
          
          <div className="relative">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="სტატიის ძებნა..."
              className="w-full text-xs font-mono px-3.5 py-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--foreground)] transition-colors"
              aria-label="სტატიის ძებნის ველი"
            />
            {loading && (
              <div className="absolute right-3 top-3">
                <Loader2 className="w-4 h-4 text-[var(--muted)] animate-spin" />
              </div>
            )}
          </div>

          {/* Error Message */}
          {error && (
            <p className="mt-3 text-[10px] font-mono text-red-500 bg-red-50/50 dark:bg-red-950/20 py-1.5 px-2.5 rounded border border-red-100/50 dark:border-red-950/30">
              {error}
            </p>
          )}

          {/* Results List */}
          <div className="mt-3 max-h-[300px] overflow-y-auto divide-y divide-[var(--border)] scrollbar-width-none">
            {results.length > 0 ? (
              results.map((result) => (
                <Link
                  key={result.id}
                  href={`/article/${result.slug}`}
                  onClick={toggleOpen}
                  className="block py-2.5 hover:bg-[var(--background)] px-2 rounded-lg transition-[background-color] group"
                >
                  <h3 className="text-xs font-bold text-[var(--foreground)] transition-colors leading-snug">
                    {result.title}
                  </h3>
                  <p className="text-[10px] text-[var(--muted)] line-clamp-2 mt-1 leading-relaxed">
                    {result.excerpt}
                  </p>
                </Link>
              ))
            ) : (
              !loading && query.trim().length >= 2 && (
                <p className="text-[10px] font-mono text-[var(--muted)] py-3 text-center">
                  სტატიები ვერ მოიძებნა
                </p>
              )
            )}
            
            {query.trim().length < 2 && (
              <p className="text-[10px] font-mono text-[var(--muted)] py-3 text-center leading-normal">
                ძებნის დასაწყებად შეიყვანეთ მინიმუმ 2 სიმბოლო
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
