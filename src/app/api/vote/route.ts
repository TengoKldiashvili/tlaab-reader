import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { sql, logErrorSafely } from '@/lib/db';
import { hashVisitorId } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const { articleId, voteType } = await request.json();

    // 1. Validate input parameters
    if (!articleId || !voteType || !['good', 'bad'].includes(voteType)) {
      return NextResponse.json(
        { error: 'არასწორი პარამეტრები' },
        { status: 400 }
      );
    }

    // 2. Retrieve and validate the visitor ID cookie
    const cookieStore = await cookies();
    let visitorId = cookieStore.get('visitor_id')?.value;
    let setCookieHeader = false;

    if (!visitorId) {
      // Bypassed middleware fallback
      visitorId = crypto.randomUUID();
      setCookieHeader = true;
    }

    // Hash visitor ID with server secret for anonymity
    const visitorHash = hashVisitorId(visitorId);

    // 3. Enforce Rate Limiting (low cost: check last vote time from DB)
    // Check if the user voted on ANY article in the last 2 seconds
    const [recentVote] = await sql`
      SELECT created_at FROM article_votes
      WHERE visitor_hash = ${visitorHash}
      AND created_at > NOW() - INTERVAL '2 seconds'
      LIMIT 1
    `;

    if (recentVote) {
      return NextResponse.json(
        { error: 'გთხოვთ დაიცადოთ ხმის მიცემებს შორის.' },
        { status: 429 }
      );
    }

    // Check if target article exists
    const [articleExists] = await sql`
      SELECT id FROM articles WHERE id = ${articleId} AND status = 'published'
    `;
    if (!articleExists) {
      return NextResponse.json(
        { error: 'სტატია ვერ მოიძებნა' },
        { status: 404 }
      );
    }

    let newUserVote: string | null = voteType;
    let finalGoodCount = 0;
    let finalBadCount = 0;

    // 4. Run database transaction to ensure atomicity
    await sql.begin(async (tx) => {
      // Retrieve existing vote
      const [existingVote] = await tx`
        SELECT vote_type FROM article_votes
        WHERE article_id = ${articleId} AND visitor_hash = ${visitorHash}
        FOR UPDATE
      `;

      if (existingVote) {
        if (existingVote.vote_type === voteType) {
          // Toggle off: user voted the same type, so delete the vote
          await tx`
            DELETE FROM article_votes
            WHERE article_id = ${articleId} AND visitor_hash = ${visitorHash}
          `;

          if (voteType === 'good') {
            await tx`
              UPDATE articles
              SET good_count = GREATEST(0, good_count - 1)
              WHERE id = ${articleId}
            `;
          } else {
            await tx`
              UPDATE articles
              SET bad_count = GREATEST(0, bad_count - 1)
              WHERE id = ${articleId}
            `;
          }
          newUserVote = null;
        } else {
          // Switch vote: change from good to bad or bad to good
          await tx`
            UPDATE article_votes
            SET vote_type = ${voteType}, updated_at = CURRENT_TIMESTAMP
            WHERE article_id = ${articleId} AND visitor_hash = ${visitorHash}
          `;

          if (voteType === 'good') {
            await tx`
              UPDATE articles
              SET good_count = good_count + 1,
                  bad_count = GREATEST(0, bad_count - 1)
              WHERE id = ${articleId}
            `;
          } else {
            await tx`
              UPDATE articles
              SET bad_count = bad_count + 1,
                  good_count = GREATEST(0, good_count - 1)
              WHERE id = ${articleId}
            `;
          }
        }
      } else {
        // New vote
        await tx`
          INSERT INTO article_votes (article_id, visitor_hash, vote_type)
          VALUES (${articleId}, ${visitorHash}, ${voteType})
        `;

        if (voteType === 'good') {
          await tx`
            UPDATE articles
            SET good_count = good_count + 1
            WHERE id = ${articleId}
          `;
        } else {
          await tx`
            UPDATE articles
            SET bad_count = bad_count + 1
            WHERE id = ${articleId}
          `;
        }
      }

      // Fetch final updated counts
      const [updatedArticle] = await tx`
        SELECT good_count, bad_count FROM articles WHERE id = ${articleId}
      `;
      finalGoodCount = updatedArticle.good_count;
      finalBadCount = updatedArticle.bad_count;
    });

    const res = NextResponse.json({
      success: true,
      goodCount: finalGoodCount,
      badCount: finalBadCount,
      userVote: newUserVote,
    });

    // Set cookie if needed (fallback case)
    if (setCookieHeader) {
      res.cookies.set('visitor_id', visitorId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    return res;
  } catch (error) {
    logErrorSafely('❌ Vote API Error:', error);
    return NextResponse.json(
      { error: 'სერვერის შეცდომა ხმის მიცემისას' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const articleId = searchParams.get('articleId');
    if (!articleId) {
      return NextResponse.json(
        { error: 'არასწორი პარამეტრები' },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    const visitorId = cookieStore.get('visitor_id')?.value;
    if (!visitorId) {
      return NextResponse.json({ userVote: null });
    }

    const visitorHash = hashVisitorId(visitorId);
    const [voteRow] = await sql`
      SELECT vote_type FROM article_votes
      WHERE article_id = ${articleId} AND visitor_hash = ${visitorHash}
      LIMIT 1
    `;

    return NextResponse.json({
      userVote: voteRow ? voteRow.vote_type : null,
    });
  } catch (error) {
    logErrorSafely('❌ Get Vote API Error:', error);
    return NextResponse.json(
      { error: 'სერვერის შეცდომა ხმის მიღებისას' },
      { status: 500 }
    );
  }
}
