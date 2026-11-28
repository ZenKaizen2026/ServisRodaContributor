# Catatan Pasca-Rilis MVP v1 (Improvement Phase & Final Day STACK 2026)

File ini adalah pengingat untuk **Koordinator** agar mengusulkan tahapan hardening & peningkatan versi kepada Owner (**Muhammad Rifky Putra Asisyaefi**) segera setelah **MVP v1 (Semifinal 30 November 2026)** selesai dan disetujui pada Gate 2.

---

## Poin yang Wajib Diingatkan & Ditawarkan ke Owner (7–19 Desember 2026)

1. **Implementasi Fitur `[PLANNED / SEMIFINAL-FINAL]` (T12 — Improvement Phase 7–16 Des 2026):**
   - `GET /api/dashboard/summary` (**US-05**): ringkasan harian pemilik bengkel (jumlah tiket per status hari ini + total biaya tambahan disetujui).
   - `GET /api/history?license_plate=` (**US-06**): pencarian riwayat servis berdasarkan plat nomor untuk staf/pemilik, serta opsi token verifikasi riwayat pelanggan tanpa login.
   - Transisi pembatalan tiket (`ANTRE` → `DIBATALKAN`) dan mekanisme pengingat berkala menggunakan tabel `service_reminders`.
   - Dukungan *offline queue sync* di Frontend berpasangan dengan header `X-Idempotency-Key` Backend (Flowchart 3 MODUL 2).

2. **Audit Keamanan & Ketahanan Lanjutan (Fresh-Context Sebelum Final Day):**
   - Jalankan ulang audit **Fresh-Context** (`qa-auditor`) terhadap seluruh fitur tambahan Improvement Phase.
   - Periksa ulang OWASP Top 10: **IDOR / Broken Access Control**, **Mass Assignment**, **Rate Limiting** pada `/api/public/track/[token]`, **Zero Raw PII** di seluruh log/payload, serta **Anti Test-Cheating**.
   - Uji *drift* antara implementasi aktual dengan `docs/ARCHITECTURE.md` dan `docs/openapi.yaml`.

3. **Kesiapan Uji Lapangan & Cadangan Demo Final Day (19 Desember 2026):**
   - Validasi performa intake `<30 detik` dengan koneksi seluler tidak stabil (*throttled 3G test*).
   - Verifikasi skrip reset & seeding cepat `supabase/seed.sql` (target `<3 menit` siap demo dengan data sintetis tanpa PII asli).
   - Pastikan seluruh klaim fitur di proposal/deck Final Day tetap mematuhi label kejujuran STACK 2026 (`[IMPLEMENTED / MVP v1]`, `[PLANNED / SEMIFINAL-FINAL]`, `[OUT OF SCOPE v1 / STRETCH GOAL]`).

4. **Siklus Update Versi Berkelanjutan (v1.1, v1.2, dst.):**
   - Setiap masukan dari juri Semifinal atau uji bengkel mitra di-triage lebih dulu ke `[KRITIS/SECURITY]`, `[BUG/PERFORMANCE]`, `[FEATURE REQUEST]`, atau `[TOLAK/TUNDA]` sebelum mengubah `PRD_BACKEND_SERVISRODA.md`, `docs/openapi.yaml`, lalu dieksekusi dengan siklus *TDD → Audit QA → Gate Persetujuan Owner*.
