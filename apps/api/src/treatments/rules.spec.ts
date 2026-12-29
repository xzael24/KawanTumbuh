import { ModuleType, RiskStatus } from '../common/enums.js';
import { sessionState, sortByPriority, stars } from './rules.js';

// Sesi 1 selesai pukul 23.59 WIB.
const done = new Map([[1, new Date('2027-01-05T23:59:00+07:00')]]);
const at = (time: string) => new Date(time);

describe('kunci sesi', () => {
  it('terkunci pada menit itu, terbuka pukul 00.00 WIB', () => {
    expect(sessionState(2, done, true, at('2027-01-05T23:59:30+07:00'))).toMatchObject({
      status: 'locked',
      reason: 'next_day',
      availableAt: at('2027-01-06T00:00:00+07:00'),
    });
    expect(sessionState(2, done, true, at('2027-01-06T00:00:00+07:00')).status).toBe('available');
  });

  it('TREATMENT_DAILY_LOCK=false membuka langsung', () => {
    expect(sessionState(2, done, false, at('2027-01-05T23:59:30+07:00')).status).toBe('available');
  });

  it('sesi sebelumnya harus selesai', () => {
    expect(sessionState(3, done, false, at('2027-02-01T00:00:00Z'))).toMatchObject({ reason: 'previous_incomplete' });
    expect(sessionState(1, new Map(), true, new Date()).status).toBe('available');
  });
});

it('bintang', () => {
  expect([100, 80, 79, 50, 49, 0].map(stars)).toEqual([3, 3, 2, 2, 1, 1]);
});

describe('prioritas', () => {
  const item = (type: ModuleType, finalScore: number, riskStatus: RiskStatus) => ({ type, finalScore, riskStatus });
  const { DYSCALCULIA, DYSLEXIA, DYSGRAPHIA } = ModuleType;

  it('Berisiko dulu, lalu nilai tertinggi', () => {
    const sorted = sortByPriority([
      item(DYSLEXIA, 78, RiskStatus.BERISIKO),
      item(DYSCALCULIA, 85, RiskStatus.BERISIKO),
      item(DYSGRAPHIA, 40, RiskStatus.RISIKO_RENDAH),
    ]);
    expect(sorted.map((s) => s.type)).toEqual([DYSCALCULIA, DYSLEXIA, DYSGRAPHIA]);
  });

  it('nilai sama: diskalkulia, disleksia, disgrafia', () => {
    const sorted = sortByPriority([DYSGRAPHIA, DYSLEXIA, DYSCALCULIA].map((t) => item(t, 10, RiskStatus.RISIKO_RENDAH)));
    expect(sorted.map((s) => s.type)).toEqual([DYSCALCULIA, DYSLEXIA, DYSGRAPHIA]);
  });
});
