import test from 'node:test';
import assert from 'node:assert';

// Initialize dummy test secrets to satisfy 32-character requirement
process.env.SESSION_SECRET = 'dummy-secret-at-least-32-characters-long-for-testing';

import { validateAndParseVideo } from '../src/lib/validation';
import { hashPassword, verifyPassword } from '../src/lib/auth';
import { getSecretString } from '../src/lib/env';
import { slugify } from '../src/lib/utils';
import { getDbConfig, sanitizeErrorMessage, resolveConnectionString } from '../src/lib/db';
import {
  FEED_PAGE_SIZE,
  createArticlePreview,
  decodeFeedCursor,
  finalizeFeedPage,
  getMediaMode,
  parseFeedLimit,
  type FeedSourceArticle,
} from '../src/lib/feed';
import { detectImageExtension } from '../src/lib/image-signature';
import {
  decideStudioNavigation,
  performStudioRedirect,
  type StudioAuthState,
} from '../src/lib/studio-auth-state';


/**
 * 1. Video URL Validation Tests
 */
test('Video URL Validation - YouTube and Vimeo', () => {
  // Valid YouTube URLs
  const yt1 = validateAndParseVideo('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.strictEqual(yt1.valid, true);
  assert.strictEqual(yt1.data?.provider, 'youtube');
  assert.strictEqual(yt1.data?.videoId, 'dQw4w9WgXcQ');

  const yt2 = validateAndParseVideo('https://youtu.be/dQw4w9WgXcQ?t=10');
  assert.strictEqual(yt2.valid, true);
  assert.strictEqual(yt2.data?.provider, 'youtube');
  assert.strictEqual(yt2.data?.videoId, 'dQw4w9WgXcQ');

  const yt3 = validateAndParseVideo('youtube.com/embed/dQw4w9WgXcQ');
  assert.strictEqual(yt3.valid, true);
  assert.strictEqual(yt3.data?.videoId, 'dQw4w9WgXcQ');

  // Valid Vimeo URLs
  const vimeo1 = validateAndParseVideo('https://vimeo.com/839038080');
  assert.strictEqual(vimeo1.valid, true);
  assert.strictEqual(vimeo1.data?.provider, 'vimeo');
  assert.strictEqual(vimeo1.data?.videoId, '839038080');

  const vimeo2 = validateAndParseVideo('player.vimeo.com/video/839038080');
  assert.strictEqual(vimeo2.valid, true);
  assert.strictEqual(vimeo2.data?.videoId, '839038080');

  // Invalid URLs
  const invalid1 = validateAndParseVideo('https://google.com');
  assert.strictEqual(invalid1.valid, false);

  const invalid2 = validateAndParseVideo('https://youtube.com/watch?abc=123');
  assert.strictEqual(invalid2.valid, false);

  // Empty / Null URL
  const empty = validateAndParseVideo('');
  assert.strictEqual(empty.valid, true);
  assert.strictEqual(empty.data, null);
});

/**
 * 2. Slugification and Text Transliteration Tests
 */
test('Georgian Text Transliteration and Slugification', () => {
  const title1 = 'დიზაინის მინიმალიზმი ციფრულ ეპოქაში';
  const slug1 = slugify(title1);
  assert.strictEqual(slug1, 'dizainis-minimalizmi-tsifrul-epoqashi');

  const title2 = 'რატომ ვწერთ? ფიქრები 2026 წელს!';
  const slug2 = slugify(title2);
  assert.strictEqual(slug2, 'ratom-vtsert-fiqrebi-2026-tsels');
});

/**
 * 3. Secure Password Handling Tests
 */
test('Secure Password Hashing and Verification', async () => {
  const password = 'my-secure-password-123-long';
  const hashed = await hashPassword(password);
  
  assert.ok(hashed);
  assert.notStrictEqual(hashed, password);

  // Verification
  const verifyCorrect = await verifyPassword(password, hashed);
  assert.strictEqual(verifyCorrect, true);

  const verifyWrong = await verifyPassword('wrong-password', hashed);
  assert.strictEqual(verifyWrong, false);

  // Short password below 14 chars should throw
  await assert.rejects(async () => {
    await hashPassword('short');
  }, /მინიმუმ 14/);
});



/**
 * 6. Article visibility and draft protection logic
 */
test('Article Draft Visibility Logic', () => {
  const checkVisibility = (
    articleStatus: 'draft' | 'published',
    articleAuthorId: string,
    userSession: { userId: string; role: 'admin' | 'author' } | null
  ) => {
    if (articleStatus === 'published') return true;
    if (!userSession) return false;
    if (userSession.role === 'admin') return true;
    if (userSession.role === 'author' && articleAuthorId === userSession.userId) return true;
    return false;
  };

  const articleAuthor = 'author-uuid-1';

  // Case 1: Published article is visible to everyone (public)
  assert.strictEqual(checkVisibility('published', articleAuthor, null), true);

  // Case 2: Published article is visible to logged-in user
  assert.strictEqual(checkVisibility('published', articleAuthor, { userId: 'author-uuid-2', role: 'author' }), true);

  // Case 3: Draft article is NOT visible to public
  assert.strictEqual(checkVisibility('draft', articleAuthor, null), false);

  // Case 4: Draft article is NOT visible to another author
  assert.strictEqual(checkVisibility('draft', articleAuthor, { userId: 'author-uuid-2', role: 'author' }), false);

  // Case 5: Draft article IS visible to its author
  assert.strictEqual(checkVisibility('draft', articleAuthor, { userId: 'author-uuid-1', role: 'author' }), true);

  // Case 6: Draft article IS visible to any admin
  assert.strictEqual(checkVisibility('draft', articleAuthor, { userId: 'admin-uuid-3', role: 'admin' }), true);
});

/**
 * 7. Voting Switching and Integrity Rules
 */
test('Voting switching and constraint logic mock', () => {
  // Mock vote database state simulation
  const articleVotesDb = new Map<string, 'good' | 'bad'>();
  let articleGoodCount = 5;
  let articleBadCount = 2;

  const processVoteMock = (visitorHash: string, voteType: 'good' | 'bad') => {
    const existingVote = articleVotesDb.get(visitorHash);

    if (existingVote) {
      if (existingVote === voteType) {
        // Toggle off (delete vote)
        articleVotesDb.delete(visitorHash);
        if (voteType === 'good') articleGoodCount--;
        if (voteType === 'bad') articleBadCount--;
      } else {
        // Switch vote
        articleVotesDb.set(visitorHash, voteType);
        if (voteType === 'good') {
          articleGoodCount++;
          articleBadCount--;
        } else {
          articleBadCount++;
          articleGoodCount--;
        }
      }
    } else {
      // New vote
      articleVotesDb.set(visitorHash, voteType);
      if (voteType === 'good') articleGoodCount++;
      if (voteType === 'bad') articleBadCount++;
    }
  };

  // Test 1: New Visitor votes Good
  processVoteMock('visitor-1', 'good');
  assert.strictEqual(articleVotesDb.get('visitor-1'), 'good');
  assert.strictEqual(articleGoodCount, 6);
  assert.strictEqual(articleBadCount, 2);

  // Test 2: Same Visitor toggles Good vote off
  processVoteMock('visitor-1', 'good');
  assert.strictEqual(articleVotesDb.has('visitor-1'), false);
  assert.strictEqual(articleGoodCount, 5);
  assert.strictEqual(articleBadCount, 2);

  // Test 3: New Visitor votes Good and then switches to Bad
  processVoteMock('visitor-2', 'good');
  assert.strictEqual(articleGoodCount, 6);
  processVoteMock('visitor-2', 'bad'); // Switches
  assert.strictEqual(articleVotesDb.get('visitor-2'), 'bad');
  assert.strictEqual(articleGoodCount, 5);
  assert.strictEqual(articleBadCount, 3);
});

/**
 * 8. Missing or Weak SESSION_SECRET Exception Validation
 */
test('Missing or weak SESSION_SECRET validation', () => {
  const originalSecret = process.env.SESSION_SECRET;
  
  // Set missing
  delete process.env.SESSION_SECRET;
  assert.throws(() => {
    getSecretString();
  }, /SESSION_SECRET.*missing/);

  // Set weak
  process.env.SESSION_SECRET = 'weak-short-secret';
  assert.throws(() => {
    getSecretString();
  }, /SESSION_SECRET.*shorter/);

  // Restore
  process.env.SESSION_SECRET = originalSecret;
});



/**
 * 10. File Upload Signature Spoofing Check
 */
test('File Upload Signature Verification', () => {
  // Valid JPEG
  const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  assert.strictEqual(detectImageExtension(validJpeg), '.jpg');

  // Valid PNG
  const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.strictEqual(detectImageExtension(validPng), '.png');

  // Spoofed extension (e.g. extension says PNG but file is SVG html)
  const spoofedPng = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"');
  assert.strictEqual(detectImageExtension(spoofedPng), null);

  // Spoofed webp
  const spoofedWebp = Buffer.from('RIFFxxxxWXYZ');
  assert.strictEqual(detectImageExtension(spoofedWebp), null);
});

/**
 * 11. Author DB role and existence verification (deleted/modified user)
 */
test('Author DB-based verification (deleted/updated checks)', async () => {
  const simulateRequireCurrentAuthor = async (
    sessionUserId: string,
    authorsDb: Map<string, { id: string; role: 'admin' | 'author'; session_version: number }>,
    sessionVersion: number
  ) => {
    const dbAuthor = authorsDb.get(sessionUserId);
    if (!dbAuthor) {
      throw new Error('უნებართვო მოქმედება: მომხმარებელი არ არსებობს');
    }
    if (dbAuthor.session_version !== sessionVersion) {
      throw new Error('სესია გაუქმებულია პაროლის შეცვლის გამო');
    }
    return dbAuthor.role;
  };

  const authorsDb = new Map<string, { id: string; role: 'admin' | 'author'; session_version: number }>();
  authorsDb.set('user-1', { id: 'user-1', role: 'author', session_version: 0 });

  // Valid active author with correct version
  const role1 = await simulateRequireCurrentAuthor('user-1', authorsDb, 0);
  assert.strictEqual(role1, 'author');

  // Deleted user
  await assert.rejects(async () => {
    await simulateRequireCurrentAuthor('user-2', authorsDb, 0);
  }, /მომხმარებელი არ არსებობს/);

  // Stale session after password change (version mismatch)
  authorsDb.set('user-1', { id: 'user-1', role: 'author', session_version: 1 });
  await assert.rejects(async () => {
    await simulateRequireCurrentAuthor('user-1', authorsDb, 0); // session still has version 0
  }, /გაუქმებულია/);
});

/**
 * 12. Login Rate Limiting with identifier HMAC checks
 */
test('Login Rate Limiting logic mock', () => {
  const loginAttemptsDb = new Map<string, { attempts: number; lastAttempt: number }>();
  
  const processLoginAttemptMock = (identifierHash: string, isSuccessful: boolean) => {
    const record = loginAttemptsDb.get(identifierHash);
    const fifteenMinutesAgo = Date.now() - 15 * 60 * 1000;
    
    if (record) {
      if (record.attempts >= 5 && record.lastAttempt > fifteenMinutesAgo) {
        throw new Error('Too many login attempts. Locked.');
      }
      if (record.lastAttempt <= fifteenMinutesAgo) {
        record.attempts = 0;
      }
    }
    
    if (isSuccessful) {
      loginAttemptsDb.delete(identifierHash);
    } else {
      if (record) {
        record.attempts += 1;
        record.lastAttempt = Date.now();
      } else {
        loginAttemptsDb.set(identifierHash, { attempts: 1, lastAttempt: Date.now() });
      }
    }
  };

  const idHash = 'hash-user-1';

  // Failed attempts incrementing
  for (let i = 0; i < 4; i++) {
    processLoginAttemptMock(idHash, false);
  }
  assert.strictEqual(loginAttemptsDb.get(idHash)?.attempts, 4);

  // 5th attempt
  processLoginAttemptMock(idHash, false);
  assert.strictEqual(loginAttemptsDb.get(idHash)?.attempts, 5);

  // 6th attempt throws error
  assert.throws(() => {
    processLoginAttemptMock(idHash, false);
  }, /Too many login attempts/);

  // Successful login clears it
  const anotherHash = 'hash-user-2';
  processLoginAttemptMock(anotherHash, false);
  assert.strictEqual(loginAttemptsDb.has(anotherHash), true);
  processLoginAttemptMock(anotherHash, true);
  assert.strictEqual(loginAttemptsDb.has(anotherHash), false);
});

/**
 * 13. Search API constraints logic validation
 */
test('Search API constraints validation', () => {
  const mockArticles = [
    { id: '1', title: 'კითხვის ხელოვნება', excerpt: 'კითხვის როლი', status: 'published' },
    { id: '2', title: 'დუმილის ძალა', excerpt: 'სიჩუმის ესთეტიკა', status: 'published' },
    { id: '3', title: 'დრაფტი სტატია', excerpt: 'ეს არის დრაფტი', status: 'draft' },
  ];

  const simulateSearchApi = (query: string) => {
    if (query.trim().length < 2) {
      throw new Error('Too short query');
    }
    const term = query.toLowerCase();
    return mockArticles.filter(
      (article) =>
        article.status === 'published' &&
        (article.title.toLowerCase().includes(term) ||
          article.excerpt.toLowerCase().includes(term))
    );
  };

  // Case 1: Query is too short (should reject)
  assert.throws(() => {
    simulateSearchApi('ა');
  }, /Too short query/);

  // Case 2: Matching search queries only published entries
  const results1 = simulateSearchApi('კითხვ');
  assert.strictEqual(results1.length, 1);
  assert.strictEqual(results1[0].id, '1');

  // Case 3: Draft articles are not returned by search matches
  const results2 = simulateSearchApi('დრაფტი');
  assert.strictEqual(results2.length, 0);
});

/**
 * 14. Feed pagination visibility, limits, cursor, and duplicate rules
 */
test('Feed pagination returns at most five unique published articles', () => {
  const makeRow = (
    index: number,
    status: 'draft' | 'published' = 'published'
  ): FeedSourceArticle => ({
    id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    title: `Article ${index}`,
    slug: `article-${index}`,
    excerpt: `Excerpt ${index}`,
    body: `Body ${index}`,
    image_url: null,
    video_url: null,
    video_provider: null,
    status,
    published_at: new Date(Date.UTC(2026, 0, 20 - index)),
    created_at: new Date(Date.UTC(2026, 0, 20 - index)),
  });

  const publishedRows = Array.from({ length: 6 }, (_, index) => makeRow(index + 1));
  const draft = makeRow(50, 'draft');
  const duplicate = publishedRows[2];
  const page = finalizeFeedPage([draft, ...publishedRows, duplicate], FEED_PAGE_SIZE);

  assert.strictEqual(page.articles.length, 5);
  assert.ok(page.articles.every((article) => article.id !== draft.id));
  assert.strictEqual(new Set(page.articles.map((article) => article.id)).size, page.articles.length);
  assert.ok(page.nextCursor);

  const cursor = decodeFeedCursor(page.nextCursor!);
  assert.ok(cursor);
  assert.strictEqual(cursor?.id, publishedRows[4].id);

  assert.strictEqual(parseFeedLimit(null), 5);
  assert.strictEqual(parseFeedLimit('5'), 5);
  assert.strictEqual(parseFeedLimit('6'), null);
  assert.strictEqual(parseFeedLimit('not-a-number'), null);
});

/**
 * 15. Feed preview media modes and short article behavior
 */
test('Feed media modes and preview lengths follow content rules', () => {
  assert.strictEqual(getMediaMode('/image.webp', 'https://youtu.be/dQw4w9WgXcQ'), 'both');
  assert.strictEqual(getMediaMode('/image.webp', null), 'image');
  assert.strictEqual(getMediaMode(null, 'https://youtu.be/dQw4w9WgXcQ'), 'video');
  assert.strictEqual(getMediaMode(null, null), 'textOnly');

  const short = createArticlePreview('მოკლე სრული ტექსტი', 'მოკლე სრული ტექსტი', 'textOnly');
  assert.strictEqual(short.text, 'მოკლე სრული ტექსტი');
  assert.strictEqual(short.truncated, false);

  const bodyFallback = createArticlePreview('მოკლე', '<p>ეს არის სხეულის უფრო სრული უსაფრთხო ტექსტი</p>', 'image');
  assert.strictEqual(bodyFallback.text, 'ეს არის სხეულის უფრო სრული უსაფრთხო ტექსტი');
  assert.strictEqual(bodyFallback.text.includes('<p>'), false);

  const longText = 'სიტყვა '.repeat(300);
  const compact = createArticlePreview(longText, longText, 'both');
  const textOnly = createArticlePreview(longText, longText, 'textOnly');
  assert.strictEqual(compact.truncated, true);
  assert.ok(textOnly.text.length > compact.text.length);
});

/**
 * 16. Deterministic Studio auth route state machine
 */
test('Studio auth routes resolve deterministically for every auth state', () => {
  assert.deepStrictEqual(
    decideStudioNavigation('/studio', 'none'),
    { type: 'redirect', destination: '/studio/login' }
  );
  assert.deepStrictEqual(
    decideStudioNavigation('/studio/login', 'authenticated'),
    { type: 'redirect', destination: '/studio' }
  );

  assert.deepStrictEqual(decideStudioNavigation('/studio/login', 'none'), { type: 'next' });
  assert.deepStrictEqual(decideStudioNavigation('/studio', 'authenticated'), { type: 'next' });
});

/**
 * 18. Middleware must pass Server Action POST requests through
 */
test('Studio Server Action POST requests are never redirected by route middleware logic', () => {
  for (const path of ['/studio/login']) {
    for (const state of ['none', 'authenticated'] as StudioAuthState[]) {
      assert.deepStrictEqual(decideStudioNavigation(path, state, 'POST'), { type: 'next' });
    }
  }
});

/**
 * 19. Framework redirect exceptions propagate untouched
 */
test('Studio redirect errors are not swallowed', () => {
  const redirectError = new Error('NEXT_REDIRECT');
  assert.throws(
    () => performStudioRedirect('/studio', () => { throw redirectError; }),
    (error) => error === redirectError
  );
});

/**
 * 20. Every auth redirect reaches a stable route in at most one hop
 */
test('Studio auth state machine has no redirect loops', () => {
  const paths = [
    '/studio',
    '/studio/login',
  ];
  const states: StudioAuthState[] = ['none', 'authenticated'];

  for (const state of states) {
    for (const path of paths) {
      const firstDecision = decideStudioNavigation(path, state);
      if (firstDecision.type === 'next') continue;
      const secondDecision = decideStudioNavigation(firstDecision.destination, state);
      assert.deepStrictEqual(
        secondDecision,
        { type: 'next' },
        `${state} looped from ${path} through ${firstDecision.destination}`
      );
    }
  }
});

/**
 * 21. Database Connection Configuration & Sanitization Tests
 */
test('Database Configuration and Sanitization Rules', () => {
  // Test sanitization of secrets in error messages
  const rawError = 'Error: write CONNECT_TIMEOUT postgres://postgres.abc:mysecretpassword@aws-1-eu-central-1.pooler.supabase.com:5432/postgres';
  const cleanError = sanitizeErrorMessage(rawError);
  assert.ok(!cleanError.includes('mysecretpassword'), 'Sanitized error must not contain password');
  assert.ok(cleanError.includes('****'), 'Sanitized error must mask password');

  // Test URL format acceptance
  const validUrl = 'postgres://postgres.myproject:mypassword@aws-1-eu-central-1.pooler.supabase.com:6543/postgres';
  const invalidUrl = 'postgres://postgres.myproject:mypassword@aws-1-eu-central-1.pooler.supabase.com:5432/postgres';

  // Production: port 6543 should be accepted
  const config6543 = getDbConfig(validUrl, true);
  assert.ok(config6543, 'Port 6543 is accepted in production');

  // Production: port 5432 on pooler.supabase.com should fail clearly
  assert.throws(() => {
    getDbConfig(invalidUrl, true);
  }, /port 6543/);

  // Non-production (dev): port 5432 is accepted without throwing
  const devConfig = getDbConfig(invalidUrl, false);
  assert.ok(devConfig, 'Port 5432 is accepted in dev/non-prod');

  // Worker TLS options verification: devConfig should be ssl undefined
  assert.strictEqual(devConfig.ssl, undefined);
  
  const prodConfig = getDbConfig(validUrl, true);
  assert.strictEqual(prodConfig.ssl, 'require');
  
  // rejectUnauthorized, ca, cert, key, secureProtocol should not exist in the returned config
  assert.strictEqual((prodConfig as Record<string, unknown>).rejectUnauthorized, undefined);
  assert.strictEqual((prodConfig as Record<string, unknown>).ca, undefined);
  assert.strictEqual((prodConfig as Record<string, unknown>).cert, undefined);
  assert.strictEqual((prodConfig as Record<string, unknown>).key, undefined);
  assert.strictEqual((prodConfig as Record<string, unknown>).secureProtocol, undefined);

  // prepare:false is preserved
  assert.strictEqual(prodConfig.prepare, false);

  // max connection limit in production is 1
  assert.strictEqual(prodConfig.max, 1);

  // --- Hyperdrive Specific Verification ---
  
  // 1. Hyperdrive connection string is preferred when binding exists
  const mockBindingContext = {
    env: {
      HYPERDRIVE: {
        connectionString: 'postgres://hyperdrive-host:5432/hyperdrive-db'
      }
    }
  };
  const resolvedHyperdrive = resolveConnectionString(mockBindingContext);
  assert.strictEqual(resolvedHyperdrive.connectionString, 'postgres://hyperdrive-host:5432/hyperdrive-db');
  assert.strictEqual(resolvedHyperdrive.isHyperdrive, true);

  // 2. DATABASE_URL fallback still works for local/scripts (context is null/empty/throws)
  const resolvedFallback = resolveConnectionString(null);
  assert.ok(resolvedFallback.connectionString, 'Should fall back to DATABASE_URL or default URL');
  assert.strictEqual(resolvedFallback.isHyperdrive, false);

  // 3. Worker DB config does not include rejectUnauthorized in Hyperdrive path
  const hyperdriveConfig = getDbConfig(resolvedHyperdrive.connectionString, true, false, true);
  assert.strictEqual((hyperdriveConfig as Record<string, unknown>).rejectUnauthorized, undefined);
  
  // 4. prepare:false is preserved in Hyperdrive path
  assert.strictEqual(hyperdriveConfig.prepare, false);

  // 5. ssl is undefined in Hyperdrive path (since Hyperdrive handles encryption upstream)
  assert.strictEqual(hyperdriveConfig.ssl, undefined);

  // 6. Max connection limit remains safe (1) in Hyperdrive path in production
  assert.strictEqual(hyperdriveConfig.max, 1);
});
