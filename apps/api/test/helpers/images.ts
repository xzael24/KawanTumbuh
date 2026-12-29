import sharp from 'sharp';

/** Gambar abu-abu buatan: kotak-kotak `dark`/`light` berukuran `cell` piksel. */
export function checkerboard(dark: number, light: number, cell = 4, size = 200): Promise<Buffer> {
  const pixels = Buffer.alloc(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      pixels[y * size + x] = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 ? light : dark;
    }
  }
  return sharp(pixels, { raw: { width: size, height: size, channels: 1 } }).png().toBuffer();
}
