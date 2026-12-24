import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../services/auth_store.dart';

class DetailProfilAnakScreen extends StatefulWidget {
  /// Data anak berupa Map dari API — dikirim lewat Navigator arguments.
  final Map<String, dynamic> anak;

  const DetailProfilAnakScreen({super.key, required this.anak});

  @override
  State<DetailProfilAnakScreen> createState() =>
      _DetailProfilAnakScreenState();
}

class _DetailProfilAnakScreenState extends State<DetailProfilAnakScreen> {
  late Map<String, dynamic> _anak;

  // Form controllers untuk mode edit
  late TextEditingController _nameCtrl;
  late String _selectedGender;
  late DateTime? _selectedDob;

  bool _isEditing = false;
  bool _isSaving = false;

  @override
  void initState() {
    super.initState();
    _anak = Map<String, dynamic>.from(widget.anak);
    _initControllers();
  }

  void _initControllers() {
    _nameCtrl = TextEditingController(text: _anak['name'] as String? ?? '');
    _selectedGender = _anak['gender'] as String? ?? 'female';
    final dobStr = _anak['dateOfBirth'] as String?;
    _selectedDob = dobStr != null ? DateTime.tryParse(dobStr) : null;
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    super.dispose();
  }

  // ── Format tanggal DD-MM-YYYY ─────────────────────────────────────────
  String _formatTanggal(DateTime? dt) {
    if (dt == null) return '-';
    final dd = dt.day.toString().padLeft(2, '0');
    final mm = dt.month.toString().padLeft(2, '0');
    return '$dd-$mm-${dt.year}';
  }

  // ── Simpan perubahan ke backend ───────────────────────────────────────
  Future<void> _simpan() async {
    final childId = _anak['id'] as String?;
    if (childId == null) return;

    setState(() => _isSaving = true);
    try {
      await authStore.updateChild(
        childId: childId,
        name: _nameCtrl.text.trim(),
        gender: _selectedGender,
        dateOfBirth: _selectedDob,
      );

      // Update data lokal agar tampilan refresh tanpa reload
      setState(() {
        _anak['name'] = _nameCtrl.text.trim();
        _anak['gender'] = _selectedGender;
        if (_selectedDob != null) {
          _anak['dateOfBirth'] = _selectedDob!.toIso8601String();
        }
        _isEditing = false;
        _isSaving = false;
      });

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Profil berhasil diperbarui',
                style: GoogleFonts.quicksand(fontWeight: FontWeight.w600)),
            backgroundColor: const Color(0xFF5F8F8A),
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          ),
        );
      }
    } catch (e) {
      setState(() => _isSaving = false);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Gagal: $e',
                style: GoogleFonts.quicksand(fontWeight: FontWeight.w600)),
            backgroundColor: Colors.red,
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          ),
        );
      }
    }
  }

  // ── Batal edit ────────────────────────────────────────────────────────
  void _batalEdit() {
    setState(() {
      _isEditing = false;
      // Reset controllers ke data saat ini
      _nameCtrl.text = _anak['name'] as String? ?? '';
      _selectedGender = _anak['gender'] as String? ?? 'female';
      final dobStr = _anak['dateOfBirth'] as String?;
      _selectedDob = dobStr != null ? DateTime.tryParse(dobStr) : null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final gender = _anak['gender'] as String? ?? 'female';
    final isMale = gender == 'male';

    return Scaffold(
      backgroundColor: const Color(0xFFF5F0E8),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: 16),

              // ── Top bar ────────────────────────────────────────────
              Row(
                children: [
                  GestureDetector(
                    onTap: () => Navigator.pop(context),
                    child: Row(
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
                ],
              ),

              const SizedBox(height: 32),

              // ── Avatar besar ───────────────────────────────────────
              Center(
                child: Stack(
                  children: [
                    Container(
                      width: 100,
                      height: 100,
                      decoration: BoxDecoration(
                        color: isMale
                            ? const Color(0xFFD4EBE9)
                            : const Color(0xFFFFE4E4),
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: isMale
                              ? const Color(0xFF5F8F8A)
                              : const Color(0xFFF28B6E),
                          width: 3,
                        ),
                      ),
                      child: Icon(
                        isMale ? Icons.face_rounded : Icons.face_3_rounded,
                        size: 56,
                        color: isMale
                            ? const Color(0xFF5F8F8A)
                            : const Color(0xFFF28B6E),
                      ),
                    ),
                    // Badge edit kecil di sudut kanan bawah
                    Positioned(
                      right: 0,
                      bottom: 0,
                      child: GestureDetector(
                        onTap: () => setState(() => _isEditing = true),
                        child: Container(
                          width: 30,
                          height: 30,
                          decoration: BoxDecoration(
                            color: const Color(0xFFF28B6E),
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.white, width: 2),
                          ),
                          child: const Icon(Icons.edit_rounded,
                              size: 14, color: Colors.white),
                        ),
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 32),

              // ── Field Nama ─────────────────────────────────────────
              _buildFieldLabel('Nama'),
              const SizedBox(height: 8),
              _isEditing
                  ? _buildTextField(controller: _nameCtrl, hint: 'Nama anak')
                  : _buildFieldValue(_anak['name'] as String? ?? '-'),

              const SizedBox(height: 20),

              // ── Field Tanggal Lahir ────────────────────────────────
              _buildFieldLabel('Tanggal Lahir'),
              const SizedBox(height: 8),
              _isEditing
                  ? _buildDatePicker()
                  : _buildFieldValue(_formatTanggal(
                      _anak['dateOfBirth'] != null
                          ? DateTime.tryParse(_anak['dateOfBirth'] as String)
                          : null,
                    )),

              const SizedBox(height: 20),

              // ── Field Jenis Kelamin ────────────────────────────────
              _buildFieldLabel('Jenis Kelamin'),
              const SizedBox(height: 8),
              _isEditing
                  ? _buildGenderPicker()
                  : _buildFieldValue(
                      (_anak['gender'] as String?) == 'male'
                          ? 'Laki-laki'
                          : 'Perempuan',
                    ),

              const SizedBox(height: 36),

              // ── Tombol Ubah / Simpan & Batal ─────────────────────
              if (!_isEditing) ...[
                SizedBox(
                  width: double.infinity,
                  height: 50,
                  child: ElevatedButton(
                    onPressed: () => setState(() => _isEditing = true),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFF28B6E),
                      foregroundColor: Colors.white,
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14)),
                    ),
                    child: Text(
                      'Ubah',
                      style: GoogleFonts.quicksand(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
              ] else ...[
                Row(
                  children: [
                    // Batal
                    Expanded(
                      child: OutlinedButton(
                        onPressed: _isSaving ? null : _batalEdit,
                        style: OutlinedButton.styleFrom(
                          side: const BorderSide(color: Color(0xFFDDDDDD)),
                          shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(14)),
                          padding: const EdgeInsets.symmetric(vertical: 14),
                        ),
                        child: Text(
                          'Batal',
                          style: GoogleFonts.quicksand(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: const Color(0xFF888888),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    // Simpan
                    Expanded(
                      child: ElevatedButton(
                        onPressed: _isSaving ? null : _simpan,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF5F8F8A),
                          foregroundColor: Colors.white,
                          elevation: 0,
                          shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(14)),
                          padding: const EdgeInsets.symmetric(vertical: 14),
                        ),
                        child: _isSaving
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(
                                    color: Colors.white, strokeWidth: 2),
                              )
                            : Text(
                                'Simpan',
                                style: GoogleFonts.quicksand(
                                  fontSize: 15,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                      ),
                    ),
                  ],
                ),
              ],

              const SizedBox(height: 32),
            ],
          ),
        ),
      ),
    );
  }

  // ── Helpers widget ────────────────────────────────────────────────────

  Widget _buildFieldLabel(String label) {
    return Text(
      label,
      style: GoogleFonts.quicksand(
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: const Color(0xFF888888),
      ),
    );
  }

  Widget _buildFieldValue(String value) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 6,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Text(
        value,
        style: GoogleFonts.quicksand(
          fontSize: 15,
          fontWeight: FontWeight.w700,
          color: const Color(0xFF1A1A1A),
        ),
      ),
    );
  }

  Widget _buildTextField({
    required TextEditingController controller,
    required String hint,
  }) {
    return TextField(
      controller: controller,
      style: GoogleFonts.quicksand(fontSize: 15, fontWeight: FontWeight.w700),
      decoration: InputDecoration(
        hintText: hint,
        hintStyle: GoogleFonts.quicksand(color: const Color(0xFFBBBBBB)),
        filled: true,
        fillColor: Colors.white,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: Color(0xFFDDDDDD)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: Color(0xFFDDDDDD)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: Color(0xFF5F8F8A), width: 1.5),
        ),
      ),
    );
  }

  Widget _buildDatePicker() {
    return GestureDetector(
      onTap: () async {
        final picked = await showDatePicker(
          context: context,
          initialDate: _selectedDob ?? DateTime(2015),
          firstDate: DateTime(2000),
          lastDate: DateTime.now(),
        );
        if (picked != null) setState(() => _selectedDob = picked);
      },
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: const Color(0xFFDDDDDD)),
        ),
        child: Row(
          children: [
            const Icon(Icons.calendar_today_outlined,
                size: 16, color: Color(0xFF888888)),
            const SizedBox(width: 10),
            Text(
              _selectedDob != null
                  ? _formatTanggal(_selectedDob)
                  : 'Pilih tanggal lahir',
              style: GoogleFonts.quicksand(
                fontSize: 15,
                fontWeight: FontWeight.w700,
                color: _selectedDob != null
                    ? const Color(0xFF1A1A1A)
                    : const Color(0xFFBBBBBB),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildGenderPicker() {
    return Row(
      children: [
        _genderChip('male', 'Laki-laki'),
        const SizedBox(width: 10),
        _genderChip('female', 'Perempuan'),
      ],
    );
  }

  Widget _genderChip(String value, String label) {
    final isSelected = _selectedGender == value;
    return GestureDetector(
      onTap: () => setState(() => _selectedGender = value),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
        decoration: BoxDecoration(
          color: isSelected ? const Color(0xFF5F8F8A) : Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: isSelected ? const Color(0xFF5F8F8A) : const Color(0xFFDDDDDD),
          ),
        ),
        child: Text(
          label,
          style: GoogleFonts.quicksand(
            fontSize: 14,
            fontWeight: FontWeight.w600,
            color: isSelected ? Colors.white : const Color(0xFF888888),
          ),
        ),
      ),
    );
  }
}
