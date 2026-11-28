# Workflow Modular Backend, Arsitektur Workspace, & Kurasi Skill — ServisRoda

**Proyek:** ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops  
**Tim:** LumenGnosis-Team (STACK 2026 by GDGoC ITB)  
**Penanggung Jawab Backend:** Muhammad Rifky Putra Asisyaefi  
**Tanggal:** 27 November 2026 (Revisi Audit v2.1)

---

## 1. Penyelarasan Workflow Backend dengan MODUL 2 & Timeline STACK 2026

Alur pengembangan diselaraskan langsung dengan tiga flowchart di `docs/modul/MODUL2_Master_Workflow_Flowchart_Arsitektur_Bisnis.md` dan milestone resmi STACK 2026:

| Fase Proyek | Target Waktu | Fokus Backend (Selaras MODUL 2) | Keluaran Terukur |
|---|---|---|---|
| **Fase 0 — Requirement & Audit PRD** | 27 Nov 2026 | Finalisasi & audit PRD Backend (V1 & V2.1), pemetaan bug MODUL 3, dan panduan kontrak Frontend. | `docs/PRD_BACKEND_SERVISRODA.md`, `docs/PANDUAN_INTEGRASI_DAN_NEGOSIASI_FRONTEND.md` |
| **Fase 1 — Desain, Kontrak, & Ports** | 28 Nov 2026 | Desain `ARCHITECTURE.md`, `docs/openapi.yaml`, `docs/GLOSSARY.md`, `docs/adr/`, serta `src/contracts/` termasuk **`ports.ts`** (antarmuka adapter lintas worker). | Kontrak API + port TypeScript + mock JSON siap sebelum cabang paralel dibuat. |
| **GATE 1 (Persetujuan Owner)** | 28 Nov 2026 | Review & persetujuan tertulis oleh Muhammad Rifky Putra Asisyaefi sebelum menulis kode fitur. | Keputusan dicatat oleh `koordinator` di `docs/.agents/STATUS.md`. |
| **Fase 2 — Setup Pondasi & Lock Config** | 28 Nov 2026 | `koordinator` menginisialisasi Next.js + TS `strict`, menginstal seluruh dependensi (`package.json` dikunci), Vitest, CI dasar, `.env.example`, lalu membuat 3 branch worker dari komit dasar yang sama. | `npm run typecheck` & `CI=true npm test` lulus pada baseline kosong. |
| **Fase 3 — Implementasi Paralel (3 Jalur)** | 28–29 Nov 2026 | Eksekusi bersamaan tanpa ketergantungan silang branch (semua hanya mengimpor `src/contracts/*`):<br>• **Jalur A (`be-database`):** Migrasi SQL V2.1 (`queue_date` WIB, RPC ACID `cost_approvals`, trigger immutability, RLS + `realtime.messages`), Auth SSR, `proxy.ts`, `seed.sql`, tes `tests/security/rls/`.<br>• **Jalur B (`be-core-api`):** Intake `<30 detik`, 7-state FSM + `expected_current_status`, Queue Board API, `ticket_items` guard, `/api/public/track/[token]`, `api-client`.<br>• **Jalur C (`be-realtime-approval`):** Modul `approvals` (via `ApprovalRpcPort`), builder `wa.me` + E.164, Broadcast privat ter-sanitasi. | Seluruh `lint`, `typecheck`, dan unit/seam/RLS test lulus mandiri di tiap branch tanpa konflik Git. |
| **Fase 4 — Integrasi & Composition Wiring** | 29 Nov 2026 | `koordinator` menggabungkan 3 branch, menyambungkan adapter konkrit ke port, menguji end-to-end Flowchart 1–3, dan menyerahkan paket handoff ke Frontend. | Seluruh alur Flowchart 1–3 berjalan end-to-end di Supabase lokal. |
| **Fase 5 — Audit QA & Security (Fresh-Context)** | 29–30 Nov 2026 | Audit independen 3 sumbu (*Spec Fidelity*, *Standards + Anti Test-Cheating*, *Security/RLS/IDOR/Anti-Spoofing*) pada `tests/contract/` & `tests/security/audit/`. | `docs/QA_REPORT.md` dengan verdict `LOLOS`. |
| **GATE 2 & Semifinal Freeze** | 30 Nov 2026 | Persetujuan merge ke `main`, deploy staging/produksi, dan *freeze* untuk demo Semifinal. | Aplikasi live + `seed.sql` siap demo; status fitur layak diklaim `[IMPLEMENTED / MVP v1]`. |
| **Improvement Phase & Final Day** | 7–19 Des 2026 | Implementasi fitur `[PLANNED / SEMIFINAL-FINAL]` (US-05 summary, US-06 history, `service_reminders`, `DIBATALKAN`) & hardening Final Day. | Checklist `CATATAN_PASCA_RILIS.md` terpenuhi sebelum 19 Des 2026. |

---

## 2. Alur Kerja Multi-Agent Modular & Paralel (6 Agent — Zero Collision)

```mermaid
flowchart TD
    OWNER(["Manusia (Owner & Decision Maker)<br/>Muhammad Rifky Putra Asisyaefi"])
    KOORD["1. koordinator<br/>Satu-satunya penulis STATUS.md & root config,<br/>Gate 1 & 2, Merge & Wiring"]
    ARS["2. arsitek<br/>ARCHITECTURE.md, openapi.yaml,<br/>GLOSSARY.md, src/contracts/ (+ ports.ts)"]

    subgraph FASE3["Fase 3 — Implementasi Paralel (Hanya Impor src/contracts/*)"]
        DB["3. be-database<br/>feat/be-database<br/>SQL, ACID RPC, RLS, Auth, proxy.ts"]
        CORE["4. be-core-api<br/>feat/be-core-api<br/>Intake, 7-State FSM, Public Track, api-client"]
        RTA["5. be-realtime-approval<br/>feat/be-realtime-approval<br/>Cost Approvals, wa.me, Private Broadcast"]
    end

    QA["6. qa-auditor (Fresh-Context)<br/>chore/qa<br/>3-Axis Audit, tests/contract & tests/security/audit"]

    OWNER <--> KOORD
    KOORD --> ARS
    ARS -. "Bekukan Kontrak & Ports + Gate 1" .-> KOORD
    KOORD --> DB
    KOORD --> CORE
    KOORD --> RTA
    DB -. "Lapor Selesai (Tanpa Edit STATUS.md)" .-> KOORD
    CORE -. "Lapor Selesai (Tanpa Edit STATUS.md)" .-> KOORD
    RTA -. "Lapor Selesai (Tanpa Edit STATUS.md)" .-> KOORD
    KOORD --> QA
    QA -. "QA_REPORT.md + Gate 2" .-> KOORD
```

### Tiga Pengaman Anti-Konflik Saat Eksekusi Paralel
1. **Isolasi Kompilasi Lewat `src/contracts/ports.ts`:** Dibuat oleh `arsitek` sebelum percabangan Fase 3 sehingga `be-core-api` dan `be-realtime-approval` tidak perlu mengimpor kode dari `be-database` untuk lulus `npm run typecheck` dan Vitest.
2. **Penguncian File Root & `STATUS.md`:** `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `next.config.ts`, dan `docs/.agents/STATUS.md` **hanya boleh diubah oleh `koordinator`** agar tidak terjadi *merge conflict* antar-branch worker.
3. **Pemisahan Folder Tes Keamanan:** `tests/security/rls/` khusus milik `be-database`, sedangkan `tests/security/audit/` dan `tests/contract/` khusus milik `qa-auditor`.

---

## 3. Kurasi Skill Terpilih (Hanya yang Lulus Keamanan `SAFE 0/100` & Berdampak Tinggi)

| No | Metodologi / Skill Terpilih | Tahap & Agent Pengguna | Dampak Teknis untuk ServisRoda |
|---|---|---|---|
| 1 | **`domain-modeling`** | Fase 1 (`arsitek`) | Menjaga istilah domain tunggal di `docs/GLOSSARY.md` dan mencatat ADR bernilai tinggi di `docs/adr/`. |
| 2 | **`codebase-design`** | Fase 1–3 (`arsitek`, worker BE) | Merancang *deep modules* dengan *interface* sempit dan *seam* terisolasi di `src/contracts/ports.ts`. |
| 3 | **`supabase-postgres-best-practices`** | Fase 1 & 3 (`arsitek`, `be-database`) | `REVOKE`/`GRANT` minimal, RLS `(select auth.uid())`, skema `private` `SECURITY DEFINER`, RPC ACID `FOR UPDATE`, dan `pg_advisory_xact_lock`. |
| 4 | **`nextjs-best-practices`** | Fase 3 (`be-core-api`, `be-realtime-approval`) | Route Handlers Next.js App Router bersih (`await params`/`await cookies()`), `no-store`, dan pemisahan kode server-only. |
| 5 | **`nextjs-supabase-auth`** | Fase 3 (`be-database`) | Sesi persisten `@supabase/ssr` via `proxy.ts`/`middleware.ts` dan verifikasi wajib `getUser()`/`getClaims()`. |
| 6 | **`zod-validation-expert`** | Fase 1 & 3 (`arsitek`, worker BE) | Satu definisi Zod di `src/contracts/` untuk validasi runtime, `safeParse`, `flatten().fieldErrors`, dan env fail-fast. |
| 7 | **`tdd`** | Fase 3 (semua worker BE) | Siklus *Red → Green* dalam *vertical slice* pada seam port yang disepakati + larangan keras *test-cheating*. |
| 8 | **`code-review` + `egm-review` + `handoff`** | Fase 5 & 6 (`qa-auditor`, `koordinator`) | Audit independen *Fresh-Context* 3 sumbu serta ringkasan *handoff* bersih setiap pergantian milestone. |

---

## 4. Struktur Workspace Target (Batas File Ketat)

```text
ServisRoda/
├── docs/
│   ├── modul/MODUL1_Dokumen_Strategi_Produk_Audit_Kepatuhan_Analisis_Sistem.md
│   ├── modul/MODUL2_Master_Workflow_Flowchart_Arsitektur_Bisnis.md
│   ├── modul/MODUL3_Desain_Basis_Data_Relasional_State_Machine.md
│   ├── PRD_BACKEND_SERVISRODA.md
│   ├── PANDUAN_INTEGRASI_DAN_NEGOSIASI_FRONTEND.md
│   ├── WORKFLOW_DAN_WORKSPACE_BACKEND.md
│   ├── ARCHITECTURE.md                            # [arsitek]
│   ├── openapi.yaml                               # [arsitek]
│   ├── QA_REPORT.md                               # [qa-auditor]
│   ├── adr/                                       # [arsitek]
│   └── .agents/                                   # [STATUS.md hanya ditulis koordinator]
├── supabase/
│   ├── migrations/                                # [be-database]
│   └── seed.sql                                   # [be-database]
├── src/
│   ├── contracts/                                 # [arsitek — termasuk ports.ts, dibekukan Fase 1]
│   ├── shared/api-client/                         # [be-core-api]
│   ├── proxy.ts                                   # [be-database — atau middleware.ts]
│   ├── server/
│   │   ├── container.ts                           # [koordinator — composition wiring di Fase 4]
│   │   ├── db/                                    # [be-database]
│   │   └── modules/
│   │       ├── tickets/                           # [be-core-api]
│   │       ├── approvals/                         # [be-realtime-approval]
│   │       ├── notifications/                     # [be-realtime-approval]
│   │       └── realtime/                          # [be-realtime-approval]
│   └── app/
│       ├── api/
│       │   ├── health/                            # [be-core-api]
│       │   ├── auth/                              # [be-database]
│       │   ├── tickets/                           # [be-core-api — kecuali [id]/approvals]
│       │   ├── tickets/[id]/approvals/            # [be-realtime-approval]
│       │   ├── public/track/[token]/route.ts      # [be-core-api]
│       │   ├── public/track/[token]/approvals/    # [be-realtime-approval]
│       │   ├── dashboard/                         # [be-realtime-approval — PLANNED]
│       │   └── history/                           # [be-realtime-approval — PLANNED]
│       ├── (workshop)/                            # [AREA FRONTEND — DILARANG DISENTUH BE]
│       └── track/                                 # [AREA FRONTEND — DILARANG DISENTUH BE]
├── tests/
│   ├── unit/tickets/                              # [be-core-api]
│   ├── unit/{approvals,notifications,realtime}/   # [be-realtime-approval]
│   ├── security/rls/                              # [be-database]
│   ├── security/audit/                            # [qa-auditor]
│   └── contract/                                  # [qa-auditor]
├── GLOSSARY.md                                    # [arsitek]
└── package.json, tsconfig.json, vitest.config.ts, .env.example  # [koordinator — dikunci Fase 2]
```
