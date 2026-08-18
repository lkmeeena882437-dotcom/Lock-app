import { issuePremiumToken, PLAN_HOURS } from "@/lib/payment";

// Verifies a UPI QR payment and issues the 24h premium token.
//
// DEMO MODE (default): the client first shows a simulated "bank check" and then
// calls this endpoint, which approves instantly (no real money involved).
//
// REAL MONEY: set UPI_VERIFY_MODE=manual in the server env and verify the UPI
// transaction against your merchant UPI app / bank statement before issuing
// premium (e.g. call this endpoint from an admin panel after confirming),
// or better: use a payment gateway (Razorpay UPI) with webhooks for auto-verification.
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const { txnRef } = body || {};

    if (!txnRef || typeof txnRef !== "string") {
      return Response.json(
        { verified: false, error: "Missing transaction reference" },
        { status: 400 }
      );
    }

    if (process.env.UPI_VERIFY_MODE === "manual") {
      return Response.json(
        { verified: false, pending: true, error: "Manual verification pending" },
        { status: 202 }
      );
    }

    const { token, expiresAt } = issuePremiumToken();
    return Response.json({
      verified: true,
      token,
      expiresAt,
      planHours: PLAN_HOURS,
      txnRef,
      message: "UPI payment verified - Premium unlocked for 24 hours",
    });
  } catch (e) {
    return Response.json({ verified: false, error: "Server error" }, { status: 500 });
  }
}
