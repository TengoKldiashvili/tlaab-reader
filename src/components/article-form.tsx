'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { ArrowLeft, Upload, Loader } from 'lucide-react';
import { saveArticleAction } from '@/app/studio/actions';
import { slugify } from '@/lib/utils';
import { compressArticleImage } from '@/lib/image-compression';

interface ArticleData {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  image_url: string | null;
  video_url: string | null;
  status: 'draft' | 'published';
  seo_title: string | null;
  seo_description: string | null;
  og_image_url: string | null;
  sponsored_flag: boolean;
}

interface ArticleFormProps {
  article?: ArticleData; // undefined in create mode
}

export default function ArticleForm({ article }: ArticleFormProps) {
  const isEditMode = !!article?.id;
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Form fields state
  const [title, setTitle] = useState(article?.title || '');
  const [slug, setSlug] = useState(article?.slug || '');
  const [imageUrl, setImageUrl] = useState(article?.image_url || '');
  const [ogImageUrl, setOgImageUrl] = useState(article?.og_image_url || '');
  const [uploading, setUploading] = useState(false);

  // Auto-generate slug from title
  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setTitle(val);
    if (!isEditMode) {
      setSlug(slugify(val));
    }
  };

  // Image Upload helper
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, targetField: 'image_url' | 'og_image_url') => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setErrorMsg(null);

    try {
      const compressedFile = await compressArticleImage(file);
      const formData = new FormData();
      formData.append('file', compressedFile);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ატვირთვა ჩაიშალა');
      }

      if (targetField === 'image_url') {
        setImageUrl(data.url);
      } else {
        setOgImageUrl(data.url);
      }
    } catch (err) {
      const errorObj = err as Error;
      setErrorMsg(errorObj.message || 'სურათის ატვირთვა ჩაიშალა');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);

    const formData = new FormData(event.currentTarget);
    // Explicitly append client-managed fields
    formData.set('slug', slug);
    formData.set('image_url', imageUrl);
    formData.set('og_image_url', ogImageUrl);

    startTransition(async () => {
      const response = await saveArticleAction(article?.id || null, null, formData);
      if (response && response.error) {
        setErrorMsg(response.error);
      }
    });
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      
      {/* Head section */}
      <div className="flex items-center gap-4">
        <Link
          href="/studio"
          className="p-2 text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors border border-neutral-200 dark:border-neutral-800 rounded-full"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold font-serif text-neutral-900 dark:text-neutral-50">
            {isEditMode ? 'სტატიის რედაქტირება' : 'ახალი სტატიის დაწერა'}
          </h1>
          <p className="text-xs font-mono text-neutral-400 dark:text-neutral-500">
            {isEditMode ? `რედაქტირება: /${article?.slug}` : 'დაწერეთ ახალი სტატია'}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="text-xs font-mono text-red-500 bg-red-50 dark:bg-red-950/20 py-2.5 px-4 rounded border border-red-100 dark:border-red-950/40">
          {errorMsg}
        </div>
      )}

      {/* Main Form */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Area (Content - 2 Cols) */}
        <div className="lg:col-span-2 space-y-6 bg-white dark:bg-[#121212] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-sm">
          
          {/* Title */}
          <div>
            <label className="block text-xs font-mono text-neutral-400 dark:text-neutral-500 mb-1.5 uppercase tracking-wider">
              სტატიის სათაური
            </label>
            <input
              type="text"
              name="title"
              value={title}
              onChange={handleTitleChange}
              required
              disabled={isPending}
              className="w-full text-sm px-4 py-2.5 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-neutral-500 transition-colors"
              placeholder="მაგ: დიზაინის მინიმალიზმი"
            />
          </div>

          {/* Slug */}
          <div>
            <label className="block text-xs font-mono text-neutral-400 dark:text-neutral-500 mb-1.5 uppercase tracking-wider">
              მუდმივი ბმული (Slug)
            </label>
            <input
              type="text"
              name="slug"
              value={slug}
              onChange={(e) => setSlug(slugify(e.target.value))}
              required
              disabled={isPending}
              className="w-full text-xs font-mono px-4 py-2.5 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-neutral-500 transition-colors"
              placeholder="dizainis-minimalizmi"
            />
          </div>

          {/* Excerpt */}
          <div>
            <label className="block text-xs font-mono text-neutral-400 dark:text-neutral-500 mb-1.5 uppercase tracking-wider">
              მოკლე აღწერა (Feed Preview)
            </label>
            <textarea
              name="excerpt"
              defaultValue={article?.excerpt || ''}
              required
              disabled={isPending}
              rows={3}
              maxLength={1000}
              className="w-full text-sm px-4 py-2.5 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-neutral-500 transition-colors"
              placeholder="ეს მოკლე აღწერა გამოჩნდება სტატიების ლენტაში..."
            />
          </div>

          {/* Body Content */}
          <div>
            <label className="block text-xs font-mono text-neutral-400 dark:text-neutral-500 mb-1.5 uppercase tracking-wider">
              სტატიის სრული ტექსტი
            </label>
            <div className="text-[10px] text-neutral-400 font-mono mb-1.5">
              გამოიყენეთ ორმაგი Enter ახალი პარაგრაფის დასაწყებად.
            </div>
            <textarea
              name="body"
              defaultValue={article?.body || ''}
              required
              disabled={isPending}
              rows={14}
              className="w-full text-sm font-serif px-4 py-3 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-neutral-500 transition-colors"
              placeholder="დაწერეთ სტატია აქ..."
            />
          </div>
        </div>

        {/* Right Area (Settings / SEO / Publishing - 1 Col) */}
        <div className="space-y-6">
          
          {/* Action box */}
          <div className="bg-white dark:bg-[#121212] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-sm space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-500">
              გამოქვეყნება
            </h3>

            <div>
              <label className="block text-xs font-mono text-neutral-400 dark:text-neutral-500 mb-1.5 uppercase tracking-wider">
                სტატუსი
              </label>
              <select
                name="status"
                defaultValue={article?.status || 'draft'}
                disabled={isPending}
                className="w-full text-sm px-4 py-2.5 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none"
              >
                <option value="draft">დრაფტი (Draft)</option>
                <option value="published">გამოქვეყნებული (Published)</option>
              </select>
            </div>

            {/* Sponsored Flag */}
            <div className="flex items-center justify-between border-t border-neutral-100 dark:border-neutral-900 pt-4">
              <label className="text-xs font-mono text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                სპონსორებული
              </label>
              <input
                type="checkbox"
                name="sponsored_flag"
                value="true"
                defaultChecked={article?.sponsored_flag}
                disabled={isPending}
                className="w-4 h-4 accent-black dark:accent-white"
              />
            </div>

            <button
              type="submit"
              disabled={isPending || uploading}
              className="w-full font-mono text-xs font-bold uppercase tracking-widest text-center py-3 px-4 rounded bg-neutral-950 text-white dark:bg-white dark:text-black transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer mt-4"
            >
              {isPending ? 'ინახება...' : 'შენახვა'}
            </button>
          </div>

          {/* Media box */}
          <div className="bg-white dark:bg-[#121212] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-sm space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-500">
              მედია ბმულები
            </h3>

            {/* Main Image URL */}
            <div>
              <label className="block text-xs font-mono text-neutral-400 dark:text-neutral-500 mb-1.5 uppercase tracking-wider">
                სურათის URL
              </label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  name="image_url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  disabled={isPending}
                  className="w-full text-xs px-3 py-2 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none"
                  placeholder="https://example.com/image.jpg"
                />
                <label className="flex items-center justify-center p-2 rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors">
                  {uploading ? <Loader className="w-4 h-4 animate-spin text-neutral-400" /> : <Upload className="w-4 h-4 text-neutral-400" />}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading || isPending}
                    onChange={(e) => handleImageUpload(e, 'image_url')}
                    className="hidden"
                  />
                </label>
              </div>
              {imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt="სურათის წინასწარი ნახვა"
                  className="w-full h-24 object-cover rounded border border-neutral-100 dark:border-neutral-900"
                />
              )}
            </div>

            {/* Video URL */}
            <div>
              <label className="block text-xs font-mono text-neutral-400 dark:text-neutral-500 mb-1.5 uppercase tracking-wider">
                ვიდეოს ჩასაშენებელი ბმული (YouTube/Vimeo)
              </label>
              <input
                type="text"
                name="video_url"
                defaultValue={article?.video_url || ''}
                disabled={isPending}
                className="w-full text-xs px-3 py-2.5 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-neutral-500 transition-colors"
                placeholder="https://www.youtube.com/watch?v=..."
              />
            </div>
          </div>

          {/* SEO box */}
          <div className="bg-white dark:bg-[#121212] border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-sm space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-500">
              SEO პარამეტრები (საძიებო სისტემებისთვის)
            </h3>

            {/* SEO Title */}
            <div>
              <label className="block text-xs font-mono text-neutral-400 dark:text-neutral-500 mb-1.5 uppercase tracking-wider">
                SEO სათაური
              </label>
              <input
                type="text"
                name="seo_title"
                defaultValue={article?.seo_title || ''}
                disabled={isPending}
                className="w-full text-xs px-3 py-2.5 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none"
                placeholder="ნაგულისხმევია სათაური"
              />
            </div>

            {/* SEO Description */}
            <div>
              <label className="block text-xs font-mono text-neutral-400 dark:text-neutral-500 mb-1.5 uppercase tracking-wider">
                SEO აღწერა
              </label>
              <textarea
                name="seo_description"
                defaultValue={article?.seo_description || ''}
                disabled={isPending}
                rows={3}
                className="w-full text-xs px-3 py-2 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none"
                placeholder="ნაგულისხმევია მოკლე აღწერა"
              />
            </div>

            {/* OG Image URL */}
            <div>
              <label className="block text-xs font-mono text-neutral-400 dark:text-neutral-500 mb-1.5 uppercase tracking-wider">
                Open Graph სურათი (სოციალური ქსელებისთვის)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  name="og_image_url"
                  value={ogImageUrl}
                  onChange={(e) => setOgImageUrl(e.target.value)}
                  disabled={isPending}
                  className="w-full text-xs px-3 py-2 rounded bg-neutral-50 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none"
                  placeholder="ნაგულისხმევია მთავარი სურათი"
                />
                <label className="flex items-center justify-center p-2 rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 cursor-pointer hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors">
                  {uploading ? <Loader className="w-4 h-4 animate-spin text-neutral-400" /> : <Upload className="w-4 h-4 text-neutral-400" />}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading || isPending}
                    onChange={(e) => handleImageUpload(e, 'og_image_url')}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

        </div>
      </form>
    </div>
  );
}
