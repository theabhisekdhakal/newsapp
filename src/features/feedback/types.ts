// Mirrors backend/feedback/serializers.py
import type { Edition } from '@/lib/edition';

/** FeedbackSerializer (create) — POST /feedback/. */
export interface FeedbackPayload {
  name?: string;
  email?: string;
  message: string;
  edition: Edition;
}

/** EnquirySerializer (create) — POST /contact/. */
export interface EnquiryPayload {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  edition: Edition;
}

/** CompanyDetailsSerializer */
export interface CompanyDetails {
  name: string;
  name_np: string;
  phone: string;
  email: string;
  address: string;
  address_np: string;
  location: string;
  location_np: string;
  logo: string | null;
  logo_dark: string | null;
  tagline: string;
  tagline_np: string;
  facebook_url: string;
  instagram_url: string;
  twitter_url: string;
}
