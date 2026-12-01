import 'package:flutter/material.dart';
import '../core/services/wikipedia_service.dart';

enum ArtikelKategori { semua, polaAsuh, disgrafia, disleksia, diskalkulia }

extension ArtikelKategoriExt on ArtikelKategori {
  String get label {
    switch (this) {
      case ArtikelKategori.semua:
        return 'Semua';
      case ArtikelKategori.polaAsuh:
        return 'Pola Asuh';
      case ArtikelKategori.disgrafia:
        return 'Disgrafia';
      case ArtikelKategori.disleksia:
        return 'Disleksia';
      case ArtikelKategori.diskalkulia:
        return 'Diskalkulia';
    }
  }
}

class ArtikelModel {
  ArtikelModel({
    required this.id,
    required this.kategori,
    required this.tanggal,
    required this.imagePath,
    required this.detailImagePath,
    required this.judulFallback,
    required this.ringkasanFallback,
    /// Judul halaman Wikipedia bahasa Indonesia yang akan di-fetch.
    required this.wikipediaPageTitle,
    this.wikipediaResult,
  });

  final String id;
  final ArtikelKategori kategori;
  final DateTime tanggal;
  final String imagePath;
  final String detailImagePath;

  /// Data fallback (dipakai saat offline / fetch gagal)
  final String judulFallback;
  final String ringkasanFallback;

  /// Judul halaman Wikipedia (misal: 'Disleksia', 'Gangguan_belajar')
  final String wikipediaPageTitle;

  /// Diisi setelah fetch berhasil; null = belum fetch / gagal
  WikipediaResult? wikipediaResult;

  // ── Computed properties ────────────────────────────────────────

  String get judul => wikipediaResult?.judul ?? judulFallback;

  String get ringkasan => wikipediaResult?.ringkasan ?? ringkasanFallback;

  /// URL Wikipedia untuk dibuka di browser. Selalu ada (fallback ke URL statis).
  String get pageUrl =>
      wikipediaResult?.pageUrl ??
      'https://id.m.wikipedia.org/wiki/${Uri.encodeComponent(wikipediaPageTitle)}';

  String get tanggalFormatted {
    const bulan = [
      '',
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    return '${tanggal.day} ${bulan[tanggal.month]} ${tanggal.year}';
  }

  Color get badgeColor {
    switch (kategori) {
      case ArtikelKategori.disleksia:
        return const Color(0xFF5F8F8A);
      case ArtikelKategori.disgrafia:
        return const Color(0xFFE8A838);
      case ArtikelKategori.diskalkulia:
        return const Color(0xFFF57568);
      case ArtikelKategori.polaAsuh:
        return const Color(0xFFF88D96);
      case ArtikelKategori.semua:
        return const Color(0xFF5F8F8A);
    }
  }

  ArtikelModel copyWithWikipedia(WikipediaResult result) {
    return ArtikelModel(
      id: id,
      kategori: kategori,
      tanggal: tanggal,
      imagePath: imagePath,
      detailImagePath: detailImagePath,
      judulFallback: judulFallback,
      ringkasanFallback: ringkasanFallback,
      wikipediaPageTitle: wikipediaPageTitle,
      wikipediaResult: result,
    );
  }
}
