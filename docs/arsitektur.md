[ PENGGUNA / BROWSER ]
                                       │
                          (HTTPS Port 443 - Domain Klien)
                                       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  1 UNIT CLOUD VPS (2 vCPU, 2 GB - 4 GB RAM) — Total RAM Terpakai ~570 MB│
│                                                                         │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ NGINX: Reverse Proxy + Internal Load Balancer (~15 MB RAM)        │  │
│  └───────────────┬───────────────────────────────────┬───────────────┘  │
│                  │ Rute UI (/*)                      │ Load Balance API │
│                  ▼                                   ▼ (Round-Robin)    │
│  ┌───────────────────────────┐       ┌───────────────────────────────┐  │
│  │ NEXT.JS APP ROUTER        │       │ FASTIFY MONOLITH (PM2 CLUSTER)│  │
│  │ (Port 3000 | ~180 MB RAM) │──────►│ • Worker 1 (:4001 | ~70 MB)   │  │
│  │ • SSR/ISR Katalog Monotaro│       │ • Worker 2 (:4002 | ~70 MB)   │  │
│  └───────────────────────────┘       └───────┬───────────────┬───────┘  │
│                                              │               │          │
│                     [90% Trafik: Baca/Guest] │               │ [10% Trafik: Transaksi]
│                     (Katalog, Cart Guest,    │               │ (Login, Checkout,
│                      Ongkir, Rate Limit)     │               │  Payment, Admin CRUD)
│                                              ▼               ▼          │
│                              ┌───────────────────┐   ┌───────────────┐  │
│                              │ REDIS 7 IN-MEMORY │   │ PGBOUNCER     │  │
│                              │ (~60 MB RAM)      │   │ (~5 MB RAM)   │  │
│                              │ Latency < 0.5 ms  │   │ (Up to 500    │  │
│                              │ 0 Koneksi ke DB!  │   │  Client Conn) │  │
│                              └───────────────────┘   └───────┬───────┘  │
│                                                              │          │
│                                                   (15 Physical DB Conn) │
│                                                              ▼          │
│                                                      ┌───────────────┐  │
│                                                      │ POSTGRESQL 16 │  │
│                                                      │ (~180 MB RAM) │  │
│                                                      └───────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘