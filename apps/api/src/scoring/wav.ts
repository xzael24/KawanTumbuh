/** Durasi (ms) dari chunk fmt dan data. null bila isi file bukan WAV yang bisa dibaca. */
export function wavDurationMs(file: Buffer): number | null {
  if (file.length < 12 || file.toString('ascii', 0, 4) !== 'RIFF' || file.toString('ascii', 8, 12) !== 'WAVE') {
    return null;
  }
  let byteRate = 0;
  let offset = 12;
  while (offset + 8 <= file.length) {
    const id = file.toString('ascii', offset, offset + 4);
    const size = file.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (id === 'fmt ' && size >= 16 && start + 16 <= file.length) {
      byteRate = file.readUInt32LE(start + 8);
    } else if (id === 'data') {
      if (byteRate <= 0) return null;
      const actual = file.length - start;
      // Perekam streaming sering meninggalkan ukuran kosong atau terlalu besar.
      const bytes = size === 0 || size > actual ? actual : size;
      return Math.round((bytes / byteRate) * 1000);
    }
    offset = start + size + (size % 2);
  }
  return null;
}
