import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../models/auth_session.dart';

class TokenStorage {
  static const _accessKey      = 'accessToken';
  static const _refreshKey     = 'refreshToken';
  static const _activeChildKey = 'activeChildId';
  final FlutterSecureStorage _storage;

  TokenStorage({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage();

  Future<void> save(AuthSession session) async {
    await _storage.write(key: _accessKey, value: session.accessToken);
    await _storage.write(key: _refreshKey, value: session.refreshToken);
  }

  Future<String?> readAccess() => _storage.read(key: _accessKey);
  Future<String?> readRefresh() => _storage.read(key: _refreshKey);
  Future<void> clear() => _storage.deleteAll();

  // ── Active child ──────────────────────────────────────────────────
  Future<void> writeActiveChild(String childId) =>
      _storage.write(key: _activeChildKey, value: childId);

  Future<String?> readActiveChild() =>
      _storage.read(key: _activeChildKey);

  Future<void> clearActiveChild() =>
      _storage.delete(key: _activeChildKey);
}