'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { sql, logErrorSafely } from '@/lib/db';
import {
  hashPassword,
  verifyPassword,
  clearPending2FaCookie,
  createDbSession,
  clearSessionCookie,
  getSession,
  requireCurrentAuthor,
  secureHash,
  revokeAllSessionsForAuthor,
} from '@/lib/auth';
import { verifySameOrigin } from '@/lib/csrf';
import {
  LoginSchema,
  ArticleSchema,
  AuthorSchema,
} from '@/lib/validation';
import { slugify } from '@/lib/utils';
import { performStudioRedirect } from '@/lib/studio-auth-state';


const WEAK_PASSWORDS = [
  'password123', 'admin123', 'qwerty', '12345678', 'password', 'administrator', 'tlaab123', 'nika1234'
];

function isWeakPassword(password: string): boolean {
  const normalized = password.toLowerCase().trim();
  if (WEAK_PASSWORDS.some(weak => normalized.includes(weak))) return true;
  return false;
}

/**
 * Log security events to DB safely (never logging secrets, raw IPs, or tokens)
 */
async function logSecurityEvent(
  authorId: string | null,
  eventType: string,
  metadata: Record<string, string | number | boolean | null | undefined> = {}
) {
  try {
    const headersList = await headers();
    const rawIp = headersList.get('x-forwarded-for') || headersList.get('x-real-ip') || '127.0.0.1';
    const ip = rawIp.split(',')[0].trim();
    const userAgent = headersList.get('user-agent') || '';

    const ipHash = secureHash(ip);
    const userAgentHash = secureHash(userAgent);

    await sql`
      INSERT INTO admin_security_events (author_id, event_type, metadata, ip_hash, user_agent_hash)
      VALUES (${authorId}, ${eventType}, ${sql.json(metadata)}, ${ipHash}, ${userAgentHash})
    `;
  } catch (err) {
    logErrorSafely('Failed to log security event:', err);
  }
}

/**
 * Computes a secure HMAC hash of client IP and credentials to identify rate limits
 */
function getIdentifierHash(ip: string, usernameOrEmail: string): string {
  return secureHash(`${ip}:${usernameOrEmail.trim().toLowerCase()}`);
}

/**
 * Helper to record failed login/2fa verification attempts
 */
async function recordFailedAttempt(identifierHash: string, attemptRecord: { attempts: number; last_attempt: Date | string } | undefined) {
  if (attemptRecord) {
    await sql`
      UPDATE login_attempts
      SET attempts = attempts + 1, last_attempt = CURRENT_TIMESTAMP
      WHERE identifier_hash = ${identifierHash}
    `;
  } else {
    await sql`
      INSERT INTO login_attempts (identifier_hash, attempts, last_attempt)
      VALUES (${identifierHash}, 1, CURRENT_TIMESTAMP)
      ON CONFLICT (identifier_hash) DO UPDATE
      SET attempts = login_attempts.attempts + 1, last_attempt = CURRENT_TIMESTAMP
    `;
  }
}

/**
 * Helper to enforce lockout limits on authentication actions
 */
async function checkRateLimit(identifierHash: string): Promise<{ locked: boolean; error?: string; record?: { attempts: number; last_attempt: Date | string } }> {
  const [attemptRecord] = await sql`
    SELECT attempts, last_attempt FROM login_attempts
    WHERE identifier_hash = ${identifierHash}
    LIMIT 1
  ` as unknown as [{ attempts: number; last_attempt: Date | string } | undefined];

  if (attemptRecord) {
    const lastAttemptTime = new Date(attemptRecord.last_attempt).getTime();
    
    // Scale penalty lock time based on total failures
    let lockDurationMs = 15 * 60 * 1000; // 15 mins by default
    if (attemptRecord.attempts >= 10) {
      lockDurationMs = 30 * 60 * 1000; // 30 mins for severe failures
    }

    const unlockTime = lastAttemptTime + lockDurationMs;
    const now = Date.now();

    if (attemptRecord.attempts >= 5 && now < unlockTime) {
      const waitMins = Math.ceil((unlockTime - now) / 60000);
      return { 
        locked: true, 
        error: `სისტემა დროებით დაბლოკილია ბევრი არასწორი მცდელობის გამო. გთხოვთ სცადოთ ${waitMins} წუთში.` 
      };
    }
    
    // Auto-reset attempt counter if the block window expired
    if (now >= unlockTime) {
      await sql`
        UPDATE login_attempts
        SET attempts = 0, last_attempt = CURRENT_TIMESTAMP
        WHERE identifier_hash = ${identifierHash}
      `;
      attemptRecord.attempts = 0;
    }
  }

  return { locked: false, record: attemptRecord };
}

/**
 * 1. Admin/Author Login Action (Step 1: Password Verification)
 */
export async function loginAction(prevState: unknown, formData: FormData) {
  await verifySameOrigin();
  const usernameOrEmail = formData.get('usernameOrEmail') as string;
  const password = formData.get('password') as string;

  const result = LoginSchema.safeParse({ usernameOrEmail, password });
  if (!result.success) {
    return { error: 'მონაცემები არასწორია. გთხოვთ, შეავსოთ ყველა ველი.' };
  }

  const headersList = await headers();
  const rawIp = headersList.get('x-forwarded-for') || headersList.get('x-real-ip') || '127.0.0.1';
  const ip = rawIp.split(',')[0].trim();
  const identifierHash = getIdentifierHash(ip, usernameOrEmail);

  try {
    const rateCheck = await checkRateLimit(identifierHash);
    if (rateCheck.locked) {
      return { error: rateCheck.error };
    }

    // Find author by username or email
    const [author] = await sql`
      SELECT id, name, username, email, role, password_hash
      FROM authors
      WHERE username = ${usernameOrEmail.trim()} OR email = ${usernameOrEmail.trim().toLowerCase()}
      LIMIT 1
    `;

    // Prevent user enumeration by running timing comparison regardless of finding user
    if (!author) {
      // Dummy compare to avoid timing analysis
      await verifyPassword('dummy_password_verification_padding', '$2a$12$DUMMYSALTFORVERIFICATIONPADDINGPROT');
      await recordFailedAttempt(identifierHash, rateCheck.record);
      await logSecurityEvent(null, 'failed_login_user_not_found', { query: usernameOrEmail });
      return { error: 'მომხმარებლის სახელი ან პაროლი არასწორია.' };
    }

    // Verify password hash
    const isValid = await verifyPassword(password, author.password_hash);
    if (!isValid) {
      await recordFailedAttempt(identifierHash, rateCheck.record);
      await logSecurityEvent(author.id, 'failed_login_bad_password');
      return { error: 'მომხმარებლის სახელი ან პაროლი არასწორია.' };
    }

    // Success! Clear attempt history for this login fingerprint
    await sql`
      DELETE FROM login_attempts WHERE identifier_hash = ${identifierHash}
    `;

    // Clear any previous/stale auth state before creating exactly one next stage.
    await clearSessionCookie();
    await clearPending2FaCookie();

    await createDbSession(author.id);
    await logSecurityEvent(author.id, 'successful_login');
  } catch (error) {
    logErrorSafely('❌ Login action error:', error);
    return { error: 'ავტორიზაციისას მოხდა სისტემური შეცდომა.' };
  }

  performStudioRedirect('/studio', redirect);
}


/**
 * 5. Logout Action
 */
export async function logoutAction() {
  await verifySameOrigin();
  // Read session before clear to log the event
  const session = await getSession();
  if (session) {
    await logSecurityEvent(session.userId, 'logout');
  }
  await clearSessionCookie();
  await clearPending2FaCookie();
  redirect('/studio/login');
}

/**
 * 6. Save (Create/Update) Article Action
 */
export async function saveArticleAction(
  id: string | null,
  prevState: unknown,
  formData: FormData
) {
  await verifySameOrigin();
  let session;
  try {
    session = await requireCurrentAuthor();
  } catch {
    return { error: 'უნებართვო მოქმედება.' };
  }

  const title = formData.get('title') as string;
  const slugInput = formData.get('slug') as string;
  const excerpt = formData.get('excerpt') as string;
  const body = formData.get('body') as string;
  const image_url = formData.get('image_url') as string;
  const video_url = formData.get('video_url') as string;
  const status = formData.get('status') as 'draft' | 'published';
  const seo_title = formData.get('seo_title') as string;
  const seo_description = formData.get('seo_description') as string;
  const og_image_url = formData.get('og_image_url') as string;
  const sponsored_flag = formData.get('sponsored_flag') === 'true';

  const slug = slugInput.trim() ? slugify(slugInput) : slugify(title);

  const parseResult = ArticleSchema.safeParse({
    title,
    slug,
    excerpt,
    body,
    image_url,
    video_url,
    status,
    seo_title,
    seo_description,
    og_image_url,
    sponsored_flag,
  });

  if (!parseResult.success) {
    const errorMap = parseResult.error.flatten().fieldErrors;
    const firstErrorKey = Object.keys(errorMap)[0];
    const message = (errorMap as Record<string, string[] | undefined>)[firstErrorKey]?.[0] || 'ვალიდაციის შეცდომა';
    return { error: message, fieldErrors: errorMap };
  }

  const data = parseResult.data;

  let video_provider: string | null = null;
  if (data.video_url) {
    const ytMatch = data.video_url.match(/(?:youtube\.com|youtu\.be)/);
    const vimeoMatch = data.video_url.match(/vimeo\.com/);
    if (ytMatch) video_provider = 'youtube';
    else if (vimeoMatch) video_provider = 'vimeo';
  }

  try {
    const [slugCheck] = await sql`
      SELECT id FROM articles
      WHERE slug = ${data.slug} ${id ? sql`AND id != ${id}` : sql``}
      LIMIT 1
    `;

    if (slugCheck) {
      return { error: 'სტატია ამ მისამართით (slug) უკვე არსებობს. გთხოვთ, შეცვალოთ ბმული.' };
    }

    const publishedAt = data.status === 'published' ? new Date() : null;

    if (id) {
      const [existingArticle] = await sql`
        SELECT author_id, status, published_at FROM articles WHERE id = ${id}
      `;

      if (!existingArticle) {
        return { error: 'სტატია ვერ მოიძებნა.' };
      }

      if (session.role !== 'admin' && existingArticle.author_id !== session.userId) {
        return { error: 'თქვენ არ გაქვთ ამ სტატიის რედაქტირების უფლება.' };
      }

      let finalPublishedAt = existingArticle.published_at;
      if (data.status === 'published' && existingArticle.status === 'draft') {
        finalPublishedAt = new Date();
      } else if (data.status === 'draft') {
        finalPublishedAt = null;
      }

      await sql`
        UPDATE articles
        SET title = ${data.title},
            slug = ${data.slug},
            excerpt = ${data.excerpt},
            body = ${data.body},
            image_url = ${data.image_url},
            video_url = ${data.video_url},
            video_provider = ${video_provider},
            status = ${data.status},
            seo_title = ${data.seo_title},
            seo_description = ${data.seo_description},
            og_image_url = ${data.og_image_url},
            sponsored_flag = ${data.sponsored_flag},
            published_at = ${finalPublishedAt},
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ${id}
      `;
      await logSecurityEvent(session.userId, 'article_updated', { id, title: data.title });
    } else {
      const [newArticle] = await sql`
        INSERT INTO articles (
          title, slug, excerpt, body, image_url, video_url, video_provider,
          status, author_id, seo_title, seo_description, og_image_url,
          sponsored_flag, published_at
        ) VALUES (
          ${data.title}, ${data.slug}, ${data.excerpt}, ${data.body},
          ${data.image_url}, ${data.video_url}, ${video_provider},
          ${data.status}, ${session.userId}, ${data.seo_title},
          ${data.seo_description}, ${data.og_image_url}, ${data.sponsored_flag},
          ${publishedAt}
        ) RETURNING id
      `;
      await logSecurityEvent(session.userId, 'article_created', { id: newArticle.id, title: data.title });
    }
  } catch (error) {
    logErrorSafely('❌ Save article error:', error);
    return { error: 'მონაცემთა ბაზაში შენახვისას მოხდა შეცდომა.' };
  }

  revalidatePath('/');
  if (data.slug) {
    revalidatePath(`/article/${data.slug}`);
  }
  
  redirect('/studio');
}

/**
 * 7. Delete Article Action
 */
export async function deleteArticleAction(id: string) {
  await verifySameOrigin();
  const session = await requireCurrentAuthor();

  try {
    const [article] = await sql`
      SELECT author_id, slug, title FROM articles WHERE id = ${id}
    `;

    if (!article) {
      throw new Error('სტატია ვერ მოიძებნა.');
    }

    if (session.role !== 'admin' && article.author_id !== session.userId) {
      throw new Error('თქვენ არ გაქვთ ამ სტატიის წაშლის უფლება.');
    }

    await sql`
      DELETE FROM articles WHERE id = ${id}
    `;

    await logSecurityEvent(session.userId, 'article_deleted', { id, title: article.title });

    revalidatePath('/');
    revalidatePath(`/article/${article.slug}`);
  } catch (error) {
    logErrorSafely('❌ Delete article error:', error);
    throw error;
  }
}

/**
 * 8. Save Author Action (Admin Only)
 */
export async function saveAuthorAction(
  id: string | null,
  prevState: unknown,
  formData: FormData
) {
  await verifySameOrigin();
  const session = await requireCurrentAuthor();
  if (session.role !== 'admin') {
    return { error: 'უნებართვო მოქმედება. წვდომა ნებადართულია მხოლოდ ადმინისტრატორისთვის.' };
  }

  const name = formData.get('name') as string;
  const username = formData.get('username') as string;
  const email = formData.get('email') as string;
  const role = formData.get('role') as 'admin' | 'author';
  const password = formData.get('password') as string;

  const result = AuthorSchema.safeParse({ name, username, email, role, password });
  if (!result.success) {
    const errorMap = result.error.flatten().fieldErrors;
    const firstErrorKey = Object.keys(errorMap)[0];
    return { error: (errorMap as Record<string, string[] | undefined>)[firstErrorKey]?.[0] || 'ვალიდაციის შეცდომა' };
  }

  const data = result.data;

  // Strong password complexity validation on changes
  if (data.password) {
    if (data.password.length < 14) {
      return { error: 'პაროლი უნდა შედგებოდეს მინიმუმ 14 სიმბოლოსგან.' };
    }
    if (data.password.length > 128) {
      return { error: 'პაროლის მაქსიმალური სიგრძეა 128 სიმბოლო.' };
    }
    if (isWeakPassword(data.password)) {
      return { error: 'არჩეული პაროლი ზედმეტად მარტივია (მაგ. qwerty, password123). გთხოვთ, შეარჩიოთ უფრო რთული პაროლი.' };
    }
  }

  try {
    const [existing] = await sql`
      SELECT id FROM authors
      WHERE (username = ${data.username} OR email = ${data.email})
      ${id ? sql`AND id != ${id}` : sql``}
      LIMIT 1
    `;

    if (existing) {
      return { error: 'ავტორი ამ სახელით ან ელფოსტით უკვე არსებობს.' };
    }

    if (id) {
      // Edit mode
      if (data.password) {
        const hashedPassword = await hashPassword(data.password);
        await sql`
          UPDATE authors
          SET name = ${data.name},
              username = ${data.username},
              email = ${data.email},
              role = ${data.role},
              password_hash = ${hashedPassword},
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id}
        `;
        // Enforce invalidation of old sessions
        await revokeAllSessionsForAuthor(id);
        await logSecurityEvent(session.userId, 'author_password_changed', { targetAuthorId: id });
      } else {
        await sql`
          UPDATE authors
          SET name = ${data.name},
              username = ${data.username},
              email = ${data.email},
              role = ${data.role},
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id}
        `;
        await logSecurityEvent(session.userId, 'author_updated', { targetAuthorId: id });
      }
    } else {
      // Create mode
      if (!data.password) {
        return { error: 'ახალი ავტორისთვის პაროლი სავალდებულოა.' };
      }
      const hashedPassword = await hashPassword(data.password);
      const [newAuthor] = await sql`
        INSERT INTO authors (name, username, email, role, password_hash)
        VALUES (${data.name}, ${data.username}, ${data.email}, ${data.role}, ${hashedPassword})
        RETURNING id
      `;
      await logSecurityEvent(session.userId, 'author_created', { targetAuthorId: newAuthor.id });
    }
  } catch (error) {
    logErrorSafely('❌ Save author error:', error);
    return { error: 'მონაცემთა ბაზაში ავტორის შენახვისას მოხდა შეცდომა.' };
  }

  revalidatePath('/studio/authors');
  redirect('/studio/authors');
}

/**
 * 9. Delete Author Action (Admin Only)
 */
export async function deleteAuthorAction(id: string) {
  await verifySameOrigin();
  const session = await requireCurrentAuthor();
  if (session.role !== 'admin') {
    throw new Error('უნებართვო მოქმედება.');
  }

  if (session.userId === id) {
    throw new Error('საკუთარი თავის წაშლა შეუძლებელია.');
  }

  try {
    // Revoke all sessions before deleting author record
    await revokeAllSessionsForAuthor(id);

    await sql`
      DELETE FROM authors WHERE id = ${id}
    `;
    await logSecurityEvent(session.userId, 'author_deleted', { targetAuthorId: id });
    revalidatePath('/studio/authors');
  } catch (error) {
    logErrorSafely('❌ Delete author error:', error);
    throw error;
  }
}
