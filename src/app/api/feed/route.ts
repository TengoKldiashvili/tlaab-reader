import { NextRequest, NextResponse } from 'next/server';
import { connection } from 'next/server';
import { decodeFeedCursor, parseFeedLimit } from '@/lib/feed';
import { fetchFeedPage } from '@/lib/feed-data';
import { logErrorSafely } from '@/lib/db';

export async function GET(request: NextRequest) {
  await connection();
  const limit = parseFeedLimit(request.nextUrl.searchParams.get('limit'));
  if (limit === null) {
    return NextResponse.json({ error: 'Invalid feed limit' }, { status: 400 });
  }

  const cursorValue = request.nextUrl.searchParams.get('cursor');
  const cursor = cursorValue ? decodeFeedCursor(cursorValue) : null;
  if (cursorValue && !cursor) {
    return NextResponse.json({ error: 'Invalid feed cursor' }, { status: 400 });
  }

  try {
    const page = await fetchFeedPage(cursor, limit);
    return NextResponse.json(page, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    logErrorSafely('❌ Feed API Error:', error);
    return NextResponse.json({ error: 'Feed could not be loaded' }, { status: 500 });
  }
}
