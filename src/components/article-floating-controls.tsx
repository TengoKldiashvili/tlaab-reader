'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

interface ArticleFloatingControlsProps {
  mode: 'page' | 'overlay';
  status: 'draft' | 'published';
}

export default function ArticleFloatingControls({
  mode,
  status,
}: ArticleFloatingControlsProps) {
  const router = useRouter();
  const backClassName = 'article-floating-button group';
  const backContents = (
    <>
      <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
      <span>უკან</span>
    </>
  );

  return (
    <div className="article-floating-controls" aria-label="სტატიის მოქმედებები">
      {mode === 'overlay' ? (
        <button type="button" onClick={() => router.back()} className={backClassName}>
          {backContents}
        </button>
      ) : (
        <Link
          href="/"
          transitionTypes={['article-close']}
          className={backClassName}
        >
          {backContents}
        </Link>
      )}

      {status === 'draft' && (
        <div className="article-floating-actions">
          <span className="article-floating-button">დრაფტი</span>
        </div>
      )}
    </div>
  );
}
