import type { ManualPaymentChannel } from '@vintago/shared';
import type { AuthUser } from './api';

export type OfflineActionKind =
  | 'upload_proof'
  | 'create_booking'
  | 'cancel_booking'
  | 'admin_approve'
  | 'merchant_mutate'
  | 'enlarge_qr'
  | 'directions';

export const ACTIVE_V1_PAYMENT_CHANNELS: ReadonlyArray<{
  id: ManualPaymentChannel;
  label: string;
  subtitle: string;
  feeNote: string;
}> = [
  {
    id: 'gcash',
    label: 'GCash Transfer / QR Ph',
    subtitle: 'Instant e-wallet transfer to Zamboanga Tourism Treasury',
    feeNote: '₱0 platform fee',
  },
  {
    id: 'maya',
    label: 'Maya Wallet / QR Ph',
    subtitle: 'Direct Maya transfer verified by City Tourism Desk',
    feeNote: '₱0 platform fee',
  },
  {
    id: 'landbank_soa',
    label: 'LandBank Link.Biz / SOA',
    subtitle: 'Official government bank deposit or Statement of Account',
    feeNote: '₱0 platform fee',
  },
];

const READ_ONLY_OFFLINE_ACTIONS = new Set<OfflineActionKind>(['enlarge_qr', 'directions']);

export function isMutationAllowedOffline(isOnline: boolean, action: OfflineActionKind): boolean {
  if (isOnline) return true;
  return READ_ONLY_OFFLINE_ACTIONS.has(action);
}

export function canAccessPortal(pathname: string, role: AuthUser['role'] | null | undefined): boolean {
  if (!role) return false;
  if (pathname.startsWith('/admin')) return role === 'admin';
  if (pathname.startsWith('/guide')) return role === 'guide' || role === 'admin';
  if (pathname.startsWith('/merchant')) return role === 'merchant';
  return true;
}

export function formatVoucherQrSummary(input: {
  bookingReference: string;
  voucherCode: string | null;
  qrCodePayload: string | null;
  paymentStatus: string;
}): {
  readyForCheckIn: boolean;
  referenceLabel: string;
  voucherLabel: string;
  securityNotice: string;
} {
  const readyForCheckIn = input.paymentStatus === 'paid' && Boolean(input.qrCodePayload);
  return {
    readyForCheckIn,
    referenceLabel: input.bookingReference,
    voucherLabel: input.voucherCode ?? 'Pending Treasury Verification',
    securityNotice: 'Strict zero on-site cash policy. Do not pay fees to unauthorized handlers or personal accounts.',
  };
}
