import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

class ChatbotService {
  ChatbotService._();
  static final ChatbotService instance = ChatbotService._();

  static const String _override =
      String.fromEnvironment('API_BASE_URL');

  // Port 8003 — service AI chatbot (Sprout)
  static String get _baseUrl {
    if (_override.isNotEmpty) {
      final uri = Uri.parse(_override);
      // Di Android emulator, 10.0.2.2 = localhost laptop
      // Di device fisik dengan adb reverse, localhost juga jalan
      final host = uri.host == 'localhost' ? '10.0.2.2' : uri.host;
      return '${uri.scheme}://$host:8003';
    }
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:8003';
    }
    return 'http://localhost:8003';
  }

  final http.Client _client = http.Client();

  /// Kirim pesan ke Sprout, dapat balasan teks.
  /// [sessionId] dipakai untuk menyimpan konteks percakapan di server.
  Future<String> sendMessage({
    required String message,
    required String sessionId,
  }) async {
    final uri = Uri.parse('$_baseUrl/chat');
    final res = await _client
        .post(
          uri,
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'message': message,
            'session_id': sessionId,
          }),
        )
        .timeout(const Duration(seconds: 30));

    if (res.statusCode == 200) {
      final data = jsonDecode(res.body) as Map<String, dynamic>;
      return data['reply'] as String? ?? '...';
    } else {
      throw Exception('Chatbot error: ${res.statusCode}');
    }
  }
}
