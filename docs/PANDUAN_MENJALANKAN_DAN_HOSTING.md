# Panduan Lengkap Menjalankan Aplikasi, Pengujian TDD, dan Hosting Produksi
**Proyek**: E-Commerce B2B & B2C PT Rapha Tradindo Utama (v2.0)  
**Arsitektur**: Modular Monolith Berkecepatan Tinggi & Hemat Memori (~570 MB Total RAM Server)

---

## 1. Prasyarat Lingkungan (Prerequisites)

Aplikasi ini menggunakan tumpukan teknologi versi terbaru:
- **Node.js**: `v26.13.0` (tercatat pada file `.nvmrc`)
- **NPM**: `v11.20.0+`
- **Docker & Docker Compose** *(Opsional saat development lokal, karena aplikasi sudah memiliki In-Memory Redis & Repository Fallback otomatis; wajib saat deployment produksi)*

Jika menggunakan **nvm-windows** di PowerShell:
```powershell
# Opsi 1 (Terminal Administrator):
nvm use 26.13.0

# Opsi 2 (Tanpa Administrator / langsung di sesi PowerShell aktif):
$env:PATH = "C:\ProgramData\nvm\v26.13.0;$env:PATH"
node -v   # Pastikan menampilkan v26.13.0
```

---

## 2. Cara Menjalankan Aplikasi di Komputer Lokal (Development)

### Langkah 1: Instalasi Dependensi & Konfigurasi `.env`
```bash
# 1. Install seluruh paket
npm install

# 2. Pastikan file .env sudah tersedia (salin dari .env.example jika belum ada)
cp .env.example .env
```

### Langkah 2: Menjalankan Server Backend & Frontend (Cukup 1 Command!)
Untuk kemudahan demo/prototipe, **Vite 8** telah diintegrasikan langsung dengan **Fastify Modular Monolith** melalui plugin internal di `vite.config.ts` dan `api/index.ts`. Anda **tidak perlu membuka 2 terminal**:

1. **Mode Development (1 Command untuk Frontend + Backend di Port `3000`)**:
   ```bash
   npm run dev
   ```
   - **Frontend UI**: `http://localhost:3000`
   - **Backend Fastify API (`/api/v1/*`)**: `http://localhost:3000/api/v1/health`, `http://localhost:3000/api/v1/products`, `http://localhost:3000/api/v1/categories`, dll.

2. **Mode Production Preview (1 Command untuk Build Statis `dist/` + Backend Fastify di Port `3000`)**:
   ```bash
   npm run build
   npm start
   ```
   - `npm start` menjalankan `src/backend/server.ts` yang secara otomatis menyajikan halaman Frontend dari `dist/` sekaligus seluruh endpoint `/api/v1/*` dalam satu proses Node.js!

3. **Deploy Prototipe ke Vercel (1 Project Vercel untuk Frontend + Backend Sekaligus)**:
   Repositori ini telah dilengkapi dengan **`vercel.json`** dan **`api/index.ts`**:
   - Saat Anda mengimpor repositori GitHub ini ke **Vercel**, Anda cukup melakukan deploy sebagai **1 project Vercel biasa** (tanpa perlu memisah project Frontend dan Backend).
   - Vercel otomatis menjalankan `npm run build` untuk menyusun UI React ke `dist/`, dan secara otomatis menjadikan `api/index.ts` sebagai *Serverless Function* yang melayani seluruh rute `/api/v1/*` menggunakan *In-Memory Redis & Seeded Repository*.

---

## 3. Cara Menjalankan Pengujian TDD (Backend & Frontend) & Build

Proyek ini dilengkapi dengan **38 pengujian otomatis (TDD)** yang memeriksa seluruh fungsi di Backend (6 modul, Redis Cache-Aside, Rate Limiter, Idempotency Lock, HTTP API) maupun Frontend (Aturan Bisnis, Kargo, Filter 600+ SKU, CSV Batch Parser, dan Auth Gate).

```bash
# 1. Jalankan pemeriksaan tipe TypeScript 7 (Zero Error Check)
npm run typecheck

# 2. Jalankan seluruh TDD Test Suite (Backend + Frontend sekaligus)
npm test

# 3. Jalankan TDD khusus Backend saja
npm run test:backend

# 4. Jalankan TDD khusus Frontend saja
npm run test:frontend

# 5. Build aplikasi untuk produksi (Code-Split dengan Vite 8 Rolldown ke folder dist/)
npm run build

# 6. Preview hasil build produksi secara lokal
npm run preview
```

---

## 4. Strategi Hosting: Apakah Backend dan Frontend Harus Dipisah?

**TIDAK HARUS dipisah beda server.** Terdapat **2 opsi hosting** yang dapat Anda pilih:

### Opsi A (Rekomendasi Utama): Disatukan dalam 1 Cloud VPS (~570 MB RAM)
Sesuai dokumen `docs/arsitektur.md`, seluruh sistem dirancang agar sangat hemat memori sehingga cukup menggunakan **1 Unit Cloud VPS (2 vCPU, 2 GB – 4 GB RAM, Rp 120.000 – Rp 240.000/bulan)**:

| Komponen | Alokasi RAM | Peran di Dalam 1 VPS |
| :--- | :--- | :--- |
| **Nginx** | ~15 MB | Pintu masuk HTTPS (Port 443), menyajikan aset Frontend (`dist/`), dan membagi beban API (`/api/v1/*`) ke 2 worker Fastify. |
| **Frontend (React / Static)** | ~0 – 180 MB | Jika disajikan langsung dari folder `dist/` oleh Nginx, konsumsi RAM Node.js untuk UI = **0 MB**! |
| **Fastify (PM2 2 Workers)** | ~140 MB (2x70 MB) | Menjalankan 6 modul bisnis di port `:4001` dan `:4002` secara paralel pada 2 core CPU. |
| **Redis 7 In-Memory** | ~60 MB | Menahan 90% trafik baca katalog, pohon kategori, keranjang Guest, ongkir, rate limit, dan idempotency lock (`< 0.5 ms`). |
| **PgBouncer** | ~5 MB | *Transaction Pooling*: melayani hingga 500 koneksi serentak hanya dengan meminjam 15 koneksi fisik PostgreSQL. |
| **PostgreSQL 16** | ~180 MB | Menyimpan data transaksional ACID (`users`, `products`, `orders`, `payments`, `invoices`). |

**Keunggulan Opsi A**:
- Latensi komunikasi internal antar-komponen `< 0.5 ms` karena semuanya berada di jaringan lokal `127.0.0.1`.
- Tidak ada kendala *CORS* maupun pemblokiran *HTTP-Only Cookie* karena Frontend dan API berada di satu domain utama (`raphatradindo.co.id`).

### Opsi B (Alternatif Cloud Terpisah): Frontend di Vercel/Cloudflare + Backend di VPS/Railway
Jika Anda ingin memisahkan:
1. **Frontend**: Hubungkan repositori GitHub ke **Vercel / Cloudflare Pages / Netlify** (Build Command: `npm run build`, Output Directory: `dist`).
2. **Backend + Redis + PostgreSQL**: Jalankan di **1 Cloud VPS / Railway / Render**, lalu arahkan environment variable proxy ke URL API backend Anda.

---

## 5. Daftar Konfigurasi Produksi Lengkap

### 5.1 Konfigurasi File `.env`
Buat file `.env` di server (jangan pernah di-*commit* ke GitHub) berdasarkan `.env.example`:
```ini
NODE_ENV="production"
API_HOST="0.0.0.0"
API_PORT="4001"
COOKIE_SECRET="ganti-dengan-secret-random-minimal-32-karakter"

# PostgreSQL 16 via PgBouncer (Port 6432)
DATABASE_URL="postgres://rapha_user:password_kuat_anda@127.0.0.1:6432/rapha_ecommerce"

# Redis 7 In-Memory Cache (Port 6379)
REDIS_URL="redis://127.0.0.1:6379"
REDIS_MAX_ENTRIES="2500"

# Nomor WhatsApp Resmi Sales (Call for Price Routing)
SALES_WHATSAPP_PHONE="6281280009988"
```

### 5.2 Menjalankan Database, PgBouncer & Redis (`infra/docker-compose.yml`)
```bash
docker compose -f infra/docker-compose.yml up -d
```
File ini otomatis mengatur batas memori untuk:
- `rapha-postgres16` (`max_connections=25`, `shared_buffers=64MB`, limit RAM `200M`)
- `rapha-pgbouncer` (`POOL_MODE=transaction`, `DEFAULT_POOL_SIZE=15`, `MAX_CLIENT_CONN=500`, limit RAM `16M`)
- `rapha-redis7` (`--maxmemory 60mb`, `--maxmemory-policy allkeys-lru`, limit RAM `70M`)

### 5.3 Menjalankan Cluster Backend dengan PM2 (`infra/ecosystem.config.cjs`)
```bash
# Install PM2 secara global di VPS
npm install -g pm2

# Jalankan 2 Worker Fastify (:4001 dan :4002) dengan batas memori 80-90 MB per worker
pm2 start infra/ecosystem.config.cjs

# Simpan proses agar otomatis menyala saat VPS reboot
pm2 save
pm2 startup
```

### 5.4 Konfigurasi Nginx Reverse Proxy (`infra/nginx.conf`)
Salin isi `infra/nginx.conf` ke `/etc/nginx/nginx.conf`, lalu uji dan muat ulang Nginx:
```bash
sudo nginx -t
sudo systemctl reload nginx
```

---

## 6. Cara Push Kode ke GitHub

Repositori lokal sudah memiliki riwayat *commit* yang bersih dan terpisah per modul. Untuk mengunggah ke GitHub:

```bash
# 1. Tambahkan remote URL repository GitHub Anda
git remote add origin https://github.com/<USERNAME_ANDA>/<NAMA_REPO_ANDA>.git

# 2. Push branch main ke GitHub
git push -u origin main
```
Setiap kali Anda melakukan `git push` atau membuat *Pull Request*, workflow GitHub Actions di `.github/workflows/ci.yml` akan otomatis menjalankan `npm run typecheck`, `npm test` (38 TDD tests), dan `npm run build` pada Node.js `26.13.0`.
