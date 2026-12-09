// Mirrors backend/calendar_app/serializers.py — RashifalSerializer.

export type RashifalSign =
  | 'mesh'
  | 'brish'
  | 'mithun'
  | 'karkat'
  | 'simha'
  | 'kanya'
  | 'tula'
  | 'brischik'
  | 'dhanu'
  | 'makar'
  | 'kumbha'
  | 'meen';

export type RashifalPeriod = 'daily' | 'weekly' | 'monthly';

export interface Rashifal {
  id: number;
  sign: RashifalSign;
  period: RashifalPeriod;
  /** Nepal-local date, YYYY-MM-DD. */
  date: string;
  prediction_np: string;
  /** May be blank: then the Nepali text is shown. */
  prediction_en: string;
  source: string;
}

/** Display order and names (calendar_app.models.Rashifal.Sign). */
export const RASHIFAL_SIGNS: { sign: RashifalSign; name: string; name_np: string }[] = [
  { sign: 'mesh', name: 'Aries', name_np: 'मेष' },
  { sign: 'brish', name: 'Taurus', name_np: 'वृष' },
  { sign: 'mithun', name: 'Gemini', name_np: 'मिथुन' },
  { sign: 'karkat', name: 'Cancer', name_np: 'कर्कट' },
  { sign: 'simha', name: 'Leo', name_np: 'सिंह' },
  { sign: 'kanya', name: 'Virgo', name_np: 'कन्या' },
  { sign: 'tula', name: 'Libra', name_np: 'तुला' },
  { sign: 'brischik', name: 'Scorpio', name_np: 'वृश्चिक' },
  { sign: 'dhanu', name: 'Sagittarius', name_np: 'धनु' },
  { sign: 'makar', name: 'Capricorn', name_np: 'मकर' },
  { sign: 'kumbha', name: 'Aquarius', name_np: 'कुम्भ' },
  { sign: 'meen', name: 'Pisces', name_np: 'मीन' },
];
