import type { Repository } from 'typeorm';
import { MediaKind } from '../common/enums.js';
import type { MediaAsset } from './entities/media-asset.entity.js';
import { storageKeys, type StorageService } from './storage.service.js';

/**
 * Siapkan penghapusan file milik anak. Daftar rekaman diambil sebelum baris database
 * dihapus; fungsi yang dikembalikan dipanggil setelah transaksi berhasil.
 */
export async function planChildFileRemoval(
  media: Repository<MediaAsset>,
  storage: StorageService,
  childId: string,
): Promise<() => Promise<void>> {
  const audio = await media.find({ where: { childId, kind: MediaKind.AUDIO } });
  return async () => {
    // File yang gagal terhapus dibersihkan lagi oleh job berkala.
    for (const key of [storageKeys.childDir(childId), ...audio.map((asset) => asset.storageKey)]) {
      await storage.delete(key).catch(() => undefined);
    }
  };
}
