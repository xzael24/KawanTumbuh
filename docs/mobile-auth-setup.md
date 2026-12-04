# Panduan Setup Manual: Autentikasi Google & Facebook

> **Catatan:** Dokumentasi ini ditujukan untuk dipandu setelah implementasi selesai.
> Kredensial OAuth harus diisi di `.env` dan konfigurasi native platform.

## 1. Menjalankan Backend

```bash
# Pastikan PostgreSQL sudah running
cd apps/api
npm run db:migrate   # atau migrasi yang sesuai
npm run start:dev    # atau: PORT=3000 NODE_ENV=development nest start
```

Default API base: `http://localhost:3000/api/v1`

Untuk HP fisik di jaringan lokal, gunakan `--dart-define`:

```bash
flutter run --dart-define=API_BASE_URL=http://192.168.x.x:3000/api/v1
```

## 2. Mendapatkan **Google Client ID**

1. Buka **Google Cloud Console**: https://console.cloud.google.com/
2. Buat project baru (atau gunakan project esist)
3. **OAuth 2.0 Client ID**:
   - **Jenis aplikasi**: *Web application*
   - **Nama**: bebas (mis. `kawan_tumbuh_web`)
   - **URI redirect authorized**: kosongkan (tidak digunakan di flow ini)
4. **Konfigurasi Android** (WAJIB, kalau tidak Google menolak dengan
   `[8] Unknown error [status=UNREGISTERED_ON_API_CONSOLE]`):
   - Pilih *Android* sebagai platform
   - **Package name**: `com.example.kawantumbuh` — harus sama dengan
     `applicationId` di `android/app/build.gradle.kts`, **bukan** `namespace`
     (`com.example.kawan_tumbuh`) dan bukan `id.ac.kawan.kawantumbuh`
   - **Signing-certificate fingerprint**: SHA-1 keystore yang benar-benar
     dipakai menandatangani APK
     - *Debug*: `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android`
     - Verifikasi dari APK terpasang: `apksigner verify --print-certs app-debug.apk`
   - Klik **Create**
5. **Ambil **Web Client ID** (penting!)**:
   - Kembali ke *Web application*
   - Catat **Client ID**-nya (bentuk: `1234567890-abcdefg.apps.googleusercontent.com`)
   - Ini yang akan dimasukkan ke `GOOGLE_SERVER_CLIENT_ID` (bukan `GOOGLE_CLIENT_ID` yang untuk verification)

## 3. Mendapatkan **Facebook App ID**

Login Facebook di app ini **tidak memakai SDK native**. Dialog OAuth dibuka di
WebView lalu redirect ke `https://www.facebook.com/connect/login_success.html`;
access token diambil dari fragment URL dan diverifikasi backend. Konsekuensinya
**tidak perlu platform Android terdaftar** — berguna karena Meta menolak
pendaftaran platform Android untuk app yang belum tayang di Play Store.

1. Buka **Meta Developer Portal**: https://developers.facebook.com/
2. Buat **New App**
3. **Products → Facebook Login → Settings**:
   - **Client OAuth login**: Yes
   - **Web OAuth login**: Yes
   - **Enforce HTTPS**: No (dev)
   - **Valid OAuth Redirect URIs**: `http://localhost:8080/auth/facebook/callback`
4. **App settings → Basic**: catat **App ID**. Isi ke
   `lib/screens/facebook_web_login_page.dart` (konstanta `_facebookAppId`)
   atau lewat `--dart-define=FACEBOOK_APP_ID=...`.
   **App Secret** hanya untuk `apps/api/.env` (`FACEBOOK_APP_ID`,
   `FACEBOOK_APP_SECRET`); jangan pernah ditaruh di app.
5. **Mode app**: selama masih *Development*, hanya akun Admin/Developer/Tester
   (**App roles → Roles**) yang bisa login.
6. Kalau nanti app sudah tayang di Play Store dan ingin memakai SDK native
   (login lewat app Facebook, bukan WebView), baru tambahkan platform Android:
   package `com.example.kawantumbuh`, class
   `com.example.kawan_tumbuh.MainActivity`, key hash
   `CamrYZIbwVNpuALaTRuVZ3hE7eg=`.

## 4. Konfigurasi File `.env`

Di `apps/api/.env`, tambahkan:

```env
# Sudah ditambahkan sebelumnya (lihat file .env)
DATABASE_URL=postgresql://kawantumbuh:devpass123@localhost:5432/kawantumbuh_dev
JWT_SECRET=ganti-dengan-random-string-minimal-32-karakter-saat-production
JWT_EXPIRES_IN=7d
PORT=3000
NODE_ENV=development

# --- Konfigurasi OAuth Google ---
GOOGLE_CLIENT_ID=client-google-123.apps.googleusercontent.com  # untuk verifikasi tokeninfo
GOOGLE_SERVER_CLIENT_ID=1234567890-abcdefg.apps.googleusercontent.com  # untuk google_sign_in

# --- Konfigurasi Facebook
FACEBOOK_APP_ID=123456789012
FACEBOOK_APP_SECRET=abcdef1234567890abcdef1234567890
```

## 5. Konfigurasi Platform Mobile

### Android (`android/app/build.gradle.kts`)

Tidak ada perubahan Gradle atau `AndroidManifest.xml`. Login Facebook memakai
`webview_flutter` (sudah jadi dependency), jadi tidak ada meta-data SDK/App ID
yang perlu didaftarkan di manifest.

### App ID

Satu tempat: `lib/screens/facebook_web_login_page.dart` (`_facebookAppId`),
atau override saat build dengan `--dart-define=FACEBOOK_APP_ID=...`.
App ID sama dengan `FACEBOOK_APP_ID` di `apps/api/.env`.

### iOS

Belum dikonfigurasi. Untuk iOS nanti WebView-nya tetap jalan tanpa konfigurasi
tambahan (redirect ke domain Facebook, bukan custom scheme).

## 6. Verifikasi Setelah Setup

Jalankan aplikasi:

```bash
flutter run
```

Coba login/register dengan:
- Email/password biasa
- Tombol "Lanjutkan dengan Google" (harus bisa memulai flow `google_sign_in`)
- Tombol "Lanjutkan dengan Facebook" (harus membuka halaman login Facebook di
  dalam app, lalu kembali ke Home)

Jika token tidak valid, cek:
1. `.env` nilai `GOOGLE_CLIENT_ID` dan `GOOGLE_SERVER_CLIENT_ID` sudah tepat
2. `.env` nilai `FACEBOOK_APP_ID` dan `FACEBOOK_APP_SECRET` sudah tepat
3. Package name Android cocok dengan OAuth client Google
4. SHA-1 fingerprint Android sudah dikonfigurasi di Google Cloud Console

## 7. Troubleshooting

| Masalah | Solusi |
|---------|--------|
| `[16] Account reauth failed` / `GoogleSignInExceptionCode.canceled` | Penyebab sebenarnya ada di logcat: `[8] Unknown error [status=UNREGISTERED_ON_API_CONSOLE]` = Android OAuth client belum terdaftar. Buat client tipe *Android* dengan package `com.example.kawantumbuh` + SHA-1 APK (lihat §2 langkah 4), tunggu ±5–10 menit |
| `LOGIN GOOGLE BELUM DIKONFIGURASI` | Cek `GOOGLE_SERVER_CLIENT_ID` di `.env` dan SHA-1 Android di Google Cloud |
| `Ada masalah saat memverifikasi nama paket` (form Add Platform Android) | Meta mengecek package ke Play Store; app yang masih sideload tidak bisa. Jangan pakai form itu — login Facebook app ini lewat WebView (lihat §3) |
| `Aplikasi tidak aktif` di halaman login Facebook | App masih *Development mode* dan akun FB yang login bukan Admin/Tester. Tambahkan di **App roles → Roles** |
| `URL blocked: This redirect failed because the redirect URI is not whitelisted` | `http://localhost:8080/auth/facebook/callback` belum ada di **Facebook Login → Settings → Valid OAuth Redirect URIs** |
| `Login Facebook gagal: ...` (halaman error di WebView) | Pesan Meta ditampilkan apa adanya; biasanya redirect URI/mode app. Cek §3 langkah 3 |
| `Facebook belum dikonfigurasi` (dari backend) | `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET` di `apps/api/.env` masih kosong, lalu restart backend |
| `LOGIN FACEBOOK BELUM DIKONFIGURASI` | Pesan lama, sudah tidak dipakai |
| `401 Invalid social token` | Cek `.env` `GOOGLE_CLIENT_ID` cocok dengan `aud` dari token Google, atau `FACEBOOK_APP_ID` cocok dengan `app_id` dari debug token |
| `Network error` | Pastikan backend running dan `--dart-define` URL benar untuk HP fisik. HP fisik via USB: `adb reverse tcp:3000 tcp:3000` lalu pakai `http://127.0.0.1:3000/api/v1` |

---
*Dokumen ini dibuat berdasarkan spesifikasi desain auth mobile (2026-12-02).
Untuk pertanyaan atau kendala, hubungi tim pengembangan.*