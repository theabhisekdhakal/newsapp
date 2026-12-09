import { apiFetch } from '@/api/client';
import type { Device, DeviceRegistration } from './types';

/** POST /devices/ on the companion API — upsert by push token. Signed in attaches the
 * device to the account; signed out detaches it. Used once push lands (roadmap Phase 3). */
export function registerDevice(payload: DeviceRegistration): Promise<Device> {
  return apiFetch('/devices/', { method: 'POST', service: 'mobile', auth: 'optional', body: payload, edition: payload.edition });
}

/** POST /devices/unregister/ — stop pushes to this device. The token stays in the body,
 * never the URL, so it isn't written to access logs. */
export function unregisterDevice(token: string): Promise<void> {
  return apiFetch('/devices/unregister/', { method: 'POST', service: 'mobile', auth: 'optional', body: { token } });
}
