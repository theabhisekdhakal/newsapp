import { useMutation, useQuery } from '@tanstack/react-query';
import { useEdition } from '@/stores/preferences.store';
import * as api from './api';
import type { EnquiryPayload, FeedbackPayload } from './types';

export function useSubmitFeedback() {
  const edition = useEdition();
  return useMutation({ mutationFn: (p: Omit<FeedbackPayload, 'edition'>) => api.submitFeedback({ ...p, edition }) });
}

export function useSubmitEnquiry() {
  const edition = useEdition();
  return useMutation({ mutationFn: (p: Omit<EnquiryPayload, 'edition'>) => api.submitEnquiry({ ...p, edition }) });
}

/** One row with bilingual fields, the same for both editions — so not edition-keyed. */
export function useCompanyDetails() {
  return useQuery({
    queryKey: ['company-details'],
    queryFn: ({ signal }) => api.getCompanyDetails(signal),
    staleTime: 60 * 60_000,
  });
}
