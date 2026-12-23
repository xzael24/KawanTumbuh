import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../services/dysgraphia_service.dart';
import '../services/assessment_store.dart';

class ApresiasiDysgraphiaScreen extends StatelessWidget {
  const ApresiasiDysgraphiaScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final result =
        ModalRoute.of(context)?.settings.arguments as DysgraphiaResult?;

    // Simpan ke store supaya bisa diakses di hasil_assessment_screen
    if (result != null) {
      AssessmentStore.instance.dysgraphiaResult = result;
    }

    return Scaffold(
      backgroundColor: const Color(0xFFFAF7F2),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  // ── Ilustrasi ──────────────────────────────
                  Flexible(
                    child: Image.asset(
                      'assets/images/apresiasi_kids.png',
                      fit: BoxFit.contain,
                      errorBuilder: (ctx, err, stack) => const Icon(
                        Icons.emoji_events_rounded,
                        size: 120,
                        color: Color(0xFF5F8F8A),
                      ),
                    ),
                  ),

                  const SizedBox(height: 36),

                  Text(
                    'Kerja Bagus!',
                    textAlign: TextAlign.center,
                    style: GoogleFonts.quicksand(
                      fontSize: 26,
                      fontWeight: FontWeight.w700,
                      color: const Color(0xFF1A1A1A),
                    ),
                  ),

                  const SizedBox(height: 14),

                  Text(
                    'Sesi menulis sudah selesai.',
                    textAlign: TextAlign.center,
                    style: GoogleFonts.quicksand(
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                      color: const Color(0xFF7A7A7A),
                      height: 1.6,
                    ),
                  ),
                ],
              ),
            ),

            // ── Tombol Lanjut ──────────────────────────────────
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
              child: SizedBox(
                width: double.infinity,
                height: 50,
                child: ElevatedButton(
                  onPressed: () => Navigator.of(context)
                      .pushReplacementNamed('/kuesioner-ikhtisar'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF5F8F8A),
                    foregroundColor: Colors.white,
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(32),
                    ),
                  ),
                  child: Text(
                    'Lanjut',
                    style: GoogleFonts.quicksand(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: Colors.white,
                    ),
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
