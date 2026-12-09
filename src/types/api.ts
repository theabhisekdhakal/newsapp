/** Response shapes shared by every endpoint — mirrors backend common/renderers.py
 * (EnvelopeJSONRenderer) and common/pagination.py (StandardPagination). */

export type ApiEnvelope<T> = { success: true; data: T } | { success: false; error: unknown };

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
