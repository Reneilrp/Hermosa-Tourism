# VintaGo (Hermosa Tourism System) — Documentation Hub

Welcome to the canonical reference documentation for **VintaGo v2** — a zero-install, mobile-first Progressive Web App (PWA) TypeScript monorepo serving **Zamboanga City, Region IX, and BARMM**.

Use this folder as your single source of truth before and after making UI, API, schema, or infrastructure changes.

---

## 1. Visual UI & UX Reference (Multi-Device Screenshots)

| Deliverable | Format | Purpose |
| :--- | :---: | :--- |
| [**Complete Visual UI & UX Atlas**](./VintaGo_Complete_UI_UX_Atlas.md) | Markdown | Every major & minor UI view embedded inline across Desktop (`1440×900`), Phone iOS (`390×844`), and Phone Android (`360×800`). |
| [**Printable UI & UX Atlas PDF**](./VintaGo_Complete_UI_UX_Atlas.pdf) | PDF | Presentation-ready visual catalog with cover metrics, table of contents, and 7 chapters. |
| [**Interactive HTML Atlas**](./ui-ux-atlas/atlas.html) | HTML | Open locally in any browser for crisp side-by-side multi-device inspection. |
| [**Raw Screenshot Gallery**](./ui-ux-atlas/shots/) | JPEG | Individual viewport captures named `<view-id>__<desktop|ios|android>.jpg` plus [`atlas_manifest.json`](./ui-ux-atlas/atlas_manifest.json). |

> **Keep Visual Docs Fresh After Changes:** Whenever you edit UI screens, components, colors, or flows, rebuild and regenerate every screenshot + Markdown + HTML + PDF in one command:
> ```bash
> pnpm build && pnpm docs:capture
> ```

---

## 2. Technical Reference Wiki (`docs/wiki/`)

1. [**Wiki Home**](./wiki/Home.md) — Quick map of system guides and stakeholder portals.
2. [**Architecture & Monorepo**](./wiki/Architecture-and-Monorepo.md) — `pnpm` workspaces (`@vintago/shared`, `@vintago/api`, `@vintago/web`), 15-model Prisma schema, live DB-verified JWT + Google OAuth 2.0 PKCE, upload security, and PWA offline/SWR isolation.
3. [**Halal Verification & RA 9593 Governance**](./wiki/Halal-Verification-and-RA9593-Governance.md) — 4-tier Halal taxonomy, MSME self-declaration → Admin transactional approval → single-use claim token → 1:many Merchant Hub, and programmatic RA 9593 statutory promotion blocking.
4. [**Tour Packages, Cashless Treasury & Offline QR**](./wiki/Tour-Packages-Cashless-and-Offline-QR.md) — Server-authoritative Packages A/B/C pricing, `₱0`-fee manual GCash/Maya/LandBank SOA verification, reusable guest magic links, HMAC-SHA256 QR vouchers, and DOT-IX Guide Camera Scanner (with iOS Safari photo fallback).
5. [**Deployment & Operations**](./wiki/Deployment-and-Operations.md) — Ubuntu 24.04 VPS (1 GB–2 GB RAM), Nginx + Certbot TLS + edge caching vs optional Caddy, `systemd` memory caps, PostgreSQL 16 tuning, daily backups, and local dev workflow.

---

## 3. Product Proposals & Architecture Decisions

- [**Hermosa Ideathon 2026 Startup Solution Proposal**](./Hermosa_Ideathon_2026_Startup_Solution_Proposal.docx) — Submission-ready `.docx` tailored to the VintaGo v2 Zero-Install PWA architecture (proponent personal/credential lines left blank for filling).
- [**Approved Architecture Design Spec**](./superpowers/specs/2026-12-28-vintago-pwa-architecture-design.md) — Complete domain, security, API, and multi-device UX specification.
- [**Implementation Plan**](./superpowers/plans/2026-12-28-vintago-pwa-monorepo.md) — 11-task TDD build roadmap and Review Focus security checklist.
- [**Canonical Stack Manifesto**](../ARCHITECTURE.md) — Machine-readable architectural guardrails at repository root.
