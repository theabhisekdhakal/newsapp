import {
  compactNumber,
  formatDateTime,
  nepalTodayIso,
  pick,
  relativeTime,
  temperatureLabel,
  toDevanagariDigits,
  weatherLabel,
} from './format';

describe('pick', () => {
  it('prefers the Nepali field on the Nepali edition when present', () => {
    expect(pick('Hello', 'नमस्ते', 'ne')).toBe('नमस्ते');
    expect(pick('Hello', '', 'ne')).toBe('Hello');
    expect(pick('Hello', 'नमस्ते', 'en')).toBe('Hello');
  });
});

describe('toDevanagariDigits', () => {
  it('converts every digit', () => {
    expect(toDevanagariDigits('2082-05-18')).toBe('२०८२-०५-१८');
  });
});

describe('relativeTime', () => {
  const now = Date.parse('2026-11-29T12:00:00Z');
  it('reads recent times as just now', () => {
    expect(relativeTime('2026-11-29T11:59:30Z', 'en', now)).toBe('just now');
    expect(relativeTime('2026-11-29T11:59:30Z', 'ne', now)).toBe('भर्खरै');
  });
  it('uses the largest whole unit', () => {
    expect(relativeTime('2026-11-29T11:55:00Z', 'en', now)).toBe('5 minutes ago');
    expect(relativeTime('2026-11-29T11:00:00Z', 'en', now)).toBe('1 hour ago');
    expect(relativeTime('2026-11-27T12:00:00Z', 'ne', now)).toBe('२ दिन अगाडि');
  });
  it('treats future timestamps (clock skew) as just now', () => {
    expect(relativeTime('2026-11-29T12:05:00Z', 'en', now)).toBe('just now');
  });
  it('is empty for missing or invalid input', () => {
    expect(relativeTime(null, 'en', now)).toBe('');
    expect(relativeTime('not a date', 'en', now)).toBe('');
  });
});

describe('Nepal time', () => {
  it('shifts by +05:45 across the date line', () => {
    // 18:20 UTC is 00:05 the next day in Nepal.
    expect(nepalTodayIso(new Date('2026-11-29T18:20:00Z'))).toBe('2026-11-30');
    expect(nepalTodayIso(new Date('2026-11-29T18:10:00Z'))).toBe('2026-11-29');
  });
  it('formats in Nepal time', () => {
    expect(formatDateTime('2026-10-05T11:00:00Z', 'en')).toBe('5 Oct 2026, 4:45 PM');
  });
});

describe('compactNumber', () => {
  it('uses K/M in English and hajar/lakh in Nepali', () => {
    expect(compactNumber(950, 'en')).toBe('950');
    expect(compactNumber(1200, 'en')).toBe('1.2K');
    expect(compactNumber(3_400_000, 'en')).toBe('3.4M');
    expect(compactNumber(1200, 'ne')).toBe('१.२ हजार');
    expect(compactNumber(250_000, 'ne')).toBe('२.५ लाख');
  });
});

describe('weather formatting', () => {
  it('formats weather codes and temperatures in both editions', () => {
    expect(weatherLabel(0, 'en')).toBe('Clear');
    expect(weatherLabel(0, 'ne')).toBe('सफा');
    expect(weatherLabel(63, 'en')).toBe('Rain');
    expect(weatherLabel(63, 'ne')).toBe('वर्षा');
    expect(temperatureLabel(24.4, 'en')).toBe('24°C');
    expect(temperatureLabel(24.4, 'ne')).toBe('२४°C');
  });
});
