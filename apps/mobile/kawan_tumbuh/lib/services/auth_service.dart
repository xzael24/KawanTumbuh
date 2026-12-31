import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;
import '../core/api_config.dart';
import '../models/auth_session.dart';
import 'token_storage.dart';

class AuthException implements Exception {
  final String message;
  const AuthException(this.message);
  @override
  String toString() => message;
}

class AuthService {
  final http.Client _client;
  final TokenStorage _storage;
  final String _baseUrl;

  AuthService({http.Client? client, TokenStorage? storage, String? baseUrl})
      : _client = client ?? http.Client(),
        _storage = storage ?? TokenStorage(),
        _baseUrl = baseUrl ?? ApiConfig.baseUrl;

  Uri _uri(String path) => Uri.parse('$_baseUrl$path');

  // ── session helpers ────────────────────────────────────────────────

  Future<bool> hasToken() async => (await _storage.readRefresh()) != null;

  Future<String?> readAccess() => _storage.readAccess();

  Future<String?> readRefresh() => _storage.readRefresh();

  Future<AuthSession> persistSession(AuthSession session) async {
    await _storage.save(session);
    return session;
  }

  // ── endpoints ──────────────────────────────────────────────────────

  Future<AuthSession> register({
    required String username,
    required String email,
    required String password,
    required bool termsAccepted,
  }) async {
    final body = await _post('/auth/register', {
      'username': username,
      'email': email,
      'password': password,
      'termsAccepted': termsAccepted,
    });
    return persistSession(AuthSession.fromJson(body));
  }

  Future<AuthSession> login({
    required String email,
    required String password,
  }) async {
    final body = await _post('/auth/login', {'email': email, 'password': password});
    return persistSession(AuthSession.fromJson(body));
  }

  Future<AuthSession> refresh() async {
    final refreshToken = await _storage.readRefresh();
    if (refreshToken == null) {
      throw const AuthException('Tidak ada sesi aktif');
    }
    final body = await _post('/auth/refresh', {'refreshToken': refreshToken});
    return persistSession(AuthSession.fromJson(body));
  }

  Future<AuthSession> socialLogin({
    required String provider,
    required String idToken,
  }) async {
    final body = await _post('/auth/social', {'provider': provider, 'idToken': idToken});
    return persistSession(AuthSession.fromJson(body));
  }

  Future<AuthSession> facebookCodeLogin({required String code}) async {
    final body = await _post('/auth/social', {'provider': 'facebook', 'code': code});
    return persistSession(AuthSession.fromJson(body));
  }

  Future<Map<String, dynamic>> sendOtp({required String email}) async {
    return await _post('/auth/send-otp', {'email': email});
  }

  Future<void> forgotPassword({required String email}) async {
    await _post('/auth/forgot-password', {'email': email});
  }

  Future<void> verifyForgotOtp({required String email, required String code}) async {
    final body = await _post('/auth/verify-reset-code', {'email': email, 'code': code});
    if (body['valid'] == false) {
      throw AuthException(body['message'] as String? ?? 'Kode OTP salah');
    }
  }

  Future<void> resetPassword({required String resetToken, required String newPassword}) async {
    final parts = resetToken.split('::');
    if (parts.length != 2) throw const AuthException('Token tidak valid');
    await _post('/auth/reset-password', {
      'email': parts[0],
      'code': parts[1],
      'newPassword': newPassword,
    });
  }

  Future<AuthSession> verifyOtp({required String email, required String code}) async {
    final body = await _post('/auth/verify-otp', {'email': email, 'code': code});
    if (body['success'] != true) {
      throw AuthException(body['message'] as String? ?? 'Kode OTP salah');
    }
    final session = body['session'] as Map<String, dynamic>?;
    if (session == null) throw const AuthException('Sesi tidak valid');
    return persistSession(AuthSession.fromJson(session));
  }

  Future<AuthUser> me() async {
    final body = await _authedRequest('GET', '/auth/me');
    return AuthUser.fromJson(body);
  }

  // ── Children ───────────────────────────────────────────────────────

  /// Fix panduan Muzaqi #1: baca items dari { items, total }
  Future<List<Map<String, dynamic>>> getChildren() async {
    try {
      final access = await _storage.readAccess();
      final res = await _client
          .get(_uri('/children'), headers: {
            'Content-Type': 'application/json',
            if (access != null) 'Authorization': 'Bearer $access',
          })
          .timeout(const Duration(seconds: 15));
      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        return (decoded['items'] as List).cast<Map<String, dynamic>>();
      }
      return [];
    } catch (_) {
      return [];
    }
  }

  /// Fix panduan Muzaqi #1: baca total dari { items, total }
  Future<bool> hasChildren() async {
    try {
      final access = await _storage.readAccess();
      final res = await _client
          .get(_uri('/children'), headers: {
            'Content-Type': 'application/json',
            if (access != null) 'Authorization': 'Bearer $access',
          })
          .timeout(const Duration(seconds: 15));
      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        return ((decoded['total'] as int?) ?? 0) > 0;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  /// Fix panduan Muzaqi #2: tanggal YYYY-MM-DD, #3: avatarKey
  Future<void> createChild({
    required String name,
    required String gender,
    required DateTime dateOfBirth,
    String? avatarKey,
    String? parentPin,
  }) async {
    await _authedRequest('POST', '/children', body: {
      'name': name,
      'gender': gender,
      'dateOfBirth': dateOfBirth.toIso8601String().substring(0, 10),
      'avatarKey': avatarKey ?? (gender == 'male' ? 'avatar_boy' : 'avatar_girl'),
      if (parentPin != null) 'parentPin': parentPin,
    });
  }

  /// Fix panduan Muzaqi #2: tanggal YYYY-MM-DD, #3: avatarKey
  Future<void> updateChild({
    required String childId,
    String? name,
    String? gender,
    DateTime? dateOfBirth,
    String? avatarKey,
  }) async {
    final body = <String, dynamic>{};
    if (name != null) body['name'] = name;
    if (gender != null) body['gender'] = gender;
    if (dateOfBirth != null) {
      body['dateOfBirth'] = dateOfBirth.toIso8601String().substring(0, 10);
    }
    if (avatarKey != null) body['avatarKey'] = avatarKey;
    await _authedRequest('PATCH', '/children/$childId', body: body);
  }

  /// Fix panduan Muzaqi #4: POST /children/:id/pin/verify
  Future<bool> verifyPin({
    required String childId,
    required String pin,
  }) async {
    try {
      await _authedRequest('POST', '/children/$childId/pin/verify',
          body: {'pin': pin});
      return true;
    } catch (_) {
      return false;
    }
  }

  /// Fix panduan Muzaqi #5: PUT /children/:id/pin
  Future<void> setPin({
    required String childId,
    required String newPin,
    String? currentPin,
  }) async {
    final body = <String, dynamic>{'newPin': newPin};
    if (currentPin != null) body['currentPin'] = currentPin;
    await _authedRequest('PUT', '/children/$childId/pin', body: body);
  }

  Future<void> deleteChild({required String childId}) async {
    await _authedRequest('DELETE', '/children/$childId');
  }

  Future<List<Map<String, dynamic>>> getSocialAccounts() async {
    try {
      final access = await _storage.readAccess();
      final res = await _client
          .get(_uri('/auth/social'), headers: {
            'Content-Type': 'application/json',
            if (access != null) 'Authorization': 'Bearer $access',
          })
          .timeout(const Duration(seconds: 10));
      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body);
        if (decoded is List) {
          return decoded.map((e) => e as Map<String, dynamic>).toList();
        }
      }
      return [];
    } catch (_) {
      return [];
    }
  }

  Future<void> logout() async {
    final refreshToken = await _storage.readRefresh();
    try {
      if (refreshToken != null) {
        await _post('/auth/logout', {'refreshToken': refreshToken});
      }
    } catch (_) {}
    await _storage.clear();
  }

  // ── internals ──────────────────────────────────────────────────────

  Future<Map<String, dynamic>> _post(String path, Map<String, dynamic> body) async {
    final http.Response res;
    try {
      res = await _client
          .post(
            _uri(path),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode(body),
          )
          .timeout(const Duration(seconds: 15));
    } on Exception {
      throw const AuthException('Tidak dapat terhubung ke server');
    }
    if (res.statusCode >= 200 && res.statusCode < 300) {
      return _decode(res.body);
    }
    throw AuthException(_messageFrom(res));
  }

  Future<Map<String, dynamic>> _authedRequest(String method, String path,
      {Map<String, dynamic>? body}) async {
    final first = await _sendAuthed(method, path, body: body);
    if (first.statusCode != 401) {
      if (first.statusCode >= 200 && first.statusCode < 300) {
        return _decode(first.body);
      }
      throw AuthException(_messageFrom(first));
    }
    try {
      await refresh();
    } catch (_) {
      await _storage.clear();
      throw const AuthException('Sesi berakhir, silakan login lagi');
    }
    final retry = await _sendAuthed(method, path, body: body);
    if (retry.statusCode >= 200 && retry.statusCode < 300) return _decode(retry.body);
    throw AuthException(_messageFrom(retry));
  }

  Future<http.Response> _sendAuthed(String method, String path,
      {Map<String, dynamic>? body}) async {
    final access = await _storage.readAccess();
    final headers = {
      'Content-Type': 'application/json',
      if (access != null) 'Authorization': 'Bearer $access',
    };
    try {
      final req = http.Request(method, _uri(path))..headers.addAll(headers);
      if (body != null) req.body = jsonEncode(body);
      final streamed = await _client.send(req).timeout(const Duration(seconds: 15));
      return await http.Response.fromStream(streamed);
    } on Exception {
      throw const AuthException('Tidak dapat terhubung ke server');
    }
  }

  Map<String, dynamic> _decode(String body) {
    if (body.isEmpty) return <String, dynamic>{};
    final decoded = jsonDecode(body);
    if (decoded is Map<String, dynamic>) return decoded;
    return {'data': decoded};
  }

  String _messageFrom(http.Response res) {
    try {
      final decoded = jsonDecode(res.body);
      if (decoded is Map<String, dynamic>) {
        final msg = decoded['message'];
        if (msg is String && msg.isNotEmpty) return msg;
        if (msg is List && msg.isNotEmpty) return msg.map((e) => e.toString()).join('\n');
      }
    } catch (_) {}
    return 'Terjadi kesalahan (${res.statusCode})';
  }
}
