// Mirrors backend/notifications/serializers.py
import type { Edition } from '@/lib/edition';

export type NotificationType = 'news' | 'comment' | 'system' | 'ad';

/** NotificationSerializer — only `is_read` is writable. */
export interface AppNotification {
  id: number;
  title: string;
  message: string;
  type: NotificationType;
  edition: Edition;
  is_read: boolean;
  created_at: string;
}
