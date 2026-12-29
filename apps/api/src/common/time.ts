/** Semua batas hari dihitung di zona Asia/Jakarta (UTC+7, tanpa daylight saving). */
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Tanggal YYYY-MM-DD di WIB. */
export function jakartaDate(at: Date = new Date()): string {
  return new Date(at.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/** Pukul 00.00 WIB pada hari setelah `at`. */
export function nextJakartaMidnight(at: Date): Date {
  const day = Math.floor((at.getTime() + WIB_OFFSET_MS) / DAY_MS);
  return new Date((day + 1) * DAY_MS - WIB_OFFSET_MS);
}
