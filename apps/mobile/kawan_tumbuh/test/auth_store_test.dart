import 'package:flutter_test/flutter_test.dart';
import 'package:kawan_tumbuh/models/auth_session.dart';
import 'package:kawan_tumbuh/services/auth_service.dart';
import 'package:kawan_tumbuh/services/auth_store.dart';

class _FakeService implements AuthService {
  final bool boot;
  _FakeService({this.boot = true});
  @override Future<AuthSession> register(
      {required String username,
      required String email,
      required String password,
      required bool termsAccepted}) async =>
      _s;
  @override Future<AuthSession> login({required String email, required String password}) async => _s;
  @override Future<AuthSession> refresh() async => _s;
  @override Future<AuthUser> me() async => _s.user;
  @override Future<void> logout() async {}
  @override Future<AuthSession> socialLogin(
      {required String provider, required String idToken}) async => _s;
  @override dynamic noSuchMethod(Invocation i) => super.noSuchMethod(i);
  AuthSession get _s => AuthSession(
      user: const AuthUser(id: 'u1', username: 'budi', email: 'b@e.com'),
      accessToken: 'a',
      refreshToken: 'r',
      expiresIn: 1);
  @override Future<bool> hasToken() async => boot;
}

void main() {
  test('bootstrap tanpa token -> false', () async {
    final store = AuthStore(service: _FakeService(boot: false));
    expect(await store.bootstrap(), isFalse);
    expect(store.session, isNull);
  });

  test('bootstrap ada token -> session diisi', () async {
    final store = AuthStore(service: _FakeService());
    await store.bootstrap();
    expect(store.session?.user.email, 'b@e.com');
    expect(store.isLoggedIn, true);
  });

  test('login mengisi session', () async {
    final store = AuthStore(service: _FakeService());
    await store.login(email: 'b@e.com', password: 'rahasia12');
    expect(store.session?.user.email, 'b@e.com');
  });

  test('register mengisi session', () async {
    final store = AuthStore(service: _FakeService());
    await store.register(
        username: 'budi', email: 'b@e.com', password: 'rahasia12', termsAccepted: true);
    expect(store.session?.user.email, 'b@e.com');
  });

  test('socialLogin mengisi session', () async {
    final store = AuthStore(service: _FakeService());
    await store.socialLogin(provider: 'google', idToken: 'gtoken');
    expect(store.session?.user.email, 'b@e.com');
  });

  test('logout mengosongkan session', () async {
    final store = AuthStore(service: _FakeService());
    await store.bootstrap();
    expect(store.isLoggedIn, true);
    await store.logout();
    expect(store.session, isNull);
    expect(store.isLoggedIn, false);
  });
}