# KawanTumbuh API

Backend NestJS untuk skrining dini dan latihan anak dengan tanda disleksia, disgrafia, dan diskalkulia. Kontrak untuk aplikasi ada di [KONTRAK-FLUTTER.md](KONTRAK-FLUTTER.md).

## Menjalankan

Butuh Node 24 dan PostgreSQL 16.

```bash
npm install
cp .env.example .env    # isi DATABASE_URL dan JWT_SECRET
npm run start:dev       # migrasi dijalankan otomatis saat aplikasi menyala
```

Semua endpoint berawalan `/api/v1`, kecuali `GET /health`.

```bash
npm run build
npm test                # uji database ikut jalan bila TEST_DATABASE_URL terisi (di .env juga dibaca)
npm run migration:check # entity dan skema DATABASE_URL harus sama
```

**`TEST_DATABASE_URL` dikosongkan seluruhnya oleh uji** (schema `public` dihapus). Isi dengan database khusus uji; uji menolak berjalan bila alamatnya sama dengan `DATABASE_URL`. Tanpa nilai itu, uji database dilewati.

Migrasi skema memindahkan data lama: PIN anak di-hash, lalu kolom `parent_pin` dan `photo` dihapus. `down()` tidak bisa mengembalikan keduanya, jadi cadangkan database berisi data sebelum menyalakan versi ini.

## Environment

| Nama | Wajib | Bawaan | Isi |
| --- | --- | --- | --- |
| DATABASE_URL | ya | - | Koneksi PostgreSQL |
| TEST_DATABASE_URL | tidak | - | Database khusus uji, isinya dihapus |
| JWT_SECRET | ya | - | Di production minimal 32 karakter dan bukan nilai contoh |
| JWT_EXPIRES_IN | tidak | 7d | Umur access token; production sebaiknya `60m` |
| PORT | tidak | 3000 | Port HTTP |
| NODE_ENV | tidak | - | `production` memperketat pemeriksaan |
| GOOGLE_CLIENT_ID, GOOGLE_SERVER_CLIENT_ID | untuk login Google | - | Client ID OAuth |
| FACEBOOK_APP_ID, FACEBOOK_APP_SECRET | untuk login Facebook | - | Aplikasi Facebook |
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM | di production | - | Pengiriman kode lewat email |
| AI_DYSGRAPHIA_URL, AI_DYSCALCULIA_URL, AI_DYSLEXIA_URL, AI_CHATBOT_URL | ya | - | Alamat layanan AI |
| AI_TIMEOUT_MS | tidak | 60000 | Batas per panggilan AI |
| STORAGE_DIR | tidak | `./storage` | Foto, rekaman sementara, lembar latihan |
| TREATMENT_DAILY_LOCK | tidak | true | `false` membuka sesi berikutnya tanpa menunggu besok |
| CORS_ORIGINS | tidak | semua origin | Daftar origin dipisah koma, atau `*` |

Lembar latihan disgrafia disalin ke `STORAGE_DIR/worksheets/dysgraphia/level-{1..3}/session-{1..7}.pdf`.

## Mengubah tabel

`synchronize` selalu mati. Setiap perubahan lewat migrasi.

1. Ubah entity (entity baru juga didaftarkan di `src/database/entities.ts`).
2. `npm run migration:generate -- src/database/migrations/NamaPerubahan`
3. Periksa SQL yang dihasilkan. Kolom yang dihapus atau diganti nama menghilangkan data bila tidak dipindahkan dulu.
4. Daftarkan di `src/database/migrations/index.ts`.
5. `npm run migration:check` tidak boleh menampilkan perubahan setelah migrasi jalan.

Migrasi yang sudah dipakai di server jangan diubah.

## Mengganti bank soal

Berlaku untuk `questionnaire_items`, `screening_items`, dan `treatment_questions`.

1. Buat migrasi baru yang menambah baris dengan `version` baru dan `is_active = true`.
2. Di migrasi yang sama, ubah versi lama menjadi `is_active = false`.
3. Jangan mengubah atau menghapus baris lama.

Sesi yang sudah berjalan tidak terpengaruh karena soalnya sudah disalin, dan kuesionernya memakai versi sesi itu. Aturan yang harus tetap: 10 soal hitung per skrining (6 menghitung benda dan 4 matematika), 4 pilihan jawaban, teks baca 8, 16, dan 24 kata, dan minimal 1 soal kuesioner aktif per gangguan.

Teks rekomendasi (`recommendations`) dan artikel (`articles`) juga diganti lewat migrasi; laporan lama tidak berubah.

## Susunan kode

| Folder | Isi |
| --- | --- |
| `src/scoring` | Semua rumus, bobot, dan batas (fungsi murni) |
| `src/screenings`, `src/reports` | Sesi, modul, kuesioner, laporan |
| `src/treatments`, `src/articles` | Latihan dan artikel |
| `src/auth`, `src/account`, `src/children` | Akun, anak, PIN |
| `src/ai`, `src/media` | Klien layanan AI dan penyimpanan file |
| `src/database` | Entity terdaftar, migrasi, data awal |
