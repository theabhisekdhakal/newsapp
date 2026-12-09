import { env } from '@/config/env';
import { apiFetch } from './client';

jest.mock('@/stores/preferences.store', () => ({ currentEdition: () => 'ne' }));
jest.mock('./auth-refresh', () => ({ getAccessToken: jest.fn(async () => 'access-token') }));

const ok = { status: 200, ok: true, text: async () => JSON.stringify({ success: true, data: { ok: 1 } }) } as Response;

describe('apiFetch service routing', () => {
  const fetchMock = jest.fn(async (_url: string, _init?: RequestInit) => ok);
  beforeEach(() => {
    fetchMock.mockClear();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it('calls the live API by default', async () => {
    await apiFetch('/news/', { editioned: true });
    expect(fetchMock.mock.calls[0][0]).toBe(`${env.apiBaseUrl}/news/?edition=ne`);
  });

  it('calls the companion API with service: mobile, carrying the same bearer token', async () => {
    await expect(apiFetch('/devices/', { service: 'mobile', method: 'POST', auth: 'optional', body: {} })).resolves.toEqual({ ok: 1 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${env.mobileApiBaseUrl}/devices/`);
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer access-token');
  });
});
