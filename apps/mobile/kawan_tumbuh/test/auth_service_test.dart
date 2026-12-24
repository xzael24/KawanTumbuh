import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kawan_tumbuh/models/auth_session.dart';
import 'package:kawan_tumbuh/services/auth_service.dart';
import 'package:kawan_tumbuh/services/token_storage.dart';

class _MemoryStorage implements TokenStorage {
  String? access, refresh, activeChild;

  @override
  Future<void> save(AuthSession s) async {
    access = s.accessToken;
    refresh = s.refreshToken;
  }

  @override
  Future<String?> readAccess() async => access;
  @override
  Future<String?> readRefresh() async => refresh;
  @override
  Future<void> clear() async {
    access = null;
    refresh = null;
  }

  @override
  Future<void> writeActiveChild(String childId) async => activeChild = childId;
  @override
  Future<String?> readActiveChild() async => activeChild;
  @override
  Future<void> clearActiveChild() async => activeChild = null;
}

Map<String, dynamic> _session(String acc, String ref) => {
      'user': {'id': 'u1', 'username': 'budi', 'email': 'budi@example.com'},
      'accessToken': acc,
      'refreshToken': ref,
      'expiresIn': 100,
    };

void main() {
  test('login sukses menyimpan token', () async {
    final storage = _MemoryStorage();
    final client = MockClient((req) async {
      expect(req.url.path, '/api/v1/auth/login');
      return http.Response(jsonEncode(_session('a1', 'r1')), 200);
    });
    final svc = AuthService(client: client, storage: storage, baseUrl: 'http://x/api/v1');
    final s = await svc.login(email: 'budi@example.com', password: 'rahasia12');
    expect(s.accessToken, 'a1');
    expect(storage.refresh, 'r1');
  });

  test('401 login -> AuthException dengan pesan backend', () async {
    final client = MockClient((req) async => http.Response(
        jsonEncode({'statusCode': 401, 'message': 'Email atau password salah'}), 401));
    final svc = AuthService(client: client, storage: _MemoryStorage(), baseUrl: 'http://x/api/v1');
    expect(
      () => svc.login(email: 'budi@example.com', password: 'salahsalah'),
      throwsA(isA<AuthException>().having((e) => e.message, 'message', 'Email atau password salah')),
    );
  });

  test('401 pada me -> refresh lalu ulang', () async {
    final storage = _MemoryStorage()
      ..access = 'old'
      ..refresh = 'r0';
    var meCalls = 0;
    final client = MockClient((req) async {
      if (req.url.path == '/api/v1/auth/me') {
        meCalls++;
        if (meCalls == 1) return http.Response('', 401);
        return http.Response(
            jsonEncode({'id': 'u1', 'username': 'budi', 'email': 'budi@example.com'}), 200);
      }
      if (req.url.path == '/api/v1/auth/refresh') {
        return http.Response(jsonEncode(_session('a2', 'r2')), 200);
      }
      return http.Response('', 404);
    });
    final svc = AuthService(client: client, storage: storage, baseUrl: 'http://x/api/v1');
    final user = await svc.me();
    expect(user.email, 'budi@example.com');
    expect(storage.access, 'a2');
    expect(meCalls, 2);
  });

  test('refresh gagal -> token dibersihkan dan AuthException', () async {
    final storage = _MemoryStorage()
      ..access = 'old'
      ..refresh = 'r0';
    final client = MockClient((req) async {
      if (req.url.path == '/api/v1/auth/me') return http.Response('', 401);
      return http.Response(jsonEncode({'message': 'Refresh token tidak valid'}), 401);
    });
    final svc = AuthService(client: client, storage: storage, baseUrl: 'http://x/api/v1');
    await expectLater(svc.me(), throwsA(isA<AuthException>()));
    expect(storage.access, isNull);
    expect(storage.refresh, isNull);
  });

  test('pesan error array digabung newline', () async {
    final client = MockClient((req) async => http.Response(
        jsonEncode({
          'statusCode': 400,
          'message': ['email harus email', 'password terlalu pendek'],
        }),
        400));
    final svc = AuthService(client: client, storage: _MemoryStorage(), baseUrl: 'http://x/api/v1');
    await expectLater(
      svc.login(email: 'x', password: 'y'),
      throwsA(isA<AuthException>().having((e) => e.message, 'message', 'email harus email\npassword terlalu pendek')),
    );
  });
}