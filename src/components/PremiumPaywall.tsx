"use client";
import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, Sparkles, CheckCircle, X, Copy, Check, QrCode, CreditCard } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useFlashlightStore } from "@/store/useFlashlightStore";

declare global {
  interface Window {
    Razorpay: any;
  }
}

const UPI_ID = process.env.NEXT_PUBLIC_UPI_ID || "demo@paytm";
const AMOUNT = "99.00";

function buildUpiUrl(tr: string): string {
  const p = new URLSearchParams({
    pa: UPI_ID,
    pn: "Lumina Lock",
    am: AMOUNT,
    cu: "INR",
    tn: "Lumina Premium Day Pass",
    tr,
  });
  return `upi://pay?${p.toString()}`;
}

async function verifyRazorpayPayment(response: any) {
  const res = await fetch("/api/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      razorpay_payment_id: response.razorpay_payment_id,
      razorpay_order_id: response.razorpay_order_id,
      razorpay_signature: response.razorpay_signature,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.verified) {
    throw new Error(data?.error || "Verification failed. Contact support.");
  }
  return data;
}

const UPI_BADGES = [
  { name: "GPay", cls: "text-neutral-900" },
  { name: "PhonePe", cls: "text-[#5f259f]" },
  { name: "Paytm", cls: "text-[#00baf2]" },
  { name: "UPI", cls: "text-emerald-600" },
];

export default function PremiumPaywall() {
  const { paywallOpen, closePaywall, unlockPremium } = useFlashlightStore();
  const [mode, setMode] = useState<"upi" | "card">("upi");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [copied, setCopied] = useState(false);
  const [txnRef] = useState(() => `LUMINA${Date.now().toString(36).toUpperCase()}`);
  const upiUrl = useMemo(() => buildUpiUrl(txnRef), [txnRef]);

  const finishUnlock = async (data: any) => {
    await unlockPremium(data.token, data.expiresAt);
    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      closePaywall();
    }, 1400);
  };

  // ---- UPI / QR payment ----
  const startUpiPayment = async () => {
    setLoading(true);
    try {
      await new Promise((r) => setTimeout(r, 1200)); // simulated bank check
      const res = await fetch("/api/verify-upi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txnRef }),
      });
      const data = await res.json();
      if (!res.ok || !data.verified) {
        throw new Error(data?.error || "UPI verification failed. Contact support.");
      }
      await finishUnlock(data);
    } catch (err: any) {
      alert(err?.message || "Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  // ---- Razorpay (cards / netbanking / UPI apps) ----
  const startRazorpay = async () => {
    setLoading(true);
    try {
      const orderRes = await fetch("/api/create-order", { method: "POST" });
      const order = await orderRes.json();
      if (!orderRes.ok) throw new Error(order?.error || "Could not create order.");

      // DEMO MODE (no Razorpay keys configured)
      if (order.demo) {
        await new Promise((r) => setTimeout(r, 1200));
        const data = await verifyRazorpayPayment({
          razorpay_payment_id: `pay_demo_${Date.now()}`,
          razorpay_order_id: order.orderId,
          razorpay_signature: "sig_demo",
        });
        await finishUnlock(data);
        setLoading(false);
        return;
      }

      // REAL MODE (Razorpay checkout)
      if (typeof window === "undefined" || !window.Razorpay) {
        setLoading(false);
        alert("Razorpay checkout failed to load. Check your connection and try again.");
        return;
      }

      const rzp = new window.Razorpay({
        key: order.key,
        amount: order.amount,
        currency: order.currency,
        name: "Lumina Lock",
        description: "24 Hours Flashlight OFF Unlock",
        order_id: order.orderId,
        prefill: { contact: "9999999999" },
        theme: { color: "#f59e0b" },
        handler: async (response: any) => {
          try {
            const data = await verifyRazorpayPayment(response);
            await finishUnlock(data);
          } catch (err: any) {
            alert(err?.message || "Verification failed. Contact support.");
          } finally {
            setLoading(false);
          }
        },
      });
      rzp.on("payment.failed", () => {
        setLoading(false);
        alert("Payment failed or was cancelled. No charge was made.");
      });
      rzp.open();
    } catch (err: any) {
      setLoading(false);
      alert(err?.message || "Something went wrong. Please try again.");
    }
  };

  const copyUpiId = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt("Copy UPI ID:", UPI_ID);
    }
  };

  return (
    <AnimatePresence>
      {paywallOpen && (
        <motion.div
          className="fixed inset-0 z-[110] flex items-end md:items-center md:justify-center bg-black/70 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="w-full md:max-w-md max-h-[92vh] overflow-y-auto bg-white rounded-t-[28px] md:rounded-[28px] shadow-2xl relative text-neutral-900"
          >
            {/* bottom-sheet handle (mobile) */}
            <div className="md:hidden mx-auto mt-3 h-1 w-10 rounded-full bg-neutral-200" />

            <button
              onClick={closePaywall}
              className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-700 transition-colors z-10"
              aria-label="Close"
            >
              <X size={24} />
            </button>

            {success ? (
              <div className="p-8 py-12 text-center">
                <CheckCircle className="mx-auto text-emerald-500 mb-4" size={64} />
                <h3 className="text-2xl font-extrabold text-neutral-900 mb-2">
                  Payment Successful
                </h3>
                <p className="text-neutral-500">
                  Flashlight turned OFF.
                  <br />
                  OFF control unlocked for 24 hours.
                </p>
              </div>
            ) : (
              <div className="p-6 md:p-8">
                {/* Header */}
                <div className="flex items-start gap-3 mb-1 pr-8">
                  <div className="w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-[0_4px_16px_rgba(245,158,11,0.4)]">
                    <Lock className="text-black" size={20} />
                  </div>
                  <div>
                    <h2 className="text-xl font-extrabold text-neutral-900 tracking-tight">
                      Unlock OFF Control
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Flashlight is ON. Pay to turn it OFF.
                    </p>
                  </div>
                </div>

                {/* Price strip */}
                <div className="mt-4 flex items-center justify-between rounded-2xl bg-neutral-50 border border-neutral-200 px-4 py-3">
                  <div>
                    <p className="text-xs text-neutral-500">Daily Plan • One-time</p>
                    <p className="text-[11px] text-neutral-400">Valid 24 hours • No auto-renewal</p>
                  </div>
                  <p className="text-2xl font-black text-neutral-900">
                    ₹99<span className="text-sm font-bold text-neutral-400">/day</span>
                  </p>
                </div>

                {/* Tabs */}
                <div className="grid grid-cols-2 gap-1.5 p-1.5 mt-4 bg-neutral-100 rounded-2xl">
                  <button
                    onClick={() => setMode("upi")}
                    className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                      mode === "upi"
                        ? "bg-white text-neutral-900 shadow-sm"
                        : "text-neutral-500"
                    }`}
                  >
                    <QrCode size={16} /> UPI / QR
                  </button>
                  <button
                    onClick={() => setMode("card")}
                    className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                      mode === "card"
                        ? "bg-white text-neutral-900 shadow-sm"
                        : "text-neutral-500"
                    }`}
                  >
                    <CreditCard size={16} /> Card & More
                  </button>
                </div>

                {/* UPI / QR tab */}
                {mode === "upi" && (
                  <div className="mt-4 space-y-3">
                    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 flex flex-col items-center">
                      <div className="bg-white p-3 rounded-xl border border-neutral-200 shadow-sm">
                        <QRCodeSVG value={upiUrl} size={172} />
                      </div>
                      <p className="mt-3 text-sm font-bold text-neutral-800">
                        Scan & pay with any UPI app
                      </p>
                      <div className="flex gap-2 mt-2">
                        {UPI_BADGES.map((b) => (
                          <span
                            key={b.name}
                            className={`px-2.5 py-1 rounded-full bg-white border border-neutral-200 text-[11px] font-extrabold ${b.cls}`}
                          >
                            {b.name}
                          </span>
                        ))}
                      </div>
                      <p className="mt-3 text-[11px] text-neutral-400 text-center">
                        Amount locked at ₹99 • Lumina Lock
                      </p>
                      <div className="mt-3 flex items-center gap-2 w-full max-w-[260px]">
                        <span className="flex-1 truncate text-xs bg-white border border-neutral-200 rounded-lg px-3 py-2 font-mono text-neutral-600">
                          {UPI_ID}
                        </span>
                        <button
                          onClick={copyUpiId}
                          className="shrink-0 p-2.5 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:text-neutral-900 transition-colors"
                          aria-label="Copy UPI ID"
                        >
                          {copied ? <Check size={15} className="text-emerald-500" /> : <Copy size={15} />}
                        </button>
                      </div>
                    </div>

                    <a
                      href={upiUrl}
                      className="block w-full text-center py-3 rounded-2xl border border-neutral-200 text-sm font-bold text-neutral-700 hover:bg-neutral-50 transition-colors"
                    >
                      Open UPI App ↗
                    </a>

                    <button
                      onClick={startUpiPayment}
                      disabled={loading}
                      className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-600 text-black font-extrabold text-base shadow-[0_10px_40px_-10px_rgba(245,158,11,0.6)] active:scale-[0.98] transition-all disabled:opacity-60"
                    >
                      {loading ? "Verifying payment..." : "I've Paid ₹99 — Unlock"}
                    </button>
                  </div>
                )}

                {/* Card & More tab */}
                {mode === "card" && (
                  <div className="mt-4 space-y-3">
                    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-500 space-y-1.5 leading-relaxed">
                      <p>• Cards, NetBanking, Wallets & UPI apps (GPay, PhonePe, Paytm) — all inside Razorpay checkout.</p>
                      <p>• 256-bit encrypted • Instant activation</p>
                    </div>
                    <button
                      onClick={startRazorpay}
                      disabled={loading}
                      className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-600 text-black font-extrabold text-base shadow-[0_10px_40px_-10px_rgba(245,158,11,0.6)] active:scale-[0.98] transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                    >
                      {loading ? "Processing..." : "Pay ₹99 via Razorpay"}
                      <Sparkles size={16} />
                    </button>
                  </div>
                )}

                <p className="mt-4 text-center text-[10px] text-neutral-400 tracking-wide">
                  One-time charge • No auto-renewal • Powered by UPI / Razorpay
                </p>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
