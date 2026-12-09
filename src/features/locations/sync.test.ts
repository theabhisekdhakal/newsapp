import { LOCATION_TREE_MAX_AGE_MS } from '@/config/constants';
import * as api from './api';
import * as repo from './repo';
import { loadProvinces } from './sources';
import { syncLocationTreeIfDue } from './sync';
import type { LocationTree } from './types';

jest.mock('./repo', () => ({
  LOCATIONS_SYNCED_KEY: 'locations_synced_at_ms',
  LOCATIONS_VERSION_KEY: 'locations_version',
  getMeta: jest.fn(),
  replaceLocationTree: jest.fn(async () => undefined),
  markLocationTreeChecked: jest.fn(async () => undefined),
  localProvinces: jest.fn(),
}));
jest.mock('./api', () => ({ getLocationTree: jest.fn(), listProvinces: jest.fn() }));

const mRepo = repo as jest.Mocked<typeof repo>;
const mApi = api as jest.Mocked<typeof api>;
const NOW = 1_800_000_000_000;

const tree = (version: string): LocationTree => ({
  provinces: [{ id: 1, name: 'Koshi', name_np: 'कोशी', code: 'P1' }],
  districts: [],
  municipalities: [],
  wards: [{ id: 4, municipality: 3, ward_number: 1 }],
  version,
  fetched_at: '2026-11-30T00:00:00Z',
});

function storedMeta(syncedAt: number | null, version: string | null) {
  mRepo.getMeta.mockImplementation(async (key) =>
    key === repo.LOCATIONS_SYNCED_KEY ? (syncedAt === null ? null : String(syncedAt)) : version,
  );
}

beforeEach(() => jest.clearAllMocks());

describe('syncLocationTreeIfDue', () => {
  it('downloads and stores the tree on first run', async () => {
    storedMeta(null, null);
    mApi.getLocationTree.mockResolvedValue(tree('v1'));
    await syncLocationTreeIfDue(NOW);
    expect(mRepo.replaceLocationTree).toHaveBeenCalledWith(tree('v1'), NOW);
  });

  it('does nothing while the stored tree is fresh', async () => {
    storedMeta(NOW - 1000, 'v1');
    await syncLocationTreeIfDue(NOW);
    expect(mApi.getLocationTree).not.toHaveBeenCalled();
  });

  it('only records the check when the server version is unchanged', async () => {
    storedMeta(NOW - LOCATION_TREE_MAX_AGE_MS - 1, 'v1');
    mApi.getLocationTree.mockResolvedValue(tree('v1'));
    await syncLocationTreeIfDue(NOW);
    expect(mRepo.markLocationTreeChecked).toHaveBeenCalledWith(NOW);
    expect(mRepo.replaceLocationTree).not.toHaveBeenCalled();
  });

  it('never replaces the tree with an empty one', async () => {
    storedMeta(null, null);
    mApi.getLocationTree.mockResolvedValue({ ...tree('v2'), wards: [] });
    await syncLocationTreeIfDue(NOW);
    expect(mRepo.replaceLocationTree).not.toHaveBeenCalled();
  });

  it('lets a failed download reject so a later launch retries', async () => {
    storedMeta(null, null);
    mApi.getLocationTree.mockRejectedValue(new Error('offline'));
    await expect(syncLocationTreeIfDue(NOW)).rejects.toThrow('offline');
    expect(mRepo.replaceLocationTree).not.toHaveBeenCalled();
  });
});

describe('local-first reads', () => {
  it('uses SQLite when the tree is stored', async () => {
    mRepo.localProvinces.mockResolvedValue(tree('v1').provinces);
    await expect(loadProvinces()).resolves.toEqual(tree('v1').provinces);
    expect(mApi.listProvinces).not.toHaveBeenCalled();
  });

  it('falls back to the live API before the first sync, or if SQLite fails', async () => {
    mApi.listProvinces.mockResolvedValue([]);
    mRepo.localProvinces.mockResolvedValueOnce(null);
    await loadProvinces();
    mRepo.localProvinces.mockRejectedValueOnce(new Error('db'));
    await loadProvinces();
    expect(mApi.listProvinces).toHaveBeenCalledTimes(2);
  });
});
