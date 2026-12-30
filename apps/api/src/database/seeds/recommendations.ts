// Dibuat otomatis dari PRD bagian 8. Ganti isi bank lewat version baru, bukan mengedit baris lama.
export const recommendations = [
  {"moduleType":"dyslexia","riskStatus":"RISIKO_RENDAH","text":"Kemampuan membaca anak belum menunjukkan banyak tanda risiko. Teruskan kebiasaan membaca bersama setiap hari dan ulangi skrining sekitar 3 bulan lagi."},
  {"moduleType":"dyslexia","riskStatus":"BERISIKO","text":"Anak menunjukkan beberapa tanda kesulitan membaca. Mulai latihan disleksia di menu Treatment, dampingi anak membaca teks pendek setiap hari, dan konsultasikan dengan psikolog atau guru bila kesulitannya menetap."},
  {"moduleType":"dysgraphia","riskStatus":"RISIKO_RENDAH","text":"Tulisan anak belum menunjukkan banyak tanda risiko. Teruskan kegiatan menulis dan menggambar, lalu ulangi skrining sekitar 3 bulan lagi."},
  {"moduleType":"dysgraphia","riskStatus":"BERISIKO","text":"Tulisan anak menunjukkan beberapa tanda kesulitan menulis. Mulai latihan disgrafia di menu Treatment, beri waktu menulis yang cukup, dan konsultasikan dengan psikolog atau terapis okupasi bila kesulitannya menetap."},
  {"moduleType":"dyscalculia","riskStatus":"RISIKO_RENDAH","text":"Kemampuan berhitung anak belum menunjukkan banyak tanda risiko. Teruskan permainan menghitung benda sehari-hari dan ulangi skrining sekitar 3 bulan lagi."},
  {"moduleType":"dyscalculia","riskStatus":"BERISIKO","text":"Anak menunjukkan beberapa tanda kesulitan memahami jumlah dan berhitung. Mulai latihan diskalkulia di menu Treatment, pakai benda nyata saat berhitung, dan konsultasikan dengan psikolog atau guru bila kesulitannya menetap."},
] as const;
