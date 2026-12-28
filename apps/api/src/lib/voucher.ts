import crypto from 'node:crypto';

function getVoucherSecret(): string {
  return process.env.VOUCHER_SIGNING_SECRET?.trim() || 'dev-vintago-voucher-secret-change-in-production';
}

function computeSignature(bookingRef: string): string {
  return crypto
    .createHmac('sha256', getVoucherSecret())
    .update(bookingRef)
    .digest('hex')
    .slice(0, 24);
}

export function signVoucherToken(bookingReference: string): string {
  const ref = bookingReference.trim();
  const sig = computeSignature(ref);
  return `VINTAGO://VOUCHER/${ref}/${sig}`;
}

export function verifyVoucherToken(
  payload: string
): { valid: true; bookingReference: string } | { valid: false } {
  if (typeof payload !== 'string') return { valid: false };
  const match = /^VINTAGO:\/\/VOUCHER\/([A-Z0-9-]+)\/([a-f0-9]{24})$/.exec(payload.trim());
  if (!match) return { valid: false };
  const [, bookingReference, providedSig] = match;
  const expectedSig = computeSignature(bookingReference);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false };
  }
  return { valid: true, bookingReference };
}
