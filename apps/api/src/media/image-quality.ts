import sharp from 'sharp';
import { AppError } from '../common/app-error.js';
import {
  PHOTO_GRID,
  PHOTO_LONGEST_SIDE,
  PHOTO_MIN_BRIGHTNESS,
  PHOTO_MIN_CONTRAST,
  PHOTO_MIN_SHARPNESS,
} from '../scoring/constants.js';

export interface PhotoStats {
  brightness: number;
  /** Diambil dari kotak kedua paling tajam dan kedua paling kontras; lihat measurePixels. */
  sharpness: number;
  contrast: number;
}

/**
 * Satu kalimat hanya menutupi sebagian kecil kertas, jadi ketajaman dan kontras seluruh foto
 * selalu rendah. Foto dibagi 8 x 8 kotak, lalu dipakai nilai terbesar kedua supaya satu kotak
 * yang kebetulan berisi noda tidak menentukan hasil.
 */
export function measurePixels(pixels: Uint8Array, width: number, height: number): PhotoStats {
  let total = 0;
  for (const value of pixels) total += value;

  const sharpness: number[] = [];
  const contrast: number[] = [];
  for (let row = 0; row < PHOTO_GRID; row++) {
    for (let col = 0; col < PHOTO_GRID; col++) {
      const x0 = Math.floor((col * width) / PHOTO_GRID);
      const x1 = Math.floor(((col + 1) * width) / PHOTO_GRID);
      const y0 = Math.floor((row * height) / PHOTO_GRID);
      const y1 = Math.floor(((row + 1) * height) / PHOTO_GRID);
      const histogram = new Array<number>(256).fill(0);
      let sum = 0;
      let squares = 0;
      let count = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = y * width + x;
          histogram[pixels[i]]++;
          if (x === 0 || y === 0 || x === width - 1 || y === height - 1) continue;
          const value = pixels[i - 1] + pixels[i + 1] + pixels[i - width] + pixels[i + width] - 4 * pixels[i];
          sum += value;
          squares += value * value;
          count++;
        }
      }
      const size = (x1 - x0) * (y1 - y0);
      const percentile = (p: number) => {
        let seen = 0;
        for (let value = 0; value < 256; value++) {
          seen += histogram[value];
          if (seen >= size * p) return value;
        }
        return 255;
      };
      sharpness.push(count ? squares / count - (sum / count) ** 2 : 0);
      contrast.push(percentile(0.95) - percentile(0.01));
    }
  }

  const second = (values: number[]) => values.sort((a, b) => b - a)[1];
  return { brightness: total / pixels.length, sharpness: second(sharpness), contrast: second(contrast) };
}

export function assertPhotoStats(stats: PhotoStats): void {
  if (stats.brightness < PHOTO_MIN_BRIGHTNESS) {
    throw new AppError(422, 'IMAGE_TOO_DARK', 'Foto terlalu gelap, silakan foto ulang di tempat yang lebih terang');
  }
  if (stats.sharpness < PHOTO_MIN_SHARPNESS || stats.contrast < PHOTO_MIN_CONTRAST) {
    throw new AppError(422, 'IMAGE_BLURRY', 'Foto kurang jelas, silakan foto ulang');
  }
}

/** Dipanggil setelah normalizeImage, jadi orientasi sudah benar. */
export async function assertPhotoQuality(image: Buffer): Promise<void> {
  const { data, info } = await sharp(image)
    .resize(PHOTO_LONGEST_SIDE, PHOTO_LONGEST_SIDE, { fit: 'inside', withoutEnlargement: true })
    .greyscale()
    .toColourspace('b-w')
    .raw()
    .toBuffer({ resolveWithObject: true });
  assertPhotoStats(measurePixels(data, info.width, info.height));
}
