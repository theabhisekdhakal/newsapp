// Mirrors backend/news/serializers.py (same field names as the web's features/news/types.ts).
import type { ReporterProfile } from '@/features/accounts/types';
import type { Edition } from '@/lib/edition';

/** AuthorSummarySerializer */
export interface AuthorSummary {
  id: number;
  full_name: string;
  full_name_np: string;
  avatar: string | null;
  /** Published by the desk — show the site's name, not a personal byline. */
  is_superadmin: boolean;
}

/** CategorySerializer */
export interface Category {
  id: number;
  name: string;
  name_np: string;
  slug: string;
  parent: number | null;
  edition: Edition;
  show_in_menu: boolean;
  menu_order: number;
}

/** CategoryTreeSerializer — what GET /categories/ returns (top level + children, not paginated). */
export interface CategoryTree {
  id: number;
  name: string;
  name_np: string;
  slug: string;
  edition: Edition;
  show_in_menu: boolean;
  menu_order: number;
  children: Category[];
}

export interface Tag {
  id: number;
  name: string;
  slug: string;
}

export type ScopeLevel = 'ward' | 'district' | 'province' | 'national' | 'international';
export type NewsStatus = 'draft' | 'pending_review' | 'published' | 'rejected' | 'archived';
export type DetailsStatus = '' | 'pending_review' | 'rejected';

/** NewsImageSerializer — photos besides the cover, spread between paragraphs. */
export interface NewsImage {
  id: number;
  image: string;
  caption: string;
  caption_np: string;
  order: number;
}

/** NewsListSerializer — summaries only, never the body. */
export interface NewsListItem {
  id: number;
  title: string;
  title_np: string;
  subheading: string;
  subheading_np: string;
  slug: string;
  cover_image: string | null;
  edition: Edition;
  category: Category;
  author: AuthorSummary;
  ward: number | null;
  scope_level: ScopeLevel;
  status: NewsStatus;
  published_at: string | null;
  views: number;
  is_breaking: boolean;
  breaking_at: string | null;
  is_emergency: boolean;
  is_banner: boolean;
  banner_at: string | null;
  excerpt: string;
  excerpt_np: string;
  details_status: DetailsStatus;
}

/** NewsDetailSerializer — the full article. */
export interface NewsDetail {
  id: number;
  title: string;
  title_np: string;
  subheading: string;
  subheading_np: string;
  slug: string;
  body: string;
  body_np: string;
  cover_image: string | null;
  edition: Edition;
  category: Category;
  tags: Tag[];
  author: AuthorSummary;
  reporter_profile: ReporterProfile | null;
  ward: number | null;
  scope_level: ScopeLevel;
  status: NewsStatus;
  reviewed_by: AuthorSummary | null;
  review_note: string;
  views: number;
  published_at: string | null;
  is_breaking: boolean;
  breaking_at: string | null;
  is_emergency: boolean;
  is_banner: boolean;
  banner_at: string | null;
  created_at: string;
  updated_at: string;
  details_status: DetailsStatus;
  /** A breaking headline's details awaiting review — only sent to reporters and the superadmin. */
  details_body?: string;
  details_body_np?: string;
  images: NewsImage[];
}

export type CommentStatus = 'pending' | 'approved' | 'rejected';

/** CommentSerializer */
export interface Comment {
  id: number;
  news: number;
  user: AuthorSummary;
  body: string;
  status: CommentStatus;
  created_at: string;
}

export interface FeedFilters {
  category?: number;
  scope_level?: ScopeLevel;
  search?: string;
}
