/**
 * The only place presentation formatting happens (docs/ARCHITECTURE.md §2.1).
 * The API returns ISO timestamps and bilingual pairs; this file turns them into
 * what a reader sees.
 *
 * Nothing here relies on `Intl` — Hermes's Intl coverage (time zones, the `ne`
 * locale, RelativeTimeFormat) varies by platform and engine version, so Nepal
 * time and Nepali words are computed by hand.
 */
import type { Edition } from './edition';

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

export function toDevanagariDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => DEVANAGARI_DIGITS[Number(d)]);
}

/** Digits in the edition's script. */
export function localDigits(value: string | number, edition: Edition): string {
  return edition === 'ne' ? toDevanagariDigits(value) : String(value);
}

/**
 * Picks the field to show. On the Nepali edition `title` already holds Nepali
 * text for most articles, so `_np` wins only when present — same rule as the web's
 * `pickBilingual`.
 */
export function pick(en: string | null | undefined, np: string | null | undefined, edition: Edition): string {
  if (edition === 'ne' && np) return np;
  return en ?? '';
}

type Unit = 'year' | 'month' | 'week' | 'day' | 'hour' | 'minute';
const DIVISIONS: [Unit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];
const UNIT_NE: Record<Unit, string> = {
  year: 'वर्ष',
  month: 'महिना',
  week: 'हप्ता',
  day: 'दिन',
  hour: 'घण्टा',
  minute: 'मिनेट',
};

/** "5 minutes ago" / "५ मिनेट अगाडि". Future times (clock skew) read as "just now". */
export function relativeTime(iso: string | null | undefined, edition: Edition, now: number = Date.now()): string {
  if (!iso) return '';
  const seconds = Math.round((now - new Date(iso).getTime()) / 1000);
  if (!Number.isFinite(seconds)) return '';
  if (seconds < 60) return edition === 'ne' ? 'भर्खरै' : 'just now';
  for (const [unit, size] of DIVISIONS) {
    if (seconds >= size) {
      const n = Math.floor(seconds / size);
      if (edition === 'ne') return `${toDevanagariDigits(n)} ${UNIT_NE[unit]} अगाडि`;
      return `${n} ${unit}${n === 1 ? '' : 's'} ago`;
    }
  }
  return '';
}

/** Nepal is UTC+05:45 all year (no DST). */
const NEPAL_OFFSET_MS = (5 * 60 + 45) * 60 * 1000;

/** The wall-clock parts of an instant in Nepal time. */
export function nepalParts(date: Date): { year: number; month: number; day: number; hour: number; minute: number } {
  const shifted = new Date(date.getTime() + NEPAL_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(), // 0-based
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

/** Today's date in Nepal as `YYYY-MM-DD` — what the API means by "today" (rashifal, calendar). */
export function nepalTodayIso(now: Date = new Date()): string {
  const p = nepalParts(now);
  return `${p.year}-${String(p.month + 1).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "5 Oct 2026, 4:45 PM" in Nepal time (AD calendar; Devanagari digits on the Nepali edition). */
export function formatDateTime(iso: string | null | undefined, edition: Edition): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const p = nepalParts(date);
  const hour12 = p.hour % 12 || 12;
  const minute = String(p.minute).padStart(2, '0');
  if (edition === 'ne') {
    const period = p.hour < 12 ? 'बिहान' : p.hour < 17 ? 'दिउँसो' : 'साँझ';
    return `${toDevanagariDigits(p.year)}-${toDevanagariDigits(String(p.month + 1).padStart(2, '0'))}-${toDevanagariDigits(String(p.day).padStart(2, '0'))}, ${period} ${toDevanagariDigits(`${hour12}:${minute}`)}`;
  }
  return `${p.day} ${MONTHS_EN[p.month]} ${p.year}, ${hour12}:${minute} ${p.hour < 12 ? 'AM' : 'PM'}`;
}

const oneDecimal = (n: number) => n.toFixed(1).replace(/\.0$/, '');

/** Compact count for views: 1.2K · 3.4M / १.२ हजार · ३.४ लाख (Nepali counts in lakhs). */
export function compactNumber(n: number, edition: Edition): string {
  if (n < 1000) return localDigits(n, edition);
  if (edition === 'ne') {
    return n >= 100_000
      ? `${toDevanagariDigits(oneDecimal(n / 100_000))} लाख`
      : `${toDevanagariDigits(oneDecimal(n / 1000))} हजार`;
  }
  return n >= 1_000_000 ? `${oneDecimal(n / 1_000_000)}M` : `${oneDecimal(n / 1000)}K`;
}

/** WMO weather interpretation code (Open-Meteo `weather_code`) in the edition's language. */
export function weatherLabel(code: number, edition: Edition): string {
  if (code === 0) return edition === 'ne' ? 'सफा' : 'Clear';
  if (code >= 1 && code <= 3) return edition === 'ne' ? 'बादल लागेको' : 'Cloudy';
  if (code === 45 || code === 48) return edition === 'ne' ? 'कुहिरो' : 'Fog';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return edition === 'ne' ? 'वर्षा' : 'Rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return edition === 'ne' ? 'हिउँ' : 'Snow';
  if (code >= 95) return edition === 'ne' ? 'चट्याङसहित वर्षा' : 'Thunderstorm';
  return edition === 'ne' ? 'मौसम' : 'Weather';
}

/** Rounded temperature formatted in the edition's digits (e.g. "24°C" / "२४°C"). */
export function temperatureLabel(temperatureC: number, edition: Edition): string {
  return `${localDigits(Math.round(temperatureC), edition)}°C`;
}
