# Tour Packages, Cashless Treasury & Offline QR Vouchers

VintaGo's booking and check-in workflow eliminates informal cash handling and works seamlessly even on island routes with zero mobile signal.

---

## 1. Official Tour Packages (`packages/shared/src/pricing.ts` & `routes/v1/packages.ts`)

| Package | Code | Default Price | Highlights |
| :--- | :---: | :---: | :--- |
| **Package A** | `package_a` | `₱6,500 / person` | 3D2N Private Guided Heritage, Prayer-Aligned Mosques & Pink Sand Tour |
| **Package B** | `package_b` | `₱3,200 / person` | 1D/2D Flexible City Cultural & Halal Food Pass |
| **Package C** | `package_c` | `FREE (₱0)` | Instant Self-Guided Digital DIY Community Pass |

### Non-Spoofable Server Pricing
- `packageInquireSchema` strips unknown keys (ignoring client-supplied `paymentStatus`, `basePrice`, or `totalAmountPaid`).
- Active v1 payment channels are strictly **`gcash | maya | landbank_soa`** with **`₱0` platform gateway surcharge** (`card` is reserved in Prisma for v2 and rejected with `400` in v1).
- Free DIY (`basePrice === 0`) issues an instant `confirmed` pass; paid packages always start as `paymentStatus: "unpaid"` (or `"pending_verification"` when receipt + reference are attached at inquiry).

---

## 2. Manual Treasury Payment Verification & Guest Capability Links

1. **Dynamic Receiving Accounts (`/api/v1/settings/payment-channels`):**
   - Managed live by City Tourism Admins inside `/admin` → **Treasury** tab (`PlatformSetting` singleton): official GCash number, Maya number, LandBank SOA instructions, hotline, and optional Treasury QR Ph image.
2. **Reusable Guest Magic Link (`/passes/[ref]?token=...`):**
   - Every inquiry returns a high-entropy `guestAccessToken` (stored hashed via SHA-256 `lookupTokenHash` + verified with `timingSafeEqualHex`) emailed to the lead traveler.
   - Lost links can be safely rotated via `POST /api/v1/packages/bookings/recover` (`bookingReference + email`, non-enumerating).
   - Signed-in travelers also automatically match bookings by either `userId` or `userEmail`.
3. **Treasury Verification (`PATCH /api/v1/admin/bookings/:id/verify-payment`):**
   - Admins inspect private receipt images (JWT + ownership/admin RBAC protected) and click **Verify & Issue QR** (`approve`), atomically assigning an available DOT-IX Tour Guide, marking `paid`, generating `VOUCH-<ref>`, and signing the cryptographic QR payload (`VINTAGO://VOUCHER/<ref>/<24-hex-hmac>`).
   - Already-`paid` bookings are guarded against accidental rejection (`409 ALREADY_PAID`).

---

## 3. Offline QR Pass Wallet & DOT-IX Guide Check-In Cockpit

- **Tourist Offline Wallet (`/passes`, `/passes/[ref]`):**
  - Snapshots confirmed vouchers into `localStorage` (`vintago_offline_passes_v1` / `vintago_guest_passes_v1`, 14-day TTL).
  - Offline mode locks mutations (new bookings, proof uploads) while keeping **Enlarge QR Code** (always rendered on a high-contrast white backing plate even in Dark Mode) and **Directions** 100% available.
  - Signing out purges all cached passes immediately (`clearOfflinePasses()`).
- **DOT-IX Guide Field Cockpit (`/guide` → `/api/v1/guide/manifest`, `/api/v1/guide/check-in`):**
  - Guides only see bookings explicitly assigned to their `TourGuide` profile (unlinked guide accounts safely see `[]`, never leaking all bookings).
  - `QrCameraScanner` supports:
    1. Live rear camera scanning (`getUserMedia({ facingMode: 'environment' })` + `jsqr`),
    2. **iOS Safari Native Photo Fallback** (`<input type="file" accept="image/*" capture="environment">` decoded via `<canvas>` + `jsqr`), and
    3. Manual Booking Reference check-in.
  - Every successful check-in verifies the HMAC signature (if scanned) and `paymentStatus === 'paid'`, updates `checkedInAt`, and writes an immutable `GUIDE_CHECK_IN` record to `AuditLog`.
