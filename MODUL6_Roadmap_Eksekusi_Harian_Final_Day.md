# MODUL 6: Roadmap Eksekusi Harian (30 Nov – 19 Des 2026) & Rencana Final Day Build Session

**Proyek:** ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops  
**Tim:** LumenGnosis-Team  
**Kasus:** Case 2 — Stronger Communities and Everyday Services  
**Kompetisi:** STACK 2026 by GDGoC ITB  
**Tanggal Dokumen:** 27 November 2026  
**Status:** FINAL — untuk pelaksanaan MODUL 7  

---

## 1. Ringkasan Eksekutif MODUL 6

MODUL 6 menyajikan jadwal eksekusi harian granular dari 30 November 2026 hingga 19 Desember 2026, termasuk:

1. **Timeline kompetisi resmi** (Semifinal 30 Nov, Improvement 7–16 Des, Final Day 19 Des).
2. **Jadwal kerja harian granular** per fase dengan pembagian tugas spesifik untuk keempat anggota tim:
   - Adytia Agustiawan (Leader, user research, product scope, English communication)
   - Muhammad Rifky Putra Asisyaefi (Front-end, QR flow, customer UI)
   - Sulis Stiono (Back-end, database, real-time display, deployment)
   - Muhammad Alif Indrastata (Validation, metrics, video, documentation)
3. **Rencana Final Day Build Session** (19 Desember 2026) dengan 3 tugas substantif yang terukur, daftar commit awal, skrip synthetic seed data, dan protokol pengujian metrik lapangan.

Semua jadwal mengikuti handbook STACK 2026: submission Semifinal 30 November 2026, product improvement 7–16 Desember 2026, dan Final Day 19 Desember 2026.

---

## 2. Timeline Kompetisi Resmi STACK 2026

| Fase | Tanggal | Aktivitas Utama | Tanggung Jawab Utama |
|---|---|---|---|
| Semifinal Submission | 30 November 2026, 23:59 WIB | Proposal PDF (maks. 10 halaman konten, English), video 2 menit, signed Declaration of Originality | Semua anggota |
| Improvement Phase | 7–16 Desember 2026 | Perbaikan produk, uji coba lapangan, pengumpulan metrik, perbaikan bugs | Semua anggota |
| Final Day | 19 Desember 2026 | Build session 2–3 tugas substantif, demonstrasi produk, penilaian | Semua anggota |

---

## 3. Pembagian Tugas Per Anggota Tim

| Anggota | Peran Utama | Tanggung Jawab Selama Semifinal | Tanggung Jawab Selama Improvement | Tanggung Jawab Final Day |
|---|---|---|---|---|
| **Adytia Agustiawan** (Leader) | User research, product scope, English communication | Proposal English, koordinasi tim, komunikasi panitia, Declaration of Originality | Koordinasi uji coba lapangan, laporan metrik, presentasi Final Day | Lead presentasi, demonstrasi alur utama, Q&A dengan juri |
| **Muhammad Rifky Putra Asisyaefi** | Front-end, QR flow, customer UI | Intake form, customer tracker UI, halaman pelacakan | Perbaikan UI/UX dari feedback uji coba, mobile responsiveness | Front-end build session, fix usability issue, demo fallback |
| **Sulis Stiono** | Back-end, database, real-time display, deployment | Supabase schema, Server Actions, API Routes, Realtime, Vercel deployment | Realtime stabilization, fallback mode, deployment optimasi | Back-end build session, database fix, deployment check |
| **Muhammad Alif Indrastata** | Validation, metrics, video, documentation | Video 2 menit storyboard, README, dokumentasi, validasi riset | Pengumpulan metrik lapangan, video revisi, deck ≤ 15 slide | Video final, metrik reporting, dokumentasi build session |

---

## 4. Fase 1: Semifinal Submission (Sebelum 30 November 2026)

### 4.1 Minggu 1: 25 November – 1 Desember 2026

| Tanggal | Adytia (Leader) | Rifky (Front-end) | Sulis (Back-end) | Alif (Validation/Video) |
|---|---|---|---|---|
| **Senin 25 Nov** | Finalisasi proposal English (7 seksi), review dengan tim | Susun struktur folder proyek Next.js, buat halaman landing | Siapkan Supabase project, buat database schema (DDL MODUL 3) | Storyboard video 2 menit, siapkan alat rekaman |
| **Selasa 26 Nov** | Review proposal dengan anggota tim, perbaikan | Implementasi Mechanic Intake Form (MODUL 4 wireframe) | Implementasi Server Actions: create-ticket, update-status | Rekam kliping awal proyek untuk video |
| **Rabu 27 Nov** | Finalisasi AI Disclosure, Privacy, Declaration of Originality | Implementasi Customer Tracker page /track/[token] | Implementasi API Routes tickets dan cost-approvals | Edit video draft, tambahkan voiceover English |
| **Kamis 28 Nov** | Review proposal lengkap, check compliance checklist | Integrasi Realtime subscription pada Queue Board | Konfigurasi RLS, test insert/select tiket | Finalisasi video, export 1080p |
| **Jumat 29 Nov** | Export PDF proposal, simpan bukti submit | Uji coba end-to-end intake → board → tracker | Uji coba Realtime status update tanpa refresh | Siapkan Declaration of Originality tanda tangan semua anggota |
| **Sabtu 30 Nov** | **SUBMISSION SEMIFINAL** (proposal PDF, video, declaration) | Backup semua berkas submission | Backup database schema dan kode | Konfirmasi submit, simpan bukti |

### 4.2 Checklist Sebelum Submit 30 November 2026

- [ ] Satu nama tim yang sama dengan registrasi & abstrak: `LumenGnosis-Team`
- [ ] Judul proyek sama di abstrak, proposal, video, dan deck
- [ ] Proposal English, PDF, maks. 10 halaman konten (cover, referensi, deklarasi di luar hitungan)
- [ ] 7 seksi sesuai handbook hadir dan berurutan
- [ ] Declaration of Originality ditandatangani semua anggota, dilampirkan
- [ ] Tidak ada placeholder `[ISI: ...]` tersisa
- [ ] Tidak ada angka/responden/sitasi dibuat-buat
- [ ] Semua fitur diberi status jujur ([IMPLEMENTED / MVP v1], [PLANNED / SEMIFINAL-FINAL], [OUT OF SCOPE v1 / STRETCH GOAL])
- [ ] Bantuan AI material diungkapkan di Section 7 proposal
- [ ] Demo memakai data sintetis/berizin
- [ ] Video ≤ 2 menit, 1080p, English, menunjukkan alur & progres jujur
- [ ] Jadwal mengikuti handbook: submission 30 Nov
- [ ] Simpan bukti submit & salinan exact PDF yang dikirim

---

## 5. Fase 2: Improvement Phase (7–16 Desember 2026)

### 5.1 Minggu 2: 7–13 Desember 2026

| Tanggal | Adytia (Leader) | Rifky (Front-end) | Sulis (Back-end) | Alif (Validation/Video) |
|---|---|---|---|---|
| **Sabtu 7 Des** | Koordinasi jadwal uji coba lapangan ke bengkel mitra | Perbaikan UI intake form berdasarkan feedback | Optimasi query database, indeks tambahan | Siapkan instrumen pengumpulan metrik lapangan |
| **Minggu 8 Des** | Observasi uji coba di bengkel mitra, catatan | Perbaikan customer tracker mobile responsiveness | Implementasi local fallback mode (IndexedDB) | Rekam video uji coba, mulai pengumpulan metrik |
| **Senin 9 Des** | Analisis hasil observasi, revisi scope jika perlu | Perbaikan Queue Board real-time stability | Test Realtime reconnect saat koneksi putus | Catat metrik: waktu input tiket, pertanyaan ulang |
| **Selasa 10 Des** | Koordinasi dengan pemilik bengkel untuk feedback | Implementasi cost approval UI improvements | Backup dan restore database | Update video dengan footage uji coba nyata |
| **Rabu 11 Des** | Revisi proposal jika diperlukan (jika ada kesempatan) | Perbaikan form validasi Zod, error handling | Implementasi synthetic seed data untuk demo | Susun deck presentasi ≤ 15 slide |
| **Kamis 12 Des** | Review progres dengan seluruh tim | Uji coba end-to-end di staging | Uji coba deployment Vercel | Finalisasi metrik laporan uji coba |
| **Jumat 13 Des** | Dokumentasi hasil uji coba, catatan pelajaran | Finalisasi semua halaman UI | Finalisasi semua API Routes dan Server Actions | Siapkan video dan deck untuk Final Day |

### 5.2 Minggu 3: 14–16 Desember 2026

| Tanggal | Adytia (Leader) | Rifky (Front-end) | Sulis (Back-end) | Alif (Validation/Video) |
|---|---|---|---|---|
| **Sabtu 14 Des** | Revisi risiko dan mitigasi berdasarkan uji coba | Fix bugs yang ditemukan selama uji coba | Optimasi performa database dan Realtime | Revisi video berdasarkan feedback tim |
| **Minggu 15 Des** | Persiapan presentasi Final Day, run-through | Persiapan demo script untuk build session | Persiapan deployment dan fallback untuk Final Day | Finalisasi deck, simpan semua bukti uji coba |
| **Senin 16 Des** | Review akhir semua submission materials | Backup kode terbaru ke repository | Backup database dan seed data | Konfirmasi semua anggota siap Final Day |

---

## 6. Fase 3: Final Day Build Session (19 Desember 2026)

### 6.1 Skenario Final Day Build Session

Pada Final Day, tim akan melakukan **3 tugas substantif yang terukur** dalam satu sesi build. Tugas-tugas ini dipilih dari fitur yang sudah di-planned namun belum selesai, atau perbaikan kritis dari uji coba Improvement Phase.

#### Tugas 1: Integrasi Alur Intake → Board → Tracker End-to-End

**Tujuan:** Memastikan alur lengkap dari mekanik membuat tiket hingga pelanggan menerima notifikasi berjalan tanpa putus.

**Kriteria keberhasilan terukur:**
- [ ] Mekanik dapat membuat tiket baru dalam waktu <30 detik
- [ ] Tiket muncul di Queue Board dalam waktu <2 detik setelah dibuat (Realtime)
- [ ] Pelanggan dapat membuka halaman `/track/[token]` dan melihat status yang sama dengan Queue Board
- [ ] Notifikasi WhatsApp dapat dikirim dari Queue Board ke pelanggan

**Penanggung jawab:** Sulis (back-end integrasi), Rifky (front-end UI), Adytia (koordinasi uji coba), Alif (pengukuran waktu)

#### Tugas 2: Perbaikan Usability dari Hasil Uji Coba

**Tujuan:** Memperbaiki satu masalah usability yang ditemukan selama uji coba Improvement Phase.

**Kriteria keberhasilan terukur:**
- [ ] Identifikasi salah satu masalah usability dari catatan uji coba (mis. tombol terlalu kecil, timer mengganggu, teks tidak jelas)
- [ ] Perbaikan diimplementasikan dan di-deploy
- [ ] Uji coba ulang menunjukkan penurunan waktu input atau peningkatan kepuasan mekanik

**Penanggung jawab:** Rifky (UI fix), Alif (validasi hasil perbaikan), Adytia (pengambilan keputusan prioritas)

#### Tugas 3: Demo Fallback dengan Synthetic Seed Data

**Tujuan:** Memastikan demonstrasi dapat dilakukan bahkan jika tidak ada koneksi internet atau bengkel mitra tidak hadir pada Final Day.

**Kriteria keberhasilan terukur:**
- [ ] Skrip synthetic seed data dapat di-import ke database lokal/staging
- [ ] Antrian dan status ditampilkan dari seed data tanpa koneksi internet
- [ ] Semua 3 status utama (ANTRE, DIKERJAKAN, SELESAI) dapat divisualisasikan dalam demo

**Penanggung jawab:** Sulis (database seed), Rifky (UI demo), Alif (dokumentasi fallback)

### 6.2 Daftar Commit Awal Final Day

Sebelum memulai build session Final Day, tim harus mencatat commit awal sebagai baseline:

```bash
# Di repository ServisRoda
git status
git log --oneline -5
git rev-parse HEAD  # Simpan commit hash sebagai baseline Final Day
```

Commit hash baseline akan dicatat dalam dokumentasi Final Day sebagai bukti bahwa build session dimulai dari state yang diketahui.

### 6.3 Skrip Synthetic Seed Data

Berikut adalah skrip SQL untuk generate data sintetis yang dapat digunakan pada Final Day demo:

```sql
-- Skrip Synthetic Seed Data untuk Final Day Demo
-- File: seed_demo.sql

-- Hapus data lama (hanya untuk demo, bukan produksi)
TRUNCATE TABLE status_logs, cost_approvals, ticket_items, service_tickets, mechanics, workshops CASCADE;

-- Workshop demo
INSERT INTO workshops (id, name, phone, address, whatsapp_number, is_active)
VALUES (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'Bengkel Demo ServisRoda',
    '081234567890',
    'Jl. Demo No. 1, Bandar Lampung',
    '6281234567890',
    true
);

-- Mekanik demo
INSERT INTO mechanics (id, workshop_id, name, phone, whatsapp_number, is_active)
VALUES
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Budi Santoso', '081234567891', '6281234567891', true),
    ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Agus Setiawan', '081234567892', '6281234567892', true);

-- Tiket demo dengan berbagai status
INSERT INTO service_tickets (
    id, workshop_id, mechanic_id, ticket_code, license_plate,
    customer_whatsapp, customer_name_initial, complaint,
    ticket_status, queue_number, tracking_token, created_at
)
VALUES
    -- ANTRE
    ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
     'SR-20261219-0001', 'B 1111 AAA', '6281298765431', 'AS', 'Service rutin dan ganti oli',
     'ANTRE', 1, 'token_antre_001', now() - interval '30 minutes'),

    -- DIKERJAKAN
    ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
     'SR-20261219-0002', 'B 2222 BBB', '6281298765432', 'RH', 'Bocor rem depan',
     'DIKERJAKAN', 2, 'token_dikerjakan_002', now() - interval '20 minutes'),

    -- MENUNGGU_SPAREPART
    ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc',
     'SR-20261219-0003', 'B 3333 CCC', '6281298765433', 'MK', 'Ganti kopling',
     'MENUNGGU_SPAREPART', 3, 'token_sparepart_003', now() - interval '15 minutes'),

    -- MENUNGGU_APPROVAL_BIAYA
    ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
     'SR-20261219-0004', 'B 4444 DDD', '6281298765434', 'LP', 'Service rutin, found kerusakan tambahan',
     'MENUNGGU_APPROVAL_BIAYA', 4, 'token_approval_004', now() - interval '10 minutes'),

    -- SELESAI
    ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc',
     'SR-20261219-0005', 'B 5555 EEE', '6281298765435', 'TS', 'Service rutin',
     'SELESAI', 5, 'token_selesai_005', now() - interval '5 minutes'),

    -- DIAMBIL
    ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
     'SR-20261219-0006', 'B 6666 FFF', '6281298765436', 'WA', 'Ganti ban',
     'DIAMBIL', 6, 'token_diambil_006', now() - interval '2 minutes');

-- Cost approval demo untuk tiket MENUNGGU_APPROVAL_BIAYA
INSERT INTO cost_approvals (
    id, service_ticket_id, additional_cost_amount, description,
    approval_status, customer_decided_at, created_at
)
VALUES
    ('44444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111',
     150000, 'Ganti rem depan karena aus total', 'pending', null, now() - interval '10 minutes');

-- Status logs untuk audit trail demo
INSERT INTO status_logs (
    id, service_ticket_id, previous_status, new_status, changed_by, changed_at_note, created_at
)
VALUES
    ('55555555-5555-5555-5555-555555555555', 'dddddddd-dddd-dddd-dddd-dddddddddddd', NULL, 'ANTRE', 'Budi Santoso', 'Tiket baru masuk antrean', now() - interval '30 minutes'),
    ('66666666-6666-6666-6666-666666666666', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'ANTRE', 'DIKERJAKAN', 'Budi Santoso', 'Pekerjaan dimulai', now() - interval '20 minutes'),
    ('77777777-7777-7777-7777-777777777777', 'ffffffff-ffff-ffff-ffff-ffffffffffff', 'ANTRE', 'DIKERJAKAN', 'Agus Setiawan', 'Pekerjaan dimulai', now() - interval '15 minutes'),
    ('88888888-8888-8888-8888-888888888888', 'ffffffff-ffff-ffff-ffff-ffffffffffff', 'DIKERJAKAN', 'MENUNGGU_SPAREPART', 'Agus Setiawan', 'Menunggu sparepart tiba', now() - interval '12 minutes');
```

### 6.4 Protokol Pengujian Metrik Lapangan

Selama uji coba Improvement Phase (7–16 Desember), tim akan mengumpulkan metrik berikut:

| Metrik | Definisi | Metode Pengukuran | Target |
|---|---|---|---|
| Waktu input tiket | Waktu dari membuka form intake hingga submit tiket | Stopwatch atau timestamp dalam sistem | <30 detik |
| Jumlah pertanyaan ulang | Jumlah kali pelanggan bertanya status ke bengkel | Catatan mekanik selama uji coba | Turun ≥ 50% dibanding baseline |
| Akurasi ETA | Selisih estimasi selesai dengan waktu selesai nyata | Bandingkan ready_at dengan estimasi | Selisih < 1 jam |
| Tingkat respons approval biaya | Persentase pelanggan yang merespons tautan approval | Jumlah approved + rejected / total approval dikirim | ≥ 70% |
| Status inquiry reduction | Jumlah pesan WhatsApp status dari pelanggan | Catatan WhatsApp bengkel | Turun ≥ 50% |

**Protokol pengumpulan:**
1. Baseline dikumpulkan sebelum uji coba (3 hari observasi di bengkel mitra).
2. Selama uji coba (7 hari), metrik dicatat harian.
3. Laporan metrik disajikan pada Final Day dalam deck presentasi.

---

## 7. Checklist Persiapan Final Day (19 Desember 2026)

Sebelum Final Day dimulai, tim harus memastikan:

- [ ] Deployment yang dapat diakses (Vercel production URL)
- [ ] Konfigurasi local fallback / offline-ready demo mode
- [ ] Instruksi setup dalam README
- [ ] Synthetic seed data siap di-import
- [ ] Commit awal tercatat sebagai baseline
- [ ] Daftar fitur belum selesai (dicatat untuk transparansi juri)
- [ ] Video demo 2 menit siap diputar
- [ ] Deck presentasi maks. 15 slide
- [ ] Laporan metrik uji coba siap disajikan
- [ ] Semua anggota memahami kontribusi masing-masing

---

## 8. Gantt Chart Ringkasan (ASCII)

```
Timeline: 30 Nov 2026 – 19 Des 2026
=====================================

Minggu 1 (25 Nov – 1 Des):  [==========] Semifinal Submission
                              30 Nov: SUBMISSION DEADLINE

Minggu 2 (7 Des – 13 Des):  [==========] Improvement Phase
                              Uji coba lapangan, pengumpulan metrik

Minggu 3 (14 Des – 16 Des): [====] Perbaikan & persiapan Final Day

Final Day (19 Des):         [====] Build Session 3 tugas substantif
```

---

## 9. Kesimpulan MODUL 6

MODUL 6 telah menyelesaikan:

1. **Timeline kompetisi resmi** STACK 2026: Semifinal 30 November, Improvement 7–16 Desember, Final Day 19 Desember 2026.
2. **Pembagian tugas spesifik** untuk keempat anggota tim (Adytia, Rifky, Sulis, Alif) selama semua fase kompetisi.
3. **Jadwal kerja harian granular** dari 25 November hingga 19 Desember 2026.
4. **Rencana Final Day Build Session** dengan 3 tugas substantif yang terukur: integrasi alur end-to-end, perbaikan usability dari uji coba, dan demo fallback dengan synthetic seed data.
5. **Daftar commit awal** sebagai baseline Final Day.
6. **Skrip synthetic seed data** lengkap untuk demonstrasi tanpa ketergantungan koneksi internet.
7. **Protokol pengujian metrik lapangan** dengan 5 metrik utama dan targetnya.
8. **Checklist persiapan Final Day** untuk memastikan semua siap sebelum penilaian.

Langkah selanjutnya adalah eksekusi **MODUL 7: Draf Proposal Resmi (Bahasa Inggris, Maks. 10 Halaman) & Naskah Video Demo 2 Menit**, yang akan menyajikan proposal lengkap 7 seksi sesuai standar penilaian STACK 2026 dan naskah storyboard/voiceover video 2 menit.

---