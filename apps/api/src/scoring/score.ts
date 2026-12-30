import { RiskStatus } from '../common/enums.js';
import { DYSLEXIA_TEST_SCORES, QUESTIONNAIRE_WEIGHT, RISK_THRESHOLD, TEST_WEIGHT } from './constants.js';

export const round2 = (value: number): number => Math.round(value * 100) / 100;

export function dyslexiaTestScore(indicators: number): number {
  const score = DYSLEXIA_TEST_SCORES[indicators];
  if (score === undefined) throw new Error(`Jumlah indikator disleksia tidak valid: ${indicators}`);
  return score;
}

export const dyscalculiaTestScore = (problems: number, trials: number): number =>
  round2((problems / trials) * 100);

export interface FinalResult {
  questionnaireScore: number;
  finalScore: number;
  riskStatus: RiskStatus;
}

/**
 * Nilai akhir dihitung dari nilai kuesioner yang belum dibulatkan, dibulatkan ke
 * bilangan bulat, baru dibandingkan dengan batas, supaya angka tampil cocok dengan label.
 */
export function finalResult(testScore: number, yes: number, total: number): FinalResult {
  if (total <= 0) throw new Error('Kelompok kuesioner kosong');
  // Satu pembagian di akhir menghindari galat pecahan di sekitar batas.
  const finalScore = Math.round(
    (TEST_WEIGHT * testScore * total + QUESTIONNAIRE_WEIGHT * yes * 100) /
      ((TEST_WEIGHT + QUESTIONNAIRE_WEIGHT) * total),
  );
  return {
    questionnaireScore: round2((yes / total) * 100),
    finalScore,
    riskStatus: finalScore >= RISK_THRESHOLD ? RiskStatus.BERISIKO : RiskStatus.RISIKO_RENDAH,
  };
}
