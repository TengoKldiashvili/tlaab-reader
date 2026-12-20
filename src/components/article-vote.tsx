'use client';

import React, { useState, useEffect } from 'react';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import ShareButton from '@/components/share-button';

interface ArticleVoteProps {
  articleId: string;
  initialGoodCount: number;
  initialBadCount: number;
  initialVote: 'good' | 'bad' | null;
  title: string;
}

export default function ArticleVote({
  articleId,
  initialGoodCount,
  initialBadCount,
  initialVote,
  title,
}: ArticleVoteProps) {
  const [vote, setVote] = useState<'good' | 'bad' | null>(initialVote);
  const [goodCount, setGoodCount] = useState(initialGoodCount);
  const [badCount, setBadCount] = useState(initialBadCount);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const fetchVote = async () => {
      try {
        const res = await fetch(`/api/vote?articleId=${articleId}`);
        if (!res.ok) return;
        const data = await res.json();
        if (active && data.userVote) {
          setVote(data.userVote);
        }
      } catch {
        // Fail silently
      }
    };
    fetchVote();
    return () => {
      active = false;
    };
  }, [articleId]);

  const handleVote = async (type: 'good' | 'bad') => {
    if (loading) return;
    setLoading(true);
    setErrorMsg(null);

    const previousVote = vote;
    const previousGoodCount = goodCount;
    const previousBadCount = badCount;

    let newVote: 'good' | 'bad' | null = type;
    let newGoodCount = goodCount;
    let newBadCount = badCount;

    if (previousVote === type) {
      newVote = null;
      if (type === 'good') newGoodCount = Math.max(0, goodCount - 1);
      if (type === 'bad') newBadCount = Math.max(0, badCount - 1);
    } else {
      if (type === 'good') {
        newGoodCount = goodCount + 1;
        if (previousVote === 'bad') newBadCount = Math.max(0, badCount - 1);
      } else {
        newBadCount = badCount + 1;
        if (previousVote === 'good') newGoodCount = Math.max(0, goodCount - 1);
      }
    }

    setVote(newVote);
    setGoodCount(newGoodCount);
    setBadCount(newBadCount);

    try {
      const res = await fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleId, voteType: type }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'ხმის მიცემა ჩაიშალა');
      }

      setVote(data.userVote);
      setGoodCount(data.goodCount);
      setBadCount(data.badCount);
    } catch (error) {
      const errorObj = error as Error;
      setVote(previousVote);
      setGoodCount(previousGoodCount);
      setBadCount(previousBadCount);
      setErrorMsg(errorObj.message || 'ხმის მიცემა ჩაიშალა');
      setTimeout(() => setErrorMsg(null), 3000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full flex flex-col items-center py-8 border-t border-b border-[var(--border)] my-12 space-y-4">
      <span className="text-xs font-mono text-[var(--muted)] uppercase tracking-widest">
        შეაფასეთ სტატია
      </span>

      {errorMsg && (
        <div className="text-xs font-mono text-red-500 bg-red-50/50 dark:bg-red-950/20 py-1 px-3 rounded border border-red-100/50 dark:border-red-950/30 animate-pulse">
          {errorMsg}
        </div>
      )}

      <div className="flex items-center gap-5">
        <button
          onClick={() => handleVote('good')}
          disabled={loading}
          className={`flex items-center gap-2 px-5 py-2 rounded-full border text-xs font-mono transition-all duration-200 active:scale-90 hover:scale-105 cursor-pointer ${
            vote === 'good'
              ? 'bg-[var(--foreground)] text-[var(--background)] border-[var(--foreground)] shadow-sm'
              : 'bg-transparent text-[var(--muted)] border-[var(--border)] hover:border-[var(--foreground)] hover:text-[var(--foreground)]'
          }`}
          aria-label="Good Vote"
        >
          <ThumbsUp className="size-3.5" fill={vote === 'good' ? 'currentColor' : 'none'} />
          <span className="font-semibold">{goodCount}</span>
        </button>

        <button
          onClick={() => handleVote('bad')}
          disabled={loading}
          className={`flex items-center gap-2 px-5 py-2 rounded-full border text-xs font-mono transition-all duration-200 active:scale-90 hover:scale-105 cursor-pointer ${
            vote === 'bad'
              ? 'bg-[var(--foreground)] text-[var(--background)] border-[var(--foreground)] shadow-sm'
              : 'bg-transparent text-[var(--muted)] border-[var(--border)] hover:border-[var(--foreground)] hover:text-[var(--foreground)]'
          }`}
          aria-label="Bad Vote"
        >
          <ThumbsDown className="size-3.5" fill={vote === 'bad' ? 'currentColor' : 'none'} />
          <span className="font-semibold">{badCount}</span>
        </button>

        <div className="h-4 w-px bg-[var(--border)] mx-1" />

        <div className="flex items-center justify-center border border-[var(--border)] rounded-full px-4 py-2 hover:border-[var(--foreground)] transition-colors">
          <ShareButton title={title} />
        </div>
      </div>
    </div>
  );
}
