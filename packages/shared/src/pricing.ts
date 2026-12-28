import { CURRENCY_RATES, type CurrencyCode } from './constants.js';

export type ManualPaymentChannel = 'gcash' | 'maya' | 'landbank_soa';

export interface BookingTotals {
  basePrice: number;
  gatewayFee: number;
  totalAmountPaid: number;
}

/**
 * Server-authoritative booking totals for v1 manual transfer channels.
 * Direct GCash, Maya, and LandBank SOA carry ₱0 platform gateway surcharge.
 */
export function computePackageBookingTotals(
  pricePhpPerPerson: number,
  paxCount: number,
  _channel: ManualPaymentChannel
): BookingTotals {
  const safePrice = Math.max(0, Number(pricePhpPerPerson) || 0);
  const safePax = Math.max(1, Math.min(50, Math.floor(paxCount)));
  const basePrice = Math.round(safePrice * safePax * 100) / 100;
  const gatewayFee = 0;
  const totalAmountPaid = basePrice;
  return { basePrice, gatewayFee, totalAmountPaid };
}

export function convertCurrency(
  amountPhp: number,
  currency: CurrencyCode = 'PHP'
): { amount: number; formatted: string; currency: CurrencyCode } {
  const meta = CURRENCY_RATES[currency] ?? CURRENCY_RATES.PHP;
  const converted = Math.round(amountPhp * meta.rateFromPhp * 100) / 100;
  const formatted = `${meta.symbol}${converted.toLocaleString('en-US', {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  })}`;
  return { amount: converted, formatted, currency: meta.code };
}
