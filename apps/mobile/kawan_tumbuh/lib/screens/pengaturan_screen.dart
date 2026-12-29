import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../services/auth_store.dart';
import '../core/constants/app_constants.dart';

class PengaturanScreen extends StatefulWidget {
  const PengaturanScreen({super.key});

  @override
  State<PengaturanScreen> createState() => _PengaturanScreenState();
}

class _PengaturanScreenState extends State<PengaturanScreen> {
  List<Map<String, dynamic>> _children = [];
  bool _loadingChildren = true;

  // Notifikasi toggles
  bool _notifAktivitas = true;
  bool _notifSkrining = true;

  @override
  void initState() {
    super.initState();
    _loadChildren();
  }

  Future<void> _loadChildren() async {
    final children = await authStore.getChildren();
    if (mounted) {
      setState(() {
        _children = children;
        _loadingChildren = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F0E8),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: 16),
              _buildTopBar(),
              const SizedBox(height: 20),
              _buildPageTitle(),
              const SizedBox(height: 24),

              // ── AKUN ──────────────────────────────────────────────
              _buildSectionLabel('Akun'),
              const SizedBox(height: 10),
              _buildCard(children: [
                _buildMenuItem(
                  icon: Icons.person_outline_rounded,
                  iconColor: const Color(0xFF5F8F8A),
                  label: 'Edit Profil Orang Tua',
                  onTap: _showEditProfilSheet,
                ),
                _buildDivider(),
                _buildMenuItem(
                  icon: Icons.lock_outline_rounded,
                  iconColor: const Color(0xFF5F8F8A),
                  label: 'Ganti PIN Orang Tua',
                  onTap: _showGantiPinSheet,
                ),
                _buildDivider(),
                _buildMenuItem(
                  icon: Icons.child_care_rounded,
                  iconColor: const Color(0xFFF28B6E),
                  label: 'Kelola Profil Anak',
                  onTap: _showKelolaAnakSheet,
                ),
                _buildDivider(),
                _buildMenuItem(
                  icon: Icons.person_add_alt_1_rounded,
                  iconColor: const Color(0xFFF28B6E),
                  label: 'Tambah Anak',
                  onTap: () => Navigator.pushNamed(context, AppConstants.routeAddProfile),
                ),
              ]),

              const SizedBox(height: 20),

              // ── NOTIFIKASI ────────────────────────────────────────
              _buildSectionLabel('Notifikasi'),
              const SizedBox(height: 10),
              _buildCard(children: [
                _buildToggleItem(
                  icon: Icons.notifications_active_outlined,
                  iconColor: const Color(0xFF5F8F8A),
                  label: 'Pengingat Aktivitas',
                  subtitle: 'Notifikasi jadwal terapi anak',
                  value: _notifAktivitas,
                  onChanged: (v) => setState(() => _notifAktivitas = v),
                ),
                _buildDivider(),
                _buildToggleItem(
                  icon: Icons.calendar_today_outlined,
                  iconColor: const Color(0xFF5F8F8A),
                  label: 'Pengingat Skrining',
                  subtitle: 'Ingatkan saat jadwal skrining tiba',
                  value: _notifSkrining,
                  onChanged: (v) => setState(() => _notifSkrining = v),
                ),
              ]),

              const SizedBox(height: 20),

              // ── PRIVASI & KEAMANAN ────────────────────────────────
              _buildSectionLabel('Privasi & Keamanan'),
              const SizedBox(height: 10),
              _buildCard(children: [
                _buildMenuItem(
                  icon: Icons.delete_outline_rounded,
                  iconColor: Colors.red,
                  label: 'Hapus Data Anak',
                  labelColor: Colors.red,
                  onTap: _showHapusDataAnakDialog,
                ),
                _buildDivider(),
                _buildMenuItem(
                  icon: Icons.no_accounts_outlined,
                  iconColor: Colors.red,
                  label: 'Hapus Akun',
                  labelColor: Colors.red,
                  onTap: _showHapusAkunDialog,
                ),
              ]),

              const SizedBox(height: 20),

              // ── TENTANG APLIKASI ──────────────────────────────────
              _buildSectionLabel('Tentang Aplikasi'),
              const SizedBox(height: 10),
              _buildCard(children: [
                _buildMenuItem(
                  icon: Icons.info_outline_rounded,
                  iconColor: const Color(0xFF5F8F8A),
                  label: 'Versi Aplikasi',
                  trailing: Text(
                    'v1.0.0',
                    style: GoogleFonts.quicksand(
                        fontSize: 13,
                        color: const Color(0xFF888888),
                        fontWeight: FontWeight.w500),
                  ),
                  onTap: null,
                ),
                _buildDivider(),
                _buildMenuItem(
                  icon: Icons.description_outlined,
                  iconColor: const Color(0xFF5F8F8A),
                  label: 'Syarat & Ketentuan',
                  onTap: () => _showComingSoon('Syarat & Ketentuan segera hadir!'),
                ),
                _buildDivider(),
                _buildMenuItem(
                  icon: Icons.privacy_tip_outlined,
                  iconColor: const Color(0xFF5F8F8A),
                  label: 'Kebijakan Privasi',
                  onTap: () => _showComingSoon('Kebijakan Privasi segera hadir!'),
                ),
                _buildDivider(),
                _buildMenuItem(
                  icon: Icons.headset_mic_outlined,
                  iconColor: const Color(0xFF5F8F8A),
                  label: 'Hubungi Kami',
                  onTap: () => _showComingSoon('Fitur bantuan segera hadir!'),
                ),
              ]),

              const SizedBox(height: 20),

              // ── LOGOUT ────────────────────────────────────────────
              _buildLogoutButton(),
              const SizedBox(height: 32),
            ],
          ),
        ),
      ),
    );
  }

  // ─── Komponen UI ────────────────────────────────────────────────────

  Widget _buildTopBar() {
    return GestureDetector(
      onTap: () => Navigator.pop(context),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.arrow_back_ios_new_rounded,
              size: 18, color: Color(0xFF1A1A1A)),
          const SizedBox(width: 6),
          Text('Kembali',
              style: GoogleFonts.quicksand(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: const Color(0xFF1A1A1A))),
        ],
      ),
    );
  }

  Widget _buildPageTitle() {
    return Text('Pengaturan',
        style: GoogleFonts.quicksand(
            fontSize: 26,
            fontWeight: FontWeight.w700,
            color: const Color(0xFF1A1A1A)));
  }

  Widget _buildSectionLabel(String label) {
    return Text(label,
        style: GoogleFonts.quicksand(
            fontSize: 13,
            fontWeight: FontWeight.w700,
            color: const Color(0xFF888888),
            letterSpacing: 0.5));
  }

  Widget _buildCard({required List<Widget> children}) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
              color: Colors.black.withValues(alpha: 0.05),
              blurRadius: 8,
              offset: const Offset(0, 2)),
        ],
      ),
      child: Column(children: children),
    );
  }

  Widget _buildMenuItem({
    required IconData icon,
    required Color iconColor,
    required String label,
    Color? labelColor,
    Widget? trailing,
    VoidCallback? onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        child: Row(
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                color: iconColor.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(icon, size: 20, color: iconColor),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Text(label,
                  style: GoogleFonts.quicksand(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: labelColor ?? const Color(0xFF1A1A1A))),
            ),
            trailing ??
                (onTap != null
                    ? const Icon(Icons.chevron_right_rounded,
                        size: 22, color: Color(0xFFAAAAAA))
                    : const SizedBox.shrink()),
          ],
        ),
      ),
    );
  }

  Widget _buildToggleItem({
    required IconData icon,
    required Color iconColor,
    required String label,
    required String subtitle,
    required bool value,
    required ValueChanged<bool> onChanged,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: iconColor.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, size: 20, color: iconColor),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label,
                    style: GoogleFonts.quicksand(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: const Color(0xFF1A1A1A))),
                Text(subtitle,
                    style: GoogleFonts.quicksand(
                        fontSize: 11,
                        color: const Color(0xFF888888))),
              ],
            ),
          ),
          Switch(
            value: value,
            onChanged: onChanged,
            activeColor: const Color(0xFF5F8F8A),
          ),
        ],
      ),
    );
  }

  Widget _buildDivider() {
    return const Divider(height: 1, indent: 66, color: Color(0xFFF0F0F0));
  }

  Widget _buildLogoutButton() {
    return GestureDetector(
      onTap: _showLogoutDialog,
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: 16),
        decoration: BoxDecoration(
          color: const Color(0xFFFFCECD),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.logout_rounded, size: 20, color: Color(0xFFD94040)),
            const SizedBox(width: 8),
            Text('Keluar Akun',
                style: GoogleFonts.quicksand(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: const Color(0xFFD94040))),
          ],
        ),
      ),
    );
  }

  // ─── Bottom Sheets & Dialogs ─────────────────────────────────────────

  void _showEditProfilSheet() {
    final user = authStore.session?.user;
    final nameCtrl = TextEditingController(text: user?.username ?? '');

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(
            left: 24,
            right: 24,
            top: 24,
            bottom: MediaQuery.of(ctx).viewInsets.bottom + 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _sheetHandle(),
            const SizedBox(height: 20),
            Text('Edit Profil Orang Tua',
                style: GoogleFonts.quicksand(
                    fontSize: 18, fontWeight: FontWeight.w700)),
            const SizedBox(height: 20),
            Text('Nama',
                style: GoogleFonts.quicksand(
                    fontSize: 13, fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            _textField(controller: nameCtrl, hint: 'Nama lengkap'),
            const SizedBox(height: 8),
            Text('Email tidak dapat diubah',
                style: GoogleFonts.quicksand(
                    fontSize: 11, color: const Color(0xFF888888))),
            const SizedBox(height: 24),
            _primaryBtn('Simpan', () {
              Navigator.pop(ctx);
              _showComingSoon('Fitur edit profil orang tua segera hadir!');
            }),
          ],
        ),
      ),
    );
  }

  void _showGantiPinSheet() {
    final pinCtrls = List.generate(4, (_) => TextEditingController());
    final focusNodes = List.generate(4, (_) => FocusNode());

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Padding(
          padding: EdgeInsets.only(
              left: 24,
              right: 24,
              top: 24,
              bottom: MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _sheetHandle(),
              const SizedBox(height: 20),
              Text('Ganti PIN Orang Tua',
                  style: GoogleFonts.quicksand(
                      fontSize: 18, fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              Text('Masukkan PIN baru 4 digit',
                  style: GoogleFonts.quicksand(
                      fontSize: 13, color: const Color(0xFF888888))),
              const SizedBox(height: 24),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(4, (i) => Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  child: SizedBox(
                    width: 56,
                    height: 56,
                    child: TextField(
                      controller: pinCtrls[i],
                      focusNode: focusNodes[i],
                      keyboardType: TextInputType.number,
                      textAlign: TextAlign.center,
                      maxLength: 1,
                      obscureText: true,
                      decoration: InputDecoration(
                        counterText: '',
                        filled: true,
                        fillColor: const Color(0xFFF5F0E8),
                        contentPadding: EdgeInsets.zero,
                        border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: const BorderSide(
                                color: Color(0xFFDDDDDD))),
                        enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: const BorderSide(
                                color: Color(0xFFDDDDDD))),
                        focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: const BorderSide(
                                color: Color(0xFFFFCECD), width: 2)),
                      ),
                      onChanged: (v) {
                        if (v.length == 1 && i < 3) {
                          focusNodes[i + 1].requestFocus();
                        }
                        setSheet(() {});
                      },
                    ),
                  ),
                )),
              ),
              const SizedBox(height: 24),
              _primaryBtn('Simpan PIN', () async {
                final pin = pinCtrls.map((c) => c.text).join();
                if (pin.length < 4) return;
                Navigator.pop(ctx);
                try {
                  final children = await authStore.getChildren();
                  if (children.isNotEmpty) {
                    final childId = children.first['id'] as String;
                    await authStore.updateChild(
                      childId: childId,
                      parentPin: pin,
                    );
                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                        content: Text('PIN berhasil diperbarui!',
                            style: GoogleFonts.quicksand(
                                fontWeight: FontWeight.w600)),
                        backgroundColor: const Color(0xFF5F8F8A),
                        behavior: SnackBarBehavior.floating,
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10)),
                      ));
                    }
                  }
                } catch (e) {
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                      content: Text('Gagal menyimpan PIN: $e',
                          style: GoogleFonts.quicksand(
                              fontWeight: FontWeight.w600)),
                      backgroundColor: Colors.red,
                      behavior: SnackBarBehavior.floating,
                    ));
                  }
                }
              }),
            ],
          ),
        ),
      ),
    );
  }

  void _showKelolaAnakSheet() {
    if (_loadingChildren) return;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.6,
        maxChildSize: 0.9,
        builder: (_, scrollCtrl) => Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: 20),
              Center(child: _sheetHandle()),
              const SizedBox(height: 16),
              Text('Profil Anak',
                  style: GoogleFonts.quicksand(
                      fontSize: 18, fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              Text('Ketuk anak untuk beralih atau edit profil',
                  style: GoogleFonts.quicksand(
                      fontSize: 12, color: const Color(0xFF888888))),
              const SizedBox(height: 16),
              Expanded(
                child: _children.isEmpty
                    ? Center(
                        child: Text('Belum ada anak terdaftar',
                            style: GoogleFonts.quicksand(
                                color: const Color(0xFF888888))))
                    : ListView.separated(
                        controller: scrollCtrl,
                        itemCount: _children.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 10),
                        itemBuilder: (_, i) {
                          final anak = _children[i];
                          final nama = anak['name'] as String? ?? '-';
                          final gender = anak['gender'] as String? ?? '';
                          final dobStr = anak['dateOfBirth'] as String?;
                          String umur = '';
                          if (dobStr != null) {
                            final dob = DateTime.tryParse(dobStr);
                            if (dob != null) {
                              umur = '${DateTime.now().difference(dob).inDays ~/ 365} Tahun · ';
                            }
                          }
                          final genderLabel =
                              gender == 'male' ? 'Laki-laki' : 'Perempuan';

                          return Container(
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF5F0E8),
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(
                                  color: const Color(0xFFE0DBD0)),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 48,
                                  height: 48,
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFFFE4E4),
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: const Icon(Icons.face_rounded,
                                      size: 28,
                                      color: Color(0xFFF28B6E)),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(nama,
                                          style: GoogleFonts.quicksand(
                                              fontSize: 14,
                                              fontWeight: FontWeight.w700)),
                                      Text('$umur$genderLabel',
                                          style: GoogleFonts.quicksand(
                                              fontSize: 12,
                                              color: const Color(0xFF888888))),
                                    ],
                                  ),
                                ),
                                // Tombol edit
                                GestureDetector(
                                  onTap: () {
                                    Navigator.pop(ctx);
                                    _showComingSoon(
                                        'Edit profil anak segera hadir!');
                                  },
                                  child: Container(
                                    padding: const EdgeInsets.all(8),
                                    decoration: BoxDecoration(
                                      color: Colors.white,
                                      borderRadius:
                                          BorderRadius.circular(8),
                                    ),
                                    child: const Icon(
                                        Icons.edit_rounded,
                                        size: 18,
                                        color: Color(0xFF5F8F8A)),
                                  ),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
              ),
              const SizedBox(height: 16),
              // Tombol tambah anak
              GestureDetector(
                onTap: () {
                  Navigator.pop(ctx);
                  Navigator.pushNamed(
                      context, AppConstants.routeAddProfile);
                },
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  decoration: BoxDecoration(
                    color: const Color(0xFF5F8F8A),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.add_rounded,
                          color: Colors.white, size: 20),
                      const SizedBox(width: 6),
                      Text('Tambah Anak',
                          style: GoogleFonts.quicksand(
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: Colors.white)),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  void _showHapusDataAnakDialog() {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text('Hapus Data Anak',
            style: GoogleFonts.quicksand(
                fontWeight: FontWeight.w700, color: Colors.red)),
        content: Text(
            'Semua data anak termasuk hasil skrining dan progress terapi akan dihapus permanen.',
            style: GoogleFonts.quicksand(
                fontSize: 13, color: const Color(0xFF888888))),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context),
              child: Text('Batal',
                  style: GoogleFonts.quicksand(
                      fontWeight: FontWeight.w600,
                      color: const Color(0xFF5F8F8A)))),
          TextButton(
              onPressed: () {
                Navigator.pop(context);
                _showComingSoon('Fitur hapus data anak segera hadir!');
              },
              child: Text('Hapus',
                  style: GoogleFonts.quicksand(
                      fontWeight: FontWeight.w700, color: Colors.red))),
        ],
      ),
    );
  }

  void _showHapusAkunDialog() {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text('Hapus Akun',
            style: GoogleFonts.quicksand(
                fontWeight: FontWeight.w700, color: Colors.red)),
        content: Text(
            'Akun dan seluruh data kamu akan dihapus secara permanen dan tidak dapat dipulihkan.',
            style: GoogleFonts.quicksand(
                fontSize: 13, color: const Color(0xFF888888))),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context),
              child: Text('Batal',
                  style: GoogleFonts.quicksand(
                      fontWeight: FontWeight.w600,
                      color: const Color(0xFF5F8F8A)))),
          TextButton(
              onPressed: () {
                Navigator.pop(context);
                _showComingSoon('Fitur hapus akun segera hadir!');
              },
              child: Text('Hapus',
                  style: GoogleFonts.quicksand(
                      fontWeight: FontWeight.w700, color: Colors.red))),
        ],
      ),
    );
  }

  void _showLogoutDialog() {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text('Keluar Akun',
            style: GoogleFonts.quicksand(fontWeight: FontWeight.w700)),
        content: Text('Apakah kamu yakin ingin keluar?',
            style: GoogleFonts.quicksand(
                fontSize: 13, color: const Color(0xFF888888))),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context),
              child: Text('Batal',
                  style: GoogleFonts.quicksand(
                      fontWeight: FontWeight.w600,
                      color: const Color(0xFF5F8F8A)))),
          TextButton(
              onPressed: () {
                Navigator.pop(context);
                authStore.logout();
                Navigator.pushNamedAndRemoveUntil(
                    context, '/login', (r) => false);
              },
              child: Text('Keluar',
                  style: GoogleFonts.quicksand(
                      fontWeight: FontWeight.w700,
                      color: const Color(0xFFD94040)))),
        ],
      ),
    );
  }

  // ─── Helper widgets ──────────────────────────────────────────────────

  Widget _sheetHandle() {
    return Container(
      width: 40,
      height: 4,
      decoration: BoxDecoration(
          color: const Color(0xFFDDDDDD),
          borderRadius: BorderRadius.circular(2)),
    );
  }

  Widget _textField(
      {required TextEditingController controller, required String hint}) {
    return TextField(
      controller: controller,
      style: GoogleFonts.quicksand(fontSize: 14),
      decoration: InputDecoration(
        hintText: hint,
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(10),
            borderSide: const BorderSide(color: Color(0xFFDDDDDD))),
        enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(10),
            borderSide: const BorderSide(color: Color(0xFFDDDDDD))),
        focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(10),
            borderSide:
                const BorderSide(color: Color(0xFF5F8F8A), width: 1.5)),
      ),
    );
  }

  Widget _primaryBtn(String label, VoidCallback onTap) {
    return SizedBox(
      width: double.infinity,
      height: 48,
      child: ElevatedButton(
        onPressed: onTap,
        style: ElevatedButton.styleFrom(
          backgroundColor: const Color(0xFF5F8F8A),
          foregroundColor: Colors.white,
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          elevation: 0,
        ),
        child: Text(label,
            style: GoogleFonts.quicksand(
                fontSize: 15, fontWeight: FontWeight.w700)),
      ),
    );
  }

  void _showComingSoon(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(msg,
          style: GoogleFonts.quicksand(fontWeight: FontWeight.w600)),
      backgroundColor: const Color(0xFF5F8F8A),
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      duration: const Duration(seconds: 2),
    ));
  }
}
