import 'package:flutter/foundation.dart';

class ApiConfig {
  static const String _override = String.fromEnvironment('API_BASE_URL');

  // IP WiFi komputer kamu — Android fisik pakai ini
  // Jalankan backend dulu: cd apps/api && npm run start:dev
  static const String _wifiIp = '192.168.57.215';

  static String get baseUrl {
    if (_override.isNotEmpty) return _override;
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://$_wifiIp:3000/api/v1';
    }
    return 'http://localhost:3000/api/v1';
  }
}