import { jakartaDate } from '../common/time.js';
import { ageInMonths, levelForAge } from './age.js';

const TODAY = '2026-12-29';
const level = (dob: string) => levelForAge(ageInMonths(dob, TODAY));

describe('umur dan level', () => {
  it.each([
    ['tepat 6 tahun', '2020-12-29', 1],
    ['sehari sebelum 6 tahun', '2020-12-30', null],
    ['tepat 8 tahun', '2018-12-29', 2],
    ['sehari sebelum 8 tahun', '2018-12-30', 1],
    ['tepat 11 tahun', '2015-12-29', 3],
    ['sehari sebelum 14 tahun', '2012-12-30', 3],
    ['tepat 14 tahun', '2012-12-29', null],
  ])('%s', (_name, dob, expected) => {
    expect(level(dob)).toBe(expected);
  });

  it('tanggal mengikuti WIB, bukan UTC', () => {
    expect(jakartaDate(new Date('2026-12-28T17:00:00Z'))).toBe('2026-12-29');
    expect(jakartaDate(new Date('2026-12-28T16:59:59Z'))).toBe('2026-12-28');
  });
});
