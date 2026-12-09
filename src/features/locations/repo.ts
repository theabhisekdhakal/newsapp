import { db, serialWrite } from '@/db/client';
import type { District, LocationTree, Municipality, MunicipalityType, Province, Ward } from './types';

/** Local-DB access for the location tree (docs/DATABASE.md §2.1). Reads return `null` until
 * the first sync has finished, so callers fall back to the network. */

export const LOCATIONS_SYNCED_KEY = 'locations_synced_at_ms';
export const LOCATIONS_VERSION_KEY = 'locations_version';

export async function getMeta(key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', key);
  return row?.value ?? null;
}

async function setMeta(key: string, value: string): Promise<void> {
  await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, value);
}

/** True once a full tree has been stored (the version is written in the same transaction). */
export async function hasLocalTree(): Promise<boolean> {
  return (await getMeta(LOCATIONS_VERSION_KEY)) !== null;
}

/**
 * Replaces the whole tree in one exclusive transaction: readers on the main connection keep
 * seeing the old tree (or none) until it commits, never a half-written one.
 */
export function replaceLocationTree(tree: LocationTree, now = Date.now()): Promise<void> {
  return serialWrite(() =>
    db.withExclusiveTransactionAsync(async (txn) => {
      for (const table of ['loc_wards', 'loc_municipalities', 'loc_districts', 'loc_provinces']) {
        await txn.runAsync(`DELETE FROM ${table}`);
      }
      const insert = async <T>(sql: string, rows: T[], values: (row: T) => (string | number | null)[]) => {
        const stmt = await txn.prepareAsync(sql);
        try {
          for (const row of rows) await stmt.executeAsync(values(row));
        } finally {
          await stmt.finalizeAsync();
        }
      };
      await insert('INSERT INTO loc_provinces (id, name, name_np, code) VALUES (?, ?, ?, ?)', tree.provinces, (p) => [
        p.id, p.name, p.name_np, p.code,
      ]);
      await insert(
        'INSERT INTO loc_districts (id, province_id, name, name_np, code) VALUES (?, ?, ?, ?, ?)',
        tree.districts,
        (d) => [d.id, d.province, d.name, d.name_np, d.code],
      );
      await insert(
        `INSERT INTO loc_municipalities (id, district_id, name, name_np, code, type, total_wards)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        tree.municipalities,
        (m) => [m.id, m.district, m.name, m.name_np, m.code, m.type, m.total_wards],
      );
      await insert('INSERT INTO loc_wards (id, municipality_id, ward_number) VALUES (?, ?, ?)', tree.wards, (w) => [
        w.id, w.municipality, w.ward_number,
      ]);
      await txn.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', LOCATIONS_VERSION_KEY, tree.version);
      await txn.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', LOCATIONS_SYNCED_KEY, String(now));
    }),
  );
}

/** The server's tree hasn't changed: only record that we checked. */
export function markLocationTreeChecked(now = Date.now()): Promise<void> {
  return serialWrite(() => setMeta(LOCATIONS_SYNCED_KEY, String(now)));
}

// ── Reads (same shapes as the API, so callers can't tell the source apart) ──

interface MunicipalityRow extends Omit<Municipality, 'district' | 'type'> {
  district_id: number;
  type: string;
}

const toMunicipality = (r: MunicipalityRow): Municipality => ({
  id: r.id,
  district: r.district_id,
  name: r.name,
  name_np: r.name_np,
  code: r.code,
  type: r.type as MunicipalityType,
  total_wards: r.total_wards,
});

export async function localProvinces(): Promise<Province[] | null> {
  if (!(await hasLocalTree())) return null;
  return db.getAllAsync<Province>('SELECT id, name, name_np, code FROM loc_provinces ORDER BY code, id');
}

export async function localDistricts(province?: number): Promise<District[] | null> {
  if (!(await hasLocalTree())) return null;
  const rows = await db.getAllAsync<Omit<District, 'province'> & { province_id: number }>(
    province == null
      ? 'SELECT * FROM loc_districts ORDER BY name'
      : 'SELECT * FROM loc_districts WHERE province_id = ? ORDER BY name',
    ...(province == null ? [] : [province]),
  );
  return rows.map(({ province_id, ...d }) => ({ ...d, province: province_id }));
}

export async function localMunicipalities(district: number): Promise<Municipality[] | null> {
  if (!(await hasLocalTree())) return null;
  const rows = await db.getAllAsync<MunicipalityRow>('SELECT * FROM loc_municipalities WHERE district_id = ? ORDER BY name', district);
  return rows.map(toMunicipality);
}

export async function localWards(municipality: number): Promise<Ward[] | null> {
  if (!(await hasLocalTree())) return null;
  return db.getAllAsync<Ward>(
    'SELECT id, municipality_id AS municipality, ward_number FROM loc_wards WHERE municipality_id = ? ORDER BY ward_number',
    municipality,
  );
}

/** A ward with its whole chain, or null if the tree isn't stored or doesn't have it. */
export async function localWardChain(
  wardId: number,
): Promise<{ ward: Ward; municipality: Municipality; district: District; province: Province } | null> {
  if (!(await hasLocalTree())) return null;
  const ward = await db.getFirstAsync<Ward>(
    'SELECT id, municipality_id AS municipality, ward_number FROM loc_wards WHERE id = ?',
    wardId,
  );
  if (!ward) return null;
  const m = await db.getFirstAsync<MunicipalityRow>('SELECT * FROM loc_municipalities WHERE id = ?', ward.municipality);
  if (!m) return null;
  const d = await db.getFirstAsync<Omit<District, 'province'> & { province_id: number }>(
    'SELECT * FROM loc_districts WHERE id = ?',
    m.district_id,
  );
  if (!d) return null;
  const p = await db.getFirstAsync<Province>('SELECT id, name, name_np, code FROM loc_provinces WHERE id = ?', d.province_id);
  if (!p) return null;
  const { province_id, ...district } = d;
  return { ward, municipality: toMunicipality(m), district: { ...district, province: province_id }, province: p };
}
