import 'package:flutter/material.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import '../services/auth_store.dart';
import '../core/constants/app_constants.dart';

class DaftarProfilAnakScreen extends StatefulWidget {
  const DaftarProfilAnakScreen({super.key});

  @override
  State<DaftarProfilAnakScreen> createState() => _DaftarProfilAnakScreenState();
}

class _DaftarProfilAnakScreenState extends State<DaftarProfilAnakScreen> {
  List<Map<String, dynamic>> _children = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadChildren();
  }

  Future<void> _loadChildren() async {
    setState(() => _isLoading = true);
    final children = await authStore.getChildren();
    if (mounted) {
      setState(() {
        _children = children;
        _isLoading = false;
      });
    }
  }

  // ── Hitung umur dari tanggal lahir ────────────────────────────────────
  String _buildUmurLabel(Map<String, dynamic> anak) {
    final gender = anak['gender'] as String? ?? '-';
    final genderLabel = gender == 'male' ? 'Laki-laki' : 'Perempuan';
    final dobStr = anak['dateOfBirth'] as String?;
    if (dobStr != null) {
      final dob = DateTime.tryParse(dobStr);
      if (dob != null) {
        final umur = DateTime.now().difference(dob).inDays ~/ 365;
        return '$umur Tahun · $genderLabel';
      }
    }
    return genderLabel;
  }

  // ── Popup konfirmasi pindah akun anak ───────────────────────────────
  void _konfirmasiPindahAnak(Map<String, dynamic> anak) {
    final nama = anak['name'] as String? ?? 'Anak';
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text(
          'Pindah Akun Anak',
          style: GoogleFonts.quicksand(fontWeight: FontWeight.w700),
        ),
        content: Text(
          'Yakin mau berpindah ke akun "$nama"?',
          style: GoogleFonts.quicksand(
              fontSize: 13, color: const Color(0xFF888888)),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(
              'Batal',
              style: GoogleFonts.quicksand(
                  fontWeight: FontWeight.w600,
                  color: const Color(0xFF888888)),
            ),
          ),
          TextButton(
            onPressed: () async {
              Navigator.pop(context);
              final childId = anak['id'] as String;
              await authStore.setActiveChild(childId);
              if (mounted) {
                Navigator.pushReplacementNamed(
                  context,
                  AppConstants.routeProfil,
                );
              }
            },
            child: Text(
              'Ya, Pindah',
              style: GoogleFonts.quicksand(
                  fontWeight: FontWeight.w700,
                  color: const Color(0xFF5F8F8A)),
            ),
          ),
        ],
      ),
    );
  }

  // ── Dialog konfirmasi hapus ───────────────────────────────────────────
  void _konfirmasiHapus(Map<String, dynamic> anak) {
    final nama = anak['name'] as String? ?? 'Anak';
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text(
          'Hapus Profil Anak',
          style: GoogleFonts.quicksand(fontWeight: FontWeight.w700),
        ),
        content: Text(
          'Profil "$nama" akan dihapus secara permanen. Lanjutkan?',
          style: GoogleFonts.quicksand(fontSize: 13, color: const Color(0xFF888888)),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text('Batal',
                style: GoogleFonts.quicksand(
                    fontWeight: FontWeight.w600, color: const Color(0xFF5F8F8A))),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              // Lanjut ke verifikasi PIN
              _verifikasiPinHapus(anak);
            },
            child: Text('Lanjut',
                style: GoogleFonts.quicksand(
                    fontWeight: FontWeight.w700, color: const Color(0xFFD94040))),
          ),
        ],
      ),
    );
  }

  void _verifikasiPinHapus(Map<String, dynamic> anak) async {
    final childId = anak['id'] as String;
    // Cek apakah anak punya PIN
    final children = await authStore.getChildren();
    final child = children.firstWhere((c) => c['id'] == childId,
        orElse: () => anak);
    final hasPin = child['hasPin'] == true || child['parentPin'] != null;

    if (!hasPin) {
      await _hapusAnak(childId);
      return;
    }

    if (!mounted) return;

    final pinCtrls = List.generate(4, (_) => TextEditingController());
    final focusNodes = List.generate(4, (_) => FocusNode());
    bool pinError = false;

    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialog) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: Text('Masukkan PIN',
              style: GoogleFonts.quicksand(fontWeight: FontWeight.w700)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('Masukkan PIN orang tua untuk konfirmasi penghapusan.',
                  style: GoogleFonts.quicksand(
                      fontSize: 13, color: const Color(0xFF888888))),
              const SizedBox(height: 20),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(4, (i) => Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  child: SizedBox(
                    width: 48, height: 48,
                    child: TextField(
                      controller: pinCtrls[i],
                      focusNode: focusNodes[i],
                      keyboardType: TextInputType.number,
                      textAlign: TextAlign.center,
                      maxLength: 1,
                      obscureText: true,
                      inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                      style: GoogleFonts.quicksand(
                          fontSize: 18, fontWeight: FontWeight.w700),
                      decoration: InputDecoration(
                        counterText: '',
                        filled: true,
                        fillColor: const Color(0xFFF5F0E8),
                        contentPadding: EdgeInsets.zero,
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(10),
                          borderSide: BorderSide(
                            color: pinError ? Colors.red : const Color(0xFFDDDDDD),
                          ),
                        ),
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(10),
                          borderSide: BorderSide(
                            color: pinError ? Colors.red : const Color(0xFFDDDDDD),
                          ),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(10),
                          borderSide: BorderSide(
                            color: pinError ? Colors.red : const Color(0xFFD94040),
                            width: 2,
                          ),
                        ),
                      ),
                      onChanged: (val) {
                        if (val.length == 1 && i < 3) {
                          focusNodes[i + 1].requestFocus();
                        }
                        setDialog(() => pinError = false);
                      },
                    ),
                  ),
                )),
              ),
              if (pinError) ...[
                const SizedBox(height: 8),
                Text('PIN salah, coba lagi',
                    style: GoogleFonts.quicksand(
                        fontSize: 12,
                        color: Colors.red,
                        fontWeight: FontWeight.w600)),
              ],
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: Text('Batal',
                  style: GoogleFonts.quicksand(
                      color: const Color(0xFF888888),
                      fontWeight: FontWeight.w600)),
            ),
            TextButton(
              onPressed: () async {
                final inputPin = pinCtrls.map((c) => c.text).join();
                if (inputPin.length < 4) return;
                // Verifikasi PIN lewat API
                final ok = await authStore.verifyPin(
                  childId: childId,
                  pin: inputPin,
                );
                if (ok) {
                  Navigator.pop(ctx);
                  await _hapusAnak(childId);
                } else {
                  for (final c in pinCtrls) c.clear();
                  focusNodes[0].requestFocus();
                  setDialog(() => pinError = true);
                }
              },
              child: Text('Konfirmasi',
                  style: GoogleFonts.quicksand(
                      color: const Color(0xFFD94040),
                      fontWeight: FontWeight.w700)),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _hapusAnak(String childId) async {
    try {
      await authStore.deleteChild(childId: childId);
      await _loadChildren();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Profil anak berhasil dihapus',
                style: GoogleFonts.quicksand(fontWeight: FontWeight.w600)),
            backgroundColor: const Color(0xFF5F8F8A),
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Gagal menghapus: $e',
                style: GoogleFonts.quicksand(fontWeight: FontWeight.w600)),
            backgroundColor: Colors.red,
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F0E8),
      body: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // ── Top bar ──────────────────────────────────────────────
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
              child: GestureDetector(
                onTap: () => Navigator.pop(context),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.arrow_back_ios_new_rounded,
                        size: 18, color: Color(0xFF1A1A1A)),
                    const SizedBox(width: 6),
                    Text(
                      'Kembali',
                      style: GoogleFonts.quicksand(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: const Color(0xFF1A1A1A),
                      ),
                    ),
                  ],
                ),
              ),
            ),

            // ── Judul ────────────────────────────────────────────────
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Text(
                'Daftar Profil Anak',
                style: GoogleFonts.quicksand(
                  fontSize: 24,
                  fontWeight: FontWeight.w700,
                  color: const Color(0xFF1A1A1A),
                ),
              ),
            ),

            const SizedBox(height: 20),

            // ── Daftar anak ──────────────────────────────────────────
            Expanded(
              child: _isLoading
                  ? const Center(child: CircularProgressIndicator())
                  : _children.isEmpty
                      ? _buildEmpty()
                      : _buildList(),
            ),

            // ── Tombol Tambah ─────────────────────────────────────────
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
              child: SizedBox(
                width: double.infinity,
                height: 50,
                child: ElevatedButton(
                  onPressed: () async {
                    await Navigator.pushNamed(
                        context, AppConstants.routeAddProfile);
                    _loadChildren();
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFF28B6E),
                    foregroundColor: Colors.white,
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14)),
                  ),
                  child: Text(
                    'Tambah',
                    style: GoogleFonts.quicksand(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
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

  // ── List tile setiap anak ─────────────────────────────────────────────
  Widget _buildList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      itemCount: _children.length,
      separatorBuilder: (_, index) => const SizedBox(height: 12),
      itemBuilder: (_, index) => _buildAnakTile(_children[index]),
    );
  }

  Widget _buildAnakTile(Map<String, dynamic> anak) {
    final nama = anak['name'] as String? ?? '-';
    final umurLabel = _buildUmurLabel(anak);
    final gender = anak['gender'] as String? ?? 'female';
    final isMale = gender == 'male';
    final childId = anak['id'] as String? ?? '';
    final isActive = authStore.activeChildId == childId;

    return GestureDetector(
      onTap: () {
        if (!isActive) {
          _konfirmasiPindahAnak(anak);
        }
        // kalau aktif, tidak ada aksi
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: isActive
              ? Border.all(color: const Color(0xFF5F8F8A), width: 2)
              : null,
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: isActive ? 0.08 : 0.04),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Row(
          children: [
            // Avatar
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                color: isMale ? const Color(0xFFD4EBE9) : const Color(0xFFFFE4E4),
                shape: BoxShape.circle,
                border: Border.all(
                  color: isMale
                      ? const Color(0xFF5F8F8A).withValues(alpha: 0.4)
                      : const Color(0xFFF28B6E).withValues(alpha: 0.4),
                  width: 2,
                ),
              ),
              child: Icon(
                isMale ? Icons.face_rounded : Icons.face_3_rounded,
                size: 32,
                color: isMale ? const Color(0xFF5F8F8A) : const Color(0xFFF28B6E),
              ),
            ),

            const SizedBox(width: 12),

            // Nama, umur, badge aktif
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          nama,
                          style: GoogleFonts.quicksand(
                            fontSize: 14,
                            fontWeight: FontWeight.w700,
                            color: const Color(0xFF1A1A1A),
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      if (isActive) ...[
                        const SizedBox(width: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: const Color(0xFF5F8F8A),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            'Aktif',
                            style: GoogleFonts.quicksand(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: Colors.white,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(
                    umurLabel,
                    style: GoogleFonts.quicksand(
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                      color: const Color(0xFF888888),
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(width: 8),

            // Tombol Hapus
            _actionButton(
              label: 'Hapus',
              color: isActive
                  ? const Color(0xFFEEEEEE)
                  : const Color(0xFFFFCECD),
              textColor: isActive
                  ? const Color(0xFFBBBBBB)
                  : const Color(0xFFD94040),
              onTap: isActive ? null : () => _konfirmasiHapus(anak),
              tooltip: isActive
                  ? 'Tidak bisa menghapus profil yang sedang aktif'
                  : null,
            ),
          ],
        ),
      ),
    );
  }

  Widget _actionButton({
    required String label,
    required Color color,
    required Color textColor,
    required VoidCallback? onTap,
    String? tooltip,
  }) {
    final btn = GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(20),
        ),
        child: Text(
          label,
          style: GoogleFonts.quicksand(
            fontSize: 11,
            fontWeight: FontWeight.w700,
            color: textColor,
          ),
        ),
      ),
    );

    if (tooltip != null) {
      return Tooltip(message: tooltip, child: btn);
    }
    return btn;
  }

  // ── Empty state ───────────────────────────────────────────────────────
  Widget _buildEmpty() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(Icons.child_care_rounded,
              size: 64, color: Color(0xFFCCCCCC)),
          const SizedBox(height: 16),
          Text(
            'Belum ada profil anak',
            style: GoogleFonts.quicksand(
              fontSize: 15,
              fontWeight: FontWeight.w600,
              color: const Color(0xFFAAAAAA),
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'Tekan "Tambah" untuk membuat profil anak',
            style: GoogleFonts.quicksand(
                fontSize: 12, color: const Color(0xFFBBBBBB)),
          ),
        ],
      ),
    );
  }
}
