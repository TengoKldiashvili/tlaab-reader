'use client';

import { useState } from 'react';
import { Check, Share2 } from 'lucide-react';

interface ShareButtonProps {
  title: string;
}

export default function ShareButton({ title }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = url;
        textArea.setAttribute('readonly', '');
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.select();
        const copiedSuccessfully = document.execCommand('copy');
        textArea.remove();
        if (!copiedSuccessfully) throw new Error('Copy failed');
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      className="group flex items-center gap-2 text-xs font-mono text-[var(--muted)] hover:text-[var(--foreground)] transition-all duration-200 active:scale-95 hover:scale-[1.03]"
      aria-label={copied ? 'სტატიის ბმული დაკოპირდა' : 'სტატიის გაზიარება'}
    >
      {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Share2 className="size-3.5" aria-hidden="true" />}
      <span>{copied ? 'დაკოპირდა' : 'გაზიარება'}</span>
    </button>
  );
}
