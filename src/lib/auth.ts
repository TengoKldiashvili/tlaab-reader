import bcrypt from 'bcryptjs';
import * as jose from 'jose';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import crypto from 'crypto';
import { sql } from './db';
import { getSecretString } from './env';

const SESSION_COOKIE_NAME = 'tlaab_session';
const PENDING_2FA_COOKIE_NAME = 'tlaab_pending_2fa';

/**
 * Returns the JWT secret signature key as a Uint8Array.
 */
export function getJwtSecret(): Uint8Array {
  return new TextEncoder().encode(getSecretString());
}

export function secureHash(text: string): string {
  return crypto.createHmac('sha256', getSecretString()).update(text).digest('hex');
}

export async function hashPassword(password: string): Promise<string> {
  // Enforce password complexity (min 14 chars)
  if (password.length < 14) {
    throw new Error('პაროლი უნდა შედგებოდეს მინიმუმ 14 სიმბოლოსგან');
  }
  // Stronger cost factor 12 for password hashing
  const salt = await bcrypt.genSalt(12);
  return await bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return await bcrypt.compare(password, hash);
}

export interface SessionPayload {
  userId: string;
  username: string;
  role: 'admin' | 'author';
  name: string;
  email: string;
  jti: string; // Session ID from DB
  version: number; // session_version from authors
  stage: 'authenticated';
}

/**
 * Clears the pending 2FA token cookie (kept for clearing old cookies)
 */
export async function clearPending2FaCookie() {
  const isProd = process.env.NODE_ENV === 'production';
  const cookieName = isProd ? `__Host-${PENDING_2FA_COOKIE_NAME}` : PENDING_2FA_COOKIE_NAME;
  const cookieStore = await cookies();
  cookieStore.set(cookieName, '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

/**
 * Creates a database session record and signs cookie
 */
export async function createDbSession(
  userId: string
): Promise<string> {
  const isProd = process.env.NODE_ENV === 'production';
  const cookieName = isProd ? `__Host-${SESSION_COOKIE_NAME}` : SESSION_COOKIE_NAME;

  // Retrieve current author session version
  const [author] = await sql`
    SELECT session_version, username, role, name, email
    FROM authors WHERE id = ${userId} LIMIT 1
  `;
  if (!author) {
    throw new Error('მომხმარებელი ვერ მოიძებნა');
  }

  const sessionId = crypto.randomUUID();
  const sessionHash = secureHash(sessionId);

  const headersList = await headers();
  const userAgent = headersList.get('user-agent') || '';
  const rawIp = headersList.get('x-forwarded-for') || headersList.get('x-real-ip') || '127.0.0.1';
  const ip = rawIp.split(',')[0].trim();

  const userAgentHash = secureHash(userAgent);
  const ipHash = secureHash(ip);

  // Expiration times
  const absoluteLifespanMs = 10 * 60 * 60 * 1000; // 10 hours max absolute lifetime
  const expiresAt = new Date(Date.now() + absoluteLifespanMs);

  // Insert session record
  await sql`
    INSERT INTO admin_sessions (id, author_id, session_hash, expires_at, user_agent_hash, ip_hash)
    VALUES (${sessionId}, ${userId}, ${sessionHash}, ${expiresAt}, ${userAgentHash}, ${ipHash})
  `;

  // Sign JWT token
  const payload: SessionPayload = {
    userId,
    username: author.username,
    role: author.role as 'admin' | 'author',
    name: author.name,
    email: author.email,
    jti: sessionId,
    version: author.session_version,
    stage: 'authenticated',
  };

  const token = await new jose.SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('10h')
    .sign(getJwtSecret());

  const cookieStore = await cookies();
  cookieStore.set(cookieName, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 10, // 10 hours
  });

  return sessionId;
}

/**
 * Server-side function to retrieve current user session from cookies and DB.
 */
export async function getSession(): Promise<SessionPayload | null> {
  const isProd = process.env.NODE_ENV === 'production';
  const cookieName = isProd ? `__Host-${SESSION_COOKIE_NAME}` : SESSION_COOKIE_NAME;
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName)?.value;
  if (!token) return null;

  try {
    const { payload } = await jose.jwtVerify(token, getJwtSecret());
    const sessionPayload = payload as unknown as SessionPayload;
    if (
      typeof sessionPayload.userId !== 'string' ||
      typeof sessionPayload.jti !== 'string' ||
      typeof sessionPayload.version !== 'number' ||
      sessionPayload.stage !== 'authenticated'
    ) {
      return null;
    }

    // Check DB session status
    const [dbSession] = await sql`
      SELECT id, last_seen_at, expires_at, revoked_at FROM admin_sessions
      WHERE id = ${sessionPayload.jti} LIMIT 1
    `;

    if (!dbSession) return null;
    if (dbSession.revoked_at) return null;

    const now = Date.now();
    const expiresAtTime = new Date(dbSession.expires_at).getTime();
    if (now > expiresAtTime) return null;

    // Check inactivity timeout (30 minutes)
    const lastSeenTime = new Date(dbSession.last_seen_at).getTime();
    const thirtyMinutesInMs = 30 * 60 * 1000;
    if (now - lastSeenTime > thirtyMinutesInMs) {
      // Revoke the session due to inactivity
      await sql`
        UPDATE admin_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE id = ${dbSession.id}
      `;
      return null;
    }

    // Periodically update last_seen_at (cooldown 1 minute to save DB writes)
    if (now - lastSeenTime > 60 * 1000) {
      // Async update
      sql`
        UPDATE admin_sessions SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ${dbSession.id}
      `.catch((err) => console.error('Failed to update last_seen_at:', err));
    }

    return sessionPayload;
  } catch {
    return null;
  }
}

export interface StudioAuthContext {
  state: 'none' | 'authenticated';
  session: SessionPayload | null;
  hasInvalidAuthCookie: boolean;
}

export async function getStudioAuthContext(): Promise<StudioAuthContext> {
  await connection();
  const isProd = process.env.NODE_ENV === 'production';
  const sessionCookieName = isProd ? `__Host-${SESSION_COOKIE_NAME}` : SESSION_COOKIE_NAME;
  const pendingCookieName = isProd ? `__Host-${PENDING_2FA_COOKIE_NAME}` : PENDING_2FA_COOKIE_NAME;
  const cookieStore = await cookies();
  const hasSessionCookie = Boolean(cookieStore.get(sessionCookieName)?.value);
  const hasPendingCookie = Boolean(cookieStore.get(pendingCookieName)?.value);

  const session = await getSession();
  if (!session) {
    return {
      state: 'none',
      session: null,
      hasInvalidAuthCookie: hasSessionCookie || hasPendingCookie,
    };
  }

  const [author] = await sql`
    SELECT id, name, username, email, role, session_version
    FROM authors WHERE id = ${session.userId} LIMIT 1
  `;

  if (!author || author.session_version !== session.version) {
    if (author && author.session_version !== session.version) {
      await sql`
        UPDATE admin_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE id = ${session.jti}
      `;
    }
    return {
      state: 'none',
      session: null,
      hasInvalidAuthCookie: true,
    };
  }

  const currentSession: SessionPayload = {
    userId: author.id,
    name: author.name,
    username: author.username,
    email: author.email,
    role: author.role as 'admin' | 'author',
    jti: session.jti,
    version: author.session_version,
    stage: 'authenticated',
  };

  return {
    state: 'authenticated',
    session: currentSession,
    hasInvalidAuthCookie: false,
  };
}

/**
 * DB-backed helper to verify current author exists and is active.
 * Throws if deleted or role has changed, preventing stale session JWT access.
 */
export async function requireCurrentAuthor(): Promise<SessionPayload> {
  const context = await getStudioAuthContext();
  if (context.state !== 'authenticated' || !context.session) {
    throw new Error('უნებართვო მოქმედება: სესია ვერ მოიძებნა');
  }
  return context.session;
}

/**
 * Revokes a specific session
 */
export async function revokeSession(sessionId: string) {
  await sql`
    UPDATE admin_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE id = ${sessionId}
  `;
}

/**
 * Revokes all sessions for a given author (e.g. on password change)
 */
export async function revokeAllSessionsForAuthor(authorId: string) {
  await sql`
    UPDATE admin_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE author_id = ${authorId}
  `;
  await sql`
    UPDATE authors SET session_version = session_version + 1, password_changed_at = CURRENT_TIMESTAMP
    WHERE id = ${authorId}
  `;
}

/**
 * Clear the session cookie and revoke DB record.
 */
export async function clearSessionCookie() {
  const isProd = process.env.NODE_ENV === 'production';
  const cookieName = isProd ? `__Host-${SESSION_COOKIE_NAME}` : SESSION_COOKIE_NAME;
  
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName)?.value;
  
  if (token) {
    try {
      const { payload } = await jose.jwtVerify(token, getJwtSecret());
      const sessionPayload = payload as unknown as SessionPayload;
      await revokeSession(sessionPayload.jti);
    } catch {
      // ignore token verification failures during clear
    }
  }

  cookieStore.set(cookieName, '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

/**
 * DB-backed helper to verify session.
 * Performs direct redirects to avoid catch-block issues in page components.
 */
export async function checkStudioAuth(): Promise<SessionPayload> {
  const context = await getStudioAuthContext();
  if (context.state === 'authenticated' && context.session) return context.session;
  if (context.hasInvalidAuthCookie) {
    redirect('/studio/auth/reset?next=/studio/login');
  }
  redirect('/studio/login');
}

