import { articles } from './articles.js';
import { questionnaireItems } from './questionnaire-items.js';
import { recommendations } from './recommendations.js';
import { screeningItems } from './screening-items.js';
import { treatmentPrograms } from './treatment-programs.js';
import { treatmentSessions } from './treatment-sessions.js';

const of = (type: string) => screeningItems.filter((item) => item.moduleType === type);
const LEVELS = [1, 2, 3];

/** Hitung ulang "a + b", "a − b", atau "a × b". */
function solve(text: string): number {
  const [, a, op, b] = text.match(/^(\d+) ([+−×]) (\d+)$/)!;
  return op === '+' ? +a + +b : op === '−' ? +a - +b : +a * +b;
}

describe('data awal', () => {
  it('jumlah baris', () => {
    expect(of('dyslexia')).toHaveLength(18);
    expect(of('dyscalculia')).toHaveLength(90);
    expect(of('dysgraphia')).toHaveLength(9);
    expect(questionnaireItems).toHaveLength(26);
    expect(recommendations).toHaveLength(6);
    expect(treatmentPrograms).toHaveLength(3);
    expect(treatmentSessions).toHaveLength(63);
    expect(articles).toHaveLength(12);
  });

  it('tiap soal diskalkulia punya 4 pilihan berbeda yang memuat jawaban benar', () => {
    for (const item of of('dyscalculia')) {
      expect(new Set(item.options).size).toBe(4);
      expect(item.options).toContain(item.correctAnswer);
      if (item.itemType === 'operasi') expect(solve(item.text!)).toBe(item.correctAnswer);
      else expect(item.dotCount).toBe(item.correctAnswer);
    }
  });

  it('tiap level punya slot 1 sampai 10 dengan 3 variasi', () => {
    for (const level of LEVELS) {
      for (let slot = 1; slot <= 10; slot++) {
        const variants = of('dyscalculia').filter((i) => i.level === level && i.slot === slot);
        expect(variants).toHaveLength(3);
        expect(variants.every((v) => v.itemType === (slot <= 6 ? 'hitung' : 'operasi'))).toBe(true);
        expect(new Set(variants.map((v) => v.dotCount)).size).toBe(1);
      }
    }
  });

  it('teks baca 8, 16, dan 24 kata', () => {
    for (const item of of('dyslexia')) {
      expect(item.text!.split(/\s+/)).toHaveLength(item.level! * 8);
    }
  });

  it('kuesioner 13, 7, dan 6 soal berurutan', () => {
    const count = (type: string) => questionnaireItems.filter((i) => i.moduleType === type).length;
    expect([count('dyslexia'), count('dysgraphia'), count('dyscalculia')]).toEqual([13, 7, 6]);
    expect(questionnaireItems.map((i) => i.itemNo)).toEqual(Array.from({ length: 26 }, (_, i) => i + 1));
  });

  it('nomor soal unik per gangguan, sesi unik per urutan, slug unik', () => {
    const unique = (keys: string[]) => expect(new Set(keys).size).toBe(keys.length);
    unique(screeningItems.map((i) => `${i.moduleType}-${i.itemNo}`));
    unique(treatmentSessions.map((s) => `${s.programType}-${s.level}-${s.sortOrder}`));
    unique(recommendations.map((r) => `${r.moduleType}-${r.riskStatus}`));
    unique(articles.map((a) => a.slug));
    expect(treatmentSessions.every((s) => s.title && s.questionTypes.length > 0)).toBe(true);
  });
});
