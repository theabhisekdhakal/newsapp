import type { ReactNode } from 'react';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { useMe } from '@/features/accounts/hooks';
import { capabilitiesOf } from '@/features/accounts/roles';
import { useT } from '@/i18n';

/**
 * Shows admin screens only to a superadmin. UX only — every admin endpoint is
 * IsSuperadmin on the server, so anyone else would just get 403s.
 */
export function AdminOnly({ children }: { children: ReactNode }) {
  const t = useT();
  const me = useMe();
  if (me.isPending && me.fetchStatus !== 'idle') return <LoadingState />;
  if (!capabilitiesOf(me.data).isSuperadmin) return <EmptyState icon="lock-closed-outline" message={t('error')} />;
  return <>{children}</>;
}
