# MODUL 4: Blueprint UI/UX, Wireframe ASCII, & Spesifikasi Komponen Frontend

**Proyek:** ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops  
**Tim:** LumenGnosis-Team  
**Kasus:** Case 2 — Stronger Communities and Everyday Services  
**Kompetisi:** STACK 2026 by GDGoC ITB  
**Tanggal Dokumen:** 27 November 2026  
**Status:** FINAL — untuk pelaksanaan MODUL 5 hingga MODUL 7  

---

## 1. Ringkasan Eksekutif MODUL 4

MODUL 4 menyajikan desain antarmuka pengguna (UI/UX) lengkap untuk ServisRoda MVP v1, termasuk:

1. **Wireframe ASCII detail** untuk 4 antarmuka utama:
   - Mechanic Quick-Intake Form (input tiket <30 detik)
   - Workshop Kanban / Queue Board (papan antrian real-time mekanik)
   - Customer Zero-Install Live Tracker & Cost Approval Page (`/track/[token]`, tanpa login)
   - Service History & Periodic Reminder Lookup (pencarian riwayat berdasarkan plat nomor) **[PLANNED / SEMIFINAL-FINAL]**

2. **Spesifikasi komponen frontend** untuk setiap antarmuka, termasuk layout mobile & tablet, elemen visual, dan interaksi.

3. **Design system** (warna, tipografi, ikon, spacing) yang konsisten di semua antarmuka.

Semua antarmuka dirancang mobile-first karena mekanik dan pelanggan menggunakan smartphone. Tidak ada autentikasi pelanggan dalam v1; akses pelanggan melalui tracking token unik.

---

## 2. Design System ServisRoda

### 2.1 Palet Warna

| Nama | Hex | Penggunaan |
|---|---|---|
| Primary | `#0F766E` (Teal 700) | Tombol utama, header, brand |
| Primary Dark | `#115E59` | Hover state tombol utama |
| Secondary | `#6B7280` (Gray 500) | Teks sekundari, border lembut |
| Background | `#F9FAFB` (Gray 50) | Background halaman |
| Surface | `#FFFFFF` | Kartu, modal, form |
| Success | `#15803D` (Green 700) | Status selesai, tombol setuju |
| Warning | `#D97706` (Amber 600) | Status antre, peringatan |
| Error | `#B91C1C` (Red 600) | Status ditolak, error |
| Info | `#1D4ED8` (Blue 700) | Status dikerjakan, notifikasi |
| Muted | `#9CA3AF` (Gray 400) | Teks non-aktif, placeholder |

### 2.2 Warna Status Tiket

| Status | Warna | Ikon | Keterangan |
|---|---|---|---|
| `ANTRE` | `#FBBF24` (Amber 400) | ⏳ | Menunggu antrian |
| `DIKERJAKAN` | `#3B82F6` (Blue 500) | 🔧 | Sedang dikerjakan |
| `MENUNGGU_SPAREPART` | `#F59E0B` (Amber 500) | ⏸️ | Menunggu sparepart |
| `MENUNGGU_APPROVAL_BIAYA` | `#EF4444` (Red 500) | ❓ | Menunggu persetujuan biaya |
| `SELESAI` | `#22C55E` (Green 500) | ✅ | Selesai, siap diambil |
| `DIAMBIL` | `#6B7280` (Gray 500) | 📦 | Telah diambil |
| `DIBATALKAN` | `#9CA3AF` (Gray 400) | ❌ | Dibatalkan |

### 2.3 Tipografi

| Elemen | Font | Ukuran | Berat |
|---|---|---|---|
| Heading 1 | Inter / System Sans | 24px | 700 |
| Heading 2 | Inter / System Sans | 20px | 600 |
| Body | Inter / System Sans | 16px | 400 |
| Caption | Inter / System Sans | 14px | 400 |
| Label form | Inter / System Sans | 14px | 500 |
| Nomor antrian besar | Inter / System Sans | 32px | 700 |
| Kode tiket | Inter / System Sans | 18px | 600 (monospace-ish) |

### 2.4 Spacing & Border Radius

| Elemen | Nilai |
|---|---|
| Container padding (mobile) | 16px |
| Container padding (tablet) | 24px |
| Gap antar elemen | 12px, 16px, 24px |
| Border radius kartu | 12px |
| Border radius tombol | 8px |
| Border radius input | 8px |
| Shadow kartu | 0 1px 3px rgba(0,0,0,0.1) |

---

## 3. Antarmuka 1 — Mechanic Quick-Intake Form

### 3.1 Tujuan

Mekanik membuat tiket servis baru dengan plat nomor, nomor WhatsApp, dan keluhan singkat dalam waktu di bawah 30 detik. Tidak perlu login.

### 3.2 Wireframe ASCII — Mobile View

```
┌─────────────────────────────────────────────────────────────┐
│ ◀ ServisRoda          [Bengkel Contoh Jaya]        ⋮        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│            T I K E T   S E R V I S   B A R U               │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Plat Nomor Motor                                    │   │
│  │ [ B  _ _ _ _  _ _ _ ]  [Coba Lagi]                  │   │
│  │                                                       │   │
│  │ Nomor WhatsApp Pelanggan                            │   │
│  │ [ 62 8 _ _ _ _ _ _ _ _ _ _ ]                        │   │
│  │                                                       │   │
│  │ Nama / Inisial Pelanggan (Opsional)                 │   │
│  │ [ _________________________________ ]               │   │
│  │                                                       │   │
│  │ Keluhan Singkat                                     │   │
│  │ [ _________________________________________________ ]│   │
│  │ [ Bocor rem, service rutin, ganti ban, ... ]        │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  [Timer: 00:28]                                             │
│                                                             │
│           [ BUAT TIKET  ← 30 detik ]                        │
│           (Warna hijau, lebar penuh, tombol besar)          │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 3.3 Wireframe ASCII — Tablet View

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ ◀ ServisRoda                    Bengkel Contoh Jaya          [Pengaturan]   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│           ┌─────────────────────────────────────────────────────┐           │
│           │                    TIKET SERVIS BARU                │           │
│           │                                                     │           │
│           │  Plat Nomor: [ B _ _ _ _  _ _ _ ]                  │           │
│           │                                                     │           │
│           │  WhatsApp: [ 62 8 _ _ _ _ _ _ _ _ _ _ ]            │           │
│           │                                                     │           │
│           │  Nama/Inisial: [ _________________________ ]        │           │
│           │                                                     │           │
│           │  Keluhan:                                           │           │
│           │  [ _______________________________________________ ]│           │
│           │                                                     │           │
│           │  [ Timer: 00:25 ]                                   │           │
│           │                                                     │           │
│           │           [ BUAT TIKET — Lebih cepat dari 30 detik ]│           │
│           └─────────────────────────────────────────────────────┘           │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 3.4 Spesifikasi Komponen

| Komponen | Jenis | Spesifikasi | Validasi | Label Fitur |
|---|---|---|---|---|
| Header | App bar | Kembali, nama bengkel, menu tambahan | — | [IMPLEMENTED / MVP v1] |
| Plat Nomor | Text Input | Uppercase otomatis, format `B 1234 ABC`, max 12 karakter | Wajib, format plat valid | [IMPLEMENTED / MVP v1] |
| Nomor WhatsApp | Text Input | Prefix `62`, max 15 digit, hanya angka | Wajib, nomor Indonesia | [IMPLEMENTED / MVP v1] |
| Nama/Inisial | Text Input | Opsional, max 50 karakter | Opsional | [IMPLEMENTED / MVP v1] |
| Keluhan | Textarea | Max 200 karakter, saran cepat (bocor rem, service rutin, ganti ban, usw.) | Wajib | [IMPLEMENTED / MVP v1] |
| Timer | Display | Hitung mundur dari 30 detik, peringatan merah di 5 detik terakhir | — | [IMPLEMENTED / MVP v1] |
| Tombol Buat Tiket | Button | Lebar penuh, warna hijau, teks "BUAT TIKET", disabled saat form tidak valid | — | [IMPLEMENTED / MVP v1] |
| Notifikasi Sukses | Toast/Alert | Menampilkan kode tiket dan nomor antrian setelah submit | — | [IMPLEMENTED / MVP v1] |

### 3.5 Alur Interaksi

1. Mekanik buka halaman intake (tanpa login).
2. Form ditampilkan dengan 4 input: plat nomor, WhatsApp, nama/inisial, keluhan.
3. Timer 30 detik dimulai saat halaman dimuat.
4. Mekanik mengisi semua field wajib.
5. Tombol "BUAT TIKET" aktif setelah semua field valid.
6. Setelah klik, sistem generate `ticket_code`, `tracking_token`, `queue_number`, dan menyimpan ke Supabase.
7. Tampilkan notifikasi sukses dengan kode tiket dan nomor antrian.
8. Opsional: mekanik dapat langsung buka papan antrian atau buat tiket baru.

---

## 4. Antarmuka 2 — Workshop Kanban / Queue Board

### 4.1 Tujuan

Mekanik melihat semua antrian servis di satu layar dengan status warna-warna, dapat mengubah status dengan satu ketuk, dan mengirim notifikasi WhatsApp ke pelanggan.

### 4.2 Wireframe ASCII — Mobile View

```
┌─────────────────────────────────────────────────────────────┐
│ ◀ ServisRoda          Antrian Hari Ini: 12        ⋮         │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Antre (2)    Dikerjakan (1)    Menunggu (1)    Selesai (2)│
│  ───────      ─────────         ─────────       ────────   │
│                                                                 │
│  [SR-001]   [SR-002]   [SR-003]    [SR-005]     [SR-006]   │
│  B 1234 ABC  B 5678 DEF B 9999 XYZ B 1111 QWE   B 2222 RTY │
│  Antre #1   Dikerjakan  Menunggu   Selesai      Selesai    │
│  08:15      08:30       Sparepart  09:00        09:20      │
│                                                                 │
│  [Ketik ke DIKERJAKAN]  [Kirim WA]   [Kirim WA]  [Diambil]   │
│                                                                 │
│                                                             │
│                                                             │
│                                                             │
│           [ + Tambah Tiket Baru ]                           │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 4.3 Wireframe ASCII — Tablet View (Kanban Lanes)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ ◀ ServisRoda                    Papan Antrian Bengkel                  ⋮   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │   ANTRE (2)  │  │ DIKERJAKAN   │  │ MENUNGGU     │  │   SELESAI    │   │
│  │              │  │     (1)      │  │   SPAREPART  │  │     (2)      │   │
│  │              │  │              │  │     (1)      │  │              │   │
│  │              │  │              │  │              │  │              │   │
│  │ ┌─────────┐  │  │ ┌─────────┐  │  │ ┌─────────┐  │  │ ┌─────────┐  │   │
│  │ │ SR-001  │  │  │ │ SR-002  │  │  │ │ SR-003  │  │  │ │ SR-005  │  │   │
│  │ │ B 1234  │  │  │ │ B 5678  │  │  │ │ B 9999  │  │  │ │ B 1111  │  │   │
│  │ │ ABC     │  │  │ │ DEF     │  │  │ │ XYZ     │  │  │ │ QWE     │  │   │
│  │ │ #1      │  │  │ │ #2      │  │  │ │ #3      │  │  │ │ #5      │  │   │
│  │ │ 08:15   │  │  │ │ 08:30   │  │  │ │ 08:45   │  │  │ │ 09:00   │  │   │
│  │ │         │  │  │ │         │  │  │ │         │  │  │ │         │  │   │
│  │ │ [Dikerjakan]│ │  │ [Selesai]│  │  │ │ [Sparepart Tiba]│ │   │   │
│  │ │ [Kirim WA]  │ │  │ [Kirim WA]│  │  │ │ [Kirim WA]    │ │   │   │
│  │ └─────────┘  │  │ └─────────┘  │  │ └─────────┘  │  │ └─────────┘  │   │
│  │              │  │              │  │              │  │              │   │
│  │ ┌─────────┐  │  │              │  │              │  │ ┌─────────┐  │   │
│  │ │ SR-004  │  │  │              │  │              │  │ │ SR-006  │  │   │
│  │ │ B 3333  │  │  │              │  │              │  │ │ B 2222  │  │   │
│  │ │ RTY     │  │  │              │  │              │  │ │ RTY     │  │   │
│  │ │ #4      │  │  │              │  │              │  │ │ #6      │  │   │
│  │ │ 08:40   │  │  │              │  │              │  │ │ 09:20   │  │   │
│  │ │         │  │  │              │  │              │  │ │         │  │   │
│  │ │ [Dikerjakan]│ │  │              │  │              │  │ │ [Diambil]│ │   │
│  │ │ [Kirim WA]  │ │  │              │  │              │  │ │ [Kirim WA]│ │   │
│  │ └─────────┘  │  │              │  │              │  │ └─────────┘  │   │
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘   │
│                                                                             │
│  [ + Tambah Tiket Baru ]                                                    │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 4.4 Spesifikasi Komponen

| Komponen | Jenis | Spesifikasi | Aksi | Label Fitur |
|---|---|---|---|---|
| Header Board | App bar | Judul, jumlah antrian hari ini, menu | — | [IMPLEMENTED / MVP v1] |
| Lanes (Kolom) | 4-6 kolom | ANTRE, DIKERJAKAN, MENUNGGU_SPAREPART, MENUNGGU_APPROVAL_BIAYA, SELESAI, DIAMBIL | Drag/drop atau klik tombol transisi | [IMPLEMENTED / MVP v1] |
| Card Tiket | Kartu per tiket | Kode tiket, plat nomor, nomor antrian, waktu masuk, status, tombol aksi | Klik untuk detail | [IMPLEMENTED / MVP v1] |
| Tombol Transisi | Tombol kecil | "Dikerjakan", "Selesai", "Diambil", "Sparepart Tiba", "Biaya Disetujui" | Ubah status tiket | [IMPLEMENTED / MVP v1] |
| Tombol Kirim WA | Tombol ikon | Ikon WhatsApp, kirim tautan `/track/[token]` ke pelanggan | Buka `wa.me` dengan template pesan | [IMPLEMENTED / MVP v1] |
| Tombol Tambah Tiket | Tombol melayang | "+ Tambah Tiket", lebar penuh di bawah | Arahkan ke Mechanic Intake Form | [IMPLEMENTED / MVP v1] |
| Indikator Real-time | Badge | "Live" dengan titik hijau berkedip | Supabase Realtime terhubung | [IMPLEMENTED / MVP v1] |

### 4.5 Alur Interaksi

1. Mekanik buka papan antrian, semua tiket ditampilkan dalam lane sesuai status.
2. Setiap kartu tiket menampilkan kode, plat nomor, nomor antrian, dan waktu masuk.
3. Mekanik klik tombol transisi pada kartu (mis. "Mulai Pekerjaan" untuk mengubah ANTRE → DIKERJAKAN).
4. Status berubah di database dan semua layar terupdate secara real-time via Supabase Realtime.
5. Mekanik klik "Kirim WA" untuk membuka tautan WhatsApp dengan pesan template yang berisi kode tiket dan status terbaru.
6. Jika sparepart tidak tersedia, mekanik klik "Menunggu Sparepart" dan pelanggan mendapatkan notifikasi.
7. Jika kerusakan tambahan ditemukan, mekanik buka halaman cost approval dari kartu tiket.

---

## 5. Antarmuka 3 — Customer Zero-Install Live Tracker & Cost Approval Page

### 5.1 Tujuan

Pelanggan melacak status servis motor secara real-time dan menyetujui/tolak biaya tambahan melalui tautan `/track/[token]` tanpa perlu login atau instalasi aplikasi.

### 5.2 Wireframe ASCII — Mobile View (Halaman Pelacakan)

```
┌─────────────────────────────────────────────────────────────┐
│                    ServisRoda — Pelacakan                  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│            Tiket: SR-001           Antre: #1               │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Plat Nomor: B 1234 ABC                            │   │
│  │  Keluhan: Service rutin dan ganti oli              │   │
│  │                                                     │   │
│  │  STATUS SAAT INI                                    │   │
│  │                                                     │   │
│  │  ⏳ ANTRE              ⏳ Sedang Dikerjakan         │   │
│  │  ⏸️ Menunggu Sparepart ❓ Menunggu Approval Biaya   │   │
│  │  ✅ Selesai           📦 Diambil                    │   │
│  │                                                     │   │
│  │  [●] Antre — 08:15 WIB                              │   │
│  │  [○] Dikerjakan — Belum dimulai                     │   │
│  │  [○] Selesai — Belum                                │   │
│  │  [○] Diambil — Belum                                │   │
│  │                                                     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  Estimasi selesai: 09:30 WIB (perkiraan bengkel)           │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  RINCIAN BIAYA TAMBAHAN (Jika ada)                  │   │
│  │                                                     │   │
│  │  Ganti Rem Depan — Rp 150.000                       │   │
│  │  Apakah Anda menyetujui biaya ini?                  │   │
│  │                                                     │   │
│  │  [ Setuju ]      [ Tolak ]                          │   │
│  │                                                     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  [ Hubungi Bengkel via WhatsApp ]                          │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 5.3 Wireframe ASCII — Mobile View (Halaman Persetujuan Biaya)

```
┌─────────────────────────────────────────────────────────────┐
│              Persetujuan Biaya Tambahan                    │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Tiket: SR-001          Plat: B 1234 ABC                   │
│                                                             │
│  Bengkel menemukan kerusakan tambahan pada motor Anda.     │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  RINCIAN                                            │   │
│  │                                                     │   │
│  │  • Ganti Rem Depan (pasang baru)                    │   │
│  │    Estimasi: Rp 150.000                             │   │
│  │                                                     │   │
│  │  • Cakram Rem (jika perlu penggantian)              │   │
│  │    Estimasi: Rp 200.000                             │   │
│  │                                                     │   │
│  │  Total Estimasi Tambahan: Rp 350.000                │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  Pekerjaan tambahan tidak akan dilanjutkan sebelum        │
│  Anda memberikan persetujuan.                              │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                                                     │   │
│  │           [ SETUJU BIAYA TAMBAHAN ]                 │   │
│  │                                                     │   │
│  │           [ TOLAK BIAYA TAMBAHAN ]                  │   │
│  │                                                     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  [ Kembali ke Pelacakan Status ]                            │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 5.4 Spesifikasi Komponen

| Komponen | Jenis | Spesifikasi | Aksi | Label Fitur |
|---|---|---|---|---|
| Header Tracking | App bar | Judul "Pelacakan", kode tiket, nomor antrian | — | [IMPLEMENTED / MVP v1] |
| Info Tiket | Kartu | Plat nomor, keluhan singkat, nomor antrian | — | [IMPLEMENTED / MVP v1] |
| Timeline Status | Timeline vertikal | 6 status dengan lingkaran (terisi = telah tercapai, kosong = belum) | — | [IMPLEMENTED / MVP v1] |
| Status Saat Ini | Badge besar | Warna sesuai status, teks status lengkap | — | [IMPLEMENTED / MVP v1] |
| Estimasi Selesai | Teks | Waktu estimasi dari bengkel (label: perkiraan) | — | [IMPLEMENTED / MVP v1] |
| Cost Approval Card | Kartu | Rincian biaya tambahan, total estimasi, tombol Setuju/Tolak | Klik Setuju/Tolak | [IMPLEMENTED / MVP v1] |
| Tombol Setuju | Button | Warna hijau, lebar penuh, "SETUJU BIAYA TAMBAHAN" | Update cost_approvals → approved | [IMPLEMENTED / MVP v1] |
| Tombol Tolak | Button | Warna merah, lebar penuh, "TOLAK BIAYA TAMBAHAN" | Update cost_approvals → rejected | [IMPLEMENTED / MVP v1] |
| Tombol Hubungi WA | Button | Ikon WhatsApp, buka `wa.me/[nomor bengkel]` | Buka WhatsApp bengkel | [IMPLEMENTED / MVP v1] |
| Notifikasi Sukses | Toast | "Terima kasih! Persetujuan telah dicatat" setelah klik | — | [IMPLEMENTED / MVP v1] |

### 5.5 Alur Interaksi

1. Pelanggan menerima tautan WhatsApp dari bengkel berisi `/track/[token]`.
2. Pelanggan buka tautan di browser ponsel (tanpa login, tanpa instalasi aplikasi).
3. Halaman menampilkan kode tiket, nomor antrian, plat nomor, keluhan, dan status saat ini.
4. Timeline status menunjukkan langkah mana yang telah tercapai dan yang belum.
5. Jika ada biaya tambahan, kartu persetujuan ditampilkan dengan rincian dan tombol Setuju/Tolak.
6. Pelanggan klik Setuju atau Tolak; status cost_approvals diupdate dan tiket berubah otomatis.
7. Setelah keputusan, ditampilkan notifikasi sukses dan opsi kembali ke pelacakan.
8. Saat status berubah ke SELESAI, pelanggan menerima notifikasi WhatsApp otomatis (dikirim sistem).

---

## 6. Antarmuka 4 — Service History & Periodic Reminder Lookup

### 6.1 Tujuan

Pelanggan atau pemilik bencikel mencari riwayat servis motor berdasarkan plat nomor dengan token verifikasi. **[PLANNED / SEMIFINAL-FINAL]** — tidak ada dalam v1 tetapi wireframe sudah disiapkan.

### 6.2 Wireframe ASCII — Mobile View

```
┌─────────────────────────────────────────────────────────────┐
│              Riwayat Servis Motor                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Masukkan Plat Nomor Motor                          │   │
│  │  [ B _ _ _ _  _ _ _ ]                               │   │
│  │                                                     │   │
│  │  Token Verifikasi (Diterima via WhatsApp)           │   │
│  │  [ ____________________________________ ]           │   │
│  │                                                     │   │
│  │           [ CARI RIWAYAT ]                          │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  (Setelah dicari)                                           │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Riwayat Servis — B 1234 ABC                        │   │
│  │                                                     │   │
│  │  ┌─────────────────────────────────────────────┐   │   │
│  │  │  Tiket SR-001 — 10 Nov 2026                 │   │   │
│  │  │  Status: Diambil                            │   │   │
│  │  │  Keluhan: Service rutin dan ganti oli       │   │   │
│  │  │  Biaya: Rp 120.000                          │   │   │
│  │  └─────────────────────────────────────────────┘   │   │
│  │                                                     │   │
│  │  ┌─────────────────────────────────────────────┐   │   │
│  │  │  Tiket SR-005 — 05 Des 2026                 │   │   │
│  │  │  Status: Selesai                            │   │   │
│  │  │  Keluhan: Ganti rem depan                   │   │   │
│  │  │  Biaya: Rp 150.000                          │   │   │
│  │  └─────────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 6.3 Spesifikasi Komponen

| Komponen | Jenis | Spesifikasi | Aksi | Label Fitur |
|---|---|---|---|---|
| Input Plat Nomor | Text Input | Uppercase otomatis, format plat | Wajib | [PLANNED / SEMIFINAL-FINAL] |
| Input Token Verifikasi | Text Input | Token yang dikirim ke WhatsApp pelanggan | Wajib | [PLANNED / SEMIFINAL-FINAL] |
| Tombol Cari | Button | "CARI RIWAYAT", lebar penuh | Query database | [PLANNED / SEMIFINAL-FINAL] |
| Kartu Riwayat | Kartu per tiket | Kode tiket, tanggal, status, keluhan, biaya | — | [PLANNED / SEMIFINAL-FINAL] |
| Pesan Tidak Ditemukan | Alert | "Riwayat tidak ditemukan untuk plat dan token ini" | — | [PLANNED / SEMIFINAL-FINAL] |

---

## 7. Tata Letak Responsif (Mobile vs Tablet)

| Elemen | Mobile (< 768px) | Tablet (>= 768px) |
|---|---|---|
| Intake Form | Stack vertikal penuh lebar | Card terpusat, lebar max 500px |
| Queue Board | 1-2 kolom, scroll horizontal | 4-6 kolom kanlan penuh layar |
| Customer Tracker | Stack vertikal penuh lebar | Card terpusat, lebar max 600px |
| Navigation | Bottom tab (opsional) | Top nav |
| Tombol Aksi | Lebar penuh, tinggi 48px | Lebar otomatis, tinggi 40px |

---

## 8. Spesifikasi Teknis Frontend

### 8.1 Stack Teknologi

| Layer | Teknologi | Versi | Keterangan |
|---|---|---|---|
| Framework | Next.js (App Router) | 14+ | React framework dengan server components |
| Bahasa | TypeScript | 5+ | Type safety untuk semua komponen |
| Styling | Tailwind CSS | 3+ | Utility-first CSS |
| Ikon | Lucide React | Latest | Ikon konsisten dan ringan |
| QR Code | qrcode.react | Latest | Generate QR untuk pelacakan |
| State | React Hook Form + Zod | Latest | Validasi form dan state manajemen |
| Realtime | @supabase/supabase-js | Latest | Realtime subscription untuk status |
| Deployment | Vercel | — | Hosting produksi |

### 8.2 Struktur Direktori Frontend

```
servisroda-frontend/
├── app/
│   ├── layout.tsx              # Root layout dengan font dan metadata
│   ├── page.tsx                # Landing page / redirect ke intake
│   ├── intake/
│   │   └── page.tsx            # Mechanic Quick-Intake Form
│   ├── board/
│   │   └── page.tsx            # Workshop Kanban / Queue Board
│   ├── track/
│   │   └── [token]/
│   │       └── page.tsx        # Customer Zero-Install Live Tracker
│   └── history/
│       └── page.tsx            # Service History Lookup [PLANNED]
├── components/
│   ├── ui/
│   │   ├── button.tsx          # Tombol primer dan sekunder
│   │   ├── input.tsx           # Input form dengan validasi
│   │   ├── card.tsx            # Kartu konten
│   │   ├── badge.tsx           # Badge status
│   │   └── timeline.tsx        # Timeline status pelacakan
│   ├── mechanic/
│   │   ├── IntakeForm.tsx      # Form intake mekanik
│   │   └── TicketCard.tsx      # Kartu tiket di papan antrian
│   ├── board/
│   │   ├── KanbanBoard.tsx     # Papan antrian utama
│   │   └── KanbanLane.tsx      # Satu kolom status
│   └── customer/
│       ├── TrackerPage.tsx     # Halaman pelacakan pelanggan
│       └── CostApproval.tsx    # Kartupersetujuan biaya
├── lib/
│   ├── supabase/
│   │   ├── client.ts           # Supabase client browser
│   │   └── server.ts           # Supabase client server (service_role)
│   ├── validations/
│   │   └── ticket.schema.ts    # Zod schema untuk validasi tiket
│   └── utils/
│       ├── formatters.ts       # Format plat nomor, biaya, tanggal
│       └── wa-links.ts         # Generate tautan wa.me
├── types/
│   └── database.ts             # TypeScript types dari Supabase
├── public/
│   └── ...
├── tailwind.config.ts
├── tsconfig.json
├── package.json
└── README.md
```

### 8.3 Contoh Komponen Utama (Spesifikasi, tidak kode lengkap — kode lengkap di MODUL 5)

**IntakeForm.tsx** — Props: `onSubmit`, `workshopId`, `mechanicId`. State: form fields, timer 30 detik, isSubmitting. Validasi Zod: plat nomor wajib, WhatsApp wajib, keluhan wajib.

**KanbanBoard.tsx** — Props: `workshopId`. State: daftar tiket per status, real-time subscription. Render: 6 lane, setiap lane memiliki daftar `TicketCard`.

**TicketCard.tsx** — Props: `ticket`. Render: kode tiket, plat nomor, nomor antrian, waktu, tombol transisi sesuai status, tombol Kirim WA.

**TrackerPage.tsx** — Props: `token` dari URL. State: data tiket, status cost approval. Render: info tiket, timeline status, kartu persetujuan biaya (jika ada), tombol hubungi WA.

**CostApproval.tsx** — Props: `ticketId`, `amount`, `description`. Render: rincian biaya, tombol Setuju, tombol Tolak.

### 8.4 Alur Navigasi

```
[Landing Page]
      │
      ▼
[Intake Form] ──► [Notifikasi Sukses] ──► [Queue Board]
      │                                    │
      │                                    ▼
      │                          [Ticket Detail] ──► [Kirim WA ke Pelanggan]
      │                                    │
      │                                    ▼
      │                          [Customer Tracker /track/[token]]
      │                                    │
      │                                    ▼
      │                          [Cost Approval: Setuju / Tolak]
      │
      ▼
[Service History Lookup] [PLANNED]
```

---

## 9. Aksesibilitas & Privasi

- **Contras warna:** Semua teks memenuhi standar kontras minimal WCAG AA (4.5:1 untuk teks normal, 3:1 untuk teks besar).
- **Ukuran sentuh:** Semua tombol minimal 44x44 px untuk mudah diklik pada layar sentuh.
- **Input mobile:** Keyboard numeric untuk plat nomor dan WhatsApp.
- **Privasi:** Nama pelanggan opsional, hanya inisial yang disimpan. Nomor WhatsApp tidak ditampilkan secara publik di halaman tracking. Tidak ada autentikasi pelanggan dalam v1.
- **Tidak ada login pelanggan:** Akses pelanggan hanya melalui tracking token unik yang tidak dapat ditebak.

---

## 10. Kesimpulan MODUL 4

MODUL 4 telah menyelesaikan:

1. **Design System** lengkap: palet warna, warna status tiket, tipografi, spacing, dan border radius.
2. **Wireframe ASCII detail** untuk 4 antarmuka utama: Mechanic Quick-Intake Form, Workshop Kanban/Queue Board, Customer Zero-Install Live Tracker & Cost Approval Page, dan Service History Lookup.
3. **Spesifikasi komponen** untuk setiap antarmuka, termasuk jenis, spesifikasi, aksi, dan label kejujuran fitur.
4. **Tata letak responsif** untuk mobile dan tablet.
5. **Struktur direktori frontend** Next.js App Router dengan pemisahan komponen yang jelas.
6. **Alur navigasi** antarmuka dari intake hingga pelanggan menerima notifikasi selesai.

Antarmuka 1, 2, dan 3 adalah **[IMPLEMENTED / MVP v1]**. Antarmuka 4 (Service History Lookup) adalah **[PLANNED / SEMIFINAL-FINAL]**.

Langkah selanjutnya adalah eksekusi **MODUL 5: Implementasi Kode Lengkap Full-Stack (Next.js App Router + Supabase)**, yang akan menyajikan struktur direktori proyek lengkap dan kode penuh untuk konfigurasi Supabase, TypeScript interfaces, Zod validation, Server Actions / API Routes, dan halaman UI utama.

---