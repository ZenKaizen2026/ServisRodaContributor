# Panduan Integrasi & Negosiasi Backend ↔ Frontend — ServisRoda

**Proyek:** ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops  
**Tim:** LumenGnosis-Team (STACK 2026 by GDGoC ITB)  
**Penanggung Jawab Backend:** Muhammad Rifky Putra Asisyaefi  
**Revisi:** v2.1 (Selaras Hasil Audit Arsitektur & Keamanan)

---

## 1. Gambaran Besar Cara Menyambungkan Backend & Frontend

Agar Backend dan Frontend bekerja **paralel tanpa saling menunggu**, integrasi memakai pola **Contract-First**:

1. **Kontrak Tunggal:** Backend membekukan `docs/openapi.yaml` dan folder `src/contracts/` (skema Zod + tipe TypeScript).
2. **Typed Client & Mock Fixtures:** Backend menyediakan `src/shared/api-client/` dan contoh JSON realistis agar Frontend langsung membangun seluruh layar (Login Staf, Intake, Workshop Board, Live Tracker, Cost Approval) memakai mock sebelum database aktif.
3. **Switch Mock → Live API:** Saat endpoint siap, Frontend cukup mengubah `NEXT_PUBLIC_API_MODE=mock` menjadi `live` tanpa merombak komponen UI.

```mermaid
flowchart LR
    FE["Frontend UI<br/>(Login, Intake, Board, /track/[token])"]
    CLIENT["src/shared/api-client/<br/>+ src/contracts/ (Zod Types)"]
    API["Next.js Route Handlers<br/>(/api/auth, /api/tickets, /api/public/track)"]
    RT["Supabase Private Broadcast<br/>(Receive-Only: workshop:id & ticket:token)"]
    DB[("Supabase PostgreSQL<br/>(Strict RLS + ACID RPC + 7-State FSM)")]

    FE --> CLIENT
    CLIENT -- "HTTP JSON (Contract-First)" --> API
    API -- "Validated Write / ACID RPC" --> DB
    API -- "Server-Only Broadcast" --> RT
    RT -- "Live UI Refresh (No PII, Anti-Spoof)" --> FE
```

---

## 2. Kontrak Seluruh Endpoint MVP v1 (Siap Pakai untuk Frontend)

Semua endpoint mengembalikan format seragam:
- **Sukses:** `{ "data": ... }`
- **Error:** `{ "error": { "code": "...", "message": "...", "fields"?: { "namaField": ["pesan"] }, "requestId": "..." } }`

### 2.1 Login & Logout Staf Bengkel (`POST /api/auth/login` & `POST /api/auth/logout`)
- **Request `POST /api/auth/login`:**
```json
{
  "email": "mekanik@bengkelmitra.local",
  "password": "••••••••"
}
```
- **Response `200 OK`:** Mengatur cookie sesi `@supabase/ssr` berdurasi panjang (30 hari) dan mengembalikan:
```json
{
  "data": {
    "user_id": "2b1e94a0-...",
    "workshop_id": "11a8f0c2-...",
    "workshop_name": "Bengkel Motor Mandiri",
    "role": "mechanic"
  }
}
```
- **Logout (`POST /api/auth/logout`):** Menghapus sesi staf dan mengembalikan `{ "data": { "logged_out": true } }`.

### 2.2 Buat Tiket Intake Cepat (`POST /api/tickets`)
- **Headers disarankan:** `X-Idempotency-Key: <uuid-v4>` (dibuat 1x per pembukaan form; jika dikirim ulang dengan plat sama mengembalikan tiket yang sudah tercipta; jika dipakai ulang untuk plat berbeda ditolak `409 IDEMPOTENCY_KEY_REUSED`).
- **Request Body:**
```json
{
  "license_plate": "BE 1234 AB",
  "customer_whatsapp": "081234567890",
  "customer_name_initial": "S.R.",
  "complaint": "Ganti oli dan cek rem depan bunyi"
}
```
- **Response `201 Created`:**
```json
{
  "data": {
    "id": "8e1f7c22-...",
    "ticket_code": "SR-20261127-4821",
    "queue_date": "2026-11-27",
    "queue_number": 5,
    "ticket_status": "ANTRE",
    "license_plate": "BE 1234 AB",
    "customer_name_initial": "S.R.",
    "complaint": "Ganti oli dan cek rem depan bunyi",
    "tracking_token": "9f84a2c0e71b4d1289ab0123cd45ef67",
    "tracking_url": "https://servisroda.vercel.app/track/9f84a2c0e71b4d1289ab0123cd45ef67",
    "wa_link": "https://wa.me/6281234567890?text=Halo%2C%20tiket%20servis%20Anda%20SR-20261127-4821...",
    "created_at": "2026-11-27T10:15:00.000Z"
  }
}
```

### 2.3 Ambil Daftar Antrean Bengkel (`GET /api/tickets?date=2026-11-27`)
- **Query opsional:** `status`, `date` (default hari ini WIB), `plate`.
- **Response `200 OK`:**
```json
{
  "data": {
    "tickets": [
      {
        "id": "8e1f7c22-...",
        "ticket_code": "SR-20261127-4821",
        "queue_date": "2026-11-27",
        "queue_number": 5,
        "license_plate": "BE 1234 AB",
        "customer_name_initial": "S.R.",
        "complaint": "Ganti oli dan cek rem depan bunyi",
        "ticket_status": "DIKERJAKAN",
        "has_pending_approval": false,
        "allowed_next_statuses": ["MENUNGGU_SPAREPART", "MENUNGGU_APPROVAL_BIAYA", "SELESAI"],
        "wa_link": "https://wa.me/6281234567890?text=...",
        "updated_at": "2026-11-27T10:25:00.000Z"
      }
    ]
  }
}
```
> **Catatan Penting `allowed_next_statuses`:** Saat `ticket_status === "MENUNGGU_APPROVAL_BIAYA"` dan approval masih `pending`, `allowed_next_statuses` bernilai **`[]` (kosong)** karena mekanik tidak boleh melompati persetujuan pelanggan secara manual.

### 2.4 Detail Lengkap Tiket untuk Staf (`GET /api/tickets/[id]`)
- **Response `200 OK`:** Mengembalikan objek tiket lengkap (termasuk `customer_whatsapp` khusus layar staf bengkel), array `items`, array `approvals`, dan array `timeline` (`status_logs`).

### 2.5 Ubah Status Tiket (`PATCH /api/tickets/[id]/status`)
- **Request Body:**
```json
{
  "expected_current_status": "DIKERJAKAN",
  "next_status": "SELESAI",
  "note": "Oli dan kampas rem depan sudah diganti"
}
```
- **Penjelasan `expected_current_status` (Opsional namun sangat disarankan):** Mencegah *race condition* bila 2 mekanik menekan tombol bersamaan di layar berbeda (`409 STALE_TICKET_STATE`).
- **Response `200 OK`:** Objek tiket terbaru + `allowed_next_statuses` + `wa_link` terbaru.

### 2.6 Tambah Item Servis / Sparepart (`POST /api/tickets/[id]/items`)
- **Request Body:**
```json
{
  "item_name": "Oli Mesin MPX2 0.8L",
  "quantity": 1,
  "price": 55000
}
```
- **Response `201 Created`:** Mengembalikan objek item yang tersimpan. Jika tiket sudah berstatus `SELESAI`, `DIAMBIL`, atau `DIBATALKAN`, ditolak dengan **`409 TICKET_LOCKED`**.

### 2.7 Ajukan Persetujuan Biaya Tambahan (`POST /api/tickets/[id]/approvals`)
- **Request Body:**
```json
{
  "additional_cost_amount": 85000,
  "description": "Kampas rem depan habis total, perlu penggantian"
}
```
- **Response `201 Created`:**
```json
{
  "data": {
    "approval": {
      "id": "3c9a11d0-...",
      "service_ticket_id": "8e1f7c22-...",
      "additional_cost_amount": 85000,
      "description": "Kampas rem depan habis total, perlu penggantian",
      "approval_status": "pending",
      "created_at": "2026-11-27T10:40:00.000Z"
    },
    "ticket_status": "MENUNGGU_APPROVAL_BIAYA",
    "approval_url": "https://servisroda.vercel.app/track/9f84a2c0e71b4d1289ab0123cd45ef67#approval",
    "wa_link": "https://wa.me/6281234567890?text=Ada%20persetujuan%20biaya%20tambahan..."
  }
}
```

### 2.8 Pelacakan Publik Pelanggan Tanpa Login (`GET /api/public/track/[token]`)
- **Akses:** Publik (tanpa cookie/JWT), diverifikasi dengan `tracking_token`.
- **Response `200 OK`:**
```json
{
  "data": {
    "workshop_name": "Bengkel Motor Mandiri",
    "workshop_address": "Jl. Contoh No. 12, Bandar Lampung",
    "ticket_code": "SR-20261127-4821",
    "queue_date": "2026-11-27",
    "queue_number": 5,
    "license_plate_masked": "BE **** AB",
    "customer_name_initial": "S.R.",
    "complaint": "Ganti oli dan cek rem depan bunyi",
    "ticket_status": "MENUNGGU_APPROVAL_BIAYA",
    "ready_at": null,
    "picked_up_at": null,
    "items": [
      { "id": "...", "item_name": "Oli Mesin MPX2 0.8L", "quantity": 1, "price": 55000 }
    ],
    "active_approval": {
      "id": "3c9a11d0-...",
      "additional_cost_amount": 85000,
      "description": "Kampas rem depan habis total, perlu penggantian",
      "approval_status": "pending",
      "created_at": "2026-11-27T10:40:00.000Z"
    },
    "timeline": [
      { "status": "ANTRE", "note": "Tiket baru masuk antrean", "created_at": "2026-11-27T10:15:00.000Z" },
      { "status": "DIKERJAKAN", "note": "Pekerjaan dimulai", "created_at": "2026-11-27T10:20:00.000Z" },
      { "status": "MENUNGGU_APPROVAL_BIAYA", "note": "Menunggu persetujuan biaya tambahan", "created_at": "2026-11-27T10:40:00.000Z" }
    ]
  }
}
```
> **Privasi Terjamin:** `customer_whatsapp` tidak pernah dikirim pada respons publik ini.

### 2.9 Keputusan Biaya oleh Pelanggan (`POST /api/public/track/[token]/approvals/[approvalId]`)
- **Request Body:** `{ "decision": "approved" }` *(atau `"rejected"`).*
- **Response `200 OK`:**
```json
{
  "data": {
    "approval_id": "3c9a11d0-...",
    "approval_status": "approved",
    "customer_decided_at": "2026-11-27T10:45:10.000Z",
    "ticket_status": "DIKERJAKAN"
  }
}
```

---

## 3. Kontrak Supabase Realtime untuk Frontend (Private Receive-Only)

Demi mencegah pihak luar memalsukan (*spoofing*) pesan status di layar pelanggan, **kedua** channel wajib diinisialisasi dengan **`{ config: { private: true } }`**:

```typescript
const channel = supabase.channel(`ticket:${trackingToken}`, {
  config: { private: true },
})
```

| Halaman Frontend | Channel Topic | Opsi Wajib | Event Name | Aksi di Frontend |
|---|---|---|---|---|
| **Halaman Pelanggan (`/track/[token]`)** | `ticket:<tracking_token>` | `{ config: { private: true } }` (tanpa login, diizinkan RLS `SELECT`-only jika token valid) | `ticket.updated` | Update badge status seketika, lalu panggil `GET /api/public/track/[token]` untuk menyegarkan timeline & `active_approval`. |
| **Workshop Queue Board (Mekanik)** | `workshop:<workshop_id>` | `{ config: { private: true } }` (wajib sesi login staf aktif) | `queue.changed`, `approval.decided` | Segarkan daftar kartu tiket (`GET /api/tickets`) & munculkan toast saat pelanggan menyetujui/menolak biaya. |

**Fallback Koneksi Tidak Stabil (Flowchart 3 MODUL 2):**
- Saat status channel `TIMED_OUT` atau `CHANNEL_ERROR`, tampilkan indikator *"Menyambung ulang..."* dan jalankan *fallback polling* tiap 15 detik ke endpoint `GET` terkait hingga Realtime kembali `SUBSCRIBED`.

---

## 4. Peta Kode Error Lengkap (Mapping UI di Frontend)

| HTTP | `error.code` | Arti | Saran Tampilan UI di Frontend |
|---|---|---|---|
| `400` | `VALIDATION_ERROR` | Input form tidak lolos Zod | Tampilkan pesan per kolom dari `error.fields`. |
| `401` | `UNAUTHORIZED` | Sesi staf belum login / kedaluwarsa | Arahkan ke layar login staf (`/workshop/login`). |
| `403` | `FORBIDDEN` | Akun bukan anggota bengkel tersebut | Tampilkan pesan akses ditolak. |
| `404` | `NOT_FOUND` | Token pelacakan / tiket / approval tidak cocok | Tampilkan *"Tiket tidak ditemukan, periksa ulang tautan WhatsApp Anda."* |
| `409` | `INVALID_STATUS_TRANSITION` | Transisi status melanggar 7-state FSM | Segarkan kartu tiket & tampilkan toast informasi. |
| `409` | `STALE_TICKET_STATE` | Tiket baru saja diubah mekanik lain | Segarkan papan antrean otomatis & beri tahu mekanik status sudah berubah. |
| `409` | `PENDING_APPROVAL_UNRESOLVED` | Mekanik mencoba lanjut kerja saat approval masih `pending` | Tampilkan peringatan *"Menunggu keputusan biaya dari pelanggan."* |
| `409` | `APPROVAL_ALREADY_DECIDED` | Keputusan biaya diklik ulang | Kunci tombol Setuju/Tolak & tampilkan keputusan yang sudah tercatat. |
| `409` | `PENDING_APPROVAL_EXISTS` | Mengajukan biaya baru saat masih ada yang `pending` | Beri tahu mekanik untuk menunggu keputusan biaya sebelumnya. |
| `409` | `TICKET_LOCKED` | Menambah item pada tiket `SELESAI`/`DIAMBIL`/`DIBATALKAN` | Sembunyikan/nonaktifkan tombol tambah item pada tiket selesai. |
| `409` | `IDEMPOTENCY_KEY_REUSED` | `X-Idempotency-Key` dipakai ulang dengan plat berbeda | Buat UUID baru setiap kali form di-reset untuk pelanggan baru. |
| `429` | `RATE_LIMITED` | Terlalu banyak percobaan dalam waktu singkat | Tampilkan *"Terlalu banyak permintaan, coba beberapa saat lagi."* |
| `500` | `INTERNAL_ERROR` | Gangguan server internal | Tampilkan tombol *Coba Lagi* + `requestId`. |

---

## 5. Panduan Negosiasi Teknis dengan Rekan Frontend (7 Poin Kunci)

### Poin 1 — Sinkronisasi Pembagian Peran di MODUL 1
- **Fakta:** Di `docs/modul/MODUL1` baris 31–32, nama Muhammad Rifky Putra Asisyaefi masih tercatat di Frontend dan Sulis Stiono di Backend.
- **Kalimat Negosiasi:** *"Supaya dokumen Semifinal 30 November kita konsisten 100% dengan pembagian kerja nyata sekarang, yuk kita update tabel anggota di MODUL 1 & MODUL 7 bareng Kak Adytia sebelum ekspor PDF."*

### Poin 2 — Sesi Login Staf 1x (30 Hari) vs Target Intake `<30 Detik` (US-01)
- **Alasan Teknis:** Di draf awal US-01 tertulis tanpa login mekanik, tapi kalau `/api/tickets` dibuka tanpa login sama sekali, orang iseng yang tahu URL bisa mengacaukan antrean bengkel dan RLS tidak bisa mengunci data per bengkel.
- **Win-Win untuk Frontend:** *"Kita pakai 1 halaman login sederhana (`POST /api/auth/login`) dengan cookie sesi 30 hari di HP bengkel. Jadi mekanik cuma login sekali di awal pemasangan, dan setiap hari saat pelanggan datang form intake langsung terbuka `<30 detik` tanpa login ulang."*

### Poin 3 — Larangan Query Langsung `service_tickets` dari Browser dengan `anon key`
- **Alasan Teknis:** Kekhawatiran privasi nomor HP & plat nomor di survei tim mencapai **3.64/5**. Membuka `SELECT` publik ke `service_tickets` membocorkan seluruh nomor WA pelanggan.
- **Win-Win untuk Frontend:** *"Frontend cukup panggil 1 endpoint `GET /api/public/track/[token]` — semua data tiket, item, approval aktif, dan timeline sudah tergabung rapi tanpa harus query 4 tabel sendiri."*

### Poin 4 — Semua Perubahan Status Lewat `PATCH /api/tickets/[id]/status`
- **Win-Win untuk Frontend:** *"Backend sudah mengirimkan `allowed_next_statuses` dan `wa_link` siap pakai di tiap tiket, sekaligus menangani `expected_current_status` kalau ada 2 mekanik klik barengan. Frontend tinggal merender tombol berdasarkan `allowed_next_statuses`."*

### Poin 5 — Tampilan Plat Nomor di Halaman Publik (`/track/[token]`)
- **Opsi untuk Disepakati Bersama:** Pakai `license_plate_masked` (`BE **** AB` — direkomendasikan demi nilai privasi di juri) atau plat utuh, tetap **tanpa** nomor WA mentah.

### Poin 6 — Kontrak `src/contracts/` (`snake_case`) & Mock-First Sebelum Integrasi
- **Kesepakatan Praktis:** Bekukan `snake_case` (selaras kolom PostgreSQL MODUL 3) di Fase 1; Backend menyerahkan `src/contracts/` + `src/shared/api-client/` agar Frontend langsung jalan paralel.

### Poin 7 — `X-Idempotency-Key` & `{ config: { private: true } }` di Realtime
- **Win-Win untuk Frontend:** *"Cukup buat `crypto.randomUUID()` baru tiap kali form intake dibuka/di-reset, dan tambahkan `{ config: { private: true } }` saat `supabase.channel(...)`. Itu otomatis mencegah tiket kembar saat sinyal bengkel jelek dan mencegah orang luar mengirim event Realtime palsu."*

---

## 6. Checklist Handoff Sebelum Integrasi (Fase 4)

- [ ] Pembagian peran resmi di MODUL 1 & MODUL 7 sudah diselaraskan bersama tim.
- [ ] Konvensi `snake_case`, layar login staf 1x, dan opsi `license_plate_masked` sudah disepakati.
- [ ] `docs/openapi.yaml` dan `src/contracts/` sudah dibekukan (Gate 1 disetujui).
- [ ] Frontend sudah menguji seluruh alur utama memakai `src/shared/api-client/` terhadap mock JSON.
- [ ] `.env.example` hanya berisi variabel publik (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_APP_URL`).
- [ ] Uji end-to-end 3 skenario inti lulus: (1) Login staf → Intake `<30 detik` → `wa.me`, (2) Ajukan & Setujui/Tolak Biaya Tambahan real-time (`private: true`), (3) Status `SELESAI` → `DIAMBIL`.
