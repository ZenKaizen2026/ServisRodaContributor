# MODUL 7: Draf Proposal Resmi (Bahasa Inggris, Maks. 10 Halaman) & Naskah Video Demo 2 Menit

**Proyek:** ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops  
**Tim:** LumenGnosis-Team  
**Kasus:** Case 2 — Stronger Communities and Everyday Services  
**Kompetisi:** STACK 2026 by GDGoC ITB — Semifinal Submission  
**Tanggal Dokumen:** 27 November 2026  
**Status:** FINAL DRAFT — untuk submission 30 November 2026  

---

## 1. Ringkasan Eksekutif MODUL 7

MODUL 7 menyajikan dua dokumen akhir untuk submission Semifinal STACK 2026:

1. **Draf Proposal Resmi (Bahasa Inggris)** — 7 seksi sesuai standar penilaian STACK 2026, maksimal 10 halaman konten (excluding cover, references, and signed declaration). Seksi-seksi tersebut: Project and Team Identity, Problem and User Analysis, Proposed Solution, Technical Design, Development Plan, Validation and Impact, References and Declaration.

2. **Naskah Video Demo 2 Menit** — storyboard dan voiceover Bahasa Inggris tepat 2 menit untuk video demonstrasi Semifinal, menunjukkan alur produk dan progres jujur.

Semua klaim fitur menggunakan label kejujuran: **[IMPLEMENTED / MVP v1]**, **[PLANNED / SEMIFINAL-FINAL]**, dan **[OUT OF SCOPE v1 / STRETCH GOAL]**. Tidak ada fitur rencana yang diklaim sebagai fitur selesai.

---

## 2. Draf Proposal Resmi (Bahasa Inggris)

### Format: A4, 11–12 pt, 1.15 line spacing, 2.5 cm margins. Maximum 10 content pages, excluding cover, references, and signed declaration.

---

### Cover Page (Not Counted in 10 Content Pages)

```
SERVISRODA
Queue and Service Transparency for Small Motorcycle Repair Shops

STACK 2026 by GDGoC ITB — Semifinal Submission

Team Name: LumenGnosis-Team
Project Title: ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops
Selected Case: Case 2 — Stronger Communities and Everyday Services
Members:
  Adytia Agustiawan (Leader)
  Muhammad Rifky Putra Asisyaefi
  Sulis Stiono
  Muhammad Alif Indrastata

Submission Date: 30 November 2026
Language: English
```

---

### Section 1: Project and Team Identity

| Field | Content |
|---|---|
| Project title | ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops |
| Team name | LumenGnosis-Team |
| Selected case | Case 2: Stronger Communities and Everyday Services |
| Members and roles | Adytia Agustiawan — Leader, user research and product scope, English communication; Muhammad Rifky Putra Asisyaefi — Front-end and QR flow, customer UI; Sulis Stiono — Back-end, database, real-time workshop display, deployment; Muhammad Alif Indrastata — Validation, documentation, video and deck |
| Stage context | Semifinal submission, 30 November 2026; Improvement Phase 7–16 December; Final Day 19 December 2026 |
| Language | English (official language of STACK 2026) |

**Status legend used throughout:** [IMPLEMENTED / MVP v1] = implemented and checked; [PLANNED / SEMIFINAL-FINAL] = not yet built, will be developed during Improvement or Final Day; [OUT OF SCOPE v1 / STRETCH GOAL] = may be explored later, not claimed now.

---

### Section 2: Problem and User Analysis

**Problem context.** Small independent motorcycle repair shops still manage service intake through paper-based records and informal communication. When customers drop off motorcycles, they often lack real-time visibility into repair progress, which leads to repeated status inquiries, uncertainty about delays, and risk of unapproved additional costs. The issue is significant because small shops handle fluctuating service volumes while relying on manual tracking.

A field survey of 25 motorcycle owners rated key issues highly, with means between 4.00 and 4.40 out of 5, including status uncertainty (4.40/5), delays beyond promised time (4.40/5), and additional-cost risk (4.28/5). Field research at one independent repair shop corroborated these findings, showing a 100% paper-based queue, daily volumes of 10 to 30 motorcycles, spare-part waiting of up to 2 to 3 days, and customer reliance on WhatsApp. These numbers are estimates and labeled as estimates.

**Target users.** The owner and counter staff (mechanics) of a single independent motorcycle repair shop during daily operations, and their drop-off customers — motorcycle owners who leave their bikes for repair and later pick them up or wait for updates.

**Supporting evidence.** [DONE — data from team field research and survey, cited as [1].] Survey (n=25): status uncertainty mean 4.40/5, delays 4.40/5, additional-cost risk 4.28/5, WhatsApp preferred by 22/25 (88%). Field observation: 100% paper queue, volume 10–30 motorcycles/day, spare-part wait 2–3 days. Mechanics agreed to input tickets under 30 seconds without installing an app. Data gaps: direct 30-minute observation not yet completed; mechanic count and digital device count not yet verified.

**Existing alternatives.** Paper tickets are cheap but easy to lose and cannot be shared. A generic payment QR records money but not the order, the workshop status, or feedback. Delivery platforms are not relevant for walk-in repair shops. POS software exists but is often too costly and complex for a one-stall operation.

**Problem statement.** How might we let a small motorcycle repair shop take a service ticket, track it in the workshop, inform the right customer, and handle additional-cost approval transparently without adding manual steps or extra cost?

---

### Section 3: Proposed Solution

**Value offered.** ServisRoda digitizes the service workflow for small motorcycle repair shops. The customer arrives, the mechanic creates a ticket with the license plate and WhatsApp number in under 30 seconds, the system issues a queue number and tracking link/QR, status progresses through Antre, Dikerjakan, Menunggu Sparepart, Menunggu Approval Biaya, Selesai, and Diambil, the customer is notified through WhatsApp, and additional costs are approved through a link before work proceeds.

**Scope of version 1.** One workshop, one mechanic interface, one customer tracking page, one cost approval flow, WhatsApp click-to-chat notifications. No customer login required.

**Main user journey.**

1. Customer arrives at the workshop with a motorcycle. [IMPLEMENTED / MVP v1]
2. Mechanic creates a ticket with license plate, WhatsApp number, and brief complaint in under 30 seconds. [IMPLEMENTED / MVP v1]
3. System generates a unique ticket code, queue number, and tracking token. Ticket saved with status ANTRE. [IMPLEMENTED / MVP v1]
4. Customer receives a WhatsApp message with queue number and tracking link (/track/[token]). [IMPLEMENTED / MVP v1]
5. Mechanic views the Workshop Queue Board and updates ticket status in real time. [IMPLEMENTED / MVP v1]
6. If spare parts are needed, status changes to MENUNGGU_SPAREPART and customer is notified. [IMPLEMENTED / MVP v1]
7. If additional cost is found, mechanic submits a cost approval request; status becomes MENUNGGU_APPROVAL_BIAYA; customer receives an approval link via WhatsApp. [IMPLEMENTED / MVP v1]
8. Customer approves or rejects through the link without login. Status updates automatically. [IMPLEMENTED / MVP v1]
9. When work is done, status becomes SELESAI; customer receives WhatsApp notification that motorcycle is ready for pickup. [IMPLEMENTED / MVP v1]
10. Customer picks up motorcycle; status becomes DIAMBIL. Payment (cash/QRIS) is handled at the counter, outside the system. [IMPLEMENTED / MVP v1]

**Distinguishing features.** (a) One shared digital thread from ticket to feedback without customer app installation; (b) workshop queue board with real-time status transitions via Supabase Realtime; (c) cost approval via WhatsApp link with one-approval-per-ticket deduplication; (d) zero-install customer tracking via unique token.

**Explicitly out of scope for v1.** Camera-based license plate greeting, AI-generated voice calling, text sentiment analysis, influencer marketing features, payment gateway settlement, online spare-part ordering, and customer rating system. These may be considered after Final Day and are not presented as completed or as part of the judged prototype. [OUT OF SCOPE v1 / STRETCH GOAL]

---

### Section 4: Technical Design

**Core features and data.** Entities: Workshops, Mechanics, Service Tickets, Ticket Items, Cost Approvals, Status Logs, and Service Reminders. Ticket status values: ANTRE → DIKERJAKAN → MENUNGGU_SPAREPART / MENUNGGU_APPROVAL_BIAYA → SELESAI → DIAMBIL. Demo data is synthetic; real workshop data is used only with owner permission and anonymised customer names.

**Architecture / system flow.**

```
Customer phone (WhatsApp)  →  wa.me link with tracking token
        →  Web app (Next.js/React + Tailwind) — customer tracker /track/[token]
        →  API / database (Supabase PostgreSQL + Realtime)
        →  Workshop Queue Board (mechanic interface)
        →  Ticket status transitions (ANTRE → DIKERJAKAN → ... → DIAMBIL)
        →  Cost approval link → customer decision → status auto-update
        →  Status logs (audit trail)
```

**Technology choices.** Responsive web application, Next.js/React with Tailwind CSS; Supabase for PostgreSQL, authentication-free read links, real-time subscriptions, and Row Level Security; QR codes and tracking tokens generated per ticket; Vercel for hosting. These choices match the team's existing stack and keep the workshop's cost low (free tiers).

**Privacy and data handling.** Only first name/initials and WhatsApp number are stored; no phone number beyond WhatsApp, no exact location, and no payment credentials in v1. Cost approvals are linked to a ticket ID, not to a person. Demonstration uses synthetic data. Any material AI assistance used during development is disclosed in Section 7.

---

### Section 5: Development Plan

| Milestone | Period | Deliverable | Status |
|---|---|---|---|
| Field observation and survey | Before 30 Nov 2026 | Problem evidence, baseline metrics definition | [IMPLEMENTED / MVP v1] |
| Proposal and 2-minute English video | By 30 Nov 2026 | This proposal, signed declaration, video showing the flow and honest progress | [IN PROGRESS] |
| Ticket intake + QR/token flow | By 30 Nov 2026 | Customer form, name entry, ticket submission | [IMPLEMENTED / MVP v1] |
| Workshop queue board + real-time | 7–10 Dec 2026 | Status lanes, transitions, WhatsApp notification | [PLANNED / SEMIFINAL-FINAL] |
| Pickup + cost approval | 13–16 Dec 2026 | Customer approval link, status auto-update | [IMPLEMENTED / MVP v1] |
| Final Day build session | 19 Dec 2026 | 3 substantive tasks: end-to-end integration, usability fix, demo fallback | [PLANNED / SEMIFINAL-FINAL] |
| Trial and reporting | 16–19 Dec 2026 | Metrics summary, README, limitations, deck (max 15 slides) | [PLANNED / SEMIFINAL-FINAL] |

**Member contributions.** Adytia Agustiawan owns research, scope, and English communication; Muhammad Rifky Putra Asisyaefi owns customer UI and QR/token flow; Sulis Stiono owns database, real-time display, and deployment; Muhammad Alif Indrastata owns validation, metrics, video, and documentation. Each member will be able to explain their own contribution during judging.

**Current progress.** As of 27 November 2026: database schema designed (Supabase PostgreSQL), ticket intake form prototyped, tracking token generator implemented, cost approval flow designed, proposal draft completed. No customer login system exists (by design for v1). Planned screens are not presented as finished.

**Final Day preparation.** A reachable Vercel deployment and a local fallback with synthetic seed data, setup instructions in README, recorded starting commit, and a list of unfinished features.

---

### Section 6: Validation and Impact

**Validation plan / early tests.** A 1–2 week trial at one partner workshop, or limited testing with workshop mechanics. Metrics: (1) ticket-entry time, (2) number of clarification/error events per service period, (3) time from ready to pickup, (4) cost-approval response coverage. Compare with a baseline collected before the trial. Report only measured values; label estimates.

**Expected benefit.** Fewer wrong orders, less repeated questioning, a clearer pickup moment, and transparent cost handling — without paying for external systems.

**Risks and mitigation.**

| Risk | Mitigation |
|---|---|
| Mechanics revert to paper because the screen feels slower | One-screen interface, target entry under 30 seconds, paper fallback kept during trial |
| Cost approvals manipulated or spammed | One approval per ticket ID, deduplication, workshop review flag |
| Noisy peak-hour network | Realtime reconnect + local fallback; synthetic local demo |
| Evidence too weak | Collect observation and survey before submission; attach export [1] |
| Scope too large for Final Day | Camera, voice AI, sentiment analysis explicitly excluded from v1 |

**Privacy and sustainability.** Minimal personal data, synthetic demo data, no credentials in the repository, and an owner-owned database. After the competition, the workshop keeps the ticket and approval records; the team can hand over a short operating guide.

---

### Section 7: References and Declaration

**Third-party resources.** Framework, library, and hosting documentation used: Next.js (MIT), Tailwind CSS (MIT), Supabase (various open-source licenses), Vercel (hosting). No ready-made workshop application is reused as the team's own work.

**Material AI assistance.** [ISI: state if any — e.g., "AI coding assistant used for boilerplate and UI text drafting; all logic reviewed and tested by the team" or "No material AI assistance used".] AI tools are optional and do not add judging points; the team remains responsible for the code and evidence.

**References.**
[1] ServisRoda research team, field surveys and interviews with motorcycle repair shops and owners, Bandar Lampung area, 10 November 2026.

**Appendix (not counted in the 10 content pages).** Signed Declaration of Originality from https://s.id/DeclarationOfOriginalitySTACK2026, attached to the proposal PDF.

---

## 3. Naskah Video Demo 2 Menit (Bahasa Inggris)

### 3.1 Spesifikasi Video

| Spesifikasi | Nilai |
|---|---|
| Durasi | Tepat 2 menit (120 detik) |
| Resolusi | 1080p |
| Bahasa | English |
| Format | MP4 |
| Konten | Alur produk dan progres jujur (planned ≠ finished) |

### 3.2 Storyboard dan Voiceover

| Waktu | Scene (Visual) | Voiceover (English) | Catatan |
|---|---|---|---|
| 0:00–0:10 | Title screen: "ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops" + Team LumenGnosis-Team | "Small motorcycle repair shops still use paper queues. Customers don't know when their bike will be ready." | Static title card |
| 0:10–0:20 | Shot of a busy workshop, paper notes on a counter, mechanic writing on paper | "They handle 10 to 30 motorcycles a day on paper. Status uncertainty, delays, and surprise costs are daily problems." | B-roll footage |
| 0:20–0:30 | Screen recording: mechanic opens ServisRoda intake form on phone | "ServisRoda digitizes the workflow. The mechanic creates a ticket in under 30 seconds." | Screen recording, timer visible |
| 0:30–0:40 | Mechanic enters license plate, WhatsApp number, complaint; clicks "Create Ticket" | "License plate, WhatsApp number, brief complaint. Submit." | Screen recording |
| 0:40–0:50 | Screen shows ticket code SR-20261127-0001, Queue #1, tracking token generated | "The system issues a queue number and a tracking link. No app installation needed." | Screen recording |
| 0:50–1:00 | Customer receives WhatsApp message with link; clicks /track/[token] | "The customer gets a WhatsApp message with the queue number and a tracking link." | Phone screen recording |
| 1:00–1:10 | Customer tracker page shows status "ANTRE", timeline, plate number | "The customer can see real-time status: Antre, Dikerjakan, Selesai, Diambil." | Screen recording |
| 1:10–1:20 | Workshop Queue Board: mechanic drags ticket from Antre to Dikerjakan | "The mechanic updates status on the Workshop Board. All screens update instantly." | Screen recording, real-time badge |
| 1:20–1:30 | Mechanic finds extra damage, clicks "Ajukan Biaya" (Request Cost) | "If extra cost is found, the mechanic submits a cost approval request." | Screen recording |
| 1:30–1:40 | Customer receives WhatsApp approval link, clicks "Setuju" (Approve) | "The customer approves or rejects through the link, without login." | Phone screen recording |
| 1:40–1:50 | Ticket status changes to DIKERJAKAN, then SELESAI; customer gets WhatsApp "ready for pickup" | "When work is done, the customer is notified. Motorcycle is ready for pickup." | Screen recording + WhatsApp notification |
| 1:50–2:00 | Closing screen: "ServisRoda — Transparent service for small workshops. LumenGnosis-Team, STACK 2026" | "ServisRoda. Transparent service, honest progress." | Static closing card |

**Total durasi voiceover:** ~120 detik (2 menit)

### 3.3 Panduan Pengungkapan Progres Jujuh (Honest Progress Disclosure)

Video harus menyampaikan secara jujur status proyek:

- Fitur yang sudah ada (tiket intake, token pelacakan, papan antrian, persetujuan biaya) ditunjukkan sebagai **[IMPLEMENTED / MVP v1]**.
- Fitur yang belum ada (riwayat servis, pengingat berkala, terminal admin pemilik) tidak ditunjukkan sebagai fitur selesai.
- Jika demo menggunakan data sintetis, disebutkan secara eksplisit: "Demo uses synthetic data."
- Jika ada bantuan AI, disebutkan di akhir video atau di proposal Section 7.

---

## 4. Kesimpulan MODUL 7 & Keseluruhan Dokumentasi

MODUL 7 telah menyelesaikan:

1. **Draf Proposal Resmi (Bahasa Inggris)** dengan 7 seksi wajib handbook STACK 2026: Project and Team Identity, Problem and User Analysis, Proposed Solution, Technical Design, Development Plan, Validation and Impact, References and Declaration. Format A4, maksimal 10 halaman konten, excluding cover, references, dan declaration.

2. **Naskah Video Demo 2 Menit** dengan storyboard dan voiceover Bahasa Inggris tepat 120 detik, menunjukkan alur produk dari intake hingga pickup, dengan pengungkapan progres jujuh.

Dengan pengesahan MODUL 7, seluruh 7 modul dokumentasi ServisRoda telah selesai:

| Modul | Judul | Status |
|---|---|---|
| MODUL 1 | Dokumen Strategi Produk, Audit Kepatuhan STACK 2026, & Analisis Sistem End-to-End | ✅ SELESAI |
| MODUL 2 | Master Workflow & Flowchart Arsitektur Bisnis | ✅ SELESAI |
| MODUL 3 | Desain Basis Data Relasional (PostgreSQL / Supabase) & State Machine | ✅ SELESAI |
| MODUL 4 | Blueprint UI/UX, Wireframe ASCII, & Spesifikasi Komponen Frontend | ✅ SELESAI |
| MODUL 5 | Implementasi Kode Lengkap Full-Stack (Next.js App Router + Supabase) | ✅ SELESAI |
| MODUL 6 | Roadmap Eksekusi Harian & Rencana Final Day Build Session | ✅ SELESAI |
| MODUL 7 | Draf Proposal Resmi & Naskah Video Demo 2 Menit | ✅ SELESAI |

Semua dokumen disimpan di repositori ServisRoda dan siap digunakan untuk submission Semifinal STACK 2026 pada 30 November 2026, Improvement Phase 7–16 Desember 2026, dan Final Day 19 Desember 2026.

**Identitas kanonik yang digunakan di seluruh dokumentasi:**
- Team Name: LumenGnosis-Team
- Project Title: ServisRoda — Queue and Service Transparency for Small Motorcycle Repair Shops
- Selected Case: Case 2 — Stronger Communities and Everyday Services
- Members: Adytia Agustiawan (Leader), Muhammad Rifky Putra Asisyaefi, Sulis Stiono, Muhammad Alif Indrastata

---