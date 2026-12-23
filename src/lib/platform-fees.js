// Platform fee on every payment made through the marketplace checkout.
// The client pays the full amount; the platform keeps PLATFORM_FEE_PERCENT and
// the rest is split to the freelancer's Cashfree payout account.
// Plain module so both the server and the checkout screen show the same numbers.

export const PLATFORM_FEE_PERCENT = 10;

const round2 = (n) => Math.round(n * 100) / 100;

export function splitAmount(total) {
  const amount = round2(Number(total) || 0);
  const platformFee = round2((amount * PLATFORM_FEE_PERCENT) / 100);
  return { amount, platformFee, freelancerAmount: round2(amount - platformFee) };
}
