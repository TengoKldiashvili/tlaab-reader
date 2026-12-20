import { notFound } from 'next/navigation';
import { sql, logErrorSafely } from '@/lib/db';
import { requireCurrentAuthor } from '@/lib/auth';
import { FeedSourceArticle, toFeedArticle } from '@/lib/feed';
import FeedCard from '@/components/feed-card';

interface ArticleReadingProps {
  slug: string;
  mode: 'page' | 'overlay';
}

async function getCachedArticle(slug: string) {
  'use cache';
  const rows = await sql`
    SELECT a.*, aut.name as author_name, aut.username as author_username
    FROM articles a
    JOIN authors aut ON a.author_id = aut.id
    WHERE a.slug = ${slug}
    LIMIT 1
  `;
  if (rows && rows.length > 0) {
    return rows[0] as unknown as (FeedSourceArticle & { good_count: number; bad_count: number; author_id: string });
  }
  return undefined;
}

export default async function ArticleReading({ slug, mode }: ArticleReadingProps) {
  let article: (FeedSourceArticle & { good_count: number; bad_count: number; author_id: string }) | undefined;

  try {
    article = await getCachedArticle(slug);
  } catch (error) {
    logErrorSafely('❌ Failed to fetch article details:', error);
  }

  if (!article) {
    notFound();
  }

  if (article.status === 'draft') {
    try {
      const session = await requireCurrentAuthor();
      if (session.role !== 'admin' && article.author_id !== session.userId) {
        notFound();
      }
    } catch {
      notFound();
    }
  }

  const feedArticle = toFeedArticle(article);

  return (
    <FeedCard
      article={feedArticle}
      fullArticle={article}
      mode={mode}
      visitorVote={null}
    />
  );
}
