import 'dart:io';
import 'dart:convert';
import 'package:flutter/material.dart';\nimport '../widgets/bottom_nav_bar.dart';
import 'package:google_fonts/google_fonts.dart';
import '../services/auth_store.dart';
import '../core/constants/app_constants.dart';
import '../widgets/chatbot_overlay.dart';

class ProfilScreen extends StatefulWidget {
  const ProfilScreen({super.key});

  @override
  State<ProfilScreen> createState() => _ProfilScreenState();
}

class _ProfilScreenState extends State<ProfilScreen> {
  final int _selectedIndex = 3;
  List<Map<String, dynamic>> _children = [];
  bool _loadingChildren = true;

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
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SizedBox(height: 16),
                _buildTopBar(),
                const SizedBox(height: 20),
                _buildPageTitle(),
                const SizedBox(height: 16),
                _buildOrangTuaCard(),
                const SizedBox(height: 12),
                _buildAnakCard(),
                const SizedBox(height: 10),
                _buildProfilAnakLainnyaButton(),
                const SizedBox(height: 24),
                _buildSectionTitle('Informasi Anak'),
                const SizedBox(height: 12),
                _buildInfoAnakRow(),
                const SizedBox(height: 20),
                _buildMenuButton(
                  label: 'Riwayat Aktivitas',
                  onTap: () {
                    _showComingSoon('Riwayat Aktivitas segera hadir!');
                  },
                ),
                const SizedBox(height: 32),
                _buildKeluarAkunButton(),
                const SizedBox(height: 24),
              ],
            ),
          ),
        ),
      ),
      bottomNavigationBar: AppBottomNavBar(selectedIndex: 4),
      floatingActionButton: const ChatbotButton(),
      floatingActionButtonLocation: FloatingActionButtonLocation.endFloat,
    );
  }

  // ── TOP BAR ───────────────────────────────────────────────────────────
  Widget _buildTopBar() {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        // Tombol kembali
        GestureDetector(
          onTap: () => Navigator.pop(context),
          child: Row(
            children: [
              const Icon(
                Icons.arrow_back_ios_new_rounded,
                size: 18,
                color: Color(0xFF1A1A1A),
              ),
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
        // Tombol settings
        GestureDetector(
          onTap: () => Navigator.pushNamed(context, AppConstants.routePengaturan),
          child: Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: Colors.white,
              shape: BoxShape.circle,
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.08),
                  blurRadius: 8,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: const Center(
              child: Icon(
                Icons.settings_rounded,
                size: 20,
                color: Color(0xFF5F8F8A),
              ),
            ),
          ),
        ),
      ],
    );
  }

  // ── PAGE TITLE ────────────────────────────────────────────────────────
  Widget _buildPageTitle() {
    return Text(
      'Profil',
      style: GoogleFonts.quicksand(
        fontSize: 26,
        fontWeight: FontWeight.w700,
        color: const Color(0xFF1A1A1A),
      ),
    );
  }

  // ── KARTU ORANG TUA ───────────────────────────────────────────────────
  Widget _buildOrangTuaCard() {
    final user = authStore.session?.user;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 56,
            height: 56,
            decoration: BoxDecoration(
              color: const Color(0xFFD4EBE9),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Icon(Icons.person_rounded, size: 32, color: Color(0xFF5F8F8A)),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  user?.username ?? '-',
                  style: GoogleFonts.quicksand(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: const Color(0xFF1A1A1A),
                  ),
                ),
                const SizedBox(height: 3),
                Row(
                  children: [
                    const Icon(Icons.email_outlined, size: 13, color: Color(0xFF888888)),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        user?.email ?? '-',
                        style: GoogleFonts.quicksand(
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                          color: const Color(0xFF888888),
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                  decoration: BoxDecoration(
                    color: const Color(0xFFEEF7F6),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: const Color(0xFF5F8F8A).withValues(alpha: 0.3)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.people_alt_outlined, size: 12, color: Color(0xFF5F8F8A)),
                      const SizedBox(width: 4),
                      Text(
                        'Orang Tua/Wali',
                        style: GoogleFonts.quicksand(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: const Color(0xFF5F8F8A),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          // Tombol Lihat profil orang tua
          GestureDetector(
            onTap: () => Navigator.pushNamed(
                context, AppConstants.routeDetailProfilOrtu),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
              decoration: BoxDecoration(
                color: const Color(0xFF5F8F8A),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Text(
                'Lihat',
                style: GoogleFonts.quicksand(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  color: Colors.white,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  // ── EDIT PROFIL ORANG TUA ─────────────────────────────────────────────
  void _showEditProfilOrangTuaSheet() {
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
            Center(
              child: Container(
                width: 40, height: 4,
                decoration: BoxDecoration(
                    color: const Color(0xFFDDDDDD),
                    borderRadius: BorderRadius.circular(2)),
              ),
            ),
            const SizedBox(height: 20),
            Text('Edit Profil Orang Tua',
                style: GoogleFonts.quicksand(
                    fontSize: 18, fontWeight: FontWeight.w700)),
            const SizedBox(height: 20),
            Text('Nama',
                style: GoogleFonts.quicksand(
                    fontSize: 13, fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            TextField(
              controller: nameCtrl,
              style: GoogleFonts.quicksand(fontSize: 14),
              decoration: InputDecoration(
                hintText: 'Nama lengkap',
                contentPadding: const EdgeInsets.symmetric(
                    horizontal: 16, vertical: 12),
                border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(10),
                    borderSide: const BorderSide(color: Color(0xFFDDDDDD))),
                enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(10),
                    borderSide: const BorderSide(color: Color(0xFFDDDDDD))),
                focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(10),
                    borderSide: const BorderSide(
                        color: Color(0xFF5F8F8A), width: 1.5)),
              ),
            ),
            const SizedBox(height: 8),
            Text('Email tidak dapat diubah',
                style: GoogleFonts.quicksand(
                    fontSize: 11, color: const Color(0xFF888888))),
            const SizedBox(height: 24),
            SizedBox(
              width: double.infinity,
              height: 48,
              child: ElevatedButton(
                onPressed: () {
                  Navigator.pop(ctx);
                  _showComingSoon('Fitur edit profil orang tua segera hadir!');
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF5F8F8A),
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12)),
                  elevation: 0,
                ),
                child: Text('Simpan',
                    style: GoogleFonts.quicksand(
                        fontSize: 15, fontWeight: FontWeight.w700)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ── KARTU ANAK ────────────────────────────────────────────────────────
  Widget _buildAnakCard() {
    if (_loadingChildren) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_children.isEmpty) {
      return Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Center(
          child: Text(
            'Belum ada profil anak',
            style: GoogleFonts.quicksand(fontSize: 13, color: const Color(0xFF888888)),
          ),
        ),
      );
    }

    // Tampilkan anak aktif, fallback ke anak pertama
    final activeId = authStore.activeChildId;
    final anak = _children.firstWhere(
      (c) => c['id'] == activeId,
      orElse: () => _children.first,
    );

    final namaAnak = anak['name'] as String? ?? '-';
    final gender = anak['gender'] as String? ?? '-';
    final isMale = gender == 'male';
    final genderLabel = isMale ? 'Laki-laki' : 'Perempuan';
    final photo = anak['photo'] as String?;
    final dobStr = anak['dateOfBirth'] as String?;
    String umurLabel = '';
    if (dobStr != null) {
      final dob = DateTime.tryParse(dobStr);
      if (dob != null) {
        final umur = DateTime.now().difference(dob).inDays ~/ 365;
        umurLabel = '$umur Tahun · $genderLabel';
      }
    } else {
      umurLabel = genderLabel;
    }

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 56,
            height: 56,
            decoration: BoxDecoration(
              color: isMale ? const Color(0xFFD4EBE9) : const Color(0xFFFFE4E4),
              borderRadius: BorderRadius.circular(12),
            ),
            clipBehavior: Clip.hardEdge,
            child: photo != null && photo.isNotEmpty
                ? photo.startsWith('data:image')
                    ? Image.memory(
                        base64Decode(photo.split(',').last),
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => Icon(
                          isMale ? Icons.face_rounded : Icons.face_3_rounded,
                          size: 32,
                          color: isMale ? const Color(0xFF5F8F8A) : const Color(0xFFF28B6E),
                        ))
                    : photo.startsWith('assets/')
                        ? Image.asset(photo, fit: BoxFit.cover)
                        : Image.file(File(photo), fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => Icon(
                              isMale ? Icons.face_rounded : Icons.face_3_rounded,
                              size: 32,
                              color: isMale ? const Color(0xFF5F8F8A) : const Color(0xFFF28B6E),
                            ))
                : Icon(
                    isMale ? Icons.face_rounded : Icons.face_3_rounded,
                    size: 32,
                    color: isMale ? const Color(0xFF5F8F8A) : const Color(0xFFF28B6E),
                  ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  namaAnak,
                  style: GoogleFonts.quicksand(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: const Color(0xFF1A1A1A),
                  ),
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
                const SizedBox(height: 6),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFF0EF),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: const Color(0xFFF28B6E).withValues(alpha: 0.3)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.star_rounded, size: 12, color: Color(0xFFF28B6E)),
                      const SizedBox(width: 4),
                      Text(
                        'Anak Aktif',
                        style: GoogleFonts.quicksand(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: const Color(0xFFF28B6E),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          // Tombol Lihat
          GestureDetector(
            onTap: () async {
              await Navigator.pushNamed(
                context,
                AppConstants.routeDetailProfilAnak,
                arguments: anak,
              );
              // Refresh data setelah kembali dari detail
              _loadChildren();
            },
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
              decoration: BoxDecoration(
                color: const Color(0xFF5F8F8A),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Text(
                'Lihat',
                style: GoogleFonts.quicksand(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  color: Colors.white,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
  // ── TOMBOL PROFIL ANAK LAINNYA ───────────────────────────────────────
  Widget _buildProfilAnakLainnyaButton() {
    return Align(
      alignment: Alignment.centerRight,
      child: GestureDetector(
        onTap: () async {
          await Navigator.pushNamed(context, AppConstants.routeDaftarProfilAnak);
          _loadChildren();
        },
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          decoration: BoxDecoration(
            color: const Color(0xFFF28B6E),
            borderRadius: BorderRadius.circular(20),
          ),
          child: Text(
            'Profil Anak Lainnya',
            style: GoogleFonts.quicksand(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: Colors.white,
            ),
          ),
        ),
      ),
    );
  }

  // ── EDIT ANAK BOTTOM SHEET ────────────────────────────────────────────
  void _showEditAnakSheet(Map<String, dynamic> anak) {
    final childId = anak['id'] as String;
    final nameCtrl = TextEditingController(text: anak['name'] as String? ?? '');
    String selectedGender = anak['gender'] as String? ?? 'male';
    DateTime? selectedDob;
    final dobStr = anak['dateOfBirth'] as String?;
    if (dobStr != null) selectedDob = DateTime.tryParse(dobStr);

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setSheetState) {
            return Padding(
              padding: EdgeInsets.only(
                left: 24,
                right: 24,
                top: 24,
                bottom: MediaQuery.of(ctx).viewInsets.bottom + 24,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Handle bar
                  Center(
                    child: Container(
                      width: 40, height: 4,
                      decoration: BoxDecoration(
                        color: const Color(0xFFDDDDDD),
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),
                  Text('Edit Profil Anak',
                    style: GoogleFonts.quicksand(fontSize: 18, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 20),

                  // Nama
                  Text('Nama Anak', style: GoogleFonts.quicksand(fontSize: 13, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 6),
                  TextField(
                    controller: nameCtrl,
                    style: GoogleFonts.quicksand(fontSize: 14),
                    decoration: InputDecoration(
                      hintText: 'Nama anak',
                      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(10),
                        borderSide: const BorderSide(color: Color(0xFFDDDDDD))),
                      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10),
                        borderSide: const BorderSide(color: Color(0xFFDDDDDD))),
                      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10),
                        borderSide: const BorderSide(color: Color(0xFF5F8F8A), width: 1.5)),
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Gender
                  Text('Jenis Kelamin', style: GoogleFonts.quicksand(fontSize: 13, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      _genderChip('male', 'Laki-laki', selectedGender, (v) => setSheetState(() => selectedGender = v)),
                      const SizedBox(width: 10),
                      _genderChip('female', 'Perempuan', selectedGender, (v) => setSheetState(() => selectedGender = v)),
                    ],
                  ),
                  const SizedBox(height: 16),

                  // Tanggal lahir
                  Text('Tanggal Lahir', style: GoogleFonts.quicksand(fontSize: 13, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 6),
                  GestureDetector(
                    onTap: () async {
                      final picked = await showDatePicker(
                        context: ctx,
                        initialDate: selectedDob ?? DateTime(2015),
                        firstDate: DateTime(2000),
                        lastDate: DateTime.now(),
                      );
                      if (picked != null) setSheetState(() => selectedDob = picked);
                    },
                    child: Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                      decoration: BoxDecoration(
                        border: Border.all(color: const Color(0xFFDDDDDD)),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.calendar_today_outlined, size: 16, color: Color(0xFF888888)),
                          const SizedBox(width: 8),
                          Text(
                            selectedDob != null
                              ? '${selectedDob!.day}/${selectedDob!.month}/${selectedDob!.year}'
                              : 'Pilih tanggal lahir',
                            style: GoogleFonts.quicksand(fontSize: 14,
                              color: selectedDob != null ? const Color(0xFF1A1A1A) : const Color(0xFFBBBBBB)),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 24),

                  // Tombol simpan
                  SizedBox(
                    width: double.infinity,
                    height: 48,
                    child: ElevatedButton(
                      onPressed: () async {
                        Navigator.pop(ctx);
                        try {
                          await authStore.updateChild(
                            childId: childId,
                            name: nameCtrl.text.trim(),
                            gender: selectedGender,
                            dateOfBirth: selectedDob,
                          );
                          await _loadChildren();
                          if (mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text('Profil anak berhasil diperbarui',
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
                              SnackBar(content: Text('Gagal: $e'), backgroundColor: Colors.red),
                            );
                          }
                        }
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF5F8F8A),
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        elevation: 0,
                      ),
                      child: Text('Simpan', style: GoogleFonts.quicksand(fontSize: 15, fontWeight: FontWeight.w700)),
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Widget _genderChip(String value, String label, String selected, Function(String) onTap) {
    final isSelected = value == selected;
    return GestureDetector(
      onTap: () => onTap(value),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
        decoration: BoxDecoration(
          color: isSelected ? const Color(0xFF5F8F8A) : Colors.white,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: isSelected ? const Color(0xFF5F8F8A) : const Color(0xFFDDDDDD)),
        ),
        child: Text(label,
          style: GoogleFonts.quicksand(
            fontSize: 13,
            fontWeight: FontWeight.w600,
            color: isSelected ? Colors.white : const Color(0xFF888888),
          )),
      ),
    );
  }

  // ── SECTION TITLE ─────────────────────────────────────────────────────
  Widget _buildSectionTitle(String title) {
    return Text(
      title,
      style: GoogleFonts.quicksand(
        fontSize: 17,
        fontWeight: FontWeight.w700,
        color: const Color(0xFF1A1A1A),
      ),
    );
  }

  // ── INFO ANAK ROW ─────────────────────────────────────────────────────
  Widget _buildInfoAnakRow() {
    return Row(
      children: [
        Expanded(
          child: _buildInfoAnakItem(
            icon: Icons.bar_chart_rounded,
            iconColor: const Color(0xFF5F8F8A),
            label: 'Progress Terapi',
            value: '75 %',
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: _buildInfoAnakItem(
            icon: Icons.emoji_events_rounded,
            iconColor: const Color(0xFFF5B942),
            label: 'Sesi Selesai',
            value: '12 Dari 21',
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: _buildInfoAnakItem(
            icon: Icons.calendar_month_rounded,
            iconColor: const Color(0xFF5F8F8A),
            label: 'Terakhir Terapi',
            value: '10 Nov 2026',
          ),
        ),
      ],
    );
  }

  Widget _buildInfoAnakItem({
    required IconData icon,
    required Color iconColor,
    required String label,
    required String value,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 6,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        children: [
          Icon(icon, size: 22, color: iconColor),
          const SizedBox(height: 6),
          Text(
            label,
            textAlign: TextAlign.center,
            style: GoogleFonts.quicksand(
              fontSize: 10,
              fontWeight: FontWeight.w500,
              color: const Color(0xFF888888),
            ),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            textAlign: TextAlign.center,
            style: GoogleFonts.quicksand(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: const Color(0xFF1A1A1A),
            ),
          ),
        ],
      ),
    );
  }

  // ── MENU BUTTON ───────────────────────────────────────────────────────
  Widget _buildMenuButton({
    required String label,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.05),
              blurRadius: 6,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              label,
              style: GoogleFonts.quicksand(
                fontSize: 14,
                fontWeight: FontWeight.w600,
                color: const Color(0xFF1A1A1A),
              ),
            ),
            const Icon(
              Icons.chevron_right_rounded,
              size: 22,
              color: Color(0xFFAAAAAA),
            ),
          ],
        ),
      ),
    );
  }

  // ── KELUAR AKUN BUTTON ────────────────────────────────────────────────
  Widget _buildKeluarAkunButton() {
    return SizedBox(
      width: double.infinity,
      child: GestureDetector(
        onTap: () => _showKeluarAkunDialog(),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 16),
          decoration: BoxDecoration(
            color: const Color(0xFFFFCECD),
            borderRadius: BorderRadius.circular(14),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(
                Icons.logout_rounded,
                size: 20,
                color: Color(0xFFD94040),
              ),
              const SizedBox(width: 8),
              Text(
                'Keluar Akun',
                style: GoogleFonts.quicksand(
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                  color: const Color(0xFFD94040),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ── DIALOG KONFIRMASI KELUAR ───────────────────────────────────────────
  void _showKeluarAkunDialog() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text(
          'Keluar Akun',
          style: GoogleFonts.quicksand(
            fontWeight: FontWeight.w700,
            color: const Color(0xFF1A1A1A),
          ),
        ),
        content: Text(
          'Apakah kamu yakin ingin keluar dari akun ini?',
          style: GoogleFonts.quicksand(
            fontSize: 13,
            color: const Color(0xFF888888),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(
              'Batal',
              style: GoogleFonts.quicksand(
                fontWeight: FontWeight.w600,
                color: const Color(0xFF5F8F8A),
              ),
            ),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              authStore.logout();
              if (!context.mounted) return;
              Navigator.pushNamedAndRemoveUntil(context, '/login', (route) => false);
            },
            child: Text(
              'Keluar',
              style: GoogleFonts.quicksand(
                fontWeight: FontWeight.w700,
                color: const Color(0xFFD94040),
              ),
            ),
          ),
        ],
      ),
    );
  }

  // ── COMING SOON SNACKBAR ───────────────────────────────────────────────
  void _showComingSoon(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          message,
          style: GoogleFonts.quicksand(fontWeight: FontWeight.w600),
        ),
        backgroundColor: const Color(0xFF5F8F8A),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(10),
        ),
        duration: const Duration(seconds: 2),
      ),
    );
  }

  // ── BOTTOM NAV BAR ────────────────────────────────────────────────────
  Widget AppBottomNavBar(selectedIndex: 4) {
    final items = [
      {'icon': 'assets/images/ic_home.png', 'label': 'Home'},
      {'icon': 'assets/images/ic_treatment.png', 'label': 'Treatment'},
      {'icon': 'assets/images/ic_artikel.png', 'label': 'Artikel'},
      {'icon': 'assets/images/ic_profile.png', 'label': 'Profil'},
    ];

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.08),
            blurRadius: 12,
            offset: const Offset(0, -3),
          ),
        ],
        borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: List.generate(items.length, (index) {
              final isSelected = _selectedIndex == index;
              return GestureDetector(
                onTap: () {
                  if (index == 0) {
                    Navigator.pushNamedAndRemoveUntil(
                      context,
                      '/home',
                      (route) => false,
                    );
                  } else if (index == 1) {
                    Navigator.pushNamed(context, '/treatment');
                  } else if (index == 2) {
                    Navigator.pushNamed(context, '/artikel');
                  }
                  // index == 3 sudah di halaman ini
                },
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  padding:
                      const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  decoration: BoxDecoration(
                    color: Colors.transparent,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Image.asset(
                        items[index]['icon']!,
                        width: 24,
                        height: 24,
                        color: isSelected
                            ? const Color(0xFFF88D95)
                            : const Color(0xFFAAAAAA),
                        errorBuilder: (context, error, stackTrace) => Icon(
                          _fallbackIcon(index),
                          size: 24,
                          color: isSelected
                              ? const Color(0xFFF88D95)
                              : const Color(0xFFAAAAAA),
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        items[index]['label']!,
                        style: GoogleFonts.quicksand(
                          fontSize: 11,
                          fontWeight:
                              isSelected ? FontWeight.w700 : FontWeight.w500,
                          color: isSelected
                              ? const Color(0xFFF88D95)
                              : const Color(0xFFAAAAAA),
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }),
          ),
        ),
      ),
    );
  }

  IconData _fallbackIcon(int index) {
    switch (index) {
      case 0:
        return Icons.home_rounded;
      case 1:
        return Icons.medical_services_rounded;
      case 2:
        return Icons.article_rounded;
      case 3:
        return Icons.person_rounded;
      default:
        return Icons.circle;
    }
  }
}


