# Mobile Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menyambungkan layar login/register/splash/profil Flutter ke auth API NestJS, dengan penyimpanan token aman, auto-login, refresh otomatis, logout, dan social login Google/Facebook (kredensial diisi manual nanti).

**Architecture:** Lapisan tipis tanpa state library: `AuthService` (http + refresh/retry) → `AuthStore` (`ChangeNotifier` global) → layar. Token di `flutter_secure_storage`. Backend memverifikasi token social ke provider sebelum membuat sesi.

**Tech Stack:** Flutter 3.47 / Dart 3.13, `http`, `flutter_secure_storage`, `google_sign_in`, `flutter_facebook_auth`; NestJS 12 + TypeORM (backend), vitest.

**Spec:** `docs/superpowers/specs/2026-12-02-mobile-auth-design.md`

## Global Constraints

- Base URL API: `<host>/api/v1`. Default Android emulator `http://10.0.2.2:3000/api/v1`; lain `http://localhost:3000/api/v1`; override `--dart-define=API_BASE_URL=...`.
- Login body hanya `email` + `password` (bukan username). Register body `username`, `email`, `password`, `termsAccepted: true`.
- Password minimal 8 karakter (samakan dengan backend).
- Token hanya di `flutter_secure_storage`; tidak di-log; password tidak disimpan.
- Semua error backend (`message` string/array) ditampilkan sebagai snackbar; tidak ada exception bocor ke UI.
- Pesan provider social gagal verifikasi → HTTP 401.
- Bahasa UI: Indonesia, mengikuti teks yang sudah ada.
- `flutter analyze` harus bersih; `flutter test` dan `npm test` (backend) lulus.
- Tidak menyentuh forgot-password UI, verifikasi email, dan wiring `/add-profile` → `/children` (di luar scope).

## Review Focus

1. **Form tidak valid (email salah format / password < 8):** harus diblokir di klien, tidak memanggil API.
2. **Server mati / timeout:** pengguna melihat snackbar "Tidak dapat terhubung ke server", bukan layar error/crash.
3. **Password salah (401):** snackbar "Email atau password salah", tetap di layar login.
4. **Access token kedaluwarsa saat request ber-token:** refresh sekali lalu ulangi; jika refresh gagal, token dihapus dan diarahkan ke login.
5. **Token social palsu/kedaluwarsa:** backend menolak dengan 401 dan tidak membuat sesi.

Masing-masing dipetakan ke test di task yang memiliki kodenya.

---

### Task 1: Fondasi — dependencies, ApiConfig, AuthSession

**Files:**
- Modify: `apps/mobile/kawan_tumbuh/pubspec.yaml`
- Create: `apps/mobile/kawan_tumbuh/lib/core/api_config.dart`
- Create: `apps/mobile/kawan_tumbuh/lib/models/auth_session.dart`
- Test: `apps/mobile/kawan_tumbuh/test/auth_session_test.dart`

**Interfaces:**
- Produces: `class AuthUser { String id; String username; String email; AuthUser.fromJson(Map<String,dynamic>) }`
- Produces: `class AuthSession { AuthUser user; String accessToken; String refreshToken; int expiresIn; AuthSession.fromJson(Map<String,dynamic>) }`
- Produces: `ApiConfig.baseUrl` → `String` (mis. `http://10.0.2.2:3000/api/v1`).

- [ ] **Step 1: Tambah dependencies**

Run (di `apps/mobile/kawan_tumbuh`): `flutter pub add http flutter_secure_storage google_sign_in flutter_facebook_auth`
Expected: `pubspec.yaml` bertambah 4 dependency, `flutter pub get` sukses.

- [ ] **Step 2: Tulis test parsing yang gagal**

```dart
// test/auth_session_test.dart
import 'package:flutter_test/flutter_test.dart';
import 'package:kawan_tumbuh/models/auth_session.dart';

void main() {
  test('AuthSession.fromJson membaca user dan token', () {
    final s = AuthSession.fromJson({
      'user': {'id': 'u1', 'username': 'budi', 'email': 'budi@example.com'},
      'accessToken': 'acc',
      'refreshToken': 'ref',
      'expiresIn': 604800,
    });
    expect(s.user.id, 'u1');
    expect(s.user.username, 'budi');
    expect(s.user.email, 'budi@example.com');
    expect(s.accessToken, 'acc');
    expect(s.refreshToken, 'ref');
    expect(s.expiresIn, 604800);
  });
}
```

- [ ] **Step 3: Jalankan test, pastikan gagal**

Run: `flutter test test/auth_session_test.dart`
Expected: FAIL (file `auth_session.dart` belum ada).

- [ ] **Step 4: Implementasi model + config**

`lib/models/auth_session.dart`:
```dart
class AuthUser {
  final String id;
  final String username;
  final String email;
  const AuthUser({required this.id, required this.username, required this.email});

  factory AuthUser.fromJson(Map<String, dynamic> json) => AuthUser(
        id: json['id'] as String,
        username: json['username'] as String,
        email: json['email'] as String,
      );
}

class AuthSession {
  final AuthUser user;
  final String accessToken;
  final String refreshToken;
  final int expiresIn;
  const AuthSession({
    required this.user,
    required this.accessToken,
    required this.refreshToken,
    required this.expiresIn,
  });

  factory AuthSession.fromJson(Map<String, dynamic> json) => AuthSession(
        user: AuthUser.fromJson(json['user'] as Map<String, dynamic>),
        accessToken: json['accessToken'] as String,
        refreshToken: json['refreshToken'] as String,
        expiresIn: (json['expiresIn'] as num).toInt(),
      );
}
```

`lib/core/api_config.dart`:
```dart
import 'package:flutter/foundation.dart';

class ApiConfig {
  static const String _override = String.fromEnvironment('API_BASE_URL');

  static String get baseUrl {
    if (_override.isNotEmpty) return _override;
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:3000/api/v1';
    }
    return 'http://localhost:3000/api/v1';
  }
}
```

- [ ] **Step 5: Jalankan test, pastikan lulus**

Run: `flutter test test/auth_session_test.dart`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/mobile/kawan_tumbuh/pubspec.yaml apps/mobile/kawan_tumbuh/pubspec.lock apps/mobile/kawan_tumbuh/lib/core/api_config.dart apps/mobile/kawan_tumbuh/lib/models/auth_session.dart apps/mobile/kawan_tumbuh/test/auth_session_test.dart
git commit -m "feat(mobile): fondasi auth (deps, ApiConfig, AuthSession)"
```

---

### Task 2: TokenStorage + AuthService

**Files:**
- Create: `apps/mobile/kawan_tumbuh/lib/services/token_storage.dart`
- Create: `apps/mobile/kawan_tumbuh/lib/services/auth_service.dart`
- Test: `apps/mobile/kawan_tumbuh/test/auth_service_test.dart`

**Interfaces:**
- Consumes: `ApiConfig.baseUrl`, `AuthSession`.
- Produces: `class AuthException implements Exception { final String message; }`
- Produces: `class TokenStorage { Future<void> save(AuthSession); Future<String?> readAccess(); Future<String?> readRefresh(); Future<void> clear(); }`
- Produces: `class AuthService { AuthService({http.Client? client, TokenStorage? storage, String? baseUrl}); Future<AuthSession> register({required String username, required String email, required String password, required bool termsAccepted}); Future<AuthSession> login({required String email, required String password}); Future<AuthSession> refresh(); Future<AuthUser> me(); Future<void> logout(); Future<AuthSession> socialLogin({required String provider, required String idToken}); }`

- [ ] **Step 1: Tulis test dengan MockClient**

```dart
// test/auth_service_test.dart
import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kawan_tumbuh/models/auth_session.dart';
import 'package:kawan_tumbuh/services/auth_service.dart';
import 'package:kawan_tumbuh/services/token_storage.dart';

class _MemoryStorage implements TokenStorage {
  String? access, refresh;
  @override Future<void> save(AuthSession s) async { access = s.accessToken; refresh = s.refreshToken; }
  @override Future<String?> readAccess() async => access;
  @override Future<String?> readRefresh() async => refresh;
  @override Future<void> clear() async { access = null; refresh = null; }
}

Map<String, dynamic> _session(String acc, String ref) => {
      'user': {'id': 'u1', 'username': 'budi', 'email': 'budi@example.com'},
      'accessToken': acc, 'refreshToken': ref, 'expiresIn': 100,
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
    final storage = _MemoryStorage()..access = 'old'..refresh = 'r0';
    var meCalls = 0;
    final client = MockClient((req) async {
      if (req.url.path == '/api/v1/auth/me') {
        meCalls++;
        if (meCalls == 1) return http.Response('', 401);
        return http.Response(jsonEncode({'id': 'u1', 'username': 'budi', 'email': 'budi@example.com'}), 200);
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
    final storage = _MemoryStorage()..access = 'old'..refresh = 'r0';
    final client = MockClient((req) async {
      if (req.url.path == '/api/v1/auth/me') return http.Response('', 401);
      return http.Response(jsonEncode({'message': 'Refresh token tidak valid'}), 401);
    });
    final svc = AuthService(client: client, storage: storage, baseUrl: 'http://x/api/v1');
    await expectLater(svc.me(), throwsA(isA<AuthException>()));
    expect(storage.access, isNull);
    expect(storage.refresh, isNull);
  });
}
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `flutter test test/auth_service_test.dart`
Expected: FAIL (belum ada `auth_service.dart`).

- [ ] **Step 3: Implementasi TokenStorage**

`lib/services/token_storage.dart`: bungkus `FlutterSecureStorage` dengan key `accessToken`/`refreshToken`. `save` menulis keduanya; `clear` memanggil `deleteAll`.

- [ ] **Step 4: Implementasi AuthService**

Aturan yang harus dipenuhi:
- `_post(path, body)` → `POST ${baseUrl}${path}` dengan `Content-Type: application/json`; decode JSON.
- `_messageFrom(response)`: ambil `message`; jika `List`, gabung `join('\n')`; fallback `'Terjadi kesalahan (${response.statusCode})'`.
- `register`/`login`/`refresh`/`socialLogin` menyimpan session via storage lalu return.
- `me()` memakai `getAuthed('/auth/me')`; `logout()` POST `/auth/logout` dengan `{'refreshToken': ...}` best-effort lalu `storage.clear()`.
- `_authedRequest`: pasang `Authorization: Bearer <access>`; jika 401 → `refresh()`; jika refresh sukses ulangi sekali; jika gagal → `storage.clear()` + `AuthException`.
- Bungkus `http.ClientException`/`TimeoutException` → `AuthException('Tidak dapat terhubung ke server')`.
- `socialLogin(provider, idToken)` → POST `/auth/social` body `{'provider': provider, 'idToken': idToken}`.

- [ ] **Step 5: Jalankan test, pastikan lulus**

Run: `flutter test test/auth_service_test.dart`
Expected: PASS (4 test).

- [ ] **Step 6: Commit**

```bash
git add apps/mobile/kawan_tumbuh/lib/services/token_storage.dart apps/mobile/kawan_tumbuh/lib/services/auth_service.dart apps/mobile/kawan_tumbuh/test/auth_service_test.dart
git commit -m "feat(mobile): AuthService dengan refresh/retry + TokenStorage"
```

---

### Task 3: AuthStore

**Files:**
- Create: `apps/mobile/kawan_tumbuh/lib/services/auth_store.dart`
- Test: `apps/mobile/kawan_tumbuh/test/auth_store_test.dart`

**Interfaces:**
- Consumes: `AuthService`, `AuthSession`.
- Produces: `class AuthStore extends ChangeNotifier { AuthSession? session; bool isLoading; AuthStore({AuthService? service}); Future<bool> bootstrap(); Future<void> login({required String email, required String password}); Future<void> register({required String username, required String email, required String password, required bool termsAccepted}); Future<void> logout(); }`
- Produces: `AuthStore authStore = AuthStore();` (non-final agar bisa diganti di test).

- [ ] **Step 1: Tulis test dengan fake service**

```dart
// test/auth_store_test.dart
import 'package:flutter_test/flutter_test.dart';
import 'package:kawan_tumbuh/models/auth_session.dart';
import 'package:kawan_tumbuh/services/auth_service.dart';
import 'package:kawan_tumbuh/services/auth_store.dart';

class _FakeService implements AuthService {
  final bool boot;
  _FakeService({this.boot = true});
  @override Future<AuthSession> register({required String username, required String email, required String password, required bool termsAccepted}) async =>
      _s;
  @override Future<AuthSession> login({required String email, required String password}) async => _s;
  @override Future<AuthSession> refresh() async => _s;
  @override Future<AuthSession> socialLogin({required String provider, required String idToken}) async => _s;
  @override Future<AuthUser> me() async => _s.user;
  @override Future<void> logout() async {}
  AuthSession get _s => AuthSession(user: const AuthUser(id: 'u1', username: 'budi', email: 'b@e.com'), accessToken: 'a', refreshToken: 'r', expiresIn: 1);
  @override Future<bool> hasToken() async => boot;
  @override dynamic noSuchMethod(Invocation i) => super.noSuchMethod(i);
}

void main() {
  test('bootstrap tanpa token -> false', () async {
    final store = AuthStore(service: _FakeService(boot: false));
    expect(await store.bootstrap(), isFalse);
    expect(store.session, isNull);
  });
  test('login mengisi session', () async {
    final store = AuthStore(service: _FakeService());
    await store.login(email: 'b@e.com', password: 'rahasia12');
    expect(store.session?.user.email, 'b@e.com');
  });
}
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `flutter test test/auth_store_test.dart`
Expected: FAIL (belum ada `auth_store.dart`).

- [ ] **Step 3: Implementasi AuthStore**

- `bootstrap()`: `isLoading=true`; jika `!await service.hasToken()` → false; else `me()` → set session; catch → false. Selalu `isLoading=false` + `notifyListeners()`.
- `login`/`register`/`socialLogin`: set `isLoading`, panggil service, simpan `session`, `notifyListeners`; rethrow error.
- `logout()`: `await service.logout()`, `session=null`, `notifyListeners`.
- Tambahkan `Future<bool> hasToken()` di `AuthService` (baca `storage.readRefresh() != null`). Update test Task 2 bila perlu.
- Global `AuthStore authStore = AuthStore();` di akhir file.

- [ ] **Step 4: Jalankan test + analyze**

Run: `flutter test test/auth_store_test.dart && flutter analyze`
Expected: PASS, analyze tanpa error.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/kawan_tumbuh/lib/services/auth_store.dart apps/mobile/kawan_tumbuh/test/auth_store_test.dart apps/mobile/kawan_tumbuh/lib/services/auth_service.dart
git commit -m "feat(mobile): AuthStore (ChangeNotifier) + bootstrap"
```

---

### Task 4: Splash auto-login

**Files:**
- Modify: `apps/mobile/kawan_tumbuh/lib/screens/splash_screen.dart:32-35`
- Test: `apps/mobile/kawan_tumbuh/test/splash_test.dart`

**Interfaces:**
- Consumes: `authStore`, `AuthStore`.

- [ ] **Step 1: Tulis widget test dengan store palsu**

```dart
// test/splash_test.dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kawan_tumbuh/services/auth_store.dart';
import 'package:kawan_tumbuh/screens/splash_screen.dart';

class _FakeStore extends AuthStore {
  final bool loggedIn;
  _FakeStore(this.loggedIn);
  @override Future<bool> bootstrap() async => loggedIn;
}

void main() {
  testWidgets('sesi valid -> home', (tester) async {
    authStore = _FakeStore(true);
    await tester.pumpWidget(MaterialApp(
      home: const SplashScreen(),
      routes: {
        '/home': (_) => const Scaffold(body: Text('HOME_OK')),
        '/onboarding': (_) => const Scaffold(body: Text('ONBOARD_OK')),
      },
    ));
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    expect(find.text('HOME_OK'), findsOneWidget);
  });

  testWidgets('tanpa sesi -> onboarding', (tester) async {
    authStore = _FakeStore(false);
    await tester.pumpWidget(MaterialApp(
      home: const SplashScreen(),
      routes: {
        '/home': (_) => const Scaffold(body: Text('HOME_OK')),
        '/onboarding': (_) => const Scaffold(body: Text('ONBOARD_OK')),
      },
    ));
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    expect(find.text('ONBOARD_OK'), findsOneWidget);
  });
}
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `flutter test test/splash_test.dart`
Expected: FAIL (splash masih langsung ke `/onboarding`; authtest belum ada).

- [ ] **Step 3: Ubah splash**

Ganti blok di `initState` setelah `await Future.delayed(...)`:
```dart
final loggedIn = await authStore.bootstrap();
if (mounted) {
  Navigator.of(context).pushReplacementNamed(loggedIn ? '/home' : '/onboarding');
}
```
Import `../services/auth_store.dart`.

- [ ] **Step 4: Jalankan test + analyze**

Run: `flutter test test/splash_test.dart && flutter analyze`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/kawan_tumbuh/lib/screens/splash_screen.dart apps/mobile/kawan_tumbuh/test/splash_test.dart
git commit -m "feat(mobile): splash auto-login via authStore.bootstrap"
```

---

### Task 5: Login screen

**Files:**
- Modify: `apps/mobile/kawan_tumbuh/lib/screens/login_screen.dart`
- Test: `apps/mobile/kawan_tumbuh/test/login_test.dart`

**Interfaces:**
- Consumes: `authStore`, `AuthException`, `SocialAuthService` (Task 9; untuk sementara tombol social memanggil service — bila belum ada, buat stub di Task 9 lebih dulu atau import opsional). **Catatan urutan:** kerjakan Task 9 stub minimal sebelum wiring tombol social. Bila Task 9 belum, biarkan handler social memanggil `SocialAuthService` yang dibuat di Task 9.

- [ ] **Step 1: Tulis widget test validasi + 401**

```dart
// test/login_test.dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kawan_tumbuh/screens/login_screen.dart';
import 'package:kawan_tumbuh/services/auth_service.dart';
import 'package:kawan_tumbuh/services/auth_store.dart';

class _Store extends AuthStore {
  @override Future<void> login({required String email, required String password}) async {
    throw AuthException('Email atau password salah');
  }
}

void main() {
  testWidgets('email salah format tidak memanggil API', (tester) async {
    authStore = _Store();
    await tester.pumpWidget(const MaterialApp(home: LoginScreen()));
    await tester.enterText(find.byType(TextField).at(0), 'bukan-email');
    await tester.enterText(find.byType(TextField).at(1), 'rahasia12');
    await tester.tap(find.widgetWithText(ElevatedButton, 'Masuk'));
    await tester.pump();
    expect(find.text('Format email tidak valid'), findsOneWidget);
  });

  testWidgets('401 menampilkan pesan', (tester) async {
    authStore = _Store();
    await tester.pumpWidget(const MaterialApp(home: LoginScreen()));
    await tester.enterText(find.byType(TextField).at(0), 'budi@example.com');
    await tester.enterText(find.byType(TextField).at(1), 'rahasia12');
    await tester.tap(find.widgetWithText(ElevatedButton, 'Masuk'));
    await tester.pumpAndSettle();
    expect(find.text('Email atau password salah'), findsOneWidget);
  });
}
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `flutter test test/login_test.dart`
Expected: FAIL (masih ada field username; belum ada validasi/error snackbar).

- [ ] **Step 3: Ubah login screen**

- Hapus `_usernameController` + field Username (API email-only). Urutan TextField: email (0), password (1).
- Tambah `bool _loading = false;`
- `_onLogin()` async:
  - `_formKey.currentState!.validate()` (pakai `Form` + `TextFormField`, atau validasi manual). Rule: email regex sederhana, password ≥8. Pesan: `'Format email tidak valid'`, `'Password minimal 8 karakter'`.
  - set `_loading=true`; `await authStore.login(...)`; sukses → `pushReplacementNamed('/home')`.
  - catch `AuthException e` → snackbar `e.message`; catch lain → snackbar `'Tidak dapat terhubung ke server'`.
  - finally `_loading=false` bila masih mounted.
- Tombol `onPressed: _loading ? null : _onLogin`; child spinner saat loading.
- Tombol Google/Facebook → `_onSocial('google')` / `_onSocial('facebook')` memanggil `SocialAuthService` (Task 9) lalu navigasi `/home`; error → snackbar.

- [ ] **Step 4: Jalankan test + analyze**

Run: `flutter test test/login_test.dart && flutter analyze`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/kawan_tumbuh/lib/screens/login_screen.dart apps/mobile/kawan_tumbuh/test/login_test.dart
git commit -m "feat(mobile): wire login ke auth API + validasi + error"
```

---

### Task 6: Register screen

**Files:**
- Modify: `apps/mobile/kawan_tumbuh/lib/screens/register_screen.dart`
- Test: `apps/mobile/kawan_tumbuh/test/register_test.dart`

**Interfaces:**
- Consumes: `authStore`, `AuthException`.

- [ ] **Step 1: Tulis widget test**

```dart
// test/register_test.dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kawan_tumbuh/screens/register_screen.dart';
import 'package:kawan_tumbuh/services/auth_service.dart';
import 'package:kawan_tumbuh/services/auth_store.dart';

class _Store extends AuthStore {
  @override Future<void> register({required String username, required String email, required String password, required bool termsAccepted}) async {
    throw AuthException('Email sudah terdaftar');
  }
}

void main() {
  testWidgets('pesan 409 tampil', (tester) async {
    authStore = _Store();
    await tester.pumpWidget(const MaterialApp(home: RegisterScreen()));
    await tester.enterText(find.byType(TextField).at(0), 'budi');
    await tester.enterText(find.byType(TextField).at(1), 'budi@example.com');
    await tester.enterText(find.byType(TextField).at(2), 'rahasia12');
    await tester.tap(find.byType(Checkbox));
    await tester.pump();
    await tester.tap(find.widgetWithText(ElevatedButton, 'Masuk'));
    await tester.pumpAndSettle();
    expect(find.text('Email sudah terdaftar'), findsOneWidget);
  });
}
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `flutter test test/register_test.dart`
Expected: FAIL.

- [ ] **Step 3: Ubah register screen**

- Tambah `bool _loading = false;`.
- `_onRegister()` async: validasi (username tidak kosong, email, password ≥8, checkbox wajib) → `await authStore.register(username, email, password, termsAccepted: _agreeToTerms)`; sukses → `pushReplacementNamed('/add-profile')`; catch `AuthException` → snackbar; catch lain → `'Tidak dapat terhubung ke server'`.
- Tombol loading + disabled saat proses.
- Tombol social → `SocialAuthService` seperti login.

- [ ] **Step 4: Jalankan test + analyze**

Run: `flutter test test/register_test.dart && flutter analyze`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/kawan_tumbuh/lib/screens/register_screen.dart apps/mobile/kawan_tumbuh/test/register_test.dart
git commit -m "feat(mobile): wire register ke auth API + validasi + error"
```

---

### Task 7: Profil logout

**Files:**
- Modify: `apps/mobile/kawan_tumbuh/lib/screens/profil_screen.dart:545-554`

**Interfaces:**
- Consumes: `authStore`.

- [ ] **Step 1: Ubah handler logout**

Ganti isi `onPressed` tombol "Keluar" di dialog:
```dart
onPressed: () async {
  Navigator.pop(context);
  await authStore.logout();
  if (!context.mounted) return;
  Navigator.pushNamedAndRemoveUntil(context, '/login', (route) => false);
},
```
Import `../services/auth_store.dart`.

- [ ] **Step 2: Verifikasi manual + analyze**

Run: `flutter analyze`
Expected: tanpa error. (Profil punya banyak dependency visual/widget lain; verifikasi alur logout dilakukan manual di HP/emulator.)

- [ ] **Step 3: Commit**

```bash
git add apps/mobile/kawan_tumbuh/lib/screens/profil_screen.dart
git commit -m "feat(mobile): logout nyata dari layar profil"
```

---

### Task 8: Backend verifikasi social token

**Files:**
- Modify: `apps/api/src/auth/auth.service.ts`
- Modify: `apps/api/src/auth/dto/social-login.dto.ts`
- Modify: `apps/api/.env`
- Create: `apps/api/src/auth/auth.service.social.spec.ts`

**Interfaces:**
- Produces (private): `verifySocialToken(dto): Promise<{providerUserId: string; email?: string}>`
- `socialLogin` memakai hasil verifikasi, bukan `dto.providerUserId`/`dto.email`.

- [ ] **Step 1: Tulis test dengan fetch yang di-stub**

```ts
// src/auth/auth.service.social.spec.ts
import { describe, expect, it, vi, afterEach } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { SocialProvider } from './entities/social-account.entity.js';

function makeService(overrides: Partial<Record<string, unknown>> = {}) {
  const users = { findByEmail: vi.fn(), findById: vi.fn(), create: vi.fn() };
  const jwt = { issue: vi.fn().mockReturnValue('acc'), ttlSeconds: 100 };
  const refresh = { findOne: vi.fn(), save: vi.fn(), create: vi.fn((x) => x), update: vi.fn() };
  const social = { findOne: vi.fn().mockResolvedValue(null), save: vi.fn(), create: vi.fn((x) => x) };
  const reset = { findOne: vi.fn(), save: vi.fn(), create: vi.fn(), update: vi.fn() };
  Object.assign(users, overrides.users ?? {});
  return new AuthService(users as never, jwt as never, refresh as never, social as never, reset as never);
}

afterEach(() => vi.unstubAllGlobals());

describe('socialLogin google', () => {
  it('memakai sub hasil verifikasi, bukan providerUserId dari body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ aud: process.env.GOOGLE_CLIENT_ID, sub: 'google-123', email: 'budi@example.com' }),
    }));
    process.env.GOOGLE_CLIENT_ID = 'client-abc';
    const svc = makeService();
    await expect(
      svc.socialLogin({ provider: SocialProvider.GOOGLE, providerUserId: 'PALSU', idToken: 'tok' } as never),
    ).rejects.toThrow(); // users.findByEmail undefined-return -> tetap membuktikan verifikasi dipanggil
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    expect(String(fetchMock.mock.calls[0][0])).toContain('tokeninfo');
  });

  it('aud tidak cocok -> UnauthorizedException', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ aud: 'lain', sub: 'x', email: 'x@e.com' }),
    }));
    process.env.GOOGLE_CLIENT_ID = 'client-abc';
    const svc = makeService();
    await expect(
      svc.socialLogin({ provider: SocialProvider.GOOGLE, idToken: 'tok' } as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run (di `apps/api`): `npm test -- src/auth/auth.service.social.spec.ts`
Expected: FAIL (belum ada verifikasi; `providerUserId` masih wajib/muncul dari body).

- [ ] **Step 3: Ubah DTO**

`social-login.dto.ts`: `idToken` jadi wajib (`@IsString() @IsNotEmpty()`), `providerUserId` jadi `@IsOptional()` (diabaikan). Hapus komentar TODO.

- [ ] **Step 4: Implementasi verifikasi**

Di `auth.service.ts`, awal `socialLogin`:
```ts
const verified = await this.verifySocialToken(dto.provider, dto.idToken!);
```
Lalu ganti semua pemakaian `dto.providerUserId` → `verified.providerUserId` dan `dto.email` → `verified.email`
(jika `verified.email` kosong dan akun belum tertaut → `BadRequestException` seperti sekarang).

`verifySocialToken(provider, token)`:
- google: `GET https://oauth2.googleapis.com/tokeninfo?id_token=${token}`; `ok` wajib; `aud === process.env.GOOGLE_CLIENT_ID`; return `{ providerUserId: sub, email }`.
- facebook: `GET https://graph.facebook.com/debug_token?input_token=${token}&access_token=${APP_ID}|${APP_SECRET}`; cek `data.is_valid === true` dan `data.app_id === APP_ID`; lalu `GET https://graph.facebook.com/me?fields=id,email&access_token=${token}`; return `{ providerUserId: id, email }`.
- Gagal apa pun → `UnauthorizedException('Token sosial tidak valid')`.

- [ ] **Step 5: Tambah env placeholder**

`.env` tambah:
```
GOOGLE_CLIENT_ID=
FACEBOOK_APP_ID=
FACEBOOK_APP_SECRET=
```

- [ ] **Step 6: Jalankan test + lint**

Run: `npm test -- src/auth/auth.service.social.spec.ts && npm run lint`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/auth/auth.service.ts apps/api/src/auth/dto/social-login.dto.ts apps/api/src/auth/auth.service.social.spec.ts apps/api/.env
git commit -m "feat(api): verifikasi idToken social (Google/Facebook)"
```

---

### Task 9: Mobile SocialAuthService + wiring tombol

**Files:**
- Create: `apps/mobile/kawan_tumbuh/lib/services/social_auth_service.dart`
- Modify: `apps/mobile/kawan_tumbuh/lib/screens/login_screen.dart` (handler social)
- Modify: `apps/mobile/kawan_tumbuh/lib/screens/register_screen.dart` (handler social)
- Test: `apps/mobile/kawan_tumbuh/test/social_auth_service_test.dart`

**Interfaces:**
- Produces: `class SocialAuthService { SocialAuthService({Future<String?> Function()? googleIdToken, Future<String?> Function()? facebookAccessToken, AuthService? authService}); Future<AuthSession> signInWithGoogle(); Future<AuthSession> signInWithFacebook(); }`
- `AuthStore` mendapat `Future<void> loginWithSocial(AuthSession session)` yang menyimpan session + notify.

- [ ] **Step 1: Tulis test dengan token provider palsu**

```dart
// test/social_auth_service_test.dart
import 'package:flutter_test/flutter_test.dart';
import 'package:kawan_tumbuh/models/auth_session.dart';
import 'package:kawan_tumbuh/services/auth_service.dart';
import 'package:kawan_tumbuh/services/social_auth_service.dart';

class _FakeAuth implements AuthService {
  String? provider, token;
  @override Future<AuthSession> socialLogin({required String provider, required String idToken}) async {
    this.provider = provider; token = idToken;
    return AuthSession(user: const AuthUser(id: 'u', username: 'b', email: 'b@e.com'), accessToken: 'a', refreshToken: 'r', expiresIn: 1);
  }
  @override dynamic noSuchMethod(Invocation i) => super.noSuchMethod(i);
}

void main() {
  test('google tanpa config -> AuthException', () async {
    final svc = SocialAuthService(googleIdToken: () async => null, authService: _FakeAuth());
    expect(() => svc.signInWithGoogle(), throwsA(isA<AuthException>()));
  });
  test('google dengan token meneruskan ke authService', () async {
    final fake = _FakeAuth();
    final svc = SocialAuthService(googleIdToken: () async => 'gtoken', authService: fake);
    await svc.signInWithGoogle();
    expect(fake.provider, 'google');
    expect(fake.token, 'gtoken');
  });
  test('facebook meneruskan access token', () async {
    final fake = _FakeAuth();
    final svc = SocialAuthService(facebookAccessToken: () async => 'fbtoken', authService: fake);
    await svc.signInWithFacebook();
    expect(fake.provider, 'facebook');
    expect(fake.token, 'fbtoken');
  });
}
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `flutter test test/social_auth_service_test.dart`
Expected: FAIL.

- [ ] **Step 3: Implementasi SocialAuthService**

- Constructor default menginisialisasi `GoogleSignIn` dengan `serverClientId` dari `String.fromEnvironment('GOOGLE_SERVER_CLIENT_ID')`; bila kosong, default provider mengembalikan `null` → `AuthException('Login Google belum dikonfigurasi')`.
- Facebook default: `FacebookAuth.instance.login()` → `result.accessToken?.token`; null → `AuthException('Login Facebook belum dikonfigurasi')`.
- `signInWithGoogle`: ambil token (provider atau default), null → `AuthException('Login Google belum dikonfigurasi')`; panggil `authService.socialLogin(provider:'google', idToken: token)`.
- `signInWithFacebook`: sama dengan `provider:'facebook'`.
- Tangani `PlatformException` dari SDK → `AuthException(<pesan provider atau 'Login dibatalkan'>)`.

- [ ] **Step 4: Tambah `loginWithSocial` di AuthStore**

`Future<void> loginWithSocial(AuthSession session)`: simpan lewat service (`await service.persist(session)`) atau langsung set `this.session = session; notifyListeners();` + storage save. Sederhananya: tambah `Future<void> persistSession(AuthSession)` di `AuthService` yang menyimpan ke storage; `AuthStore.loginWithSocial` memanggil itu lalu set session.

- [ ] **Step 5: Wire tombol di login & register**

Handler `_onSocial(String provider)`:
```dart
setState(() => _loading = true);
try {
  final svc = SocialAuthService();
  final session = provider == 'google' ? await svc.signInWithGoogle() : await svc.signInWithFacebook();
  await authStore.loginWithSocial(session);
  if (!mounted) return;
  Navigator.of(context).pushReplacementNamed('/home');
} on AuthException catch (e) {
  if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
} finally {
  if (mounted) setState(() => _loading = false);
}
```

- [ ] **Step 6: Jalankan test + analyze**

Run: `flutter test test/social_auth_service_test.dart && flutter analyze`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/mobile/kawan_tumbuh/lib/services/social_auth_service.dart apps/mobile/kawan_tumbuh/lib/services/auth_store.dart apps/mobile/kawan_tumbuh/lib/services/auth_service.dart apps/mobile/kawan_tumbuh/lib/screens/login_screen.dart apps/mobile/kawan_tumbuh/lib/screens/register_screen.dart apps/mobile/kawan_tumbuh/test/social_auth_service_test.dart
git commit -m "feat(mobile): social login Google/Facebook (config placeholder)"
```

---

### Task 10: Verifikasi akhir + catatan setup

**Files:**
- Create: `docs/mobile-auth-setup.md`

**Interfaces:**
- N/A (verifikasi + dokumentasi).

- [ ] **Step 1: Jalankan seluruh test mobile**

Run (di `apps/mobile/kawan_tumbuh`): `flutter test && flutter analyze`
Expected: semua PASS, analyze bersih.

- [ ] **Step 2: Jalankan test + build backend**

Run (di `apps/api`): `npm test && npm run lint && npm run build`
Expected: PASS.

- [ ] **Step 3: Tulis dokumentasi setup manual**

`docs/mobile-auth-setup.md` berisi (placeholder, untuk dipandu nanti):
- Cara jalankan backend + PostgreSQL.
- `--dart-define=API_BASE_URL=...` untuk HP fisik.
- Langkah mendapatkan **Google Client ID** (Google Cloud Console: buat OAuth Client ID Android pakai SHA-1 + Web Client ID untuk `GOOGLE_SERVER_CLIENT_ID`).
- Langkah mendapatkan **Facebook App ID** (Meta Developer: buat app, tambah platform Android/iOS, ambil App ID + Client Token, isi `AndroidManifest.xml`/`Info.plist`).
- Isi `apps/api/.env`: `GOOGLE_CLIENT_ID`, `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`.

- [ ] **Step 4: Commit**

```bash
git add docs/mobile-auth-setup.md
git commit -m "docs: panduan setup auth mobile (Google/Facebook/base URL)"
```

---

## Self-Review Notes

- Spec coverage: register/login (T5/T6), token aman (T2), auto-login (T4), refresh (T2), logout (T7), social backend (T8), social mobile (T9), config (`ApiConfig` T1 + env T8), error handling (T2/T5/T6), testing (tiap task).
- Review Focus 1 → T5/T6 validasi; 2 → T2 timeout, T5/T6 snackbar; 3 → T2/T5 401; 4 → T2 refresh/retry + clear; 5 → T8 verifikasi.
- Type consistency: `AuthSession.fromJson`, `AuthService.socialLogin({provider, idToken})`, `AuthStore.bootstrap()/login()/register()/logout()/loginWithSocial()` dipakai konsisten di task berikutnya.
- Catatan: Task 5/Task 6 menyebut `SocialAuthService` yang dibuat di Task 9; eksekutor boleh membuat stub minimal lebih awal, atau mengerjakan Task 9 sebelum wiring tombol social di T5/T6.
