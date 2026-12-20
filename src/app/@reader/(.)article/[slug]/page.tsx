import { Suspense } from 'react';
import ArticleReading from '@/components/article-reading';
import ArticleLoading from '@/app/article/[slug]/loading';

export const unstable_instant = false;

interface Props {
  params: Promise<{ slug: string }>;
}

export default function InterceptedArticlePage({ params }: Props) {
  return (
    <Suspense fallback={<ArticleLoading />}>
      {params.then(({ slug }) => (
        <ArticleReading slug={slug} mode="overlay" />
      ))}
    </Suspense>
  );
}
