"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, LifeBuoy, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const suggestions = ["How do I create my booking link?", "When do reminders go out?", "How do guests join a call?"];

type Msg = { role: "user" | "ai"; text: string };

/**
 * "Ask HowFar" (AI v1): floating help assistant for hosts.
 * Desktop: floating pill + anchored card bottom-right. Mobile: ✨ in the top bar opens a full-height panel above the tab bar.
 */
export function AskHowFar() {
  const [open, setOpen] = React.useState(false);
  const [msgs, setMsgs] = React.useState<Msg[]>([
    { role: "ai", text: "Hi! I can answer how-to questions using the help docs and your workspace settings. I never change anything without asking." },
  ]);
  const [draft, setDraft] = React.useState("");
  const [thinking, setThinking] = React.useState(false);

  // The mobile top bar opens the assistant with a window event, so it needs no shared state.
  React.useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("howfar:ask", onOpen);
    return () => window.removeEventListener("howfar:ask", onOpen);
  }, []);

  async function ask(q: string) {
    if (!q.trim()) return;
    setMsgs((m) => [...m, { role: "user", text: q }]);
    setDraft("");
    setThinking(true);
    let text: string;
    try {
      const res = await fetch("/api/ai/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q }) });
      const body = await res.json();
      text = res.ok ? body.answer : res.status === 503 ? "AI help isn’t switched on yet. Add your OpenRouter key (OPENROUTER_API_KEY) in Vercel, then redeploy." : body?.error?.message ?? "Something went wrong. Try again.";
    } catch {
      text = "I couldn’t reach HowFar. Check your connection and try again.";
    }
    setThinking(false);
    setMsgs((m) => [...m, { role: "ai", text }]);
  }

  return (
    <>
      <motion.button
        onClick={() => setOpen((o) => !o)}
        whileTap={{ scale: 0.94 }}
        className={cn(
          "fixed right-6 bottom-6 z-40 hidden h-12 items-center gap-2 rounded-full bg-foreground px-4 text-sm font-medium text-background shadow-xl lg:flex"
        )}
        aria-expanded={open}
        aria-label="Ask HowFar"
      >
        {open ? <X className="size-5" /> : <Sparkles className="size-5 text-accent" />}
        <span>{open ? "Close" : "Ask HowFar"}</span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.section
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="fixed inset-x-0 top-14 bottom-[calc(env(safe-area-inset-bottom)+64px)] z-40 flex flex-col border-t bg-card shadow-2xl lg:inset-auto lg:right-6 lg:bottom-22 lg:h-[560px] lg:w-[380px] lg:rounded-2xl lg:border"
            aria-label="Ask HowFar assistant"
          >
            <header className="flex items-center gap-3 border-b p-4">
              <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
                <Bot className="size-5" />
              </span>
              <div className="flex-1">
                <div className="text-sm font-semibold">Ask HowFar</div>
                <div className="text-xs text-muted-foreground">AI help · reads docs &amp; your settings</div>
              </div>
              <Button variant="ghost" size="icon-sm" onClick={() => setOpen(false)} aria-label="Close">
                <X />
              </Button>
            </header>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {msgs.map((m, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm",
                    m.role === "user" ? "ml-auto rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted"
                  )}
                >
                  {m.text}
                </motion.div>
              ))}
              {thinking && (
                <div className="flex w-16 gap-1 rounded-2xl bg-muted px-3.5 py-3">
                  {[0, 1, 2].map((d) => (
                    <motion.span
                      key={d}
                      className="size-1.5 rounded-full bg-muted-foreground"
                      animate={{ opacity: [0.3, 1, 0.3] }}
                      transition={{ repeat: Infinity, duration: 1, delay: d * 0.15 }}
                    />
                  ))}
                </div>
              )}
              {msgs.length === 1 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {suggestions.map((s) => (
                    <button key={s} onClick={() => ask(s)} className="rounded-full border bg-card px-3 py-1.5 text-xs hover:bg-muted">
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <form
              className="flex items-center gap-2 border-t p-3"
              onSubmit={(e) => {
                e.preventDefault();
                ask(draft);
              }}
            >
              <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ask anything about HowFar…" aria-label="Message" />
              <Button size="icon" type="submit" aria-label="Send">
                <Send />
              </Button>
            </form>
            <button className="flex items-center justify-center gap-1.5 pb-3 text-xs text-muted-foreground hover:text-foreground">
              <LifeBuoy className="size-3.5" /> Contact a human
            </button>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
