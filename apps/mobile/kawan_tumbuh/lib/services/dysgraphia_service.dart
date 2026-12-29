import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import '../core/api_config.dart';
import 'auth_store.dart';
import 'token_storage.dart';

class DysgraphiaResult {
  final String label;
  final int predictedClass;
  final double confidence;
  final double probLow;
  final double probPotential;
  final int lineCount;
  final double skewDegrees;
  final double latencyMs;
  final String? processedImageBase64; // gambar hasil olahan AI

  const DysgraphiaResult({
    required this.label,
    required this.predictedClass,
    required this.confidence,
    required this.probLow,
    required this.probPotential,
    required this.lineCount,
    required this.skewDegrees,
    required this.latencyMs,
    this.processedImageBase64,
  });

  bool get isBerpotensi => predictedClass == 1;

  factory DysgraphiaResult.fromJson(Map<String, dynamic> json) {
    final probs = json['probabilities'] as Map<String, dynamic>? ?? {};
    return DysgraphiaResult(
      label: json['label'] as String? ?? '-',
      predictedClass: (json['predictedClass'] as num?)?.toInt() ?? 0,
      // Service mengembalikan nilai sudah dalam persen (0-100),
      // dibagi 100 agar jadi desimal (0.0-1.0) untuk konsistensi
      confidence: ((json['confidence'] as num?)?.toDouble() ?? 0.0) / 100,
      probLow: ((probs['low'] as num?)?.toDouble() ?? 0.0) / 100,
      probPotential: ((probs['potential'] as num?)?.toDouble() ?? 0.0) / 100,
      lineCount: (json['lineCount'] as num?)?.toInt() ?? 0,
      skewDegrees: (json['skewDegrees'] as num?)?.toDouble() ?? 0.0,
      latencyMs: (json['latencyMs'] as num?)?.toDouble() ?? 0.0,
      processedImageBase64: json['processedImageBase64'] as String?,
    );
  }
}

class DysgraphiaService {
  DysgraphiaService._();
  static final DysgraphiaService instance = DysgraphiaService._();

  final TokenStorage _tokenStorage = TokenStorage();

  Future<String> _getAccessToken() async {
    final inMemory = authStore.session?.accessToken;
    if (inMemory != null && inMemory.isNotEmpty) return inMemory;
    final stored = await _tokenStorage.readAccess();
    if (stored != null && stored.isNotEmpty) return stored;
    throw Exception('Sesi login tidak ditemukan. Silakan login kembali.');
  }

  /// Kirim foto tulisan ke backend NestJS (gateway ke AI dysgraphia).
  /// [imagePath] = path file gambar dari kamera/galeri.
  /// [mode] = 'auto' (default), 'strip', atau 'page'.
  Future<DysgraphiaResult> analyze({
    required String imagePath,
    String mode = 'auto',
  }) async {
    final uri = Uri.parse('${ApiConfig.baseUrl}/ai/dysgraphia');
    final token = await _getAccessToken();
    final file = File(imagePath);

    // Tentukan content type berdasarkan ekstensi file
    final ext = imagePath.toLowerCase().split('.').last;
    final contentType = switch (ext) {
      'jpg' || 'jpeg' => MediaType('image', 'jpeg'),
      'png'           => MediaType('image', 'png'),
      'webp'          => MediaType('image', 'webp'),
      'bmp'           => MediaType('image', 'bmp'),
      _               => MediaType('image', 'jpeg'), // default
    };

    final request = http.MultipartRequest('POST', uri)
      ..headers['Authorization'] = 'Bearer $token'
      ..fields['mode'] = mode
      ..files.add(await http.MultipartFile.fromPath(
        'image',
        file.path,
        contentType: contentType,
      ));

    final streamedResponse =
        await request.send().timeout(const Duration(seconds: 60));
    final response = await http.Response.fromStream(streamedResponse);

    if (response.statusCode == 200 || response.statusCode == 201) {
      final data = jsonDecode(response.body) as Map<String, dynamic>;
      return DysgraphiaResult.fromJson(data);
    } else {
      final err = jsonDecode(response.body);
      throw Exception('Dysgraphia error: ${err['detail'] ?? response.statusCode}');
    }
  }
}
