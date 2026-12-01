import '../models/artikel_model.dart';
import '../core/constants/app_assets.dart';

/// Daftar artikel. Judul & ringkasan akan diganti otomatis dari Wikipedia
/// saat halaman artikel dibuka. Field *Fallback dipakai saat offline.
///
/// Untuk menambah/mengganti topik, cukup ubah [wikipediaPageTitle]
/// sesuai judul halaman di Wikipedia Bahasa Indonesia.
final List<ArtikelModel> dummyArtikel = [

  // ── DISLEKSIA ──────────────────────────────────────────────────────────
  ArtikelModel(
    id: 'disleksia_1',
    kategori: ArtikelKategori.disleksia,
    tanggal: DateTime(2026, 11, 12),
    imagePath: AppAssets.artikelDyslexia,
    detailImagePath: AppAssets.artikelDetailDisleksia,
    wikipediaPageTitle: 'Disleksia',
    judulFallback: 'Mengenal Disleksia',
    ringkasanFallback:
        'Disleksia adalah gangguan belajar yang memengaruhi kemampuan membaca, '
        'mengeja, dan menulis meskipun kecerdasan anak normal.',
  ),
  ArtikelModel(
    id: 'disleksia_2',
    kategori: ArtikelKategori.disleksia,
    tanggal: DateTime(2026, 11, 10),
    imagePath: AppAssets.artikelDyslexia,
    detailImagePath: AppAssets.artikelDetailDisleksia,
    wikipediaPageTitle: 'Kesulitan_belajar',
    judulFallback: 'Memahami Kesulitan Belajar',
    ringkasanFallback:
        'Kesulitan belajar adalah kondisi di mana seseorang mengalami hambatan '
        'dalam memproses informasi tertentu.',
  ),
  ArtikelModel(
    id: 'disleksia_3',
    kategori: ArtikelKategori.disleksia,
    tanggal: DateTime(2026, 11, 8),
    imagePath: AppAssets.artikelDyslexia,
    detailImagePath: AppAssets.artikelDetailDisleksia,
    wikipediaPageTitle: 'Membaca',
    judulFallback: 'Proses Membaca pada Anak',
    ringkasanFallback:
        'Membaca adalah proses memahami teks tertulis dengan mengubah simbol '
        'visual menjadi bahasa yang bermakna.',
  ),

  // ── DISGRAFIA ──────────────────────────────────────────────────────────
  ArtikelModel(
    id: 'disgrafia_1',
    kategori: ArtikelKategori.disgrafia,
    tanggal: DateTime(2026, 11, 12),
    imagePath: AppAssets.artikelDysgraphia,
    detailImagePath: AppAssets.artikelDetailDisleksia,
    wikipediaPageTitle: 'Disgrafia',
    judulFallback: 'Mengenal Disgrafia',
    ringkasanFallback:
        'Disgrafia adalah gangguan neurologis yang memengaruhi kemampuan menulis, '
        'termasuk ejaan, tata letak, dan kecepatan menulis.',
  ),
  ArtikelModel(
    id: 'disgrafia_2',
    kategori: ArtikelKategori.disgrafia,
    tanggal: DateTime(2026, 11, 9),
    imagePath: AppAssets.artikelDysgraphia,
    detailImagePath: AppAssets.artikelDetailDisleksia,
    wikipediaPageTitle: 'Motorik',
    judulFallback: 'Perkembangan Motorik Anak',
    ringkasanFallback:
        'Motorik adalah kemampuan menggerakkan anggota tubuh secara terkoordinasi '
        'yang sangat berperan dalam kemampuan menulis.',
  ),
  ArtikelModel(
    id: 'disgrafia_3',
    kategori: ArtikelKategori.disgrafia,
    tanggal: DateTime(2026, 11, 7),
    imagePath: AppAssets.artikelDysgraphia,
    detailImagePath: AppAssets.artikelDetailDisleksia,
    wikipediaPageTitle: 'Menulis',
    judulFallback: 'Keterampilan Menulis pada Anak',
    ringkasanFallback:
        'Menulis adalah keterampilan komunikasi yang melibatkan koordinasi '
        'antara pikiran, mata, dan tangan.',
  ),

  // ── DISKALKULIA ────────────────────────────────────────────────────────
  ArtikelModel(
    id: 'diskalkulia_1',
    kategori: ArtikelKategori.diskalkulia,
    tanggal: DateTime(2026, 11, 12),
    imagePath: AppAssets.artikelDyscalculia,
    detailImagePath: AppAssets.artikelDetailDisleksia,
    wikipediaPageTitle: 'Diskalkulia',
    judulFallback: 'Mengenal Diskalkulia',
    ringkasanFallback:
        'Diskalkulia adalah kesulitan belajar yang memengaruhi kemampuan '
        'memahami angka dan operasi matematika.',
  ),
  ArtikelModel(
    id: 'diskalkulia_2',
    kategori: ArtikelKategori.diskalkulia,
    tanggal: DateTime(2026, 11, 9),
    imagePath: AppAssets.artikelDyscalculia,
    detailImagePath: AppAssets.artikelDetailDisleksia,
    wikipediaPageTitle: 'Matematika',
    judulFallback: 'Dasar-dasar Matematika untuk Anak',
    ringkasanFallback:
        'Matematika adalah ilmu yang mempelajari bilangan, ruang, dan struktur '
        'yang menjadi fondasi penting dalam kehidupan sehari-hari.',
  ),
  ArtikelModel(
    id: 'diskalkulia_3',
    kategori: ArtikelKategori.diskalkulia,
    tanggal: DateTime(2026, 11, 7),
    imagePath: AppAssets.artikelDyscalculia,
    detailImagePath: AppAssets.artikelDetailDisleksia,
    wikipediaPageTitle: 'Kognisi',
    judulFallback: 'Perkembangan Kognitif Anak',
    ringkasanFallback:
        'Kognisi adalah proses mental yang melibatkan perolehan pengetahuan '
        'dan pemahaman melalui pikiran, pengalaman, dan indra.',
  ),

  // ── POLA ASUH ──────────────────────────────────────────────────────────
  ArtikelModel(
    id: 'polaasuh_1',
    kategori: ArtikelKategori.polaAsuh,
    tanggal: DateTime(2026, 11, 12),
    imagePath: AppAssets.artikelPolaAsuh,
    detailImagePath: AppAssets.artikelDetailDisleksia,
    wikipediaPageTitle: 'Pola_asuh',
    judulFallback: 'Pola Asuh Orang Tua',
    ringkasanFallback:
        'Pola asuh adalah cara orang tua mendidik, membimbing, dan membesarkan '
        'anak agar tumbuh menjadi pribadi yang sehat secara fisik dan mental.',
  ),
  ArtikelModel(
    id: 'polaasuh_2',
    kategori: ArtikelKategori.polaAsuh,
    tanggal: DateTime(2026, 11, 9),
    imagePath: AppAssets.artikelPolaAsuh,
    detailImagePath: AppAssets.artikelDetailDisleksia,
    wikipediaPageTitle: 'Psikologi_perkembangan',
    judulFallback: 'Psikologi Perkembangan Anak',
    ringkasanFallback:
        'Psikologi perkembangan mempelajari perubahan psikologis yang terjadi '
        'sepanjang hidup manusia, terutama pada masa kanak-kanak.',
  ),
  ArtikelModel(
    id: 'polaasuh_3',
    kategori: ArtikelKategori.polaAsuh,
    tanggal: DateTime(2026, 11, 7),
    imagePath: AppAssets.artikelPolaAsuh,
    detailImagePath: AppAssets.artikelDetailDisleksia,
    wikipediaPageTitle: 'Komunikasi',
    judulFallback: 'Komunikasi Efektif dengan Anak',
    ringkasanFallback:
        'Komunikasi adalah proses penyampaian pesan antara dua pihak '
        'yang sangat penting dalam hubungan orang tua dan anak.',
  ),
];
