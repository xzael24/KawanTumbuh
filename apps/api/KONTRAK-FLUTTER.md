# Kontrak API KawanTumbuh untuk tim Flutter

Dasar URL: `/api/v1`. JSON camelCase. Semua endpoint butuh `Authorization: Bearer <accessToken>` kecuali yang ditandai **publik**. Tanggal ISO 8601 UTC, tanggal lahir `YYYY-MM-DD`.

**Asal contoh:** respons skrining, laporan, treatment, artikel, dan chat dibuat dari kode service dengan data tiruan; contoh auth, akun, dan anak disusun dari kode. Bentuk respons `/health`, register, login, tambah anak, `GET /users/me`, `GET /children`, mulai skrining, dan kuesioner sudah dicocokkan dengan server yang berjalan; yang lain belum direkam dari server. Nilai dan id hanya contoh. Daftar yang panjang dipersingkat menjadi 2 butir pertama.

## Timeout

- **90 detik** untuk request yang menunggu AI: `dyscalculia`, `dyslexia`, `dysgraphia`, `retry`, dan `POST /ai/chat`.
- Sisanya cukup 30 detik.

## Urutan panggilan

1. `POST /auth/register` atau `/auth/login` atau `/auth/social`
2. `GET /users/me` → ikuti `nextStep`: `add_child`, `screening`, atau `home`
3. `POST /children` (bila `add_child`)
4. `POST /children/:childId/screenings`
5. `POST /screenings/:id/dyscalculia`
6. `POST /screenings/:id/dyslexia` untuk `textNo` 1, lalu 2
7. `POST /screenings/:id/dysgraphia`
8. `GET /questionnaire/items`
9. `POST /screenings/:id/complete` → laporan
10. `GET /children/:childId/treatments` → program dan sesi

Sesi skrining hangus setelah 60 menit. Modul harus berurutan seperti di atas.

## Format error

Baca jenisnya dari `code` dan teksnya dari `message`.

```json
{ "statusCode": 422, "code": "AUDIO_TOO_SHORT", "message": "Rekaman terlalu pendek, minimal 5 detik", "details": null, "requestId": "0f8c2a1e", "timestamp": "2026-12-29T10:00:00.000Z", "path": "/api/v1/screenings/…/dyslexia" }
```

| Status | code | Yang dilakukan Flutter |
| --- | --- | --- |
| 400 | VALIDATION_ERROR | Tampilkan `message` (`details` berisi daftar pesan) |
| 400 | CONSENT_REQUIRED | Minta persetujuan orang tua |
| 400 | WRONG_PASSWORD, GOOGLE_CONFIRM_FAILED, WRONG_PIN | Tampilkan `message`; sesi login tetap berlaku |
| 400 | OTP_INVALID, OTP_EXPIRED, RESET_CODE_INVALID, RESET_CODE_EXPIRED | Minta kode lagi |
| 401 | UNAUTHORIZED | Coba `/auth/refresh` |
| 401 | REFRESH_INVALID | Ke halaman masuk |
| 401 | INVALID_CREDENTIALS | Tampilkan `message` |
| 404 | NOT_FOUND, ARTICLE_NOT_FOUND, WORKSHEET_NOT_FOUND | Tampilkan `message` |
| 409 | EMAIL_TAKEN, USERNAME_TAKEN | Tampilkan di form |
| 409 | SCREENING_REQUIRED | Buka Ikhtisar Asesmen |
| 409 | TREATMENT_LOCKED | `details`: `{ reason: previous_incomplete \| next_day, availableAt }` |
| 409 | SESSION_IN_PROGRESS | `details.sessionId`: selesaikan atau batalkan dulu |
| 409 | MODULE_PROCESSING | Tunggu sebentar lalu kirim ulang |
| 409 | MODULE_OUT_OF_ORDER, CONFLICT | Ambil ulang `GET /screenings/:id` |
| 410 | SESSION_EXPIRED | Mulai skrining baru |
| 413 | IMAGE_TOO_LARGE, AUDIO_TOO_LARGE, PAYLOAD_TOO_LARGE | Perkecil file |
| 415 | IMAGE_FORMAT, AUDIO_FORMAT, UNSUPPORTED_MEDIA | JPG/PNG untuk foto, WAV untuk rekaman |
| 422 | AUDIO_TOO_SHORT, AUDIO_TOO_LONG, AUDIO_UNREADABLE, AUDIO_NO_VOICE | Rekam ulang |
| 422 | IMAGE_TOO_DARK, IMAGE_BLURRY, HANDWRITING_NOT_DETECTED | Foto ulang |
| 422 | IMAGE_REQUIRED | Unggah foto dulu |
| 422 | CHILD_OUT_OF_RANGE, CHILD_PROFILE_INCOMPLETE | Tampilkan `message` |
| 422 | TRIALS_INSUFFICIENT, MODULES_INCOMPLETE, QUESTIONNAIRE_INCOMPLETE | Lengkapi dulu |
| 422 | EVALUATION_LOCKED | Selesaikan semua treatment |
| 429 | PIN_LOCKED | `details.lockedUntil` |
| 429 | OTP_LOCKED, RESET_CODE_LOCKED, RATE_LIMITED | Tunggu atau minta kode baru |
| 503 | AI_UNAVAILABLE | Tawarkan coba lagi (`retry`) |
| 500 | INTERNAL_ERROR | Tampilkan pesan umum, catat `requestId` |

429 dari batas laju NGINX tidak selalu memakai format di atas.

## Auth

| Endpoint | Request | Respons |
| --- | --- | --- |
| `POST /auth/register` (publik) | `{ "username": "ibu_bima", "email": "ibu@contoh.com", "password": "rahasia123", "termsAccepted": true }` | 201 sesi |
| `POST /auth/login` (publik) | `{ "email": "ibu@contoh.com", "password": "rahasia123" }` | 200 sesi |
| `POST /auth/social` (publik) | `{ "provider": "google", "idToken": "eyJ…" }` (Facebook boleh `code`) | 200 sesi |
| `POST /auth/refresh` (publik) | `{ "refreshToken": "…" }` | 200 sesi baru |
| `POST /auth/logout` | `{ "refreshToken": "…" }` | 200 `{ "success": true, "message": "Berhasil logout" }` |
| `POST /auth/logout-all` | — | 200 `{ "success": true, "revokedSessions": 2 }` |
| `GET /auth/me` | — | 200 user |
| `GET /auth/sessions` | — | 200 `[{ "id", "userAgent", "createdAt", "expiresAt", "revokedAt" }]` |
| `DELETE /auth/sessions/:id` | — | 200 `{ "success": true }` |
| `GET /auth/social` | — | 200 `[{ "id", "provider", "providerUserId", "createdAt" }]` |
| `DELETE /auth/social/:id` | — | 204 |
| `POST /auth/forgot-password` (publik) | `{ "email": "ibu@contoh.com" }` | 200 `{ "success": true, "message": "Jika email terdaftar, kode reset password sudah dibuat dan dikirim." }` |
| `POST /auth/verify-reset-code` (publik) | `{ "email": "…", "code": "123456" }` | 200 `{ "valid": true, "expiresAt": "…" }` |
| `POST /auth/reset-password` (publik) | `{ "email": "…", "code": "123456", "newPassword": "rahasiaBaru1" }` | 200 `{ "success": true, "message": "Password berhasil direset. Silakan login dengan password baru." }` |
| `POST /auth/send-otp` (publik) | `{ "email": "…" }` | 200 `{ "success": true, "message": "Jika email terdaftar, kode OTP sudah dikirim." }` |
| `POST /auth/verify-otp` (publik) | `{ "email": "…", "code": "123456" }` | 200 `{ "success": true, "message": "Login berhasil", "session": sesi }` |

Sesi:

```json
{ "user": { "id": "7a1…", "username": "ibu_bima", "email": "ibu@contoh.com", "termsAcceptedAt": "2026-12-29T03:00:00.000Z", "createdAt": "2026-12-29T03:00:00.000Z", "updatedAt": "2026-12-29T03:00:00.000Z" }, "tokenType": "Bearer", "accessToken": "eyJ…", "refreshToken": "…", "expiresIn": 3600 }
```

## Akun

`GET /users/me` → 200

```json
{ "id": "7a1…", "username": "ibu_bima", "email": "ibu@contoh.com", "createdAt": "2026-12-29T03:00:00.000Z", "activeChildId": "3c9…", "nextStep": "screening", "googleLinked": false, "children": [ { "id": "3c9…", "name": "Bima", "level": 2, "avatarKey": "avatar_boy", "hasPin": true } ] }
```

| Endpoint | Request | Respons |
| --- | --- | --- |
| `PATCH /users/me` | `{ "username": "bunda_bima" }` | 200 user |
| `PATCH /users/me/password` | `{ "currentPassword": "rahasia123", "newPassword": "rahasiaBaru1" }` | 200 `{ "success": true }` |
| `PUT /users/me/active-child` | `{ "childId": "3c9…" }` | 200 `{ "activeChildId": "3c9…" }` |
| `DELETE /users/me` | `{ "password": "rahasia123" }` **atau** `{ "googleIdToken": "eyJ…" }` | 204 |

## Anak dan PIN

`POST /children`

```json
{ "name": "Bima", "gender": "male", "dateOfBirth": "2018-03-10", "parentPin": "1234", "avatarKey": "avatar_boy" }
```

→ 201 (bentuk yang sama untuk `GET /children/:id` dan `PATCH /children/:id`)

```json
{ "id": "3c9…", "name": "Bima", "gender": "male", "dateOfBirth": "2018-03-10", "ageYears": 8, "ageMonths": 105, "level": 2, "avatarKey": "avatar_boy", "hasPin": true, "hasCompletedScreening": false }
```

| Endpoint | Request | Respons |
| --- | --- | --- |
| `GET /children` | — | 200 `{ "items": [anak], "total": 1 }` |
| `PATCH /children/:id` | `{ "name": "Bima Putra" }` | 200 anak |
| `DELETE /children/:id` | — | 204 |
| `PUT /children/:id/pin` | `{ "newPin": "5678", "currentPin": "1234" }` | 204 |
| `POST /children/:id/pin/verify` | `{ "pin": "1234" }` | 204 |
| `POST /children/:id/pin/reset` | `{ "newPin": "5678", "password": "rahasia123" }` atau `googleIdToken` | 204 |

`avatarKey`: `avatar_boy` atau `avatar_girl`.

## Skrining

`POST /children/:childId/screenings`

```json
{ "consent": true, "clientRequestId": "8b0f2c1a-5d3e-4a7b-9c11-2f6a0e4d9b12" }
```

Kirim `"kind": "evaluation"` hanya untuk skrining evaluasi. → 201:

```json
{
  "id": "2cc727c4-45b3-404f-a0c5-44f91048d4f0",
  "status": "in_progress",
  "kind": "initial",
  "level": 2,
  "childAgeMonths": 107,
  "consentAt": "2026-12-29T16:20:36.455Z",
  "expiresAt": "2026-12-29T17:20:36.455Z",
  "completedAt": null,
  "nextModule": "dyscalculia",
  "modules": [
    {
      "type": "dyscalculia",
      "status": "pending",
      "testScore": null
    },
    {
      "type": "dyslexia",
      "status": "pending",
      "testScore": null
    },
    {
      "type": "dysgraphia",
      "status": "pending",
      "testScore": null
    }
  ],
  "stimulus": {
    "dyscalculia": {
      "timeLimitMs": 10000,
      "trials": [
        {
          "trialNo": 1,
          "type": "hitung",
          "dotCount": 8,
          "text": null,
          "options": [
            8,
            6
          ]
        },
        {
          "trialNo": 2,
          "type": "hitung",
          "dotCount": 4,
          "text": null,
          "options": [
            5,
            3
          ]
        }
      ]
    },
    "dyslexia": {
      "texts": [
        {
          "textNo": 1,
          "text": "Adik bermain bola bersama teman di lapangan. Setelah lelah mereka duduk dan minum air kelapa muda."
        },
        {
          "textNo": 2,
          "text": "Kucing kecil itu tidur di bawah meja. Saat hujan turun ia bangun dan mencari tempat hangat."
        }
      ],
      "minDurationMs": 5000,
      "maxDurationMs": 60000
    },
    "dysgraphia": {
      "copyText": "Petani menanam padi di sawah ketika musim hujan datang",
      "maxImageMb": 8
    }
  }
}
```

`GET /screenings/:id` → 200 bentuk yang sama, contoh setelah ketiga modul selesai:

```json
{
  "id": "2cc727c4-45b3-404f-a0c5-44f91048d4f0",
  "status": "in_progress",
  "kind": "initial",
  "level": 2,
  "childAgeMonths": 107,
  "consentAt": "2026-12-29T16:20:36.455Z",
  "expiresAt": "2026-12-29T17:20:36.455Z",
  "completedAt": null,
  "nextModule": null,
  "modules": [
    {
      "type": "dyscalculia",
      "status": "scored",
      "testScore": 50
    },
    {
      "type": "dyslexia",
      "status": "scored",
      "testScore": 35
    },
    {
      "type": "dysgraphia",
      "status": "scored",
      "testScore": 31.25
    }
  ],
  "stimulus": {
    "dyscalculia": {
      "timeLimitMs": 10000,
      "trials": [
        {
          "trialNo": 1,
          "type": "hitung",
          "dotCount": 8,
          "text": null,
          "options": [
            8,
            6
          ]
        },
        {
          "trialNo": 2,
          "type": "hitung",
          "dotCount": 4,
          "text": null,
          "options": [
            5,
            3
          ]
        }
      ]
    },
    "dyslexia": {
      "texts": [
        {
          "textNo": 1,
          "text": "Adik bermain bola bersama teman di lapangan. Setelah lelah mereka duduk dan minum air kelapa muda."
        },
        {
          "textNo": 2,
          "text": "Kucing kecil itu tidur di bawah meja. Saat hujan turun ia bangun dan mencari tempat hangat."
        }
      ],
      "minDurationMs": 5000,
      "maxDurationMs": 60000
    },
    "dysgraphia": {
      "copyText": "Petani menanam padi di sawah ketika musim hujan datang",
      "maxImageMb": 8
    }
  }
}
```

`POST /screenings/:id/cancel` → 200 `{ "success": true }`

`POST /screenings/:id/dyscalculia` — kirim 10 trial (dua ditampilkan):

```json
{
  "trials": [
    {
      "trialNo": 1,
      "answer": 1,
      "rtMs": 1500,
      "timedOut": false
    },
    {
      "trialNo": 2,
      "answer": 1,
      "rtMs": 1500,
      "timedOut": false
    }
  ]
}
```

→ 200:

```json
{
  "type": "dyscalculia",
  "status": "scored",
  "testScore": 50,
  "questionnaireScore": null,
  "finalScore": null,
  "riskStatus": null,
  "label": null,
  "triggeredCount": 5,
  "indicatorTotal": 10,
  "confidence": null,
  "indications": [],
  "metrics": {
    "jumlahBenar": 6,
    "akurasiPersen": 60,
    "bermasalahHitung": 3,
    "bermasalahOperasi": 2,
    "rataRataRtMs": 2625,
    "slopeMs": 575,
    "subitizingSlopeMs": 1100,
    "countingSlopeMs": 900
  },
  "notes": [],
  "engineVersion": "dyscalculia-uji",
  "nextModule": "dyslexia"
}
```

`POST /screenings/:id/dyslexia` — multipart: `audio` (WAV, 5–60 detik, maks 5 MB), `textNo`, `durationMs` (opsional).

Teks 1 → 200:

```json
{
  "textNo": 1,
  "status": "processing",
  "nextTextNo": 2
}
```

Teks 2 → 200:

```json
{
  "type": "dyslexia",
  "status": "scored",
  "testScore": 35,
  "questionnaireScore": null,
  "finalScore": null,
  "riskStatus": null,
  "label": null,
  "triggeredCount": 1,
  "indicatorTotal": 5,
  "confidence": null,
  "indications": [
    "Kecepatan baca benar rendah (CWPM 19.5 < 25)"
  ],
  "metrics": {
    "wer": 18.8,
    "cer": 5,
    "cwpm": 19.5,
    "pauseRatio": 25,
    "hesitationCount": 2,
    "durasiBacaDetik": 40,
    "bacaDieja": false
  },
  "notes": [],
  "engineVersion": "dyslexia-2026-12-25+whisper-small-int8",
  "nextModule": "dysgraphia"
}
```

Bila rekaman perlu diulang → 200 `{ "textNo": 1, "status": "needs_retry" }`.

`POST /screenings/:id/dysgraphia` — multipart: `image` (JPG/PNG, maks 8 MB). → 200:

```json
{
  "type": "dysgraphia",
  "status": "scored",
  "testScore": 31.25,
  "questionnaireScore": null,
  "finalScore": null,
  "riskStatus": null,
  "label": null,
  "triggeredCount": null,
  "indicatorTotal": null,
  "confidence": 68.75,
  "indications": [
    "Model menilai kemungkinan tanda kesulitan menulis sebesar 31%"
  ],
  "metrics": {
    "lineCount": 1,
    "skewDegrees": 1.2
  },
  "notes": [],
  "engineVersion": "dysgraphia-rf",
  "mediaId": "cd56c256-9e9a-4142-8635-65842e308ddd",
  "nextModule": null
}
```

`POST /screenings/:id/modules/:type/retry` — tanpa isi; `type`: `dyscalculia`, `dyslexia`, `dysgraphia`. → 200 hasil modul. Dipakai setelah 503, tanpa mengulang tes.

## Kuesioner dan laporan

`GET /questionnaire/items` → 200

```json
{
  "version": 1,
  "items": [
    {
      "itemNo": 1,
      "type": "dyslexia",
      "text": "Apakah anak tampak kesulitan memahami apa yang dibicarakan orang lain kepadanya?"
    },
    {
      "itemNo": 2,
      "type": "dyslexia",
      "text": "Apakah anak kesulitan menyusun kata-kata dengan teratur saat berbicara atau menulis?"
    }
  ],
  "total": 26
}
```

`POST /screenings/:id/complete` — semua `itemNo` wajib dijawab:

```json
{
  "answers": [
    {
      "itemNo": 1,
      "answer": true
    },
    {
      "itemNo": 2,
      "answer": true
    },
    {
      "itemNo": 3,
      "answer": true
    }
  ]
}
```

→ 200 laporan. `GET /screenings/:id/report` membalas bentuk yang sama:

```json
{
  "sessionId": "2cc727c4-45b3-404f-a0c5-44f91048d4f0",
  "completedAt": "2026-12-29T16:20:36.507Z",
  "ruleVersion": "score-2026-12-29",
  "child": {
    "name": "Bima",
    "ageYears": 8,
    "level": 2
  },
  "results": [
    {
      "type": "dyslexia",
      "title": "Disleksia",
      "testScore": 35,
      "questionnaireScore": 23.08,
      "finalScore": 31,
      "riskStatus": "RISIKO_RENDAH",
      "label": "Potensi Rendah",
      "triggeredCount": 1,
      "indicatorTotal": 5,
      "confidence": null,
      "indications": [
        "Kecepatan baca benar rendah (CWPM 19.5 < 25)"
      ],
      "metrics": {
        "wer": 18.8,
        "cer": 5,
        "cwpm": 19.5,
        "pauseRatio": 25,
        "hesitationCount": 2,
        "durasiBacaDetik": 40,
        "bacaDieja": false
      },
      "notes": [],
      "recommendation": "Kemampuan membaca anak belum menunjukkan banyak tanda risiko. Teruskan kebiasaan membaca bersama setiap hari dan ulangi skrining sekitar 3 bulan lagi."
    },
    {
      "type": "dyscalculia",
      "title": "Diskalkulia",
      "testScore": 50,
      "questionnaireScore": 66.67,
      "finalScore": 55,
      "riskStatus": "RISIKO_RENDAH",
      "label": "Potensi Rendah",
      "triggeredCount": 5,
      "indicatorTotal": 10,
      "confidence": null,
      "indications": [],
      "metrics": {
        "jumlahBenar": 6,
        "akurasiPersen": 60,
        "bermasalahHitung": 3,
        "bermasalahOperasi": 2,
        "rataRataRtMs": 2625,
        "slopeMs": 575,
        "subitizingSlopeMs": 1100,
        "countingSlopeMs": 900
      },
      "notes": [],
      "recommendation": "Kemampuan berhitung anak belum menunjukkan banyak tanda risiko. Teruskan permainan menghitung benda sehari-hari dan ulangi skrining sekitar 3 bulan lagi."
    },
    {
      "type": "dysgraphia",
      "title": "Disgrafia",
      "testScore": 31.25,
      "questionnaireScore": 28.57,
      "finalScore": 30,
      "riskStatus": "RISIKO_RENDAH",
      "label": "Potensi Rendah",
      "triggeredCount": null,
      "indicatorTotal": null,
      "confidence": 68.75,
      "indications": [
        "Model menilai kemungkinan tanda kesulitan menulis sebesar 31%"
      ],
      "metrics": {
        "lineCount": 1,
        "skewDegrees": 1.2
      },
      "notes": [],
      "recommendation": "Tulisan anak belum menunjukkan banyak tanda risiko. Teruskan kegiatan menulis dan menggambar, lalu ulangi skrining sekitar 3 bulan lagi.",
      "mediaId": "cd56c256-9e9a-4142-8635-65842e308ddd"
    }
  ],
  "questionnaire": {
    "yesCount": 9,
    "total": 26,
    "byModule": {
      "dyscalculia": {
        "yes": 4,
        "total": 6
      },
      "dyslexia": {
        "yes": 3,
        "total": 13
      },
      "dysgraphia": {
        "yes": 2,
        "total": 7
      }
    }
  },
  "comparison": null,
  "disclaimer": "Hasil ini adalah skrining awal, bukan diagnosis klinis."
}
```

Pada skrining evaluasi, `comparison` berisi `[{ "type", "beforeScore", "beforeLabel", "afterScore", "afterLabel" }]`.

`GET /children/:childId/screenings?status=&type=&page=&limit=` → 200

```json
{
  "total": 1,
  "items": [
    {
      "id": "2cc727c4-45b3-404f-a0c5-44f91048d4f0",
      "kind": "initial",
      "status": "completed",
      "level": 2,
      "childAgeMonths": 107,
      "startedAt": "2026-12-29T16:20:36.455Z",
      "completedAt": "2026-12-29T16:20:36.507Z",
      "results": [
        {
          "type": "dyslexia",
          "title": "Disleksia",
          "testScore": 35,
          "finalScore": 31,
          "label": "Potensi Rendah"
        },
        {
          "type": "dyscalculia",
          "title": "Diskalkulia",
          "testScore": 50,
          "finalScore": 55,
          "label": "Potensi Rendah"
        },
        {
          "type": "dysgraphia",
          "title": "Disgrafia",
          "testScore": 31.25,
          "finalScore": 30,
          "label": "Potensi Rendah"
        }
      ]
    }
  ]
}
```

`GET /children/:childId/progress?type=dyslexia` → 200

```json
{
  "type": "dyslexia",
  "points": [
    {
      "date": "2026-12-29T16:20:36.507Z",
      "label": "Potensi Rendah",
      "score": 31
    }
  ]
}
```

`GET /media/:id` → isi file foto (`image/jpeg`), hanya pemilik. Butuh header Bearer, jadi tidak bisa dipakai langsung sebagai URL gambar tanpa header.

## Treatment

Semua membalas 409 `SCREENING_REQUIRED` sebelum ada skrining selesai.

`GET /children/:childId/treatments` → 200. Tampilkan `programs` sesuai urutan yang diterima.

```json
{
  "hasScreening": true,
  "programs": [
    {
      "type": "dyscalculia",
      "title": "Diskalkulia",
      "completed": 0,
      "total": 7,
      "percent": 0,
      "status": "not_started",
      "isPriority": false,
      "label": "Potensi Rendah",
      "finalScore": 55,
      "recommendation": "Kemampuan berhitung anak belum menunjukkan banyak tanda risiko. Teruskan permainan menghitung benda sehari-hari dan ulangi skrining sekitar 3 bulan lagi."
    },
    {
      "type": "dyslexia",
      "title": "Disleksia",
      "completed": 1,
      "total": 7,
      "percent": 14,
      "status": "in_progress",
      "isPriority": false,
      "label": "Potensi Rendah",
      "finalScore": 31,
      "recommendation": "Kemampuan membaca anak belum menunjukkan banyak tanda risiko. Teruskan kebiasaan membaca bersama setiap hari dan ulangi skrining sekitar 3 bulan lagi."
    },
    {
      "type": "dysgraphia",
      "title": "Disgrafia",
      "completed": 1,
      "total": 7,
      "percent": 14,
      "status": "in_progress",
      "isPriority": false,
      "label": "Potensi Rendah",
      "finalScore": 30,
      "recommendation": "Tulisan anak belum menunjukkan banyak tanda risiko. Teruskan kegiatan menulis dan menggambar, lalu ulangi skrining sekitar 3 bulan lagi."
    }
  ],
  "lastActivity": {
    "type": "dyslexia",
    "title": "Disleksia",
    "sessionOrder": 1,
    "sessionTitle": "Huruf membingungkan (b/d, p/q)",
    "completedAt": "2027-01-05T03:00:00.000Z",
    "score": 80,
    "stars": 3,
    "completed": 1,
    "total": 7,
    "percent": 14
  },
  "overall": {
    "completed": 2,
    "total": 21,
    "percent": 10
  }
}
```

Sebelum anak mengerjakan sesi apa pun, `lastActivity` bernilai `null`.

`GET /children/:childId/treatments/:type` → 200

```json
{
  "program": {
    "type": "dyslexia",
    "title": "Disleksia",
    "level": 2,
    "completed": 1,
    "total": 7,
    "percent": 14,
    "status": "in_progress"
  },
  "sessions": [
    {
      "order": 1,
      "title": "Huruf membingungkan (b/d, p/q)",
      "questionCount": 5,
      "status": "completed",
      "stars": 3,
      "availableAt": null
    },
    {
      "order": 2,
      "title": "Pecah suku kata atau fonem",
      "questionCount": 5,
      "status": "locked",
      "stars": null,
      "availableAt": "2027-01-05T17:00:00.000Z"
    }
  ],
  "evaluationAvailable": false
}
```

`GET /children/:childId/treatments/:type/sessions/:order?package=` → 200. Bank soal treatment masih kosong:

```json
{
  "order": 1,
  "level": 2,
  "title": "Huruf membingungkan (b/d, p/q)",
  "package": null,
  "hasWorksheet": false,
  "questions": []
}
```

Bentuk satu soal setelah bank diisi:

```json
{ "no": 1, "type": "OPS", "display": "pilihan", "promptText": "Ada berapa apel semuanya?", "promptAudio": null, "promptImage": null, "options": ["4", "5", "6"], "answer": "5", "timeLimitSec": null, "hint": null, "config": { "reading": null, "visual": { "icon": "apel", "groups": [2, 3] } } }
```

`GET /children/:childId/treatments/dysgraphia/sessions/:order/worksheet` → 200 PDF (butuh header Bearer), atau 404 `WORKSHEET_NOT_FOUND`.

`POST /children/:childId/treatments/:type/sessions/:order/complete` (disleksia, diskalkulia):

```json
{ "package": null, "startedAt": "2027-01-05T02:55:00.000Z", "durationSec": 300, "correct": 4, "total": 5 }
```

→ 201:

```json
{
  "attempt": {
    "id": "d056f983-f718-48ff-9f5e-201ae07a4ef0",
    "sessionOrder": 1,
    "package": null,
    "startedAt": "2027-01-05T02:55:00.000Z",
    "completedAt": "2027-01-05T03:00:00.000Z",
    "durationSec": 300,
    "correct": 4,
    "total": 5,
    "score": 80,
    "stars": 3
  },
  "program": {
    "type": "dyslexia",
    "completed": 1,
    "total": 7,
    "percent": 14,
    "status": "in_progress"
  },
  "needsRepeat": false,
  "mediaId": null
}
```

Disgrafia memakai multipart: `image`, `startedAt`, `durationSec`, `package` (opsional). → 201:

```json
{
  "attempt": {
    "id": "66a387bd-8fa4-4bc7-b8a2-e4a15a6047a6",
    "sessionOrder": 1,
    "package": null,
    "startedAt": "2027-01-05T02:55:00.000Z",
    "completedAt": "2027-01-05T03:00:00.000Z",
    "durationSec": 300,
    "correct": null,
    "total": null,
    "score": null,
    "stars": null
  },
  "program": {
    "type": "dysgraphia",
    "completed": 1,
    "total": 7,
    "percent": 14,
    "status": "in_progress"
  },
  "needsRepeat": false,
  "mediaId": "4e0199e8-39d2-42be-9129-221838419948"
}
```

Kiriman ulang karena jaringan harus memakai `startedAt` yang sama.

`GET /children/:childId/treatments/:type/history` → 200

```json
{
  "items": [
    {
      "type": "dyslexia",
      "title": "Disleksia",
      "sessionOrder": 1,
      "sessionTitle": "Huruf membingungkan (b/d, p/q)",
      "completedAt": "2027-01-05T03:00:00.000Z",
      "durationSec": 300,
      "correct": 4,
      "total": 5,
      "score": 80,
      "stars": 3,
      "mediaId": null
    }
  ],
  "total": 1
}
```

`GET /children/:childId/treatment-history?page=&limit=` → 200

```json
{
  "items": [
    {
      "type": "dyslexia",
      "title": "Disleksia",
      "sessionOrder": 1,
      "sessionTitle": "Huruf membingungkan (b/d, p/q)",
      "completedAt": "2027-01-05T03:00:00.000Z",
      "durationSec": 300,
      "correct": 4,
      "total": 5,
      "score": 80,
      "stars": 3,
      "mediaId": null
    },
    {
      "type": "dysgraphia",
      "title": "Disgrafia",
      "sessionOrder": 1,
      "sessionTitle": "Pola gelombang, bentuk",
      "completedAt": "2027-01-05T03:00:00.000Z",
      "durationSec": 300,
      "correct": null,
      "total": null,
      "score": null,
      "stars": null,
      "mediaId": "4e0199e8-39d2-42be-9129-221838419948"
    }
  ],
  "total": 2
}
```

## Artikel

`GET /articles?category=&q=&page=&limit=` → 200. `category`: `semua`, `pola_asuh`, `disleksia`, `disgrafia`, atau `diskalkulia`.

```json
{
  "items": [
    {
      "id": "a-3",
      "slug": "mengenal-disgrafia",
      "title": "Mengenal Disgrafia",
      "category": "disgrafia",
      "publishedAt": "2026-11-11T17:00:00.000Z",
      "imageUrl": null,
      "summary": "Disgrafia adalah gangguan neurologis yang memengaruhi kemampuan menulis, termasuk ejaan, tata letak, dan kecepatan menulis.",
      "wikipediaTitle": "Disgrafia"
    },
    {
      "id": "a-6",
      "slug": "mengenal-diskalkulia",
      "title": "Mengenal Diskalkulia",
      "category": "diskalkulia",
      "publishedAt": "2026-11-11T17:00:00.000Z",
      "imageUrl": null,
      "summary": "Diskalkulia adalah kesulitan belajar yang memengaruhi kemampuan memahami angka dan operasi matematika.",
      "wikipediaTitle": "Diskalkulia"
    }
  ],
  "total": 12
}
```

`GET /articles/:slug` → 200

```json
{
  "id": "a-0",
  "slug": "mengenal-disleksia",
  "title": "Mengenal Disleksia",
  "category": "disleksia",
  "publishedAt": "2026-11-11T17:00:00.000Z",
  "imageUrl": null,
  "summary": "Disleksia adalah gangguan belajar yang memengaruhi kemampuan membaca, mengeja, dan menulis meskipun kecerdasan anak normal.",
  "wikipediaTitle": "Disleksia",
  "intro": "Disleksia adalah gangguan belajar yang memengaruhi kemampuan membaca, mengeja, dan menulis meskipun kecerdasan anak normal.",
  "tips": [],
  "body": null,
  "references": []
}
```

## Chatbot

`POST /ai/chat`

```json
{ "message": "Apa itu disleksia?", "session_id": "chat-1735460000" }
```

→ 200

```json
{ "reply": "Disleksia adalah …", "session_id": "chat-1735460000", "sources": ["disleksia.md"], "mode": "rag+gemini" }
```

`message` maks 2000 karakter, `session_id` maks 100. Konteks anak diisi server; `user_context` dari aplikasi diabaikan.

`DELETE /ai/session/:sessionId` → 204, dipanggil saat chatbot ditutup.

`GET /health` (publik, **tanpa** prefix `/api/v1`) → 200 `{ "status": "ok", "db": "up" }`.

`POST /ai/dysgraphia` versi lama masih ada dan akan dihapus setelah aplikasi memakai endpoint skrining.

## Yang berubah dari versi lama

1. `GET /children` mengembalikan `{ items, total }`, bukan daftar langsung.
2. `photo` diganti `avatarKey`; `parentPin` tidak ada lagi di respons. Verifikasi PIN lewat `POST /children/:id/pin/verify`.
3. `DELETE /users/me` butuh `password` atau `googleIdToken`.
4. Semua error memakai `code` dan `message`.
5. `PATCH /users/me` hanya mengubah username; ganti password lewat `/users/me/password`.
6. `GET /users` dan `GET /users/:id` sudah dihapus.
7. `POST /auth/social` hanya menerima `provider`, `idToken`, `code`; email diambil dari token.
8. `POST /auth/forgot-password` tidak lagi mengembalikan kode.
9. Kuesioner diambil dari `GET /questionnaire/items`, jangan ditulis tetap di aplikasi.
10. Timeout chatbot di `chatbot_service.dart` masih 30 detik; naikkan ke 90 detik.
