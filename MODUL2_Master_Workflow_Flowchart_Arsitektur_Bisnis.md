# MODUL 2: Master Workflow & Flowchart Arsitektur Bisnis

**Proyek:** ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops  
**Tim:** LumenGnosis-Team  
**Kasus:** Case 2 — Stronger Communities and Everyday Services  
**Kompetisi:** STACK 2026 by GDGoC ITB  
**Tanggal Dokumen:** 27 November 2026  
**Status:** FINAL — untuk pelaksanaan MODUL 3 hingga MODUL 7  

---

## 1. Ringkasan Eksekutif MODUL 2

MODUL 2 menyajikan arsitektur bisnis dan alur sistem ServisRoda melalui tiga flowchart inti:

1. **Flowchart 1: End-to-End Service Lifecycle** — dari pelanggan datang hingga motor diambil, mencakup input tiket <30 detik, nomor antrian, status bertahap, persetujuan biaya, notifikasi WhatsApp, dan pembayaran.
2. **Flowchart 2: Cost Approval & Exception Handling** — mekanik menemukan kerusakan tambahan, mengajukan biaya, pelanggan setuju/tolak melalui tautan, dan state machine database berubah otomatis.
3. **Flowchart 3: Data Synchronization & Realtime Fallback** — alur Supabase Realtime, penanganan koneksi tidak stabil, paper fallback, dan local demo mode dengan synthetic seed data.

Setiap flowchart disajikan dalam **dua format sekaligus**: Diagram Mermaid.js siap render dan Diagram Alur ASCII terperinci dengan penjelasan setiap simpul keputusan (decision node).

Semua status dan fitur dalam diagram ini menggunakan label kejujuran: **[IMPLEMENTED / MVP v1]**, **[PLANNED / SEMIFINAL-FINAL]**, dan **[OUT OF SCOPE v1 / STRETCH GOAL]**.

---

## 2. Flowchart 1 — End-to-End Service Lifecycle

### 2.1 Diagram Mermaid.js

```mermaid
flowchart TD
    %% Styles
    classDef default fill:#f9f9f9,stroke:#333,stroke-width:2px
    classDef decision fill:#fff3cd,stroke:#856404,stroke-width:2px
    classDef action fill:#d4edda,stroke:#28a745,stroke-width:2px
    classDef notify fill:#cce5ff,stroke:#007bff,stroke-width:2px
    classDef end fill:#f8d7da,stroke:#dc3545,stroke-width:2px

    %% Start
    A([Pelanggan Datang ke Bengkel]) --> B

    %% Step 1: Mechanic intake
    B[Mekanik Buka Mechanic Quick-Intake Form<br/>Web Mobile Tanpa Login]:::action
    B --> C

    C[Input Plat Nomor, Nomor WhatsApp,<br/>Keluhan Singkat]:::action
    C --> D

    D{Waktu Input &lt; 30 Detik?}:::decision
    D -- Ya --> E
    D -- Tidak --> C

    E[Sistem Generate Kode Tiket Unik +<br/>Nomor Antrian + Token Pelacakan]:::action
    E --> F

    F[Tiket Disimpan Supabase<br/>Status Awal: ANTRE]:::action
    F --> G

    G[Notifikasi WhatsApp via wa.me<br/>Kirim Nomor Antrian + Tautan /track/[token]]:::notify
    G --> H

    %% Step 2: Mechanic board
    H[Mekanik Lihat Workshop Queue Board<br/>Semua Tiket Real-time]:::action
    H --> I

    I{Ubah Status ke DIKERJAKAN?}:::decision
    I -- Ya --> J
    I -- Tetap Antre --> H

    J[Status Tiket: DIKERJAKAN<br/>Realtime Update ke Semua Layar]:::action
    J --> K

    %% Step 3: Sparepart branch
    K{Sparepart Tersedia?}:::decision
    K -- Ya --> L
    K -- Tidak --> M

    L[Lanjutkan Pekerjaan<br/>Status Masih DIKERJAKAN]:::action
    L --> N

    M[Status: MENUNGGU_SPAREPART<br/>Notifikasi WA ke Pelanggan]:::notify
    M --> O

    O{Sparepart Tiba?}:::decision
    O -- Ya --> J
    O -- Belum Tiba --> M

    %% Step 4: Cost approval branch
    N{Kerusakan Tambahan Ditemukan?}:::decision
    N -- Ya --> P
    N -- Tidak --> Q

    P[Mekanik Ajukan Biaya Tambahan<br/>Rincian + Estimasi Biaya]:::action
    P --> R

    R[Status: MENUNGGU_APPROVAL_BIAYA<br/>Generate Tautan Approval Unik]:::action
    R --> S

    S[Kirim Tautan Approval ke Pelanggan via WhatsApp]:::notify
    S --> T

    T{Pelanggan Setuju Biaya Tambahan?}:::decision
    T -- Ya --> U
    T -- Tolak --> V
    T -- Belum Respon --> T

    U[Status Kembali ke DIKERJAKAN<br/>Lanjutkan Pekerjaan]:::action
    U --> Q

    V[Mekanik Diberi Notifikasi Penolakan<br/>Pekerjaan Dihentikan pada Bagian Terkait]:::action
    V --> Q

    %% Step 5: Completion
    Q[Pekerjaan Selesai<br/>Status: SELESAI]:::action
    Q --> W

    W[Notifikasi WhatsApp Otomatis<br/>Motor Siap Diambil]:::notify
    W --> X

    X[Pelanggan Datang Mengambil Motor<br/>Status: DIAMBIL]:::action
    X --> Y

    Y[Pembayaran Cash / QRIS di Lokasi<br/>Di Luar Sistem ServisRoda v1]:::end
    Y --> Z((Selesai))

    %% Connections back to board
    H -.-> F
    J -.-> H
```

### 2.2 Diagram Alur ASCII Terperinci

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ FLOWCHART 1: END-TO-END SERVICE LIFECYCLE — SERVISRODA MVP v1              │
└─────────────────────────────────────────────────────────────────────────────┘

  [START] Pelanggan Datang ke Bengkel
            │
            ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ STEP 1: Mekanik Intake Cepat (<30 detik)                             │
  │  [ACTION] Mekanik buka Mechanic Quick-Intake Form (web mobile)       │
  │           Input: plat nomor, nomor WhatsApp, keluhan singkat         │
  │  [DECISION] Waktu input < 30 detik?                                  │
  │    ├─ Ya ───────────────────────────────────────────────────────┐    │
  │    └─ Tidak ─────────────────────────────── (kembali ke input) ─┘    │
  │            │                                                          │
  │            ▼                                                          │
  │  [ACTION] Sistem generate kode tiket unik + nomor antrian + token   │
  │           pelacakan                                                  │
  │  [ACTION] Tiket disimpan Supabase, status awal: ANTRE                │
  │  [NOTIFY] Kirim notifikasi WhatsApp via wa.me                        │
  │           (nomor antrian + tautan /track/[token]) ke pelanggan       │
  │            │                                                          │
  │            ▼                                                          │
  └─────────────────────────────────────────────────────────────────────┘
            │
            ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ STEP 2: Workshop Queue Board (Mekanik)                               │
  │  [ACTION] Mekanik lihat semua tiket real-time di papan antrian       │
  │  [DECISION] Ubah status ke DIKERJAKAN?                               │
  │    ├─ Ya ───────────────────────────────────────────────────────┐    │
  │    └─ Tetap Antre ──────────────────────────────── (tetap di papan)─┘│
  │            │                                                          │
  │            ▼                                                          │
  │  [ACTION] Status tiket: DIKERJAKAN, update real-time semua layar     │
  │            │                                                          │
  │            ▼                                                          │
  └─────────────────────────────────────────────────────────────────────┘
            │
            ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ STEP 3: Sparepart Branch                                             │
  │  [DECISION] Sparepart tersedia?                                      │
  │    ├─ Ya ──────────────────────► [ACTION] Lanjutkan pekerjaan        │
  │    │                          │   (status masih DIKERJAKAN)          │
  │    │                          │                                          │
  │    │                          ▼                                          │
  │    └─ Tidak ───────────────► [ACTION] Status: MENUNGGU_SPAREPART     │
  │                               [NOTIFY] Notifikasi WA ke pelanggan      │
  │                               │                                          │
  │                               ▼                                          │
  │                        [DECISION] Sparepart tiba?                      │
  │                          ├─ Ya ──► (kembali ke lanjutkan pekerjaan)   │
  │                          └─ Tidak ──► (tetap menunggu sparepart)      │
  │                                                                       │
  └─────────────────────────────────────────────────────────────────────┘
            │
            ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ STEP 4: Cost Approval Branch                                         │
  │  [DECISION] Kerusakan tambahan ditemukan?                            │
  │    ├─ Ya ───────────────────────────────────────────────────────┐    │
  │    │      [ACTION] Mekanik ajukan biaya tambahan (rincian + est)  │    │
  │    │      [ACTION] Status: MENUNGGU_APPROVAL_BIAYA                 │    │
  │    │      [ACTION] Generate tautan approval unik                   │    │
  │    │      [NOTIFY] Kirim tautan approval ke pelanggan via WhatsApp │    │
  │    │      [DECISION] Pelanggan setuju biaya tambahan?               │    │
  │    │        ├─ Ya ──► [ACTION] Status kembali ke DIKERJAKAN        │    │
  │    │        ├─ Tolak ──► [ACTION] Mekanik diberi notif penolakan   │    │
  │    │        │                        pekerjaan dihentikan           │    │
  │    │        └─ Belum Respon ──► (tunggu respons pelanggan)        │    │
  │    └─ Tidak ───────────────────────────────────────────────────────┘    │
  │            │                                                          │
  │            ▼                                                          │
  └─────────────────────────────────────────────────────────────────────┘
            │
            ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ STEP 5: Completion & Pickup                                          │
  │  [ACTION] Pekerjaan selesai, status: SELESAI                          │
  │  [NOTIFY] Notifikasi WhatsApp otomatis: motor siap diambil           │
  │  [ACTION] Pelanggan datang mengambil motor, status: DIAMBIL          │
  │  [END] Pembayaran Cash / QRIS di lokasi (di luar sistem v1)         │
  └─────────────────────────────────────────────────────────────────────┘
            │
            ▼
  [END] Siklus servis selesai

─────────────────────────────────────────────────────────────────────────────
LEGENDA STATUS FITUR:
  [ACTION]  = Tindakan sistem / pengguna
  [DECISION] = Simpul keputusan (cabang alur)
  [NOTIFY]  = Notifikasi eksternal (WhatsApp via wa.me)
  [END]     = Titik akhir alur

LABEL KEJUJURAN FITUR (seluruh alur di atas):
  - Input tiket <30 detik: [IMPLEMENTED / MVP v1]
  - Nomor antrian digital: [IMPLEMENTED / MVP v1]
  - Notifikasi WhatsApp zero-install: [IMPLEMENTED / MVP v1]
  - Status real-time via Supabase Realtime: [IMPLEMENTED / MVP v1]
  - Persetujuan biaya melalui tautan: [IMPLEMENTED / MVP v1]
  - Riwayat servis lookup: [PLANNED / SEMIFINAL-FINAL]
  - Payment gateway settlement: [OUT OF SCOPE v1 / STRETCH GOAL]
  - Camera-based greeting / AI voice: [OUT OF SCOPE v1 / STRETCH GOAL]
─────────────────────────────────────────────────────────────────────────────
```

### 2.3 Penjelasan Setiap Simpul Keputusan (Decision Node)

| Simpul | Pertanyaan Keputusan | Cabang Ya | Cabang Tidak | Dampak pada State Tiket |
|---|---|---|---|---|
| D | Waktu input < 30 detik? | Lanjut ke generate tiket | Kembali ke form input | Tidak ada perubahan state |
| I | Ubah status ke DIKERJAKAN? | Status → DIKERJAKAN | Tetap di antre | State berubah ANTRE → DIKERJAKAN |
| K | Sparepart tersedia? | Lanjut pekerjaan | Status → MENUNGGU_SPAREPART | State berubah DIKERJAKAN → MENUNGGU_SPAREPART |
| O | Sparepart tiba? | Kembali ke DIKERJAKAN | Tetap menunggu | State tetap MENUNGGU_SPAREPART |
| N | Kerusakan tambahan ditemukan? | Ajukan biaya tambahan | Lanjut ke selesai | State → MENUNGGU_APPROVAL_BIAYA |
| T | Pelanggan setuju biaya tambahan? | Status → DIKERJAKAN | Pekerjaan dihentikan, notifikasi mekanik | State MENUNGGU_APPROVAL_BIAYA → DIKERJAKAN atau batal |

---

## 3. Flowchart 2 — Cost Approval & Exception Handling

### 3.1 Diagram Mermaid.js

```mermaid
flowchart TD
    classDef default fill:#f9f9f9,stroke:#333,stroke-width:2px
    classDef decision fill:#fff3cd,stroke:#856404,stroke-width:2px
    classDef action fill:#d4edda,stroke:#28a745,stroke-width:2px
    classDef notify fill:#cce5ff,stroke:#007bff,stroke-width:2px
    classDef exception fill:#f8d7da,stroke:#dc3545,stroke-width:2px

    A[Mekanik Temukan Kerusakan Tambahan<br/>Saat Pekerjaan Berlangsung]:::action
    A --> B

    B[Mekanik Input Rincian Kerusakan +<br/>Estimasi Biaya Tambahan di Sistem]:::action
    B --> C

    C[Sistem Generate Tautan Approval Unik<br/>Terkait ID Tiket Tertentu]:::action
    C --> D

    D[Status Tiket Berubah Otomatis:<br/>MENUNGGU_APPROVAL_BIAYA]:::action
    D --> E

    E[Sistem Kirim Tautan Approval ke Pelanggan<br/>Via WhatsApp (wa.me click-to-chat)]:::notify
    E --> F

    F[Pelanggan Buka Tautan Approval di Ponsel<br/>Tanpa Login, Lihat Rincian Biaya]:::action
    F --> G

    G{Pilihan Pelanggan}:::decision
    G -- Setuju --> H
    G -- Tolak --> I
    G -- Abaikan/Biarkan --> J

    H[Pelanggan Klik Setuju]:::action
    H --> K

    K[Sistem Catat Persetujuan di Tabel cost_approvals<br/>Status Tiket Kembali ke DIKERJAKAN]:::action
    K --> L

    L[Mekanik Dapat Notifikasi Setuju<br/>Lanjutkan Pekerjaan Tambahan]:::notify
    L --> M

    I[Pelanggan Klik Tolak]:::action
    I --> N

    N[Sistem Catat Penolakan di Tabel cost_approvals<br/>Status Tiket: Pekerjaan Dihentikan pada Bagian Terkait]:::exception
    N --> O

    O[Mekanik Dapat Notifikasi Penolakan<br/>Informasikan Pelanggan Secara Langsung]:::notify
    O --> M

    J[Pelanggan Belum Respon<br/>Dalam Waktu Tertentu]:::action
    J --> P

    P[Status Tetik Tetap MENUNGGU_APPROVAL_BIAYA<br/>Pengingat Berkala ke Pelanggan [PLANNED]]:::action
    P --> Q

    Q[Mekanik Diberi Peringatan Belum Ada Respon<br/>Tidak Melanjutkan Pekerjaan Tambahan Tanpa Approval]:::action
    Q --> M

    M((Selesai Proses Persetujuan Biaya))

    %% Styling for out-of-scope
    P:::exception
```

### 3.2 Diagram Alur ASCII Terperinci

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ FLOWCHART 2: COST APPROVAL & EXCEPTION HANDLING — SERVISRODA MVP v1        │
└─────────────────────────────────────────────────────────────────────────────┘

  [START] Mekanik Temukan Kerusakan Tambahan Saat Pekerjaan Berlangsung
            │
            ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ STEP 1: Input Rincian Biaya Tambahan                                 │
  │  [ACTION] Mekanik input rincian kerusakan + estimasi biaya di sistem │
  │  [ACTION] Sistem generate tautan approval unik terkait ID tiket     │
  │  [ACTION] Status tiket berubah otomatis: MENUNGGU_APPROVAL_BIAYA    │
  │            │                                                          │
  │            ▼                                                          │
  └─────────────────────────────────────────────────────────────────────┘
            │
            ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ STEP 2: Notifikasi ke Pelanggan                                      │
  │  [NOTIFY] Sistem kirim tautan approval ke pelanggan via WhatsApp     │
  │           (wa.me click-to-chat, tidak perlu login)                   │
  │  [ACTION] Pelanggan buka tautan approval di ponsel                   │
  │           (tanpa login, lihat rincian biaya)                         │
  │            │                                                          │
  │            ▼                                                          │
  └─────────────────────────────────────────────────────────────────────┘
            │
            ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ STEP 3: Pilihan Pelanggan (Decision Node)                            │
  │  [DECISION] Pilihan pelanggan:                                       │
  │    ├─ SETUJU ───────────────────────────────────────────────────┐   │
  │    │   [ACTION] Pelanggan klik Setuju                            │   │
  │    │   [ACTION] Sistem catat persetujuan di tabel cost_approvals  │   │
  │    │   [ACTION] Status tiket kembali ke DIKERJAKAN                │   │
  │    │   [NOTIFY] Mekanik dapat notifikasi setuju                   │   │
  │    │   [ACTION] Mekanik lanjutkan pekerjaan tambahan              │   │
  │    └───────────────────────────────────────────────────────────────┘   │
  │                                                                        │
  │    ├─ TOLAK ────────────────────────────────────────────────────┐      │
  │    │   [ACTION] Pelanggan klik Tolak                           │      │
  │    │   [ACTION] Sistem catat penolakan di tabel cost_approvals   │      │
  │    │   [ACTION] Status tiket: pekerjaan dihentikan pada bagian    │      │
  │    │           terkait                                            │      │
  │    │   [NOTIFY] Mekanik dapat notifikasi penolakan                │      │
  │    │   [ACTION] Mekanik informasikan pelanggan secara langsung   │      │
  │    └───────────────────────────────────────────────────────────────┘      │
  │                                                                        │
  │    ├─ BELUM RESPON ─────────────────────────────────────────────┐        │
  │    │   [ACTION] Status tetap MENUNGGU_APPROVAL_BIAYA            │        │
  │    │   [ACTION] Pengingat berkala ke pelanggan [PLANNED]         │        │
  │    │   [ACTION] Mekanik diberi peringatan belum ada respon        │        │
  │    │   [ACTION] Tidak melanjutkan pekerjaan tambahan tanpa       │        │
  │    │           approval                                            │        │
  │    └───────────────────────────────────────────────────────────────┘        │
  │                                                                             │
  └─────────────────────────────────────────────────────────────────────────────┘
            │
            ▼
  [END] Selesai proses persetujuan biaya

─────────────────────────────────────────────────────────────────────────────
STATE MACHINE DATABASE (cost_approvals):

  Tabel: cost_approvals
  Kolom: id, ticket_id, additional_cost_amount, description, status,
         customer_decision, decided_at, created_at

  Status transisi:
  pending ──(pelanggan setuju)──► approved ──► ticket.status = DIKERJAKAN
  pending ──(pelanggan tolak)────► rejected ──► ticket.status = DIKERJAKAN
                                       (p pekerjaan tambahan dihentikan)
  pending ──(timeout)────────────► pending ──► reminder [PLANNED]

ATURAN KETAMPAKAN:
  - Satu persetujuan per ID tiken, deduplikasi otomatis
  - Pekerjaan tambahan TIDAK boleh dimulai sebelum pelanggan setuju
  - Mekanik tidak dapat mengubah keputusan pelanggan secara paksa
  - Semua keputusan dicatat dengan stempel waktu untuk audit

LABEL KEJUJURAN:
  - Input biaya tambahan + tautan approval: [IMPLEMENTED / MVP v1]
  - Status state machine otomatis: [IMPLEMENTED / MVP v1]
  - Pengingat berkala (timeout): [PLANNED / SEMIFINAL-FINAL]
─────────────────────────────────────────────────────────────────────────────
```

### 3.3 State Machine Tabel Cost Approval

| State | Trigger | Next State | Action Database | Notifikasi |
|---|---|---|---|---|
| `pending` | Pelanggan klik Setuju | `approved` | `cost_approvals.status = 'approved'`, `ticket.status = 'DIKERJAKAN'` | Mekanik menerima notif setuju |
| `pending` | Pelanggan klik Tolak | `rejected` | `cost_approvals.status = 'rejected'`, `ticket.status = 'DIKERJAKAN'` (pekerjaan tambahan dihentikan) | Mekanik menerima notif penolakan |
| `pending` | Timeout (belum respon) | `pending` | Tidak ada perubahan, reminder [PLANNED] | Mekanik diberi peringatan |
| `approved` / `rejected` | — | Terminal | Tidak ada transisi lebih lanjut | Tidak ada |

---

## 4. Flowchart 3 — Data Synchronization & Realtime Fallback

### 4.1 Diagram Mermaid.js

```mermaid
flowchart TD
    classDef default fill:#f9f9f9,stroke:#333,stroke-width:2px
    classDef decision fill:#fff3cd,stroke:#856404,stroke-width:2px
    classDef action fill:#d4edda,stroke:#28a745,stroke-width:2px
    classDef sync fill:#cce5ff,stroke:#007bff,stroke-width:2px
    classDef fallback fill:#ffe6e6,stroke:#c82333,stroke-width:2px

    A[Mekanik Ubah Status Tiket di Workshop Board]:::action
    A --> B

    B[Update Tulis ke Supabase PostgreSQL<br/>Tabel service_tickets]:::action
    B --> C

    C[Supabase Realtime Broadcast<br/>Perubahan status ke semua client]:::sync
    C --> D

    D{Koneksi Internet Stabil?}:::decision
    D -- Ya --> E
    D -- Tidak --> F

    E[Semua Layar Terupdate Real-time<br/>Tanpa Refresh Manual]:::sync
    E --> G

    F[Koneksi Terputus / Tidak Stabil di Bengkel]:::fallback
    F --> G

    G[Client Deteksi Putus Koneksi<br/>Supabase Realtime Reconnect Otomatis]:::action
    G --> H

    H{Reconnect Berhasil?}:::decision
    H -- Ya --> E
    H -- Tidak --> I

    I[Local Fallback Mode Aktif]:::fallback
    I --> J

    J[Data Tersimpan Lokal di Browser<br/>(IndexedQueue / Local Storage Antrian)]:::fallback
    J --> K

    K[Saat Koneksi Kembali Stabil<br/>Sinkronisasi Data Lokal ke Supabase]:::action
    K --> E

    L[Demo Final Day: Synthetic Seed Data<br/>Jika Tidak Ada Koneksi atau Bengkel Mitra]:::fallback
    L --> M

    M[Antrian dan Status Ditampilkan dari Seed Data<br/>Tanpa Koneksi Internet]:::fallback
    M --> E

    N[Paper Fallback: Catatan Kertas Manual<br/>Selalu Tersedia sebagai Cadangan]:::fallback
    N --> O

    O[Input Tiket Ketik Manual pada Kertas<br/>Dimasukkan ke Sistem Saat Koneksi Kembali]:::action
    O --> E
```

### 4.2 Diagram Alur ASCII Terperinci

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ FLOWCHART 3: DATA SYNCHRONIZATION & REALTIME FALLBACK — SERVISRODA MVP v1   │
└─────────────────────────────────────────────────────────────────────────────┘

  [START] Mekanik Ubah Status Tiket di Workshop Board
            │
            ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ STEP 1: Write ke Database                                            │
  │  [ACTION] Update tulis ke Supabase PostgreSQL, tabel service_tickets │
  │  [SYNC] Supabase Realtime broadcast perubahan ke semua client        │
  │            │                                                          │
  │            ▼                                                          │
  └─────────────────────────────────────────────────────────────────────┘
            │
            ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ STEP 2: Cek Koneksi Internet                                         │
  │  [DECISION] Koneksi internet stabil?                                 │
  │    ├─ Ya ───────────────────────────────────────────────────────┐   │
  │    │   [SYNC] Semua layar terupdate real-time tanpa refresh      │   │
  │    └─ Tidak ─────────────────────────────────────────────────────┘   │
  │            │                                                          │
  │            ▼                                                          │
  └─────────────────────────────────────────────────────────────────────┘
            │
            ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ STEP 3: Reconnect & Fallback                                         │
  │  [ACTION] Client deteksi putus koneksi                               │
  │  [ACTION] Supabase Realtime reconnect otomatis                       │
  │  [DECISION] Reconnect berhasil?                                      │
  │    ├─ Ya ──► (kembali ke real-time update)                          │
  │    └─ Tidak ─────────────────────────────────────────────────────┐   │
  │         [FALLBACK] Local Fallback Mode aktif                        │   │
  │         [FALLBACK] Data tersimpan lokal di browser                  │   │
  │         (IndexedDB / Local Storage antrian)                         │   │
  │            │                                                          │
  │            ▼                                                          │
  │         [ACTION] Saat koneksi kembali stabil, sinkronisasi           │   │
  │                  data lokal ke Supabase                              │   │
  │            │                                                          │
  │            ▼                                                          │
  └─────────────────────────────────────────────────────────────────────┘
            │
            ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ STEP 4: Demo Final Day (Synthetic Seed Data)                         │
  │  [FALLBACK] Jika tidak ada koneksi atau bengkel mitra                │
  │  [FALLBACK] Antrian dan status ditampilkan dari seed data sintetis   │
  │           tanpa koneksi internet                                     │
  │            │                                                          │
  │            ▼                                                          │
  └─────────────────────────────────────────────────────────────────────┘
            │
            ▼
  ┌─────────────────────────────────────────────────────────────────────┐
  │ STEP 5: Paper Fallback (Cadangan Terakhir)                           │
  │  [FALLBACK] Catatan kertas manual selalu tersedia                    │
  │  [ACTION] Input tiket ketik manual pada kertas                       │
  │  [ACTION] Dimasukkan ke sistem saat koneksi kembali                  │
  │            │                                                          │
  │            ▼                                                          │
  └─────────────────────────────────────────────────────────────────────┘
            │
            ▼
  [END] Semua jalur kembali ke real-time update saat koneksi stabil

─────────────────────────────────────────────────────────────────────────────
ARHITEKTUR SINKRONISASI:

  Client (Browser) ←──── Supabase Realtime ────→ Supabase PostgreSQL
        │                                                   │
        ▼                                                   ▼
  Local Storage (fallback)                    Realtime Subscription
        │                                                   │
        └─────────── Sync saat online ──────────────────────┘

STRATEGI FALLBACK (urutan prioritas):
  1. Supabase Realtime (online, stabil) ──► Real-time update semua layar
  2. Reconnect otomatis ──► Coba restore koneksi
  3. Local Fallback Mode ──► Simpan perubahan di browser, sync saat online
  4. Synthetic Seed Data ──► Untuk demo Final Day tanpa koneksi
  5. Paper Fallback ──► Catatan kertas manual, input nanti saat online

LABEL KEJUJURAN:
  - Supabase Realtime broadcast: [IMPLEMENTED / MVP v1]
  - Reconnect otomatis: [IMPLEMENTED / MVP v1]
  - Local fallback (IndexedDB/Local Storage): [PLANNED / SEMIFINAL-FINAL]
  - Synthetic seed data demo: [PLANNED / SEMIFINAL-FINAL]
  - Paper fallback: [IMPLEMENTED / MVP v1] (prosedur, bukan fitur kode)
─────────────────────────────────────────────────────────────────────────────
```

---

## 5. Tabel Status Transisi Tiket (State Machine Lengkap)

| Status Tiket | Artinya | Transisi Dari | Transisi Ke | Trigger | Label Fitur |
|---|---|---|---|---|---|
| `ANTRE` | Tiket baru telah dibuat, menunggu antrian | — | `DIKERJAKAN` | Mekanik ubah status ke dikerjakan | [IMPLEMENTED / MVP v1] |
| `DIKERJAKAN` | Motor sedang dikerjakan oleh mekanik | `ANTRE`, `MENUNGGU_SPAREPART`, `MENUNGGU_APPROVAL_BIAYA` | `MENUNGGU_SPAREPART`, `MENUNGGU_APPROVAL_BIAYA`, `SELESAI` | Sparepart tidak tersedia / kerusakan tambahan / selesai | [IMPLEMENTED / MVP v1] |
| `MENUNGGU_SPAREPART` | Menunggu sparepart tiba | `DIKERJAKAN` | `DIKERJAKAN` | Sparepart tiba | [IMPLEMENTED / MVP v1] |
| `MENUNGGU_APPROVAL_BIAYA` | Menunggu persetujuan biaya tambahan pelanggan | `DIKERJAKAN` | `DIKERJAKAN` | Pelanggan setuju atau tolak | [IMPLEMENTED / MVP v1] |
| `SELESAI` | Pekerjaan servis selesai | `DIKERJAKAN` | `DIAMBIL` | Mekanik tandai selesai | [IMPLEMENTED / MVP v1] |
| `DIAMBIL` | Pelanggan telah mengambil motor | `SELESAI` | — (terminal) | Pelanggan ambil motor | [IMPLEMENTED / MVP v1] |
| `DIBATALKAN` | Tiket dibatalkan | `ANTRE` | — (terminal) | Mekanik atau pelanggan batalkan | [PLANNED / SEMIFINAL-FINAL] |

---

## 6. Integrasi dengan MODUL Selanjutnya

MODUL 2 telah menyediakan alur bisnis lengkap yang menjadi dasar untuk:

- **MODUL 3 (Desain Basis Data):** Tabel `service_tickets`, `cost_approvals`, `status_logs` sesuai state machine di atas.
- **MODUL 4 (Blueprint UI/UX):** Antarmuka Mechanic Intake, Workshop Board, Customer Tracker, Cost Approval Page sesuai flowchart.
- **MODUL 5 (Implementasi Kode):** Server Actions dan API Routes untuk transisi status, generate token, tautan `wa.me`, dan real-time subscription.
- **MODUL 6 (Roadmap Harian):** Jadwal implementasi sesuai alur yang telah didefinisikan.
- **MODUL 7 (Proposal & Video):** Narrasi alur pengguna dan teknis untuk proposal dan video demo.

---

## 7. Kesimpulan MODUL 2

MODUL 2 telah menyelesaikan:

1. **Flowchart 1 (End-to-End Service Lifecycle):** 5 langkah utama dari pelanggan datang hingga pembayaran, dengan 6 decision node dan label kejujuran untuk setiap fitur.
2. **Flowchart 2 (Cost Approval & Exception Handling):** Alur ajukan biaya tambahan, tautan approval, keputusan setuju/tolak/belum respon, dan state machine database.
3. **Flowchart 3 (Data Synchronization & Realtime Fallback):** Alur Supabase Realtime, reconnect otomatis, local fallback, synthetic seed data, dan paper fallback.
4. **Tabel status transisi tiket lengkap** dengan 7 status dan trigger masing-masing.

Langkah selanjutnya adalah eksekusi **MODUL 3: Desain Basis Data Relasional (PostgreSQL / Supabase) & State Machine**, yang akan menyajikan ERD lengkap, SQL DDL siap eksekusi, ENUM status, trigger audit log, fungsi generator kode tiket/token, dan kebijakan Row Level Security (RLS).

---