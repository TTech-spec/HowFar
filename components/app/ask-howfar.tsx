"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Mic, Send, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { describeForAI, useZora } from "@/lib/zora";

const suggestions = ["What’s next for me?", "What do I owe?", "Who’s waiting on me?", "How do I share my booking link?"];

type Msg = { role: "user" | "ai"; text: string };
type Rec = { lang: string; interimResults: boolean; continuous: boolean; start(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };

const Spark = () => (
  <svg viewBox="0 0 20 20" className="mt-0.5 size-5 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
    <path d="M10 2.5 11.8 8.2 17.5 10l-5.7 1.8L10 17.5l-1.8-5.7L2.5 10l5.7-1.8L10 2.5Z" />
  </svg>
);

/**
 * Ask HowFar: the assistant outside a call, opened from You.
 * It answers how-to questions from the help guide, and questions about your own meetings,
 * items and people from what is on your screens. Same sheet style as the in-call assistant.
 */
export function AskHowFar() {
  const z = useZora();
  const [open, setOpen] = React.useState(false);
  const [msgs, setMsgs] = React.useState<Msg[]>([]);
  const [draft, setDraft] = React.useState("");
  const [thinking, setThinking] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const endRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("howfar:ask", onOpen);
    return () => window.removeEventListener("howfar:ask", onOpen);
  }, []);
  React.useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [msgs, thinking]);

  async function ask(q: string) {
    if (!q.trim() || thinking) return;
    setMsgs((m) => [...m, { role: "user", text: q.trim() }]);
    setDraft("");
    setThinking(true);
    let text: string;
    try {
      const res = await fetch("/api/ai/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q.trim(), context: describeForAI(z) }) });
      const body = await res.json().catch(() => ({}));
      text = res.ok ? body.answer : res.status === 503 ? "The assistant isn’t switched on for this site yet. It needs an AI key (ANTHROPIC_API_KEY or OPENROUTER_API_KEY) in the site’s settings." : body?.error?.message ?? "Something went wrong. Try again.";
    } catch {
      text = "I couldn’t reach HowFar. Check your connection and try again.";
    }
    setThinking(false);
    setMsgs((m) => [...m, { role: "ai", text }]);
  }
  function dictate() {
    const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const C = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!C) return;
    const r = new C();
    r.lang = navigator.language || "en-NG";
    r.continuous = false;
    r.interimResults = true;
    r.onresult = (e) => setDraft(Array.from(e.results).map((x) => x[0].transcript).join(" "));
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    setListening(true);
    try {
      r.start();
    } catch {
      setListening(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div key="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-end justify-center bg-[#1f1d2b61] lg:items-end lg:justify-end lg:bg-transparent lg:p-6" onClick={() => setOpen(false)}>
          <motion.section
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            aria-label="Ask HowFar"
            className="m-2 flex max-h-[82dvh] w-full max-w-[430px] flex-col gap-3 rounded-[34px] bg-background p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[var(--shadow-pop)] lg:m-0 lg:h-[600px] lg:w-[400px]"
          >
            <span className="mx-auto -mt-1 block h-[5px] w-10 shrink-0 rounded-full bg-line-strong lg:hidden" />
            <div className="flex items-center gap-2">
              <h2 className="flex-1 font-display text-[22px] font-bold tracking-[-0.4px]">Ask HowFar</h2>
              <button onClick={() => setOpen(false)} aria-label="Close" className="grid size-9 place-items-center rounded-full bg-surface-sunk"><X className="size-4" /></button>
            </div>

            <div className="flex min-h-[160px] flex-1 flex-col gap-2 overflow-y-auto">
              {msgs.length === 0 && (
                <>
                  <p className="text-[15px] leading-snug text-ink-muted">Ask about your meetings, items and people, or how to do something. I can’t change anything for you.</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {suggestions.map((s, i) => (
                      <motion.button key={s} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.05 }} onClick={() => ask(s)} className="h-10 rounded-full bg-surface px-4 text-sm font-semibold">
                        {s}
                      </motion.button>
                    ))}
                  </div>
                </>
              )}
              {msgs.map((m, i) =>
                m.role === "user" ? (
                  <motion.p key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="ml-auto max-w-[85%] rounded-lg rounded-br-sm bg-ink px-4 py-2.5 text-[15px] leading-snug text-background">{m.text}</motion.p>
                ) : (
                  <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3 rounded-lg bg-surface p-4 text-[15px] leading-snug whitespace-pre-wrap">
                    <Spark />
                    <span className="min-w-0 flex-1">{m.text}</span>
                  </motion.div>
                )
              )}
              {thinking && (
                <p className="flex items-center gap-2 px-1 text-[13px] text-ink-muted">
                  <span className="flex gap-1">{[0, 1, 2].map((d) => <motion.span key={d} className="size-1.5 rounded-full bg-brand" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: d * 0.18 }} />)}</span>
                  Thinking…
                </p>
              )}
              <div ref={endRef} />
            </div>

            <form onSubmit={(e) => (e.preventDefault(), ask(draft))} className="flex h-14 shrink-0 items-center gap-2 rounded-full bg-surface pr-2 pl-5">
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={listening ? "Listening…" : "Ask anything"} aria-label="Your question" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-muted" />
              {draft.trim() ? (
                <button type="submit" aria-label="Ask" className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-background"><Send className="size-4" /></button>
              ) : (
                <button type="button" onClick={dictate} aria-label="Speak your question" aria-pressed={listening} className={cn("grid size-10 shrink-0 place-items-center rounded-full bg-ink text-background", listening && "animate-pulse bg-brand")}><Mic className="size-4" /></button>
              )}
            </form>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
