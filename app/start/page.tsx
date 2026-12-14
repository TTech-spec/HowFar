"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Bell, Mic, Phone, PhoneOff } from "lucide-react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { signInWithCustomToken } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { fbAuth, fbDb, fbSignOut, startServerSession } from "@/lib/firebase/client";
import { OrDivider, SocialButtons } from "@/components/auth/auth-scene";

/* Flow 10 · First time: Welcome, Email, Code, Your name, Ringing, Your first ring. */

type Step = "welcome" | "email" | "code" | "name" | "ringing" | "ring";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PENDING_NAME = "zora:pending-name"; // account made, no name yet: resume at Your name
const RING_ASKED = "zora:ring-asked";

const btn = "pressable flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[17px] font-bold disabled:opacity-50";

/** Only phones see the ringing step; the web never does. `?phone=1` forces it for previews. */
function isPhone() {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(window.location.search).get("phone") === "1") return true;
  return window.matchMedia("(pointer: coarse)").matches && /android|iphone|ipad|ipod/i.test(navigator.userAgent);
}

function nextDest() {
  const n = new URLSearchParams(window.location.search).get("next");
  return n?.startsWith("/") && !n.startsWith("//") ? n : "/dashboard";
}

function Rings({ small }: { small?: boolean }) {
  const reduce = useReducedMotion();
  const people = [
    { i: "AO", c: "#f2709e", x: "12%", y: "22%" },
    { i: "TK", c: "#5b5cf0", x: "78%", y: "16%" },
    { i: "BJ", c: "#22a06b", x: "84%", y: "70%" },
    { i: "NE", c: "#f59e0b", x: "8%", y: "74%" },
  ];
  const size = small ? 160 : 240;
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }} aria-hidden>
      {[0, 1, 2].map((k) => (
        <motion.span
          key={k}
          className="absolute inset-0 rounded-full border-2 border-[#5b5cf0]/25"
          initial={{ scale: 0.35 + k * 0.22, opacity: 0.9 }}
          animate={reduce ? undefined : { scale: [0.35 + k * 0.22, 1], opacity: [0.9, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, delay: k * 1.5, ease: "easeOut" }}
        />
      ))}
      <span className="absolute top-1/2 left-1/2 grid size-[72px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#5b5cf0] text-[26px] font-bold text-white shadow-[0_12px_30px_rgba(91,92,240,0.45)]">Z</span>
      {!small &&
        people.map((p) => (
          <span key={p.i} className="absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[3px] border-white text-[13px] font-bold text-white shadow-md" style={{ left: p.x, top: p.y, background: p.c }}>
            {p.i}
          </span>
        ))}
    </div>
  );
}

function Shell({ children, onBack }: { children: React.ReactNode; onBack?: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-[#f7f6fb] px-5 pt-[max(env(safe-area-inset-top),16px)] pb-[max(env(safe-area-inset-bottom),20px)] text-[#1f1d2b]">
      <div className="h-11">
        {onBack && (
          <button onClick={onBack} aria-label="Back" className="pressable -ml-2 grid size-11 place-items-center rounded-full">
            <ArrowLeft className="size-6" />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function CodeBoxes({ value, onChange, disabled, bad }: { value: string; onChange: (v: string) => void; disabled?: boolean; bad?: boolean }) {
  const ref = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => ref.current?.focus(), []);
  return (
    <label className="relative block">
      <input
        ref={ref}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label="6-digit code"
        className="absolute inset-0 z-10 opacity-0"
      />
      <span className="grid grid-cols-6 gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <span
            key={i}
            className={`grid h-[58px] place-items-center rounded-2xl border-2 bg-white text-[26px] font-bold ${bad ? "border-[#e5484d]" : i === value.length ? "border-[#5b5cf0]" : "border-[#e7e4f0]"}`}
          >
            {value[i] ?? ""}
          </span>
        ))}
      </span>
    </label>
  );
}

export default function StartPage() {
  const router = useRouter();
  const [step, setStep] = React.useState<Step>("welcome");
  const [email, setEmail] = React.useState("");
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [bad, setBad] = React.useState(false);
  const [testCode, setTestCode] = React.useState("");
  const [wait, setWait] = React.useState(30);
  const [tries, setTries] = React.useState(0);

  // Account made but left before the name: resume there.
  React.useEffect(() => {
    if (localStorage.getItem(PENDING_NAME)) setStep("name");
  }, []);

  React.useEffect(() => {
    if (step !== "code" || wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [step, wait]);

  async function send() {
    setBusy(true);
    const supabase = getSupabase();
    if (isFirebaseConfigured) {
      const res = await fetch("/api/auth/code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim() }) });
      const j = (await res.json().catch(() => ({}))) as { error?: string; devCode?: string };
      if (!res.ok) {
        setBusy(false);
        return void toast.error(j.error ?? "Couldn’t send the code. Try again.");
      }
      setTestCode(j.devCode ?? "");
    } else if (supabase) {
      const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
      // Never say whether the address has an account; only a sending limit is worth reporting.
      if (error && /rate|seconds|many/i.test(error.message)) {
        setBusy(false);
        return void toast.error("Too many codes asked for", { description: "Wait a minute, then try again." });
      }
    } else await new Promise((r) => setTimeout(r, 500));
    setBusy(false);
    setCode("");
    setBad(false);
    setTries(0);
    setWait(30);
    setStep("code");
  }

  async function verify(token: string) {
    setBusy(true);
    const supabase = getSupabase();
    let isNew = true;
    if (isFirebaseConfigured) {
      const res = await fetch("/api/auth/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), code: token }) });
      const j = (await res.json().catch(() => ({}))) as { token?: string; isNew?: boolean; error?: string; used?: boolean };
      if (!res.ok || !j.token) {
        setBusy(false);
        setBad(true);
        setTries(j.used ? 5 : tries + 1);
        return;
      }
      try {
        await signInWithCustomToken(fbAuth()!, j.token);
        await startServerSession();
      } catch (e) {
        setBusy(false);
        return void toast.error("Couldn’t sign in", { description: (e as Error).message });
      }
      isNew = !!j.isNew;
    } else if (supabase) {
      const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token, type: "email" });
      if (error || !data.user) {
        setBusy(false);
        setBad(true);
        const n = tries + 1;
        setTries(n);
        if (n >= 5) toast.error("That code is used up", { description: "Ask for a new one." });
        return;
      }
      const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", data.user.id).maybeSingle();
      isNew = !(profile as { full_name?: string | null } | null)?.full_name;
    } else {
      await new Promise((r) => setTimeout(r, 400));
      isNew = !localStorage.getItem("zora:name");
    }
    setBusy(false);
    if (isNew) {
      localStorage.setItem(PENDING_NAME, "1");
      setStep("name");
    } else router.replace(nextDest()); // signing back in skips the name
  }

  async function saveName() {
    const n = name.trim();
    if (!n) return;
    setBusy(true);
    const supabase = getSupabase();
    const fu = fbAuth()?.currentUser;
    if (isFirebaseConfigured && fu) {
      await setDoc(doc(fbDb()!, "profiles", fu.uid), { id: fu.uid, full_name: n, email: fu.email, onboarded_at: new Date().toISOString() }, { merge: true });
    } else if (supabase) {
      const { data } = await supabase.auth.getUser();
      if (data.user) await supabase.from("profiles").update({ full_name: n, onboarded_at: new Date().toISOString() }).eq("id", data.user.id);
    }
    localStorage.setItem("zora:name", n);
    localStorage.setItem("zora:ringing", "ring");
    localStorage.removeItem(PENDING_NAME);
    setBusy(false);
    if (isPhone() && !localStorage.getItem(RING_ASKED)) setStep("ringing");
    else router.replace(nextDest());
  }

  // Leaving at Your name throws the new account away.
  async function backFromName() {
    localStorage.removeItem(PENDING_NAME);
    if (isFirebaseConfigured) {
      // Left without a name: the new account is thrown away.
      await fbAuth()?.currentUser?.delete().catch(() => {});
      await fbSignOut();
    } else await getSupabase()?.auth.signOut();
    setStep("email");
  }

  async function turnOnRinging() {
    localStorage.setItem(RING_ASKED, "1");
    try {
      if ("Notification" in window) await Notification.requestPermission();
    } catch {}
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    } catch {}
    setStep("ring");
  }

  const goHome = () => router.replace("/dashboard");

  return (
    <AnimatePresence mode="wait">
      <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }}>
        {step === "welcome" && (
          <Shell>
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <Rings />
              <h1 className="mt-6 text-[40px] leading-none font-bold tracking-[-1px]">Zora</h1>
              <p className="mt-3 text-[19px] text-[#6f6b80]">From “when?” to “done.”</p>
            </div>
            <button onClick={() => setStep("email")} className={`${btn} bg-[#5b5cf0] text-white shadow-[0_8px_20px_rgba(91,92,240,0.3)]`}>
              Continue with email
            </button>
            <div className="my-4">
              <OrDivider label="or" />
            </div>
            <SocialButtons verb="Continue" />
          </Shell>
        )}

        {step === "email" && (
          <Shell onBack={() => setStep("welcome")}>
            <h1 className="mt-4 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">What’s your email?</h1>
            <p className="mt-2 text-[16px] text-[#6f6b80]">We’ll send you a code to get in.</p>
            <form
              className="mt-7 flex flex-1 flex-col"
              onSubmit={(e) => {
                e.preventDefault();
                if (EMAIL_RE.test(email.trim())) void send();
              }}
            >
              <input
                autoFocus
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Email"
                className="h-[56px] w-full rounded-2xl border-2 border-[#e7e4f0] bg-white px-4 text-[17px] outline-none focus:border-[#5b5cf0]"
              />
              <div className="flex-1" />
              <button type="submit" disabled={!EMAIL_RE.test(email.trim()) || busy} className={`${btn} bg-[#5b5cf0] text-white`}>
                {busy && <span className="size-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
                Send code
              </button>
            </form>
          </Shell>
        )}

        {step === "code" && (
          <Shell onBack={() => setStep("email")}>
            <h1 className="mt-4 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">Enter the code</h1>
            <p className="mt-2 text-[16px] text-[#6f6b80]">
              {testCode ? "Email isn’t set up yet, so here is the code for " : "Sent to "}
              <span className="font-semibold text-[#1f1d2b]">{email.trim()}</span>
            </p>
            {testCode && (
              <button onClick={() => (setBad(false), setCode(testCode), void verify(testCode))} className="mt-4 rounded-2xl bg-[#eeeefe] px-4 py-3 text-left">
                <span className="block text-[13px] text-[#6f6b80]">Your code. Tap to use it.</span>
                <span className="block text-[28px] font-bold tracking-[6px] text-[#1f1d2b]">{testCode}</span>
              </button>
            )}
            <div className="mt-7">
              <CodeBoxes
                value={code}
                bad={bad}
                disabled={busy || tries >= 5}
                onChange={(v) => {
                  setBad(false);
                  setCode(v);
                  if (v.length === 6) void verify(v);
                }}
              />
              {bad && <p className="mt-3 text-[14px] text-[#e5484d]">{tries >= 5 ? "Too many tries. Ask for a new code." : "That code isn’t right. Check it and try again."}</p>}
            </div>
            <button disabled={wait > 0 || busy} onClick={send} className="mt-6 self-start text-[15px] font-semibold text-[#5b5cf0] disabled:text-[#a29eb0]">
              {wait > 0 ? `Send again in ${wait}s` : "Send again"}
            </button>
            <p className="mt-auto text-center text-[13px] text-[#a29eb0]">Codes last 10 minutes. Check Spam if it’s not there.</p>
          </Shell>
        )}

        {step === "name" && (
          <Shell onBack={backFromName}>
            <h1 className="mt-4 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">What’s your name?</h1>
            <p className="mt-2 text-[16px] text-[#6f6b80]">It’s what people see when you invite them.</p>
            <form
              className="mt-7 flex flex-1 flex-col"
              onSubmit={(e) => {
                e.preventDefault();
                void saveName();
              }}
            >
              <input
                autoFocus
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                aria-label="Your name"
                className="h-[56px] w-full rounded-2xl border-2 border-[#e7e4f0] bg-white px-4 text-[17px] outline-none focus:border-[#5b5cf0]"
              />
              <div className="flex-1" />
              <button type="submit" disabled={!name.trim() || busy} className={`${btn} bg-[#5b5cf0] text-white`}>
                Continue
              </button>
            </form>
          </Shell>
        )}

        {step === "ringing" && (
          <Shell>
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <Rings small />
              <h1 className="mt-6 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">Let Zora ring you</h1>
              <p className="mt-3 max-w-[300px] text-[16px] leading-[23px] text-[#6f6b80]">When a meeting starts, your phone rings like a call. Pick up and you’re in. No link to find.</p>
              <div className="mt-7 w-full space-y-2 text-left">
                <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#eeeefe] text-[#4546d6]"><Bell className="size-[18px]" /></span>
                  <span className="text-[15px]">Notifications, so it can ring</span>
                </div>
                <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#eeeefe] text-[#4546d6]"><Mic className="size-[18px]" /></span>
                  <span className="text-[15px]">Microphone, so you can talk when you pick up</span>
                </div>
              </div>
            </div>
            <button onClick={turnOnRinging} className={`${btn} bg-[#5b5cf0] text-white`}>
              Turn on ringing
            </button>
            <button
              onClick={() => {
                localStorage.setItem(RING_ASKED, "1");
                localStorage.setItem("zora:ringing", "off");
                goHome();
              }}
              className={`${btn} mt-2 text-[#5b5cf0]`}
            >
              Not now
            </button>
          </Shell>
        )}

        {step === "ring" && <FirstRing onDone={goHome} />}
      </motion.div>
    </AnimatePresence>
  );
}

/** Zora rings once, straight after ringing is on. Either answer lands on Meetings. */
function FirstRing({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  React.useEffect(() => {
    try {
      navigator.vibrate?.([400, 200, 400, 200, 400]);
    } catch {}
  }, []);
  return (
    <div className="flex min-h-dvh flex-col items-center bg-[#1f1d2b] px-6 pt-[18vh] pb-[max(env(safe-area-inset-bottom),40px)] text-white">
      <div className="relative grid size-28 place-items-center">
        {!reduce &&
          [0, 1].map((k) => (
            <motion.span key={k} className="absolute inset-0 rounded-full bg-[#5b5cf0]/40" animate={{ scale: [1, 1.8], opacity: [0.6, 0] }} transition={{ duration: 1.6, repeat: Infinity, delay: k * 0.8 }} />
          ))}
        <span className="relative grid size-28 place-items-center rounded-full bg-[#5b5cf0] text-[40px] font-bold">Z</span>
      </div>
      <p className="mt-8 text-[28px] font-bold">Zora</p>
      <p className="mt-2 text-[17px] text-white/70">This is how a meeting rings you</p>
      <div className="mt-auto flex w-full max-w-[300px] justify-between">
        <button onClick={onDone} className="flex flex-col items-center gap-2">
          <span className="pressable grid size-[72px] place-items-center rounded-full bg-[#e5484d]"><PhoneOff className="size-8" /></span>
          <span className="text-[14px] text-white/80">Decline</span>
        </button>
        <button
          onClick={() => {
            toast.success("You’re all set", { description: "Meetings will ring you like this." });
            onDone();
          }}
          className="flex flex-col items-center gap-2"
        >
          <span className="pressable grid size-[72px] place-items-center rounded-full bg-[#22a06b]"><Phone className="size-8" /></span>
          <span className="text-[14px] text-white/80">Pick up</span>
        </button>
      </div>
    </div>
  );
}
