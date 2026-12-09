import { useSessionStore } from '@/stores/session.store';
import { getAccessToken, jwtExpiry } from './auth-refresh';

jest.mock('@/lib/secure-storage', () => ({
  readTokens: jest.fn(async () => null),
  writeTokens: jest.fn(async () => undefined),
  clearTokens: jest.fn(async () => undefined),
}));

/** An unsigned JWT whose payload has the given expiry (seconds since epoch). */
function jwt(exp: number): string {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'none' })}.${b64({ exp })}.sig`;
}

function jsonResponse(status: number, body: unknown) {
  return { status, ok: status < 300, text: async () => JSON.stringify(body) } as Response;
}

const nowSec = () => Math.floor(Date.now() / 1000);

beforeEach(() => {
  useSessionStore.setState({ tokens: {}, hydrated: true });
  global.fetch = jest.fn();
});

describe('jwtExpiry', () => {
  it('reads exp in ms, or null for garbage', () => {
    expect(jwtExpiry(jwt(1_000))).toBe(1_000_000);
    expect(jwtExpiry('not-a-jwt')).toBeNull();
  });
});

describe('getAccessToken', () => {
  it('returns null when signed out', async () => {
    await expect(getAccessToken('ne')).resolves.toBeNull();
  });

  it('returns a fresh token without refreshing', async () => {
    const access = jwt(nowSec() + 3600);
    useSessionStore.setState({ tokens: { ne: { access, refresh: 'r1' } } });
    await expect(getAccessToken('ne')).resolves.toBe(access);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('shares one refresh between concurrent callers (rotation-safe)', async () => {
    useSessionStore.setState({ tokens: { ne: { access: jwt(nowSec() - 10), refresh: 'r1' } } });
    const fresh = jwt(nowSec() + 1800);
    (global.fetch as jest.Mock).mockResolvedValue(jsonResponse(200, { success: true, data: { access: fresh, refresh: 'r2' } }));

    const results = await Promise.all([getAccessToken('ne'), getAccessToken('ne'), getAccessToken('ne')]);

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(results).toEqual([fresh, fresh, fresh]);
    expect(useSessionStore.getState().tokens.ne).toEqual({ access: fresh, refresh: 'r2' });
  });

  it('signs the edition out when Django rejects the refresh token', async () => {
    useSessionStore.setState({ tokens: { ne: { access: jwt(nowSec() - 10), refresh: 'dead' } } });
    (global.fetch as jest.Mock).mockResolvedValue(jsonResponse(401, { success: false, error: { detail: 'Token is blacklisted' } }));

    await expect(getAccessToken('ne')).resolves.toBeNull();
    expect(useSessionStore.getState().tokens.ne).toBeUndefined();
  });

  it('keeps the session when offline', async () => {
    const stale = jwt(nowSec() - 10);
    useSessionStore.setState({ tokens: { ne: { access: stale, refresh: 'r1' } } });
    (global.fetch as jest.Mock).mockRejectedValue(new TypeError('Network request failed'));

    await expect(getAccessToken('ne')).resolves.toBe(stale);
    expect(useSessionStore.getState().tokens.ne?.refresh).toBe('r1');
  });
});
