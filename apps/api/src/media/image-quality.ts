import sharp from 'sharp';
import { AppError } from '../common/app-error.js';
import {
  PHOTO_LONGEST_SIDE,
  PHOTO_MIN_BRIGHTNESS,
  PHOTO_MIN_CONTRAST,
  PHOTO_MIN_LAPLACIAN_VARIANCE,
} from '../scoring/constants.js';

export interface PhotoStats {
  brightness: number;
  laplacianVariance: number;
  /** Persentil 95 dikurangi persentil 5. */
  contrast: number;
}

export function measurePixels(pixels: Uint8Array, width: number, height: number): PhotoStats {
  const histogram = new Array<number>(256).fill(0);
  let total = 0;
  for (const value of pixels) {
    histogram[value]++;
    total += value;
  }

  const percentile = (p: number) => {
    let seen = 0;
    for (let value = 0; value < 256; value++) {
      seen += histogram[value];
      if (seen >= pixels.length * p) return value;
    }
    return 255;
  };

  let sum = 0;
  let squares = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const value = pixels[i - 1] + pixels[i + 1] + pixels[i - width] + pixels[i + width] - 4 * pixels[i];
      sum += value;
      squares += value * value;
      count++;
    }
  }

  return {
    brightness: total / pixels.length,
    laplacianVariance: count ? squares / count - (sum / count) ** 2 : 0,
    contrast: percentile(0.95) - percentile(0.05),
  };
}

export function assertPhotoStats(stats: PhotoStats): void {
  if (stats.brightness < PHOTO_MIN_BRIGHTNESS) {
    throw new AppError(422, 'IMAGE_TOO_DARK', 'Foto terlalu gelap, silakan foto ulang di tempat yang lebih terang');
  }
  if (stats.laplacianVariance < PHOTO_MIN_LAPLACIAN_VARIANCE || stats.contrast < PHOTO_MIN_CONTRAST) {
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
