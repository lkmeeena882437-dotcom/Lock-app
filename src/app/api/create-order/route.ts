// Creates a Razorpay order for the ₹99 / 24h "Turn OFF" plan.
// If RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not configured,
// it falls back to DEMO mode (no real money involved).
import { isRazorpayConfigured } from "@/lib/payment";

export async function POST() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  const amount = 9900; // ₹99 in paise
  const currency = "INR";

  // ---- DEMO MODE ----
  if (!isRazorpayConfigured()) {
    return Response.json({
      demo: true,
      orderId: `order_demo_${Date.now()}`,
      amount,
      currency,
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY || "rzp_test_demo",
      plan: { name: "Daily Plan", price: "₹99", validity: "24 Hours" },
    });
  }

  // ---- REAL MODE ----
  try {
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization:
          "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64"),
      },
      body: JSON.stringify({
        amount,
        currency,
        receipt: `lumina_${Date.now()}`,
        notes: { plan: "daily", amount_inr: 99, product: "Lumina Lock OFF Unlock" },
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.description || "Order creation failed");
    }

    return Response.json({
      demo: false,
      orderId: data.id,
      amount,
      currency,
      key: keyId,
      plan: { name: "Daily Plan", price: "₹99", validity: "24 Hours" },
    });
  } catch (e: any) {
    return Response.json({ error: e?.message || "Order creation failed" }, { status: 500 });
  }
}
