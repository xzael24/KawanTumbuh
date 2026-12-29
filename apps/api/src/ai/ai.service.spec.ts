import { describe, expect, it, vi } from 'vitest';
import { AiRejected } from './ai-client.js';
import { AiService } from './ai.service.js';

const png = { buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]), size: 9 };

describe('AiService', () => {
  it('meneruskan foto dan mode', async () => {
    const post = vi.fn().mockResolvedValue({ body: { label: null }, latencyMs: 1 });
    await new AiService({ post } as never).analyzeDysgraphia(png, 'page');
    const [key, path, form] = post.mock.calls[0];
    expect([key, path]).toEqual(['AI_DYSGRAPHIA_URL', '/analyze/dysgraphia']);
    expect((form as FormData).get('mode')).toBe('page');
  });

  it('menolak file bukan JPG atau PNG tanpa memanggil layanan', async () => {
    const post = vi.fn();
    await expect(
      new AiService({ post } as never).analyzeDysgraphia({ buffer: Buffer.from('GIF89a'), size: 6 }),
    ).rejects.toMatchObject({ code: 'IMAGE_FORMAT', status: 415 });
    expect(post).not.toHaveBeenCalled();
  });

  it('4xx layanan disgrafia menjadi HANDWRITING_NOT_DETECTED', async () => {
    const post = vi.fn().mockRejectedValue(new AiRejected(422, null));
    await expect(new AiService({ post } as never).analyzeDysgraphia(png)).rejects.toMatchObject({
      code: 'HANDWRITING_NOT_DETECTED',
    });
  });
});
