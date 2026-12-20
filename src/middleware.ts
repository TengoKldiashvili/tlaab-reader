import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import * as jose from 'jose';
import { decideStudioNavigation, type StudioAuthState } from '@/lib/studio-auth-state';

const SESSION_COOKIE_NAME = 'tlaab_session';
const PENDING_2FA_COOKIE_NAME = 'tlaab_pending_2fa';
const VISITOR_COOKIE_NAME = 'visitor_id';

function getEdgeJwtSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET is missing or too short');
  }
  return new TextEncoder().encode(secret);
}

function applySecurityHeaders(response: NextResponse, isProd: boolean) {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('X-Frame-Options', 'DENY');
  const scriptCsp = isProd ? "'self' 'unsafe-inline'" : "'self' 'unsafe-inline' 'unsafe-eval'";
  const connectCsp = isProd ? "'self'" : "'self' ws: wss:";
  response.headers.set(
    'Content-Security-Policy',
    `default-src 'self'; script-src ${scriptCsp}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; frame-src 'self' https://www.youtube.com https://player.vimeo.com; connect-src ${connectCsp};`
  );
  response.headers.set('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
}

function setVisitorCookie(response: NextResponse, visitorId: string, isProd: boolean) {
  response.cookies.set(VISITOR_COOKIE_NAME, visitorId, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
}

function expireAuthCookie(response: NextResponse, name: string, isProd: boolean) {
  response.cookies.set(name, '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isFileRequest = pathname.includes('.') || pathname.startsWith('/_next') || pathname.startsWith('/static');

  if (pathname !== '/' && !isFileRequest) {
    const url = request.nextUrl.clone();
    url.pathname = '/';
    url.search = '';
    return NextResponse.redirect(url);
  }

  const isProd = process.env.NODE_ENV === 'production';
  const sessionCookieName = isProd ? `__Host-${SESSION_COOKIE_NAME}` : SESSION_COOKIE_NAME;
  const pendingCookieName = isProd ? `__Host-${PENDING_2FA_COOKIE_NAME}` : PENDING_2FA_COOKIE_NAME;
  const visitorId = request.cookies.get(VISITOR_COOKIE_NAME)?.value || crypto.randomUUID();
  const shouldSetVisitor = !request.cookies.has(VISITOR_COOKIE_NAME);
  const sessionToken = request.cookies.get(sessionCookieName)?.value;
  const pendingToken = request.cookies.get(pendingCookieName)?.value;
  let invalidSessionCookie = false;
  let invalidPendingCookie = false;
  let authState: StudioAuthState = 'none';
  let sessionRole: unknown = null;

  // Pending 2FA cookies are no longer supported and should be cleared immediately.
  if (pendingToken) {
    invalidPendingCookie = true;
  }

  if (sessionToken) {
    try {
      const { payload } = await jose.jwtVerify(sessionToken, getEdgeJwtSecret());
      if (payload.stage === 'authenticated') {
        authState = 'authenticated';
        sessionRole = payload.role;
      } else {
        invalidSessionCookie = true;
      }
    } catch {
      invalidSessionCookie = true;
    }
  }

  const decorateResponse = (response: NextResponse) => {
    applySecurityHeaders(response, isProd);
    if (shouldSetVisitor) setVisitorCookie(response, visitorId, isProd);
    if (invalidSessionCookie) expireAuthCookie(response, sessionCookieName, isProd);
    if (invalidPendingCookie) expireAuthCookie(response, pendingCookieName, isProd);
    return response;
  };

  if (pathname.startsWith('/studio')) {
    const decision = decideStudioNavigation(pathname, authState, request.method);
    if (decision.type === 'redirect') {
      const url = request.nextUrl.clone();
      url.pathname = decision.destination;
      url.search = '';
      return decorateResponse(NextResponse.redirect(url));
    }

    // Server Action POSTs deliberately reach their page. The action itself is
    // the authoritative security boundary and performs same-origin + DB checks.
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return decorateResponse(NextResponse.next());
    }

    if (pathname.startsWith('/studio/authors') && sessionRole !== 'admin') {
      const errorUrl = new URL('/studio', request.url);
      errorUrl.searchParams.set('error', 'unauthorized_role');
      return decorateResponse(NextResponse.redirect(errorUrl));
    }
  }

  if (pathname.startsWith('/api/upload')) {
    if (!sessionToken) {
      return decorateResponse(NextResponse.json({ error: 'უნებართვო მოქმედება' }, { status: 401 }));
    }
    try {
      const { payload } = await jose.jwtVerify(sessionToken, getEdgeJwtSecret());
      if (payload.stage !== 'authenticated') throw new Error('Unverified session stage');
    } catch {
      return decorateResponse(NextResponse.json({ error: 'უნებართვო მოქმედება' }, { status: 401 }));
    }
  }

  return decorateResponse(NextResponse.next());
}

export const config = {
  matcher: [
    '/((?!_next|_static|uploads|[\\w-]+\\.\\w+).*)',
  ],
};

export const runtime = 'experimental-edge';
