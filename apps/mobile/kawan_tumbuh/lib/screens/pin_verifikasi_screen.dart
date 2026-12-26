import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import '../core/constants/app_colors.dart';
import '../core/utils/responsive.dart';
import '../services/auth_store.dart';
import '../widgets/primary_button.dart';

/// Layar verifikasi PIN orang tua sebelum membuka halaman Laporan.
/// Ambil PIN dari data anak pertama milik user, bandingkan secara lokal.
class PinVerifikasiScreen extends StatefulWidget {
  const PinVerifikasiScreen({super.key});

  @override
  State<PinVerifikasiScreen> createState() => _PinVerifikasiScreenState();
}

class _PinVerifikasiScreenState extends State<PinVerifikasiScreen> {
  final List<TextEditingController> _controllers =
      List.generate(4, (_) => TextEditingController());
  final List<FocusNode> _focusNodes = List.generate(4, (_) => FocusNode());

  String? _savedPin;        // PIN yang disimpan di data anak
  bool _loading = true;     // sedang fetch PIN dari API
  bool _error = false;      // PIN salah
  bool _noPin = false;      // anak belum punya PIN

  String get _inputPin => _controllers.map((c) => c.text).join();
  bool get _complete => _inputPin.length == 4;

  @override
  void initState() {
    super.initState();
    _fetchPin();
  }

  Future<void> _fetchPin() async {
    try {
      final children = await authStore.getChildren();
      if (mounted) {
        final pin = children.isNotEmpty
            ? children.first['parentPin'] as String?
            : null;
        setState(() {
          _savedPin = pin;
          _noPin = pin == null || pin.isEmpty;
          _loading = false;
        });
        // Kalau belum ada PIN, langsung ke laporan
        if (_noPin && mounted) {
          Navigator.of(context).pushReplacementNamed('/laporan-screen');
        }
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void dispose() {
    for (final c in _controllers) c.dispose();
    for (final f in _focusNodes) f.dispose();
    super.dispose();
  }

  void _onDigitChanged(int index, String value) {
    if (value.length == 1 && index < 3) {
      _focusNodes[index + 1].requestFocus();
    }
    setState(() => _error = false);
  }

  void _onKeyDown(int index, RawKeyEvent event) {
    if (event is RawKeyDownEvent &&
        event.logicalKey == LogicalKeyboardKey.backspace &&
        _controllers[index].text.isEmpty &&
        index > 0) {
      _focusNodes[index - 1].requestFocus();
      _controllers[index - 1].clear();
      setState(() {});
    }
  }

  void _verifikasi() {
    if (_inputPin == _savedPin) {
      Navigator.of(context).pushReplacementNamed('/laporan-screen');
    } else {
      // Kocok ulang kotak PIN dan tampilkan error
      for (final c in _controllers) c.clear();
      _focusNodes[0].requestFocus();
      setState(() => _error = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final r = Responsive.of(context);

    if (_loading) {
      return const Scaffold(
        backgroundColor: Color(0xFFF5F0E8),
        body: Center(child: CircularProgressIndicator()),
      );
    }

    return Scaffold(
      backgroundColor: const Color(0xFFF5F0E8),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: EdgeInsets.symmetric(
                    horizontal: r.w(24), vertical: r.h(20)),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // ── Tombol kembali ──────────────────────────
                    GestureDetector(
                      onTap: () => Navigator.pop(context),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.arrow_back,
                              size: r.sp(20),
                              color: AppColors.textDark),
                          SizedBox(width: r.w(6)),
                          Text(
                            'Kembali',
                            style: GoogleFonts.inter(
                              fontSize: r.sp(14),
                              fontWeight: FontWeight.w500,
                              color: AppColors.textDark,
                            ),
                          ),
                        ],
                      ),
                    ),

                    SizedBox(height: r.h(60)),

                    // ── Judul & kotak PIN ───────────────────────
                    Center(
                      child: Column(
                        children: [
                          Text(
                            'Masukkan PIN Anak',
                            style: GoogleFonts.inter(
                              fontSize: r.sp(22),
                              fontWeight: FontWeight.w700,
                              color: AppColors.textDark,
                            ),
                            textAlign: TextAlign.center,
                          ),
                          SizedBox(height: r.h(32)),

                          // 4 kotak PIN
                          Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: List.generate(4, (i) {
                              return Padding(
                                padding: EdgeInsets.symmetric(
                                    horizontal: r.w(8)),
                                child: RawKeyboardListener(
                                  focusNode: FocusNode(),
                                  onKey: (e) => _onKeyDown(i, e),
                                  child: SizedBox(
                                    width: r.r(56),
                                    height: r.r(56),
                                    child: TextField(
                                      controller: _controllers[i],
                                      focusNode: _focusNodes[i],
                                      keyboardType: TextInputType.number,
                                      textAlign: TextAlign.center,
                                      maxLength: 1,
                                      obscureText: true,
                                      inputFormatters: [
                                        FilteringTextInputFormatter
                                            .digitsOnly,
                                      ],
                                      style: GoogleFonts.inter(
                                        fontSize: r.sp(20),
                                        fontWeight: FontWeight.w700,
                                        color: AppColors.textDark,
                                      ),
                                      decoration: InputDecoration(
                                        counterText: '',
                                        filled: true,
                                        fillColor: Colors.white,
                                        contentPadding: EdgeInsets.zero,
                                        enabledBorder: OutlineInputBorder(
                                          borderRadius:
                                              BorderRadius.circular(r.r(12)),
                                          borderSide: BorderSide(
                                            color: _error
                                                ? Colors.red
                                                : (_controllers[i]
                                                        .text
                                                        .isNotEmpty
                                                    ? AppColors.pink
                                                    : AppColors.border),
                                            width: 1.5,
                                          ),
                                        ),
                                        focusedBorder: OutlineInputBorder(
                                          borderRadius:
                                              BorderRadius.circular(r.r(12)),
                                          borderSide: BorderSide(
                                            color: _error
                                                ? Colors.red
                                                : AppColors.pink,
                                            width: 2,
                                          ),
                                        ),
                                      ),
                                      onChanged: (val) =>
                                          _onDigitChanged(i, val),
                                    ),
                                  ),
                                ),
                              );
                            }),
                          ),

                          SizedBox(height: r.h(16)),

                          // Pesan error atau hint
                          if (_error)
                            Text(
                              'PIN salah, coba lagi',
                              style: GoogleFonts.inter(
                                fontSize: r.sp(12),
                                fontWeight: FontWeight.w500,
                                color: Colors.red,
                              ),
                            )
                          else
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(Icons.lock_outline,
                                    size: r.r(14),
                                    color: AppColors.textMuted),
                                SizedBox(width: r.w(4)),
                                Text(
                                  'Jangan beritahukan PIN ini pada anak',
                                  style: GoogleFonts.inter(
                                    fontSize: r.sp(12),
                                    fontWeight: FontWeight.w400,
                                    color: AppColors.textMuted,
                                  ),
                                ),
                              ],
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),

            // ── Tombol Lihat Evaluasi ───────────────────────────
            Padding(
              padding: EdgeInsets.fromLTRB(r.w(24), 0, r.w(24), r.h(32)),
              child: PrimaryButton(
                label: 'Lihat Evaluasi',
                enabled: _complete,
                onPressed: _verifikasi,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
