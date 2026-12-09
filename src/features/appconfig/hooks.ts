import { useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { updateStatus, type UpdateStatus } from '@/lib/version';
import * as api from './api';

export const appConfigKeys = {
  all: () => ['app-config'] as const,
};

/** The version in app.json, which ships with the JS bundle. */
export const installedVersion = Constants.expoConfig?.version ?? '0.0.0';

/** Force-update / maintenance info. The server caches it for 5 minutes, so do we. */
export function useAppConfig() {
  return useQuery({
    queryKey: appConfigKeys.all(),
    queryFn: ({ signal }) => api.getAppConfig(signal),
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

export interface AppNotice {
  update: UpdateStatus;
  updateUrl: string | null;
  maintenance: { en: string; ne: string } | null;
}

/** What the gate and Home banner should show. While loading, offline, or if the companion
 * API fails, this is "nothing to show" — the gate never blocks reading on its own failure. */
export function useAppNotice(): AppNotice {
  const { data } = useAppConfig();
  if (!data) return { update: 'current', updateUrl: null, maintenance: null };
  const os = Platform.OS === 'ios' ? 'ios' : 'android';
  const hasMessage = Boolean(data.maintenance_message || data.maintenance_message_np);
  return {
    update: updateStatus(installedVersion, data.min_supported_version?.[os], data.latest_version?.[os]),
    updateUrl: data.update_url?.[os] || null,
    maintenance: hasMessage ? { en: data.maintenance_message, ne: data.maintenance_message_np } : null,
  };
}
