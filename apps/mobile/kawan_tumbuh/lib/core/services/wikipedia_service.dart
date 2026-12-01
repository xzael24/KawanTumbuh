import 'dart:convert';
import 'package:http/http.dart' as http;

/// Hasil fetch dari Wikipedia API untuk satu artikel.
class WikipediaResult {
  final String judul;
  final String ringkasan;
  final String? thumbnailUrl;
  final String pageUrl;

  const WikipediaResult({
    required this.judul,
    required this.ringkasan,
    this.thumbnailUrl,
    required this.pageUrl,
  });
}

/// Service untuk mengambil konten dari Wikipedia Bahasa Indonesia.
/// Endpoint: https://id.wikipedia.org/api/rest_v1/page/summary/{title}
/// Tidak memerlukan API key.
class WikipediaService {
  static const String _baseUrl =
      'https://id.wikipedia.org/api/rest_v1/page/summary';

  /// Ambil data Wikipedia berdasarkan judul halaman Wikipedia (bahasa Indonesia).
  static Future<WikipediaResult> fetchByTitle(String title) async {
    final encodedTitle = Uri.encodeComponent(title);
    final uri = Uri.parse('$_baseUrl/$encodedTitle');

    try {
      final response = await http.get(
        uri,
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'KawanTumbuh/1.0 (Flutter App)',
        },
      ).timeout(const Duration(seconds: 15));

      if (response.statusCode == 200) {
        final data = json.decode(response.body) as Map<String, dynamic>;

        final mobileUrl =
            (data['content_urls'] as Map<String, dynamic>?)?['mobile']
                    ?['page'] as String? ??
                'https://id.m.wikipedia.org/wiki/$encodedTitle';

        return WikipediaResult(
          judul: data['title'] as String? ?? title,
          ringkasan: data['extract'] as String? ?? 'Konten tidak tersedia.',
          thumbnailUrl:
              (data['thumbnail'] as Map<String, dynamic>?)?['source']
                  as String?,
          pageUrl: mobileUrl,
        );
      } else if (response.statusCode == 404) {
        throw WikipediaException(
            'Halaman "$title" tidak ditemukan di Wikipedia.');
      } else {
        throw WikipediaException(
            'Gagal memuat (kode ${response.statusCode}).');
      }
    } on WikipediaException {
      rethrow;
    } catch (_) {
      throw WikipediaException(
          'Tidak dapat terhubung ke Wikipedia. Periksa koneksi internet.');
    }
  }

  /// Fetch banyak judul sekaligus. Jika salah satu gagal, hasilnya null.
  static Future<List<WikipediaResult?>> fetchMultiple(
      List<String> titles) async {
    return Future.wait(
      titles.map((t) async {
        try {
          return await fetchByTitle(t);
        } catch (_) {
          return null;
        }
      }),
    );
  }
}

class WikipediaException implements Exception {
  final String message;
  const WikipediaException(this.message);
  @override
  String toString() => message;
}
