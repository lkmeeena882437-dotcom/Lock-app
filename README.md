# 🔦 Lumina Lock — Premium Flashlight PWA

> **Turn ON for free. Turn OFF with Premium.** — a full-screen flashlight web app where
> switching the torch ON is free and **locks your phone** for 5–10 minutes, and turning it
> OFF requires the **₹99 / day** plan.

## How it works

1. **Turn ON** → free. Uses the device camera's torch (`getUserMedia` + `applyConstraints({ torch: true })`).
2. **Phone locks** → while the light is ON, a full-screen lock screen covers the whole app with a
   live countdown (random 5–10 min by default, configurable). Screen stays awake (Wake Lock API).
3. **Unlock** → pay via **UPI QR** (GPay / PhonePe / Paytm) or **Razorpay** (cards, netbanking,
   UPI apps). After server verification the torch switches OFF automatically and OFF-control
   stays unlocked for 24 hours.
4. Full-screen immersive PWA experience with a premium countdown badge.

## Tech stack

- Next.js 14 (App Router) + TypeScript + Tailwind CSS
- Zustand (state) • Framer Motion (animations) • Lucide (icons) • qrcode.react (UPI QR)
- Razorpay (orders + HMAC signature verification) • next-pwa (installable PWA)

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
```

> ⚠️ Torch needs a **mobile browser with a rear camera flash** (Chrome/Safari on phone).
> On desktop the app will politely ask for camera access.

## Payments

### 1. UPI / QR (GPay, PhonePe, Paytm)

Put your own UPI ID in `.env.local`:

```env
NEXT_PUBLIC_UPI_ID=yourname@paytm
```

The paywall then shows a **₹99 QR code** the user scans with any UPI app, plus an
"Open UPI App" deep link and a copy-UPI-ID button.

> ⚠️ **Verification:** without a payment-gateway webhook a website cannot know on its own that
> the money arrived. In DEMO mode the app auto-approves after a simulated check (fine for a
> demo). For real money set `UPI_VERIFY_MODE=manual` and approve only after checking the
> transaction in your UPI app — or use Razorpay UPI (below), which verifies automatically.

### 2. Razorpay (cards / netbanking / UPI apps)

1. Grab **TEST keys** from https://dashboard.razorpay.com/app/keys
2. Put them in `.env.local`:

```env
NEXT_PUBLIC_RAZORPAY_KEY=rzp_test_xxxxxxxx
RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxx
```

Razorpay checkout shows UPI apps (GPay, PhonePe, Paytm), cards and netbanking, and payments
are verified server-side via HMAC-SHA256 signature.

**Without any keys** the app runs in **DEMO mode**: payments are simulated (no real money).

## Phone lock

When the light turns ON, the app shows a full-screen **"PHONE LOCKED"** screen with a countdown:

- Default: **random 5–10 minutes** per session.
- Fixed duration: set `NEXT_PUBLIC_LOCK_MINUTES=10` in `.env.local`.
- The lock covers the entire app; the screen stays awake via the Wake Lock API.
- Premium users can unlock instantly (free); others unlock by paying ₹99.
- After the timer, the app unlocks but the light stays ON — OFF control then requires Premium.

> ⚠️ **Honest limit:** a website cannot disable your phone's physical home/power buttons,
> gestures, or closing the tab (closing the tab turns the torch off). The lock is an
> in-app full-screen experience, not an OS-level lock.

## API

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/create-order` | POST | Creates a ₹99 Razorpay order (demo order if keys absent) |
| `/api/verify` | POST | Verifies Razorpay signature via HMAC-SHA256, issues a 24h premium token |
| `/api/verify-upi` | POST | UPI QR payment verification (demo auto-approve / manual mode) |

## Production build

```bash
npm run build && npm start
```

## Security notes

- Payment verification is done **server-side** — the client only gets an opaque token + expiry.
- The "premium lock" on the torch is a client-side UX gate (the browser owns the torch),
  so treat it as a product/gimmick, not a DRM guarantee.
- Keep `RAZORPAY_KEY_SECRET` server-side only — never prefix it with `NEXT_PUBLIC_`.
