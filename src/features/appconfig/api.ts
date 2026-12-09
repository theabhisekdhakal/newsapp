import { apiFetch } from '@/api/client';
import type { AppConfig } from './types';

/** GET /app-config/ on the companion API — public, not edition-scoped. */
export function getAppConfig(signal?: AbortSignal): Promise<AppConfig> {
  return apiFetch('/app-config/', { service: 'mobile', signal });
}
