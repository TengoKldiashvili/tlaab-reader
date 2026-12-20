import crypto from 'crypto';
import { validateAndParseVideo } from './validation';

/**
 * Transliterates Georgian characters to English and slugifies the text.
 * Fits perfectly for creating clean URLs.
 */
export function slugify(text: string): string {
  const georgianToLatin: { [key: string]: string } = {
    ა: 'a',
    ბ: 'b',
    გ: 'g',
    დ: 'd',
    ე: 'e',
    ვ: 'v',
    ზ: 'z',
    თ: 't',
    ი: 'i',
    კ: 'k',
    ლ: 'l',
    მ: 'm',
    ნ: 'n',
    ო: 'o',
    პ: 'p',
    ჟ: 'zh',
    რ: 'r',
    ს: 's',
    ტ: 't',
    უ: 'u',
    ფ: 'f',
    ქ: 'q',
    ღ: 'gh',
    ყ: 'q',
    შ: 'sh',
    ჩ: 'ch',
    ც: 'ts',
    ძ: 'dz',
    წ: 'ts',
    ჭ: 'ch',
    ხ: 'kh',
    ჯ: 'j',
    ჰ: 'h',
  };

  const lowercased = text.toLowerCase();
  let result = '';

  for (let i = 0; i < lowercased.length; i++) {
    const char = lowercased[i];
    result += georgianToLatin[char] !== undefined ? georgianToLatin[char] : char;
  }

  return result
    .replace(/[^a-z0-9\s-]/g, '') // Remove symbols
    .trim()
    .replace(/\s+/g, '-') // Convert spaces to dashes
    .replace(/-+/g, '-'); // Collapse multiple dashes
}

/**
 * Hashes a visitor_id (UUID) with the server's session secret to generate an anonymous voter signature.
 * Prevents identification or listing of raw IPs/identities.
 */
export function hashVisitorId(visitorId: string): string {
  const secret = process.env.SESSION_SECRET || 'default-fallback-session-secret-string-at-least-32-characters';
  return crypto.createHmac('sha256', secret).update(visitorId).digest('hex');
}

/**
 * Returns a secure iframe embed URL for a given YouTube/Vimeo video link.
 */
export function getEmbedUrl(videoUrl: string | null | undefined): string | null {
  const result = validateAndParseVideo(videoUrl);
  if (!result.valid || !result.data) return null;
  const { provider, videoId } = result.data;
  if (provider === 'youtube') {
    return `https://www.youtube.com/embed/${videoId}`;
  } else if (provider === 'vimeo') {
    return `https://player.vimeo.com/video/${videoId}`;
  }
  return null;
}

/**
 * Formats a JS Date object into a readable Georgian format.
 */
export function formatDateGeorgian(dateStr: Date | string | null): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const months = [
    'იანვარი',
    'თებერვალი',
    'მარტი',
    'აპრილი',
    'მაისი',
    'ივნისი',
    'ივლისი',
    'აგვისტო',
    'სექტემბერი',
    'ოქტომბერი',
    'ნოემბერი',
    'დეკემბერი',
  ];
  return `${date.getUTCDate()} ${months[date.getUTCMonth()]}, ${date.getUTCFullYear()}`;
}
