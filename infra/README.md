# Infra - Docker Compose KAWANTUMBUH

Konfigurasi deployment untuk server (VPS Ubuntu atau laptop). Semua komponen jalan di Docker,
hanya NGINX yang membuka port ke komputer server.

```
internet
   │  80/443
   ▼
nginx (edge network)
   │  /api/v1/*  ──────────────► api :3000 (NestJS)
   │                                  │
   │                                  ├─ backend network ─► db :5432 (PostgreSQL)
   │                                  ├─ backend network ─► ai-dysgraphia :8002
   │                                  ├─ backend network ─► ai-dyslexia :8006
   │                                  ├─ backend network ─► ai-dyscalculia :8004
   │                                  └─ backend network ─► ai-chatbot :8007
   └─ /healthz ─────────────────────► api :3000 /health
```

## Isi folder

| File | Fungsi |
|---|---|
| `docker-compose.yml` | Definisi service, network, volume, healthcheck |
| `.env.example` | Template environment, copy jadi `.env` |
| `nginx/conf.d/default.conf` | Route `/api/v1/*`, rate limit, upload limit |
| `nginx/proxy_params.conf` | Header proxy standar |
| `nginx/certs/` | Tempat `fullchain.pem` + `privkey.pem` untuk HTTPS |
| `postgres/init.sql` | Extension PostgreSQL saat volume pertama kali dibuat |
| `backup.sh` | Backup harian database dan foto |

## Prasyarat

- Docker Engine 24+ dan Docker Compose v2 (`docker compose version`)
- RAM minimal 4 GB (model Whisper di service disleksia, batas 2 GB)
- Build pertama butuh internet karena model Whisper diunduh saat build
- Port 80 dan 443 bebas

## Menjalankan

```bash
cd infra
cp .env.example .env
# isi .env, lihat "Mengisi .env"
docker compose up -d --build
```

Tabel dibuat oleh migrasi saat backend menyala.

## Mengisi .env

`.env` tidak boleh di-commit.

| Variabel | Isi |
|---|---|
| `POSTGRES_PASSWORD` | Wajib. `openssl rand -hex 24` (hex aman dipakai di `DATABASE_URL`) |
| `JWT_SECRET` | Wajib. `openssl rand -hex 32` |
| `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Wajib di `NODE_ENV=production` agar pendaftaran lewat email dan lupa password bisa mengirim kode. `SMTP_PASS` berupa App Password Gmail |
| `GOOGLE_CLIENT_ID`, `GOOGLE_SERVER_CLIENT_ID` | Login Google, sama dengan `apps/api/.env` |
| `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `FACEBOOK_REDIRECT_URI` | Login Facebook |
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODELS`, `GEMINI_API_KEY` | Chatbot |
| `CORS_ORIGINS` | Domain yang boleh mengakses API, jangan `*` di server |
| `HTTP_BIND` | Bawaan `127.0.0.1`: port 80/443 hanya bisa diakses dari komputer server, cukup untuk tunnel. Isi `0.0.0.0` bila diakses langsung dari luar, misalnya VPS dengan HTTPS sendiri atau HP di jaringan yang sama |
| `TUNNEL_TOKEN` | Hanya bila memakai profile `tunnel` |
| `TREATMENT_DAILY_LOCK` | `true`; `false` hanya untuk demo |

`POSTGRES_PASSWORD` hanya dipakai saat volume database pertama kali dibuat.
Mengubahnya di `.env` sesudah itu tidak mengubah password di database.

Cek status dan log:

```bash
docker compose ps
docker compose logs -f api
docker compose logs -f nginx
```

Uji dari host:

```bash
curl http://localhost/nginx-health
curl http://localhost/healthz
curl http://localhost/api/v1/
```

Contoh request auth (setelah route auth tersedia di mobile):

```bash
curl -X POST http://localhost/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"identifier":"user@example.com","password":"rahasia"}'
```

## Peta port

| Service | Port internal | Port host |
|---|---|---|
| nginx | 80, 443 | `HTTP_BIND`:80, `HTTP_BIND`:443 |
| api | 3000 | - (lewat nginx) |
| db | 5432 | - |
| ai-dysgraphia | 8002 | - |
| ai-dyslexia | 8006 | - |
| ai-dyscalculia | 8004 | - |
| ai-chatbot | 8007 | - |
| ai-sentiment (opsional) | 8005 | - |
| minio (opsional) | 9000, 9001 | 127.0.0.1:9000, 127.0.0.1:9001 |
| redis (opsional) | 6379 | - |

## Kesesuaian dengan diagram deployment

Referensi: `Gemini_Generated_Image_j60sfqj60sfqj60s.jpeg` (diagram deployment
KAWANTUMBUH).

| Komponen di diagram | Implementasi di folder ini |
|---|---|
| Mobile App Flutter (thin client) | Di luar compose; mengakses `https://domain/api/v1/*` |
| VPS Ubuntu - Docker Compose | Seluruh stack di `docker-compose.yml` |
| NGINX reverse proxy / API gateway | Service `nginx`, port 80/443, TLS siap diaktifkan |
| TLS, rate limit, upload limit | Blok TLS (komentar), `limit_req`, `client_max_body_size 12m` |
| `/api/v1/auth`, `users`, `children`, `sessions`, `reports` | `location /api/v1/` → `api:3000`; `sessions`/`reports` otomatis ikut begitu modulnya dibuat |
| Opsional `/api/v1/ai/*` (wajib `auth_request`) | Default lewat NestJS; contoh pass-through + `auth_request` tersedia sebagai komentar di `default.conf` |
| Backend NestJS `apps/api:3000` | Service `api` |
| PostgreSQL `:5432` | Service `db`, volume `pg_data` |
| Object storage (volume / MinIO) | Volume `media_data` (default), MinIO via profile `storage` |
| Job queue opsional | Redis via profile `queue` |
| Disgrafia FastAPI `:8002` | Service `ai-dysgraphia` |
| Disleksia FastAPI `:8006` | Service `ai-dyslexia` |
| Diskalkulia FastAPI `:8004` | Service `ai-dyscalculia` |
| Chatbot FastAPI `:8007` | Service `ai-chatbot` |
| Sentimen FastAPI `:8005` (opsional) | Service `ai-sentiment`, profile `ai-sentiment` |
| HTTP/REST internal / gRPC | HTTP/REST internal lewat network `backend`; gRPC belum dipakai |

Dua penyimpangan yang disengaja:

1. **TLS belum aktif** karena sertifikat belum tersedia. Blok HTTPS sudah
   disiapkan; tinggal letakkan `fullchain.pem` + `privkey.pem` lalu aktifkan.
2. **`/api/v1/ai/*` tidak di-proxy langsung** ke FastAPI. Semua lewat NestJS
   agar token, audit, dan hasil analisis tercatat. Pass-through langsung hanya
   boleh diaktifkan bersama `auth_request`.

## Profile opsional

Service opsional tidak ikut `docker compose up` biasa.

```bash
# Sentiment analysis (butuh model hasil save_model.py)
docker compose --profile ai-sentiment up -d --build

# Object storage MinIO
docker compose --profile storage up -d

# Redis / BullMQ untuk inference async
docker compose --profile queue up -d

# Gabungkan beberapa profile
docker compose --profile ai-sentiment --profile queue up -d
```

Aktifkan juga variabelnya di `.env`:

```env
AI_SENTIMENT_URL=http://ai-sentiment:8005
STORAGE_DRIVER=minio
MINIO_ENDPOINT=http://minio:9000
REDIS_URL=redis://redis:6379
```

## Cloudflare Tunnel

Laptop server sudah menjalankan `cloudflared` sebagai service, jadi di sana
profile `tunnel` **tidak dipakai**. Cukup tambahkan public hostname
`api.kawantumbuh.web.id` ke `http://localhost:80` pada tunnel yang sudah ada.

Untuk server yang belum punya `cloudflared`: isi `TUNNEL_TOKEN` di `.env`,
arahkan public hostname di dashboard Cloudflare ke `http://nginx:80`, lalu:

```bash
docker compose --profile tunnel up -d
```

NGINX membaca IP pengunjung dari header `CF-Connecting-IP` bila request datang
dari jaringan Docker. Di Docker Desktop, akses langsung ke port 80 juga datang
dari jaringan itu, jadi header tersebut bisa dipalsukan untuk melewati batas
request. Karena itu biarkan `HTTP_BIND=127.0.0.1` bila server hanya diakses
lewat tunnel.

## Perintah harian

```bash
# rebuild setelah kode berubah
docker compose up -d --build

# restart satu service
docker compose restart api

# masuk shell container
docker compose exec api sh
docker compose exec db psql -U kawantumbuh -d kawantumbuh

# lihat pemakaian resource
docker compose stats

# hentikan tanpa menghapus data
docker compose down

# HAPUS SEMUA DATA (database + media) - hati-hati
docker compose down -v
```

## Backup dan restore

`backup.sh` menyimpan database (`db-*.dump`) dan foto (`media-*.tgz`) ke
`$HOME/kawantumbuh-backups` (ganti dengan `BACKUP_DIR`), lalu menghapus backup
yang umurnya lebih dari 7 hari. Service `db` dan `api` harus sedang menyala.
Folder backup berisi data anak, jadi jangan disalin ke dalam repo.

```bash
./backup.sh
# cron, tiap jam 02.00
0 2 * * * /path/ke/infra/backup.sh
```

Di Windows jalankan lewat Git Bash, dijadwalkan dengan Task Scheduler.

Memulihkan (jalankan di folder `infra`, di Linux atau Git Bash, bukan
PowerShell). Data yang ada sekarang akan ditimpa.

```bash
export MSYS_NO_PATHCONV=1   # hanya berpengaruh di Git Bash
B="$HOME/kawantumbuh-backups"
docker compose stop api
docker compose exec -T db sh -c 'pg_restore --clean --if-exists --no-owner --exit-on-error -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$B/db-TANGGAL.dump"
docker compose run --rm -T --no-deps api tar -C /data -xzf - < "$B/media-TANGGAL.tgz"
docker compose start api
```

## Catatan penting

1. **Skema database** hanya diubah oleh migrasi, dijalankan saat backend menyala.
2. **`JWT_SECRET` dan `POSTGRES_PASSWORD`** wajib diisi; compose menolak jalan
   tanpa keduanya.
3. **HTTPS**: blok TLS di `nginx/conf.d/default.conf` masih dikomentari.
   Letakkan sertifikat di `nginx/certs/`, aktifkan blok tersebut, lalu
   `docker compose exec nginx nginx -t && docker compose restart nginx`.
4. **Upload maksimal 12 MB** dibatasi di NGINX (`client_max_body_size`) dan di
   service disgrafia. Samakan dengan `STORAGE_MAX_UPLOAD_MB`.
5. **Service AI disgrafia** memuat model saat startup, jadi butuh 30-60 detik.
   `start_period` healthcheck sudah disesuaikan.
6. **Service sentiment** membutuhkan `services/ai/sentiment/models/sentiment_model.pkl`.
   Jalankan `python save_model.py` di folder tersebut sebelum mengaktifkan profile.
7. **Service disleksia** mengenali suara dengan Whisper (`WHISPER_MODEL`, bawaan
   `small`). Ganti ke `base` bila terlalu lambat, lalu
   `docker compose up -d --build ai-dyslexia`.
8. **Port database tidak dibuka ke host** demi keamanan. Gunakan
   `docker compose exec db psql ...` atau SSH tunnel bila perlu akses eksternal.

## Troubleshooting

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| `api` restart terus | DB belum siap / `DATABASE_URL` salah | `docker compose logs db`, cek password di `.env` |
| 502 dari nginx | `api` belum healthy | `docker compose ps`, `docker compose logs api` |
| 413 saat upload | file > 12 MB | naikkan `client_max_body_size` dan `STORAGE_MAX_UPLOAD_MB` |
| 429 saat login | rate limit auth 10 req/menit | tunggu, atau sesuaikan `auth_limit` |
| AI disgrafia unhealthy | model gagal dimuat / butuh waktu | `docker compose logs ai-dysgraphia` |
| perubahan `.env` tidak terbaca | container belum dibuat ulang | `docker compose up -d --force-recreate` |
