import { makeWav } from '../../test/helpers/wav.js';
import { wavDurationMs } from './wav.js';

it('durasi dari header', () => {
  expect(wavDurationMs(makeWav(7))).toBe(7000);
});

it.each([0, 0xffffffff, 10_000_000])('ukuran data %d di header diabaikan', (size) => {
  expect(wavDurationMs(makeWav(6, size))).toBe(6000);
});

it('bukan WAV', () => {
  expect(wavDurationMs(Buffer.from('ID3 bukan wav sama sekali'))).toBeNull();
});
