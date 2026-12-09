import { compareVersions, updateStatus } from './version';

describe('compareVersions', () => {
  it('compares numerically, not as text', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBeGreaterThan(0);
    expect(compareVersions('0.1.0', '0.1.0')).toBe(0);
    expect(compareVersions('0.1.0', '0.2.0')).toBeLessThan(0);
  });
  it('treats malformed values as 0.0.0', () => {
    expect(compareVersions('1.0.0', 'garbage')).toBeGreaterThan(0);
    expect(compareVersions(undefined, '0.0.0')).toBe(0);
  });
});

describe('updateStatus', () => {
  it('requires an update below the minimum', () => {
    expect(updateStatus('0.1.0', '0.2.0', '0.3.0')).toBe('required');
  });
  it('offers an update below the latest', () => {
    expect(updateStatus('0.2.0', '0.2.0', '0.3.0')).toBe('available');
  });
  it('is current otherwise, and never blocks on bad server data', () => {
    expect(updateStatus('0.3.0', '0.2.0', '0.3.0')).toBe('current');
    expect(updateStatus('0.1.0', '', undefined)).toBe('current');
  });
});
