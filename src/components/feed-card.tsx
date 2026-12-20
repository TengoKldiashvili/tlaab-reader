'use client';

import React, {
  useState,
  useRef,
  useMemo,
  useEffect,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Play } from 'lucide-react';
import { FeedArticle, FeedSourceArticle, splitParagraphs } from '@/lib/feed';
import ArticleVote from '@/components/article-vote';
import ArticleFloatingControls from '@/components/article-floating-controls';
import VideoPlayer from '@/components/video-player';

const ARTICLE_SCROLL_FREEZE_ATTR = 'articleScrollFreeze';

let savedScrollTop = 0;

function freezeArticleScroll() {
  const container = document.querySelector('.snap-y-container');
  if (container) {
    savedScrollTop = container.scrollTop;
  }
  document.documentElement.dataset[ARTICLE_SCROLL_FREEZE_ATTR] = 'true';
}

function releaseArticleScroll() {
  delete document.documentElement.dataset[ARTICLE_SCROLL_FREEZE_ATTR];
  const container = document.querySelector('.snap-y-container');
  if (container && savedScrollTop > 0) {
    container.scrollTop = savedScrollTop;
  }
}

interface FeedCardProps {
  article: FeedArticle;
  mode?: 'feed' | 'overlay' | 'page';
  fullArticle?: FeedSourceArticle & { good_count: number; bad_count: number; author_id: string };
  visitorVote?: 'good' | 'bad' | null;
  onArticleIntent?: (href: string) => void;
}

export default function FeedCard({
  article,
  mode = 'feed',
  fullArticle,
  visitorVote,
  onArticleIntent,
}: FeedCardProps) {
  const router = useRouter();
  const articleHref = `/article/${article.slug}`;

  const readerRef = useRef<HTMLElement>(null);

  const [touchState, setTouchState] = useState<{ startY: number; currentY: number; active: boolean }>({
    startY: 0,
    currentY: 0,
    active: false,
  });

  const paragraphs = useMemo(() => {
    return splitParagraphs(fullArticle?.body || '');
  }, [fullArticle?.body]);

  useEffect(() => {
    if (mode !== 'overlay') return;
    freezeArticleScroll();
    return () => {
      releaseArticleScroll();
    };
  }, [mode]);

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    const el = readerRef.current;
    if (!el || el.scrollTop > 0) return;
    const touch = e.touches[0];
    setTouchState({
      startY: touch.clientY,
      currentY: touch.clientY,
      active: true,
    });
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    if (!touchState.active) return;
    const touch = e.touches[0];
    const diffY = touch.clientY - touchState.startY;
    if (diffY > 0) {
      setTouchState(prev => ({ ...prev, currentY: touch.clientY }));
      if (e.cancelable) e.preventDefault();
    } else {
      setTouchState(prev => ({ ...prev, active: false }));
    }
  };

  const handleTouchEnd = () => {
    if (!touchState.active) return;
    const diffY = touchState.currentY - touchState.startY;
    setTouchState({ startY: 0, currentY: 0, active: false });

    if (diffY > 120) {
      router.back();
    }
  };

  const dragOffset = touchState.active ? Math.max(0, touchState.currentY - touchState.startY) : 0;

  const renderMedia = (isReader: boolean) => {
    const hasImage = !!article.image_url;
    const hasVideo = !!article.video_url;

    if (!hasImage && !hasVideo) return null;

    if (!isReader) {
      if (hasImage) {
        return (
          <div
            className="feed-media rounded-lg overflow-hidden relative bg-[var(--card-bg)] border border-[var(--border)]"
            data-feed-media="true"
          >
            <Image
              src={article.image_url!}
              alt=""
              fill
              loading="lazy"
              className="object-cover transition-opacity duration-300 group-hover:opacity-95"
              unoptimized
            />
            {hasVideo && (
              <span className="absolute right-3 bottom-3 flex items-center justify-center size-8 rounded-full bg-black/65 text-white backdrop-blur-sm">
                <Play className="size-3.5 fill-current" aria-hidden="true" />
              </span>
            )}
          </div>
        );
      }
      return null;
    }

    return (
      <div className="flex flex-col gap-5 w-full">
        {hasImage && (
          <div className="article-reading-media rounded-lg overflow-hidden relative bg-[var(--card-bg)] border border-[var(--border)]">
            <Image
              src={article.image_url!}
              alt={article.title}
              fill
              priority
              className="object-cover"
              unoptimized
            />
          </div>
        )}
        {hasVideo && (
          <div className="article-reading-media rounded-lg overflow-hidden relative bg-[var(--card-bg)] border border-[var(--border)]">
            <VideoPlayer videoUrl={article.video_url!} title={article.title} />
          </div>
        )}
      </div>
    );
  };

  const renderCopy = (isReader: boolean) => {
    if (!isReader) {
      return (
        <div className="feed-preview">
          <p className="article-continuous-text font-serif leading-relaxed text-[var(--muted)]">
            {article.preview}
          </p>
        </div>
      );
    }

    return (
      <div className="article-continuous-text">
        {paragraphs.map((paragraph, index) => (
          <p key={index}>
            {paragraph}
          </p>
        ))}
      </div>
    );
  };

  if (mode === 'overlay' || mode === 'page') {
    return (
      <article
        ref={mode === 'overlay' ? readerRef : undefined}
        className={`article-reader article-reader-${mode}`}
        data-reader-mode={mode}
        onTouchStart={mode === 'overlay' ? handleTouchStart : undefined}
        onTouchMove={mode === 'overlay' ? handleTouchMove : undefined}
        onTouchEnd={mode === 'overlay' ? handleTouchEnd : undefined}
        style={mode === 'overlay' ? {
          transform: dragOffset > 0 ? `translate3d(0, ${dragOffset}px, 0)` : undefined,
          transition: !touchState.active ? 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
        } : undefined}
      >
        <ArticleFloatingControls
          mode={mode}
          status={fullArticle?.status || 'published'}
        />

        <div className="article-reading-content" data-media={article.mediaMode}>
          <h1 className="clamp-title font-bold text-[var(--foreground)] font-serif leading-tight m-0 p-0">
            {article.title}
          </h1>

          {renderMedia(true)}

          {renderCopy(true)}

          <div className="article-reading-extras">
            {fullArticle && (
              <ArticleVote
                articleId={fullArticle.id}
                initialGoodCount={fullArticle.good_count}
                initialBadCount={fullArticle.bad_count}
                initialVote={visitorVote || null}
                title={article.title}
              />
            )}
            <footer className="mt-16 text-center text-[10px] font-mono text-[var(--muted)]">
              <span>© {new Date().getFullYear()} tlaab.com</span>
            </footer>
          </div>
        </div>
      </article>
    );
  }

  return (
    <Link
      href={articleHref}
      prefetch={false}
      scroll={false}
      data-article-href={articleHref}
      onPointerEnter={() => onArticleIntent?.(articleHref)}
      onFocus={() => onArticleIntent?.(articleHref)}
      className="snap-card feed-card-link group w-full max-w-2xl mx-auto border-b border-[var(--border)] bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]"
      aria-label={`${article.title} — სრულად ნახვა`}
    >
      <article
        className="feed-card-content"
        data-feed-card-content
        data-media={article.mediaMode}
      >
        <h2
          className="clamp-title font-bold text-[var(--foreground)] font-serif leading-tight m-0 p-0"
          data-feed-title
        >
          {article.title}
        </h2>

        {renderMedia(false)}

        {renderCopy(false)}

        <span className="feed-read-more" aria-hidden="true">
          სრულად ნახვა
        </span>
      </article>
    </Link>
  );
}
