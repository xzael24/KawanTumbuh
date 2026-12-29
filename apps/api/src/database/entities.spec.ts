import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './data-source.js';

it('metadata 19 entity valid (tanpa menyambung ke database)', async () => {
  const source = new DataSource(buildDataSourceOptions(undefined));
  await (source as unknown as { buildMetadatas(): Promise<void> }).buildMetadatas();
  expect(source.entityMetadatas).toHaveLength(19);
});
