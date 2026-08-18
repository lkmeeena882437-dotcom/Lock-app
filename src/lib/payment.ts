// Shared helpers for the payment API routes.

export const PLAN_HOURS = 24;

export function isPlaceholderValue(v: string | undefined): boolean {
  return !v || /YOUR_|_HERE|xxxxx|changeme/i.test(v);
}

// Real Razorpay mode is only active when both server keys are set to real values.
export function isRazorpayConfigured(): boolean {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  return !isPlaceholderValue(keyId) && !isPlaceholderValue(keySecret);
}

// Issues a premium token valid for PLAN_HOURS
export function issuePremiumToken() {
  const expiresAt = Date.now() + PLAN_HOURS * 60 * 60 * 1000;
  const token = `premium-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return { token, expiresAt };
}
