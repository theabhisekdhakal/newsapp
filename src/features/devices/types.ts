// Mirrors mobile-app/backend/devices/serializers.py (DeviceSerializer) — the companion API.
import type { Edition } from '@/lib/edition';

export type PushProvider = 'expo' | 'fcm' | 'apns';
export type DevicePlatform = 'android' | 'ios';

export interface DevicePreferences {
  push_breaking: boolean;
  push_news: boolean;
  push_comments: boolean;
}

export interface DeviceRegistration extends Partial<DevicePreferences> {
  token: string;
  provider?: PushProvider;
  platform: DevicePlatform;
  edition: Edition;
  ward?: number | null;
  app_version?: string;
  locale?: string;
}

export interface Device extends DevicePreferences {
  token: string;
  provider: PushProvider;
  platform: DevicePlatform;
  edition: Edition;
  ward: number | null;
  app_version: string;
  locale: string;
  is_active: boolean;
  last_seen_at: string;
}
