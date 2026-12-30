/** Repository TypeORM tiruan di memori untuk uji unit, tanpa database. */
import { randomUUID } from 'node:crypto';
import { FindOperator } from 'typeorm';

type Row = Record<string, any>;

function matches(value: unknown, expected: unknown): boolean {
  if (expected instanceof FindOperator) {
    const op = expected as FindOperator<any>;
    if (op.type === 'isNull') return value === null || value === undefined;
    if (op.type === 'not') return !matches(value, op.child ?? op.value);
    if (op.type === 'in') return (op.value as unknown[]).includes(value);
    if (op.type === 'ilike') {
      const text = String(op.value).replace(/^%|%$/g, '').replace(/\\(.)/g, '$1');
      return String(value).toLowerCase().includes(text.toLowerCase());
    }
    if (op.type === 'lessThan') return (value as number) < (op.value as number);
    throw new Error(`Operator belum ditiru: ${op.type}`);
  }
  if (value instanceof Date && expected instanceof Date) return value.getTime() === expected.getTime();
  return value === expected;
}

export function memoryRepo<T extends object = Row>(initial: Partial<T>[] = []) {
  const rows: Row[] = initial.map((row) => ({ ...row }));
  let clock = 0;
  const filter = (where?: Row | Row[]) => {
    if (!where) return [...rows];
    const list = Array.isArray(where) ? where : [where];
    return rows.filter((row) =>
      list.some((w) => Object.entries(w).every(([k, v]) => matches(row[k], v))),
    );
  };
  const sort = (found: Row[], order?: Row) => {
    for (const [key, dir] of Object.entries(order ?? {}).reverse()) {
      found.sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * (dir === 'DESC' ? -1 : 1));
    }
    return found;
  };
  const insert = (entity: Row) => {
    entity.id ??= randomUUID();
    entity.createdAt ??= new Date(Date.now() + clock++);
    const index = rows.findIndex((row) => row.id === entity.id);
    if (index >= 0) Object.assign(rows[index], entity);
    else rows.push({ ...entity });
    return entity;
  };
  return {
    rows: rows as unknown as T[],
    create: (x: Row) => ({ ...x }),
    save: async (x: Row | Row[]) => (Array.isArray(x) ? x.map(insert) : insert(x)),
    find: async (options: Row = {}) =>
      sort(filter(options.where), options.order)
        .slice(options.skip ?? 0, options.take ? (options.skip ?? 0) + options.take : undefined)
        .map((row) => ({ ...row })),
    findOne: async (options: Row) => {
      const found = sort(filter(options.where), options.order)[0];
      return found ? { ...found } : null;
    },
    exists: async (options: Row) => filter(options.where).length > 0,
    count: async (options: Row = {}) => filter(options.where).length,
    update: async (criteria: Row, patch: Row) => {
      const found = filter(criteria);
      found.forEach((row) => Object.assign(row, patch));
      return { affected: found.length };
    },
    delete: async (criteria: Row) => {
      const found = filter(criteria);
      found.forEach((row) => rows.splice(rows.indexOf(row), 1));
      return { affected: found.length };
    },
  };
}
