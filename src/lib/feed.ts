export const FEED_PAGE_SIZE = 5;

export type MediaMode = 'both' | 'image' | 'video' | 'textOnly';

export interface FeedCursor {
  publishedAt: string;
  createdAt: string;
  id: string;
}

export interface FeedSourceArticle {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  image_url: string | null;
  video_url: string | null;
  video_provider: string | null;
  status: 'draft' | 'published';
  published_at: string | Date;
  created_at: string | Date;
}

export interface FeedArticle {
  id: string;
  title: string;
  slug: string;
  preview: string;
  previewTruncated: boolean;
  image_url: string | null;
  video_url: string | null;
  video_provider: string | null;
  mediaMode: MediaMode;
}

export interface FeedPage {
  articles: FeedArticle[];
  nextCursor: string | null;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PREVIEW_LIMITS: Record<MediaMode, number> = {
  both: 320,
  image: 560,
  video: 560,
  textOnly: 1200,
};

export function getMediaMode(imageUrl: string | null, videoUrl: string | null): MediaMode {
  if (imageUrl && videoUrl) return 'both';
  if (imageUrl) return 'image';
  if (videoUrl) return 'video';
  return 'textOnly';
}

export function toPlainText(value: string): string {
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeArticleBody(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((paragraph) => toPlainText(paragraph))
    .filter(Boolean)
    .join('\n\n');
}

export function createArticlePreview(
  excerpt: string,
  body: string,
  mediaMode: MediaMode
): { text: string; truncated: boolean } {
  const source = normalizeArticleBody(body) || toPlainText(excerpt);
  const limit = PREVIEW_LIMITS[mediaMode];

  if (source.length <= limit) {
    return { text: source, truncated: false };
  }

  const candidate = source.slice(0, limit + 1);
  const lastSpace = candidate.lastIndexOf(' ');
  const cutAt = lastSpace >= Math.floor(limit * 0.75) ? lastSpace : limit;

  return {
    text: source.slice(0, cutAt).trimEnd(),
    truncated: true,
  };
}

function toIsoString(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function encodeFeedCursor(cursor: FeedCursor): string {
  return `${cursor.publishedAt}~${cursor.createdAt}~${cursor.id}`;
}

export function decodeFeedCursor(value: string): FeedCursor | null {
  if (value.length > 160) return null;

  const parts = value.split('~');
  if (parts.length !== 3 || !UUID_PATTERN.test(parts[2])) return null;

  const publishedAt = new Date(parts[0]);
  const createdAt = new Date(parts[1]);
  if (Number.isNaN(publishedAt.getTime()) || Number.isNaN(createdAt.getTime())) return null;

  return {
    publishedAt: publishedAt.toISOString(),
    createdAt: createdAt.toISOString(),
    id: parts[2].toLowerCase(),
  };
}

export function parseFeedLimit(value: string | null): number | null {
  if (value === null) return FEED_PAGE_SIZE;
  if (!/^\d+$/.test(value)) return null;

  const parsed = Number(value);
  return parsed >= 1 && parsed <= FEED_PAGE_SIZE ? parsed : null;
}

export function finalizeFeedPage(rows: FeedSourceArticle[], limit: number): FeedPage {
  const seenIds = new Set<string>();
  const eligibleRows = rows.filter((row) => {
    if (row.status !== 'published' || seenIds.has(row.id)) return false;
    seenIds.add(row.id);
    return true;
  });
  const hasMore = eligibleRows.length > limit;
  const pageRows = eligibleRows.slice(0, limit);
  const articles = pageRows.map((article) => {
    const mediaMode = getMediaMode(article.image_url, article.video_url);
    const preview = createArticlePreview(article.excerpt, article.body, mediaMode);

    return {
      id: article.id,
      title: article.title,
      slug: article.slug,
      preview: preview.text,
      previewTruncated: preview.truncated,
      image_url: article.image_url,
      video_url: article.video_url,
      video_provider: article.video_provider,
      mediaMode,
    };
  });
  const lastRow = pageRows.at(-1);

  return {
    articles,
    nextCursor: hasMore && lastRow
      ? encodeFeedCursor({
          publishedAt: toIsoString(lastRow.published_at),
          createdAt: toIsoString(lastRow.created_at),
          id: lastRow.id,
        })
      : null,
  };
}

export function splitParagraphs(value: string): string[] {
  return value
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export function toFeedArticle(article: FeedSourceArticle): FeedArticle {
  const mediaMode = getMediaMode(article.image_url, article.video_url);
  const preview = createArticlePreview(article.excerpt || '', article.body || '', mediaMode);

  return {
    id: article.id,
    title: article.title,
    slug: article.slug,
    preview: preview.text,
    previewTruncated: preview.truncated,
    image_url: article.image_url,
    video_url: article.video_url,
    video_provider: article.video_provider,
    mediaMode,
  };
}

