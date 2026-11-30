// Halaman Selesai — ditampilkan setelah semua soal treatment terjawab.
// Menampilkan skor, ilustrasi, dan tombol kembali ke menu treatment.

import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../core/constants/app_assets.dart';
import '../core/constants/app_colors.dart';
import '../core/constants/app_constants.dart';
import '../core/utils/responsive.dart';

class TreatmentHurufBunyiSelesaiScreen extends StatelessWidget {
  const TreatmentHurufBunyiSelesaiScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final r = Responsive.of(context);

    // Ambil argumen dari Navigator
    final args = ModalRoute.of(context)?.settings.arguments as Map<String, dynamic>?;
    final int benar      = args?['benar']       as int?    ?? 0;
    final int total      = args?['total']        as int?    ?? 5;
    final String sesiNama = args?['namaSession'] as String? ?? 'Sesi Treatment';

    return Scaffold(
      backgroundColor: const Color(0xFFF5F0E8),
      body: SafeArea(
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: r.w(28)),
          child: Column(
            children: [
              SizedBox(height: r.h(40)),

              // ── Ilustrasi anak membaca ─────────────────────────────────
              Image.asset(
                AppAssets.kidReadingComplete,
                height: r.h(220),
                fit: BoxFit.contain,
                errorBuilder: (ctx, e, s) => Icon(
                  Icons.emoji_events_rounded,
                  size: r.sp(100),
                  color: const Color(0xFFFFB800),
                ),
              ),

              SizedBox(height: r.h(24)),

              // ── Teks "Hebat!" ──────────────────────────────────────────
              Text(
                'Hebat !',
                style: GoogleFonts.inter(
                  fontSize: r.sp(32),
                  fontWeight: FontWeight.w800,
                  color: AppColors.textDark,
                ),
              ),

              SizedBox(height: r.h(8)),

              // ── Keterangan sesi ────────────────────────────────────────
              Text(
                'Kamu telah menyelesaikan\n$sesiNama',
                textAlign: TextAlign.center,
                style: GoogleFonts.inter(
                  fontSize: r.sp(15),
                  fontWeight: FontWeight.w500,
                  color: AppColors.textDark,
                  height: 1.45,
                ),
              ),

              SizedBox(height: r.h(28)),

              // ── Kartu ringkasan hasil ──────────────────────────────────
              Container(
                width: double.infinity,
                padding: EdgeInsets.symmetric(
                    horizontal: r.w(20), vertical: r.h(20)),
                decoration: BoxDecoration(
                  color: const Color(0xFFFDE8E8),
                  borderRadius: BorderRadius.circular(r.r(20)),
                  border: Border.all(
                      color: const Color(0xFFF5C0C0), width: 1.2),
                ),
                child: Row(
                  children: [
                    // Ikon piala
                    Image.asset(
                      AppAssets.trophyIcon,
                      width: r.w(60),
                      height: r.h(60),
                      fit: BoxFit.contain,
                      errorBuilder: (ctx, e, s) => Icon(
                        Icons.emoji_events_rounded,
                        size: r.sp(44),
                        color: const Color(0xFFFFB800),
                      ),
                    ),
                    SizedBox(width: r.w(16)),

                    // Ringkasan skor
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Ringkasan Hasil',
                            style: GoogleFonts.inter(
                              fontSize: r.sp(13),
                              fontWeight: FontWeight.w500,
                              color: AppColors.textMuted,
                            ),
                          ),
                          SizedBox(height: r.h(4)),
                          Text(
                            '$benar/$total',
                            style: GoogleFonts.inter(
                              fontSize: r.sp(32),
                              fontWeight: FontWeight.w800,
                              color: AppColors.textDark,
                            ),
                          ),
                          Text(
                            'benar',
                            style: GoogleFonts.inter(
                              fontSize: r.sp(13),
                              fontWeight: FontWeight.w400,
                              color: AppColors.textMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

              const Spacer(),

              // ── Tombol kembali ke menu ─────────────────────────────────
              SizedBox(
                width: double.infinity,
                height: r.h(52),
                child: ElevatedButton(
                  onPressed: () {
                    // Pop semua screen treatment, kembali ke halaman treatment
                    Navigator.pushNamedAndRemoveUntil(
                      context,
                      AppConstants.routeTreatment,
                      (route) => route.settings.name ==
                              AppConstants.routeTreatment ||
                          route.isFirst,
                    );
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFF28B6E),
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(r.r(32)),
                    ),
                  ),
                  child: Text(
                    'Kembali ke Menu',
                    style: GoogleFonts.inter(
                      fontSize: r.sp(16),
                      fontWeight: FontWeight.w600,
                      color: Colors.white,
                    ),
                  ),
                ),
              ),

              SizedBox(height: r.h(32)),
            ],
          ),
        ),
      ),
    );
  }
}
