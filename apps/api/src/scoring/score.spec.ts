import { dyscalculiaTestScore, dyslexiaTestScore, finalResult } from './score.js';

describe('nilai akhir dan label', () => {
  it.each([
    [80, 4, 6, 76, 'BERISIKO'],
    [70, 9, 13, 70, 'BERISIKO'],
    [70, 8, 13, 67, 'RISIKO_RENDAH'],
    [60, 6, 6, 72, 'BERISIKO'],
    [60, 5, 6, 67, 'RISIKO_RENDAH'],
    [100, 0, 13, 70, 'BERISIKO'],
  ])('tes %d, %d Ya dari %d', (test, yes, total, finalScore, riskStatus) => {
    expect(finalResult(test, yes, total)).toMatchObject({ finalScore, riskStatus });
  });

  it('nilai kuesioner dibulatkan 2 desimal hanya untuk ditampilkan', () => {
    expect(finalResult(80, 4, 6).questionnaireScore).toBe(66.67);
  });

  it('tabel disleksia 0 sampai 5 indikator', () => {
    expect([0, 1, 2, 3, 4, 5].map(dyslexiaTestScore)).toEqual([0, 35, 70, 80, 90, 100]);
    expect(() => dyslexiaTestScore(6)).toThrow();
  });

  it('diskalkulia 5 dari 10 menjadi 50', () => {
    expect(dyscalculiaTestScore(5, 10)).toBe(50);
  });
});
