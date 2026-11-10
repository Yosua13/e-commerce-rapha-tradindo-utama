# E-Commerce B2B & B2C PT Rapha Tradindo Utama (v2.0)

Platform E-Commerce Katalog Teknikal & Instrumen Industri (Referensi **Monotaro.id**) dengan arsitektur **Modular Monolith Berkecepatan Tinggi & Hemat Memori (~570 MB Total Server RAM)**.

---

## 1. Tumpukan Teknologi (Versi Terbaru)

- **Runtime**: Node.js `v26.13.0` (`.nvmrc`)
- **Frontend**: React `19.3.1` + TypeScript `7.0.2` + Vite `8.3.7` (Rolldown bundler) + Tailwind CSS `4.3.5` + Lucide Icons `1.71.0`
- **Backend Modular Monolith**: Fastify `5.12.8` + `@fastify/cors` `11.4.1` + `@fastify/cookie` `11.1.5`
- **Database & Pooler**: PostgreSQL `16` + Drizzle ORM `0.45.4` + PgBouncer (`Transaction Pooling`, maks 15 koneksi fisik melayani 500 koneksi klien)
- **Caching, Session, Rate Limiter & Lock**: Redis `7` Cache-Aside & Bounded LRU Memory Store (`< 0.5 ms` latency, `maxmemory 60mb`)
- **Reverse Proxy & Cluster**: Nginx Internal Load Balancer + PM2 Cluster (2 Workers @ ~70 MB RAM)

---

## 2. Struktur Direktori Hasil Refactor

```text
├── .github/workflows/ci.yml        # GitHub Actions CI (Typecheck + TDD + Build di Node 26.13.0)
├── docs/                           # Dokumen Arsitektur, PRD v2, dan Desain End-to-End v2
├── infra/
│   ├── docker-compose.yml          # PostgreSQL 16 + PgBouncer + Redis 7 (Tuned ~280 MB RAM)
│   ├── ecosystem.config.cjs        # Konfigurasi PM2 Cluster 2 Workers (--max-old-space-size=80)
│   └── nginx.conf                  # Reverse Proxy + Round-Robin Load Balancer
├── src/
│   ├── backend/                    # Fastify Modular Monolith Backend (/api/v1/*)
│   │   ├── __tests__/              # TDD Unit & HTTP Integration Tests (Backend)
│   │   ├── cache/redisCache.ts     # Redis Cache-Aside, Rate Limiter, Idempotency Lock
│   │   ├── db/
│   │   │   ├── schema.ts           # Skema Tabel PostgreSQL 16 + Drizzle ORM + GIN Index
│   │   │   └── repository.ts       # Indexed O(1) Transactional Repository
│   │   ├── modules/
│   │   │   ├── catalog/            # Modul 1: Katalog 600+ SKU, Pohon Kategori & Dual Pricing
│   │   │   ├── auth/               # Modul 2: Auth, 6-Role RBAC & Migrasi Keranjang Redis
│   │   │   ├── orders/             # Modul 3: Keranjang Guest Redis, Immutable Address & Invoice
│   │   │   ├── payments/           # Modul 4: Rule Rp 10 Juta & Redis 10s Idempotency Lock
│   │   │   ├── shipping/           # Modul 5: Kalkulasi Kargo Berat & Cache Wilayah Indonesia
│   │   │   └── admin/              # Modul 6: CRUD SKU, Bulk Import, Auto Cache Invalidation
│   │   ├── app.ts                  # Fastify Instance & Route Wiring
│   │   └── server.ts               # Entrypoint Server Backend (:4001)
│   ├── components/
│   │   ├── admin/                  # Modul UI Dashboard Admin (Lazy-loaded chunk)
│   │   └── storefront/             # Modul UI Katalog, Detail, Checkout, Auth Gate & Invoice
│   ├── services/
│   │   ├── apiClient.ts            # L1 Client Memory Cache, Checkout Auth Gate & API Fetcher
│   │   └── apiClient.test.ts       # TDD Suite API Client & Cache
│   ├── types/index.ts              # Definisi Tipe Domain Terpusat
│   └── utils/
│       ├── catalogFilter.ts        # Single-Pass O(N) Filter, Sort, Pagination & Cart Reducers
│       ├── catalogFilter.test.ts   # TDD Suite Filter Katalog & Operasi Keranjang
│       ├── ecommerceRules.ts       # Aturan Bisnis Inti (Kargo, PPN 11%, B2B 8%, Rule 10 Jt, RBAC)
│       └── ecommerceRules.test.ts  # TDD Suite Aturan Bisnis Inti
```

---

## 3. Menjalankan Aplikasi & Pengujian TDD

```bash
# 1. Install dependencies
npm install

# 2. Jalankan pemeriksaan tipe TypeScript 7
npm run typecheck

# 3. Jalankan seluruh pengujian TDD (Backend + Frontend)
npm test

# 4. Jalankan pengujian terpisah
npm run test:backend
npm run test:frontend

# 5. Jalankan Frontend Dev Server (Port 3000) & Backend Fastify API (Port 4001)
npm run dev
npm run dev:api

# 6. Build produksi (Code-Split dengan Vite 8 Rolldown)
npm run build
```

