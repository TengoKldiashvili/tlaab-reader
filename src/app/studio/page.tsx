import React from 'react';
import { checkStudioAuth } from '@/lib/auth';
import { sql, logErrorSafely } from '@/lib/db';
import AdminNavbar from '@/components/admin-navbar';
import ArticleList from '@/components/article-list';

interface DashboardArticle {
  id: string;
  title: string;
  slug: string;
  status: 'draft' | 'published';
  good_count: number;
  bad_count: number;
  published_at: Date | null;
  created_at: Date | null;
  author_name: string;
}

export default async function StudioDashboard() {
  const session = await checkStudioAuth();

  // Fetch articles based on role
  let articles: DashboardArticle[] = [];
  try {
    if (session.role === 'admin') {
      // Admins can see all articles
      articles = await sql`
        SELECT a.id, a.title, a.slug, a.status, a.good_count, a.bad_count,
               a.published_at, a.created_at, aut.name as author_name
        FROM articles a
        JOIN authors aut ON a.author_id = aut.id
        ORDER BY a.created_at DESC
      `;
    } else {
      // Authors can only see their own articles
      articles = await sql`
        SELECT a.id, a.title, a.slug, a.status, a.good_count, a.bad_count,
               a.published_at, a.created_at, aut.name as author_name
        FROM articles a
        JOIN authors aut ON a.author_id = aut.id
        WHERE a.author_id = ${session.userId}
        ORDER BY a.created_at DESC
      `;
    }
  } catch (error) {
    logErrorSafely('❌ Failed to fetch dashboard articles:', error);
  }

  // Format articles lists for Client Component
  const formattedArticles = articles.map((article: DashboardArticle) => ({
    id: article.id,
    title: article.title,
    slug: article.slug,
    status: article.status as 'draft' | 'published',
    author_name: article.author_name,
    good_count: article.good_count,
    bad_count: article.bad_count,
    published_at: article.published_at ? article.published_at.toISOString() : null,
    created_at: article.created_at ? article.created_at.toISOString() : null,
  }));

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-[#0c0c0d] text-neutral-800 dark:text-neutral-200">
      <AdminNavbar user={{ name: session.name, role: session.role }} />
      
      <main className="max-w-6xl mx-auto px-6 py-10">
        <ArticleList articles={formattedArticles} />
      </main>
    </div>
  );
}
