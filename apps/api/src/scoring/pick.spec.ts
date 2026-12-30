import { pickItems } from './pick.js';

const pool = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
const ids = (items: { id: string }[]) => items.map((i) => i.id).sort();

it('menghindari soal sesi terakhir selama bank cukup', () => {
  for (let n = 0; n < 20; n++) {
    expect(ids(pickItems(pool, 2, new Map(), new Set(['a', 'b'])))).toEqual(['c', 'd']);
  }
});

it('bila kurang, yang paling lama tidak dipakai lebih dulu', () => {
  const used = new Map([['a', 1], ['b', 2], ['c', 3]]);
  expect(ids(pickItems(pool, 2, used, new Set(['a', 'b', 'c'])))).toEqual(['a', 'd']);
});

it('error bila bank kurang', () => {
  expect(() => pickItems(pool, 5, new Map(), new Set())).toThrow('Bank soal kurang');
});
