# E-Commerce B2B & B2C PT Rapha Tradindo Utama (v2.0)

Platform E-Commerce Katalog Teknikal & Instrumen Industri (Referensi **Monotaro.id**) dengan arsitektur **Modular Monolith Berkecepatan Tinggi & Hemat Memori (~570 MB Total Server RAM)**.

> 📖 **Dokumentasi Lengkap**: Lihat juga [docs/PANDUAN_MENJALANKAN_DAN_HOSTING.md](docs/PANDUAN_MENJALANKAN_DAN_HOSTING.md) untuk panduan mendetail terkait cara menjalankan aplikasi, strategi hosting (1 VPS vs Cloud Terpisah), dan konfigurasi produksi.

---

## 1. Tumpukan Teknologi (Versi Terbaru)

- **Runtime**: Node.js `v26.13.0` (`.nvmrc`)
- **Frontend**: React `19.3.1` + TypeScript `7.0.2` + Vite `8.3.7` (Rolldown bundler) + Tailwind CSS `4.3.5` + Lucide Icons `1.71.0`
- **Backend Modular Monolith**: Fastify `5.12.8` + `@fastify/cors` `11.4.1` + `@fastify/cookie` `11.1.5`
- **Database & Pooler**: PostgreSQL `16` + Drizzle ORM `0.45.4` + PgBouncer (`Transaction Pooling`, maks 15 koneksi fisik melayani 500 koneksi klien)
- **Caching, Session, Rate Limiter & Lock**: Redis `7` Cache-Aside & Bounded LRU Memory Store (`< 0.5 ms` latency, `maxmemory 60mb`)
- **Reverse Proxy & Cluster**: Nginx Internal Load Balancer + PM2 Cluster (2 Workers @ ~70 MB RAM)

---

## 2. Cara Cepat Menjalankan Aplikasi (Cukup 1 Command!)

Aplikasi telah dikonfigurasi agar **Frontend (React 19 + Vite 8)** dan **Backend (Fastify Modular Monolith `/api/v1/*`)** dapat berjalan bersamaan hanya dengan **1 perintah di 1 terminal**:

```powershell
# PowerShell (Mengaktifkan Node 26.13.0 tanpa UAC Admin):
$env:PATH = "C:\ProgramData\nvm\v26.13.0;$env:PATH"
```

```bash
# 1. Install dependencies
npm install

# 2. Jalankan Frontend + Backend API sekaligus dalam 1 command (Port 3000)
npm run dev
```
- **Frontend UI**: `http://localhost:3000`
- **Backend Fastify API (Terintegrasi di port yang sama)**: `http://localhost:3000/api/v1/health`, `http://localhost:3000/api/v1/products`, dll.
- **Mode Produksi 1 Command**: `npm run build && npm start` (Menjalankan Fastify yang sekaligus menyajikan folder statis `dist/` dan `/api/v1/*` pada Port `3000`).

---

## 3. Perintah Pengujian TDD & Build Produksi

```bash
# Jalankan pemeriksaan tipe TypeScript 7
npm run typecheck

# Jalankan seluruh 38 pengujian TDD (Backend + Frontend)
npm test

# Jalankan pengujian spesifik
npm run test:backend
npm run test:frontend

# Build produksi (Code-Split ke folder dist/)
npm run build
```

---

## 4. Panduan Hosting & Konfigurasi Server

### Apakah Backend dan Frontend Harus Dipisah Saat Hosting?
- **Tidak Harus Dipisah (Rekomendasi Utama — 1 Cloud VPS ~570 MB RAM)**: Sesuai `docs/arsitektur.md`, Nginx, Frontend, 2 Worker Fastify, Redis 7, PgBouncer, dan PostgreSQL 16 dapat berjalan bersama dalam **1 Unit Cloud VPS (2 vCPU, 2–4 GB RAM)** dengan latensi internal `< 0.5 ms` dan bebas masalah CORS.
- **Bisa Dipisah (Opsional)**: Frontend (`dist/`) dapat di-deploy ke **Vercel / Cloudflare Pages**, sementara Backend Fastify + Redis + PostgreSQL dijalankan di **VPS / Railway**.

### Ringkasan File Konfigurasi Produksi
1. **`.env`** (salin dari `.env.example`): Mengatur `API_PORT`, `COOKIE_SECRET`, `DATABASE_URL` (PgBouncer `:6432`), `REDIS_URL` (`:6379`), dan `SALES_WHATSAPP_PHONE`.
2. **`infra/docker-compose.yml`**: Menjalankan PostgreSQL 16 + PgBouncer + Redis 7 dengan pembatas RAM ketat (`docker compose -f infra/docker-compose.yml up -d`).
3. **`infra/ecosystem.config.cjs`**: Menjalankan 2 worker Fastify di port `4001` & `4002` menggunakan PM2 (`pm2 start infra/ecosystem.config.cjs`).
4. **`infra/nginx.conf`**: Konfigurasi Nginx Reverse Proxy & Load Balancer.
