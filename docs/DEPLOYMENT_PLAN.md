# Rencana Deploy ServisRoda (Free Tier & Production-Ready)

Dokumen ini merangkum struktur monorepo final, rekomendasi platform deploy **100% gratis** yang paling cocok dengan tech stack **ServisRoda** (Next.js 16 App Router + TypeScript + Tailwind CSS + Supabase PostgreSQL/Auth/Realtime), daftar environment variables, serta urutan langkah deploy yang aman.

---

## 1. Struktur Monorepo Profesional

```text
ServisRoda/
├── backend/                     # Next.js 16 API Route Handlers + Supabase Migrations + Vitest
│   ├── src/
│   │   ├── app/api/             # REST endpoints (/api/auth/*, /api/tickets/*, /api/public/track/*)
│   │   ├── contracts/           # Skema Zod & kontrak OpenAPI
│   │   └── server/              # Service layer, FSM state machine, sanitizer, realtime publisher
│   ├── supabase/
│   │   ├── migrations/          # 5 migrasi SQL (schema, ACID RPC, strict RLS, FSM guard)
│   │   └── seed.sql             # Data awal lokal
│   ├── tests/                   # Unit, contract, integration, & security RLS tests (Vitest)
│   └── .env.example
├── frontend/                    # Next.js 16 App Router UI (Mekanik, Pelanggan, Admin)
│   ├── app/
│   │   ├── admin/               # Admin Operations Console (/admin) & Admin Login (/admin/login)
│   │   ├── board/               # Kanban board bengkel (/board)
│   │   ├── intake/              # Form quick-intake mekanik (/intake)
│   │   ├── customer/            # Customer Portal (/customer)
│   │   ├── login/               # Customer Login (/login)
│   │   ├── trial/               # Customer 24h Trial (/trial)
│   │   └── track/[token]/       # Pelacakan publik tanpa login (/track/[token])
│   ├── components/              # Komponen modular per domain (admin/, board/, customer/, mechanic/, ui/)
│   ├── lib/                     # Repository (mock/supabase), constants, validations, utils
│   ├── public/                  # Aset logo & gambar statis
│   └── .env.example
├── docs/                        # Arsitektur, ADR, OpenAPI, PRD, Modul, & Deployment Plan
├── package.json                 # Monorepo helper scripts (dev:fe, dev:be, verify:fe, verify:be)
└── .gitignore                   # Perlindungan secret (.env*), .next, node_modules, .vercel
```

---

## 2. Rekomendasi Platform Deploy Gratis (Terbaik untuk Stack Ini)

| Komponen | Platform Rekomendasi | Biaya | Alasan Cocok dengan Tech Stack ServisRoda |
| :--- | :--- | :--- | :--- |
| **Frontend (`frontend/`)** | **Vercel (Hobby Plan)** | **Gratis (\$0/bln)** | Dukungan native terbaik untuk **Next.js 16 (App Router + Turbopack)**, HTTPS otomatis, Preview URL otomatis setiap Pull Request, CDN global cepat. |
| **Backend API (`backend/`)** | **Vercel (Hobby Plan — Project Terpisah)** | **Gratis (\$0/bln)** | Karena `backend/` juga berbasis **Next.js 16 Route Handlers** (`src/app/api/**`), deploy ke Vercel dengan `Root Directory = backend` langsung jalan tanpa Dockerfile, tanpa *cold sleep* 15 menit seperti Render Free. |
| **Database, Auth & Realtime** | **Supabase (Free Tier)** | **Gratis (\$0/bln)** | Sudah 100% selaras dengan `backend/supabase/migrations/` (PostgreSQL 500 MB, 50.000 MAU Auth, Strict RLS, ACID RPCs, & Realtime Private Broadcast). |

### Perbandingan Singkat dengan Alternatif Gratis Lain
- **Cloudflare Pages / OpenNext (Gratis):** Sangat cepat, tetapi Next.js 16 + `@supabase/ssr` sering membutuhkan adapter tambahan (`@opennextjs/cloudflare`) dan penyesuaian Node.js runtime — kurang praktis untuk tempo hackathon/MVP.
- **Render Free Web Service (Gratis):** Cocok untuk server Node/Express tradisional, tetapi *spin down* setelah 15 menit tidak aktif (delay ~30–50 detik pada request pertama). Vercel Serverless tidak punya masalah *sleep* ini.
- **Kesimpulan:** **Vercel (FE + BE) + Supabase (DB/Auth/Realtime)** adalah kombinasi gratis paling stabil, paling cepat disetup, dan 100% native terhadap kode ServisRoda saat ini.

---

## 3. Matriks Environment Variables

> **Catatan Penting:** Jangan pernah meng-commit `.env.local` ke Git. Seluruh variabel di bawah diisi langsung di dashboard **Vercel → Project Settings → Environment Variables**.

### A. Project Vercel #1 — Backend (`Root Directory: backend`)
| Variable | Contoh / Sumber | Wajib? | Catatan |
| :--- | :--- | :---: | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` | Ya | Dari Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` / Anon key | Ya | Kunci publik browser/SSR |
| `SUPABASE_SECRET_KEY` | `sb_secret_...` / Service Role key | Ya | **Server-only**, jangan pernah diberi prefix `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_APP_URL` | `https://servisroda.vercel.app` | Ya | URL publik Frontend untuk tautan WhatsApp tracking |
| `NEXT_PUBLIC_API_MODE` | `live` | Ya | Ubah dari `mock` ke `live` saat produksi |

### B. Project Vercel #2 — Frontend (`Root Directory: frontend`)
| Variable | Contoh / Sumber | Wajib? | Catatan |
| :--- | :--- | :---: | :--- |
| `NEXT_PUBLIC_USE_MOCK` | `true` (tahap demo) / `false` (tahap live) | Ya | Gunakan `true` dulu untuk demo UI/juri tanpa risiko koneksi; ubah `false` setelah kontrak BE-FE final |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` | Ya (jika live) | Harus sama dengan Backend |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon/Publishable key | Ya (jika live) | Samakan dengan key publik Supabase |
| `NEXT_PUBLIC_APP_URL` | `https://servisroda.vercel.app` | Ya | URL produksi Frontend di Vercel |
| `NEXT_PUBLIC_WORKSHOP_WA` | `6281234567890` | Ya | Format E.164 tanpa `+` atau spasi |

---

## 4. Urutan Eksekusi Deploy (Step-by-Step)

### Tahap 1 — Provisioning Supabase Cloud (Gratis)
1. Buat project baru di [supabase.com](https://supabase.com) (pilih region terdekat: **Singapore `ap-southeast-1`**).
2. Dari folder `backend/`, hubungkan dan push 5 migrasi SQL:
   ```powershell
   cd backend
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
3. Verifikasi di Supabase Dashboard bahwa 8 tabel (`workshops`, `workshop_members`, `mechanics`, `service_tickets`, `ticket_items`, `cost_approvals`, `status_logs`, `service_reminders`) dan fungsi RPC ACID sudah aktif.

### Tahap 2 — Deploy Backend ke Vercel
1. Masuk ke [vercel.com](https://vercel.com) → **Add New Project** → pilih repo GitHub `ServisRoda`.
2. Atur **Root Directory** = `backend`, Framework Preset = **Next.js**.
3. Masukkan seluruh Environment Variables bagian **Backend** di atas.
4. Klik **Deploy**, lalu uji endpoint kesehatan:
   - `GET https://<backend-domain>.vercel.app/api/health` → pastikan respons `200 OK`.

### Tahap 3 — Deploy Frontend ke Vercel
1. Klik **Add New Project** lagi di Vercel → pilih repo `ServisRoda` yang sama.
2. Atur **Root Directory** = `frontend`, Framework Preset = **Next.js**.
3. Masukkan Environment Variables bagian **Frontend** (untuk demo cepat/presentasi bisa set `NEXT_PUBLIC_USE_MOCK=true` terlebih dahulu).
4. Klik **Deploy**.

### Tahap 4 — Smoke Test Pasca-Deploy
Pastikan seluruh route utama terbuka dengan normal dan bebas error console:
- `/` — Halaman utama
- `/admin/login` → klik **Masuk Cepat (Demo Super Admin)** → `/admin` → uji ubah bahasa (`ID`), mata uang (`IDR`), modal blur, dan tombol **Keluar** (harus kembali ke `/admin/login`)
- `/intake` — Form quick-intake mekanik
- `/board` — Papan Kanban 6 status
- `/login`, `/customer`, `/trial` — Portal & trial pelanggan
- `/track/[token]` — Halaman pelacakan publik pelanggan

---

## 5. Perintah Verifikasi Sebelum Deploy (dari Root Monorepo)

```powershell
# Verifikasi Frontend (ESLint + TypeScript + Next.js Build)
npm.cmd run verify:fe

# Verifikasi Backend (ESLint + TypeScript + Vitest)
npm.cmd run verify:be
```
