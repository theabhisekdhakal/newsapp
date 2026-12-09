import { REQUEST_TIMEOUT_MS } from '@/config/constants';
import type { ApiEnvelope } from '@/types/api';
import { ApiError, NetworkError } from './errors';

/** `fetch` with a timeout that also honours a caller's AbortSignal. Throws NetworkError
 * when no response arrives. (`AbortSignal.any` isn't available on every engine.) */
export async function fetchWithTimeout(url: string, init: RequestInit, signal?: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (signal?.aborted) throw error; // a cancelled query, not a network failure
    throw new NetworkError(error);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/** Unwraps Django's `{success, data}` / `{success, error}` envelope. */
export async function readEnvelope<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    throw new ApiError(res.status, text);
  }
  const isEnvelope = json !== null && typeof json === 'object' && 'success' in json;
  if (!isEnvelope) {
    if (!res.ok) throw new ApiError(res.status, json);
    return json as T;
  }
  const envelope = json as ApiEnvelope<T>;
  if (!envelope.success) throw new ApiError(res.status, envelope.error);
  if (!res.ok) throw new ApiError(res.status, envelope.data);
  return envelope.data;
}
