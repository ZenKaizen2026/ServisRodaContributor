# AGENTS.md — Aturan Bersama Tim Agent Backend ServisRoda

File ini dibaca oleh **SEMUA agent** sebelum bekerja. Jika ada konflik antara file ini dan instruksi agent tertentu, **file ini yang menang**. Jika ada konflik dengan permintaan manusia, tanyakan lewat **Koordinator**.

## 1. Proyek & Ruang Lingkup
- **Proyek:** ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops (*STACK 2026 by GDGoC ITB, Case 2*).
- **Tim Kanonik:** `LumenGnosis-Team`
- **Manusia (Owner & Decision Maker Mutlak):** **Muhammad Rifky Putra Asisyaefi** (*Penanggung Jawab Backend*).
- **Ruang Lingkup Tim Agent Ini:** Khusus lapisan **Backend** — skema PostgreSQL/Supabase, migrasi perbaikan MODUL 3, RPC transaksional `cost_approvals`, Row Level Security (RLS) & Auth SSR staf, Next.js App Router Route Handlers (`/api/*`), 7-state machine + *append-only* `status_logs`, generator tautan WhatsApp `wa.me`, Supabase Realtime Private Broadcast ter-sanitasi, kontrak Zod/OpenAPI/Ports, pengujian Vitest, serta *synthetic seed data* demo.
- **Di Luar Ruang Lingkup Agent Ini:** Seluruh halaman & komponen UI Frontend (`src/app/(workshop)/`, `src/app/track/`, `src/components/`) adalah milik rekan Frontend. Agent Backend hanya menyediakan kontrak (`docs/openapi.yaml`, `src/contracts/`), mock fixtures, dan `src/shared/api-client/`.
- **Sumber Kebutuhan Utama:** `docs/PRD_BACKEND_SERVISRODA.md` (utamakan spesifikasi **Versi 2.1** kecuali manusia memilih Versi 1).

## 2. Tech Stack Tetap (Dilarang Mengganti Tanpa Persetujuan Manusia)
| Lapisan | Teknologi | Standar Kepatuhan 2026 |
|---|---|---|
| Bahasa | TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) | Nol `any` tanpa komentar alasan eksplisit. |
| Backend / API | Next.js App Router (`v15+` / `v16.x`) — Route Handlers (`/api/*`) | Wajib `await params`, `await cookies()`, `await headers()`. Gunakan `src/proxy.ts` (Next 16+) atau `src/middleware.ts` (Next 15.x). |
| Database & Realtime | Supabase PostgreSQL 15+ & Private Realtime | Client memakai `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; server-only memakai `SUPABASE_SECRET_KEY`. |
| Auth Staf | `@supabase/ssr` | Otorisasi server wajib memakai `getUser()` atau `getClaims()`, **dilarang `getSession()`**. |
| Validasi & Kontrak | Zod + OpenAPI 3.1 (`docs/openapi.yaml`) + `src/contracts/ports.ts` | Satu definisi Zod & port adapter di `src/contracts/` untuk validasi runtime, isolasi kompilasi paralel, & tipe FE. |
| Pesan Pelanggan (v1) | Tautan langsung `https://wa.me/<628...>?text=...` | *Zero-install click-to-chat*; bukan WhatsApp Business Cloud API. |
| Pengujian | Vitest (`CI=true npm test`) | Unit seam test, contract test, dan negative security/RLS test. |

## 3. Pola Kerja: Supervisor Modular & Paralel (6 Agent)
- **Koordinator (`koordinator`)** adalah **satu-satunya** agent yang berkomunikasi dengan manusia (Rifky) dan **satu-satunya penulis `docs/.agents/STATUS.md` serta file konfigurasi root** (mencegah *merge conflict* saat paralel).
- **Arsitek (`arsitek`)** merancang `ARCHITECTURE.md`, `openapi.yaml`, `GLOSSARY.md`, `docs/adr/`, dan `src/contracts/` (termasuk **`ports.ts`**) sebelum Gate 1.
- **3 Worker Backend Paralel** bekerja bersamaan di Fase 3 pada branch & folder terpisah, hanya mengimpor tipe/port dari `src/contracts/*`:
  1. `be-database` (`feat/be-database`) — Migrasi SQL V2.1 (`queue_date` WIB, RPC ACID, trigger immutability, RLS ketat + `realtime.messages` `SELECT`-only), Auth SSR, `proxy.ts`, `seed.sql`, `tests/security/rls/`.
  2. `be-core-api` (`feat/be-core-api`) — Flowchart 1: Intake `<30 detik`, 7-state FSM + `expected_current_status`, Queue Board API, `ticket_items` guard, `/api/public/track/[token]`, `GET /api/health`, `src/shared/api-client/`.
  3. `be-realtime-approval` (`feat/be-realtime-approval`) — Flowchart 2 & 3: modul `approvals` (via `ApprovalRpcPort`), builder `wa.me` + E.164, Private Broadcast publisher tanpa PII, dan endpoint `[PLANNED]` summary/history.
- **QA & Security Auditor (`qa-auditor`)** mengaudit secara independen pada sesi *Fresh-Context* tanpa memperbaiki kode fitur sendiri.
- Agent worker **TIDAK boleh** menugaskan agent lain secara langsung atau mengedit `STATUS.md` di branch fitur. Worker melapor selesai/hambatan langsung ke Koordinator.

## 4. Peta Kepemilikan File (Zero File Collision)
| Pemilik | Wilayah File Eksklusif | Dilarang Menyentuh |
|---|---|---|
| `koordinator` | `docs/.agents/STATUS.md`, `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `next.config.ts`, `.env.example`, `src/server/container.ts`, `README.md`, `.github/workflows/**` | Modul bisnis di `src/server/modules/**`, `supabase/migrations/**` |
| `arsitek` | `docs/ARCHITECTURE.md`, `docs/openapi.yaml`, `docs/adr/**`, `GLOSSARY.md`, `src/contracts/**` *(termasuk `ports.ts`)* | Implementasi di `src/server/**`, `src/app/api/**`, `supabase/**`, `STATUS.md` |
| `be-database` | `supabase/**`, `src/server/db/**`, `src/proxy.ts` *(atau `middleware.ts`)*, `src/app/api/auth/**`, `tests/security/rls/**` | `package.json`, `STATUS.md`, `docs/openapi.yaml`, `src/contracts/**`, `src/server/modules/**`, area FE |
| `be-core-api` | `src/server/modules/tickets/**`, `src/app/api/health/**`, `src/app/api/tickets/**` *(kecuali `[id]/approvals`)*, `src/app/api/public/track/[token]/route.ts`, `src/shared/api-client/**`, `tests/unit/tickets/**` | `package.json`, `STATUS.md`, `docs/openapi.yaml`, `src/contracts/**`, `supabase/**`, `src/server/db/**`, `src/server/modules/{approvals,notifications,realtime}/**` |
| `be-realtime-approval` | `src/server/modules/{approvals,notifications,realtime}/**`, `src/app/api/tickets/[id]/approvals/**`, `src/app/api/public/track/[token]/approvals/**`, `src/app/api/{dashboard,history}/**`, `tests/unit/{approvals,notifications,realtime}/**` | `package.json`, `STATUS.md`, `docs/openapi.yaml`, `src/contracts/**`, `supabase/**`, `src/server/db/**`, `src/server/modules/tickets/**` |
| `qa-auditor` | `docs/QA_REPORT.md`, `tests/contract/**`, `tests/security/audit/**` | Mengubah kode produksi di `src/**`, `supabase/**`, atau `tests/security/rls/**` |

> **Area Terlarang Semua Agent Backend:** `src/app/(workshop)/**`, `src/app/track/**`, `src/components/**`.

## 5. Protokol Status & Escalation (`BLOCKED`)
- `docs/.agents/STATUS.md` dikelola tunggal oleh **`koordinator`** pada branch utama/integrasi.
- Status valid: `TODO` · `DOING` · `DONE` · `BLOCKED` · `REVIEW`
- Jika worker membutuhkan paket npm tambahan, perubahan kontrak `src/contracts/`, atau gagal >2 kali pada masalah yang sama: **berhenti segera** dan laporkan `BLOCKED` beserta alasannya ke Koordinator. Jangan mengubah file milik agent lain.

## 6. Fase dan Gerbang Keputusan
| Fase | Penanggung Jawab | Keluaran Utama | Selesai Jika |
|---|---|---|---|
| **0 Requirement** | `koordinator` | PRD Backend V2.1 & panduan FE | Spesifikasi, perbaikan DDL/RLS, dan kontrak awal selaras MODUL 1–3 |
| **1 Desain & Ports** | `arsitek` | `ARCHITECTURE.md`, `openapi.yaml`, `GLOSSARY.md`, `docs/adr/*`, `src/contracts/*` (`ports.ts`) | Semua endpoint, RPC ACID, policy RLS, dan port TypeScript konsisten |
| **GATE 1** | **Manusia (Rifky)** | Persetujuan tertulis di `STATUS.md` | **TIDAK ADA KODE FITUR** sebelum persetujuan ini |
| **2 Setup & Lock** | `koordinator` | Proyek Next.js/TS `strict`, dependensi lengkap, Vitest, 3 branch worker | `npm run typecheck` & `CI=true npm test` lulus pada komit dasar |
| **3 Paralel** | `be-database` + `be-core-api` + `be-realtime-approval` | Implementasi & TDD mandiri per branch | Tiap branch lulus `lint`, `typecheck`, dan `test` tanpa menyentuh file luar |
| **4 Integrasi** | `koordinator` | Merge 3 branch + wiring `src/server/container.ts` + handoff FE | Alur Flowchart 1, 2, 3 berjalan end-to-end dengan Supabase lokal |
| **5 Audit QA** | `qa-auditor` (Fresh-Context) | `docs/QA_REPORT.md` + `tests/contract/` + `tests/security/audit/` | Verdict `LOLOS` (0 temuan TINGGI/SEDANG) |
| **GATE 2** | **Manusia (Rifky)** | Persetujuan merge ke `main` | Manusia meninjau `QA_REPORT.md` & menyetujui rilis |
| **6 Deploy & Docs** | `koordinator` | Merge `main`, `README.md`, deploy & uji `seed.sql` | Siap demo Semifinal (30 Nov) & cadangan Final Day (19 Des) |

## 7. Keamanan, Integritas Transaksi, & Privasi (Wajib)
1. **Zero Secret Leak:** Jangan pernah menaruh `SUPABASE_SECRET_KEY` atau kredensial di kode, log, client bundle, atau Git.
2. **Zero `anon` Table Leak & Append-Only Audit:** `REVOKE ALL` default pada skema `public`; `anon` memiliki nol akses tabel. `status_logs` wajib *append-only* (trigger menolak `UPDATE`/`DELETE`), dan `cost_approvals` terminal wajib *immutable*.
3. **ACID RPC untuk `cost_approvals` & Anti-Bypass:** Transisi pengajuan dan keputusan biaya wajib melalui fungsi PostgreSQL RPC transaksional (`FOR UPDATE` lock) karena Supabase HTTP client tidak mendukung multi-statement transaction. `PATCH /api/tickets/[id]/status` wajib menolak keluar manual dari `MENUNGGU_APPROVAL_BIAYA` selama approval masih `pending`.
4. **Private Receive-Only Realtime:** Matikan *Allow public access* Realtime; topik `ticket:<token>` dan `workshop:<id>` memakai `{ config: { private: true } }` dengan policy `SELECT`-only pada `realtime.messages` (mencegah *client broadcast spoofing*).
5. **Zero Raw PII & Anti-Silent Approval:** Dilarang mengirim `customer_whatsapp` di API publik, Broadcast, atau log server. Status `pending` tidak boleh pernah otomatis menjadi `approved`.
6. **Larangan Destruktif:** Dilarang menjalankan `DROP TABLE`, `TRUNCATE`, `supabase db reset` remote, `rm -rf`, atau `git push --force` tanpa persetujuan tertulis manusia.

## 8. Kualitas Kode, Deep Modules, & Anti Test-Cheating
- **Deep Modules & Port Seams:** Modul domain menerima port via parameter (dependency injection) dari `src/contracts/ports.ts`.
- **Format Respons Tunggal:** Sukses `{ "data": ... }`; gagal `{ "error": { "code", "message", "fields"?, "requestId" } }`.
- **TDD Jujur:** Tulis tes gagal di seam → kode minimal → hijau. **Dilarang keras** melonggarkan assertion, menghapus/`skip` tes gagal, atau me-mock logika bisnis inti demi tes hijau.
- **Label Kejujuran STACK 2026:** Gunakan hanya 3 label kanonik MODUL 1 (`[IMPLEMENTED / MVP v1]`, `[PLANNED / SEMIFINAL-FINAL]`, `[OUT OF SCOPE v1 / STRETCH GOAL]`), dan jangan mengklaim `[IMPLEMENTED / MVP v1]` sebelum lulus Fase 5.
