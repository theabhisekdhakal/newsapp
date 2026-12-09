import { useMutation } from '@tanstack/react-query';
import { useUpdateMe } from '@/features/accounts/hooks';
import { useEdition, usePreferencesStore, type SavedWard } from '@/stores/preferences.store';
import { useIsSignedIn } from '@/stores/session.store';

/**
 * Saves the reader's ward on the device, and on their account when signed in so the
 * web and other devices share it (docs/ARCHITECTURE.md §8). The device copy is saved
 * even if the account update fails (offline) — the feed works either way.
 */
export function useSaveWard() {
  const edition = useEdition();
  const signedIn = useIsSignedIn(edition);
  const setWard = usePreferencesStore((s) => s.setWard);
  const updateMe = useUpdateMe();
  return useMutation({
    mutationFn: async (ward: SavedWard) => {
      setWard(ward);
      if (signedIn) await updateMe.mutateAsync({ ward: ward.id }).catch(() => undefined);
      return ward;
    },
  });
}
