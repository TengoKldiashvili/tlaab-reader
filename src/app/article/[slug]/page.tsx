import { Suspense } from 'react';
import { Metadata } from 'next';
import { sql } from '@/lib/db';
import ArticleReading from '@/components/article-reading';
import ArticleLoading from './loading';

export const unstable_instant = {
  prefetch: 'runtime',
  samples: [
    {
      params: { slug: 'test-article-slug' },
    },
  ],
};

interface Props {
  params: Promise<{ slug: string }>;
}

async function getCachedMetadataArticle(slug: string) {
  'use cache';
  const [article] = await sql`
    SELECT title, excerpt, image_url, status, seo_title, seo_description, og_image_url
    FROM articles
    WHERE slug = ${slug}
    LIMIT 1
  `;
  return article;
}

// 1. Dynamic SEO Metadata Generation
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  const slug = resolvedParams.slug;

  try {
    const article = await getCachedMetadataArticle(slug);

    if (!article || article.status === 'draft') {
      return {
        title: 'სტატია ვერ მოიძებნა',
        robots: { index: false, follow: false },
      };
    }

    const title = article.seo_title || article.title;
    const description = article.seo_description || article.excerpt;
    const image = article.og_image_url || article.image_url;

    return {
      title,
      description,
      alternates: {
        canonical: `/article/${slug}`,
      },
      openGraph: {
        title,
        description,
        url: `/article/${slug}`,
        images: image ? [{ url: image }] : [],
        type: 'article',
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: image ? [image] : [],
      },
    };
  } catch {
    return {
      title: 'შეცდომა',
    };
  }
}

export default function ArticlePage({ params }: Props) {
  return (
    <Suspense fallback={<ArticleLoading />}>
      {params.then(({ slug }) => (
        <ArticleReading slug={slug} mode="page" />
      ))}
    </Suspense>
  );
}
