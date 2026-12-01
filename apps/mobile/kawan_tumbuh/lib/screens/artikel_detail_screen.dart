import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/constants/app_colors.dart';
import '../core/utils/responsive.dart';
import '../models/artikel_model.dart';

class ArtikelDetailScreen extends StatelessWidget {
  const ArtikelDetailScreen({super.key, required this.artikel});

  final ArtikelModel artikel;

  Future<void> _bukaWikipedia(BuildContext context) async {
    final uri = Uri.parse(artikel.pageUrl);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } else {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Tidak dapat membuka browser.'),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final r = Responsive.of(context);
    final bool dariWikipedia = artikel.wikipediaResult != null;

    return Scaffold(
      backgroundColor: const Color(0xFFF5F0E8),
      body: SafeArea(
        child: Column(
          children: [
            // ── Top bar ────────────────────────────────────────────
            Padding(
              padding: EdgeInsets.symmetric(
                  horizontal: r.w(20), vertical: r.h(14)),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  GestureDetector(
                    onTap: () => Navigator.pop(context),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.arrow_back,
                            size: r.sp(20), color: AppColors.textDark),
                        SizedBox(width: r.w(6)),
                        Text(
                          'Kembali',
                          style: GoogleFonts.inter(
                              fontSize: r.sp(14),
                              fontWeight: FontWeight.w500,
                              color: AppColors.textDark),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: EdgeInsets.symmetric(
                        horizontal: r.w(14), vertical: r.h(6)),
                    decoration: BoxDecoration(
                      color: artikel.badgeColor,
                      borderRadius: BorderRadius.circular(r.r(20)),
                    ),
                    child: Text(
                      artikel.kategori.label,
                      style: GoogleFonts.inter(
                          fontSize: r.sp(12),
                          fontWeight: FontWeight.w600,
                          color: Colors.white),
                    ),
                  ),
                ],
              ),
            ),

            // ── Konten scrollable ───────────────────────────────────
            Expanded(
              child: SingleChildScrollView(
                child: Column(
                  children: [
                    // Ilustrasi
                    Padding(
                      padding: EdgeInsets.symmetric(horizontal: r.w(20)),
                      child: Image.asset(
                        artikel.detailImagePath,
                        width: double.infinity,
                        height: r.h(220),
                        fit: BoxFit.contain,
                        errorBuilder: (ctx, e, s) => Container(
                          height: r.h(220),
                          decoration: BoxDecoration(
                            color: const Color(0xFFE8E8F5),
                            borderRadius: BorderRadius.circular(r.r(16)),
                          ),
                          child: Icon(Icons.image_outlined,
                              size: r.sp(60), color: AppColors.textMuted),
                        ),
                      ),
                    ),

                    SizedBox(height: r.h(16)),

                    // Card konten
                    Container(
                      margin: EdgeInsets.symmetric(horizontal: r.w(16)),
                      padding: EdgeInsets.all(r.w(20)),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(r.r(20)),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.04),
                            blurRadius: 10,
                            offset: const Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          // Judul dari Wikipedia (atau fallback)
                          Text(
                            artikel.judul,
                            style: GoogleFonts.inter(
                                fontSize: r.sp(18),
                                fontWeight: FontWeight.w700,
                                color: AppColors.textDark,
                                height: 1.35),
                          ),
                          SizedBox(height: r.h(8)),

                          // Tanggal + badge sumber
                          Row(
                            children: [
                              Icon(Icons.calendar_today_outlined,
                                  size: r.sp(13), color: AppColors.textMuted),
                              SizedBox(width: r.w(6)),
                              Text(
                                artikel.tanggalFormatted,
                                style: GoogleFonts.inter(
                                    fontSize: r.sp(12),
                                    fontWeight: FontWeight.w400,
                                    color: AppColors.textMuted),
                              ),
                              if (dariWikipedia) ...[
                                SizedBox(width: r.w(10)),
                                Container(
                                  padding: EdgeInsets.symmetric(
                                      horizontal: r.w(8), vertical: r.h(3)),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFF3366CC)
                                        .withValues(alpha: 0.1),
                                    borderRadius:
                                        BorderRadius.circular(r.r(10)),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(Icons.language,
                                          size: 11,
                                          color: Color(0xFF3366CC)),
                                      SizedBox(width: r.w(3)),
                                      Text(
                                        'Wikipedia',
                                        style: GoogleFonts.inter(
                                            fontSize: r.sp(10),
                                            fontWeight: FontWeight.w600,
                                            color: const Color(0xFF3366CC)),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ],
                          ),

                          SizedBox(height: r.h(16)),
                          Divider(color: AppColors.border, height: 1),
                          SizedBox(height: r.h(16)),

                          // Ringkasan Wikipedia atau fallback
                          Text(
                            artikel.ringkasan,
                            textAlign: TextAlign.justify,
                            style: GoogleFonts.inter(
                                fontSize: r.sp(13),
                                fontWeight: FontWeight.w400,
                                color: AppColors.textDark,
                                height: 1.7),
                          ),
                        ],
                      ),
                    ),

                    SizedBox(height: r.h(24)),
                  ],
                ),
              ),
            ),

            // ── Tombol Selengkapnya — SELALU bisa ditekan ──────────
            Padding(
              padding: EdgeInsets.fromLTRB(
                  r.w(20), r.h(8), r.w(20), r.h(20)),
              child: SizedBox(
                width: double.infinity,
                height: r.h(52),
                child: ElevatedButton(
                  // Tombol selalu aktif — pageUrl selalu ada (fallback ke URL statis)
                  onPressed: () => _bukaWikipedia(context),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFF28B6E),
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(r.r(32)),
                    ),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        'Selengkapnya',
                        style: GoogleFonts.inter(
                            fontSize: r.sp(15),
                            fontWeight: FontWeight.w600,
                            color: Colors.white),
                      ),
                      SizedBox(width: r.w(8)),
                      const Icon(Icons.open_in_new,
                          size: 17, color: Colors.white),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
