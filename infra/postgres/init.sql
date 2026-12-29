-- ---------------------------------------------------------------------------
-- Inisialisasi database KAWANTUMBUH.
-- Dijalankan otomatis oleh image postgres HANYA saat volume pg_data masih kosong.
--
-- Catatan: tabel aplikasi dibuat oleh migrasi TypeORM yang dijalankan
-- backend saat menyala.
-- ---------------------------------------------------------------------------

-- gen_random_uuid() untuk kolom UUID.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Fungsi UUID alternatif (opsional, beberapa tooling membutuhkannya).
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Pencarian teks untuk fitur rekomendasi/laporan di masa depan.
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
