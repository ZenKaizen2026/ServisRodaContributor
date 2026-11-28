# Pre-Push Checklist (Tim Frontend ↔ Backend ServisRoda)

Dokumen ini berisi hal-hal yang **wajib dikonfirmasi dan disepakati tim** sebelum branch frontend di-push ke remote atau digabung ke `main`.

## 1. Lokasi Aplikasi Frontend (`APP_DIR`)
- [ ] Konfirmasi struktur monorepo final: saat ini seluruh kode frontend berada di `frontend/` (sejajar dengan `backend/`). Pastikan pipeline deploy (Vercel Root Directory = `frontend` atau root) sudah disesuaikan.

## 2. Penyelarasan Kontrak Bersama (`types/database.ts` & `lib/validations/ticket.schema.ts`)
- [ ] Kedua file masih bertanda `DRAF LOKAL - sepakati dengan backend sebelum push`.
- [ ] Bandingkan dan sepakati perbedaan dengan kontrak aktual backend di `backend/src/contracts/`:
  - Panjang `customer_name_initial`: draf FE maks `50` karakter (MODUL 4/5) vs BE maks `40` karakter (`backend/src/contracts/ticket.ts`).
  - Panjang `complaint`: draf FE maks `200` karakter (MODUL 4/5) vs BE maks `500` karakter (`backend/src/contracts/ticket.ts`).
  - Format `customer_whatsapp`: draf FE menerima angka awalan `62` (`628...` / `62...`) vs `IndonesianPhoneE164Schema` di BE (`^628\d{8,12}$`).

## 3. Penyelarasan Jalur Live (`supabase-repository.ts` vs Backend API + Private Broadcast)
- [ ] Jalur `NEXT_PUBLIC_USE_MOCK=false` (`frontend/lib/data/supabase-repository.ts` & `backend-actions-bridge.ts`) **BELUM TERUJI** tanpa kredensial Supabase.
- [ ] Sepakati mekanisme integrasi live bersama backend:
  - Draf instruksi awal memakai `postgres_changes` + pembungkus Server Actions (`lib/actions/*`).
  - Backend aktual di `backend/` menonaktifkan akses langsung tabel untuk `anon` (`REVOKE ALL`) dan menyediakan HTTP Route Handlers (`/api/tickets`, `/api/public/track/[token]`, dll.) + Supabase Private Broadcast (`{ config: { private: true } }`).
  - Sebelum switch ke live, putuskan apakah `supabase-repository.ts` diganti/dilengkapi dengan `api-repository.ts` yang memanggil endpoint `/api/**` backend atau dihubungkan ke Server Actions.

## 4. Keputusan Produk yang Masih Terbuka
- [ ] **Perilaku penolakan biaya (`REJECTION_BEHAVIOR`):** saat ini default `"RETURN_TO_DIKERJAKAN"` (selaras MODUL 2, MODUL 3, dan `backend/src/contracts/approval.ts`). Konfirmasi apakah tetap `"RETURN_TO_DIKERJAKAN"` atau diganti `"STAY_AND_WAIT_MECHANIC"` di `frontend/lib/constants/ticket-state.ts`.
- [ ] **Akses `/intake` & `/board`:** saat ini terbuka tanpa login (`TODO: tanya tim soal PIN`). Konfirmasi apakah perlu PIN ringan atau layar login staf (`POST /api/auth/login`) saat live.
- [ ] **Bahasa UI final untuk demo/video:** seluruh string UI dipusatkan di `frontend/lib/constants/ui-text.ts` (saat ini Bahasa Indonesia).

## 5. Environment & Keamanan Sebelum Push
- [ ] Pastikan `.env` dan `.env.local` **tidak pernah** ter-commit (`git status` bersih dari `.env*` selain `.env.example`).
- [ ] Isi `NEXT_PUBLIC_WORKSHOP_WA`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` secara aman di `.env.local` / Vercel saat deploy.
- [ ] Verifikasi `NEXT_PUBLIC_USE_MOCK=false` hanya diaktifkan setelah integrasi backend selesai diuji.

## 6. Urutan Push Branch Bertumpuk (Jika Diminta Push ke Remote)
Push secara berurutan dari dasar tumpukan ke atas agar PR/diff tiap tahap tetap bersih:
1. `feat/fe-scaffold-design-system`
2. `feat/fe-customer-tracker-approval`
3. `feat/fe-mechanic-intake-form`
4. `feat/fe-kanban-board`
5. `test/fe-integration-and-fallback`
