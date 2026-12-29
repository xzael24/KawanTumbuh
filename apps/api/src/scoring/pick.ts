export type Random = () => number;

export function shuffle<T>(items: T[], random: Random = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Ambil acak, hindari soal sesi terakhir selama bank cukup. Bila tidak cukup,
 * yang paling lama tidak dipakai diambil lebih dulu.
 */
export function pickItems<T extends { id: string }>(
  pool: T[],
  count: number,
  lastUsedAt: Map<string, number>,
  lastSession: Set<string>,
  random: Random = Math.random,
): T[] {
  if (pool.length < count) throw new Error(`Bank soal kurang: butuh ${count}, ada ${pool.length}`);
  const fresh = shuffle(pool.filter((item) => !lastSession.has(item.id)), random);
  if (fresh.length >= count) return fresh.slice(0, count);
  const stale = shuffle(pool.filter((item) => lastSession.has(item.id)), random).sort(
    (a, b) => (lastUsedAt.get(a.id) ?? 0) - (lastUsedAt.get(b.id) ?? 0),
  );
  return [...fresh, ...stale].slice(0, count);
}
