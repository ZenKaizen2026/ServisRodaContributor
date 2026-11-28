# Panduan Tes Manual Lokal (Mode Mock) — ServisRoda Frontend

Panduan ini menguji seluruh alur end-to-end secara lokal menggunakan `NEXT_PUBLIC_USE_MOCK=true` (`localStorage` + sinkronisasi event `storage` lintas tab browser).

## Persiapan
1. Buka PowerShell di `D:\Collab-Projects_ServisRoda\frontend`.
2. Pastikan dependensi terpasang (`npm.cmd install`).
3. Jalankan server pengembangan:
   ```powershell
   npm.cmd run dev
   ```
4. Buka browser di `http://localhost:3000`.
5. Buka **3 tab** secara bersamaan:
   - **Tab A:** `http://localhost:3000/intake`
   - **Tab B:** `http://localhost:3000/board`
   - *(Opsional)* Klik tombol **Reset Demo** di header `/board` jika ingin mengulang dari data seed awal.

---

## Skenario 1: Intake Cepat (`< 30 detik`) -> Sinkron Real-Time ke Board & Tracker
1. Di **Tab A (`/intake`)**, perhatikan stopwatch mulai berjalan di atas form (tidak memblokir simpan meskipun lewat 30 detik).
2. Isi field:
   - **Plat Nomor Motor:** `b 4567 kmn` -> otomatis berubah menjadi huruf besar `B 4567 KMN`.
   - **Nomor WhatsApp Pelanggan:** `6281234567890` (angka saja, awalan `62`).
   - **Nama / Inisial Pelanggan (Opsional):** `T. B.`
   - **Keluhan Singkat:** klik saran cepat `+ Service rutin & ganti oli`.
3. Periksa tombol **BUAT TIKET** aktif setelah semua validasi Zod lolos. Klik **BUAT TIKET**.
4. Di layar sukses **Tab A**:
   - Pastikan muncul kode tiket (`SR-YYYYMMDD-XXXX`), nomor antrian (`#7`), tautan `/track/[token]`, QR Code, dan tombol **Buka WhatsApp**.
5. Pindah ke **Tab B (`/board`)** **tanpa me-reload halaman**:
   - Pastikan kartu `B 4567 KMN` langsung muncul di kolom **Antre** dan angka **Antrian Hari Ini** bertambah.
6. Klik **Lihat Tracker** pada kartu `B 4567 KMN` (buka sebagai **Tab C: `/track/[token]`**):
   - Verifikasi nomor WhatsApp pelanggan **tidak** tampil di halaman `/track/[token]`.
   - Verifikasi status saat ini **Antre**, estimasi selesai berlabel **perkiraan bengkel**, dan timeline menampilkan tahap **Antre**.

---

## Skenario 2: Pengerjaan -> Pengajuan Biaya Tambahan -> Setuju -> Selesai -> Diambil
1. Di **Tab B (`/board`)**, pada kartu `B 4567 KMN`:
   - Klik **Mulai Dikerjakan** -> kartu berpindah ke kolom **Dikerjakan**.
   - Lihat **Tab C (`/track/[token]`)** tanpa reload -> status otomatis berubah menjadi **Dikerjakan**.
2. Kembali ke **Tab B (`/board`)**, klik **Ajukan Biaya Tambahan** pada kartu `B 4567 KMN`.
3. Pada modal **Ajukan Biaya Tambahan**:
   - Isi rincian: `Kampas rem depan aus, perlu penggantian`
   - Isi estimasi: `85000` (terbaca `Rp 85.000`)
   - Klik **Kirim Pengajuan Biaya**.
4. Pastikan modal menampilkan tautan persetujuan (`/track/[token]#approval`) dan tombol **Buka WhatsApp**, serta kartu berpindah ke kolom **Menunggu Approval Biaya** dengan badge `Menunggu keputusan pelanggan` (tanpa tombol manual "Biaya Disetujui").
5. Pindah ke **Tab C (`/track/[token]`)** tanpa reload:
   - Pastikan muncul kartu **Persetujuan Biaya Tambahan** (`Rp 85.000`) dengan tombol hijau **Setuju Biaya Tambahan** dan tombol merah **Tolak Biaya Tambahan**.
   - Klik **Setuju Biaya Tambahan**.
   - Pastikan muncul toast `"Terima kasih! Persetujuan telah dicatat"`, kedua tombol keputusan menghilang, dan hasil **Disetujui** beserta waktu WIB tampil.
6. Pindah ke **Tab B (`/board`)** tanpa reload:
   - Pastikan kartu otomatis kembali ke kolom **Dikerjakan** dengan penanda badge **Biaya disetujui (Rp 85.000)**.
7. Di **Tab B (`/board`)**, klik **Tandai Selesai** -> kartu pindah ke **Selesai**, lalu klik **Tandai Diambil** -> kartu pindah ke **Diambil**.
8. Periksa **Tab C (`/track/[token]`)** -> seluruh timeline 4 tahap utama (`Antre`, `Dikerjakan`, `Selesai`, `Diambil`) tercentang selesai.

---

## Skenario 3: Pelanggan Menolak Biaya Tambahan (`REJECTION_BEHAVIOR`)
1. Ulangi pengajuan biaya tambahan pada tiket berstatus **Dikerjakan** (atau gunakan tiket demo `demo-token-approval-004`).
2. Di **Tab C (`/track/[token]`)**, klik **Tolak Biaya Tambahan**.
3. Pastikan tombol keputusan hilang dan status tercatat **Ditolak**.
4. Dengan default `REJECTION_BEHAVIOR = "RETURN_TO_DIKERJAKAN"`:
   - Di **Tab B (`/board`)**, kartu otomatis kembali ke kolom **Dikerjakan** dengan penanda badge **Biaya ditolak**.
   - Di **Tab C (`/track/[token]`)**, tampil keterangan bahwa pekerjaan dilanjutkan untuk servis awal tanpa pekerjaan tambahan yang ditolak.

---

## Skenario 4: Fallback Koneksi Offline
1. Buka DevTools browser (`F12`) -> tab **Network** -> ubah throttling ke **Offline** pada **Tab B (`/board`)** dan **Tab C (`/track/[token]`)**.
2. Pastikan:
   - Indikator di header board berubah dari **Live** menjadi **Terputus** (tanpa titik berkedip).
   - Banner offline tampil jelas di board & tracker.
   - Kartu antrean yang terakhir dimuat tetap terlihat di board.
   - Tombol aksi ubah status/pengajuan biaya/keputusan dinonaktifkan selama offline (aksi tulis ditolak aman).
3. Kembalikan Network ke **No throttling / Online** -> indikator kembali **Live** dan tombol kembali aktif.
