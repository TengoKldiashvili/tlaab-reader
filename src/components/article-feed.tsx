'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import FeedCard from '@/components/feed-card';
import { FEED_PAGE_SIZE, FeedArticle } from '@/lib/feed';

interface ArticleFeedProps {
  initialArticles: FeedArticle[];
  initialCursor: string | null;
}

interface FeedResponse {
  articles: FeedArticle[];
  nextCursor: string | null;
}

export default function ArticleFeed({ initialArticles, initialCursor }: ArticleFeedProps) {
  const router = useRouter();
  const [articles, setArticles] = useState(initialArticles);
  const [nextCursor, setNextCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const requestInFlight = useRef(false);
  const prefetchedRoutes = useRef(new Set<string>());
  const idlePrefetchHandles = useRef(new Set<number>());
  const timeoutPrefetchHandles = useRef(new Set<number>());

  const prefetchArticleImmediate = useCallback((href: string) => {
    if (prefetchedRoutes.current.has(href)) return;
    prefetchedRoutes.current.add(href);
    router.prefetch(href);
  }, [router]);

  const prefetchArticleLazy = useCallback((href: string) => {
    if (prefetchedRoutes.current.has(href)) return;
    prefetchedRoutes.current.add(href);

    const requestIdle = window.requestIdleCallback as
      | ((callback: IdleRequestCallback, options?: IdleRequestOptions) => number)
      | undefined;

    if (requestIdle) {
      let handle = 0;
      handle = requestIdle(() => {
        idlePrefetchHandles.current.delete(handle);
        router.prefetch(href);
      }, { timeout: 900 });
      idlePrefetchHandles.current.add(handle);
      return;
    }

    let timeoutHandle = 0;
    const run = () => {
      timeoutPrefetchHandles.current.delete(timeoutHandle);
      router.prefetch(href);
    };

    timeoutHandle = window.setTimeout(run, 120);
    timeoutPrefetchHandles.current.add(timeoutHandle);
  }, [router]);

  useEffect(() => {
    const idleHandles = idlePrefetchHandles.current;
    const timeoutHandles = timeoutPrefetchHandles.current;

    return () => {
      idleHandles.forEach((handle) => window.cancelIdleCallback(handle));
      timeoutHandles.forEach((handle) => window.clearTimeout(handle));
      idleHandles.clear();
      timeoutHandles.clear();
    };
  }, []);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const href = (entry.target as HTMLAnchorElement).dataset.articleHref;
          if (!href || prefetchedRoutes.current.has(href)) continue;

          prefetchArticleLazy(href);
          observer.unobserve(entry.target);
        }
      },
      {
        root,
        rootMargin: '45% 0px',
        threshold: 0.01,
      }
    );

    const links = root.querySelectorAll<HTMLAnchorElement>('a[data-article-href]');
    links.forEach((link) => {
      const href = link.dataset.articleHref;
      if (href && !prefetchedRoutes.current.has(href)) observer.observe(link);
    });

    return () => observer.disconnect();
  }, [articles, prefetchArticleLazy]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || requestInFlight.current) return;

    requestInFlight.current = true;
    setLoading(true);

    try {
      const params = new URLSearchParams({
        cursor: nextCursor,
        limit: String(FEED_PAGE_SIZE),
      });
      const response = await fetch(`/api/feed?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error('Feed request failed');

      const data = (await response.json()) as FeedResponse;
      setArticles((current) => {
        const knownIds = new Set(current.map((article) => article.id));
        const uniqueArticles = data.articles.filter((article) => !knownIds.has(article.id));
        return [...current, ...uniqueArticles];
      });
      setNextCursor(data.nextCursor);
    } catch (error) {
      console.error('❌ More articles could not be loaded:', error);
    } finally {
      requestInFlight.current = false;
      setLoading(false);
    }
  }, [nextCursor]);

  useEffect(() => {
    const root = containerRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel || !nextCursor) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void loadMore();
      },
      {
        root,
        rootMargin: '300% 0px',
        threshold: 0,
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [articles.length, loadMore, nextCursor]);

  return (
    <div ref={containerRef} className="snap-y-container w-full h-full">
      {articles.map((article) => (
        <FeedCard
          key={article.id}
          article={article}
          onArticleIntent={prefetchArticleImmediate}
        />
      ))}
      <div ref={sentinelRef} className="feed-loader" aria-hidden={!loading}>
        {loading ? <span>იტვირთება…</span> : null}
      </div>
    </div>
  );
}
