import { z } from 'zod';

// Username / email login schema
export const LoginSchema = z.object({
  usernameOrEmail: z.string().trim().min(1, 'მომხმარებლის სახელი ან ელფოსტა სავალდებულოა'),
  password: z.string().min(1, 'პაროლი სავალდებულოა'),
});

// Author creation and management schema (admin only)
export const AuthorSchema = z.object({
  name: z.string().trim().min(2, 'სახელი უნდა შედგებოდეს მინიმუმ 2 სიმბოლოსგან'),
  username: z
    .string()
    .trim()
    .min(3, 'მომხმარებლის სახელი უნდა შედგებოდეს მინიმუმ 3 სიმბოლოსგან')
    .regex(/^[a-zA-Z0-9_]+$/, 'მომხმარებლის სახელი უნდა შეიცავდეს მხოლოდ ლათინურ ასოებს, ციფრებსა და ქვედა ტირეს (_)'),
  email: z.string().trim().email('ელფოსტის ფორმატი არასწორია'),
  role: z.enum(['admin', 'author']),
  password: z.string().min(14, 'პაროლი უნდა შედგებოდეს მინიმუმ 14 სიმბოლოსგან').or(z.literal('')), // empty means keep existing on edit
});

// Video validation utility
export function validateAndParseVideo(url: string | null | undefined) {
  if (!url || url.trim() === '') {
    return { valid: true, data: null };
  }

  const trimmed = url.trim();

  // YouTube Patterns
  // https://www.youtube.com/watch?v=dQw4w9WgXcQ
  // https://youtu.be/dQw4w9WgXcQ
  // https://www.youtube.com/embed/dQw4w9WgXcQ
  const youtubeRegex = /^(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})(?:[&?].*)?$/;
  const ytMatch = trimmed.match(youtubeRegex);
  if (ytMatch) {
    return {
      valid: true,
      data: {
        provider: 'youtube',
        videoId: ytMatch[1],
        videoUrl: trimmed,
      },
    };
  }

  // Vimeo Patterns
  // https://vimeo.com/839038080
  // https://player.vimeo.com/video/839038080
  const vimeoRegex = /^(?:https?:\/\/)?(?:www\.)?(?:vimeo\.com\/|player\.vimeo\.com\/video\/)(\d+)(?:\?.*)?$/;
  const vimeoMatch = trimmed.match(vimeoRegex);
  if (vimeoMatch) {
    return {
      valid: true,
      data: {
        provider: 'vimeo',
        videoId: vimeoMatch[1],
        videoUrl: trimmed,
      },
    };
  }

  return { valid: false, data: null };
}

// Custom Zod schema validation for URLs to be either valid or null/empty
const nullableUrlSchema = z
  .string()
  .trim()
  .transform((val) => (val === '' ? null : val))
  .nullable()
  .refine((val) => val === null || val.startsWith('http://') || val.startsWith('https://') || val.startsWith('/'), {
    message: 'URL-ის ფორმატი არასწორია. იგი უნდა იწყებოდეს http://, https:// ან / სიმბოლოებით',
  });

// Article input schema
export const ArticleSchema = z
  .object({
    title: z.string().trim().min(1, 'სათაური სავალდებულოა').max(255, 'სათაური არ უნდა აღემატებოდეს 255 სიმბოლოს'),
    slug: z
      .string()
      .trim()
      .min(1, 'ბმული (slug) სავალდებულოა')
      .max(255)
      .regex(/^[a-z0-9-]+$/, 'ბმული (slug) უნდა შეიცავდეს მხოლოდ პატარა ლათინურ ასოებს, ციფრებსა და ტირეებს'),
    excerpt: z.string().trim().min(1, 'მოკლე აღწერა სავალდებულოა').max(1000, 'მოკლე აღწერა არ უნდა აღემატებოდეს 1000 სიმბოლოს'),
    body: z.string().min(1, 'სტატიის ტექსტი სავალდებულოა'),
    image_url: nullableUrlSchema,
    video_url: z
      .string()
      .trim()
      .transform((val) => (val === '' ? null : val))
      .nullable(),
    status: z.enum(['draft', 'published']),
    seo_title: z
      .string()
      .trim()
      .max(255, 'SEO სათაური არ უნდა აღემატებოდეს 255 სიმბოლოს')
      .transform((val) => (val === '' ? null : val))
      .nullable(),
    seo_description: z
      .string()
      .trim()
      .max(1000, 'SEO აღწერა არ უნდა აღემატებოდეს 1000 სიმბოლოს')
      .transform((val) => (val === '' ? null : val))
      .nullable(),
    og_image_url: nullableUrlSchema,
    sponsored_flag: z.boolean().default(false),
  })
  .refine(
    (data) => {
      if (data.video_url) {
        const { valid } = validateAndParseVideo(data.video_url);
        return valid;
      }
      return true;
    },
    {
      message: 'ვიდეოს ბმული არასწორია. მხარდაჭერილია მხოლოდ YouTube ან Vimeo ბმულები.',
      path: ['video_url'],
    }
  );
