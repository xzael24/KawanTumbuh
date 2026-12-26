import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';
import '../screens/facebook_web_login_page.dart';
import '../services/auth_service.dart';

/// Client ID Google Web (client_type: 3), dipakai google_sign_in.
final String _googleWebClientId =
    const String.fromEnvironment('GOOGLE_SERVER_CLIENT_ID', defaultValue: '');

/// Shared across instances: GoogleSignIn.instance boleh di-initialize sekali saja.
Future<void>? _googleInit;

class SocialAuthService {
  final GoogleSignIn _google;

  SocialAuthService() : _google = GoogleSignIn.instance;

  Future<void> initializeGoogle() => _googleInit ??= _google.initialize(
        // wajib Web client ID (client_type: 3), bukan Android/installed
        serverClientId: _googleWebClientId.isEmpty ? null : _googleWebClientId,
      );

  /// Google: kembalikan idToken mentah. Backend /auth/social dipanggil sekali oleh AuthStore.
  Future<String> signInWithGoogle() async {
    if (_googleWebClientId.isEmpty) {
      throw const AuthException(
          'Login Google belum dikonfigurasi. Jalankan flutter run dengan --dart-define=GOOGLE_SERVER_CLIENT_ID=<client-id-web>.');
    }
    try {
      await initializeGoogle();
      final account = await _google.authenticate();
      final idToken = account.authentication.idToken;
      if (idToken == null) {
        throw const AuthException('Gagal mengambil idToken dari Google');
      }
      return idToken;
    } on AuthException {
      rethrow;
    } catch (e) {
      debugPrint('Google sign-in gagal: $e');
      throw AuthException('Login Google gagal: $e');
    }
  }

  /// Facebook: buka dialog OAuth di WebView (tanpa SDK native, jadi tidak butuh
  /// platform Android terdaftar di Meta). Menggunakan flow `response_type=code`.
  /// Token yang dikembalikan adalah authorization code; backend menukarnya ke
  /// access token via Graph API sebelum verifikasi `debug_token` + `/me`.
  Future<String> signInWithFacebook(BuildContext context) async {
    final code = await Navigator.of(context).push<String>(
      MaterialPageRoute(builder: (_) => const FacebookWebLoginPage()),
    );
    if (code == null || code.isEmpty) {
      throw const AuthException('Login Facebook dibatalkan');
    }
    return code;
  }
}
