'use client';

import React, { useState, useTransition } from 'react';
import { loginAction } from '@/app/studio/actions';

export default function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const formData = new FormData(event.currentTarget);
    
    startTransition(async () => {
      const response = await loginAction(null, formData);
      if (response && response.error) {
        setError(response.error);
      }
    });
  };

  return (
    <div className="w-full max-w-sm bg-white dark:bg-[#121212] border border-neutral-200 dark:border-neutral-800 rounded-xl p-8 shadow-sm">
      <h2 className="text-xl font-bold font-serif text-neutral-900 dark:text-white mb-6 text-center">
        სტუდიის ავტორიზაცია
      </h2>

      {error && (
        <div className="mb-4 text-xs font-mono text-red-500 bg-red-50 dark:bg-red-950/20 py-2 px-3 rounded border border-red-100 dark:border-red-950/40">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-mono text-neutral-400 dark:text-neutral-500 mb-1.5 uppercase tracking-wider">
            მომხმარებელი ან ელ-ფოსტა
          </label>
          <input
            type="text"
            name="usernameOrEmail"
            required
            disabled={isPending}
            className="w-full text-sm px-4 py-2.5 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-neutral-500 transition-colors"
            placeholder="მომხმარებელი ან ელ-ფოსტა"
          />
        </div>

        <div>
          <label className="block text-xs font-mono text-neutral-400 dark:text-neutral-500 mb-1.5 uppercase tracking-wider">
            პაროლი
          </label>
          <input
            type="password"
            name="password"
            required
            disabled={isPending}
            className="w-full text-sm px-4 py-2.5 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-neutral-500 transition-colors"
            placeholder="••••••••"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full font-mono text-xs font-bold uppercase tracking-widest text-center py-3 px-4 rounded bg-neutral-950 text-white dark:bg-white dark:text-black transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer mt-6"
        >
          {isPending ? 'მოწმდება...' : 'შესვლა'}
        </button>
      </form>
    </div>
  );
}
