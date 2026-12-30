/** DataSource tiruan: transaksi langsung dijalankan di atas repository memori (tanpa rollback). */
export function fakeDataSource(repos: [new () => object, unknown][]) {
  const map = new Map<unknown, unknown>(repos);
  const manager = {
    getRepository: (entity: { name: string }) => {
      const repo = map.get(entity);
      if (!repo) throw new Error(`Repository ${entity.name} belum ditiru`);
      return repo;
    },
  };
  return { ...manager, transaction: async <T>(run: (m: typeof manager) => Promise<T>) => run(manager) };
}
