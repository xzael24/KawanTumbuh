import sharp from 'sharp';
import { checkerboard } from '../../test/helpers/images.js';
import { assertPhotoQuality } from './image-quality.js';
import { normalizeImage } from './image.js';

it('foto jelas lolos', async () => {
  await expect(assertPhotoQuality(await checkerboard(20, 230))).resolves.toBeUndefined();
});

it('foto gelap', async () => {
  await expect(assertPhotoQuality(await checkerboard(0, 100))).rejects.toMatchObject({ code: 'IMAGE_TOO_DARK' });
});

it('foto polos dan foto berkontras rendah dianggap tidak jelas', async () => {
  for (const image of [await checkerboard(200, 200), await checkerboard(150, 190)]) {
    await expect(assertPhotoQuality(image)).rejects.toMatchObject({ code: 'IMAGE_BLURRY' });
  }
});

it('hasil normalisasi berupa JPG, diputar sesuai EXIF, tanpa metadata', async () => {
  const input = await sharp({ create: { width: 40, height: 20, channels: 3, background: '#fff' } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
  const result = await normalizeImage(input);
  expect([result.width, result.height]).toEqual([20, 40]);
  const meta = await sharp(result.data).metadata();
  expect(meta.format).toBe('jpeg');
  expect(meta.exif).toBeUndefined();
  expect(meta.orientation).toBeUndefined();
});

it('isi yang rusak ditolak sebagai format', async () => {
  await expect(normalizeImage(Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]))).rejects.toMatchObject({
    code: 'IMAGE_FORMAT',
  });
});
