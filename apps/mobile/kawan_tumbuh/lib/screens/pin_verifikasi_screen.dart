import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import '../core/constants/app_colors.dart';
import '../core/utils/responsive.dart';
import '../services/auth_store.dart';
import '../services/auth_service.dart';
import '../services/social_auth_service.dart';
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

  String? _childId;
  bool _loading = true;
  bool _error = false;
  bool _noPin = false;
  bool _isGoogleUser = false;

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
      final socials = await AuthService().getSocialAccounts();
      final isGoogle = socials.any((s) =>
          (s['provider'] as String?)?.toLowerCase() == 'google');
      if (mounted) {
        final child = children.isNotEmpty ? children.first : null;
        final hasPin = child != null &&
            (child['hasPin'] == true || child['parentPin'] != null);
        setState(() {
          _childId = child?['id'] as String?;
          _noPin = !hasPin;
          _isGoogleUser = isGoogle;
          _loading = false;
        });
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

  Future<void> _verifikasi() async {
    if (_childId == null) return;
    final ok = await authStore.verifyPin(
      childId: _childId!,
      pin: _inputPin,
    );
    if (ok) {
      if (mounted) Navigator.of(context).pushReplacementNamed('/laporan-screen');
    } else {
      for (final c in _controllers) c.clear();
      _focusNodes[0].requestFocus();
      setState(() => _error = true);
    }
  }

  // ── Lupa PIN — deteksi tipe login ────────────────────────────────────
  void _showLupaPin() {
    if (_isGoogleUser) {
      _showLupaPinGoogle();
    } else {
      _showLupaPinPassword();
    }
  }

  // ── Lupa PIN lewat konfirmasi Google ──────────────────────────────────
  void _showLupaPinGoogle() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text('Verifikasi Google',
            style: GoogleFonts.inter(fontWeight: FontWeight.w700)),
        content: Text(
          'Kamu akan diminta konfirmasi akun Google untuk melanjutkan.',
          style: GoogleFonts.inter(fontSize: 13, color: AppColors.textMuted),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text('Batal',
                style: GoogleFonts.inter(
                    color: AppColors.textMuted, fontWeight: FontWeight.w600)),
          ),
          TextButton(
            onPressed: () async {
              Navigator.pop(ctx);
              try {
                final social = SocialAuthService();
                await social.signInWithGoogle();
                if (mounted) {
                  Navigator.of(context).pushReplacementNamed('/laporan-screen');
                }
              } catch (_) {
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                    content: Text('Verifikasi Google gagal, coba lagi.',
                        style: GoogleFonts.inter(color: Colors.white)),
                    backgroundColor: Colors.red,
                    behavior: SnackBarBehavior.floating,
                  ));
                }
              }
            },
            child: Text('Lanjut dengan Google',
                style: GoogleFonts.inter(
                    color: AppColors.pink, fontWeight: FontWeight.w700)),
          ),
        ],
      ),
    );
  }

  // ── Lupa PIN lewat password akun ──────────────────────────────────────
  void _showLupaPinPassword() {
    final passwordCtrl = TextEditingController();
    bool obscure = true;
    bool loading = false;
    String? errorMsg;

    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialog) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: Text('Verifikasi Identitas',
              style: GoogleFonts.inter(fontWeight: FontWeight.w700)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Masukkan password akun kamu untuk melanjutkan.',
                style: GoogleFonts.inter(
                    fontSize: 13, color: AppColors.textMuted),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: passwordCtrl,
                obscureText: obscure,
                style: GoogleFonts.inter(fontSize: 14),
                decoration: InputDecoration(
                  hintText: 'Password',
                  hintStyle: GoogleFonts.inter(color: AppColors.textMuted),
                  filled: true,
                  fillColor: const Color(0xFFF5F0E8),
                  contentPadding: const EdgeInsets.symmetric(
                      horizontal: 16, vertical: 12),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(10),
                    borderSide: BorderSide.none,
                  ),
                  suffixIcon: IconButton(
                    icon: Icon(
                      obscure ? Icons.visibility_off : Icons.visibility,
                      color: AppColors.textMuted, size: 20,
                    ),
                    onPressed: () => setDialog(() => obscure = !obscure),
                  ),
                ),
              ),
              if (errorMsg != null) ...[
                const SizedBox(height: 8),
                Text(errorMsg!,
                    style: GoogleFonts.inter(
                        fontSize: 12,
                        color: Colors.red,
                        fontWeight: FontWeight.w500)),
              ],
            ],
          ),
          actions: [
            TextButton(
              onPressed: loading ? null : () => Navigator.pop(ctx),
              child: Text('Batal',
                  style: GoogleFonts.inter(
                      color: AppColors.textMuted,
                      fontWeight: FontWeight.w600)),
            ),
            TextButton(
              onPressed: loading
                  ? null
                  : () async {
                      final password = passwordCtrl.text.trim();
                      if (password.isEmpty) {
                        setDialog(() => errorMsg = 'Password tidak boleh kosong');
                        return;
                      }
                      setDialog(() { loading = true; errorMsg = null; });
                      try {
                        final email = authStore.session?.user.email ?? '';
                        await AuthService().login(email: email, password: password);
                        if (ctx.mounted) Navigator.pop(ctx);
                        if (mounted) {
                          Navigator.of(context).pushReplacementNamed('/laporan-screen');
                        }
                      } catch (_) {
                        setDialog(() {
                          loading = false;
                          errorMsg = 'Password salah, coba lagi';
                        });
                      }
                    },
              child: loading
                  ? const SizedBox(width: 16, height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2))
                  : Text('Lanjut',
                      style: GoogleFonts.inter(
                          color: AppColors.pink,
                          fontWeight: FontWeight.w700)),
            ),
          ],
        ),
      ),
    );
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

                          SizedBox(height: r.h(16)),

                          // Tombol Lupa PIN
                          GestureDetector(
                            onTap: _showLupaPin,
                            child: Text(
                              'Lupa PIN?',
                              style: GoogleFonts.inter(
                                fontSize: r.sp(13),
                                fontWeight: FontWeight.w600,
                                color: AppColors.pink,
                                decoration: TextDecoration.underline,
                                decorationColor: AppColors.pink,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),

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
