import 'package:flutter/material.dart';\nimport '../widgets/bottom_nav_bar.dart';
import 'package:google_fonts/google_fonts.dart';
import '../core/constants/app_assets.dart';
import '../core/constants/app_colors.dart';
import '../core/theme/app_text_styles.dart';
import '../widgets/chatbot_overlay.dart';
import '../core/utils/responsive.dart';
import '../models/artikel_model.dart';
import '../helpers/artikel_data.dart';
import '../core/services/wikipedia_service.dart';
import 'artikel_detail_screen.dart';

class ArtikelScreen extends StatefulWidget {
  const ArtikelScreen({super.key});

  @override
  State<ArtikelScreen> createState() => _ArtikelScreenState();
}

class _ArtikelScreenState extends State<ArtikelScreen> {
  ArtikelKategori _selectedKategori = ArtikelKategori.semua;
  late List<ArtikelModel> _artikel;
  bool _isFetching = true;

  @override
  void initState() {
    super.initState();
    // Deep copy: setiap item adalah objek baru agar setState bisa mendeteksi perubahan
    _artikel = dummyArtikel
        .map((a) => ArtikelModel(
              id: a.id,
              kategori: a.kategori,
              tanggal: a.tanggal,
              imagePath: a.imagePath,
              detailImagePath: a.detailImagePath,
              judulFallback: a.judulFallback,
              ringkasanFallback: a.ringkasanFallback,
              wikipediaPageTitle: a.wikipediaPageTitle,
            ))
        .toList();
    _fetchWikipediaData();
  }

  Future<void> _fetchWikipediaData() async {
    // Ambil semua Wikipedia page title dari daftar artikel
    final titles = _artikel.map((a) => a.wikipediaPageTitle).toList();

    // Fetch semua sekaligus (paralel), gagal = null
    final results = await WikipediaService.fetchMultiple(titles);

    if (!mounted) return;

    final updated = <ArtikelModel>[];
    for (var i = 0; i < _artikel.length; i++) {
      final wiki = results[i];
      updated.add(wiki != null
          ? _artikel[i].copyWithWikipedia(wiki)
          : _artikel[i]);
    }

    setState(() {
      _artikel = updated;
      _isFetching = false;
    });
  }

  List<ArtikelModel> get _filtered {
    if (_selectedKategori == ArtikelKategori.semua) return _artikel;
    return _artikel.where((a) => a.kategori == _selectedKategori).toList();
  }

  @override
  Widget build(BuildContext context) {
    final r = Responsive.of(context);

    return Scaffold(
      backgroundColor: const Color(0xFFF5F0E8),
      body: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: EdgeInsets.symmetric(
                  horizontal: r.w(20), vertical: r.h(12)),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  GestureDetector(
                    onTap: () => Navigator.pop(context),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.arrow_back,
                            size: r.sp(20), color: AppColors.textDark),
                        SizedBox(width: r.w(6)),
                        Text(
                          'Kembali',
                          style: AppTextStyles.inter(
                              r.sp(14), FontWeight.w500, AppColors.textDark),
                        ),
                      ],
                    ),
                  ),
                  SizedBox(height: r.h(12)),
                  Text(
                    'Artikel',
                    style: AppTextStyles.sora(
                        r.sp(28), FontWeight.w700, AppColors.textDark),
                  ),
                  SizedBox(height: r.h(16)),
                  _ArtikelBanner(r: r),
                  SizedBox(height: r.h(16)),
                  _KategoriFilter(
                    selected: _selectedKategori,
                    onChanged: (k) =>
                        setState(() => _selectedKategori = k),
                    r: r,
                  ),
                ],
              ),
            ),
            Expanded(
              child: _filtered.isEmpty
                  ? Center(
                      child: Text(
                        'Belum ada artikel\ndi kategori ini.',
                        textAlign: TextAlign.center,
                        style: AppTextStyles.inter(
                            r.sp(14), FontWeight.w400, AppColors.textMuted,
                            height: 1.6),
                      ),
                    )
                  : ListView.separated(
                      padding: EdgeInsets.fromLTRB(
                          r.w(20), r.h(8), r.w(20), r.h(16)),
                      itemCount: _filtered.length,
                      separatorBuilder: (_, i) =>
                          SizedBox(height: r.h(12)),
                      itemBuilder: (context, index) {
                        final artikel = _filtered[index];
                        return _ArtikelCard(
                          artikel: artikel,
                          isLoading: _isFetching,
                          r: r,
                          onTap: () => Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (_) =>
                                  ArtikelDetailScreen(artikel: artikel),
                            ),
                          ),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: AppBottomNavBar(selectedIndex: 3),
      floatingActionButton: const ChatbotButton(),
      floatingActionButtonLocation: FloatingActionButtonLocation.endFloat,
    );
  }
}

// ─────────────────────────────────────────────
// Banner hero
// ─────────────────────────────────────────────
class _ArtikelBanner extends StatelessWidget {
  const _ArtikelBanner({required this.r});
  final Responsive r;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(r.r(16)),
      child: SizedBox(
        height: r.h(130),
        width: double.infinity,
        child: Stack(
          children: [
            Positioned.fill(
              child: Image.asset(
                AppAssets.artikelBanner,
                fit: BoxFit.cover,
                alignment: Alignment.centerRight,
              ),
            ),
            Positioned.fill(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.centerLeft,
                    end: Alignment.centerRight,
                    colors: [
                      const Color(0xFFCFCFF5).withValues(alpha: 0.95),
                      const Color(0xFFCFCFF5).withValues(alpha: 0.0),
                    ],
                    stops: const [0.45, 1.0],
                  ),
                ),
              ),
            ),
            Positioned(
              left: r.w(16),
              top: 0,
              bottom: 0,
              child: Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  'Tips & Informasi\nUntuk Tumbuh\nBersama Anak',
                  style: AppTextStyles.sora(
                      r.sp(15), FontWeight.w700, AppColors.textDark,
                      height: 1.4),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────
// Filter kategori chip
// ─────────────────────────────────────────────
class _KategoriFilter extends StatelessWidget {
  const _KategoriFilter({
    required this.selected,
    required this.onChanged,
    required this.r,
  });

  final ArtikelKategori selected;
  final ValueChanged<ArtikelKategori> onChanged;
  final Responsive r;

  @override
  Widget build(BuildContext context) {
    final list = ArtikelKategori.values;
    return SizedBox(
      height: r.h(36),
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: list.length,
        separatorBuilder: (_, i) => SizedBox(width: r.w(8)),
        itemBuilder: (context, index) {
          final k = list[index];
          final isSelected = k == selected;
          return GestureDetector(
            onTap: () => onChanged(k),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              padding: EdgeInsets.symmetric(
                  horizontal: r.w(16), vertical: r.h(8)),
              decoration: BoxDecoration(
                color: isSelected
                    ? const Color(0xFF657ADF)
                    : const Color(0xFFD2D4FB),
                borderRadius: BorderRadius.circular(r.r(20)),
              ),
              child: Text(
                k.label,
                style: AppTextStyles.inter(
                  r.sp(13),
                  isSelected ? FontWeight.w600 : FontWeight.w500,
                  isSelected
                      ? const Color(0xFFFFFFFF)
                      : const Color(0xFF1D238A),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

// ─────────────────────────────────────────────
// Card artikel
// ─────────────────────────────────────────────
class _ArtikelCard extends StatelessWidget {
  const _ArtikelCard({
    required this.artikel,
    required this.r,
    required this.onTap,
    required this.isLoading,
  });

  final ArtikelModel artikel;
  final Responsive r;
  final VoidCallback onTap;
  final bool isLoading;

  Color get _badgeBg {
    switch (artikel.kategori) {
      case ArtikelKategori.disleksia:
        return const Color(0xFF5F8F8A);
      case ArtikelKategori.disgrafia:
        return const Color(0xFFE8A838);
      case ArtikelKategori.diskalkulia:
        return const Color(0xFFF57568);
      case ArtikelKategori.polaAsuh:
        return const Color(0xFFF88D96);
      case ArtikelKategori.semua:
        return AppColors.teal;
    }
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(r.r(16)),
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
            Padding(
              padding: EdgeInsets.all(r.w(10)),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(r.r(12)),
                child: Image.asset(
                  artikel.imagePath,
                  width: r.w(80),
                  height: r.h(80),
                  fit: BoxFit.cover,
                ),
              ),
            ),
            Expanded(
              child: Padding(
                padding: EdgeInsets.only(
                    right: r.w(4), top: r.h(12), bottom: r.h(12)),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: EdgeInsets.symmetric(
                          horizontal: r.w(10), vertical: r.h(4)),
                      decoration: BoxDecoration(
                        color: _badgeBg,
                        borderRadius: BorderRadius.circular(r.r(20)),
                      ),
                      child: Text(
                        artikel.kategori.label,
                        style: AppTextStyles.inter(
                            r.sp(11), FontWeight.w600, Colors.white),
                      ),
                    ),
                    SizedBox(height: r.h(6)),
                    // Judul: shimmer saat loading, teks asli setelah selesai
                    isLoading
                        ? _ShimmerBox(
                            width: r.w(160),
                            height: r.h(14),
                            radius: r.r(4),
                          )
                        : Text(
                            artikel.judul,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: AppTextStyles.inter(
                              r.sp(14),
                              FontWeight.w700,
                              AppColors.textDark,
                              height: 1.35,
                            ),
                          ),
                    SizedBox(height: r.h(8)),
                    Row(
                      children: [
                        Icon(Icons.calendar_today_outlined,
                            size: r.sp(12), color: AppColors.textMuted),
                        SizedBox(width: r.w(4)),
                        Text(
                          artikel.tanggalFormatted,
                          style: AppTextStyles.inter(
                              r.sp(11), FontWeight.w400, AppColors.textMuted),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: EdgeInsets.only(right: r.w(12)),
              child: Icon(Icons.chevron_right,
                  size: r.sp(22), color: AppColors.textMuted),
            ),
          ],
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────
// Shimmer placeholder
// ─────────────────────────────────────────────
class _ShimmerBox extends StatefulWidget {
  const _ShimmerBox(
      {required this.width, required this.height, required this.radius});
  final double width, height, radius;

  @override
  State<_ShimmerBox> createState() => _ShimmerBoxState();
}

class _ShimmerBoxState extends State<_ShimmerBox>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  late final Animation<double> _anim;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(
        vsync: this, duration: const Duration(milliseconds: 900))
      ..repeat(reverse: true);
    _anim = Tween<double>(begin: 0.3, end: 0.7).animate(_ctrl);
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _anim,
      builder: (_, child) => Container(
        width: widget.width,
        height: widget.height,
        decoration: BoxDecoration(
          color: Colors.grey.withValues(alpha: _anim.value),
          borderRadius: BorderRadius.circular(widget.radius),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────
// Bottom navigation bar
// ─────────────────────────────────────────────
class _BottomNavBar extends StatelessWidget {
  const _BottomNavBar({required this.currentIndex});
  final int currentIndex;

  static const _activeColor = Color(0xFFF88D95);
  static const _inactiveColor = Color(0xFFAAAAAA);

  static const _items = [
    _NavItem(icon: 'assets/images/ic_home.png', label: 'Home'),
    _NavItem(icon: 'assets/images/ic_treatment.png', label: 'Treatment'),
    _NavItem(icon: 'assets/images/ic_artikel.png', label: 'Artikel'),
    _NavItem(icon: 'assets/images/ic_profile.png', label: 'Profil'),
  ];

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius:
            const BorderRadius.vertical(top: Radius.circular(20)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.08),
            blurRadius: 12,
            offset: const Offset(0, -3),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: List.generate(_items.length, (index) {
              final isActive = index == currentIndex;
              final item = _items[index];
              return GestureDetector(
                onTap: () {
                  if (index == 0) {
                    Navigator.pushNamedAndRemoveUntil(
                        context, '/home', (route) => false);
                  } else if (index == 1) {
                    Navigator.pushReplacementNamed(context, '/treatment');
                  } else if (index == 3) {
                    Navigator.pushReplacementNamed(context, '/profil');
                  }
                },
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                      horizontal: 16, vertical: 8),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Image.asset(
                        item.icon,
                        width: 24,
                        height: 24,
                        color: isActive ? _activeColor : _inactiveColor,
                        errorBuilder: (ctx, e, s) => Icon(
                          _fallbackIcon(index),
                          size: 24,
                          color: isActive ? _activeColor : _inactiveColor,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        item.label,
                        style: GoogleFonts.quicksand(
                          fontSize: 11,
                          fontWeight: isActive
                              ? FontWeight.w700
                              : FontWeight.w500,
                          color: isActive ? _activeColor : _inactiveColor,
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

class _NavItem {
  const _NavItem({required this.icon, required this.label});
  final String icon;
  final String label;
}


