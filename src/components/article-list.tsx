'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { Edit3, Trash2, ExternalLink, Plus } from 'lucide-react';
import { deleteArticleAction } from '@/app/studio/actions';
import { formatDateGeorgian } from '@/lib/utils';

interface ArticleItem {
  id: string;
  title: string;
  slug: string;
  status: 'draft' | 'published';
  author_name: string;
  good_count: number;
  bad_count: number;
  published_at: string | Date | null;
  created_at: string | Date | null;
}

interface ArticleListProps {
  articles: ArticleItem[];
}

export default function ArticleList({ articles: initialArticles }: ArticleListProps) {
  const [articles, setArticles] = useState<ArticleItem[]>(initialArticles);
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`ნამდვილად გსურთ სტატიის წაშლა: "${title}"?`)) {
      return;
    }

    setErrorMsg(null);

    startTransition(async () => {
      try {
        await deleteArticleAction(id);
        // Remove from local state
        setArticles(prev => prev.filter(a => a.id !== id));
      } catch (error) {
        const errorObj = error as Error;
        setErrorMsg(errorObj.message || 'სტატიის წაშლა ჩაიშალა');
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Dashboard Top bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-serif text-neutral-900 dark:text-neutral-50">
            სტატიების მართვა
          </h1>
          <p className="text-xs font-mono text-neutral-400 dark:text-neutral-500">
            სულ: {articles.length} სტატია
          </p>
        </div>

        <Link
          href="/studio/articles/new"
          className="flex items-center justify-center gap-1.5 px-4 py-2 bg-neutral-900 text-white dark:bg-white dark:text-black rounded text-xs font-mono font-bold uppercase tracking-wider transition-opacity hover:opacity-90 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>ახალი სტატია</span>
        </Link>
      </div>

      {errorMsg && (
        <div className="text-xs font-mono text-red-500 bg-red-50 dark:bg-red-950/20 py-2 px-3 rounded border border-red-100 dark:border-red-950/40">
          {errorMsg}
        </div>
      )}

      {articles.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg">
          <p className="text-sm font-mono text-neutral-400 dark:text-neutral-500 mb-4">
            სტატიები ვერ მოიძებნა.
          </p>
          <Link
            href="/studio/articles/new"
            className="text-xs font-mono text-neutral-900 dark:text-neutral-100 underline underline-offset-4"
          >
            დაწერეთ პირველი სტატია
          </Link>
        </div>
      ) : (
        /* Articles Table */
        <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-black">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                <th className="px-6 py-3.5 font-medium">სათაური</th>
                <th className="px-6 py-3.5 font-medium">სტატუსი</th>
                <th className="px-6 py-3.5 font-medium hidden md:table-cell">ავტორი</th>
                <th className="px-6 py-3.5 font-medium">რეიტინგი</th>
                <th className="px-6 py-3.5 font-medium hidden sm:table-cell">თარიღი</th>
                <th className="px-6 py-3.5 font-medium text-right">მოქმედება</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {articles.map(article => (
                <tr
                  key={article.id}
                  className="hover:bg-neutral-50/50 dark:hover:bg-neutral-950/50 transition-colors"
                >
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-serif text-sm font-bold text-neutral-800 dark:text-neutral-200 line-clamp-1">
                        {article.title}
                      </span>
                      <span className="text-[10px] text-neutral-400 line-clamp-1">
                        /{article.slug}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider ${
                        article.status === 'published'
                          ? 'bg-green-50 text-green-700 dark:bg-green-950/20 dark:text-green-400'
                          : 'bg-yellow-50 text-yellow-700 dark:bg-yellow-950/20 dark:text-yellow-400'
                      }`}
                    >
                      {article.status === 'published' ? 'გამოქვეყნებული' : 'დრაფტი'}
                    </span>
                  </td>
                  <td className="px-6 py-4 hidden md:table-cell text-neutral-600 dark:text-neutral-400">
                    {article.author_name}
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-green-600 dark:text-green-400">+{article.good_count}</span>
                    <span className="mx-1">/</span>
                    <span className="text-red-600 dark:text-red-400">-{article.bad_count}</span>
                  </td>
                  <td className="px-6 py-4 hidden sm:table-cell text-neutral-500 dark:text-neutral-400">
                    {formatDateGeorgian(article.published_at || article.created_at)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2.5">
                      {article.status === 'published' && (
                        <Link
                          href={`/article/${article.slug}`}
                          target="_blank"
                          className="p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors"
                          title="ნახვა"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Link>
                      )}
                      <Link
                        href={`/studio/articles/${article.id}/edit`}
                        className="p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors"
                        title="რედაქტირება"
                      >
                        <Edit3 className="w-4 h-4" />
                      </Link>
                      <button
                        onClick={() => handleDelete(article.id, article.title)}
                        disabled={isPending}
                        className="p-1.5 text-neutral-400 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-50"
                        title="წაშლა"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
