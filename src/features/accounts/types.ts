// Mirrors backend/accounts/serializers.py
import type { Edition } from '@/lib/edition';

export type RoleName = 'superadmin' | 'reporter' | 'reader';
export type ReporterLevel = 'ward' | 'district' | 'national' | 'international';

export interface Role {
  id: number;
  name: RoleName;
}

/** ReporterProfileSerializer */
export interface ReporterProfile {
  bio: string;
  designation: string;
  photo: string | null;
  social_links: Record<string, string>;
  level: ReporterLevel;
}

/** UserSerializer — what /me/ returns. */
export interface User {
  id: number;
  email: string;
  username: string;
  full_name: string;
  full_name_np: string;
  phone: string;
  avatar: string | null;
  role: Role | null;
  ward: number | null;
  /** Null only for superadmin accounts. */
  edition: Edition | null;
  is_active: boolean;
  date_joined: string;
  reporter_profile: ReporterProfile | null;
}

export interface LoginPayload {
  email: string;
  password: string;
}

/** RegisterSerializer */
export interface RegisterPayload {
  email: string;
  password: string;
  full_name: string;
  phone?: string;
  ward?: number;
}

export interface RegisterResponse {
  user: User;
  access: string;
  refresh: string;
}

/** MeUpdateSerializer (JSON fields; avatar upload comes later). */
export interface MeUpdatePayload {
  full_name?: string;
  full_name_np?: string;
  phone?: string;
  ward?: number | null;
}
