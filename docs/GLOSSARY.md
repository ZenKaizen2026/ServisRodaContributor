# GLOSSARY — Istilah Domain Kanonik ServisRoda

Dokumen ini menetapkan istilah bisnis dan domain tunggal (**Ubiquitous Language**) untuk sistem **ServisRoda** agar seluruh dokumen arsitektur, kontrak API, kode Backend, dan antarmuka Frontend menggunakan kosakata yang seragam.

---

## 1. Entitas & Konsep Utama

| Istilah Kanonik | Definisi Domain |
|---|---|
| **Bengkel Mitra (`Workshop`)** | Usaha bengkel motor kecil mitra ServisRoda yang memiliki antrean harian, staf/mekanik, dan alamat lokasi pengambilan motor. |
| **Anggota Bengkel (`Workshop Member`)** | Akun staf terautentikasi (pemilik, admin, atau mekanik) yang terikat ke satu Bengkel Mitra dan berhak mengelola tiket bengkel tersebut. |
| **Mekanik (`Mechanic`)** | Teknisi bengkel yang menangani pengerjaan motor pada sebuah Tiket Servis (dapat bersifat opsional saat tiket baru dibuat). |
| **Tiket Servis (`Service Ticket`)** | Catatan tunggal untuk satu kunjungan servis motor, memuat plat nomor, keluhan awal, nomor antrean harian, status saat ini, serta tautan pelacakan pelanggan. |
| **Nomor Antrean Harian (`Queue Number`)** | Nomor urut layanan pelanggan dalam satu Bengkel Mitra yang selalu dimulai ulang dari `1` setiap pergantian hari kalender WIB. |
| **Queue Date WIB (`Queue Date`)** | Tanggal kalender operasional bengkel menurut zona waktu `Asia/Jakarta` (WIB, UTC+7), menjadi batas reset antrean harian tepat pukul `00:00 WIB`. |
| **Kode Tiket (`Ticket Code`)** | Pengenal tampilan ramah manusia dengan format `SR-YYYYMMDD-XXXX` (tanggal WIB + 4 digit acak unik) untuk komunikasi lisan maupun pesan WhatsApp. |
| **Tracking Token** | Token acak berentropi tinggi yang menjadi kunci akses halaman pelacakan pelanggan tanpa instalasi aplikasi atau login (`/track/[token]`). |
| **Item Servis (`Ticket Item`)** | Rincian jasa atau suku cadang yang dicatat pada Tiket Servis; tidak dapat lagi ditambahkan setelah tiket mencapai status terkunci (`SELESAI`, `DIAMBIL`, `DIBATALKAN`). |
| **Persetujuan Biaya (`Cost Approval`)** | Permintaan persetujuan biaya tambahan di luar estimasi awal yang diajukan mekanik dan harus diputuskan secara eksplisit (`approved` atau `rejected`) oleh pelanggan. |
| **Jejak Audit Status (`Status Log`)** | Catatan historis kronologis yang tidak dapat diubah atau dihapus (*append-only*) untuk setiap transisi status Tiket Servis. |
| **Pengingat Servis (`Service Reminder`)** | Jadwal pengingat tindak lanjut bagi pelanggan (misalnya motor siap diambil atau servis berkala); disiapkan di skema data untuk fase lanjutan `[PLANNED / SEMIFINAL-FINAL]`. |

---

## 2. Tujuh Status Tiket Servis (`ticket_status`)

| Status | Arti Domain | Sifat |
|---|---|---|
| **`ANTRE`** | Motor baru terdaftar melalui intake cepat dan menunggu giliran dikerjakan mekanik. | Status awal |
| **`DIKERJAKAN`** | Motor sedang dalam proses pengerjaan aktif oleh mekanik. | Aktif |
| **`MENUNGGU_SPAREPART`** | Pengerjaan tertunda sementara karena suku cadang yang dibutuhkan belum tersedia. | Menunggu |
| **`MENUNGGU_APPROVAL_BIAYA`** | Mekanik menemukan kerusakan tambahan dan menunggu keputusan eksplisit pelanggan atas estimasi biaya tambahan. | Menunggu keputusan pelanggan (terkunci dari lompatan manual) |
| **`SELESAI`** | Seluruh pengerjaan selesai; motor siap diambil pelanggan (mencatat waktu siap `ready_at`). | Siap diambil (`ticket_items` terkunci) |
| **`DIAMBIL`** | Pelanggan telah mengambil motor dari bengkel (mencatat waktu ambil `picked_up_at`); pembayaran Cash/QRIS dilakukan di luar sistem v1. | Terminal (`ticket_items` terkunci) |
| **`DIBATALKAN`** | Tiket servis dibatalkan sebelum dikerjakan. Status & kunci item disiapkan di MVP v1; alur pembatalan operasional masuk tahap `[PLANNED / SEMIFINAL-FINAL]`. | Terminal (`ticket_items` terkunci) |

---

## 3. Prinsip & Aturan Bisnis Kanonik

- **Intake `< 30 Detik`:** Pendaftaran tiket baru cukup menggunakan plat nomor, nomor WhatsApp pelanggan, keluhan singkat, dan opsional inisial nama tanpa mengharuskan pelanggan mendaftar akun.
- **Anti-Silent Approval:** Permintaan persetujuan biaya berstatus `pending` **tidak pernah** berubah otomatis menjadi `approved` hanya karena pelanggan belum merespons.
- **Satu Persetujuan Aktif:** Satu Tiket Servis hanya boleh memiliki maksimal satu Persetujuan Biaya berstatus `pending` pada satu waktu.
- **Keputusan Sekali Pakai (*Immutable Decision*):** Setelah pelanggan memilih `approved` atau `rejected`, keputusan tersebut bersifat final dan tidak dapat diubah ulang.
- **Click-to-Chat WhatsApp (`wa.me`):** Notifikasi ke pelanggan pada MVP v1 selalu berbentuk tautan siap kirim ke WhatsApp pribadi pelanggan dengan nomor terformat E.164 Indonesia (`628...`), bukan pesan otomatis berbayar WhatsApp Business Cloud API.
- **Minimisasi Data Publik (Zero Raw PII):** Halaman pelacakan publik dan siaran pembaruan langsung tidak pernah mengekspos nomor WhatsApp pelanggan maupun plat nomor lengkap tanpa penyamaran (`license_plate_masked`).
