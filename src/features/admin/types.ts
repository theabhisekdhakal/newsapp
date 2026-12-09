// Mirrors the superadmin serializers in the live API.
import type { ReporterLevel, RoleName } from '@/features/accounts/types';
import type { Edition } from '@/lib/edition';

/** accounts.serializers.AdminUserUpdateSerializer — PATCH /accounts/users/{id}/. */
export interface AdminUserUpdate {
  role?: RoleName;
  is_active?: boolean;
  reporter_level?: ReporterLevel;
  bio?: string;
}

/** Filters accepted by AdminUserViewSet (`filterset_fields`). */
export interface UserFilters {
  role?: RoleName;
  edition?: Edition;
  is_active?: boolean;
}

/** feedback.serializers.EnquiryAdminSerializer — only `is_read` is writable. */
export interface Enquiry {
  id: number;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  edition: Edition | null;
  is_read: boolean;
  created_at: string;
}
