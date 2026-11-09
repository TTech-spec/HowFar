"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useDataChannel, useLocalParticipant, useRoomContext } from "@livekit/components-react";
import { RoomEvent } from "livekit-client";
import { Check, Copy, Lock, Send, Volume2, VolumeX, X } from "lucide-react";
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

/** Runs for every participant. Sends my words only to people who asked for notes in the last minute. */
export function NotesRelay() {
  const { localParticipant, isMicrophoneEnabled } = useLocalParticipant();
  const requesters = React.useRef(new Map<string, number>());
  const [active, setActive] = React.useState(false);
  const { send } = useDataChannel("notes", () => {});
  useDataChannel("notes-req", (msg) => {
    const from = msg.from?.identity;
    if (!from || from === localParticipant.identity) return;
    requesters.current.set(from, Date.now());
    setActive(true);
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

export function Copilot({ open, onClose, roomName, sharing }: { open: boolean; onClose: () => void; roomName: string; sharing: boolean }) {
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

  React.useEffect(() => setPhone(!canRelay()), []);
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
    if (!open) return;
    try {
      const l = JSON.parse(dec.decode(msg.payload)) as Line;
      add({ ...l, me: false, who: msg.from?.name || l.who });
    } catch {}
  });
  React.useEffect(() => {
    if (!open) return;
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
  }, [open, request, add]);

  // Keep notes for this call on this device only (survives a reload, gone after a day).
  const key = `hf-copilot-${roomName}`;
  React.useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null") as { at: number; lines: Line[] } | null;
      if (saved && Date.now() - saved.at < 864e5) setLines(saved.lines);
    } catch {}
  }, [key]);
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

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          key="copilot"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ type: "spring", stiffness: 380, damping: 34 }}
          aria-label="Your private assistant"
          className="absolute inset-x-2 bottom-[84px] z-30 flex max-h-[62%] flex-col gap-2.5 overflow-hidden rounded-[1.4rem] border-[1.5px] border-[#f7d21e]/35 bg-[#1c1b17] p-3 text-[#fdf6e7] shadow-2xl sm:inset-x-auto sm:top-3 sm:right-3 sm:bottom-[84px] sm:max-h-none sm:w-[340px]"
        >
          <div className="flex items-center gap-2">
            <span className="relative size-8 shrink-0 overflow-hidden rounded-full bg-[#1c1b17]">
              <motion.img src="/images/orb.jpg" alt="" className="absolute max-w-none object-cover mix-blend-screen" style={{ inset: "-25%", width: "150%", height: "150%", filter: "grayscale(1) sepia(1) saturate(5) hue-rotate(6deg) brightness(1.08)" }} animate={{ rotate: thinking ? 360 : 0 }} transition={thinking ? { repeat: Infinity, duration: 1.4, ease: "linear" } : {}} />
            </span>
            <b className="text-sm">Your assistant</b>
            <span className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10.5px] font-extrabold text-[#fdf6e7]/80"><Lock className="size-3" /> Only you</span>
            <button onClick={() => setVoice((v) => !v)} aria-label={voice ? "Stop speaking to me" : "Speak to me"} title={voice ? "Speaking tips in your earphones" : "Speak tips to me (use earphones)"} className={cn("ml-auto grid size-7 place-items-center rounded-full", voice ? "bg-[#f7d21e] text-[#1c1b17]" : "bg-white/10")}>
              {voice ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
            </button>
            <button onClick={onClose} aria-label="Close assistant" className="grid size-7 place-items-center rounded-full bg-white/10"><X className="size-3.5" /></button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex flex-1 rounded-full bg-white/[0.07] p-[3px] text-[11.5px] font-extrabold">
              {(["live", "questions", "people", "notes"] as Tab[]).map((t) => (
                <button key={t} onClick={() => (setTab(t), t === "people" && !people && loadPeople())} className={cn("flex-1 rounded-full px-1 py-1 capitalize", tab === t ? "bg-[#fdf6e7] text-[#1c1b17]" : "text-[#fdf6e7]/65")}>
                  {t}
                  {t === "questions" && openQs.length > 0 && ` ${openQs.length}`}
                </button>
              ))}
            </div>
            <button onClick={() => setMode((m) => (m === "meeting" ? "interview" : "meeting"))} title="Switch between meeting help and interviewer help" className="shrink-0 rounded-full border-[1.5px] border-[#fdf6e7]/25 px-2 py-1 text-[11px] font-extrabold">
              {mode === "meeting" ? "Meeting" : "Interviewing"}
            </button>
          </div>

          {blocked && <p className="rounded-2xl bg-white/[0.08] px-3 py-2 text-[12.5px] text-[#fdf6e7]/80">{blocked} Sign in to HowFar, then rejoin the call.</p>}
          {showCatchup && (
            <button onClick={() => run("catchup")} className="rounded-2xl bg-[#f7d21e] px-3 py-2 text-left text-[13px] font-bold text-[#1c1b17]">
              You were away. {missed} things were said. <u>Catch me up</u>
            </button>
          )}

          <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
            {tab === "live" && (
              <>
                {sug && (
                  <motion.div key={sug.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-2">
                    {sug.trigger && (
                      <div className={cn("rounded-2xl px-3 py-2 text-[12.5px] leading-snug", sug.mention ? "bg-[#f7d21e] text-[#1c1b17]" : "bg-white/[0.06] text-[#fdf6e7]/85")}>
                        {sug.mention && <span className="mb-0.5 block text-[10px] font-extrabold tracking-[0.12em] uppercase opacity-70">You were mentioned</span>}
                        {sug.trigger}
                      </div>
                    )}
                    <div className="rounded-2xl bg-[#fdf6e7] px-3 py-2 text-[13px] leading-snug text-[#1c1b17]">
                      <span className="mb-0.5 block text-[10px] font-extrabold tracking-[0.12em] text-[#6b6656] uppercase">{mode === "interview" ? "Ask next" : "Suggested answer"}</span>
                      {sug.suggestion}
                    </div>
                    {sug.heads_up && (
                      <div className="rounded-2xl bg-[#fdf6e7] px-3 py-2 text-[12.5px] leading-snug text-[#1c1b17]">
                        <span className="mb-0.5 block text-[10px] font-extrabold tracking-[0.12em] text-[#6b6656] uppercase">Heads up</span>
                        {sug.heads_up}
                      </div>
                    )}
                  </motion.div>
                )}
                {lines.length === 0 ? (
                  <p className="px-1 py-3 text-[12.5px] leading-relaxed text-[#fdf6e7]/60">
                    Listening… When people speak, their words show here and I’ll suggest answers{mode === "interview" ? " and follow-up questions" : ""}.
                    {phone && " You’re on a phone, so your own words aren’t captured; people on computers are."}
                    {" "}Works best in Chrome on a computer.
                  </p>
                ) : (
                  lines.slice(-40).map((l) => (
                    <div key={l.id} className="flex gap-2 text-[12.5px] leading-snug text-[#fdf6e7]/75">
                      <span className="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-[#e6cf9a] text-[8.5px] font-extrabold text-[#1c1b17]">{(l.me ? "You" : l.who).slice(0, 2).toUpperCase()}</span>
                      <span><b className="text-[#fdf6e7]">{l.me ? "You" : l.who}:</b> {l.text}</span>
                    </div>
                  ))
                )}
              </>
            )}

            {tab === "questions" &&
              (questions.length === 0 ? (
                <p className="px-1 py-3 text-[12.5px] text-[#fdf6e7]/60">No questions yet. Questions people ask show here until someone answers them.</p>
              ) : (
                questions.map((q) => {
                  const done = answered.has(q.id);
                  return (
                    <div key={q.id} className={cn("flex items-start gap-2 rounded-xl bg-white/[0.06] p-2 text-[12.5px] leading-snug", done && "opacity-50")}>
                      <button onClick={() => setAnswered((s) => { const n = new Set(s); if (done) n.delete(q.id); else n.add(q.id); return n; })} aria-label={done ? "Mark as open" : "Mark as answered"} className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded border-[1.5px] border-[#fdf6e7]/50", done && "border-[#a8b89a] bg-[#a8b89a] text-[#1c1b17]")}>
                        {done && <Check className="size-3" strokeWidth={3} />}
                      </button>
                      <span><b>{q.who}</b> · {Math.max(1, Math.round((Date.now() - q.t) / 60e3))} min ago<br />“{q.text}”</span>
                    </div>
                  );
                })
              ))}

            {tab === "people" && (
              <>
                {(people ?? []).map((p) => (
                  <div key={p.name} className="rounded-xl bg-white/[0.06] p-2 text-[12.5px] leading-snug"><b>{p.name}</b><br /><span className="text-[#fdf6e7]/75">{p.line}</span></div>
                ))}
                {people && people.length === 0 && <p className="px-1 py-2 text-[12.5px] text-[#fdf6e7]/60">Nobody else has said much yet.</p>}
                <p className="px-1 text-[11.5px] text-[#fdf6e7]/50">{speakers.map(([n, c]) => `${n} ${c}`).join(" · ") || "No one has spoken yet."}</p>
                <button onClick={loadPeople} className="self-start rounded-full border-[1.5px] border-[#fdf6e7]/25 px-3 py-1 text-[12px] font-bold">Refresh</button>
              </>
            )}

            {tab === "notes" && (
              <>
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => run("summary")} className="rounded-full border-[1.5px] border-[#fdf6e7]/25 px-3 py-1.5 text-[12px] font-bold">Summarise so far</button>
                  <button onClick={() => run("catchup", undefined)} className="rounded-full border-[1.5px] border-[#fdf6e7]/25 px-3 py-1.5 text-[12px] font-bold">What did I miss?</button>
                  <button onClick={() => run("ask", mode === "interview" ? "What should I still ask before the interview ends?" : "What are the next steps?")} className="rounded-full border-[1.5px] border-[#fdf6e7]/25 px-3 py-1.5 text-[12px] font-bold">{mode === "interview" ? "What’s not covered?" : "Next steps"}</button>
                </div>
                {notes ? (
                  <div className="rounded-2xl bg-[#fdf6e7] p-3 text-[12.5px] leading-relaxed whitespace-pre-wrap text-[#1c1b17]">
                    {notes.q && <p className="mb-1 font-bold">{notes.q}</p>}
                    {notes.text}
                    <button
                      onClick={() => navigator.clipboard.writeText(notes.text).then(() => toast.success("Copied"))}
                      className="mt-2 flex items-center gap-1 text-[12px] font-extrabold underline-offset-2 hover:underline"
                    >
                      <Copy className="size-3.5" /> Copy
                    </button>
                  </div>
                ) : (
                  <p className="px-1 text-[12.5px] text-[#fdf6e7]/60">Tap a button for a summary, a catch-up or next steps. Notes stay on this device.</p>
                )}
              </>
            )}
            {thinking && <p className="px-1 text-[12px] text-[#fdf6e7]/55">Thinking…</p>}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!ask.trim()) return;
              run("ask", ask.trim());
              setAsk("");
            }}
            className="flex items-center gap-1.5"
          >
            <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Ask quietly: “what did Tunde say about…”" className="h-10 min-w-0 flex-1 rounded-full bg-white/[0.08] px-3.5 text-[12.5px] outline-none placeholder:text-[#fdf6e7]/40" />
            <button type="submit" aria-label="Ask" className="grid size-10 shrink-0 place-items-center rounded-full bg-[#f7d21e] text-[#1c1b17]"><Send className="size-4" /></button>
          </form>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
