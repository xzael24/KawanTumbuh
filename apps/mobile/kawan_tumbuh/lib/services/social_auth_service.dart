import '../models/auth_session.dart';
import '../services/auth_service.dart';

class SocialAuthService {
  /// Google: ambil token id. Bila belum dikonfigurasi → throw AuthException.
  Future<AuthSession> signInWithGoogle() async {
    throw const AuthException('Login Google belum dikonfigurasi. Isi GOOGLE_CLIENT_ID dan GOOGLE_SERVER_CLIENT_ID.');
  }

  /// Facebook: ambil access token. Bila belum dikonfigurasi → throw AuthException.
  Future<AuthSession> signInWithFacebook() async {
    throw const AuthException('Login Facebook belum dikonfigurasi. Isi FACEBOOK_APP_ID dan FACEBOOK_APP_SECRET.');
  }
}