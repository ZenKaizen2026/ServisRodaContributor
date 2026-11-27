# ADR-0003: Private Receive-Only Supabase Realtime Broadcast (Tanpa Raw PII)

- **Status:** Accepted (Fase 1 — Menunggu Gate 1)
- **Tanggal:** 2026-11-27
- **Pembuat Keputusan:** `arsitek` (diselaraskan dengan PRD V2.1 & `AGENTS.md`)

## Konteks
ServisRoda membutuhkan pembaruan antrean dan status servis secara *real-time* pada dua layar (Flowchart 1 & 3):
1. **Workshop Queue Board** (mekanik bengkel) pada topik `workshop:<workshop_id>`.
2. **Customer Live Tracker** (`/track/[token]`, pelanggan tanpa login) pada topik `ticket:<tracking_token>`.

Jika sistem memakai `postgres_changes` publik atau channel Broadcast publik (`Allow public access`), terdapat tiga celah kritis:
- Klien pihak luar dapat membuka channel dan **mengirim/memalsukan (*spoofing*)** event Broadcast palsu seolah-olah biaya disetujui atau motor selesai.
- Perubahan langsung pada tabel `service_tickets` berisiko membocorkan kolom sensitif seperti `customer_whatsapp`.
- Menjalankan `ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;` di skema internal Supabase memicu error kepemilikan tabel `42501`.

## Keputusan
1. **Private Receive-Only Broadcast:**
   - Pengaturan *Allow public access* pada Supabase Realtime **dimatikan**.
   - Semua klien Frontend wajib bergabung menggunakan opsi **`{ config: { private: true } }`**.
   - Migrasi SQL **tidak** menjalankan `ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;`.
   - Policy pada `realtime.messages` dibuat **hanya untuk `FOR SELECT`** (nol policy `FOR INSERT` untuk `anon` maupun `authenticated`):
     - Pelanggan (`TO anon, authenticated`): `extension = 'broadcast' AND realtime.topic() LIKE 'ticket:%' AND (select private.ticket_token_exists(split_part(realtime.topic(), ':', 2)))`.
     - Staf bengkel (`TO authenticated`): `extension = 'broadcast' AND realtime.topic() LIKE 'workshop:%' AND (select private.is_workshop_member(split_part(realtime.topic(), ':', 2)::uuid))`.
2. **Server-Only Publishing (`SUPABASE_SECRET_KEY`):** Seluruh pengiriman event (`ticket.updated`, `queue.changed`, `approval.decided`) hanya dilakukan dari server Next.js melalui `RealtimePublisherPort`.
3. **Validasi Payload Zero-PII Struktural:** Setiap event divalidasi melalui `BroadcastEventSchema.parse()` dengan skema `.strict()` sehingga kemunculan field seperti `customer_whatsapp`, `phone`, atau `email` langsung ditolak di runtime.
4. **Resiliensi Non-Blocking:** Kegagalan jaringan saat mempublikasikan Broadcast dicatat ke log terstruktur (tanpa PII) dan **tidak** membatalkan respons HTTP `200`/`201` karena mutasi PostgreSQL sudah ter-commit; klien melakukan resinkronisasi via reconnect atau fallback polling setiap 15 detik (`GET /api/tickets` atau `GET /api/public/track/[token]`).

## Konsekuensi & Trade-off
- **Positif:** Menutup total risiko *client broadcast spoofing* maupun kebocoran PII lewat Realtime; tetap mendukung halaman pelanggan tanpa login secara aman via `ticket:<tracking_token>`.
- **Negatif / Biaya:** Perubahan status yang terjadi dari luar Route Handlers Next.js (mis. edit manual di SQL Editor) tidak otomatis memicu Broadcast ke klien (tetap tertangkap saat fallback polling / refresh manual).
- **Sulit Dibalik:** Pengaturan `{ config: { private: true } }` dan daftar nama event terikat langsung dengan implementasi langganan di sisi Frontend (`PANDUAN §3`).
