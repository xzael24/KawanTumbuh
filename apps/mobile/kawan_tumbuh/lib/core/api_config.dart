import 'package:flutter/foundation.dart';

class ApiConfig {
  static const String _override = String.fromEnvironment('API_BASE_URL');

  static String get baseUrl {
    if (_override.isNotEmpty) return _override;
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      // Perangkat fisik butuh `adb reverse tcp:3000 tcp:3000`.
      // `10.0.2.2` hanya jalan di emulator, jadi jangan dipakai sebagai default.
      return 'http://127.0.0.1:3000/api/v1';
    }
    return 'http://localhost:3000/api/v1';
  }
}