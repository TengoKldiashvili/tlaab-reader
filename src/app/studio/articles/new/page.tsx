import React from 'react';
import { checkStudioAuth } from '@/lib/auth';
import AdminNavbar from '@/components/admin-navbar';
import ArticleForm from '@/components/article-form';

export default async function NewArticlePage() {
  const session = await checkStudioAuth();

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-[#0c0c0d] text-neutral-800 dark:text-neutral-200">
      <AdminNavbar user={{ name: session.name, role: session.role }} />

      <main className="max-w-6xl mx-auto px-6 py-10">
        <ArticleForm />
      </main>
    </div>
  );
}
