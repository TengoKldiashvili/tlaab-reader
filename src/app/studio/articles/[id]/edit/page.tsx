import React from 'react';
import { redirect, notFound } from 'next/navigation';
import { checkStudioAuth } from '@/lib/auth';
import { sql, logErrorSafely } from '@/lib/db';
import AdminNavbar from '@/components/admin-navbar';
import ArticleForm from '@/components/article-form';

interface EditProps {
  params: Promise<{ id: string }>;
}

export default async function EditArticlePage({ params }: EditProps) {
  const session = await checkStudioAuth();

  const resolvedParams = await params;
  const articleId = resolvedParams.id;

  // Retrieve the article
  let article;
  try {
    [article] = await sql`
      SELECT * FROM articles WHERE id = ${articleId} LIMIT 1
    `;
  } catch (error) {
    logErrorSafely('❌ Failed to fetch article for editing:', error);
  }

  if (!article) {
    notFound();
  }

  // Authorization Check:
  // Authors can only edit their own articles. Admins can edit any.
  if (session.role !== 'admin' && article.author_id !== session.userId) {
    redirect('/studio?error=unauthorized_edit');
  }

  // Format article data for Client Component
  const formattedArticle = {
    id: article.id,
    title: article.title,
    slug: article.slug,
    excerpt: article.excerpt,
    body: article.body,
    image_url: article.image_url,
    video_url: article.video_url,
    status: article.status as 'draft' | 'published',
    seo_title: article.seo_title,
    seo_description: article.seo_description,
    og_image_url: article.og_image_url,
    sponsored_flag: article.sponsored_flag,
  };

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-[#0c0c0d] text-neutral-800 dark:text-neutral-200">
      <AdminNavbar user={{ name: session.name, role: session.role }} />

      <main className="max-w-6xl mx-auto px-6 py-10">
        <ArticleForm article={formattedArticle} />
      </main>
    </div>
  );
}
