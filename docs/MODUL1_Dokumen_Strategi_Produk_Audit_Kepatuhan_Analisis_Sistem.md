# MODUL 1: Dokumen Strategi Produk, Audit Kepatuhan STACK 2026, & Analisis Sistem End-to-End

**Proyek:** ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops  
**Tim:** LumenGnosis-Team  
**Kasus:** Case 2 — Stronger Communities and Everyday Services  
**Kompetisi:** STACK 2026 by GDGoC ITB — Semifinal / Improvement / Final Day  
**Tanggal Dokumen:** 27 November 2026  
**Status Dokumen:** FINAL — untuk pelaksanaan MODUL 2 hingga MODUL 7  

---

## 1. Ringkasan Eksekutif MODUL 1

MODUL 1 adalah dokumen strategi produk dan audit kepatuhan lengkap untuk proyek ServisRoda. Dokumen ini mencakup: (1) identitas kanonik tim dan proyek yang wajib konsisten di semua submission, (2) analisis operasional bengkel motor mandiri versus solusi ServisRoda yang didasarkan pada data riset tim yang tervalidasi (survei n=25 pemilik motor dan wawancara lapangan mekanik serta pelanggan), (3) matriks kepatuhan aturan STACK 2026 untuk timeline Semifinal 30 November 2026, Improvement 7–16 Desember 2026, dan Final Day 19 Desember 2026, (4) pedoman AI Assistance Disclosure, Privacy & Data Minimization, dan Risk Mitigation Matrix, serta (5) user persona, user stories, dan acceptance criteria lengkap untuk setiap fitur v1.

Semua klaim fitur dalam dokumen ini memakai label kejujuran yang ketat: **[IMPLEMENTED / MVP v1]**, **[PLANNED / SEMIFINAL-FINAL]**, dan **[OUT OF SCOPE v1 / STRETCH GOAL]**. Tidak ada fitur rencana yang diklaim sebagai fitur selesai.

---

## 2. Identitas Kanonik Proyek & Tim

Identitas di bawah ini wajib identik di abstrak, proposal, video, deck, README, dan semua berkas submission. Tidak boleh ada dua nama proyek berbeda dalam satu dokumen.

| Field | Nilai Kanonik |
|---|---|
| Nama tim | LumenGnosis-Team |
| Judul proyek | ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops |
| Kasus terpilih | Case 2: Stronger Communities and Everyday Services |
| Bahasa resmi submission | English |
| Anggota 1 (Leader) | Adytia Agustiawan — user research, product scope, English communication |
| Anggota 2 | Muhammad Rifky Putra Asisyaefi — front-end, QR flow, customer UI |
| Anggota 3 | Sulis Stiono — back-end, database, real-time kitchen/workshop display, deployment |
| Anggota 4 | Muhammad Alif Indrastata — validation, metrics, video, documentation |
| Deadline Semifinal | 30 November 2026 |
| Periode Improvement | 7–16 Desember 2026 |
| Final Day | 19 Desember 2026 |

**Aturan identitas:** satu nama tim yang sama persis dengan form registrasi dan abstrak yang sudah di-upload. Jeda penulisan `LumenGnosis` versus `LumenGnosis-Team` dilarang; gunakan `LumenGnosis-Team` di semua berkas.

---

## 3. Analisis Masalah Operasional Bengkel Mandiri vs Solusi ServisRoda

### 3.1 Data Survei Kebutuhan & Fitur (n = 25)

Survei dilakukan terhadap 25 responden yang semuanya adalah pemilik atau pemakai sepeda motor. Skala penting adalah 1–5. Hasil rata-rata (mean) setiap indikator:

| No | Indikator | Mean (1–5) | Interpretasi |
|---|---|---|---|
| 1 | Status uncertainty (ketidakpastian status servis) | 4.40 | Sangat tinggi; pelanggan tidak tahu motor sedang di tahap apa |
| 2 | Delays beyond promised time (keterlambatan melebihi janji) | 4.40 | Sangat tinggi; janji selesai sering tidak terpenuhi |
| 3 | Comprehensive information (informasi lengkap dan transparan) | 4.36 | Sangat tinggi; pelanggan ingin rincian pekerjaan dan biaya |
| 4 | Additional-cost risk (risiko biaya tambahan tidak disetujui) | 4.28 | Tinggi; biaya tambahan sering muncul tanpa approval pelanggan |
| 5 | Digital service history (riwayat servis digital) | 4.28 | Tinggi; pelanggan ingin catatan servis yang dapat diakses kapan saja |
| 6 | Quick service ticket entry (input tiket servis cepat) | 4.20 | Tinggi; mekanik tidak ingin ribet saat intake |
| 7 | Lost manual notes / queues (catatan kertas hilang atau antrian berantakan) | 4.08 | Cukup tinggi; antrian kertas rentan hilang dan salah baca |
| 8 | Periodic reminder (pengingat berkala) | 4.08 | Cukup tinggi; pelanggan ingin diingatkan saat motor siap diambil |
| 9 | Cost approval via link (persetujuan biaya melalui tautan) | 4.00 | Cukup tinggi; pelanggan ingin setuju atau tolak biaya tambahan sebelum kerja |
| 10 | Initial consultation / estimation (konsultasi dan estimasi awal) | 4.00 | Cukup tinggi; pelanggan ingin estimasi biaya dan waktu sebelum menyerahkan motor |

Data minat dan preferensi:

| Indikator | Nilai | Keterangan |
|---|---|---|
| Minat pakai sistem ServisRoda | 3.84 (skala 1–5) | Sedang; ada potensi adopsi namun perlu demonstrasi langsung |
| Preferensi kanal notifikasi WhatsApp | 22/25 (88%) | Mayoritas besar memilih WhatsApp sebagai kanal notifikasi utama |
| Preferensi link/QR tanpa login | 3/25 (12%) | Minoritas memilih zero-install link/QR sebagai alternatif |
| Rata-rata kekhawatiran privasi (nomor HP & plat nomor) | 3.64 (skala 1–5) | Cukup tinggi; data pelanggan harus dikumpulkan minimal dan dilindungi |
| Metode pembayaran paling sering | Cash & QRIS | Kedua metode ini adalah standar di bengkel mandiri |

**Sumber:** Survei Validasi Kebutuhan dan Fitur Solusi ServisRoda (Responses), Google Forms, 10 November 2026, dikutip sebagai [1] dalam dokumen abstrak dan proposal.

### 3.2 Data Riset Lapangan & Audit Bukti (Wawancara Mekanik & Pelanggan)

Riset lapangan dilakukan melalui rekaman audio wawancara dengan teknisi bengkel (teknisi.aac, durasi 3:25) dan pelanggan (pelanggan.aac, durasi 5:19) di satu bengkel motor mandiri di Bandar Lampung.

Temuan utama wawancara lapangan:

| Aspek | Temuan Lapangan | Keterangan |
|---|---|---|
| Sistem antrian | 100% kertas | Semua antrian dan catatan servis masih menggunakan catatan kertas manual |
| Volume harian | 10–30 motor/hari | Volume fluktuatif, sulit diprediksi dan diobati secara manual |
| Tunggu sparepart | 2–3 hari | Sparepart yang tidak ada stok menyebabkan motor menolak lama di bengkel |
| Persetujuan biaya tambahan | Selalu dimintakan | Mekanik selalu meminta approval biaya tambahan sebelum melanjutkan pekerjaan |
| Komunikasi status | Pelanggan menunggu WhatsApp | Teknisi tidak pernah dilaporkan pelanggan datang langsung menanyakan status; pelanggan menunggu notifikasi WhatsApp |
| Kondisi motor | Ditinggalkan di bengkel | Motor sering dibiarkan pelanggan sampai selesai tanpa update teratur |
| Respon mekanik terhadap solusi digital | Positif | Mekanik menyatakan setuju input tiket via HP tanpa instalasi aplikasi ("Bisa, tetap bisa ya") |

Status bukti audit:

| Item | Jumlah Terverifikasi | Total | Keterangan |
|---|---|---|---|
| Pertanyaan teknik terverifikasi | 7 | 12 | Dari instrumen wawancara lapangan |
| Responden pelanggan terverifikasi | 9 | 9 | Dari 1 pelanggan yang diwawancara |

Cekungan data yang belum terpenuhi (gap):

- Observasi langsung selama 30 menit belum dilakukan.
- Jumlah mekanik di bengkel mitra belum tercatat.
- Jumlah perangkat digital (smartphone/tablet) yang tersedia di bengkel belum diketahui.
- Toleransi waktu keterlambatan yang diterima pelanggan belum ditetapkan secara kuantitatif.
- Kesediaan bengkel untuk ikut uji coba prototipe belum dikonfirmasi secara tertulis.
- Jumlah pelanggan harian yang sebenarnya belum divalidasi dengan data transaksi.

### 3.3 Sintesis Masalah (Gap Analysis)

Survey pelanggan dan wawancara lapangan mekanik serta pelanggan sangat konsisten. Masalah inti yang teridentifikasi:

1. **Antrian manual berbasis kertas** yang rentan hilang, salah baca, dan tidak dapat diakses oleh pelanggan secara real-time.
2. **Ketidakpastian status servis** yang tinggi (mean 4.40/5), pelanggan harus menunggu WhatsApp atau datang langsung ke bengkel untuk bertanya.
3. **Keterlambatan melebihi janji selesai** (mean 4.40/5), terutama karena tunggu sparepart 2–3 hari yang tidak diinformasikan secara terstruktur.
4. **Risiko biaya tambahan tanpa approval formal** (mean 4.28/5), pelanggan ragu biaya tambahan yang muncul saat pekerjaan berlangsung.
5. **Tidak ada riwayat servis digital** (mean 4.28/5), pelanggan dan bengkel tidak memiliki catatan terstruktur yang dapat diakses nanti.
6. **Beban mekanik saat intake**, input tiket harus cepat di bawah 30 detik tanpa memerlukan instalasi aplikasi baru.

### 3.4 Mengapa Praktik Saat Ini Gagal

| Praktik Saat Ini | Kegagalan Operasional | Dampak pada Pelanggan | Dampak pada Bengkel |
|---|---|---|---|
| Antrian kertas | Catatan hilang, nomor antrian tidak terverifikasi, urutan antrian salah baca | Pelanggan tidak tahu posisi antriannya | Mekanik kesulitan mengatur prioritas kerja |
| Informasi status via WhatsApp informal | Tidak terstruktur, tergantung kesiapsiagaan mekanik mengetik pesan, tidak ada timeline tercatat | Pelanggan harus bertanya berulang kali (mean status uncertainty 4.40/5) | Mekanik terganggu oleh pesan WhatsApp berulang dari pelanggan |
| Persetujuan biaya tambahan lisan | Tidak ada bukti persetujuan, sengket mengenai biaya saat pengambilan | Risiko biaya tambahan tidak disetujui (mean 4.28/5) | Risiko penolakan pembayaran dan kerusakan reputasi |
| Tidak ada riwayat servis | Pelanggan lupa tanggal servis terakhir dan pekerjaan yang telah dilakukan | Tidak dapat menjamin kualitas bengkel untuk kunjungan ulang | Hilangnya data historis untuk promosi dan retensi pelanggan |

### 3.5 Value Proposition ServisRoda

ServisRoda menyediakan alur digital end-to-end untuk intake, antrian, status real-time, persetujuan biaya, dan riwayat servis bengkel motor mandiri dengan karakteristik:

- **Input tiket cepat:** Mekanik membuat tiket dengan plat nomor, nomor WhatsApp, dan keluhan singkat di bawah 30 detik **[IMPLEMENTED / MVP v1]**.
- **Antrian digital dan nomor antrean:** Sistem menghasilkan nomor antrian dan tautan/QR pelanggan tanpa login pelanggan **[IMPLEMENTED / MVP v1]**.
- **Status real-time:** Status bertahap Antre → Dikerjakan → Menunggu Sparepart → Menunggu Approval Biaya → Selesai → Diambil, diperbarui melalui Supabase Realtime **[IMPLEMENTED / MVP v1]**.
- **Notifikasi WhatsApp zero-install:** Pelanggan menerima tautan wa.me dengan status terbaru tanpa menginstal aplikasi **[IMPLEMENTED / MVP v1]**.
- **Persetujuan biaya tambahan melalui tautan:** Mekanik mengajukan biaya tambahan, pelanggan setuju atau tolak melalui tautan approval sebelum pekerjaan dilanjutkan **[IMPLEMENTED / MVP v1]**.
- **Riwayat servis digital:** Pelanggan dapat mencari riwayat servis berdasarkan plat nomor dengan token verifikasi **[PLANNED / SEMIFINAL-FINAL]**.

### 3.6 Matriks Perbandingan Alternatif

| Alternatif | Biaya | Struktur Antrian | Status Real-time | Persetujuan Biaya | Riwayat Servis | Kelemahan Utama |
|---|---|---|---|---|---|---|
| Catatan kertas manual | Sangat rendah | Tidak terstruktur | Tidak ada | Lisan, tidak ada bukti | Tidak ada | Rentan hilang, tidak transparan |
| WhatsApp chat informal | Rendah | Tidak terstruktur | Manual dan tidak konsisten | Lisan, risiko sengket | Tidak ada | Tergantung kesiapsiagaan mekanik |
| QR pembayaran umum | Rendah | Tidak ada | Tidak ada | Tidak ada | Tidak ada | Hanya mencatat pembayaran, bukan pesanan servis |
| POS software komersial | Tinggi (langganan) | Terstruktur | Ada (biasanya berbayar tambahan) | Ada | Ada | Terlalu mahal dan kompleks untuk satu bengkel mandiri |
| **ServisRoda v1** | Rendah (hosting gratis tiers) | Digital terstruktur | Real-time via Supabase | Melalui tautan wa.me | Lookup plat nomor **[PLANNED]** | Memerlukan koneksi internet di bengkel, adopsi mekanik baru |

---

## 4. Audit Kepatuhan STACK 2026

### 4.1 Timeline Kompetisi

| Fase | Tanggal | Aktivitas Utama | Status Dokumen |
|---|---|---|---|
| Preliminary Phase (Abstract) | Sebelum 10 November 2026 23:59 WIB | Abstrak 300–500 kata, PDF tanpa cover, English, 7 seksi, source acknowledgment | Sudah disusun (draf final) |
| Semifinal Submission | 30 November 2026 | Proposal maks. 10 halaman konten (English, PDF), video 2 menit, signed Declaration of Originality | **[IN PROGRESS]** |
| Improvement Phase | 7–16 Desember 2026 | Perbaikan produk berdasarkan masukan, uji coba lapangan, pengumpulan metrik | **[PLANNED]** |
| Final Day | 19 Desember 2026 | Build session 2–3 tugas substantif, demonstrasi produk, penilaian | **[PLANNED]** |

### 4.2 Matriks Kepatuhan Dokumen Submission

| No | Aturan STACK 2026 | Spesifikasi | Status ServisRoda |
|---|---|---|---|
| 1 | Bahasa resmi | English | Dokumen strategi ini dalam Indonesian untuk diskusi internal; proposal dan video dalam English **[IN PROGRESS]** |
| 2 | Format abstrak | 300–500 kata, PDF tanpa cover, English | Sudah sesuai (±366 kata section) **[IMPLEMENTED / MVP v1]** |
| 3 | Identity block | Team name, project title, selected case, members | Konsisten dengan `LumenGnosis-Team` **[IMPLEMENTED / MVP v1]** |
| 4 | Tujuh seksi wajib | Problem, Intended Users, Supporting Evidence, Proposed Solution, How It Differs, Planned Technologies, Expected Benefit | Semua ada **[IMPLEMENTED / MVP v1]** |
| 5 | Source acknowledgment | Sumber nyata bernomor, tidak ada sitasi fabrikasi | Sumber [1] riset tim sendiri **[IMPLEMENTED / MVP v1]** |
| 6 | Proposal maks. 10 halaman konten | Excluding cover, references, declaration | **[IN PROGRESS]** |
| 7 | Video demo | Maks. 2 menit, 1080p, English, menunjukkan alur dan progres jujur | **[PLANNED / SEMIFINAL-FINAL]** |
| 8 | Declaration of Originality | Ditandatangani semua anggota, lampiran di proposal PDF | **[PLANNED / SEMIFINAL-FINAL]** |
| 9 | Kejujuran fitur | Planned features must not be represented as completed | Label [IMPLEMENTED / MVP v1], [PLANNED / SEMIFINAL-FINAL], [OUT OF SCOPE v1 / STRETCH GOAL] **[IMPLEMENTED / MVP v1]** |
| 10 | AI Assistance Disclosure | Nyatakan bantuan AI material jika ada | Akan diungkapkan di Section 7 proposal **[PLANNED / SEMIFINAL-FINAL]** |
| 11 | Data dan fakta | Tidak mengarang angka, responden, atau sitasi | Hanya data riset tim yang tervalidasi **[IMPLEMENTED / MVP v1]** |
| 12 | Team name consistency | Sama di registrasi, abstrak, proposal, video, deck | `LumenGnosis-Team` di semua berkas **[IMPLEMENTED / MVP v1]** |

### 4.3 AI Assistance Disclosure

Pedoman pengunggahan bantuan AI dalam pengembangan ServisRoda:

- Bantuan AI opsional dan tidak menambah nilai penilaian.
- Tim tetap bertanggung jawab penuh atas semua kode, bukti riset, dan keutuhan dokumen.
- Jika AI coding assistant digunakan untuk boilerplate atau drafting teks UI, seluruh logika ditinjau dan diuji oleh tim sebelum digunakan.
- Pernyataan akan dicantumkan di Section 7 (References and Declaration) proposal dengan format:

> "Material AI assistance used during development: [AI coding assistant used for boilerplate and UI text drafting; all logic reviewed and tested by the team] atau [No material AI assistance used]."

Pernyataan ini wajib diisi sebelum export PDF proposal. Tidak boleh dikosongkan.

### 4.4 Privacy & Data Minimization

Data yang dikumpulkan ServisRoda v1 dibatasi pada minimum yang diperlukan untuk operasional bengkel:

| Data | Disimpan? | Alasan | Pelindungan |
|---|---|---|---|
| Plat nomor motor | Ya | Identifikasi motor dan riwayat servis | Tidak ditampilkan secara publik, hanya terkait tiket |
| Nomor WhatsApp pelanggan | Ya | Notifikasi status via wa.me | Tidak dibagikan dengan pihak ketiga, hanya untuk notifikasi internal |
| Nama pelanggan (awalan/inisial) | Opsional | Identifikasi saat pengambilan motor | Tidak wajib, pelanggan boleh menggunakan inisial |
| Keluhan singkat motor | Ya | Referensi mekanik saat pekerjaan | Tidak sensitif |
| Estimasi biaya dan biaya tambahan | Ya | Persetujuan biaya sebelum pekerjaan | Hasil persetujuan disimpan dalam tabel cost_approvals |
| Riwayat servis | **[PLANNED]** | Lookup berdasarkan plat nomor | Token verifikasi pelanggan, tidak ada login |
| Kredensial pembayaran | Tidak | Pembayaran cash/QRIS dilakukan di luar sistem | Tidak ada data kartu kredit atau rekening di database |
| Lokasi GPS pelanggan | Tidak | Tidak diperlukan untuk v1 | Tidak dikumpulkan |

Semua data adalah milik bengkel mitra. Tim tidak menjual atau membagikan data pelanggan ke pihak lain. Demo menggunakan synthetic data untuk presentasi Final Day.

### 4.5 Risk Mitigation Matrix

| Risiko | Dampak | Probabilitas | Mitigasi | Status |
|---|---|---|---|---|
| Mekanik kembali ke kertas karena antarmuka digital terasa lebih lambat | Tinggi | Tinggi | Antarmuka satu layar, input tiket target <30 detik, catatan kertas tetap tersedia sebagai fallback selama uji coba | **[PLANNED / SEMIFINAL-FINAL]** |
| Rating atau persetujuan biaya dipalsukan/spam | Sedang | Sedang | Satu persetujuan per ID tiket, deduplikasi, penanda tinjauan oleh pemilik bengkel | **[PLANNED / SEMIFINAL-FINAL]** |
| Jaringan internet tidak stabil di bengkel saat jam sibuk | Tinggi | Tinggi | Supabase Realtime reconnect otomatis, local fallback mode dengan synthetic seed data untuk demo Final Day | **[PLANNED / SEMIFINAL-FINAL]** |
| Bukti riset terlalu lemah untuk submission | Tinggi | Tinggi | Kumpulkan observasi dan survei sebelum submit, lampirkan export survei sebagai [1] | **[IMPLEMENTED / MVP v1]** |
| Scope terlalu besar untuk Final Day | Tinggi | Sedang | Camera-based greeting, AI voice, sentiment analysis, payment gateway settlement di luar scope v1 | **[OUT OF SCOPE v1 / STRETCH GOAL]** |
| Tidak ada pelanggan yang mau mencoba prototipe | Sedang | Sedang | Paper fallback, demonstrasi dengan data sintetis, satu bengkel mitra untuk uji coba terbatas | **[PLANNED / SEMIFINAL-FINAL]** |
| Identitas tim tidak konsisten di semua submission | Tinggi | Rendah | Satu identifier `LumenGnosis-Team` di semua berkas, checklist sebelum submit | **[IMPLEMENTED / MVP v1]** |

### 4.6 Label Kejujuran Fitur (Planned vs Finished)

Setiap fitur dalam sistem ServisRoda diberi label salah satu dari tiga berikut. Label ini wajib muncul di proposal, video, dan dokumentasi teknis.

| Label | Definisi | Contoh di ServisRoda |
|---|---|---|
| **[IMPLEMENTED / MVP v1]** | Sudah diimplementasi dan dapat didemo | Input tiket <30 detik, nomor antrian digital, status Antre/Dikerjakan/Selesai/Diambil, notifikasi wa.me |
| **[PLANNED / SEMIFINAL-FINAL]** | Belum dibangun, akan dikerjakan selama Improvement atau Final Day | Riwayat servis lookup, ETA rentang, pengingat berkala, terminal admin pemilik bengkel |
| **[OUT OF SCOPE v1 / STRETCH GOAL]** | Tidak dijanjikan untuk v1, mungkin pertimbangan setelah Final Day | Camera-based greeting, AI voice calling, sentiment analysis, payment gateway settlement, online sparepart ordering |

---

## 5. User Persona, User Stories, & Acceptance Criteria

### 5.1 Persona 1: Mekanik / Kasir Bengkel

**Nama:** Budi Santoso (persona fiktif berdasarkan wawancara lapangan)  
**Peran:** Mekanik dan kasir di bengkel motor mandiri, 10–30 motor per hari  
**Tujuan utama:** Input tiket servis cepat saat pelanggan datang, mengelola antrian, memberi tahu pelanggan status tanpa repot mengetik WhatsApp berulang kali  
**Keterbatasan:** Tidak ingin install aplikasi baru, antarmuka harus sederhana satu layar, ingin satu ketuk untuk mengubah status

User Stories Mekanik:

**US-01: Pembuatan Tiket Intake Cepat**  
Sebagai mekanik, saya ingin membuat tiket servis dengan plat nomor, nomor WhatsApp, dan keluhan singkat dalam waktu di bawah 30 detik, sehingga pelanggan tidak perlu menunggu lama saat antrian.

Acceptance Criteria:
- [ ] Form input menampilkan bidang plat nomor, nomor WhatsApp, dan keluhan singkat.
- [ ] Sistem menghasilkan kode tiket unik dan nomor antrian otomatis setelah submit.
- [ ] Waktu dari membuka form sampai submit tidak melebihi 30 detik (diukur dalam uji coba).
- [ ] Tidak diperlukan login pelanggan atau mekanik untuk membuat tiket.
- [ ] Tiket tersimpan di database Supabase dengan status awal `ANTRE`.

**US-02: Papan Antrian Real-time**  
Sebagai mekanik, saya ingin melihat semua antrian servis di satu layar dengan status warna-warna, sehingga saya tahu motor mana yang harus dikerjakan berikutnya.

Acceptance Criteria:
- [ ] Menampilkan daftar tiket dengan status `ANTRE`, `DIKERJAKAN`, `MENUNGGU_SPAREPART`, `MENUNGGU_APPROVAL_BIAYA`, `SELESAI`, `DIAMBIL`.
- [ ] Status berubah otomatis di semua layar tanpa refresh manual (Supabase Realtime).
- [ ] Setiap tiket memiliki tombol transisi status satu ketuk.
- [ ] Warna status berbeda-beda untuk pengenalan cepat (hijau = selesai, kuning = antre, biru = dikerjakan, dll.).

**US-03: Kirim Notifikasi WhatsApp ke Pelanggan**  
Sebagai mekanik, saya ingin mengklik satu tombol untuk mengirim tautan WhatsApp ke pelanggan dengan status terbaru, sehingga pelanggan tidak perlu bertanya berulang kali.

Acceptance Criteria:
- [ ] Tombol "Kirim WA" tersedia pada setiap tiket di papan antrian.
- [ ] Tautan generated adalah `https://wa.me/<nomor>` dengan pesan template yang mencakup kode tiket, nomor antrian, dan status saat ini.
- [ ] Pesan WhatsApp dapat disalin atau dibuka langsung di aplikasi WhatsApp pelanggan.

**US-04: Ajukan Persetujuan Biaya Tambahan**  
Sebagai mekanik, saya ingin mengajukan biaya tambahan dengan rincian dan estimasi, lalu menunggu pelanggan setuju atau tolak melalui tautan sebelum melanjutkan pekerjaan.

Acceptance Criteria:
- [ ] Mekanik dapat menambahkan rincian biaya tambahan dan estimasi jumlah pada tiket yang ada.
- [ ] Status tiket berubah menjadi `MENUNGGU_APPROVAL_BIAYA` setelah ajukan.
- [ ] Sistem menghasilkan tautan approval unik yang dikirim ke pelanggan via WhatsApp.
- [ ] Jika pelanggan setuju, status kembali ke `DIKERJAKAN`; jika tolak, mekanik diberi notifikasi.

### 5.2 Persona 2: Pemilik Bengkel

**Nama:** Pak Agus (persona fiktif)  
**Peran:** Pemilik bengkel motor mandiri, bertanggung jawab operasional dan keuangan  
**Tujuan utama:** Mengetahui kinerja bengkel, meminimalkan sengket biaya, memiliki riwayat servis untuk promosi dan retensi pelanggan  
**Keterbatasan:** Tidak mahir teknologi, anggaran terbatas, tidak mau biaya langganan mahal

User Stories Pemilik Bengkel:

**US-05: Dashboard Ringkasan Bengkel**  
Sebagai pemilik bengkel, saya ingin melihat jumlah tiket hari ini, status tiket, dan biaya tambahan yang disetujui, sehingga tahu kinerja operasional bengkel.

Acceptance Criteria:
- [ ] Halaman admin menampilkan jumlah tiket per status hari ini.
- [ ] Menampilkan total biaya tambahan yang disetujui pelanggan.
- [ ] Data dapat diakses melalui browser tanpa instalasi aplikasi tambahan.

**US-06: Riwayat Servis Berdasarkan Plat Nomor**  
Sebagai pemilik bengkel, saya ingin mencari riwayat servis motor berdasarkan plat nomor, sehingga dapat memberi informasi kepada pelanggan yang datang kembali.

Acceptance Criteria:
- [ ] Form pencarian menerima input plat nomor.
- [ ] Sistem menampilkan daftar tiket historis untuk plat nomor tersebut dengan tanggal dan status akhir.
- [ ] Pelanggan dapat mengakses riwayatnya sendiri melalui tautan verifikasi tanpa login **[PLANNED / SEMIFINAL-FINAL]**.

### 5.3 Persona 3: Pelanggan Drop-off (Pemilik Motor)

**Nama:** Siti Rahayu (persona fiktif berdasarkan survei n=25)  
**Peran:** Pemilik sepeda motor yang menyerahkan motor ke bengkel untuk servis  
**Tujuan utama:** Mengetahui status servis motor secara real-time, menyetujui atau menolak biaya tambahan, mengetahui kapan motor siap diambil  
**Keterbatasan:** Tidak ingin install aplikasi, khawatir privasi nomor HP dan plat nomor, ingin notifikasi via WhatsApp

User Stories Pelanggan:

**US-07: Terima Nomor Antrian dan Tautan Pelacakan**  
Sebagai pelanggan, saya ingin menerima nomor antrian dan tautan pelacakan setelah menyerahkan motor, sehingga tahu posisi antrian saya tanpa harus menanyakan langsung.

Acceptance Criteria:
- [ ] Setelah tiket dibuat, pelanggan menerima nomor antrian dan tautan pelacakan via WhatsApp.
- [ ] Tautan membuka halaman pelacakan zero-install (`/track/[token]`) tanpa login.
- [ ] Halaman menampilkan nomor antrian, status saat ini, dan estimasi waktu selesai.

**US-08: Lihat Status Servis Real-time**  
Sebagai pelanggan, saya ingin melihat status servis motor saya yang diperbarui secara otomatis (Antre, Dikerjakan, Selesai, Diambil), sehingga tidak perlu bertanya berulang kali ke bengkel.

Acceptance Criteria:
- [ ] Halaman pelacakan menampilkan timeline status dengan stempel waktu.
- [ ] Status berubah secara otomatis ketika mekanik mengubah status di papan antrian (Supabase Realtime).
- [ ] Warna dan ikon status mudah dipahami pada layar ponsel.

**US-09: Setujui atau Tolak Biaya Tambahan**  
Sebagai pelanggan, saya ingin menerima rincian biaya tambahan dan menyetujui atau menolaknya sebelum pekerjaan dilanjutkan, sehingga tidak terkejut dengan biaya saat pengambilan.

Acceptance Criteria:
- [ ] Pelanggan menerima tautan approval biaya via WhatsApp saat mekanik mengajukan biaya tambahan.
- [ ] Halaman approval menampilkan rincian biaya, estimasi, dan tombol Setuju / Tolak.
- [ ] Setelah pilihan, status tiket diperbarui dan mekanik diberi notifikasi.

**US-10: Notifikasi Saat Motor Siap Diambil**  
Sebagai pelanggan, saya ingin menerima notifikasi WhatsApp saat motor selesai dan siap diambil, sehingga tidak perlu menunggu di bengkel atau bertanya berulang kali.

Acceptance Criteria:
- [ ] Saat status berubah menjadi `SELESAI`, sistem mengirim notifikasi WhatsApp otomatis ke pelanggan.
- [ ] Pesan mencakup kode tiket, nomor antrian, dan informasi lokasi pengambilan.
- [ ] Pelanggan dapat membuka halaman pelacakan untuk konfirmasi akhir sebelum datang ke bengkel.

### 5.4 Matriks User Stories vs Acceptance Criteria vs Status Fitur

| User Story | Persona | Acceptance Criteria Jumlah | Status Fitur |
|---|---|---|---|
| US-01 Pembuatan Tiket Intake Cepat | Mekanik | 5 | **[IMPLEMENTED / MVP v1]** |
| US-02 Papan Antrian Real-time | Mekanik | 4 | **[IMPLEMENTED / MVP v1]** |
| US-03 Kirim Notifikasi WhatsApp | Mekanik | 3 | **[IMPLEMENTED / MVP v1]** |
| US-04 Ajukan Persetujuan Biaya Tambahan | Mekanik | 4 | **[IMPLEMENTED / MVP v1]** |
| US-05 Dashboard Ringkasan Bengkel | Pemilik Bengkel | 3 | **[PLANNED / SEMIFINAL-FINAL]** |
| US-06 Riwayat Servis Plat Nomor | Pemilik Bengkel | 3 | **[PLANNED / SEMIFINAL-FINAL]** |
| US-07 Nomor Antrian dan Tautan Pelacakan | Pelanggan | 3 | **[IMPLEMENTED / MVP v1]** |
| US-08 Status Servis Real-time | Pelanggan | 3 | **[IMPLEMENTED / MVP v1]** |
| US-09 Setujui/Tolak Biaya Tambahan | Pelanggan | 3 | **[IMPLEMENTED / MVP v1]** |
| US-10 Notifikasi Motor Siap | Pelanggan | 3 | **[IMPLEMENTED / MVP v1]** |

---

## 6. Analisis Sistem End-to-End (Ringkasan)

### 6.1 Konteks Sistem

ServisRoda adalah aplikasi web mobile-first yang terdiri dari empat antarmuka utama:

1. **Mechanic Quick-Intake Form** — untuk input tiket baru <30 detik.
2. **Workshop Queue / Kanban Board** — untuk mekanik melihat dan mengelola antrian real-time.
3. **Customer Zero-Install Live Tracker & Cost Approval Page** (`/track/[token]`) — untuk pelanggan melacak status dan menyetujui biaya tanpa login.
4. **Service History Lookup** — untuk pencarian riwayat servis berdasarkan plat nomor **[PLANNED]**.

Semua antarmuka terhubung melalui Supabase PostgreSQL dengan Realtime untuk sinkronisasi status tanpa refresh halaman.

### 6.2 Aliran Data Singkat

```
Pelanggan datang ke bengkel
      ↓
Mekanik buka Mechanic Quick-Intake Form
      ↓
Input plat nomor, nomor WA, keluhan singkat (<30 detik)
      ↓
Sistem generate kode tiket unik + nomor antrian + token pelacakan
      ↓
Tiket disimpan Supabase dengan status ANTRE
      ↓
Notifikasi WhatsApp dikirim ke pelanggan (nomor antrian + tautan /track/[token])
      ↓
Mekanik ubah status ke DIKERJAKAN di Workshop Board
      ↓
(Optional) Sparepart tidak tersedia → status MENUNGGU_SPAREPART
      ↓
(Optional) Biaya tambahan ditemukan → status MENUNGGU_APPROVAL_BIAYA + tautan approval WA ke pelanggan
      ↓
Pelanggan setuju/tolak via tautan → status berubah otomatis
      ↓
Pekerjaan selesai → status SELESAI + notifikasi WA ke pelanggan
      ↓
Pelanggan mengambil motor → status DIAMBIL
```

### 6.3 Batasan Scope v1 vs Stretch Goal

**Dalam Scope v1 (MVP):**
- Input tiket <30 detik dengan plat nomor, nomor WA, keluhan singkat.
- Nomor antrian dan token pelacakan otomatis.
- Papan antrian mekanik dengan transisi status satu ketuk.
- Notifikasi WhatsApp via `wa.me` (click-to-chat, tidak perlu login WhatsApp Business).
- Halaman pelanggan `/track/[token]` tanpa login, menampilkan status dan timeline.
- Persetujuan biaya tambahan melalui tautan approval.
- Notifikasi selesai diambil via WhatsApp.

**Di Luar Scope v1 (Stretch Goal / After Final Day):**
- Camera-based greeting dan scan plat nomor otomatis.
- AI-generated voice calling.
- Sentiment analysis pada ulasan pelanggan.
- Payment gateway settlement (pembayaran digital dalam aplikasi).
- Online sparepart ordering.
- Rating pelanggan per servis.
- Multi-bengkel dan multi-mekanik dengan autentikasi lengkap.

**Asumsi Teknis:**
- Bengkel mitra memiliki koneksi internet yang cukup untuk Supabase Realtime.
- Mekanik memiliki smartphone untuk mengakses antarmuka web.
- Pelanggan memiliki WhatsApp untuk menerima notifikasi.
- Tidak ada autentikasi pelanggan dalam v1; akses pelacakan melalui token unik yang tidak bisa ditebak.

---

## 7. Kesimpulan & Langkah Selanjutnya

MODUL 1 telah menyelesaikan:

1. Identitas kanonik tim `LumenGnosis-Team`, proyek ServisRoda, Case 2, dan empat anggota dengan peran masing-masing.
2. Analisis masalah operasional bengkel mandiri berdasarkan data riset tim yang tervalidasi (survei n=25, mean status uncertainty 4.40/5, keterlambatan 4.40/5, risiko biaya tambahan 4.28/5, preferensi WhatsApp 88%; lapangan: 100% catatan kertas, volume 10–30 motor/hari, tunggu sparepart 2–3 hari, mekanik setuju input <30 detik tanpa instalasi aplikasi).
3. Matriks kepatuhan STACK 2026 untuk Semifinal 30 November 2026, Improvement 7–16 Desember 2026, dan Final Day 19 Desember 2026.
4. AI Assistance Disclosure, Privacy & Data Minimization, dan Risk Mitigation Matrix.
5. User persona (Mekanik, Pemilik Bengkel, Pelanggan) dengan 10 user stories dan acceptance criteria lengkap, termasuk label kejujuran fitur [IMPLEMENTED / MVP v1], [PLANNED / SEMIFINAL-FINAL], [OUT OF SCOPE v1 / STRETCH GOAL].

Langkah selanjutnya adalah eksekusi **MODUL 2: Master Workflow & Flowchart Arsitektur Bisnis**, yang akan menyajikan tiga flowchart (End-to-End Service Lifecycle, Cost Approval & Exception Handling, Data Synchronization & Realtime Fallback) dalam format Mermaid.js dan ASCII terperinci, kemudian dilanjutkan ke MODUL 3 (Desain Basis Data), MODUL 4 (Blueprint UI/UX), MODUL 5 (Implementasi Kode), MODUL 6 (Roadmap Harian), dan MODUL 7 (Proposal & Video).

---