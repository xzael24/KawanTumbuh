import sharp from 'sharp';
import { AppError } from '../common/app-error.js';

const badFormat = () => new AppError(415, 'IMAGE_FORMAT', 'Format foto harus JPG atau PNG');

/** Jenis dicek dari isi file; nama dan mimetype dari client tidak dipercaya. */
export function assertJpegOrPng(data: Buffer): void {
  const jpeg = data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  const png = data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (!jpeg && !png) throw badFormat();
}

export interface StoredImage {
  data: Buffer;
  width: number;
  height: number;
}

/** JPG yang sudah diputar sesuai EXIF dan tanpa metadata, supaya lokasi rumah tidak tersimpan. */
export async function normalizeImage(input: Buffer): Promise<StoredImage> {
  assertJpegOrPng(input);
  try {
    const { data, info } = await sharp(input)
      .rotate()
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 90 })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    throw badFormat();
  }
}
