/** Semua bobot, batas, dan angka sementara (PRD 15). Ubah RULE_VERSION bila aturan nilai berubah. */
export const RULE_VERSION = 'score-2026-12-29';
export const DISCLAIMER = 'Hasil ini adalah skrining awal, bukan diagnosis klinis.';

export const TEST_WEIGHT = 7;
export const QUESTIONNAIRE_WEIGHT = 3;
export const RISK_THRESHOLD = 70;

/** Indeks = jumlah indikator disleksia yang terpicu (0 sampai 5). */
export const DYSLEXIA_TEST_SCORES = [0, 35, 70, 80, 90, 100];

export const SESSION_TTL_MS = 60 * 60 * 1000;
export const PROCESSING_STALE_MS = 2 * 60 * 1000;

export const DYSCALCULIA_TRIALS = 10;
export const DYSCALCULIA_TIME_LIMIT_MS = 10_000;

export const AUDIO_MIN_MS = 5_000;
export const AUDIO_MAX_MS = 60_000;
export const AUDIO_TOLERANCE_MS = 5_000;

export const PHOTO_LONGEST_SIDE = 1000;
export const PHOTO_MIN_BRIGHTNESS = 70;
export const PHOTO_GRID = 8;
export const PHOTO_MIN_SHARPNESS = 60;
export const PHOTO_MIN_CONTRAST = 30;
