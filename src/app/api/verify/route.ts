import crypto from "crypto";
import { isRazorpayConfigured, issuePremiumToken, PLAN_HOURS } from "@/lib/payment";

// Verifies the Razorpay payment and issues a 24h premium token.
// REAL MODE: checks the signature with HMAC-SHA256 using the key secret.
// DEMO MODE (no keys configured): accepts clearly-marked demo payments only.
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = body || {};

    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return Response.json({ verified: false, error: "Missing payment fields" }, { status: 400 });
    }

    if (isRazorpayConfigured()) {
      const secret = process.env.RAZORPAY_KEY_SECRET!;
      const expected = crypto
        .createHmac("sha256", secret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");

      if (expected !== razorpay_signature) {
        return Response.json({ verified: false, error: "Invalid payment signature" }, { status: 401 });
      }
    } else {
      // DEMO MODE: never accept real payment ids here
      if (!String(razorpay_payment_id).startsWith("pay_demo_")) {
        return Response.json(
          { verified: false, error: "Payment provider not configured on server" },
          { status: 503 }
        );
      }
    }

    const { token, expiresAt } = issuePremiumToken();

    return Response.json({
      verified: true,
      token,
      expiresAt,
      planHours: PLAN_HOURS,
      message: "Premium unlocked for 24 hours",
    });
  } catch (e) {
    return Response.json({ verified: false, error: "Server error" }, { status: 500 });
  }
}
