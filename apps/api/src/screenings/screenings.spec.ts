import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkerboard } from '../../test/helpers/images.js';
import { allTrials, dyscalculiaReply, screeningWorld } from '../../test/helpers/screening-world.js';
import { makeWav } from '../../test/helpers/wav.js';
import { aiUnavailable, AiRejected } from '../ai/ai-client.js';

let w: Awaited<ReturnType<typeof screeningWorld>>;
beforeEach(async () => {
  w = await screeningWorld();
});
afterEach(async () => {
  vi.useRealTimers();
  await w.cleanup();
});

const dyscalculia = (id: string) => w.submit.submitDyscalculia('u1', id, { trials: allTrials() });
const wav = (seconds = 10) => ({ buffer: makeWav(seconds), size: 1 });
const analysis = (extra = {}) => ({ latencyMs: 1, body: { perluDiulang: false, kataTarget: 8, ...extra } });
const score = {
  latencyMs: 1,
  body: { engineVersion: 'dyslexia-uji', jumlahIndikator: 2, detail: ['a', 'b'], bacaDieja: true, cwpm: 18.4 },
};
const dyslexia = (id: string, textNo: 1 | 2, file = wav()) => w.submit.submitDyslexia('u1', id, { textNo }, file);
const graphic = {
  latencyMs: 1,
  body: {
    label: 'Potential Dysgraphia',
    modelVersion: 'rf-1',
    probabilities: { potential: 31.25 },
    confidence: 68.75,
    processedImageBase64: 'x'.repeat(100),
  },
};
const toDysgraphia = async () => {
  const { id } = await w.start();
  w.post.mockResolvedValueOnce(dyscalculiaReply(5));
  await dyscalculia(id);
  w.post.mockResolvedValueOnce(analysis()).mockResolvedValueOnce(analysis()).mockResolvedValueOnce(score);
  await dyslexia(id, 1);
  await dyslexia(id, 2);
  return id;
};

describe('mulai sesi', () => {
  it('10 soal (6 hitung lalu 4 operasi), 2 teks, 1 kalimat, tanpa jawaban benar', async () => {
    const view = await w.start();
    const { trials } = view.stimulus.dyscalculia;
    expect(trials.map((t: any) => t.type)).toEqual([...Array(6).fill('hitung'), ...Array(4).fill('operasi')]);
    expect(view.stimulus.dyslexia.texts).toHaveLength(2);
    expect(view).toMatchObject({ level: 2, kind: 'initial', nextModule: 'dyscalculia' });
    expect(JSON.stringify(view)).not.toMatch(/correctAnswer|itemId/);
  });

  it('tanpa persetujuan tidak membuat sesi', async () => {
    await expect(
      w.screenings.create('u1', 'c1', { clientRequestId: '00000000-0000-4000-8000-000000000009' }),
    ).rejects.toMatchObject({ code: 'CONSENT_REQUIRED' });
    expect(w.sessions.rows).toHaveLength(0);
  });

  it('clientRequestId sama mengembalikan sesi sama; yang baru menghapus sesi lama', async () => {
    const first = await w.start();
    expect((await w.start()).id).toBe(first.id);
    const second = await w.start('00000000-0000-4000-8000-000000000002');
    expect(w.sessions.rows.map((s) => s.id)).toEqual([second.id]);
  });

  it('versi bank baru dipakai skrining berikutnya', async () => {
    w.bank.rows.forEach((item) => {
      if (item.moduleType === 'dysgraphia') item.isActive = false;
    });
    w.bank.rows.push({ id: 'baru', moduleType: 'dysgraphia', level: null, text: 'Kalimat versi dua', version: 2, isActive: true } as never);
    w.questionnaire.rows.push(...w.questionnaire.rows.map((q) => ({ ...q, version: 2 })));
    w.questionnaire.rows.forEach((q) => {
      if (q.version === 1) q.isActive = false;
    });
    const view = await w.start();
    expect(view.stimulus.dysgraphia.copyText).toBe('Kalimat versi dua');
    expect(w.sessions.rows[0].questionnaireVersion).toBe(2);
  });

  it('evaluasi terkunci sebelum treatment selesai', async () => {
    await expect(
      w.screenings.create('u1', 'c1', {
        consent: true,
        clientRequestId: '00000000-0000-4000-8000-000000000003',
        kind: 'evaluation' as never,
      }),
    ).rejects.toMatchObject({ code: 'EVALUATION_LOCKED', status: 422 });
  });
});

describe('akses sesi', () => {
  it('akun lain dan sesi hangus: GET 404, kirim 410', async () => {
    const { id } = await w.start();
    await expect(w.screenings.get('u2', id)).rejects.toMatchObject({ status: 404 });
    await expect(w.submit.submitDyscalculia('u2', id, { trials: allTrials() })).rejects.toMatchObject({ status: 410 });
    vi.useFakeTimers({ now: Date.now() + 61 * 60_000, toFake: ['Date'] });
    await expect(w.screenings.get('u1', id)).rejects.toMatchObject({ status: 404 });
    await expect(dyscalculia(id)).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
    expect(await w.screenings.purgeExpired()).toBe(1);
    expect(w.sessions.rows).toHaveLength(0);
  });

  it('sesi dihapus selagi AI bekerja dibalas 410', async () => {
    const { id } = await w.start();
    w.post.mockImplementationOnce(async () => {
      await w.screenings.cancel('u1', id);
      await w.modules.delete({ sessionId: id }); // tiruan ON DELETE CASCADE
      return dyscalculiaReply(1);
    });
    await expect(dyscalculia(id)).rejects.toMatchObject({ status: 410 });
  });
});

describe('diskalkulia', () => {
  it('benar atau salah ditentukan dari stimulus dan nilai dihitung di server', async () => {
    const { id } = await w.start();
    const stimulus = w.sessions.rows[0].stimulus.dyscalculia.trials;
    const trials = stimulus.map((t: any) => ({ trialNo: t.trialNo, answer: t.correctAnswer, rtMs: 900, timedOut: false }));
    trials[0] = { trialNo: 1, answer: stimulus[0].correctAnswer, rtMs: 900, timedOut: true };
    w.post.mockResolvedValueOnce(dyscalculiaReply(5));
    const result = await w.submit.submitDyscalculia('u1', id, { trials });
    expect(result).toMatchObject({ testScore: 50, riskStatus: null, label: null, nextModule: 'dyslexia' });
    const sent = w.post.mock.calls[0][2].sesi_tes;
    expect(sent[0]).toMatchObject({ benar: false, habis_waktu: true, rt_ms: 10000 });
    expect(sent.slice(1).every((t: any) => t.benar)).toBe(true);
    expect(sent[9]).not.toHaveProperty('jumlah_titik');
  });

  it('kirim ulang tidak memanggil AI lagi; kurang dari 10 ditolak', async () => {
    const { id } = await w.start();
    await expect(
      w.submit.submitDyscalculia('u1', id, { trials: allTrials().slice(1) }),
    ).rejects.toMatchObject({ code: 'TRIALS_INSUFFICIENT' });
    w.post.mockResolvedValueOnce(dyscalculiaReply(2));
    await dyscalculia(id);
    await expect(dyscalculia(id)).resolves.toMatchObject({ testScore: 20 });
    expect(w.post).toHaveBeenCalledTimes(1);
  });

  it('AI gagal: modul failed, retry tanpa mengulang tes', async () => {
    const { id } = await w.start();
    w.post.mockRejectedValueOnce(aiUnavailable());
    await expect(dyscalculia(id)).rejects.toMatchObject({ code: 'AI_UNAVAILABLE' });
    expect(w.modules.rows[0].status).toBe('failed');
    w.post.mockResolvedValueOnce(dyscalculiaReply(7));
    await expect(w.submit.retry('u1', id, 'dyscalculia' as never)).resolves.toMatchObject({ testScore: 70 });
  });

  it('modul harus berurutan', async () => {
    const { id } = await w.start();
    await expect(dyslexia(id, 1)).rejects.toMatchObject({ code: 'MODULE_OUT_OF_ORDER' });
  });
});

describe('disleksia', () => {
  let id: string;
  beforeEach(async () => {
    ({ id } = await w.start());
    w.post.mockResolvedValueOnce(dyscalculiaReply(0));
    await dyscalculia(id);
    w.post.mockClear();
  });

  it('dua teks lalu dinilai; audio dihapus', async () => {
    await expect(dyslexia(id, 2)).rejects.toMatchObject({ code: 'MODULE_OUT_OF_ORDER' });
    w.post.mockResolvedValueOnce(analysis()).mockResolvedValueOnce(analysis()).mockResolvedValueOnce(score);
    await expect(dyslexia(id, 1)).resolves.toEqual({ textNo: 1, status: 'processing', nextTextNo: 2 });
    await expect(dyslexia(id, 1)).resolves.toMatchObject({ nextTextNo: 2 });
    const result: any = await dyslexia(id, 2);
    expect(result).toMatchObject({ testScore: 70, triggeredCount: 2, metrics: { cwpm: 18.4 } });
    expect(result.notes[0]).toContain('mengeja');
    expect(result.metrics).not.toHaveProperty('texts');
    expect(w.post).toHaveBeenCalledTimes(3);
    expect(await w.files()).toEqual([]);
  });

  it('needs_retry hanya sekali per teks', async () => {
    w.post.mockResolvedValue(analysis({ perluDiulang: true }));
    await expect(dyslexia(id, 1)).resolves.toEqual({ textNo: 1, status: 'needs_retry' });
    await expect(dyslexia(id, 1)).resolves.toMatchObject({ status: 'processing' });
  });

  it('rekaman pendek atau bukan WAV ditolak tanpa memanggil AI', async () => {
    await expect(dyslexia(id, 1, wav(4))).rejects.toMatchObject({ code: 'AUDIO_TOO_SHORT' });
    await expect(dyslexia(id, 1, wav(66))).rejects.toMatchObject({ code: 'AUDIO_TOO_LONG' });
    await expect(dyslexia(id, 1, { buffer: Buffer.from('mp3'), size: 3 })).rejects.toMatchObject({ code: 'AUDIO_FORMAT' });
    expect(w.post).not.toHaveBeenCalled();
  });

  it('tidak ada suara: audio dihapus, teks bisa direkam ulang', async () => {
    w.post.mockRejectedValueOnce(new AiRejected(400, 'AUDIO_NO_VOICE'));
    await expect(dyslexia(id, 1)).rejects.toMatchObject({ code: 'AUDIO_NO_VOICE' });
    expect(await w.files()).toEqual([]);
    w.post.mockResolvedValueOnce(analysis());
    await expect(dyslexia(id, 1)).resolves.toMatchObject({ status: 'processing' });
  });

  it('layanan gagal: audio disimpan, retry memakai rekaman yang sama', async () => {
    w.post.mockRejectedValueOnce(aiUnavailable());
    await expect(dyslexia(id, 1)).rejects.toMatchObject({ code: 'AI_UNAVAILABLE' });
    expect(await w.files()).toHaveLength(1);
    w.post.mockResolvedValueOnce(analysis());
    await expect(w.submit.retry('u1', id, 'dyslexia' as never)).resolves.toMatchObject({ nextTextNo: 2 });
    expect(await w.files()).toEqual([]);
  });
});

describe('disgrafia', () => {
  const photo = async (dark = 20) => ({ buffer: await checkerboard(dark, 230), size: 1 });

  it('nilai dari probabilitas, gambar olahan dibuang, foto diganti', async () => {
    const id = await toDysgraphia();
    w.post.mockResolvedValue(graphic);
    const first: any = await w.submit.submitDysgraphia('u1', id, await photo());
    expect(first).toMatchObject({ testScore: 31.25, confidence: 68.75, nextModule: null });
    expect(first.indications).toEqual(['Model menilai kemungkinan tanda kesulitan menulis sebesar 31%']);
    expect(JSON.stringify(w.modules.rows)).not.toContain('processedImageBase64');

    await w.submit.submitDysgraphia('u1', id, await photo());
    expect(w.post).toHaveBeenCalledTimes(5);
    const second: any = await w.submit.submitDysgraphia('u1', id, await photo(30));
    expect(second.mediaId).not.toBe(first.mediaId);
    expect(await w.files()).toEqual([`${second.mediaId}.jpg`]);
  });

  it('teks cetak: 422 dan foto tidak disimpan', async () => {
    const id = await toDysgraphia();
    w.post.mockResolvedValueOnce({ latencyMs: 1, body: { label: null } });
    await expect(w.submit.submitDysgraphia('u1', id, await photo())).rejects.toMatchObject({
      code: 'HANDWRITING_NOT_DETECTED',
    });
    expect(await w.files()).toEqual([]);
    expect(w.modules.rows.find((m) => m.type === 'dysgraphia')!.status).toBe('pending');
  });
});
