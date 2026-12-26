// Sesi treatment: Mengenal Huruf dan Bunyi — Halaman Materi
// Menampilkan huruf besar satu per satu. Suara diucapkan via Microsoft Edge
// Neural TTS (id-ID-GadisNeural) — natural, bukan robotic.

import 'dart:async';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../core/constants/app_colors.dart';
import '../core/utils/local_audio_service.dart';
import '../core/utils/responsive.dart';

class TreatmentHurufBunyiMateriScreen extends StatefulWidget {
  const TreatmentHurufBunyiMateriScreen({super.key});

  @override
  State<TreatmentHurufBunyiMateriScreen> createState() =>
      _TreatmentHurufBunyiMateriScreenState();
}

class _TreatmentHurufBunyiMateriScreenState
    extends State<TreatmentHurufBunyiMateriScreen> {
  final List<String> _hurufList = ['A', 'I', 'U', 'E', 'O'];
  int _currentIndex = 0;
  bool _audioPlaying = false;
  StreamSubscription<bool>? _playingSub;

  final _tts = LocalAudioService.instance;

  @override
  void initState() {
    super.initState();
    // Pantau status playing untuk animasi tombol
    _playingSub = _tts.playingStream.listen((playing) {
      if (mounted) setState(() => _audioPlaying = playing);
    });
    // Ucapkan huruf pertama otomatis
    WidgetsBinding.instance
        .addPostFrameCallback((_) => _speak());
  }

  Future<void> _speak() => _tts.speak(_hurufList[_currentIndex]);

  void _lanjut() {
    if (_currentIndex < _hurufList.length - 1) {
      setState(() => _currentIndex++);
      Future.delayed(const Duration(milliseconds: 300), _speak);
    } else {
      _tts.stop();
      Navigator.pushReplacementNamed(
          context, '/treatment-huruf-bunyi-soal');
    }
  }

  @override
  void dispose() {
    _playingSub?.cancel();
    _tts.stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final r = Responsive.of(context);
    final huruf = _hurufList[_currentIndex];

    return Scaffold(
      backgroundColor: const Color(0xFFF5F0E8),
      body: SafeArea(
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: r.w(24)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(height: r.h(20)),

              // ── Tombol kembali ─────────────────────────────────────────
              GestureDetector(
                onTap: () {
                  _tts.stop();
                  Navigator.pop(context);
                },
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.arrow_back,
                        size: r.sp(20), color: AppColors.textDark),
                    SizedBox(width: r.w(6)),
                    Text('Kembali',
                        style: GoogleFonts.inter(
                          fontSize: r.sp(14),
                          fontWeight: FontWeight.w500,
                          color: AppColors.textDark,
                        )),
                  ],
                ),
              ),

              SizedBox(height: r.h(28)),

              // ── Judul ──────────────────────────────────────────────────
              Center(
                child: Text(
                  'Yuk kenalan dengan\nHuruf',
                  textAlign: TextAlign.center,
                  style: GoogleFonts.inter(
                    fontSize: r.sp(22),
                    fontWeight: FontWeight.w700,
                    color: AppColors.textDark,
                    height: 1.35,
                  ),
                ),
              ),

              SizedBox(height: r.h(32)),

              // ── Kartu Huruf ────────────────────────────────────────────
              Center(
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 300),
                  transitionBuilder: (child, anim) => FadeTransition(
                    opacity: anim,
                    child: ScaleTransition(scale: anim, child: child),
                  ),
                  child: Container(
                    key: ValueKey(huruf),
                    width: r.w(260),
                    height: r.h(190),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(r.r(20)),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.07),
                          blurRadius: 16,
                          offset: const Offset(0, 4),
                        ),
                      ],
                    ),
                    child: Center(
                      child: Text(
                        huruf,
                        style: GoogleFonts.inter(
                          fontSize: r.sp(96),
                          fontWeight: FontWeight.w700,
                          color: AppColors.textDark,
                        ),
                      ),
                    ),
                  ),
                ),
              ),

              SizedBox(height: r.h(28)),

              // ── Tombol Audio ───────────────────────────────────────────
              GestureDetector(
                onTap: _speak,
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 150),
                  width: r.w(72),
                  height: r.w(72),
                  decoration: BoxDecoration(
                    color: _audioPlaying
                        ? const Color(0xFFE87070)
                        : const Color(0xFFF28B8B),
                    borderRadius: BorderRadius.circular(r.r(16)),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFFF28B8B).withValues(alpha: 0.45),
                        blurRadius: 12,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Icon(
                    _audioPlaying
                        ? Icons.graphic_eq_rounded
                        : Icons.volume_up_rounded,
                    color: Colors.white,
                    size: r.sp(32),
                  ),
                ),
              ),

              SizedBox(height: r.h(8)),
              Text(
                'Ketuk untuk mendengar bunyi huruf',
                style: GoogleFonts.inter(
                    fontSize: r.sp(12), color: AppColors.textMuted),
              ),

              // ── Dot indicator ──────────────────────────────────────────
              SizedBox(height: r.h(16)),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: List.generate(_hurufList.length, (i) {
                  final active = i == _currentIndex;
                  return AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    margin: EdgeInsets.only(right: r.w(6)),
                    width: active ? r.w(20) : r.w(8),
                    height: r.h(8),
                    decoration: BoxDecoration(
                      color: active
                          ? const Color(0xFFF28B6E)
                          : const Color(0xFFD9D9D9),
                      borderRadius: BorderRadius.circular(r.r(4)),
                    ),
                  );
                }),
              ),

              const Spacer(),

              // ── Tombol Lanjut ──────────────────────────────────────────
              SizedBox(
                width: double.infinity,
                height: r.h(52),
                child: ElevatedButton(
                  onPressed: _lanjut,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFF28B6E),
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(r.r(32)),
                    ),
                  ),
                  child: Text(
                    _currentIndex < _hurufList.length - 1
                        ? 'Lanjut'
                        : 'Mulai Soal',
                    style: GoogleFonts.inter(
                      fontSize: r.sp(16),
                      fontWeight: FontWeight.w600,
                      color: Colors.white,
                    ),
                  ),
                ),
              ),

              SizedBox(height: r.h(28)),
            ],
          ),
        ),
      ),
    );
  }
}
