"use client";
import * as React from "react";
import { describeForAI, useZora } from "@/lib/zora";
import { AnimatePresence, motion } from "framer-motion";
import { Mic, MicOff, Send, Volume2, VolumeX, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useBookings, useSession } from "@/lib/data";
import { startInstantMeeting } from "@/lib/meetings";
import { useApp } from "@/components/providers";
import { cn } from "@/lib/utils";

const OFFER_KEY = "hf-voice-offered"; // date the card was last shown
const OFF_KEY = "hf-voice-off"; // "1" = never offer (Settings switch)
const MUTE_KEY = "hf-voice-muted";

const ls = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};

// Off unless someone turns it on in Settings: the daily pop-up card no longer appears by itself.
export function voiceOfferEnabled() {
  return ls.get(OFF_KEY) === "0";
}
export function setVoiceOfferEnabled(on: boolean) {
  ls.set(OFF_KEY, on ? "0" : "1");
}

type Rec = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
function getRecognition(): Rec | null {
  const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  const C = W.SpeechRecognition ?? W.webkitSpeechRecognition;
  return C ? new C() : null;
}

function pickVoice() {
  const vs = window.speechSynthesis?.getVoices() ?? [];
  return vs.find((v) => /en-NG/i.test(v.lang)) ?? vs.find((v) => /en-GB/i.test(v.lang) && /female|samantha|serena|google/i.test(v.name)) ?? vs.find((v) => /^en/i.test(v.lang)) ?? null;
}

const chips = [
  { label: "What’s today?", q: "What do I have today?" },
  { label: "Open my bookings", q: "Open my bookings" },
  { label: "Start a meeting", q: "Start an instant meeting now" },
  { label: "Write a reminder", q: "Write a short friendly reminder I can send to someone about our meeting." },
  { label: "Share my link", q: "Share my meeting link" },
];

const pages: [RegExp, string][] = [
  [/new meeting|create a meeting|set up a meeting/i, "/meet/new"], [/ask .* to meet|request a meeting/i, "/meet/ask"], [/new group|make a group/i, "/groups/new"],
  [/item|to.?do|task|owe/i, "/items"], [/people|contact/i, "/people"], [/group/i, "/groups"],
  [/booking link|event|link type|service/i, "/event-types"], [/booking/i, "/bookings"], [/availab|hours|schedule/i, "/availability"],
  [/attendance|who came|present/i, "/attendance"], [/message|announce|broadcast/i, "/messages"], [/setting|profile|photo/i, "/settings"], [/notification|alert/i, "/notifications"], [/meeting|call|home|dashboard/i, "/dashboard"],
];
function guess(q: string): string {
  if (/start|begin|launch/i.test(q) && /meeting|call|room/i.test(q)) return "start_meeting";
  if (/share|send/i.test(q) && /link/i.test(q)) return "share_link";
  if (/dark mode|night mode/i.test(q)) return "dark_mode";
  if (/light mode|day mode/i.test(q)) return "light_mode";
  if (/open|go to|show|take me|navigate/i.test(q)) for (const [re, p] of pages) if (re.test(q)) return "go:" + p;
  return "none";
}

type Phase = "offer" | "speaking" | "listening" | "thinking" | "idle";

/** Slides up on the dashboard (at most once a day) offering voice help; if accepted it greets by name, talks and listens. */
export function VoiceAssistant() {
  const { profile, user } = useSession();
  const zora = useZora();
  const router = useRouter();
  const { theme, toggleTheme } = useApp();
  const { rows } = useBookings();
  const [open, setOpen] = React.useState(false);
  const [phase, setPhase] = React.useState<Phase>("offer");
  const [said, setSaid] = React.useState("");
  const [heard, setHeard] = React.useState("");
  const [typed, setTyped] = React.useState("");
  const [muted, setMuted] = React.useState(false);
  const [canListen, setCanListen] = React.useState(false);
  const recRef = React.useRef<Rec | null>(null);
  const handsFree = React.useRef(false); // keep listening after each answer until they stop or close
  const silence = React.useRef(0);
  const [hint, setHint] = React.useState("");
  const first = (profile?.full_name || "").trim().split(/\s+/)[0] || "there";

  const today = React.useMemo(() => {
    const d = new Date().toDateString();
    return rows.filter((b) => new Date(b.start).toDateString() === d && b.status !== "cancelled");
  }, [rows]);

  React.useEffect(() => {
    if (!user) return;
    setMuted(ls.get(MUTE_KEY) === "1");
    setCanListen(!!getRecognition());
    window.speechSynthesis?.getVoices();
    const day = new Date().toDateString();
    if (!voiceOfferEnabled() || ls.get(OFFER_KEY) === day) return;
    const t = setTimeout(() => {
      ls.set(OFFER_KEY, day);
      setOpen(true);
    }, 1800);
    return () => clearTimeout(t);
  }, [user]);

  React.useEffect(() => () => stopAll(), []);

  function stopAll() {
    window.speechSynthesis?.cancel();
    recRef.current?.abort();
  }

  function speak(text: string, then?: () => void) {
    setSaid(text);
    const synth = window.speechSynthesis;
    if (muted || !synth) {
      setPhase("idle");
      then?.();
      return;
    }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/https?:\/\/\S+/g, "the link"));
    const v = pickVoice();
    if (v) u.voice = v;
    u.rate = 1;
    u.onerror = () => setPhase("idle");
    setPhase("speaking");
    synth.speak(u);
    // Some browsers never fire onend; don't leave the card stuck on "Speaking…".
    const guard = setTimeout(() => {
      if (synth.speaking) synth.cancel();
      setPhase((p) => (p === "speaking" ? "idle" : p));
      then?.();
    }, 1500 + text.split(/\s+/).length * 450);
    u.onend = () => {
      clearTimeout(guard);
      setPhase("idle");
      then?.();
    };
  }

  function listen() {
    const rec = getRecognition();
    if (!rec) return;
    window.speechSynthesis?.cancel();
    recRef.current?.abort();
    recRef.current = rec;
    rec.lang = "en-NG";
    rec.interimResults = true;
    rec.continuous = false;
    let final = "";
    setHeard("");
    setHint("");
    setPhase("listening");
    rec.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) {
        text += e.results[i][0].transcript;
        if (e.results[i].isFinal) final = text;
      }
      setHeard(text);
    };
    rec.onerror = (e) => {
      handsFree.current = false;
      setPhase("idle");
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setHint("Allow the microphone in your browser so we can talk. You can type meanwhile.");
      else if (e.error !== "aborted" && e.error !== "no-speech") setHint("I couldn’t hear you. Tap the mic to try again.");
    };
    rec.onend = () => {
      if (final.trim()) {
        silence.current = 0;
        ask(final.trim());
      } else if (handsFree.current && silence.current < 2) {
        silence.current++;
        listen(); // quiet for a moment: keep listening
      } else {
        handsFree.current = false;
        setPhase((p) => (p === "listening" ? "idle" : p));
        setHint("Tap the mic when you want to talk again.");
      }
    };
    try {
      rec.start();
    } catch {
      setPhase("idle");
    }
  }

  async function ask(q: string) {
    setHeard(q);
    setPhase("thinking");
    const context = `The user's first name is ${first}. Their booking link is zora.app/book/${profile?.username ?? "their-link"}.\n${describeForAI(zora)}`;
    let text: string;
    try {
      const res = await fetch("/api/ai/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q, context, voice: true }) });
      const body = await res.json();
      if (res.ok) void act(body.action as string | undefined, q);
      text = res.ok ? body.answer : res.status === 503 ? "My AI brain isn’t switched on yet. Ask whoever runs Zora to add the AI key." : body?.error?.message ?? "Something went wrong. Try again.";
    } catch {
      text = "I couldn’t reach Zora. Check your connection and try again.";
    }
    speak(text, () => handsFree.current && canListen && listen());
  }

  // Does what the AI decided: open a page, start a meeting, share, switch theme. Client-side keyword fallback for free models that forget the action.
  async function act(action: string | undefined, q: string) {
    const a = action && action !== "none" ? action : guess(q);
    if (!a || a === "none") return;
    if (a.startsWith("go:")) return router.push(a.slice(3));
    if (a === "start_meeting") {
      if (!user) return;
      try {
        const room = await startInstantMeeting(user.id, "Instant meeting");
        router.push(`/room/${room}`);
      } catch (e) {
        toast.error("Couldn’t start the room", { description: (e as Error).message });
      }
      return;
    }
    if (a === "share_link") {
      const url = `${location.origin}/book/${profile?.username ?? ""}`;
      try {
        if (navigator.share) await navigator.share({ title: "Book a time with me", url });
        else {
          await navigator.clipboard.writeText(url);
          toast.success("Link copied");
        }
      } catch {}
      return;
    }
    if (a === "dark_mode" && theme !== "dark") toggleTheme();
    if (a === "light_mode" && theme !== "light") toggleTheme();
  }

  function accept() {
    const plan = today.length === 0 ? "Your day is free so far." : today.length === 1 ? `You have one meeting today: ${today[0].event} with ${today[0].name}.` : `You have ${today.length} meetings today.`;
    handsFree.current = canListen;
    silence.current = 0;
    speak(`Hi ${first}! ${plan} What should I help you with?`, () => handsFree.current && listen());
  }

  function close() {
    handsFree.current = false;
    stopAll();
    setOpen(false);
  }

  function toggleMute() {
    const m = !muted;
    setMuted(m);
    ls.set(MUTE_KEY, m ? "1" : "0");
    if (m) window.speechSynthesis?.cancel();
  }

  const wa = said && /reminder/i.test(heard) ? `https://wa.me/?text=${encodeURIComponent(said.replace(/^.*?:\s*/, ""))}` : null;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="card"
            role="dialog"
            aria-label="Voice assistant"
            initial={{ y: 120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 120, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-[61] mx-auto flex max-w-md flex-col gap-3 rounded-[1.6rem] bg-[#1f1d2b] p-4 text-[#f5f3fa] shadow-2xl lg:right-6 lg:bottom-24 lg:left-auto lg:mx-0 lg:w-[400px]"
          >
            <div className="flex items-start gap-3">
              <Orb phase={phase} />
              <div className="min-w-0 flex-1">
                {phase === "offer" ? (
                  <>
                    <p className="text-[16px] font-bold">Hi {first} 👋</p>
                    <p className="text-[13.5px] text-[#f5f3fa]/75">Want your assistant to help you today?</p>
                  </>
                ) : (
                  <>
                    <p className="text-[12px] font-bold text-[#f5f3fa]/60">{phase === "speaking" ? "Speaking…" : phase === "listening" ? "Listening…" : phase === "thinking" ? "Thinking…" : "Your assistant"}</p>
                    <AnimatePresence mode="wait">
                      <motion.p key={phase === "listening" || phase === "thinking" ? "h" + heard : "s" + said} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="text-[15px] leading-snug font-semibold">
                        {phase === "listening" ? heard || "Go ahead, I’m listening…" : phase === "thinking" ? `“${heard}”` : said}
                      </motion.p>
                    </AnimatePresence>
                  </>
                )}
              </div>
              <div className="flex gap-1">
                {phase !== "offer" && (
                  <button onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"} className="grid size-8 place-items-center rounded-full bg-white/10">
                    {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                  </button>
                )}
                <button onClick={close} aria-label="Close" className="grid size-8 place-items-center rounded-full bg-white/10">
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {phase === "offer" ? (
              <div className="flex gap-2">
                <button onClick={close} className="flex-1 rounded-full bg-white/10 py-3 text-sm font-bold">Not now</button>
                <motion.button whileTap={{ scale: 0.96 }} onClick={accept} className="flex-1 rounded-full bg-[#5b5cf0] py-3 text-sm font-bold text-white">Yes, talk to me</motion.button>
              </div>
            ) : (
              <>
                {hint && phase === "idle" && <p className="-mt-1 text-[12.5px] text-[#f5f3fa]/60">{hint}</p>}
                {phase === "idle" && (
                  <div className="flex flex-wrap gap-1.5">
                    {chips.map((c) => (
                      <button key={c.label} onClick={() => { handsFree.current = canListen; ask(c.q); }} className="rounded-full border border-[#f5f3fa]/25 px-3 py-1.5 text-[12.5px] font-bold">
                        {c.label}
                      </button>
                    ))}
                    {wa && (
                      <a href={wa} target="_blank" rel="noreferrer" className="rounded-full bg-[#36704f] px-3 py-1.5 text-[12.5px] font-bold text-[#1f1d2b]">Send on WhatsApp</a>
                    )}
                  </div>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (typed.trim()) ask(typed.trim());
                    setTyped("");
                  }}
                  className="flex items-center gap-2"
                >
                  <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={canListen ? "Or type here…" : "Type what you need…"} className="h-11 min-w-0 flex-1 rounded-full bg-white/10 px-4 text-sm outline-none placeholder:text-[#f5f3fa]/45" />
                  {typed.trim() || !canListen ? (
                    <button type="submit" aria-label="Send" className="grid size-11 place-items-center rounded-full bg-[#5b5cf0] text-white"><Send className="size-4" /></button>
                  ) : (
                    <motion.button
                      type="button"
                      aria-label={phase === "listening" ? "Stop listening" : "Talk"}
                      onClick={() => {
                        if (phase === "listening") {
                          handsFree.current = false;
                          recRef.current?.stop();
                        } else {
                          handsFree.current = true;
                          silence.current = 0;
                          listen();
                        }
                      }}
                      animate={phase === "listening" ? { boxShadow: ["0 0 0 0 rgba(247,210,30,.5)", "0 0 0 10px rgba(247,210,30,0)"] } : {}}
                      transition={{ repeat: Infinity, duration: 1.2 }}
                      className="grid size-11 place-items-center rounded-full bg-[#5b5cf0] text-white"
                    >
                      {phase === "listening" ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                    </motion.button>
                  )}
                </form>
              </>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function Orb({ phase }: { phase: Phase }) {
  const talking = phase === "speaking" || phase === "listening";
  const thinking = phase === "thinking";
  return (
    <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-[#1f1d2b]" aria-hidden>
      {/* The orb picture: its black background blends away on the dark card. */}
      <motion.img
        src="/images/orb.jpg"
        alt=""
        className="absolute size-[150%] max-w-none mix-blend-screen"
        style={{ filter: "grayscale(1) sepia(1) saturate(5) hue-rotate(6deg) brightness(1.08)" }}
        animate={talking ? { rotate: [0, 360], scale: [1, 1.18, 0.96, 1.12, 1] } : thinking ? { rotate: [0, 360], scale: 1 } : { rotate: [0, 360], scale: [1, 1.04, 1] }}
        transition={talking ? { rotate: { repeat: Infinity, duration: 6, ease: "linear" }, scale: { repeat: Infinity, duration: 1.1, ease: "easeInOut" } } : thinking ? { rotate: { repeat: Infinity, duration: 1.6, ease: "linear" } } : { rotate: { repeat: Infinity, duration: 18, ease: "linear" }, scale: { repeat: Infinity, duration: 3, ease: "easeInOut" } }}
      />
      {talking && (
        <motion.span className="absolute inset-0 rounded-full" style={{ boxShadow: "inset 0 0 0 2px rgba(247,210,30,.7)" }} animate={{ opacity: [0.2, 0.9, 0.2] }} transition={{ repeat: Infinity, duration: 1.1 }} />
      )}
    </span>
  );
}

/** Settings switch for the daily offer. */
export function VoiceOfferSwitch() {
  const [on, setOn] = React.useState(false);
  React.useEffect(() => setOn(voiceOfferEnabled()), []);
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border bg-card p-4 text-sm">
      <span>
        <b className="block text-[15px]">Offer voice help</b>
        <span className="text-muted-foreground">Your assistant asks once a day if it can help, then talks to you.</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => {
          setVoiceOfferEnabled(!on);
          setOn(!on);
        }}
        className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", on ? "bg-brand" : "bg-border")}
      >
        <span className={cn("absolute top-[3px] size-[18px] rounded-full transition-all", on ? "left-[19px] bg-accent" : "left-[3px] bg-white")} />
      </button>
    </label>
  );
}
