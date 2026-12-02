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
4. **Konfigurasi Android**:
   - Pilih *Android* sebagai platform
   - **Package name**: `id.ac.kawan.kawantumbuh` (sesuai `android/app/build.gradle`)
   - **Signing-certificate fingerprint**: SHA-1 aplikasi produksi atau debug
     - *Debug*: `keytool -list -v -keystore ~/.android/debug.keystore`
   - Klik **Create**
5. **Ambil **Web Client ID** (penting!)**:
   - Kembali ke *Web application*
   - Catat **Client ID**-nya (bentuk: `1234567890-abcdefg.apps.googleusercontent.com`)
   - Ini yang akan dimasukkan ke `GOOGLE_SERVER_CLIENT_ID` (bukan `GOOGLE_CLIENT_ID` yang untuk verification)

## 3. Mendapatkan **Facebook App ID**

1. Buka **Meta Developer Portal**: https://developers.facebook.com/
2. Buat **New App**
3. **Konfigurasi Platform**:
   - **Add Platform** → *Android*
     - *Package name*: `id.ac.kawan.kawantumbuh`
     - *Class name* (opsional): biarkan kosong
   - **Add Platform** → *iOS* (jika target iOS ada)
   - **Add Platform** → *Web* (opsional)
4. **Ambil **App ID****:
   - Di dashboard app, catat **App ID**-nya (bentuk: `123456789012`)
5. **Ambil **Client Token** (opsional, untuk debugging)**:
   - Di *Tools & Support*, dapatkan token untuk debugging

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

### Android (`android/app/build.gradle`)

```gradle
apply from: file("../../../node_modules/@react-native-community/cli-platform-android/native_modules.gradle"; project: "", degree: 0)
project.ext.react = [
  enableHermes: false,  # atau true sesuai kebutuhan
]
```

### iOS (`ios/Podfile`)

```ruby
# Podfile sudah termodifikasi otomatis saat `pod install`
```

### AndroidManifest.xml (`apps/mobile/kawan_tumbuh/android/app/src/main/AndroidManifest.xml`)

```xml
<!-- Di bagian <application> -->
<meta-data
    android:name="com.google.android.gms.version"
    android:value="@integer/google_play_services_version" />

<!-- Google Sign-In -->
<meta-data
    android:name="com.google.android.gms.auth.api.signing.constraint_algorithm"
    android:value="linear" />

<!-- Facebook Login -->
<meta-property
    fb:app_id="FACEBOOK_APP_ID dari .env"
    android:value="@string/facebook_app_id" />
<meta-property
    fb:admins="@string/facebook_admins"
    android:value="@string/facebook_admins" />
```

Catatan: konfigurasi Facebook di Android membutuhkan `strings.xml` di `res/values/strings.xml`:

```xml
<string name="facebook_app_id">FACEBOOK_APP_ID dari .env</string>
<string name="facebook_admins">YOUR_FACEBOOK_USER_ID</string>
```

### Info.plist (`apps/mobile/kawan_tumbuh/ios/Runner/Info.plist`)

```xml
<!-- Google Sign-In -->
<key>GIDClientID</key>
<string>FACEBOOK_APP_ID dari .env (Google Web Client ID)</string>

<!-- Facebook Login -->
<key>CFBundleURLTypes</key>
<array>
    <dict>
        <key>CFBundleTypeRole</key>
        <string>Editor</string>
    </dict>
</array>
<key>CFBundleURLSchemes</key>
<array>
    <string>fbFACEBOOK_APP_ID dari .env</string>
</array>
```

## 6. Verifikasi Setelah Setup

Jalankan aplikasi:

```bash
flutter run
```

Coba login/register dengan:
- Email/password biasa
- Tombol "Lanjutkan dengan Google" (harus bisa memulai flow `google_sign_in`)
- Tombol "Lanjutkan dengan Facebook" (harus memulai flow `flutter_facebook_auth`)

Jika token tidak valid, cek:
1. `.env` nilai `GOOGLE_CLIENT_ID` dan `GOOGLE_SERVER_CLIENT_ID` sudah tepat
2. `.env` nilai `FACEBOOK_APP_ID` dan `FACEBOOK_APP_SECRET` sudah tepat
3. Package name di Android/iOS sesuai
4. SHA-1 fingerprint Android sudah dikonfigurasi di Google Cloud Console

## 7. Troubleshooting

| Masalah | Solusi |
|---------|--------|
| `LOGIN GOOGLE BELUM DIKONFIGURASI` | Cek `GOOGLE_SERVER_CLIENT_ID` di `.env` dan SHA-1 Android di Google Cloud |
| `LOGIN FACEBOOK BELUM DIKONFIGURASI` | Cek `FACEBOOK_APP_ID` dan `FACEBOOK_APP_SECRET` di `.env`, serta konfigurasi platform di Meta Developer |
| `401 Invalid social token` | Cek `.env` `GOOGLE_CLIENT_ID` cocok dengan `aud` dari token Google, atau `FACEBOOK_APP_ID` cocok dengan `app_id` dari debug token |
| `Network error` | Pastikan backend running dan `--dart-define` URL benar untuk HP fisik |

---
*Dokumen ini dibuat berdasarkan spesifikasi desain auth mobile (2026-12-02).
Untuk pertanyaan atau kendala, hubungi tim pengembangan.*