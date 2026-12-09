import * as Location from 'expo-location';
import { fetchWithTimeout } from '@/api/http';
import { kv } from '@/lib/storage';

/**
 * Web-parity live reader location, reverse geocoding, and weather (mirrors
 * `frontend/src/lib/reader-position.ts`, `geocode.ts`, and `weather.ts`, plus
 * `docs/API_INTEGRATION.md` §3).
 *
 * Uses free, keyless public endpoints directly (not Django):
 * - ipwho.is for an instant IP-based city guess without prompting for permission
 * - Photon (Komoot) + Nominatim (OpenStreetMap) for bilingual English/Nepali place names
 * - Open-Meteo for current temperature, WMO weather code, and IANA timezone
 */

const IP_LOOKUP_URL = 'https://ipwho.is/?fields=success,latitude,longitude';
const PHOTON_URL = 'https://photon.komoot.io/reverse';
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/reverse';
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE_HEADERS = { 'User-Agent': 'nepali-awaz-mobile/1.0 (weather place name)' };

const GEOCODE_TTL_MS = 24 * 60 * 60_000;
const WEATHER_TTL_MS = 15 * 60_000;

const DEVANAGARI = /[ऀ-ॿ]/;
/** "पोखरा महानगरपालिका" → "पोखरा": municipality type is noise in a compact place label. */
const MUNICIPALITY_SUFFIX = /\s*(उप)?(महा)?नगरपालिका$|\s*गाउँपालिका$/;
const ADDRESS_KEYS = ['city', 'town', 'village', 'municipality', 'suburb', 'city_district', 'county', 'state_district'] as const;

export interface ReaderPosition {
  lat: number;
  lon: number;
  source: 'gps' | 'ip';
}

export interface PlaceWeather {
  temperatureC: number;
  weatherCode: number;
  timeZone: string | null;
}

export interface PlaceResolution {
  name: string;
  nameEn: string;
  countryCode: string | null;
  /** Raw locality/district names from geocoders for matching Nepal districts/municipalities. */
  candidates: string[];
}

export interface ReaderPlace {
  name: string;
  nameEn: string;
  timeZone: string | null;
  weather: { temperatureC: number; weatherCode: number } | null;
  source: 'gps' | 'ip';
}

export type LocationPermission = 'granted' | 'prompt' | 'denied' | 'unknown';

interface CachedEntry<T> {
  at: number;
  value: T;
}

/** ~110 m precision: tells neighbouring municipalities apart without leaking exact coordinates. */
export const roundCoord = (n: number): number => Math.round(n * 1000) / 1000;
/** ~1.1 km precision for Open-Meteo caching (docs/API_INTEGRATION.md §3). */
const roundWeatherCoord = (n: number): number => Math.round(n * 100) / 100;

const inFlightGeocode = new Map<string, Promise<PlaceResolution | null>>();
const inFlightWeather = new Map<string, Promise<PlaceWeather | null>>();

function readKvCache<T>(key: string, maxAgeMs: number): T | null {
  try {
    const entry = kv.getJSON<CachedEntry<T>>(key);
    if (entry && Date.now() - entry.at < maxAgeMs) return entry.value;
  } catch {
    // Storage unavailable in unit tests or transient SQLite issues — continue with network.
  }
  return null;
}

function writeKvCache<T>(key: string, value: T): void {
  try {
    kv.setJSON(key, { at: Date.now(), value } satisfies CachedEntry<T>);
  } catch {
    // Cache writes are best-effort.
  }
}

async function getJson<T>(url: string, headers?: Record<string, string>, signal?: AbortSignal): Promise<T | null> {
  try {
    const res = await fetchWithTimeout(url, { headers }, signal);
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

function buildUrl(base: string, params: Record<string, string | number>): string {
  const qs = Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${base}?${qs}`;
}

interface PhotonResult {
  city: string | null;
  candidates: string[];
}

async function photonCity(lat: number, lon: number, signal?: AbortSignal): Promise<PhotonResult> {
  const url = buildUrl(PHOTON_URL, { lat, lon, lang: 'en' });
  const data = await getJson<{ features?: { properties?: Record<string, string> }[] }>(url, GEOCODE_HEADERS, signal);
  const p = data?.features?.[0]?.properties;
  if (!p) return { city: null, candidates: [] };
  const city =
    p.city ?? (['city', 'town', 'village'].includes(p.type ?? '') && p.name ? p.name : null) ?? p.county ?? p.state ?? null;
  const candidates = [p.county, p.city, p.name, p.district, p.state].filter((v): v is string => Boolean(v));
  return { city, candidates };
}

async function nominatimAddress(lat: number, lon: number, language: 'ne' | 'en', signal?: AbortSignal): Promise<Record<string, string> | null> {
  const url = buildUrl(NOMINATIM_URL, { format: 'jsonv2', lat, lon, zoom: 10, 'accept-language': language });
  const data = await getJson<{ address?: Record<string, string> }>(url, GEOCODE_HEADERS, signal);
  return data?.address ?? null;
}

const settlement = (address: Record<string, string> | null): string | null => {
  if (!address) return null;
  for (const key of ADDRESS_KEYS) if (address[key]) return address[key];
  return null;
};

/**
 * Resolves coordinates into bilingual place names via Photon + Nominatim (cached 24 h in kv-store).
 */
export function reverseGeocodePlace(latitude: number, longitude: number, signal?: AbortSignal): Promise<PlaceResolution | null> {
  const lat = roundCoord(latitude);
  const lon = roundCoord(longitude);
  const key = `place:geo:${lat},${lon}`;

  const cached = readKvCache<PlaceResolution>(key, GEOCODE_TTL_MS);
  if (cached) return Promise.resolve(cached);

  const pending = inFlightGeocode.get(key);
  if (pending) return pending;

  const task = (async (): Promise<PlaceResolution | null> => {
    const [photon, addressEn, addressNp] = await Promise.all([
      photonCity(lat, lon, signal),
      nominatimAddress(lat, lon, 'en', signal),
      nominatimAddress(lat, lon, 'ne', signal),
    ]);
    const cityNameEn = photon.city ?? settlement(addressEn);
    const nominatimNp = settlement(addressNp);
    const cityNameNp =
      nominatimNp && DEVANAGARI.test(nominatimNp) ? nominatimNp.replace(MUNICIPALITY_SUFFIX, '') || nominatimNp : cityNameEn;
    if (!cityNameNp || !cityNameEn) return null;

    const countryCode = (addressEn?.country_code ?? addressNp?.country_code ?? '').toLowerCase() || null;
    const abroad = countryCode !== null && countryCode !== 'np';
    const countryEn = addressEn?.country;
    const countryNp = addressNp?.country ?? countryEn;

    const candidates = Array.from(
      new Set([
        ...photon.candidates,
        ...(addressEn ? [addressEn.state_district, addressEn.county, addressEn.city, addressEn.town, addressEn.municipality, addressEn.village] : []),
        ...(addressNp ? [addressNp.state_district, addressNp.county, addressNp.city, addressNp.town, addressNp.municipality, addressNp.village] : []),
      ].filter((v): v is string => Boolean(v))),
    );

    const resolved: PlaceResolution = {
      name: abroad && countryNp ? `${cityNameNp}, ${countryNp}` : cityNameNp,
      nameEn: abroad && countryEn ? `${cityNameEn}, ${countryEn}` : cityNameEn,
      countryCode,
      candidates,
    };
    writeKvCache(key, resolved);
    return resolved;
  })().finally(() => {
    inFlightGeocode.delete(key);
  });

  inFlightGeocode.set(key, task);
  return task;
}

/**
 * Fetches current weather and IANA timezone from Open-Meteo (cached 15 min in kv-store).
 */
export function getWeatherForCoords(latitude: number, longitude: number, signal?: AbortSignal): Promise<PlaceWeather | null> {
  const lat = roundWeatherCoord(latitude);
  const lon = roundWeatherCoord(longitude);
  const key = `place:weather:${lat},${lon}`;

  const cached = readKvCache<PlaceWeather>(key, WEATHER_TTL_MS);
  if (cached) return Promise.resolve(cached);

  const pending = inFlightWeather.get(key);
  if (pending) return pending;

  const task = (async (): Promise<PlaceWeather | null> => {
    const url = buildUrl(WEATHER_URL, {
      latitude: lat,
      longitude: lon,
      current: 'temperature_2m,weather_code',
      timezone: 'auto',
    });
    const data = await getJson<{
      current?: { temperature_2m?: number; weather_code?: number };
      timezone?: string;
    }>(url, undefined, signal);
    const temp = data?.current?.temperature_2m;
    const code = data?.current?.weather_code;
    if (typeof temp !== 'number' || typeof code !== 'number') return null;
    const weather: PlaceWeather = {
      temperatureC: temp,
      weatherCode: code,
      timeZone: data?.timezone ?? null,
    };
    writeKvCache(key, weather);
    return weather;
  })().finally(() => {
    inFlightWeather.delete(key);
  });

  inFlightWeather.set(key, task);
  return task;
}

/** Approximate coordinates from the reader's IP (no permission required). */
export async function guessPositionFromIp(signal?: AbortSignal): Promise<ReaderPosition | null> {
  const body = await getJson<{ success?: boolean; latitude?: number; longitude?: number }>(IP_LOOKUP_URL, undefined, signal);
  if (body?.success && typeof body.latitude === 'number' && typeof body.longitude === 'number') {
    return { lat: body.latitude, lon: body.longitude, source: 'ip' };
  }
  return null;
}

// ── Shared reactive reader-place store (mirrors frontend/src/lib/reader-position.ts) ──

let currentPosition: ReaderPosition | null = null;
let currentPlace: ReaderPlace | null = null;
let currentPermission: LocationPermission = 'unknown';
let started = false;
let subscriberCount = 0;
let weatherTimer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

export interface ReaderPlaceSnapshot {
  place: ReaderPlace | null;
  position: ReaderPosition | null;
  permission: LocationPermission;
}

let snapshot: ReaderPlaceSnapshot = {
  place: currentPlace,
  position: currentPosition,
  permission: currentPermission,
};

function notify(): void {
  snapshot = { place: currentPlace, position: currentPosition, permission: currentPermission };
  listeners.forEach((listener) => listener());
}

async function resolvePosition(pos: ReaderPosition): Promise<void> {
  const [geo, weather] = await Promise.all([
    reverseGeocodePlace(pos.lat, pos.lon),
    getWeatherForCoords(pos.lat, pos.lon),
  ]);
  // A newer position (e.g. GPS replacing IP) may have arrived while these requests were in flight.
  if (pos !== currentPosition || !geo) return;
  currentPlace = {
    name: geo.name,
    nameEn: geo.nameEn,
    timeZone: weather?.timeZone ?? null,
    weather: weather ? { temperatureC: weather.temperatureC, weatherCode: weather.weatherCode } : null,
    source: pos.source,
  };
  notify();
}

function publishPosition(next: ReaderPosition): void {
  if (currentPosition?.source === 'gps' && next.source === 'ip') return;
  if (
    currentPosition &&
    currentPosition.source === next.source &&
    roundCoord(currentPosition.lat) === roundCoord(next.lat) &&
    roundCoord(currentPosition.lon) === roundCoord(next.lon)
  ) {
    return;
  }
  currentPosition = next;
  notify();
  void resolvePosition(next);
}

async function fetchGpsPosition(): Promise<boolean> {
  try {
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    publishPosition({ lat: pos.coords.latitude, lon: pos.coords.longitude, source: 'gps' });
    return true;
  } catch {
    return false;
  }
}

async function bootstrap(): Promise<void> {
  void guessPositionFromIp().then((ipPos) => {
    if (ipPos) publishPosition(ipPos);
  });

  try {
    const perm = await Location.getForegroundPermissionsAsync();
    currentPermission = perm.granted ? 'granted' : perm.canAskAgain === false ? 'denied' : 'prompt';
    notify();
    if (perm.granted) await fetchGpsPosition();
  } catch {
    // Location services unavailable on device — keep IP guess.
  }
}

/** Prompts for foreground GPS permission (if needed) and updates the live place to GPS. */
export async function requestPreciseLocation(): Promise<boolean> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      currentPermission = perm.canAskAgain === false ? 'denied' : 'prompt';
      notify();
      return false;
    }
    currentPermission = 'granted';
    notify();
    return await fetchGpsPosition();
  } catch {
    return false;
  }
}

export function subscribeReaderPlace(listener: () => void): () => void {
  listeners.add(listener);
  subscriberCount += 1;
  if (!started) {
    started = true;
    void bootstrap();
  }
  if (weatherTimer === null) {
    weatherTimer = setInterval(() => {
      if (currentPosition) void resolvePosition(currentPosition);
    }, WEATHER_TTL_MS);
  }
  return () => {
    listeners.delete(listener);
    subscriberCount = Math.max(0, subscriberCount - 1);
    if (subscriberCount === 0 && weatherTimer !== null) {
      clearInterval(weatherTimer);
      weatherTimer = null;
    }
  };
}

export function getReaderPlaceSnapshot(): ReaderPlaceSnapshot {
  return snapshot;
}

/** Test-only reset for clean unit test isolation. */
export function _resetReaderPlaceForTest(): void {
  currentPosition = null;
  currentPlace = null;
  currentPermission = 'unknown';
  started = false;
  subscriberCount = 0;
  if (weatherTimer !== null) {
    clearInterval(weatherTimer);
    weatherTimer = null;
  }
  inFlightGeocode.clear();
  inFlightWeather.clear();
  snapshot = { place: null, position: null, permission: 'unknown' };
}
