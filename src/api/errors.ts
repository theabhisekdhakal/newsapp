import type { Edition } from '@/lib/edition';

/** A non-2xx answer from Django. `payload` is DRF's error body (the envelope's `error`). */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly payload: unknown,
  ) {
    super(`API error ${status}`);
    this.name = 'ApiError';
  }
}

/** The request never got an answer (offline, DNS, timeout). */
export class NetworkError extends Error {
  constructor(public readonly reason?: unknown) {
    super('Network request failed');
    this.name = 'NetworkError';
  }
}

/** An endpoint that needs a login was called without a session. */
export class AuthRequiredError extends Error {
  constructor() {
    super('Sign in required');
    this.name = 'AuthRequiredError';
  }
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

function firstMessage(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    for (const item of value) {
      const msg = firstMessage(item);
      if (msg) return msg;
    }
    return null;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if ('detail' in record) return firstMessage(record.detail);
    for (const [field, inner] of Object.entries(record)) {
      const msg = firstMessage(inner);
      if (msg) return field === 'non_field_errors' ? msg : `${field.replace(/_/g, ' ')}: ${msg}`;
    }
  }
  return null;
}

/** The one line a form shows for a failed request — same idea as the web's `apiErrorMessage`. */
export function apiErrorMessage(error: unknown, edition: Edition): string {
  if (error instanceof NetworkError) {
    return edition === 'ne' ? 'इन्टरनेट जडान छैन। फेरि प्रयास गर्नुहोस्।' : 'No connection. Please try again.';
  }
  if (error instanceof AuthRequiredError) {
    return edition === 'ne' ? 'कृपया लगइन गर्नुहोस्।' : 'Please sign in.';
  }
  if (error instanceof ApiError) {
    const msg = firstMessage(error.payload);
    if (msg) return msg;
    if (error.status >= 500) return edition === 'ne' ? 'सर्भरमा समस्या आयो।' : 'Something went wrong on our side.';
  }
  return edition === 'ne' ? 'केही गडबड भयो।' : 'Something went wrong.';
}
