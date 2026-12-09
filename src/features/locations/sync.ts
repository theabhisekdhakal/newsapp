import { LOCATION_TREE_MAX_AGE_MS } from '@/config/constants';
import { getLocationTree } from './api';
import * as repo from './repo';

let running: Promise<void> | null = null;

/**
 * Copies the location tree from the companion API into SQLite when it has never been stored
 * or is older than LOCATION_TREE_MAX_AGE_MS (docs/DATABASE.md §4: full download, replace,
 * server wins). One run at a time. Throws on failure; the caller ignores it and the picker
 * keeps reading from the live API until a later launch succeeds.
 */
export function syncLocationTreeIfDue(now = Date.now()): Promise<void> {
  running ??= run(now).finally(() => {
    running = null;
  });
  return running;
}

async function run(now: number): Promise<void> {
  const [syncedAt, version] = await Promise.all([
    repo.getMeta(repo.LOCATIONS_SYNCED_KEY),
    repo.getMeta(repo.LOCATIONS_VERSION_KEY),
  ]);
  if (version !== null && syncedAt !== null && now - Number(syncedAt) < LOCATION_TREE_MAX_AGE_MS) return;

  const tree = await getLocationTree();
  if (tree.provinces.length === 0 || tree.wards.length === 0) return; // never replace with nothing
  if (tree.version === version) {
    await repo.markLocationTreeChecked(now);
    return;
  }
  await repo.replaceLocationTree(tree, now);
}
