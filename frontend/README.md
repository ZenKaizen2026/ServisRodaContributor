# ServisRoda Frontend (LumenGnosis-Team — STACK 2026)

Aplikasi antarmuka web mobile-first untuk mekanik dan pelanggan bengkel motor mandiri.

## Status Fitur & Kejujuran Scope (MODUL 1 & MODUL 2)

- **[IMPLEMENTED / MVP v1]**
  - `/intake`: Form intake cepat mekanik (plat nomor otomatis huruf besar, WhatsApp awalan `62`, keluhan + saran cepat, stopwatch non-blocking, kode QR dinamis, tautan `wa.me` tanpa klaim otomatis).
  - `/board`: Papan antrian Kanban 6 status (`ANTRE`, `DIKERJAKAN`, `MENUNGGU_SPAREPART`, `MENUNGGU_APPROVAL_BIAYA`, `SELESAI`, `DIAMBIL`), tombol transisi 1 ketuk, modal pengajuan biaya tambahan, penanda status approval dari `cost_approvals.approval_status`, dan indikator status realtime (`Live` / `Terputus`).
  - `/track/[token]`: Pelacakan status pelanggan tanpa login, timeline 4 tahap utama + banner status samping aktif, estimasi berlabel `perkiraan bengkel`, persetujuan biaya tambahan (`Setuju` / `Tolak`), tombol `Hubungi Bengkel via WhatsApp` (`NEXT_PUBLIC_WORKSHOP_WA`), serta **tanpa** nomor WhatsApp pelanggan.
- **[PLANNED / SEMIFINAL-FINAL]**
  - Sinkronisasi antrean offline lokal otomatis saat koneksi pulih (`MODUL 2` Flowchart 3). Pada versi lokal ini, kondisi offline menampilkan banner peringatan, mempertahankan tampilan data terakhir di board, dan menolak aksi ubah data secara aman dengan pesan yang jelas.
  - Halaman riwayat servis berdasarkan plat nomor (`/history`), ringkasan pemilik bengkel, serta pengingat berkala.

## Menjalankan Secara Lokal (Mode Demo Sintetis)

```powershell
cd frontend
Copy-Item .env.example .env.local
npm.cmd install
npm.cmd run dev
```

Default `.env.example` mengaktifkan `NEXT_PUBLIC_USE_MOCK=true` memakai `localStorage` + event `storage` lintas tab dengan data demo sintetis (berlabel `Data demo (mode lokal sintetis)`).

> Catatan: Jalur `NEXT_PUBLIC_USE_MOCK=false` (`lib/data/supabase-repository.ts`) **BELUM TERUJI** tanpa kredensial Supabase dan penyelarasan akhir dengan backend di `../backend/`.
