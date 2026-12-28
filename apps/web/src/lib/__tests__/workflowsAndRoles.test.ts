import { describe, expect, it } from 'vitest';
import {
  ACTIVE_V1_PAYMENT_CHANNELS,
  canAccessPortal,
  formatVoucherQrSummary,
  isMutationAllowedOffline,
} from '../workflowHelpers';

describe('Task 10: Workflows, Offline Lockout, RBAC & Voucher Helpers', () => {
  it('disables mutations when offline while permitting read-only QR enlargement and directions', () => {
    expect(isMutationAllowedOffline(false, 'upload_proof')).toBe(false);
    expect(isMutationAllowedOffline(false, 'create_booking')).toBe(false);
    expect(isMutationAllowedOffline(false, 'cancel_booking')).toBe(false);
    expect(isMutationAllowedOffline(false, 'admin_approve')).toBe(false);
    expect(isMutationAllowedOffline(false, 'enlarge_qr')).toBe(true);
    expect(isMutationAllowedOffline(false, 'directions')).toBe(true);

    expect(isMutationAllowedOffline(true, 'upload_proof')).toBe(true);
    expect(isMutationAllowedOffline(true, 'create_booking')).toBe(true);
  });

  it('enforces strict route RBAC for /admin, /guide, and /merchant', () => {
    expect(canAccessPortal('/admin', 'admin')).toBe(true);
    expect(canAccessPortal('/admin', 'merchant')).toBe(false);
    expect(canAccessPortal('/admin', 'guide')).toBe(false);
    expect(canAccessPortal('/admin', 'tourist')).toBe(false);
    expect(canAccessPortal('/admin', null)).toBe(false);

    expect(canAccessPortal('/guide', 'guide')).toBe(true);
    expect(canAccessPortal('/guide', 'admin')).toBe(true);
    expect(canAccessPortal('/guide', 'merchant')).toBe(false);
    expect(canAccessPortal('/guide', 'tourist')).toBe(false);

    expect(canAccessPortal('/merchant', 'merchant')).toBe(true);
    expect(canAccessPortal('/merchant', 'admin')).toBe(false);
    expect(canAccessPortal('/merchant', 'tourist')).toBe(false);
  });

  it('formats voucher QR summary safely and never exposes card as an active v1 payment method', () => {
    expect(ACTIVE_V1_PAYMENT_CHANNELS.map((c) => c.id)).toEqual(['gcash', 'maya', 'landbank_soa']);
    expect(ACTIVE_V1_PAYMENT_CHANNELS.some((c) => (c.id as string) === 'card')).toBe(false);

    const summary = formatVoucherQrSummary({
      bookingReference: 'PKG-2026-8849',
      voucherCode: 'VOUCH-PKG-2026-8849',
      qrCodePayload: 'VINTAGO://VOUCHER/PKG-2026-8849/abcdef',
      paymentStatus: 'paid',
    });
    expect(summary.readyForCheckIn).toBe(true);
    expect(summary.referenceLabel).toBe('PKG-2026-8849');
    expect(summary.securityNotice).toMatch(/zero on-site cash/i);

    const pending = formatVoucherQrSummary({
      bookingReference: 'PKG-2026-0001',
      voucherCode: null,
      qrCodePayload: null,
      paymentStatus: 'pending_verification',
    });
    expect(pending.readyForCheckIn).toBe(false);
  });
});
