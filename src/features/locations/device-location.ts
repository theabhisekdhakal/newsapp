import * as Location from 'expo-location';
import { reverseGeocodePlace } from './place';
import { loadDistricts, loadMunicipalities } from './sources';
import type { District, Municipality } from './types';

export type LocateResult =
  | { status: 'denied' }
  | { status: 'unavailable' }
  | { status: 'outside' }
  | { status: 'ok'; district: District; municipality: Municipality | null };

/** "Kathmandu Metropolitan City" / "Lalitpur Sub-Metropolitan" → "kathmandu" / "lalitpur". */
function normalise(name: string | null | undefined): string {
  return (name ?? '')
    .toLowerCase()
    .replace(/\b(metropolitan|sub-metropolitan|sub metropolitan|rural|municipality|city|district|gaunpalika|nagarpalika)\b/g, '')
    .replace(/(उप)?(महा)?नगरपालिका|गाउँपालिका|जिल्ला/g, '')
    .replace(/[^a-zऀ-ॿ]+/g, ' ')
    .trim();
}

function sameName(a: string, b: string): boolean {
  return a.length > 0 && b.length > 0 && (a === b || a.startsWith(b) || b.startsWith(a));
}

async function matchNepalPlace(
  districtCandidates: string[],
  municipalityCandidates: string[],
): Promise<{ district: District; municipality: Municipality | null } | null> {
  if (districtCandidates.length === 0) return null;
  const districts = await loadDistricts();
  const district = districts.find((d) =>
    districtCandidates.some((c) => sameName(normalise(d.name), c) || sameName(normalise(d.name_np), c)),
  );
  if (!district) return null;

  const municipalities = await loadMunicipalities(district.id);
  const municipality =
    municipalities.find((m) =>
      municipalityCandidates.some((c) => sameName(normalise(m.name), c) || sameName(normalise(m.name_np), c)),
    ) ?? null;

  return { district, municipality };
}

/**
 * GPS → on-device reverse geocode (falling back to Photon + Nominatim when the OS geocoder
 * is unavailable or incomplete) → the matching district (and municipality when named).
 * Ward boundaries can't be known this way, so the reader still confirms the ward number.
 */
export async function locateReader(): Promise<LocateResult> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return { status: 'denied' };

  let coords: { latitude: number; longitude: number };
  try {
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    coords = position.coords;
  } catch {
    return { status: 'unavailable' };
  }

  let osPlace: Location.LocationGeocodedAddress | undefined;
  try {
    osPlace = (await Location.reverseGeocodeAsync(coords))[0];
  } catch {
    osPlace = undefined;
  }

  if (osPlace) {
    if (osPlace.isoCountryCode && osPlace.isoCountryCode.toUpperCase() !== 'NP') return { status: 'outside' };
    const districtCandidates = [osPlace.subregion, osPlace.district, osPlace.city, osPlace.region].map(normalise).filter(Boolean);
    const cityCandidates = [osPlace.city, osPlace.district, osPlace.name].map(normalise).filter(Boolean);
    const matched = await matchNepalPlace(districtCandidates, cityCandidates);
    if (matched) return { status: 'ok', ...matched };
  }

  // Fallback to Photon + Nominatim (web-parity geocoding) when OS geocoding fails or misses.
  const remotePlace = await reverseGeocodePlace(coords.latitude, coords.longitude);
  if (!remotePlace) return { status: 'unavailable' };
  if (remotePlace.countryCode && remotePlace.countryCode !== 'np') return { status: 'outside' };

  const remoteCandidates = [remotePlace.nameEn, remotePlace.name, ...remotePlace.candidates].map(normalise).filter(Boolean);
  const matched = await matchNepalPlace(remoteCandidates, remoteCandidates);
  return matched ? { status: 'ok', ...matched } : { status: 'unavailable' };
}
