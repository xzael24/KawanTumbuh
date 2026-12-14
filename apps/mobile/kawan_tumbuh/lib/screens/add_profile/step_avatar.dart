import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../core/constants/app_colors.dart';
import '../../core/theme/app_text_styles.dart';
import '../../core/utils/responsive.dart';
import '../../widgets/primary_button.dart';
import '../../widgets/step_header.dart';
import '../../widgets/step_title.dart';

class StepAvatar extends StatefulWidget {
  const StepAvatar({
    super.key,
    required this.step,
    required this.totalSteps,
    required this.onBack,
    required this.onFinish,
  });

  final int step;
  final int totalSteps;
  final VoidCallback onBack;
  final void Function(String? photoPath) onFinish;

  @override
  State<StepAvatar> createState() => _StepAvatarState();
}

class _StepAvatarState extends State<StepAvatar> {
  String? _photoPath;      // path file dari galeri/kamera
  String? _avatarAsset;    // asset avatar default

  Future<void> _onPickFromGallery() async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: 80,
      maxWidth: 512,
      maxHeight: 512,
    );
    if (picked != null) {
      setState(() {
        _photoPath = picked.path;
        _avatarAsset = null;
      });
    }
  }

  Future<void> _onPickFromCamera() async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: ImageSource.camera,
      imageQuality: 80,
      maxWidth: 512,
      maxHeight: 512,
    );
    if (picked != null) {
      setState(() {
        _photoPath = picked.path;
        _avatarAsset = null;
      });
    }
  }

  void _onSelectAvatar(String asset) {
    setState(() {
      _avatarAsset = asset;
      _photoPath = null;
    });
  }

  void _showPickOptions() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (_) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 40, height: 4,
              decoration: BoxDecoration(
                color: const Color(0xFFDDDDDD),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            const SizedBox(height: 20),
            Text('Pilih Foto',
              style: AppTextStyles.inter(16, FontWeight.w700, AppColors.textDark)),
            const SizedBox(height: 20),
            Row(
              children: [
                Expanded(
                  child: _OptionTile(
                    icon: Icons.photo_library_outlined,
                    label: 'Galeri',
                    onTap: () { Navigator.pop(context); _onPickFromGallery(); },
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _OptionTile(
                    icon: Icons.camera_alt_outlined,
                    label: 'Kamera',
                    onTap: () { Navigator.pop(context); _onPickFromCamera(); },
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),
            Align(
              alignment: Alignment.centerLeft,
              child: Text('Atau pilih avatar',
                style: AppTextStyles.inter(13, FontWeight.w600, AppColors.textDark)),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                _AvatarOption(
                  asset: 'assets/images/avatar_boy.png',
                  label: 'Laki-laki',
                  selected: _avatarAsset == 'assets/images/avatar_boy.png',
                  onTap: () {
                    Navigator.pop(context);
                    _onSelectAvatar('assets/images/avatar_boy.png');
                  },
                ),
                const SizedBox(width: 12),
                _AvatarOption(
                  asset: 'assets/images/avatar_girl.png',
                  label: 'Perempuan',
                  selected: _avatarAsset == 'assets/images/avatar_girl.png',
                  onTap: () {
                    Navigator.pop(context);
                    _onSelectAvatar('assets/images/avatar_girl.png');
                  },
                ),
              ],
            ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  Widget _buildPreview(Responsive r) {
    if (_photoPath != null) {
      return ClipOval(child: Image.file(File(_photoPath!), fit: BoxFit.cover));
    }
    if (_avatarAsset != null) {
      return ClipOval(child: Image.asset(_avatarAsset!, fit: BoxFit.cover));
    }
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Icon(Icons.camera_alt_outlined, color: AppColors.pink, size: r.r(36)),
        SizedBox(height: r.h(6)),
        Text('ADD PHOTO',
          style: AppTextStyles.inter(r.sp(10), FontWeight.w700, AppColors.pink, letterSpacing: 0.8)),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final r = Responsive.of(context);
    return Column(
      children: [
        Expanded(
          child: SingleChildScrollView(
            padding: EdgeInsets.symmetric(horizontal: r.w(24), vertical: r.h(20)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                StepHeader(
                  step: widget.step,
                  totalSteps: widget.totalSteps,
                  onBack: widget.onBack,
                ),
                SizedBox(height: r.h(36)),
                const Center(child: StepTitle()),
                SizedBox(height: r.h(40)),
                Center(
                  child: Column(
                    children: [
                      Text('Tambah Foto',
                        style: AppTextStyles.inter(r.sp(14), FontWeight.w700, AppColors.textDark)),
                      SizedBox(height: r.h(16)),
                      GestureDetector(
                        onTap: _showPickOptions,
                        child: Container(
                          width: r.r(130),
                          height: r.r(130),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: Colors.white,
                            border: Border.all(color: AppColors.pink, width: 2),
                          ),
                          child: _buildPreview(r),
                        ),
                      ),
                      SizedBox(height: r.h(10)),
                      Text('Ketuk untuk memilih foto atau avatar',
                        style: AppTextStyles.inter(r.sp(12), FontWeight.w400, AppColors.textMuted)),
                    ],
                  ),
                ),
                SizedBox(height: r.h(40)),
                PrimaryButton(
                  label: 'Selesai',
                  onPressed: () => widget.onFinish(_photoPath ?? _avatarAsset),
                ),
                SizedBox(height: r.h(32)),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _OptionTile extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  const _OptionTile({required this.icon, required this.label, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 16),
        decoration: BoxDecoration(
          color: const Color(0xFFF5F0E8),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          children: [
            Icon(icon, color: const Color(0xFF5F8F8A), size: 28),
            const SizedBox(height: 6),
            Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Color(0xFF5F8F8A))),
          ],
        ),
      ),
    );
  }
}

class _AvatarOption extends StatelessWidget {
  final String asset;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _AvatarOption({required this.asset, required this.label, required this.selected, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: selected ? const Color(0xFFEEF7F6) : const Color(0xFFF5F0E8),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: selected ? const Color(0xFF5F8F8A) : Colors.transparent,
            width: 2,
          ),
        ),
        child: Column(
          children: [
            Image.asset(asset, width: 56, height: 56),
            const SizedBox(height: 6),
            Text(label, style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: selected ? const Color(0xFF5F8F8A) : const Color(0xFF888888),
            )),
          ],
        ),
      ),
    );
  }
}
