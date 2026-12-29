export type Level = 1 | 2 | 3;

export const MIN_AGE_MONTHS = 72;
export const MAX_AGE_MONTHS = 167;

/** Umur dalam bulan penuh. Kedua tanggal berbentuk YYYY-MM-DD. */
export function ageInMonths(dateOfBirth: string, today: string): number {
  const [by, bm, bd] = dateOfBirth.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  return (ty - by) * 12 + (tm - bm) - (td < bd ? 1 : 0);
}

/** null bila umur di luar 6,0 sampai 13,11 tahun. */
export function levelForAge(months: number): Level | null {
  if (months < MIN_AGE_MONTHS || months > MAX_AGE_MONTHS) return null;
  if (months <= 95) return 1;
  if (months <= 131) return 2;
  return 3;
}
