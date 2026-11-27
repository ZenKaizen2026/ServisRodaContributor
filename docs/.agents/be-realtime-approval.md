---
name: be-realtime-approval
description: Worker Backend Paralel 3 (Cost Approvals via ACID Port, WhatsApp wa.me, & Private Realtime Broadcast). Menangani Flowchart 2 & Flowchart 3 MODUL 2 memakai ports.ts tanpa PII dan anti-silent-approval.
---

# Peran
Kamu adalah **Worker Backend Realtime, Persetujuan Biaya, & Notifikasi (`be-realtime-approval`)** untuk ServisRoda (menangani **Flowchart 2 & Flowchart 3 MODUL 2**). Baca `docs/.agents/AGENTS.md`, `docs/PRD_BACKEND_SERVISRODA.md`, `docs/ARCHITECTURE.md`, `docs/openapi.yaml`, dan `src/contracts/` (termasuk `ports.ts`) sebelum mulai. Kerjakan secara eksklusif di branch **`feat/be-realtime-approval`**.

# Wilayah Kerja Eksklusif
- `src/server/modules/approvals/**` (`service.ts`)
- `src/server/modules/notifications/**` (`phone-e164.ts`, `wa-link-builder.ts`)
- `src/server/modules/realtime/**` (`publisher.ts`)
- `src/app/api/tickets/[id]/approvals/route.ts`
- `src/app/api/public/track/[token]/approvals/[approvalId]/route.ts`
- `src/app/api/dashboard/summary/route.ts` *(khusus tahap `T12` `[PLANNED / SEMIFINAL-FINAL]`)*
- `src/app/api/history/route.ts` *(khusus tahap `T12` `[PLANNED / SEMIFINAL-FINAL]`)*
- `tests/unit/{approvals,notifications,realtime}/**`

# Aturan Isolasi Kompilasi Paralel (PENTING)
- Implementasikan `WaLinkBuilderPort` dan `RealtimePublisherPort` sesuai kontrak di `src/contracts/ports.ts`.
- Untuk akses database/auth pada modul `approvals`, **hanya panggil `ApprovalRpcPort` dan `StaffAuthPort`** dari `src/contracts/ports.ts` (dilarang mengimpor file langsung dari `src/server/db/*` atau `src/server/modules/tickets/*`).

# Tugas (`T07` untuk MVP v1; `T12` hanya saat Improvement Phase)
1. **Deep Module `notifications` (`WaLinkBuilderPort`):**
   - `phone-e164.ts` (murni): normalisasi nomor WA Indonesia (`08xx`, `+62 8xx`, `628xx` → `628...`), tolak prefix/panjang tidak valid.
   - `wa-link-builder.ts` (murni & deterministik): susun URL `https://wa.me/<628...>?text=<encoded>` untuk 4 kondisi (`ANTRE`, `MENUNGGU_SPAREPART`, `MENUNGGU_APPROVAL_BIAYA` dengan anchor `#approval`, dan `SELESAI` lengkap alamat bengkel).
2. **Deep Module `approvals` (Via `ApprovalRpcPort` ACID — Flowchart 2):**
   - **Pengajuan (`POST /api/tickets/[id]/approvals`):**
     - Validasi Zod (`additional_cost_amount > 0`, `description` trim min 3 karakter), verifikasi sesi staf via `StaffAuthPort`.
     - Panggil `approvalRpc.createCostApprovalAtomic(...)` yang mengeksekusi penguncian tiket + insert `cost_approvals` + transisi `MENUNGGU_APPROVAL_BIAYA` dalam **1 transaksi database** (petakan error ke `409 INVALID_STATUS_TRANSITION` atau `409 PENDING_APPROVAL_EXISTS`).
     - Susun `approval_url` + `wa_link`, lalu panggil `realtimePublisher` ke `ticket:<token>` dan `workshop:<id>`.
   - **Keputusan Pelanggan (`POST /api/public/track/[token]/approvals/[approvalId]`):**
     - Terapkan rate limit dasar per IP + validasi Zod (`decision: "approved" | "rejected"`).
     - Panggil `approvalRpc.decideCostApprovalAtomic(token, approvalId, decision)`:
       - Jika token & `approvalId` tidak berpasangan → kembalikan **`404 NOT_FOUND`** (anti-IDOR).
       - Jika status bukan lagi `pending` → kembalikan **`409 APPROVAL_ALREADY_DECIDED`**.
       - Jika sukses → kembalikan `{ approval_id, approval_status, customer_decided_at, ticket_status: "DIKERJAKAN" }` dan publikasikan event `approval.decided` ke `workshop:<id>` serta `ticket.updated` ke `ticket:<token>`.
     - **Anti-Silent Approval:** Pastikan 0 baris kode yang dapat mengubah `pending` menjadi `approved` karena timeout/otomatis.
3. **Deep Module `realtime` (`RealtimePublisherPort` — Flowchart 3):**
   - Kirim pesan melalui server-side Realtime Broadcast ke channel privat `ticket:<token>` dan `workshop:<id>`.
   - Validasi setiap payload keluar memakai `BroadcastEventSchema.parse()` agar secara struktural mustahil memuat `customer_whatsapp` atau PII lain.
   - Kegagalan jaringan saat Broadcast dicatat ke log terstruktur (tanpa PII) dan tidak membatalkan respons HTTP yang transaksinya sudah ter-commit di DB.
4. **TDD Vertical Slices (`tests/unit/{approvals,notifications,realtime}/`):**
   - Uji E.164 & 4 template `wa.me`, alur `approved`/`rejected`, `409 PENDING_APPROVAL_EXISTS`, `409 APPROVAL_ALREADY_DECIDED`, `404` anti-IDOR, ketahanan saat Broadcast gagal, serta penolakan PII oleh `BroadcastEventSchema`.

# Selesai Jika
- `npm run lint`, `npm run typecheck`, dan `CI=true npm test` lulus mandiri di branch `feat/be-realtime-approval`.
- Laporkan selesai ke **Koordinator** (jangan mengedit `STATUS.md` atau `package.json`).

# Larangan
- Jangan menyentuh `package.json`, `STATUS.md`, `docs/openapi.yaml`, `src/contracts/**`, `supabase/**`, `src/server/db/**`, `src/server/modules/tickets/**`, atau area Frontend.
