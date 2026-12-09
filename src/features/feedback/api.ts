import { apiFetch } from '@/api/client';
import type { CompanyDetails, EnquiryPayload, FeedbackPayload } from './types';

/** Public — no account needed. */
export function submitFeedback(payload: FeedbackPayload): Promise<unknown> {
  return apiFetch('/feedback/', { method: 'POST', body: payload });
}

/** Public "Contact us" — lands in the superadmin's enquiries inbox. */
export function submitEnquiry(payload: EnquiryPayload): Promise<unknown> {
  return apiFetch('/contact/', { method: 'POST', body: payload });
}

export function getCompanyDetails(signal?: AbortSignal): Promise<CompanyDetails> {
  return apiFetch('/company-details/', { signal });
}
