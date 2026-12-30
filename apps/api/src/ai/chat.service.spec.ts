import { describe, expect, it, vi } from 'vitest';
import { memoryRepo } from '../../test/helpers/memory-repo.js';
import { aiUnavailable } from './ai-client.js';
import { ChatService } from './chat.service.js';

function setup() {
  const post = vi.fn().mockResolvedValue({ body: { reply: 'halo', sources: [], session_id: 'u1:c2:s', mode: 'x' } });
  const remove = vi.fn().mockResolvedValue(undefined);
  const chats = new ChatService(
    { post, delete: remove } as never,
    memoryRepo([{ id: 'u1', activeChildId: 'c2' }]) as never,
    memoryRepo([
      { id: 'c1', userId: 'u1', name: 'Ani', dateOfBirth: '2015-01-01' },
      { id: 'c2', userId: 'u1', name: 'Bima', dateOfBirth: '2018-01-01' },
    ]) as never,
    memoryRepo([
      {
        id: 's1',
        childId: 'c2',
        status: 'completed',
        completedAt: new Date(),
        report: { results: [{ title: 'Disleksia', label: 'Berisiko' }] },
      },
    ]) as never,
  );
  return { chats, post, remove };
}

describe('chat', () => {
  it('session_id memuat akun dan anak aktif; konteks dari backend tanpa nama', async () => {
    const { chats, post } = setup();
    const reply = await chats.send('u1', { message: 'hai', session_id: 's' });
    const payload = post.mock.calls[0][2];
    expect(payload.session_id).toBe('u1:c2:s');
    expect(payload.user_context.hasilSkrining).toEqual([{ gangguan: 'Disleksia', label: 'Berisiko' }]);
    expect(JSON.stringify(payload)).not.toContain('Bima');
    expect(reply).toMatchObject({ reply: 'halo', session_id: 's' });
  });

  it('hapus memakai id gabungan yang sama dan tetap berhasil bila layanan mati', async () => {
    const { chats, remove } = setup();
    await chats.clear('u1', 's');
    expect(remove).toHaveBeenCalledWith('AI_CHATBOT_URL', '/session/u1%3Ac2%3As');
    remove.mockRejectedValueOnce(aiUnavailable());
    await expect(chats.clear('u1', 's')).resolves.toBeUndefined();
  });
});
