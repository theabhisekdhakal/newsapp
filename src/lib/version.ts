/** `MAJOR.MINOR.PATCH` comparison for the force-update gate. Anything unparsable compares as
 * 0.0.0, so a malformed server value can never lock readers out. */

function parts(version: string | null | undefined): [number, number, number] {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec((version ?? '').trim());
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : [0, 0, 0];
}

/** Negative when `a` is older than `b`, 0 when equal, positive when newer. */
export function compareVersions(a: string | null | undefined, b: string | null | undefined): number {
  const pa = parts(a);
  const pb = parts(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

export type UpdateStatus = 'current' | 'available' | 'required';

/** Where the installed version stands against the server's minimum and latest. */
export function updateStatus(installed: string, minimum: string | undefined, latest: string | undefined): UpdateStatus {
  if (compareVersions(installed, minimum) < 0) return 'required';
  if (compareVersions(installed, latest) < 0) return 'available';
  return 'current';
}
