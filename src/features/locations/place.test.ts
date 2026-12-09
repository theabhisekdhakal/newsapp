import * as Location from 'expo-location';
import { fetchWithTimeout } from '@/api/http';
import { kv } from '@/lib/storage';
import { locateReader } from './device-location';
import {
  _resetReaderPlaceForTest,
  getWeatherForCoords,
  guessPositionFromIp,
  reverseGeocodePlace,
} from './place';
import * as sources from './sources';

jest.mock('@/api/http', () => ({ fetchWithTimeout: jest.fn() }));
jest.mock('@/lib/storage', () => {
  const store = new Map<string, string>();
  return {
    kv: {
      getString: (k: string) => store.get(k) ?? null,
      setString: (k: string, v: string) => store.set(k, v),
      remove: (k: string) => store.delete(k),
      getJSON: <T,>(k: string) => {
        const raw = store.get(k);
        return raw ? (JSON.parse(raw) as T) : null;
      },
      setJSON: (k: string, v: unknown) => store.set(k, JSON.stringify(v)),
      _clear: () => store.clear(),
    },
  };
});
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  reverseGeocodeAsync: jest.fn(),
}));
jest.mock('./sources', () => ({
  loadDistricts: jest.fn(),
  loadMunicipalities: jest.fn(),
}));

const mFetch = fetchWithTimeout as jest.MockedFunction<typeof fetchWithTimeout>;
const mLocation = Location as jest.Mocked<typeof Location>;
const mSources = sources as jest.Mocked<typeof sources>;

function jsonResponse(body: unknown, ok = true): Response {
  return { ok, json: async () => body } as unknown as Response;
}

beforeEach(() => {
  jest.clearAllMocks();
  _resetReaderPlaceForTest();
  (kv as unknown as { _clear: () => void })._clear();
});

describe('reverseGeocodePlace', () => {
  it('merges Photon English city and Nominatim Nepali name and caches 24h', async () => {
    mFetch.mockImplementation(async (url) => {
      if (url.includes('photon.komoot.io')) {
        return jsonResponse({ features: [{ properties: { city: 'Pokhara', county: 'Kaski' } }] });
      }
      if (url.includes('accept-language=en')) {
        return jsonResponse({ address: { city: 'Pokhara', state_district: 'Kaski', country_code: 'np', country: 'Nepal' } });
      }
      return jsonResponse({ address: { city: 'पोखरा महानगरपालिका', state_district: 'कास्की', country_code: 'np', country: 'नेपाल' } });
    });

    const first = await reverseGeocodePlace(28.2096, 83.9856);
    expect(first).toEqual({
      name: 'पोखरा',
      nameEn: 'Pokhara',
      countryCode: 'np',
      candidates: expect.arrayContaining(['Pokhara', 'Kaski', 'पोखरा महानगरपालिका']),
    });
    expect(mFetch).toHaveBeenCalledTimes(3);

    // Second call hits kv-store cache instead of network.
    const second = await reverseGeocodePlace(28.2096, 83.9856);
    expect(second).toEqual(first);
    expect(mFetch).toHaveBeenCalledTimes(3);
  });

  it('appends country name when outside Nepal', async () => {
    mFetch.mockImplementation(async (url) => {
      if (url.includes('photon.komoot.io')) {
        return jsonResponse({ features: [{ properties: { city: 'London' } }] });
      }
      if (url.includes('accept-language=en')) {
        return jsonResponse({ address: { city: 'City of Westminster', country_code: 'gb', country: 'United Kingdom' } });
      }
      return jsonResponse({ address: { city: 'लण्डन', country_code: 'gb', country: 'संयुक्त अधिराज्य' } });
    });

    const res = await reverseGeocodePlace(51.5074, -0.1278);
    expect(res?.nameEn).toBe('London, United Kingdom');
    expect(res?.name).toBe('लण्डन, संयुक्त अधिराज्य');
    expect(res?.countryCode).toBe('gb');
  });
});

describe('getWeatherForCoords', () => {
  it('reads Open-Meteo temperature, weather code, and timezone and caches', async () => {
    mFetch.mockResolvedValueOnce(
      jsonResponse({
        timezone: 'Asia/Kathmandu',
        current: { temperature_2m: 22.7, weather_code: 1 },
      }),
    );

    const first = await getWeatherForCoords(27.7172, 85.324);
    expect(first).toEqual({ temperatureC: 22.7, weatherCode: 1, timeZone: 'Asia/Kathmandu' });
    const second = await getWeatherForCoords(27.7172, 85.324);
    expect(second).toEqual(first);
    expect(mFetch).toHaveBeenCalledTimes(1);
  });
});

describe('guessPositionFromIp', () => {
  it('returns ip coordinates on success and null on failure', async () => {
    mFetch.mockResolvedValueOnce(jsonResponse({ success: true, latitude: 27.7, longitude: 85.3 }));
    await expect(guessPositionFromIp()).resolves.toEqual({ lat: 27.7, lon: 85.3, source: 'ip' });

    mFetch.mockRejectedValueOnce(new Error('network'));
    await expect(guessPositionFromIp()).resolves.toBeNull();
  });
});

describe('locateReader with Photon/Nominatim fallback', () => {
  it('falls back to remote reverse geocoding when OS reverseGeocodeAsync returns empty', async () => {
    mLocation.requestForegroundPermissionsAsync.mockResolvedValue({ granted: true } as Location.LocationPermissionResponse);
    mLocation.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 27.7172, longitude: 85.324 } } as Location.LocationObject);
    mLocation.reverseGeocodeAsync.mockResolvedValue([]);

    mFetch.mockImplementation(async (url) => {
      if (url.includes('photon.komoot.io')) {
        return jsonResponse({ features: [{ properties: { city: 'Kathmandu', county: 'Kathmandu' } }] });
      }
      if (url.includes('accept-language=en')) {
        return jsonResponse({ address: { city: 'Kathmandu', state_district: 'Kathmandu', country_code: 'np' } });
      }
      return jsonResponse({ address: { city: 'काठमाडौं', state_district: 'काठमाडौं', country_code: 'np' } });
    });

    const district = { id: 10, province: 3, name: 'Kathmandu', name_np: 'काठमाडौं', code: 'KTM' };
    const municipality = {
      id: 101,
      district: 10,
      name: 'Kathmandu Metropolitan City',
      name_np: 'काठमाडौं महानगरपालिका',
      code: 'KTM-1',
      type: 'metropolitan' as const,
      total_wards: 32,
    };
    mSources.loadDistricts.mockResolvedValue([district]);
    mSources.loadMunicipalities.mockResolvedValue([municipality]);

    const res = await locateReader();
    expect(res).toEqual({ status: 'ok', district, municipality });
  });
});
