# Halal Verification & RA 9593 Governance

VintaGo unifies community-friendly MSME onboarding with strict statutory Philippine tourism governance under **Republic Act No. 9593 (The Tourism Act of 2009)**.

---

## 1. Transparent 4-Tier Halal Taxonomy

| Tier | Label | Criteria |
| :--- | :--- | :--- |
| **`tier1`** | Certified Halal | Formally certified by **NCMF**, **IDCP**, **HDIP**, **JAKIM**, **BPJPH/MUI**, or **MUIB** with tracked certificate number & expiration date. |
| **`tier2`** | Muslim-Owned | 100% Muslim-owned kitchen with attested pork/alcohol-free practices and disclosed Halal meat suppliers. |
| **`tier3`** | Halal-Friendly Options | Dedicated pork-free / no-lard dishes with separate cooking utensils audited. |
| **`tier4`** | Seafood / Heritage | Naturally Halal coastal seafood, plant-based establishments, or interfaith heritage landmarks (e.g., Fort Pilar Marian Shrine, Metropolitan Cathedral). |

---

## 2. Zero-Friction MSME Onboarding → Merchant Hub Pipeline

1. **Public Halal Self-Declaration (`/msme/register` → `POST /api/v1/msme/register`):**
   - Zero login required. Captures business details, province across Region IX & BARMM, target Halal tier (`tier2` / `tier3`), primary meat supplier, no-pork/alcohol attestation, prayer corner availability, and optional storefront photo.
2. **LGU / NCMF Admin Approval (`/admin` MSME Queue → `PATCH /api/v1/admin/msme/applications/:id/status`):**
   - Approving inside a Prisma `$transaction` automatically:
     1. Publishes a verified live `Poi` (using the uploaded storefront photo if attached).
     2. Creates an approved `HalalCertificate` linked to the application number.
     3. Issues a **single-use 30-day `claimToken`** (stored as SHA-256 `claimTokenHash`) if the applicant submitted as a guest — displayed once to the admin and emailed via `mailer.ts`.
   - Rejecting a previously approved application automatically deactivates its auto-created `Poi`, marks its cert `rejected`, and invalidates any pending `claimTokenHash`.
3. **Atomic Single-Use Claim (`/msme/claim` → `POST /api/v1/msme/claim`):**
   - Uses an atomic `updateMany({ where: { id, claimedAt: null } })` inside `$transaction` to prevent concurrent claim races, links `Poi.ownerUserId`, upgrades `tourist → merchant`, and mints a fresh JWT.
4. **1:Many Merchant Partner Hub (`/merchant` → `/api/v1/merchant/pois/:poiId/*`):**
   - Supports multiple establishments per merchant account with strict ownership checks (`403 FORBIDDEN` on cross-merchant IDOR attempts).
   - Real-time **Open/Closed** and **Friday Jumu'ah Prayer Break** toggles, Signature Menu CRUD + Available/Sold-Out status, Halal Supplier Traceability log, Photo Gallery + Cover switcher, and Halal Certificate upload for Admin audit.

---

## 3. Programmatic RA 9593 Statutory Promotion Gate

Under **RA 9593 Section 39**, tourism establishments cannot receive official LGU/DOT featured or sponsored promotion without valid **DOT Accreditation** or an **LGU Mayor's Business Permit**.

- **`PUT /api/v1/admin/pois/:id/promotion`:** Trims permit fields and rejects any request setting `isPromoted: true` OR `promotionTier !== 'organic'` with **`422 RA_9593_COMPLIANCE_ERROR`** when both `accreditationNumber` and `mayorsPermitNumber` are empty.
- **`PATCH /api/v1/admin/pois/:id`:** Also enforces **`422 RA_9593_COMPLIANCE_ERROR`** if an admin attempts to clear permits on an already-promoted POI without demoting it to `organic` first.
- **Registry Exports (`GET /api/v1/admin/export/registry?format=csv|json`):** Produces official DOT/NCMF compliance reports with CSV spreadsheet formula injection protection (`=`, `+`, `-`, `@` prefixed cleanly).
