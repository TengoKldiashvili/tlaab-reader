'use client';

import React, { useState, useTransition } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import { saveAuthorAction, deleteAuthorAction } from '@/app/studio/actions';
import { formatDateGeorgian } from '@/lib/utils';

interface AuthorItem {
  id: string;
  name: string;
  username: string;
  email: string;
  role: 'admin' | 'author';
  created_at: string | Date | null;
}

interface AuthorManagementProps {
  authors: AuthorItem[];
  currentUserId: string;
}

export default function AuthorManagement({ authors: initialAuthors, currentUserId }: AuthorManagementProps) {
  const [authors, setAuthors] = useState<AuthorItem[]>(initialAuthors);
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New author form states
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'author'>('author');
  const [password, setPassword] = useState('');

  const handleDelete = async (id: string, name: string) => {
    if (id === currentUserId) {
      alert('საკუთარი თავის წაშლა შეუძლებელია.');
      return;
    }

    if (!confirm(`ნამდვილად გსურთ ავტორის წაშლა: "${name}"?`)) {
      return;
    }

    setErrorMsg(null);

    startTransition(async () => {
      try {
        await deleteAuthorAction(id);
        setAuthors(prev => prev.filter(a => a.id !== id));
      } catch (error) {
        const errorObj = error as Error;
        setErrorMsg(errorObj.message || 'ავტორის წაშლა ჩაიშალა');
      }
    });
  };

  const handleCreateAuthor = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);

    const formData = new FormData();
    formData.append('name', name);
    formData.append('username', username);
    formData.append('email', email);
    formData.append('role', role);
    formData.append('password', password);

    startTransition(async () => {
      const response = await saveAuthorAction(null, null, formData);
      if (response && response.error) {
        setErrorMsg(response.error);
      } else {
        // Success: reload or let Next.js handle redirect/revalidation.
        // The action redirects to /studio/authors which will re-render, 
        // but resetting input forms is great:
        setName('');
        setUsername('');
        setEmail('');
        setPassword('');
        window.location.reload(); // Quick sync
      }
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      
      {/* 1. Left/Center side: Authors list (2 columns) */}
      <div className="lg:col-span-2 space-y-6">
        <div>
          <h1 className="text-xl font-bold font-serif text-neutral-900 dark:text-neutral-50">
            ავტორების მართვა
          </h1>
          <p className="text-xs font-mono text-neutral-400 dark:text-neutral-500">
            სტუდიის წვდომის მქონე მომხმარებლები
          </p>
        </div>

        {errorMsg && (
          <div className="text-xs font-mono text-red-500 bg-red-50 dark:bg-red-950/20 py-2 px-3 rounded border border-red-100 dark:border-red-950/40">
            {errorMsg}
          </div>
        )}

        <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-black">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                <th className="px-6 py-3.5 font-medium">სახელი</th>
                <th className="px-6 py-3.5 font-medium">მომხმარებელი</th>
                <th className="px-6 py-3.5 font-medium">როლი</th>
                <th className="px-6 py-3.5 font-medium hidden sm:table-cell">რეგისტრაცია</th>
                <th className="px-6 py-3.5 font-medium text-right">მოქმედება</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {authors.map(author => (
                <tr key={author.id} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-950/50 transition-colors">
                  <td className="px-6 py-4 font-bold text-neutral-800 dark:text-neutral-200">
                    {author.name}
                  </td>
                  <td className="px-6 py-4 text-neutral-500">
                    <div>@{author.username}</div>
                    <div className="text-[10px] text-neutral-400">{author.email}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-block px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider ${
                      author.role === 'admin'
                        ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/20 dark:text-purple-400'
                        : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-900 dark:text-neutral-400'
                    }`}>
                      {author.role === 'admin' ? 'ადმინისტრატორი' : 'ავტორი'}
                    </span>
                  </td>
                  <td className="px-6 py-4 hidden sm:table-cell text-neutral-400">
                    {formatDateGeorgian(author.created_at)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => handleDelete(author.id, author.name)}
                      disabled={isPending || author.id === currentUserId}
                      className="p-1.5 text-neutral-400 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-30"
                      title={author.id === currentUserId ? 'საკუთარი თავის წაშლა შეუძლებელია' : 'ავტორის წაშლა'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Right side: Add Author Form (1 column) */}
      <div className="bg-white dark:bg-[#121212] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-sm h-fit">
        <div className="flex items-center gap-2 mb-5">
          <UserPlus className="w-4 h-4 text-neutral-400" />
          <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
            ახალი ავტორის დამატება
          </h2>
        </div>

        <form onSubmit={handleCreateAuthor} className="space-y-4">
          <div>
            <label className="block text-[10px] font-mono text-neutral-400 dark:text-neutral-500 mb-1 uppercase tracking-wider">
              სრული სახელი
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={isPending}
              className="w-full text-xs px-3 py-2 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none"
              placeholder="მაგ: გიორგი ბერიძე"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono text-neutral-400 dark:text-neutral-500 mb-1 uppercase tracking-wider">
              მომხმარებლის სახელი
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              disabled={isPending}
              className="w-full text-xs px-3 py-2 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none"
              placeholder="giorgi_b"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono text-neutral-400 dark:text-neutral-500 mb-1 uppercase tracking-wider">
              ელფოსტა
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isPending}
              className="w-full text-xs px-3 py-2 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none"
              placeholder="giorgi@tlaab.com"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono text-neutral-400 dark:text-neutral-500 mb-1 uppercase tracking-wider">
              როლი
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'admin' | 'author')}
              disabled={isPending}
              className="w-full text-xs px-3 py-2 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none"
            >
              <option value="author">ავტორი (Author)</option>
              <option value="admin">ადმინისტრატორი (Admin)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono text-neutral-400 dark:text-neutral-500 mb-1 uppercase tracking-wider">
              პაროლი (მინ. 14 სიმბოლო)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={isPending}
              className="w-full text-xs px-3 py-2 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full font-mono text-[10px] font-bold uppercase tracking-widest text-center py-2.5 px-4 rounded bg-neutral-950 text-white dark:bg-white dark:text-black transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer mt-4"
          >
            {isPending ? 'ინახება...' : 'ავტორის დამატება'}
          </button>
        </form>
      </div>

    </div>
  );
}
