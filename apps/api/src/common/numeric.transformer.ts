/** Kolom numeric dikembalikan driver sebagai teks; API harus mengirim angka. */
export const numeric = {
  to: (value: number | null | undefined) => value,
  from: (value: string | null): number | null => (value === null ? null : Number(value)),
};
