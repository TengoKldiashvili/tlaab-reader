import { NextRequest, NextResponse } from 'next/server';
import { clearPending2FaCookie, clearSessionCookie } from '@/lib/auth';

const ALLOWED_DESTINATIONS = new Set([
  '/studio/login',
]);

export async function GET(request: NextRequest) {
  await clearSessionCookie();
  await clearPending2FaCookie();

  const requestedDestination = request.nextUrl.searchParams.get('next') || '/studio/login';
  const destination = ALLOWED_DESTINATIONS.has(requestedDestination)
    ? requestedDestination
    : '/studio/login';

  return NextResponse.redirect(new URL(destination, request.url));
}
