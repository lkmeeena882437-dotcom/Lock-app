import { create } from "zustand";

const PREMIUM_STORAGE_KEY = "lumina_premium_v1";

interface PremiumState {
  active: boolean;
  expiresAt: number | null;
  verifiedToken: string | null;
}

interface Store {
  isOn: boolean;
  stream: MediaStream | null;
  videoTrack: MediaStreamTrack | null;
  isFullscreen: boolean;
  paywallOpen: boolean;
  premium: PremiumState;
  loading: boolean;
  // Phone-lock while the light is ON
  lockEndsAt: number | null;
  lockDurationMs: number | null;

  setStream: (s: MediaStream, t: MediaStreamTrack) => void;
  setFullscreen: (v: boolean) => void;
  turnOn: () => Promise<void>;
  attemptTurnOff: () => Promise<void>; // Gated by premium
  openPaywall: () => void;
  closePaywall: () => void;
  unlockPremium: (token: string, expiresAt: number) => Promise<void>;
  checkPremiumValidity: () => boolean;
  setLockEndsAt: (v: number | null) => void;
}

// `torch` is not in the standard MediaTrackCapabilities type yet -> cast
function torchSupported(track: MediaStreamTrack | null | undefined): track is MediaStreamTrack {
  if (!track || typeof track.getCapabilities !== "function") return false;
  return Boolean((track.getCapabilities() as any).torch);
}

// Lock duration while the light is ON.
// NEXT_PUBLIC_LOCK_MINUTES env overrides; default = random 5-10 minutes.
function computeLockDurationMs(): number {
  const envMin = Number(process.env.NEXT_PUBLIC_LOCK_MINUTES);
  if (Number.isFinite(envMin) && envMin > 0) return envMin * 60_000;
  return 5 * 60_000 + Math.floor(Math.random() * 5 * 60_000);
}

// Restore premium from localStorage so a page refresh doesn't lose the plan
function loadPersistedPremium(): PremiumState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PREMIUM_STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p?.verifiedToken || !p?.expiresAt) return null;
    if (Date.now() > p.expiresAt) {
      localStorage.removeItem(PREMIUM_STORAGE_KEY);
      return null;
    }
    return { active: true, expiresAt: p.expiresAt, verifiedToken: p.verifiedToken };
  } catch {
    return null;
  }
}

export const useFlashlightStore = create<Store>((set, get) => ({
  isOn: false,
  stream: null,
  videoTrack: null,
  isFullscreen: false,
  paywallOpen: false,
  premium: loadPersistedPremium() ?? { active: false, expiresAt: null, verifiedToken: null },
  loading: false,
  lockEndsAt: null,
  lockDurationMs: null,

  setStream: (s, t) => set({ stream: s, videoTrack: t }),

  setFullscreen: (v) => set({ isFullscreen: v }),

  setLockEndsAt: (v) => set({ lockEndsAt: v }),

  turnOn: async () => {
    const { videoTrack, isOn } = get();
    if (isOn) return;
    if (!videoTrack) {
      alert("Camera permission is required.");
      return;
    }
    try {
      if (torchSupported(videoTrack)) {
        await videoTrack.applyConstraints({ advanced: [{ torch: true }] as any });
      }
      const duration = computeLockDurationMs();
      set({
        isOn: true,
        paywallOpen: false,
        lockEndsAt: Date.now() + duration,
        lockDurationMs: duration,
      });
    } catch (e) {
      console.error("Torch error", e);
    }
  },

  attemptTurnOff: async () => {
    const { isOn, videoTrack } = get();
    if (!isOn) return;

    // SECURITY GATE: Must be server-verified premium
    if (!get().checkPremiumValidity()) {
      get().openPaywall();
      return;
    }

    try {
      if (torchSupported(videoTrack)) {
        await videoTrack.applyConstraints({ advanced: [{ torch: false }] as any });
      }
      set({ isOn: false, lockEndsAt: null, lockDurationMs: null });
    } catch (e) {
      console.error("Torch off error", e);
    }
  },

  openPaywall: () => set({ paywallOpen: true }),
  closePaywall: () => set({ paywallOpen: false }),

  unlockPremium: async (token, expiresAt) => {
    try {
      localStorage.setItem(
        PREMIUM_STORAGE_KEY,
        JSON.stringify({ verifiedToken: token, expiresAt })
      );
    } catch {
      // localStorage unavailable (private mode) - premium stays for this session
    }

    set({
      premium: { active: true, expiresAt, verifiedToken: token },
      paywallOpen: false,
    });

    // Paid action complete -> switch the torch OFF + release the phone lock
    const { videoTrack } = get();
    try {
      if (torchSupported(videoTrack)) {
        await videoTrack.applyConstraints({ advanced: [{ torch: false }] as any });
      }
      set({ isOn: false, lockEndsAt: null, lockDurationMs: null });
    } catch (e) {
      console.error("Torch off error", e);
    }
  },

  checkPremiumValidity: () => {
    const s = get();
    if (!s.premium.verifiedToken) return false;
    if (s.premium.expiresAt && Date.now() > s.premium.expiresAt) return false;
    return true;
  },
}));
