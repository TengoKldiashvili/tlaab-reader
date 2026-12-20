import { MetadataRoute } from 'next';
import { sql, logErrorSafely } from '@/lib/db';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://tlaab.com';

  const routes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/terms`,
      changeFrequency: 'yearly',
      priority: 0.2,
    },
  ];

  try {
    // Retrieve published articles
    const articles = await sql`
      SELECT slug, updated_at, published_at
      FROM articles
      WHERE status = 'published'
      ORDER BY published_at DESC, created_at DESC
    `;

    for (const article of articles) {
      routes.push({
        url: `${baseUrl}/article/${article.slug}`,
        lastModified: new Date(article.updated_at || article.published_at || new Date()),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } catch (error) {
    logErrorSafely('❌ Sitemap Generation Error:', error);
  }

  return routes;
}
