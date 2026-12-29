import 'dart:convert';
import 'package:http/http.dart' as http;
import '../core/api_config.dart';
import 'auth_store.dart';
import 'token_storage.dart';

class ChatbotService {
  ChatbotService._();
  static final ChatbotService instance = ChatbotService._();

  final http.Client _client = http.Client();
  final TokenStorage _tokenStorage = TokenStorage();

  Future<String> _getAccessToken() async {
    final inMemory = authStore.session?.accessToken;
    if (inMemory != null && inMemory.isNotEmpty) return inMemory;
    final stored = await _tokenStorage.readAccess();
    if (stored != null && stored.isNotEmpty) return stored;
    throw Exception('Sesi login tidak ditemukan. Silakan login kembali.');
  }

  /// Kirim pesan ke Sprout lewat backend NestJS, dapat balasan teks.
  /// [sessionId] dipakai untuk menyimpan konteks percakapan di server.
  Future<String> sendMessage({
    required String message,
    required String sessionId,
  }) async {
    final uri = Uri.parse('${ApiConfig.baseUrl}/ai/chat');
    final token = await _getAccessToken();
    final res = await _client
        .post(
          uri,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer $token',
          },
          body: jsonEncode({
            'message': message,
            'session_id': sessionId,
          }),
        )
        .timeout(const Duration(seconds: 30));

    if (res.statusCode == 200 || res.statusCode == 201) {
      final data = jsonDecode(res.body) as Map<String, dynamic>;
      return data['reply'] as String? ?? '...';
    } else {
      throw Exception('Chatbot error: ${res.statusCode}');
    }
  }

  /// Hapus session dari server saat chatbot ditutup.
  Future<void> clearSession(String sessionId) async {
    try {
      final uri = Uri.parse('${ApiConfig.baseUrl}/ai/session/$sessionId');
      final token = await _getAccessToken();
      await _client
          .delete(uri, headers: {'Authorization': 'Bearer $token'})
          .timeout(const Duration(seconds: 5));
    } catch (_) {
      // Abaikan error — tidak kritis jika gagal
    }
  }
}
