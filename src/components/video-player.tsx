'use client';

import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { getEmbedUrl } from '@/lib/utils';

interface VideoPlayerProps {
  videoUrl: string;
  title: string;
}

export default function VideoPlayer({ videoUrl, title }: VideoPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const embedUrl = getEmbedUrl(videoUrl);

  if (!embedUrl) return null;

  if (isPlaying) {
    return (
      <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-black shadow-sm">
        <iframe
          src={`${embedUrl}?autoplay=1`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="absolute top-0 left-0 w-full h-full border-0"
        ></iframe>
      </div>
    );
  }

  return (
    <div
      onClick={() => setIsPlaying(true)}
      className="relative w-full aspect-video rounded-lg overflow-hidden bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex flex-col justify-center items-center cursor-pointer group transition-all duration-300 hover:border-neutral-400 dark:hover:border-neutral-600 shadow-sm"
    >
      {/* Visual Indicator */}
      <div className="p-4 rounded-full bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 shadow-md group-hover:scale-105 transition-transform duration-300">
        <Play className="w-6 h-6 fill-current" />
      </div>
      
      <span className="mt-3 text-xs font-mono text-neutral-400 dark:text-neutral-500 uppercase tracking-wider group-hover:text-neutral-600 dark:group-hover:text-neutral-300 transition-colors">
        ვიდეოს ჩართვა
      </span>
    </div>
  );
}
