# Desain: Autentikasi Mobile KawanTumbuh

Tanggal: 2026-12-02
Status: Disetujui (menunggu review spec)

## Konteks

Aplikasi mobile Flutter (`apps/mobile/kawan_tumbuh`) sudah punya layar Login,
Register, dan Forgot Password, tetapi semuanya masih placeholder: tidak ada
pemanggilan API, tidak ada penyimpanan token, tidak ada state sesi. Backend
NestJS (`apps/api`) sudah menyediakan auth lengkap: register, login, refresh,
logout, `/auth/me`, social login, dan reset password.

Tujuan: menyambungkan layar auth mobile ke backend sehingga register/login
benar-benar berfungsi, sesi bertahan antar buka-app, ada logout, dan tombol
Google/Facebook berfungsi (kode siap; kredensial OAuth diisi manual kemudian).

## Tujuan

- Register email + password (tanpa verifikasi email untuk saat ini).
- Login email + password.
- Simpan access + refresh token di secure storage.
- Auto-login saat aplikasi dibuka (validasi sesi lewat `/auth/me`, refresh bila
  access token kedaluwarsa).
- Logout dari layar Profil (cabut sesi + hapus token).
- Social login Google & Facebook: mobile mengambil token asli, backend
  memverifikasinya ke server provider.
- Semua pesan error backend ditampilkan ke pengguna.

## Non-Tujuan (ditunda)

- Verifikasi email saat register (ditambahkan setelah fitur inti stabil).
- UI forgot-password (backend sudah ada; layar belum diwire).
- Wiring `/add-profile` ke endpoint `/children`.
- Login dengan username (backend hanya menerima email).

## Arsitektur

Lapisan tipis tanpa library state management (mengikuti gaya app saat ini:
StatefulWidget + named routes).

```
Screens (login/register/splash/profil)
        │
        ▼
authStore (ChangeNotifier, global singleton)
        │
        ▼
AuthService (http + logika refresh/retry)
        │            │
        ▼            ▼
TokenStorage    ApiConfig (base URL)
(secure storage)
        │
        ▼
SocialAuthService (google_sign_in / flutter_facebook_auth)
```

### File baru

| File | Tanggung jawab |
|---|---|
| `lib/core/api_config.dart` | Base URL: Android emulator `http://10.0.2.2:3000/api/v1`, platform lain `http://localhost:3000/api/v1`, dapat ditimpa `--dart-define=API_BASE_URL=...`. |
| `lib/models/auth_session.dart` | `AuthUser` + `AuthSession.fromJson` (`user`, `accessToken`, `refreshToken`, `expiresIn`). |
| `lib/services/token_storage.dart` | Simpan/baca/hapus `accessToken` dan `refreshToken` via `flutter_secure_storage`. |
| `lib/services/auth_service.dart` | `register`, `login`, `refresh`, `logout`, `me`; parsing error NestJS; retry sekali saat 401 memakai refresh token. |
| `lib/services/auth_store.dart` | `ChangeNotifier` global `authStore`: `AuthSession? session`, `bool isLoading`, `bootstrap()`. |
| `lib/services/social_auth_service.dart` | Ambil token Google/Facebook lalu kirim ke `/auth/social`. Konfigurasi placeholder. |

### File diubah

| File | Perubahan |
|---|---|
| `pubspec.yaml` | Tambah `http`, `flutter_secure_storage`, `google_sign_in`, `flutter_facebook_auth`. |
| `lib/screens/splash_screen.dart` | Setelah animasi: `await authStore.bootstrap()`; `/home` jika sesi valid, `/onboarding` jika tidak. |
| `lib/screens/login_screen.dart` | Hapus field username; validasi email + password (≥8); tombol loading; snackbar error; sukses → `/home`; tombol Google/Facebook memanggil social flow. |
| `lib/screens/register_screen.dart` | Validasi username + email + password + checkbox syarat; kirim `termsAccepted: true`; loading/error; sukses → `/add-profile`; tombol social aktif. |
| `lib/screens/profil_screen.dart` | Dialog Keluar memanggil `authStore.logout()` lalu `pushNamedAndRemoveUntil('/login')`. |
| `apps/api/src/auth/auth.service.ts` | Verifikasi token social ke provider sebelum membuat sesi. |
| `apps/api/src/auth/dto/social-login.dto.ts` | `idToken` jadi wajib; `providerUserId` jadi opsional dan diabaikan (diturunkan dari verifikasi). Hapus komentar TODO. |
| `apps/api/.env` | Placeholder `GOOGLE_CLIENT_ID`, `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`. (`.env.example` belum ada; tambahkan bila perlu dokumentasi.) |
| Konfigurasi platform mobile | Placeholder Client ID/App ID di `AndroidManifest.xml` dan `Info.plist`; diisi saat panduan setup. |

## Kontrak API (dipakai mobile)

Base: `<API_BASE_URL>` = `.../api/v1`

- `POST /auth/register` — body `{ username, email, password, termsAccepted: true }`
- `POST /auth/login` — body `{ email, password }`
- `POST /auth/refresh` — body `{ refreshToken }`
- `POST /auth/logout` — body `{ refreshToken }`
- `GET /auth/me` — header `Authorization: Bearer <accessToken>`
- `POST /auth/social` — body `{ provider, idToken, email?, username? }`

Respons sukses sesi:

```json
{
  "user": { "id": "...", "username": "...", "email": "...", "termsAcceptedAt": "...", "createdAt": "...", "updatedAt": "..." },
  "tokenType": "Bearer",
  "accessToken": "...",
  "refreshToken": "...",
  "expiresIn": 604800
}
```

Error NestJS: `{ "statusCode": 400, "message": "..." | ["..."], "error": "..." }`.
Parser mengambil `message`; bila array, digabung dengan newline.

## Alur

### Register
1. User isi username, email, password, centang syarat.
2. App validasi lokal; kirim `POST /auth/register`.
3. Sukses: simpan token, set `session`, navigasi `/add-profile`.
4. Gagal (409/400/network): tampilkan snackbar, tetap di layar.

### Login
1. User isi email, password.
2. `POST /auth/login`.
3. Sukses: simpan token, navigasi `/home`.
4. Gagal (401/network): snackbar.

### Splash / auto-login
1. `bootstrap()`: baca token dari secure storage.
2. Tidak ada token → `/onboarding`.
3. Ada token → `GET /auth/me` dengan access token.
4. 401 → coba `POST /auth/refresh`; sukses → ulangi `me`; gagal → hapus token → `/onboarding`.
5. Sukses → set session → `/home`.

### Refresh otomatis
Setiap request ber-token yang menerima 401: refresh sekali, ulangi request
sekali. Jika refresh gagal (401), hapus token dan lempar error agar layar
mengarahkan ke login.

### Logout
1. `POST /auth/logout` dengan refresh token (best-effort; tetap hapus token walau gagal).
2. Hapus token, kosongkan session, navigasi `/login`.

### Social login (Google/Facebook)
Mobile:
1. Google: `google_sign_in` → ambil `idToken`. Facebook: `flutter_facebook_auth`
   → ambil `accessToken`.
2. Kirim `POST /auth/social` `{ provider, idToken }` (untuk Facebook, `idToken`
   berisi access token).
3. Sukses: sama seperti login (simpan token, navigasi).

Backend (verifikasi):
- `provider = google`: verifikasi `idToken` ke `https://oauth2.googleapis.com/tokeninfo`,
  cocokkan `aud` dengan `GOOGLE_CLIENT_ID`; ambil `sub` (providerUserId) + `email`.
- `provider = facebook`: verifikasi access token ke
  `https://graph.facebook.com/debug_token` memakai `FACEBOOK_APP_ID` +
  `FACEBOOK_APP_SECRET`; pastikan `is_valid` dan `app_id` cocok; ambil `user_id`
  + `email` dari `/me`.
- `providerUserId` dan `email` diambil dari hasil verifikasi, **bukan** dari body.
- DTO: `idToken` wajib untuk social; `providerUserId` opsional (kompatibilitas,
  diabaikan). `provider` = `google` | `facebook` (enum `SocialProvider`).
- Bila verifikasi gagal → `UnauthorizedException`.

## Error Handling

| Kondisi | Perilaku |
|---|---|
| Timeout / koneksi gagal | Snackbar "Tidak dapat terhubung ke server". |
| 401 login | Snackbar "Email atau password salah". |
| 409 register | Tampilkan pesan backend ("Email sudah terdaftar" / "Username sudah digunakan"). |
| 400 validasi | Gabungkan `message` array, tampilkan. |
| Refresh gagal | Hapus token, arahkan ke login. |

Semua request dibungkus try/catch; tidak ada exception yang bocor ke UI.

## Keamanan

- Access & refresh token hanya disimpan via `flutter_secure_storage`.
- Token tidak di-log.
- Password tidak pernah disimpan di device.
- Social login hanya dipercaya setelah backend memverifikasi token provider.

## Konfigurasi

- `API_BASE_URL` via `--dart-define` untuk HP fisik (mis. `http://192.168.x.x:3000/api/v1`).
- Backend `.env`: `GOOGLE_CLIENT_ID`, `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`.
- Mobile platform: Google Web Client ID + Android SHA-1, Facebook App ID.
- Panduan langkah demi langkah untuk mendapatkan kredensial diberikan setelah
  implementasi selesai.

## Testing

- Unit test `AuthSession.fromJson` (parsing user + token).
- Unit test ekstraksi pesan error (string vs array).
- `flutter analyze` tanpa error.
- Backend: `npm test` (test yang sudah ada tetap lulus; tidak menambah test
  jaringan provider di CI).

## Risiko

- Emulator vs HP fisik beda base URL — ditangani `--dart-define`.
- Verifikasi social butuh kredensial; sebelum diisi, tombol menampilkan pesan
  "Login Google/Facebook belum dikonfigurasi".
- `flutter_facebook_auth` bergantung pada konfigurasi native (Android/iOS);
  di platform desktop tidak tersedia — tombol social desaktifkan di luar
  Android/iOS/web pada saat uji.
