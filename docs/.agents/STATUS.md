# STATUS.md — Papan Status Backend ServisRoda

> **Aturan Anti-Konflik:** File ini **hanya boleh diedit oleh `koordinator`** pada branch utama/integrasi. Worker paralel dilarang mengubah file ini di dalam branch fitur.

- **Fase saat ini:** Fase 2 (Setup Pondasi) Selesai → Masuk Fase 3 (Implementasi Paralel T05, T06, T07)
- **Putaran perbaikan QA:** 0 / 3
- **Gate 1 (Persetujuan Desain, Kontrak, & Ports):** disetujui (2026-11-27, Owner: Rifky — "ak setuju, eksekusi fase 2")
- **Gate 2 (Persetujuan Merge ke `main`):** belum
- **Terakhir diperbarui:** 2026-11-27T17:26:00Z (oleh `koordinator`)

| ID | Tugas | Pemilik | Jalur / Branch | Status | Catatan |
|---|---|---|---|---|---|
| T01 | Susun & Audit PRD Backend (V1 & V2.1), Panduan FE, & Arsitektur Workspace | `koordinator` | `docs/` | DONE | Lulus audit arsitektur & keamanan v2.1 (10 temuan diperbaiki langsung) |
| T02 | Rancang `ARCHITECTURE.md`, `openapi.yaml`, `GLOSSARY.md`, `docs/adr/`, `src/contracts/` (+ `ports.ts`) | `arsitek` | `docs/`, `src/contracts/` | DONE | 13 artefak kontrak/arsitektur + 6 port selesai, lulus review & audit pra-Gate 1 |
| T03 | **GATE 1** — Persetujuan Desain, Kontrak, & Ports oleh Owner (Rifky) | Manusia | — | DONE | Disetujui tertulis oleh Owner Rifky ("ak setuju, eksekusi fase 2") |
| T04 | Setup Next.js/TS `strict`, instal semua dependensi (lock `package.json`), Vitest, CI, 3 branch worker | `koordinator` | `main` | DONE | Next.js 16 + TS strict + Vitest + CI + 3 worker branches created |
| T05 | **Paralel A:** Migrasi SQL V2.1 (`queue_date` WIB, RPC ACID, immutability, RLS + `realtime.messages`), Auth SSR, `proxy.ts`, `seed.sql`, `tests/security/rls/` | `be-database` | `feat/be-database` | DOING | Berjalan paralel dengan T06 & T07 |
| T06 | **Paralel B:** Intake `<30 detik`, 7-state FSM + `expected_current_status` + anti-bypass, Queue Board API, `ticket_items` guard, `/api/public/track/[token]`, `api-client` | `be-core-api` | `feat/be-core-api` | DOING | Hanya impor `src/contracts/*`; paralel dengan T05 & T07 |
| T07 | **Paralel C:** Modul `approvals` (via `ApprovalRpcPort`), builder `wa.me` + E.164, Private Broadcast publisher tanpa PII | `be-realtime-approval` | `feat/be-realtime-approval` | DOING | Hanya impor `src/contracts/*`; paralel dengan T05 & T06 |
| T08 | Merge 3 branch BE + wiring `src/server/container.ts` + uji end-to-end Flowchart 1–3 + handoff FE | `koordinator` | branch integrasi | TODO | Pastikan 0 konflik & sesuai `openapi.yaml` |
| T09 | Audit independen Fresh-Context (`docs/QA_REPORT.md`, `tests/contract/`, `tests/security/audit/`) | `qa-auditor` | `chore/qa` | TODO | Maksimal 3 putaran perbaikan |
| T10 | **GATE 2** — Review PR & Persetujuan Merge ke `main` oleh Owner (Rifky) | Manusia | — | TODO | Syarat: Verdict `QA_REPORT.md` = `LOLOS` |
| T11 | Merge ke `main`, update `README.md`, deploy staging/produksi + uji `seed.sql` demo | `koordinator` | `main` | TODO | Target sebelum deadline Semifinal 30 Nov 2026 |
| T12 | Fitur `[PLANNED / SEMIFINAL-FINAL]` Improvement Phase (US-05, US-06, `service_reminders`, `DIBATALKAN`) | `be-realtime-approval` + `be-core-api` | `feat/improvement` | TODO | Periode 7–16 Des 2026 menuju Final Day 19 Des 2026 |

---

## Log Keputusan
- **2026-11-27 (v1.0):** Penyusunan awal PRD Backend, Panduan FE, Arsitektur Workspace, dan 6-agent modular `docs/.agents/`.
- **2026-11-27 (v2.1 — Audit Hardening):** Menutup 10 celah teknis sebelum Fase 1: isolasi kompilasi paralel via `src/contracts/ports.ts`, penguncian tunggal `STATUS.md` & `package.json` di `koordinator`, RPC PostgreSQL ACID untuk `cost_approvals`, trigger *append-only* `status_logs` & *immutable* `cost_approvals`, anti-spoofing Realtime (`private: true` + `SELECT`-only `realtime.messages`), kolom `queue_date` WIB, optimistic concurrency `expected_current_status`, serta kontrak sesi staf 30 hari.
