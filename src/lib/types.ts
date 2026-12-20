export interface Author {
  id: string;
  name: string;
  username: string;
  email: string;
  role: 'admin' | 'author';
  password_hash?: string;
  created_at: Date | string | null;
  updated_at: Date | string | null;
}

export interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  image_url: string | null;
  video_url: string | null;
  video_provider: string | null;
  status: 'draft' | 'published';
  author_id: string;
  seo_title: string | null;
  seo_description: string | null;
  og_image_url: string | null;
  good_count: number;
  bad_count: number;
  sponsored_flag: boolean;
  published_at: Date | string | null;
  created_at: Date | string | null;
  updated_at: Date | string | null;
}

export interface Vote {
  id: string;
  article_id: string;
  visitor_hash: string;
  vote_type: 'good' | 'bad';
  created_at: Date | string | null;
  updated_at: Date | string | null;
}
