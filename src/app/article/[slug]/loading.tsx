'use client';

export default function ArticleLoading() {
  return (
    <article
      className="article-loading min-h-screen bg-[var(--background)] text-[var(--foreground)] pt-24 pb-20 px-6"
      aria-label="სტატია იტვირთება"
      aria-busy="true"
    >
      <div className="max-w-[65ch] mx-auto flex flex-col gap-6">
        <header className="space-y-3" aria-hidden="true">
          <div className="article-skeleton-piece h-9 sm:h-11 w-[92%] rounded-md" />
          <div className="article-skeleton-piece h-9 sm:h-11 w-[72%] rounded-md" />
        </header>

        <div className="article-skeleton-piece aspect-video w-full max-h-[380px] rounded-xl" aria-hidden="true" />

        <div className="space-y-7" aria-hidden="true">
          <div className="space-y-3">
            <div className="article-skeleton-piece h-4 w-full rounded" />
            <div className="article-skeleton-piece h-4 w-[96%] rounded" />
            <div className="article-skeleton-piece h-4 w-[84%] rounded" />
          </div>
          <div className="space-y-3">
            <div className="article-skeleton-piece h-4 w-[98%] rounded" />
            <div className="article-skeleton-piece h-4 w-[91%] rounded" />
            <div className="article-skeleton-piece h-4 w-[68%] rounded" />
          </div>
        </div>
      </div>
    </article>
  );
}
