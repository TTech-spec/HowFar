"use client";
import { siteUrl } from "@/lib/site";
import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getSupabase } from "@/lib/supabase/client";
import { GoogleAuthProvider, OAuthProvider, signInWithPopup } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { fbAuth, fbDb, startServerSession } from "@/lib/firebase/client";

/**
 * Cleo-style auth layout: full-bleed photo background, a frosted pill top-right,
 * and a cream sheet that springs up from the bottom (centred card on desktop).
 */
export function AuthScene({
  children,
  scene = "dusk",
  pill,
  step,
  steps = 0,
  photoLabel: _photoLabel,
  panelTitle = "Voice chats, calls and bookings in one place",
  panelText = "Book appointments, host conference calls and get paid in naira, from one Zora link.",
}: {
  children: React.ReactNode;
  scene?: "dusk" | "gold";
  pill?: { href: string; label: string; prompt?: string };
  step?: number;
  steps?: number;
  photoLabel: string;
  panelTitle?: string;
  panelText?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <div
      className={cn(
        "relative flex min-h-dvh flex-col overflow-hidden lg:items-center lg:justify-center lg:bg-[linear-gradient(#f4efe2,#f4efe2)] lg:p-8",
        "bg-[linear-gradient(#1f1d2b,#1f1d2b)]"
      )}
    >
      {/* Mobile: full-bleed photo behind the sheet */}
      <motion.div
        aria-hidden
        initial={reduce ? false : { opacity: 0, scale: 1.06 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-x-0 top-0 h-[72dvh] lg:hidden"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/phone-call.jpg" alt="" className={cn("size-full object-cover", scene === "gold" ? "object-[50%_30%]" : "object-[50%_20%]")} />
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-[#1f1d2b]" />
      </motion.div>

      <div className="relative z-10 mx-auto w-full max-w-md px-4 pt-[max(env(safe-area-inset-top),16px)] lg:hidden">
        {steps > 0 && (
          <div aria-label={`Step ${step} of ${steps}`} className="grid gap-2.5 pt-2" style={{ gridTemplateColumns: `repeat(${steps}, minmax(0,1fr))` }}>
            {Array.from({ length: steps }).map((_, i) => (
              <span key={i} className="h-1 overflow-hidden rounded-full bg-white/30">
                <motion.span
                  className="block h-full rounded-full bg-white/90"
                  initial={{ width: i < (step ?? 0) - 1 ? "100%" : "0%" }}
                  animate={{ width: i < (step ?? 0) ? "100%" : "0%" }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                />
              </span>
            ))}
          </div>
        )}
        {pill && (
          <div className="mt-4 flex justify-end">
            <Link href={pill.href} className="pressable rounded-full bg-white/55 px-5 py-3 text-[17px] font-bold text-[#1f1d2b] backdrop-blur">
              {pill.label}
            </Link>
          </div>
        )}
      </div>

      <motion.div
        initial={reduce ? false : { y: 120, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 210, damping: 26, delay: 0.15 }}
        className="relative z-10 mx-auto mt-auto w-full max-w-md px-4 pb-[max(env(safe-area-inset-bottom),24px)] sm:my-auto sm:pb-10 lg:m-0 lg:max-w-[1040px] lg:p-0"
      >
        <div className="relative rounded-[2rem] bg-white p-6 pt-7 text-[#1f1d2b] shadow-2xl lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12 lg:rounded-[2.5rem] lg:bg-white lg:p-8 lg:shadow-[0_30px_80px_-30px_rgb(28_27_23/0.35)]">
          {/* Desktop: yellow panel with headline and illustration */}
          <motion.aside
            initial={reduce ? false : { opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.25 }}
            className="relative hidden min-h-[560px] flex-col overflow-hidden rounded-[2rem] bg-accent p-10 lg:flex"
          >
            <h2 className="max-w-sm text-[34px] leading-[1.05] font-bold tracking-[-0.03em] text-balance">{panelTitle}</h2>
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-[#3d3a2e]">{panelText}</p>
            <motion.img
              src="/images/call-illustration.svg"
              alt="A woman with a headset on a video call, next to a booking card and a naira payment"
              initial={reduce ? false : { opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 120, damping: 18, delay: 0.45 }}
              className="mt-auto w-full max-w-[460px] self-center"
            />
          </motion.aside>

          <div className="flex flex-col lg:justify-center lg:px-6 lg:py-6">
            <Link href="/" aria-label="Close" className="absolute top-4 right-4 grid size-10 place-items-center rounded-full transition-colors hover:bg-black/5 lg:hidden">
              <X className="size-5" />
            </Link>
            <Link href="/" className="mb-6 hidden items-center gap-2 self-center text-xl font-bold lg:flex" aria-label="Zora home">
              <svg viewBox="0 0 52 52" className="size-9" aria-hidden>
                <path d="M11 24c0-8.3 7.2-14 16-14s16 5.7 16 14-7.2 14-16 14c-1.4 0-2.8-.1-4-.4L15 43v-8c-2.5-2.8-4-6.6-4-11Z" fill="#e6e6fe" stroke="#1f1d2b" strokeWidth="2.8" strokeLinejoin="round" />
                <circle cx="27" cy="24" r="4.2" fill="#1f1d2b" />
              </svg>
              Zora
            </Link>
            <div className="flex flex-col">{children}</div>
            {pill && (
              <p className="mt-6 hidden text-center text-sm text-[#67637b] lg:block">
                {pill.prompt ?? ""}{" "}
                <Link href={pill.href} className="font-bold text-[#1f1d2b] underline-offset-2 hover:underline">
                  {pill.label}
                </Link>
              </p>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export function SocialButtons({ verb }: { verb: "Sign up" | "Continue" }) {
  async function oauth(provider: "google" | "apple") {
    if (isFirebaseConfigured) {
      try {
        const auth = fbAuth()!;
        const p = provider === "google" ? new GoogleAuthProvider() : new OAuthProvider("apple.com");
        const { user } = await signInWithPopup(auth, p);
        await startServerSession();
        // Google gives the name and photo, so nothing else is asked.
        const ref = doc(fbDb()!, "profiles", user.uid);
        const snap = await getDoc(ref);
        if (!snap.exists() || !snap.data()?.full_name)
          await setDoc(ref, { id: user.uid, full_name: user.displayName ?? user.email?.split("@")[0] ?? "You", email: user.email, avatar_url: user.photoURL ?? null, onboarded_at: new Date().toISOString() }, { merge: true });
        const next = new URLSearchParams(window.location.search).get("next");
        window.location.href = next?.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
      } catch (e) {
        const code = (e as { code?: string }).code ?? "";
        if (!/popup-closed|cancelled-popup/.test(code)) toast.error("Couldn’t sign in", { description: code.includes("unauthorized-domain") ? "Add this site’s address in Firebase → Authentication → Settings → Authorized domains." : (e as Error).message });
      }
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      toast("Demo mode: add your Supabase keys to turn on social sign-in");
      return;
    }
    // Sign-in has to start and finish on the same address, or the browser can't match the two halves.
    // If this is another address for the same site, move to the real one first and start there.
    const home = siteUrl();
    if (home && home !== window.location.origin) {
      window.location.href = `${home}${window.location.pathname}?start=${provider}`;
      return;
    }
    // iPhone home-screen app: Google opens in a separate sheet that can't hand the sign-in back.
    const iosApp = /iphone|ipad|ipod/i.test(navigator.userAgent) && (navigator as Navigator & { standalone?: boolean }).standalone;
    if (iosApp) {
      toast("Use your email and password here", { description: `On iPhone, ${provider === "google" ? "Google" : "Apple"} sign-in can’t finish inside the home-screen app. Sign in with email here, or open Zora in Safari to use ${provider === "google" ? "Google" : "Apple"}.`, duration: 12000 });
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: `${window.location.origin}/auth/callback?next=/dashboard` } });
    if (error) toast.error(error.message);
  }
  // Arrived from another address of the site with a sign-in already chosen: carry on with it.
  React.useEffect(() => {
    const start = new URLSearchParams(window.location.search).get("start");
    if (start === "google" || start === "apple") {
      window.history.replaceState(null, "", window.location.pathname);
      void oauth(start);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <button type="button" onClick={() => oauth("google")} className="pressable flex h-[52px] items-center justify-center gap-2.5 rounded-full border border-[#e7e4f0] bg-white text-[17px] font-bold text-[#1f1d2b] lg:rounded-2xl lg:border lg:border-[#e7e4f0] lg:bg-white lg:text-[15px] lg:text-[#1f1d2b]">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
          <path d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z" fill="#4285F4" />
          <path d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z" fill="#34A853" />
          <path d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z" fill="#FBBC05" />
          <path d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 5.9 12 5.9Z" fill="#EA4335" />
        </svg>
        <span>
          <span className="lg:hidden">{verb} with </span>
          Google
        </span>
      </button>
      <button type="button" onClick={() => oauth("apple")} className="pressable flex h-[52px] items-center justify-center gap-2.5 rounded-full bg-[#1f1d2b] text-[17px] font-bold text-white lg:rounded-2xl lg:border lg:border-[#e7e4f0] lg:bg-white lg:text-[15px] lg:text-[#1f1d2b]">
        <svg width="18" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7a4.6 4.6 0 0 0-3.6-2c-1.5-.2-3 .9-3.7.9-.8 0-2-.9-3.2-.9-1.7 0-3.2 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4a10 10 0 0 0 1.3-2.8s-2.4-.9-2.4-3.7ZM14 5.4c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1 0 2.1-.6 2.8-1.4Z" />
        </svg>
        <span>
          <span className="lg:hidden">{verb} with </span>
          Apple
        </span>
      </button>
    </div>
  );
}

export function OrDivider({ label, desktopLabel }: { label: string; desktopLabel?: string }) {
  return (
    <div className="my-1 flex items-center gap-3 text-[14.5px] text-[#67637b]">
      <span className="h-px flex-1 bg-[#e7e4f0]" />
      <span className={desktopLabel ? "lg:hidden" : ""}>{label}</span>
      {desktopLabel && <span className="hidden lg:inline">{desktopLabel}</span>}
      <span className="h-px flex-1 bg-[#e7e4f0]" />
    </div>
  );
}

/** Floating-label field box from the reference: label on top, value below, all inside one rounded box. */
export const FieldBox = React.forwardRef<HTMLInputElement, React.ComponentProps<"input"> & { label: string; error?: string; trailing?: React.ReactNode; leading?: React.ReactNode }>(
  function FieldBox({ label, error, trailing, leading, id, className, ...props }, ref) {
    const autoId = React.useId();
    const fid = id ?? autoId;
    return (
      <div>
        <div
          className={cn(
            "rounded-[1.1rem] border bg-white px-4 py-2.5 transition-[border-color,box-shadow,background-color] focus-within:border-[#5b5cf0] focus-within:shadow-[0_0_0_4px_rgba(91,92,240,0.14)] lg:rounded-2xl lg:bg-[#f5f3fa] lg:focus-within:bg-white",
            error ? "border-destructive" : "border-[#e7e4f0] lg:border-transparent"
          )}
        >
          <label htmlFor={fid} className="flex justify-between text-[13px] font-bold">
            {label}
            {trailing}
          </label>
          <div className="flex items-center gap-2">
            {leading}
            <input
              ref={ref}
              id={fid}
              aria-invalid={!!error}
              aria-describedby={error ? `${fid}-err` : undefined}
              className={cn("w-full min-w-0 bg-transparent py-0.5 text-[17px] text-[#1f1d2b] outline-none placeholder:text-[#9a96ad]", className)}
              {...props}
            />
          </div>
        </div>
        {error && (
          <motion.p id={`${fid}-err`} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-1.5 ml-1 inline-flex items-center gap-1.5 rounded-[12px_12px_12px_3px] bg-[#1f1d2b] px-2.5 py-1 text-[13px] font-semibold text-[#f5f3fa] dark:bg-[#f5f3fa] dark:text-[#1f1d2b]">
            <span aria-hidden className="size-1.5 rounded-full bg-[#ef5b4c]" />
            {error}
          </motion.p>
        )}
      </div>
    );
  }
);

export function PrimaryButton({ children, loading, ...props }: React.ComponentProps<"button"> & { loading?: boolean }) {
  return (
    <button {...props} disabled={loading || props.disabled} className="pressable flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#5b5cf0] shadow-[0_8px_20px_rgba(91,92,240,0.3)] text-[17px] font-bold text-white disabled:opacity-70 lg:rounded-2xl">
      {loading && <span className="size-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
      {children}
    </button>
  );
}
