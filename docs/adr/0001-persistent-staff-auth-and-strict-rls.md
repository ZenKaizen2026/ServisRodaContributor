# ADR-0001: Persistent Staff Auth (`@supabase/ssr`) dan Strict RLS (`workshop_members`)

- **Status:** Accepted (Fase 1 — Menunggu Gate 1)
- **Tanggal:** 2026-11-27
- **Pembuat Keputusan:** `arsitek` (diselaraskan dengan PRD V2.1 & `AGENTS.md`)

## Konteks
Dalam draf awal MODUL 1–3, proses *Mechanic Quick-Intake* dirancang tanpa autentikasi sama sekali dengan kebijakan RLS permisif (`USING (true)` / `WITH CHECK (true)` untuk publik). Pendekatan tersebut menimbulkan dua risiko serius:
1. Siapa pun di internet yang mengetahui URL endpoint dapat membuat/mengubah tiket bengkel dan membaca seluruh nomor WhatsApp pelanggan (`anon` table leak).
2. Kebijakan RLS multi-bengkel tidak dapat memisahkan data antar bengkel jika tidak ada identitas pengguna terverifikasi (`auth.uid()`).

Di sisi lain, US-01 mewajibkan waktu input mekanik `< 30 detik` di HP bengkel. Mengharuskan mekanik mengetik email/password setiap kali motor datang akan menghancurkan target `< 30 detik`.

## Keputusan
1. **Persistent Staff Session via `@supabase/ssr`:** Staf/mekanik login **sekali** pada perangkat bengkel melalui `POST /api/auth/login` yang menerbitkan cookie sesi HTTP-only berdurasi panjang (30 hari) dan di-refresh otomatis lewat `src/proxy.ts` (Next.js 16+) atau `src/middleware.ts` (Next.js 15.x).
2. **Verifikasi Server Wajib:** Semua Route Handler staf wajib memanggil `supabase.auth.getUser()` atau `getClaims()`, **dilarang** memakai `getSession()` untuk keputusan otorisasi.
3. **Tabel Keanggotaan `workshop_members` & Strict RLS:** Menambahkan tabel keanggotaan ke-8 (`workshop_members`) yang memetakan `auth.uid()` ke `workshop_id` dan `role`.
4. **Zero `anon` Table Access:** Menjalankan `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;` lalu hanya memberi `GRANT` minimal ke `authenticated` (tanpa `DELETE` di seluruh tabel, dan tanpa `UPDATE` pada `status_logs`/`cost_approvals`), serta helper `private.is_workshop_member(uuid)` (`SECURITY DEFINER SET search_path = ''`).
5. **Pelanggan Tetap Tanpa Login:** Endpoint `GET /api/public/track/[token]` dan `POST /api/public/track/[token]/approvals/[approvalId]` dieksekusi di Route Handler server-only (`SUPABASE_SECRET_KEY`) dan hanya mengembalikan `PublicTicketDto` tanpa `customer_whatsapp`.

## Konsekuensi & Trade-off
- **Positif:** Target intake `< 30 detik` tetap tercapai selama jam operasional karena HP bengkel tetap login; kebocoran tabel ke `anon` tertutup total; isolasi multi-tenant antar bengkel ditegakkan di API dan PostgreSQL RLS sekaligus.
- **Negatif / Biaya:** Memerlukan layar login staf sederhana di sisi Frontend (`POST /api/auth/login`) dan provisioning akun `auth.users` + baris `workshop_members` di `seed.sql` maupun saat onboarding bengkel baru.
- **Sulit Dibalik:** Mengubah skema RLS kembali ke akses `anon` langsung akan mematahkan model keamanan dan seluruh kontrak endpoint `/api/auth/*`.
