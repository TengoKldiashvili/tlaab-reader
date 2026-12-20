import { sql } from '@/lib/db';
import {
  FEED_PAGE_SIZE,
  FeedCursor,
  FeedPage,
  FeedSourceArticle,
  finalizeFeedPage,
} from '@/lib/feed';

export async function fetchFeedPage(
  cursor: FeedCursor | null = null,
  limit = FEED_PAGE_SIZE
): Promise<FeedPage> {
  const rowLimit = limit + 1;
  let rows: FeedSourceArticle[];

  if (cursor) {
    rows = await sql<FeedSourceArticle[]>`
      SELECT id, title, slug, excerpt, body, image_url, video_url,
             video_provider, status, published_at, created_at
      FROM articles
      WHERE status = 'published'
        AND (published_at, created_at, id) < (
          ${cursor.publishedAt}::timestamptz,
          ${cursor.createdAt}::timestamptz,
          ${cursor.id}::uuid
        )
      ORDER BY published_at DESC, created_at DESC, id DESC
      LIMIT ${rowLimit}
    `;
  } else {
    rows = await sql<FeedSourceArticle[]>`
      SELECT id, title, slug, excerpt, body, image_url, video_url,
             video_provider, status, published_at, created_at
      FROM articles
      WHERE status = 'published'
      ORDER BY published_at DESC, created_at DESC, id DESC
      LIMIT ${rowLimit}
    `;
  }

  return finalizeFeedPage(rows, limit);
}
