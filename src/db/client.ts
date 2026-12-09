import * as SQLite from 'expo-sqlite';

/**
 * The app's local database (docs/DATABASE.md §2). Holds copies of server data for
 * offline use plus device-only data (saved articles, read history). The server stays
 * the source of truth.
 */
export const db = SQLite.openDatabaseSync('nepaliawaz.db');

let queue: Promise<unknown> = Promise.resolve();

/**
 * Runs write work one job at a time. Several queries finishing together (feed,
 * breaking, banner) would otherwise open overlapping transactions on the one
 * connection, which SQLite refuses.
 */
export function serialWrite<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}
