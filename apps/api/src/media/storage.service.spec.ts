import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { StorageService } from './storage.service.js';

let dir: string;
let storage: StorageService;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'kt-storage-'));
  storage = new StorageService({ get: () => dir } as never);
});
afterAll(() => rm(dir, { recursive: true, force: true }));

it('simpan, baca, dan hapus folder', async () => {
  await storage.put('children/a/x.jpg', Buffer.from('isi'));
  expect((await storage.get('children/a/x.jpg')).toString()).toBe('isi');
  expect(await storage.list('children')).toEqual(['a']);
  await storage.delete('children/a');
  expect(await storage.exists('children/a/x.jpg')).toBe(false);
});

it('menolak kunci yang keluar dari folder', async () => {
  await expect(storage.put('../di-luar.txt', Buffer.from('x'))).rejects.toThrow('di luar');
  await expect(storage.delete('')).rejects.toThrow('di luar');
});
