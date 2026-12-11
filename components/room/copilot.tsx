"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useDataChannel, useLocalParticipant, useRoomContext } from "@livekit/components-react";
import { RoomEvent, Track } from "livekit-client";
import { Check, Copy, Lock, Mic, Send, Volume2, VolumeX, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/**
 * Private in-call assistant.
 * - NotesRelay (mounted for everyone): when someone with the assistant open asks for notes, each computer turns
 *   its OWN speech into text (free, in the browser) and sends it only to that person. Nothing is recorded or stored.
 * - Copilot (opened by one person): shows who said what, suggestions, open questions, people and a summary,
 *   visible and audible only to them.
 */

export type Line = { id: string; t: number; who: string; me?: boolean; text: string };

const enc = new TextEncoder();
const dec = new TextDecoder();
type Rec = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
function newRec(): Rec | null {
  if (typeof window === "undefined") return null;
  const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  const C = W.SpeechRecognition ?? W.webkitSpeechRecognition;
  return C ? new C() : null;
}
// Phones can't safely run speech-to-text while the call is using the mic, so only computers share their speech for now.
export const canRelay = () => typeof navigator !== "undefined" && !/android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) && !!newRec();

/* ---------- Notes on phones (and any browser without built-in speech recognition) ----------
 * The device records its own microphone in short pieces and the server turns each into text (Groq Whisper).
 * Only used when the site has a Groq key; otherwise phones simply don't contribute notes.
 */
let sttAsked: Promise<boolean> | null = null;
export function serverStt(): Promise<boolean> {
  sttAsked ??= fetch("/api/ai/transcribe")
    .then((r) => r.json())
    .then((j: { on?: boolean }) => !!j.on)
    .catch(() => ((sttAsked = null), false));
  return sttAsked;
}
/** Can this device contribute notes at all: by itself (computer) or through the server (phone)? */
export const canTakeNotes = async () => canRelay() || ((await serverStt()) && typeof MediaRecorder !== "undefined");

const PIECE_MS = 20000;
// Whisper invents these when it hears near-silence.
const NOISE = /^(thanks?( you)?( for watching| so much)?|you|bye|okay|ok|\.+|subtitles? by.*|\[.*\]|\(.*\))[.!]?$/i;

/** Record `track` in pieces while running; calls onText with each piece's words. Returns a stop function. */
export function transcribeTrack(track: MediaStreamTrack, onText: (text: string) => void) {
  let stopped = false;
  let rec: MediaRecorder | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
  // Listen to the level so silent pieces are never uploaded (saves data, and Whisper makes things up on silence).
  let ctx: AudioContext | null = null;
  let peak = 0;
  let meter: ReturnType<typeof setInterval> | undefined;
  try {
    ctx = new AudioContext();
    const an = ctx.createAnalyser();
    an.fftSize = 512;
    ctx.createMediaStreamSource(new MediaStream([track])).connect(an);
    const buf = new Uint8Array(an.fftSize);
    meter = setInterval(() => {
      an.getByteTimeDomainData(buf);
      let m = 0;
      for (const v of buf) m = Math.max(m, Math.abs(v - 128));
      peak = Math.max(peak, m);
    }, 120);
  } catch {}

  const piece = () => {
    if (stopped || track.readyState !== "live") return;
    const chunks: Blob[] = [];
    peak = 0;
    try {
      rec = new MediaRecorder(new MediaStream([track]), { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 24000 });
    } catch {
      return;
    }
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const loud = ctx ? peak > 10 : true; // someone actually spoke
      if (loud && chunks.length) {
        const body = new FormData();
        body.append("audio", new Blob(chunks, { type: rec?.mimeType || mime || "audio/webm" }));
        body.append("lang", (navigator.language || "en").slice(0, 2));
        fetch("/api/ai/transcribe", { method: "POST", body })
          .then((r) => (r.ok ? r.json() : null))
          .then((j: { text?: string } | null) => {
            const text = j?.text?.trim() ?? "";
            if (text.length > 1 && !NOISE.test(text)) onText(text);
          })
          .catch(() => {});
      }
      piece(); // straight on to the next piece, so nothing said is missed
    };
    rec.start();
    timer = setTimeout(() => rec?.state === "recording" && rec.stop(), PIECE_MS);
  };
  piece();
  return () => {
    stopped = true;
    clearTimeout(timer);
    clearInterval(meter);
    try {
      if (rec?.state === "recording") rec.stop(); // the last few words still get sent
    } catch {}
    ctx?.close().catch(() => {});
  };
}

/** Runs for every participant. Sends my words only to people who asked for notes in the last minute. */
export function NotesRelay() {
  const { localParticipant, isMicrophoneEnabled } = useLocalParticipant();
  const requesters = React.useRef(new Map<string, number>());
  const [active, setActive] = React.useState(false);
  const told = React.useRef(false);
  const { send } = useDataChannel("notes", () => {});
  useDataChannel("notes-req", (msg) => {
    const from = msg.from?.identity;
    if (!from || from === localParticipant.identity) return;
    requesters.current.set(from, Date.now());
    setActive(true);
    if (!told.current) {
      told.current = true;
      toast("Zora is taking notes", { description: `${msg.from?.name || "Someone"} has notes on for this call, so the recap can be written afterwards.`, id: "notes-on" });
    }
  });
  // My own assistant wants my words too.
  React.useEffect(() => {
    const on = (e: Event) => {
      requesters.current.set("__me", (e as CustomEvent<boolean>).detail ? Date.now() + 1e12 : 0);
      setActive([...requesters.current.values()].some((v) => v > Date.now() - 60e3));
    };
    window.addEventListener("hf-notes-self", on);
    return () => window.removeEventListener("hf-notes-self", on);
  }, []);
  // Drop people who stopped asking.
  React.useEffect(() => {
    const i = setInterval(() => setActive([...requesters.current.values()].some((v) => v > Date.now() - 60e3)), 15e3);
    return () => clearInterval(i);
  }, []);

  const name = localParticipant.name || localParticipant.identity;
  /** Hand one thing I said to whoever is keeping notes (other people's assistants, and my own). */
  const emit = React.useCallback(
    (text: string) => {
      const now = Date.now();
      const line: Line = { id: `${localParticipant.identity}-${now}-${Math.round(Math.random() * 1e4)}`, t: now, who: name, text };
      const to = [...requesters.current.entries()].filter(([k, v]) => k !== "__me" && v > now - 60e3).map(([k]) => k);
      if (to.length) send(enc.encode(JSON.stringify(line)), { reliable: true, destinationIdentities: to }).catch(() => {});
      if ((requesters.current.get("__me") ?? 0) > now) window.dispatchEvent(new CustomEvent("hf-notes-own", { detail: { ...line, me: true } }));
    },
    [localParticipant.identity, name, send]
  );
  // Phones, and browsers without speech recognition: the server writes down what this microphone hears.
  React.useEffect(() => {
    if (!active || !isMicrophoneEnabled || canRelay() || typeof MediaRecorder === "undefined") return;
    let stop: (() => void) | null = null;
    let gone = false;
    serverStt().then((on) => {
      const track = localParticipant.getTrackPublication(Track.Source.Microphone)?.track?.mediaStreamTrack;
      if (!on || gone || !track) return;
      stop = transcribeTrack(track, emit);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [active, isMicrophoneEnabled, localParticipant, emit]);
  React.useEffect(() => {
    if (!active || !isMicrophoneEnabled || !canRelay()) return;
    let stopped = false;
    let rec: Rec | null = null;
    const start = () => {
      rec = newRec();
      if (!rec) return;
      rec.lang = navigator.language || "en-NG";
      rec.continuous = true;
      rec.interimResults = false;
      rec.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (!e.results[i].isFinal) continue;
          const text = e.results[i][0].transcript.trim();
          if (!text) continue;
          const line: Line = { id: `${localParticipant.identity}-${Date.now()}-${i}`, t: Date.now(), who: name, text };
          const now = Date.now();
          const to = [...requesters.current.entries()].filter(([k, v]) => k !== "__me" && v > now - 60e3).map(([k]) => k);
          if (to.length) send(enc.encode(JSON.stringify(line)), { reliable: true, destinationIdentities: to }).catch(() => {});
          if ((requesters.current.get("__me") ?? 0) > now) window.dispatchEvent(new CustomEvent("hf-notes-own", { detail: { ...line, me: true } }));
        }
      };
      rec.onerror = (e) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") stopped = true;
      };
      rec.onend = () => {
        if (!stopped) setTimeout(() => !stopped && start(), 300);
      };
      try {
        rec.start();
      } catch {}
    };
    start();
    return () => {
      stopped = true;
      rec?.abort();
    };
  }, [active, isMicrophoneEnabled, name, localParticipant.identity, send]);
  return null;
}

const isQuestion = (s: string) => /\?\s*$/.test(s) || /^(what|how|why|when|where|who|which|can|could|would|will|do|does|did|is|are|should|have|has)\b/i.test(s.trim());

type Sug = { id: string; suggestion: string; heads_up: string; trigger?: string; mention?: boolean };
type Tab = "live" | "questions" | "people" | "notes";

async function ai(payload: Record<string, unknown>) {
  const res = await fetch("/api/ai/copilot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j?.error?.message ?? "The assistant couldn’t answer. Try again.");
  return j;
}

/** `auto`: keep notes for the whole call even while this sheet is closed, so the recap can be written afterwards. */
export function Copilot({ open, onClose, roomName, sharing, auto = false, onCount }: { open: boolean; onClose: () => void; roomName: string; sharing: boolean; auto?: boolean; /** how many lines of notes have been taken so far */ onCount?: (n: number) => void }) {
  const listening = open || auto;
  const room = useRoomContext();
  const { localParticipant } = useLocalParticipant();
  const me = localParticipant.name || "You";
  const first = me.split(/\s+/)[0];
  const [lines, setLines] = React.useState<Line[]>([]);
  const [tab, setTab] = React.useState<Tab>("live");
  const [mode, setMode] = React.useState<"meeting" | "interview">("meeting");
  const [sug, setSug] = React.useState<Sug | null>(null);
  const [thinking, setThinking] = React.useState(false);
  const [answered, setAnswered] = React.useState<Set<string>>(new Set());
  const [people, setPeople] = React.useState<{ name: string; line: string }[] | null>(null);
  const [notes, setNotes] = React.useState<{ kind: "summary" | "catchup" | "ask"; text: string; q?: string } | null>(null);
  const [ask, setAsk] = React.useState("");
  const [voice, setVoice] = React.useState(false);
  const [phone, setPhone] = React.useState(false);
  const [away, setAway] = React.useState<number | null>(null);
  const [blocked, setBlocked] = React.useState<string | null>(null);
  const linesRef = React.useRef<Line[]>([]);
  linesRef.current = lines;
  const lastSuggest = React.useRef(0);
  const sugTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  React.useEffect(() => {
    void canTakeNotes().then((ok) => setPhone(!ok));
  }, []);
  // Switching modes: help straight away with the next thing said.
  React.useEffect(() => {
    lastSuggest.current = 0;
    setSug(null);
  }, [mode]);

  const add = React.useCallback((l: Line) => {
    setLines((ls) => (ls.some((x) => x.id === l.id) ? ls : [...ls, l].slice(-400)));
  }, []);

  // Ask everyone's computer to send me their words while the panel is open (repeat for people who join later).
  const { send: request } = useDataChannel("notes-req", () => {});
  useDataChannel("notes", (msg) => {
    if (!listening) return;
    try {
      const l = JSON.parse(dec.decode(msg.payload)) as Line;
      add({ ...l, me: false, who: msg.from?.name || l.who });
    } catch {}
  });
  React.useEffect(() => {
    if (!listening) return;
    const ping = () => request(enc.encode("1"), { reliable: true }).catch(() => {});
    ping();
    const i = setInterval(ping, 20e3);
    window.dispatchEvent(new CustomEvent("hf-notes-self", { detail: true }));
    const own = (e: Event) => add((e as CustomEvent<Line>).detail);
    window.addEventListener("hf-notes-own", own);
    return () => {
      clearInterval(i);
      window.dispatchEvent(new CustomEvent("hf-notes-self", { detail: false }));
      window.removeEventListener("hf-notes-own", own);
    };
  }, [listening, request, add]);

  // Keep notes for this call on this device only (survives a reload, gone after a day).
  const key = `hf-copilot-${roomName}`;
  React.useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null") as { at: number; lines: Line[] } | null;
      if (saved && Date.now() - saved.at < 864e5) setLines(saved.lines);
    } catch {}
  }, [key]);
  React.useEffect(() => {
    onCount?.(lines.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines.length]);
  React.useEffect(() => {
    if (!lines.length) return;
    try {
      localStorage.setItem(key, JSON.stringify({ at: Date.now(), lines: lines.slice(-200) }));
    } catch {}
  }, [key, lines]);

  const transcript = React.useCallback((since = 0) => {
    const t = linesRef.current
      .filter((l) => l.t >= since)
      .map((l) => `${l.me ? `${me} (me)` : l.who}: ${l.text}`)
      .join("\n");
    return t.slice(-6000);
  }, [me]);

  const say = React.useCallback(
    (text: string) => {
      if (!voice || !text || !window.speechSynthesis) return;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
    },
    [voice]
  );

  // New line from someone else → maybe a suggestion.
  const lastLine = lines[lines.length - 1];
  React.useEffect(() => {
    if (!open || !lastLine || lastLine.me) return;
    const mention = new RegExp(`\\b${first.replace(/[^\w]/g, "")}\\b`, "i").test(lastLine.text) && first.length > 1;
    const q = isQuestion(lastLine.text);
    const due = mode === "interview" ? Date.now() - lastSuggest.current > 15e3 : mention || q;
    if (!due) return;
    clearTimeout(sugTimer.current);
    sugTimer.current = setTimeout(async () => {
      lastSuggest.current = Date.now();
      setThinking(true);
      try {
        const j = await ai({ task: "suggest", mode, me, transcript: transcript() });
        setBlocked(null);
        if (j.suggestion) {
          setSug({ id: lastLine.id, suggestion: j.suggestion, heads_up: j.heads_up ?? "", trigger: `${lastLine.who}: “${lastLine.text}”`, mention });
          say(j.suggestion);
        }
      } catch (e) {
        if (/log in/i.test((e as Error).message)) setBlocked((e as Error).message);
      }
      setThinking(false);
    }, 1200);
  }, [lastLine, open, mode, first, me, transcript, say]);

  // Catch-up after stepping away or a dropped connection.
  React.useEffect(() => {
    const vis = () => {
      if (document.hidden) setAway((a) => a ?? Date.now());
    };
    const recon = () => setAway((a) => a ?? Date.now() - 60e3);
    document.addEventListener("visibilitychange", vis);
    room.on(RoomEvent.Reconnecting, recon);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      room.off(RoomEvent.Reconnecting, recon);
    };
  }, [room]);
  const missed = away ? lines.filter((l) => l.t > away && !l.me).length : 0;
  const showCatchup = !!away && missed >= 3 && !document.hidden;

  async function run(task: "summary" | "catchup" | "ask", question?: string) {
    setThinking(true);
    setTab("notes");
    try {
      const j = await ai({ task, mode, me, transcript: transcript(task === "catchup" && away ? away - 30e3 : 0), question });
      setNotes({ kind: task, text: j.text, q: question });
      if (task !== "summary") say(j.text);
      if (task === "catchup") setAway(null);
    } catch (e) {
      toast.error("The assistant couldn’t answer", { description: (e as Error).message });
    }
    setThinking(false);
  }
  async function loadPeople() {
    setThinking(true);
    try {
      const j = await ai({ task: "people", mode, me, transcript: transcript() });
      setPeople(j.people ?? []);
    } catch (e) {
      toast.error("The assistant couldn’t answer", { description: (e as Error).message });
    }
    setThinking(false);
  }

  const questions = lines.filter((l) => !l.me && isQuestion(l.text)).slice(-20).reverse();
  const openQs = questions.filter((q) => !answered.has(q.id));
  const speakers = Object.entries(lines.reduce<Record<string, number>>((m, l) => ((m[l.me ? "You" : l.who] = (m[l.me ? "You" : l.who] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);

  // While sharing the whole screen the panel would be visible to everyone, so it hides; spoken tips still work.
  const visible = open && !sharing;
  React.useEffect(() => {
    if (open && sharing) toast("Your assistant is hidden while you share", { description: voice ? "Tips will come through your earphones." : "Turn on “Speak to me” to hear tips in your earphones." });
  }, [open, sharing, voice]);

  const listRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: tab === "live" ? el.scrollHeight : 0, behavior: "smooth" });
  }, [lines.length, tab]);

  // Speak a question instead of typing it (the Figma's mic button in the ask box).
  const [dictating, setDictating] = React.useState(false);
  function dictate() {
    const r = newRec();
    if (!r) return void toast("Voice isn’t available in this browser", { description: "Type your question instead." });
    r.lang = navigator.language || "en-NG";
    r.continuous = false;
    r.interimResults = true;
    r.onresult = (e) => setAsk(Array.from(e.results).map((x) => x[0].transcript).join(" "));
    r.onend = () => setDictating(false);
    r.onerror = () => setDictating(false);
    setDictating(true);
    try {
      r.start();
    } catch {
      setDictating(false);
    }
  }
  const chip = (on: boolean) => cn("h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors", on ? "bg-ink text-background" : "border border-line-strong bg-surface text-ink");
  const active = tab === "notes" ? notes?.kind ?? null : null;
  const Spark = () => (
    <svg viewBox="0 0 20 20" className="mt-0.5 size-5 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
      <path d="M10 2.5 11.8 8.2 17.5 10l-5.7 1.8L10 17.5l-1.8-5.7L2.5 10l5.7-1.8L10 2.5Z" />
    </svg>
  );

  // Figma 4.7 "Ask Zora (only you see it)": a light sheet over the call.
  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          key="copilot"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          transition={{ type: "spring", stiffness: 380, damping: 34 }}
          aria-label="Ask Zora, only you can see this"
          className="fixed inset-0 z-[60] flex flex-col gap-3 overflow-hidden bg-background px-5 pt-[max(env(safe-area-inset-top),14px)] pb-[max(env(safe-area-inset-bottom),14px)] text-foreground sm:inset-x-auto sm:right-0 sm:w-[420px] sm:shadow-[var(--shadow-pop)]"
        >
          <div className="flex items-center gap-2 text-[13px] text-ink-muted">
            <span className="flex-1 text-[22px] font-bold tracking-[-0.4px] text-foreground">Ask Zora</span>
            <button onClick={() => setMode((m) => (m === "meeting" ? "interview" : "meeting"))} title="Switch between meeting help and interviewer help" className="rounded-full bg-surface-sunk px-2.5 py-1 text-xs font-semibold text-ink-muted">
              {mode === "meeting" ? "Meeting" : "Interviewing"}
            </button>
            <button onClick={() => setVoice((v) => !v)} aria-label={voice ? "Stop speaking to me" : "Speak to me"} aria-pressed={voice} title={voice ? "Speaking tips in your earphones" : "Speak tips to me (use earphones)"} className={cn("grid size-8 place-items-center rounded-full", voice ? "bg-ink text-background" : "bg-surface-sunk text-ink")}>
              {voice ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
            </button>
            <button onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-full bg-surface-sunk text-ink"><X className="size-4" /></button>
          </div>

          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 scrollbar-none">
            <button onClick={() => run("catchup")} className={chip(active === "catchup")}>Catch me up</button>
            <button onClick={() => run("ask", mode === "interview" ? "What should I still ask before the interview ends?" : "What should I ask next? Give me two or three good questions.")} className={chip(active === "ask" && !!notes?.q?.startsWith("What should I"))}>What should I ask?</button>
            <button onClick={() => run("summary")} className={chip(active === "summary")}>Summary</button>
            <button onClick={() => setTab("live")} className={chip(tab === "live")}>Live words</button>
            <button onClick={() => setTab("questions")} className={chip(tab === "questions")}>Questions{openQs.length ? ` · ${openQs.length}` : ""}</button>
            <button onClick={() => (setTab("people"), !people && loadPeople())} className={chip(tab === "people")}>People</button>
          </div>

          {blocked && <p className="rounded-lg bg-accent-soft px-4 py-3 text-sm text-accent-text">{blocked} Sign in to Zora, then rejoin the call.</p>}
          {showCatchup && (
            <button onClick={() => run("catchup")} className="rounded-lg bg-accent-soft px-4 py-3 text-left text-sm font-semibold text-accent-text">
              You were away. {missed} things were said. <u>Catch me up</u>
            </button>
          )}

          {!notes && lines.length > 0 && (
            <div className="space-y-2">
              {["What did I miss?", "What has been decided so far?", "Which topics haven’t come up yet?"].map((q) => (
                <button key={q} onClick={() => (q === "What did I miss?" ? run("catchup") : run("ask", q))} className="block w-full rounded-2xl bg-[#eeeefe] px-4 py-3 text-left text-[15px] font-medium text-[#4546d6]">{q}</button>
              ))}
            </div>
          )}
          {lines.length === 0 && !notes && <p className="rounded-2xl bg-surface px-4 py-3 text-[14px] text-ink-muted">Nothing has been said yet. Answers come only from what’s said in this meeting, once notes are on.</p>}
          <div ref={listRef} className="flex min-h-[120px] flex-1 flex-col gap-2 overflow-y-auto">
            {tab === "live" && (
              <>
                {sug && (
                  <motion.div key={sug.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-2">
                    {sug.trigger && (
                      <div className={cn("rounded-lg px-4 py-3 text-sm leading-snug", sug.mention ? "bg-accent-soft text-accent-text" : "bg-surface-sunk text-ink-muted")}>
                        {sug.mention && <span className="mb-0.5 block text-xs font-semibold">You were mentioned</span>}
                        {sug.trigger}
                      </div>
                    )}
                    <div className="flex gap-3 rounded-lg bg-surface p-4 text-[15px] leading-snug">
                      <Spark />
                      <span><span className="mb-0.5 block text-xs font-semibold text-ink-muted">{mode === "interview" ? "Ask next" : "Suggested answer"}</span>{sug.suggestion}</span>
                    </div>
                    {sug.heads_up && <div className="rounded-lg bg-surface p-4 text-sm leading-snug"><span className="mb-0.5 block text-xs font-semibold text-ink-muted">Heads up</span>{sug.heads_up}</div>}
                  </motion.div>
                )}
                {lines.length === 0 ? (
                  <p className="rounded-lg bg-surface p-4 text-sm leading-relaxed text-ink-muted">
                    Listening… When people speak, their words show here and I’ll suggest answers{mode === "interview" ? " and follow-up questions" : ""}.
                    {phone && " Your own words aren’t captured on this device; people on computers are."}
                  </p>
                ) : (
                  lines.slice(-40).map((l) => (
                    <div key={l.id} className="flex gap-2.5 text-sm leading-snug text-ink-muted">
                      <span className="mt-px grid size-6 shrink-0 place-items-center rounded-full bg-[#8a8496] text-[9px] font-semibold text-white">{(l.me ? "You" : l.who).slice(0, 2).toUpperCase()}</span>
                      <span><b className="font-semibold text-ink">{l.me ? "You" : l.who}:</b> {l.text}</span>
                    </div>
                  ))
                )}
              </>
            )}

            {tab === "questions" &&
              (questions.length === 0 ? (
                <p className="rounded-lg bg-surface p-4 text-sm text-ink-muted">No questions yet. Questions people ask out loud show here until someone answers them.</p>
              ) : (
                questions.map((q) => {
                  const done = answered.has(q.id);
                  return (
                    <div key={q.id} className={cn("flex items-start gap-3 rounded-lg bg-surface p-4 text-sm leading-snug", done && "opacity-50")}>
                      <button onClick={() => setAnswered((s) => { const n = new Set(s); if (done) n.delete(q.id); else n.add(q.id); return n; })} aria-label={done ? "Mark as open" : "Mark as answered"} className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full", done ? "bg-ink text-background" : "border-2 border-line-strong")}>
                        {done && <Check className="size-3.5" strokeWidth={3} />}
                      </button>
                      <span><span className="text-[15px] text-ink">{q.text}</span><br /><span className="text-[13px] text-ink-muted">{q.who} · {Math.max(1, Math.round((Date.now() - q.t) / 60e3))} min ago</span></span>
                    </div>
                  );
                })
              ))}

            {tab === "people" && (
              <>
                {(people ?? []).map((p) => (
                  <div key={p.name} className="rounded-lg bg-surface p-4 text-sm leading-snug"><b className="font-semibold">{p.name}</b><br /><span className="text-ink-muted">{p.line}</span></div>
                ))}
                {people && people.length === 0 && <p className="rounded-lg bg-surface p-4 text-sm text-ink-muted">Nobody else has said much yet.</p>}
                <p className="px-1 text-[13px] text-ink-muted">{speakers.map(([n, c]) => `${n} ${c}`).join(" · ") || "No one has spoken yet."}</p>
                <button onClick={loadPeople} className="self-start rounded-full border border-line-strong px-4 py-2 text-sm">Refresh</button>
              </>
            )}

            {tab === "notes" &&
              (notes ? (
                <motion.div key={notes.text} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-lg bg-surface p-4">
                  <div className="flex gap-3">
                    <Spark />
                    <div className="min-w-0 flex-1 text-[15px] leading-snug whitespace-pre-wrap">
                      {notes.q && !notes.q.startsWith("What should I") && <p className="mb-1 font-semibold">{notes.q}</p>}
                      {notes.text}
                    </div>
                  </div>
                  <button onClick={() => navigator.clipboard.writeText(notes.text).then(() => toast.success("Copied"))} className="mt-3 ml-8 flex items-center gap-1.5 text-[13px] font-semibold text-accent-text">
                    <Copy className="size-3.5" /> Copy
                  </button>
                </motion.div>
              ) : (
                <p className="rounded-lg bg-surface p-4 text-sm text-ink-muted">Tap a chip above, or ask anything about this call. Notes stay on this device.</p>
              ))}
            {thinking && (
              <p className="flex items-center gap-2 px-1 text-[13px] text-ink-muted">
                <span className="flex gap-1">{[0, 1, 2].map((i) => <motion.span key={i} className="size-1.5 rounded-full bg-brand" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: i * 0.18 }} />)}</span>
                Thinking…
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!ask.trim()) return;
              run("ask", ask.trim());
              setAsk("");
            }}
            className="flex h-14 items-center gap-2 rounded-full bg-surface pr-2 pl-4"
          >
            <Lock className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
            <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder={dictating ? "Listening…" : "Ask privately. Only you see this."} aria-label="Ask about this call" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-muted" />
            {ask.trim() ? (
              <button type="submit" aria-label="Ask" className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-background"><Send className="size-4" /></button>
            ) : (
              <button type="button" onClick={dictate} aria-label="Speak your question" aria-pressed={dictating} className={cn("grid size-10 shrink-0 place-items-center rounded-full bg-ink text-background", dictating && "animate-pulse bg-brand")}><Mic className="size-4" /></button>
            )}
          </form>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
