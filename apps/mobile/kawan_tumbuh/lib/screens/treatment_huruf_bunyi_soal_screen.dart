// Sesi treatment: Mengenal Huruf dan Bunyi — Halaman Soal
// Suara mengucapkan huruf (Edge Neural TTS), anak memilih huruf yang sesuai.

import 'dart:async';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../core/constants/app_colors.dart';
import '../core/utils/edge_tts_service.dart';
import '../core/utils/responsive.dart';
import '../core/constants/app_constants.dart';

class _Soal {
  const _Soal({required this.hurufBenar, required this.pilihanHuruf});
  final String hurufBenar;
  final List<String> pilihanHuruf;
}

const List<_Soal> _soalList = [
  _Soal(hurufBenar: 'A', pilihanHuruf: ['A', 'B', 'C', 'F']),
  _Soal(hurufBenar: 'I', pilihanHuruf: ['U', 'I', 'T', 'P']),
  _Soal(hurufBenar: 'U', pilihanHuruf: ['O', 'A', 'U', 'E']),
  _Soal(hurufBenar: 'E', pilihanHuruf: ['B', 'D', 'F', 'E']),
  _Soal(hurufBenar: 'O', pilihanHuruf: ['O', 'Q', 'C', 'G']),
];

const _pilihanColors = [
  Color(0xFFFFD580),
  Color(0xFFF4A7B8),
  Color(0xFF7FCEC8),
  Color(0xFFFFD580),
];

class TreatmentHurufBunyiSoalScreen extends StatefulWidget {
  const TreatmentHurufBunyiSoalScreen({super.key});

  @override
  State<TreatmentHurufBunyiSoalScreen> createState() =>
      _TreatmentHurufBunyiSoalScreenState();
}

class _TreatmentHurufBunyiSoalScreenState
    extends State<TreatmentHurufBunyiSoalScreen> {
  int _currentSoal = 0;
  String? _selectedJawaban;
  bool _answered = false;
  int _benar = 0;
  bool _audioPlaying = false;
  StreamSubscription<bool>? _playingSub;

  final _tts = EdgeTtsService.instance;

  _Soal get _soal => _soalList[_currentSoal];
  int get _totalSoal => _soalList.length;

  @override
  void initState() {
    super.initState();
    _playingSub = _tts.playingStream.listen((playing) {
      if (mounted) setState(() => _audioPlaying = playing);
    });
    WidgetsBinding.instance.addPostFrameCallback((_) => _speak());
  }

  Future<void> _speak() => _tts.speak(_soal.hurufBenar);

  void _pilihJawaban(String huruf) {
    if (_answered) return;
    final benar = huruf == _soal.hurufBenar;
    setState(() {
      _selectedJawaban = huruf;
      _answered = true;
      if (benar) _benar++;
    });
    // Konfirmasi verbal setelah jawab
    final respon = benar ? 'Benar! Bagus sekali!' : 'Jawabannya adalah ${_soal.hurufBenar}';
    Future.delayed(const Duration(milliseconds: 300), () => _tts.speak(respon));
  }

  void _lanjut() {
    if (_currentSoal < _totalSoal - 1) {
      setState(() {
        _currentSoal++;
        _selectedJawaban = null;
        _answered = false;
      });
      Future.delayed(const Duration(milliseconds: 400), _speak);
    } else {
      _tts.stop();
      Navigator.pushReplacementNamed(
        context,
        AppConstants.routeTreatmentHurufBunyiSelesai,
        arguments: {
          'benar': _benar,
          'total': _totalSoal,
          'namaSession': 'Sesi 1: Mengenal Huruf dan Bunyi',
        },
      );
    }
  }

  Color _warnaPilihan(int index, String huruf) {
    if (!_answered) return _pilihanColors[index % _pilihanColors.length];
    if (huruf == _soal.hurufBenar) return const Color(0xFF6BCB77);
    if (huruf == _selectedJawaban) return const Color(0xFFFF6B6B);
    return _pilihanColors[index % _pilihanColors.length].withValues(alpha: 0.4);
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

    return Scaffold(
      backgroundColor: const Color(0xFFF5F0E8),
      body: SafeArea(
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: r.w(24)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              SizedBox(height: r.h(24)),

              // ── Step indicator ─────────────────────────────────────────
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(_totalSoal, (i) {
                  final active = i == _currentSoal;
                  final done = i < _currentSoal;
                  return AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    margin: EdgeInsets.symmetric(horizontal: r.w(5)),
                    width: r.w(32),
                    height: r.w(32),
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: active
                          ? const Color(0xFFF28B6E)
                          : done
                              ? const Color(0xFF6BCB77)
                              : Colors.white,
                      border: Border.all(
                        color: active
                            ? const Color(0xFFF28B6E)
                            : done
                                ? const Color(0xFF6BCB77)
                                : const Color(0xFFD9D9D9),
                        width: 1.5,
                      ),
                    ),
                    child: Center(
                      child: Text(
                        '${i + 1}',
                        style: GoogleFonts.inter(
                          fontSize: r.sp(13),
                          fontWeight: FontWeight.w700,
                          color: (active || done)
                              ? Colors.white
                              : AppColors.textMuted,
                        ),
                      ),
                    ),
                  );
                }),
              ),

              SizedBox(height: r.h(32)),

              Text(
                'Dengarkan',
                style: GoogleFonts.inter(
                  fontSize: r.sp(22),
                  fontWeight: FontWeight.w700,
                  color: AppColors.textDark,
                ),
              ),

              SizedBox(height: r.h(24)),

              // ── Tombol Audio ───────────────────────────────────────────
              GestureDetector(
                onTap: _speak,
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 150),
                  width: r.w(100),
                  height: r.w(100),
                  decoration: BoxDecoration(
                    color: _audioPlaying
                        ? const Color(0xFFE87070)
                        : const Color(0xFFF28B8B),
                    borderRadius: BorderRadius.circular(r.r(20)),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFFF28B8B).withValues(alpha: 0.45),
                        blurRadius: 14,
                        offset: const Offset(0, 6),
                      ),
                    ],
                  ),
                  child: Icon(
                    _audioPlaying
                        ? Icons.graphic_eq_rounded
                        : Icons.volume_up_rounded,
                    color: Colors.white,
                    size: r.sp(44),
                  ),
                ),
              ),

              SizedBox(height: r.h(8)),
              Text(
                'Ketuk untuk mendengar ulang',
                style: GoogleFonts.inter(
                    fontSize: r.sp(12), color: AppColors.textMuted),
              ),

              SizedBox(height: r.h(24)),

              Text(
                'Huruf apa itu?',
                style: GoogleFonts.inter(
                  fontSize: r.sp(20),
                  fontWeight: FontWeight.w700,
                  color: AppColors.textDark,
                ),
              ),

              SizedBox(height: r.h(24)),

              // ── Pilihan Jawaban ────────────────────────────────────────
              Wrap(
                spacing: r.w(14),
                runSpacing: r.h(14),
                alignment: WrapAlignment.center,
                children: List.generate(_soal.pilihanHuruf.length, (i) {
                  final huruf = _soal.pilihanHuruf[i];
                  return GestureDetector(
                    onTap: () => _pilihJawaban(huruf),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      width: r.w(130),
                      height: r.h(60),
                      decoration: BoxDecoration(
                        color: _warnaPilihan(i, huruf),
                        borderRadius: BorderRadius.circular(r.r(16)),
                        boxShadow: [
                          BoxShadow(
                            color: _warnaPilihan(i, huruf)
                                .withValues(alpha: 0.4),
                            blurRadius: 8,
                            offset: const Offset(0, 3),
                          ),
                        ],
                      ),
                      child: Center(
                        child: Text(
                          huruf,
                          style: GoogleFonts.inter(
                            fontSize: r.sp(26),
                            fontWeight: FontWeight.w700,
                            color: Colors.white,
                          ),
                        ),
                      ),
                    ),
                  );
                }),
              ),

              // ── Feedback ──────────────────────────────────────────────
              SizedBox(height: r.h(16)),
              AnimatedOpacity(
                opacity: _answered ? 1.0 : 0.0,
                duration: const Duration(milliseconds: 250),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      _selectedJawaban == _soal.hurufBenar
                          ? Icons.check_circle_rounded
                          : Icons.cancel_rounded,
                      color: _selectedJawaban == _soal.hurufBenar
                          ? const Color(0xFF6BCB77)
                          : const Color(0xFFFF6B6B),
                      size: r.sp(20),
                    ),
                    SizedBox(width: r.w(6)),
                    Text(
                      _selectedJawaban == _soal.hurufBenar
                          ? 'Benar! Hebat!'
                          : 'Jawabannya adalah ${_soal.hurufBenar}',
                      style: GoogleFonts.inter(
                        fontSize: r.sp(14),
                        fontWeight: FontWeight.w600,
                        color: _selectedJawaban == _soal.hurufBenar
                            ? const Color(0xFF6BCB77)
                            : const Color(0xFFFF6B6B),
                      ),
                    ),
                  ],
                ),
              ),

              const Spacer(),

              // ── Tombol Lanjut ──────────────────────────────────────────
              AnimatedOpacity(
                opacity: _answered ? 1.0 : 0.3,
                duration: const Duration(milliseconds: 200),
                child: SizedBox(
                  width: double.infinity,
                  height: r.h(52),
                  child: ElevatedButton(
                    onPressed: _answered ? _lanjut : null,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFF28B6E),
                      disabledBackgroundColor:
                          const Color(0xFFF28B6E).withValues(alpha: 0.5),
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(r.r(32)),
                      ),
                    ),
                    child: Text(
                      _currentSoal < _totalSoal - 1 ? 'Lanjut' : 'Selesai',
                      style: GoogleFonts.inter(
                        fontSize: r.sp(16),
                        fontWeight: FontWeight.w600,
                        color: Colors.white,
                      ),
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
