"use client";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { Check, ChevronDown, Loader2, Mail, Mic, Plus, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlassCard, PersonAvatar } from "@/components/app/zora";
import { Button } from "@/components/ui/button";
import { useBack, useFinish } from "@/lib/nav";
import { type Contact, createRequest, ensureContact, first, fmtDay, fmtTime, useZora } from "@/lib/zora";

/* Soft glass · Flow 2 — Asking someone to meet ("Find a time"). */

const isEmail = (t: string) => /^\S+@\S+\.\S+$/.test(t.trim());
type Speech = { start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; continuous: boolean; interimResults: boolean };

function Ask() {
  const z = useZora();
  const params = useSearchParams();
  const leave = useBack("/dashboard");
  const finish = useFinish();
  const [who, setWho] = React.useState<Contact | null>(null);
  const [q, setQ] = React.useState("");
  const [about, setAbout] = React.useState("");
  const [length, setLength] = React.useState(30);
  const [lenOpen, setLenOpen] = React.useState(false);
  const [picked, setPicked] = React.useState<number[]>([]);
  const [extra, setExtra] = React.useState<number[]>([]);
  const [listening, setListening] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const rec = React.useRef<Speech | null>(null);

  const preset = React.useRef(false);
  React.useEffect(() => {
    if (preset.current || z.loading) return;
    preset.current = true;
    const c = z.contacts.find((x) => x.id === params.get("with"));
    if (c) setWho(c);
  }, [z.loading, z.contacts, params]);

  const term = q.trim().toLowerCase();
  const matches = term ? z.contacts.filter((c) => [c.name, c.email, c.phone].some((v) => v?.toLowerCase().includes(term.replace(/^@/, "")))) : z.contacts.slice(0, 6);
  const choose = async (c?: Contact) => {
    try {
      setWho(c ?? (await ensureContact(q)));
      setQ("");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  // Free times you can offer: the next six working days, mid-morning and mid-afternoon, skipping clashes.
  const busy = (t: number) => z.meetings.some((m) => m.scheduled_for && !m.cancelled_at && Math.abs(Date.parse(m.scheduled_for) - t) < Math.max(m.duration_min, length) * 60000);
  const offers = React.useMemo(() => {
    const out: number[] = [];
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    for (let i = 1; out.length < 6 && i < 21; i++) {
      const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
      if (day.getDay() === 0 || day.getDay() === 6) continue;
      for (const [h, mm] of [[11, 0], [15, 0]] as const) {
        const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, mm).getTime();
        if (!busy(t) && out.length < 6) out.push(t);
      }
    }
    return out;
  }, [z.meetings, length]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = [...offers, ...extra.filter((e) => !offers.includes(e))];
  const toggle = (t: number) => setPicked((p) => (p.includes(t) ? p.filter((x) => x !== t) : p.length >= 3 ? (toast("Three options is plenty"), p) : [...p, t]));

  function talk() {
    if (listening) return void rec.current?.stop();
    const W = window as unknown as { SpeechRecognition?: new () => Speech; webkitSpeechRecognition?: new () => Speech };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) return void toast("Voice isn’t available in this browser", { description: "Type it instead." });
    const r = new Ctor();
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => setAbout(Array.from(e.results).map((x) => x[0].transcript).join(" "));
    r.onend = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  }

  async function send() {
    if (!who || !picked.length) return;
    setSending(true);
    try {
      const r = await createRequest({ to: who, about, duration: length, options: [...picked].sort((a, b) => a - b).map((t) => new Date(t)) });
      toast.success(`Sent to ${first(who.name)}`, { description: "We’ll tell you the moment they pick a time." });
      finish(`/requests/${r.id}`);
    } catch (e) {
      toast.error("Couldn’t send the request", { description: (e as Error).message });
    }
    setSending(false);
  }
  const label = (t: number) => `${fmtDay(t).replace(" ", " ")} ${new Date(t).toLocaleDateString(undefined, { month: "short" })} · ${fmtTime(t)}`;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-[430px] flex-col">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">Find a time</h1>
        <button onClick={leave} className="text-base font-semibold text-accent-text">Cancel</button>
      </div>

      {!who ? (
        <>
          <label className="mt-4 flex h-12 items-center gap-2.5 rounded-full bg-white px-4 shadow-[0_0_0_2px_var(--brand),var(--shadow-card)]">
            <Search className="size-5 text-ink-muted" strokeWidth={1.75} />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (matches[0] ? choose(matches[0]) : isEmail(q) && choose())} placeholder="Name, email or @tag" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-muted" />
          </label>
          {isEmail(q) && !matches.length ? (
            <GlassCard className="mt-3">
              <button onClick={() => choose()} className="flex min-h-[64px] w-full items-center gap-3 px-4 text-left">
                <span className="grid size-10 place-items-center rounded-full bg-surface-sunk text-ink-muted"><Mail className="size-[18px]" strokeWidth={1.75} /></span>
                <span><span className="block text-base font-medium">Ask {q.trim()}</span><span className="block text-sm text-ink-muted">Gets an email</span></span>
              </button>
            </GlassCard>
          ) : (
            <div className="mt-3">
              {matches.map((c) => (
                <button key={c.id} onClick={() => choose(c)} className="flex min-h-[64px] w-full items-center gap-3 border-b border-line/70 py-2.5 text-left last:border-b-0">
                  <PersonAvatar name={c.name} size={40} />
                  <span className="min-w-0"><span className="block truncate text-[17px] font-medium">{c.name}</span><span className="block truncate text-sm text-ink-muted">{c.email ?? c.phone ?? ""}</span></span>
                </button>
              ))}
            </div>
          )}
          <div className="flex-1" />
          <Button size="lg" variant="secondary" className="sticky bottom-3 mt-6 w-full" disabled={!isEmail(q) && !matches.length} onClick={() => (matches[0] ? choose(matches[0]) : choose())}>Next</Button>
        </>
      ) : (
        <>
          <div className="mt-4 flex items-center gap-3">
            <PersonAvatar name={who.name} size={40} />
            <span className="min-w-0 flex-1"><span className="block truncate text-[17px] font-medium">{who.name}</span><span className="block truncate text-sm text-ink-muted">{who.email ?? who.phone ?? ""}</span></span>
            <button aria-label="Change person" onClick={() => (setWho(null), setPicked([]))} className="grid size-8 place-items-center rounded-full bg-surface-sunk text-ink-muted"><X className="size-4" /></button>
          </div>

          <div className="mt-4 rounded-[22px] bg-white p-4 shadow-[var(--shadow-card)]">
            <textarea value={about} onChange={(e) => setAbout(e.target.value)} rows={2} placeholder="What’s it about? Type it or say it" className="block w-full resize-none bg-transparent text-[17px] leading-[24px] outline-none placeholder:text-ink-muted" />
            <div className="mt-3 flex items-center">
              <button aria-label={listening ? "Stop" : "Say it"} onClick={talk} className={cn("grid size-11 place-items-center rounded-full transition-colors", listening ? "bg-brand text-white" : "bg-accent-tint text-accent-text")}><Mic className="size-5" /></button>
              {listening && <span className="ml-3 flex items-center gap-1.5 text-sm text-ink-muted"><span className="size-2 animate-pulse rounded-full bg-danger" /> Listening</span>}
            </div>
          </div>

          <div className="mt-5 mb-2 flex items-center justify-between px-0.5 text-sm">
            <span className="text-ink-muted">Times · {first(who.name)} picks one</span>
            <button onClick={() => setLenOpen((o) => !o)} className="flex items-center gap-1 font-semibold text-accent-text">{length} min <ChevronDown className="size-4" /></button>
          </div>
          <AnimatePresence>
            {lenOpen && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mb-2 flex gap-2 overflow-hidden">
                {[15, 30, 45, 60].map((l) => <button key={l} onClick={() => (setLength(l), setLenOpen(false))} className={cn("h-9 rounded-full px-3.5 text-sm font-semibold", l === length ? "bg-brand text-white" : "glass")}>{l} min</button>)}
              </motion.div>
            )}
          </AnimatePresence>
          <div className="grid grid-cols-2 gap-2">
            {all.map((t) => {
              const on = picked.includes(t);
              return (
                <motion.button key={t} layout whileTap={{ scale: 0.96 }} onClick={() => toggle(t)} aria-pressed={on} className={cn("flex h-11 items-center justify-center gap-1.5 rounded-full text-[15px] font-medium tabular-nums transition-colors", on ? "bg-accent-soft text-accent-text" : "glass")}>
                  {on && <Check className="size-4" strokeWidth={2.5} />}
                  {label(t)}
                </motion.button>
              );
            })}
          </div>
          <label className="relative mx-auto mt-4 flex h-10 items-center gap-2 px-3 text-base font-semibold text-accent-text">
            <Plus className="size-[18px]" strokeWidth={2} /> Another time
            <input type="datetime-local" aria-label="Another time" onChange={(e) => { const t = Date.parse(e.target.value); if (t > Date.now()) (setExtra((x) => [...x, t]), toggle(t)); }} className="absolute inset-0 opacity-0" />
          </label>
          {picked.some(busy) && <p className="mt-2 text-center text-sm text-attention-text">One of these clashes with something on your calendar</p>}
          <div className="flex-1" />
          <Button size="lg" className="sticky bottom-3 mt-6 w-full" disabled={!picked.length || sending} onClick={send}>
            {sending ? <><Loader2 className="size-5 animate-spin" /> Sending…</> : !picked.length ? "Pick a time" : picked.length === 1 ? `Send to ${first(who.name)} · ${label(picked[0])}` : `Send to ${first(who.name)} · ${picked.length} options`}
          </Button>
        </>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <React.Suspense>
      <Ask />
    </React.Suspense>
  );
}
