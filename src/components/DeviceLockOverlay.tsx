"use client";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Lock, Zap } from "lucide-react";
import { useFlashlightStore } from "@/store/useFlashlightStore";

// Full-screen "phone lock" shown while the flashlight is ON.
// Blocks every tap in the app for the lock duration (default random 5-10 min).
// NOTE: a website cannot disable the OS home/power buttons or tab close -
// this lock covers the entire app experience instead.
export default function DeviceLockOverlay() {
  const isOn = useFlashlightStore((s) => s.isOn);
  const lockEndsAt = useFlashlightStore((s) => s.lockEndsAt);
  const lockDurationMs = useFlashlightStore((s) => s.lockDurationMs);
  const checkPremiumValidity = useFlashlightStore((s) => s.checkPremiumValidity);
  const attemptTurnOff = useFlashlightStore((s) => s.attemptTurnOff);
  const openPaywall = useFlashlightStore((s) => s.openPaywall);
  const setLockEndsAt = useFlashlightStore((s) => s.setLockEndsAt);

  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => setMounted(true), []);

  // Keep the screen awake + tick the countdown while locked
  useEffect(() => {
    if (!isOn || !lockEndsAt) return;

    let wake: { release?: () => Promise<void> } | null = null;
    const nav = navigator as any;
    if (nav.wakeLock && typeof nav.wakeLock.request === "function") {
      nav.wakeLock
        .request("screen")
        .then((w: any) => (wake = w))
        .catch(() => {});
    }

    const iv = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= (lockEndsAt ?? Infinity)) {
        setLockEndsAt(null); // timer done -> app unlocks, light stays ON
      }
    }, 500);

    return () => {
      clearInterval(iv);
      wake?.release?.().catch(() => {});
    };
  }, [isOn, lockEndsAt, setLockEndsAt]);

  if (!mounted || !isOn || !lockEndsAt) return null;

  const remaining = Math.max(0, lockEndsAt - now);
  const total = lockDurationMs || 1;
  const frac = Math.min(1, remaining / total);
  const mm = String(Math.floor(remaining / 60000)).padStart(2, "0");
  const ss = String(Math.floor((remaining % 60000) / 1000)).padStart(2, "0");
  const premium = checkPremiumValidity();

  const R = 96;
  const C = 2 * Math.PI * R;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center px-6 text-center select-none"
      style={{ touchAction: "none" }}
    >
      {/* red pulsing vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(239,68,68,0.12),transparent_65%)] animate-pulse pointer-events-none" />

      {/* Status chips */}
      <div className="absolute top-8 left-0 right-0 flex justify-center gap-2">
        <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-400 text-[11px] font-extrabold uppercase tracking-wider">
          <Zap size={13} /> Light ON
        </span>
        <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-500/10 border border-red-500/30 text-red-400 text-[11px] font-extrabold uppercase tracking-wider">
          <Lock size={13} /> Device Locked
        </span>
      </div>

      <div className="relative mb-8">
        <svg width="240" height="240" viewBox="0 0 240 240" className="-rotate-90">
          <circle cx="120" cy="120" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
          <circle
            cx="120"
            cy="120"
            r={R}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - frac)}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-[0_0_40px_rgba(245,158,11,0.5)] mb-3">
            <Lock className="text-black" size={26} />
          </div>
          <p className="text-[10px] text-white/40 font-bold uppercase tracking-[0.3em] mb-1">Auto unlock in</p>
          <p className="font-mono text-4xl font-black text-amber-400 tabular-nums drop-shadow-[0_0_18px_rgba(245,158,11,0.5)]">
            {mm}:{ss}
          </p>
        </div>
      </div>

      <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight mb-2">
        PHONE LOCKED
      </h1>
      <p className="text-white/50 text-sm max-w-xs mb-8">
        Flashlight is ON — all controls are paused. This device will unlock
        automatically when the timer ends.
      </p>

      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="w-full max-w-xs"
      >
        <button
          onClick={() => (premium ? attemptTurnOff() : openPaywall())}
          className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-600 text-black font-extrabold text-base shadow-[0_10px_40px_-10px_rgba(245,158,11,0.8)] active:scale-[0.98] transition-all"
        >
          {premium ? "Turn OFF & Unlock Now" : "Unlock Now • ₹99"}
        </button>
        <p className="mt-4 text-[10px] text-white/25 leading-relaxed">
          Closing this tab switches the flashlight off.
          <br />
          Unlock with Premium to turn OFF the light anytime for 24 hours.
        </p>
      </motion.div>
    </motion.div>
  );
}
