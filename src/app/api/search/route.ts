import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { connection } from 'next/server';
import { sql, logErrorSafely } from '@/lib/db';

export async function GET(request: NextRequest) {
  await connection();
  try {
    const query = request.nextUrl.searchParams.get('q') || '';

    // Validate query length (minimum 2 characters)
    if (query.trim().length < 2) {
      return NextResponse.json(
        { error: 'ძებნისთვის საჭიროა მინიმუმ 2 სიმბოლო' },
        { status: 400 }
      );
    }

    const searchTerm = `%${query.trim()}%`;

    // Query database for published articles matching the title, excerpt, or body
    const results = await sql`
      SELECT id, title, slug, excerpt
      FROM articles
      WHERE status = 'published'
        AND (
          title ILIKE ${searchTerm}
          OR excerpt ILIKE ${searchTerm}
          OR body ILIKE ${searchTerm}
        )
      ORDER BY published_at DESC, created_at DESC
      LIMIT 8
    `;

    return NextResponse.json({ results });
  } catch (error) {
    logErrorSafely('❌ Search API Error:', error);
    return NextResponse.json(
      { error: 'ძებნისას მოხდა სერვერის შეცდომა' },
      { status: 500 }
    );
  }
}
