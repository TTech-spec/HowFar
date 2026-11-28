"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { Clock, Phone } from "lucide-react";
import { type Item, first, isIn, nextStart, toggleItem, updateItem, useZora } from "@/lib/zora";

export type RingMode = "ring" | "vibrate" | "notify";
const KEY = "hf-ring-mode";
export function getRingMode(): RingMode {
  try {
    const v = localStorage.getItem(KEY);
    return v === "vibrate" || v === "notify" ? v : "ring";
  } catch {
    return "ring";
  }
}
export function setRingMode(m: RingMode) {
  try {
    localStorage.setItem(KEY, m);
  } catch {}
  window.dispatchEvent(new Event("hf-ring-mode"));
}
export function useRingMode(): [RingMode, (m: RingMode) => void] {
  const [mode, setMode] = React.useState<RingMode>("ring");
  React.useEffect(() => {
    const on = () => setMode(getRingMode());
    on();
    window.addEventListener("hf-ring-mode", on);
    return () => window.removeEventListener("hf-ring-mode", on);
  }, []);
  return [mode, setRingMode];
}

const seenKey = (room: string, start: number) => `hf-rang-${room}-${start}`;

/** A soft two-tone ring, repeated until the screen is answered. */
function startTone() {
  let stopped = false;
  let ctx: AudioContext | null = null;
  const beep = () => {
    if (stopped) return;
    try {
      ctx ??= new AudioContext();
      [660, 880].forEach((f, i) => {
        const o = ctx!.createOscillator();
        const g = ctx!.createGain();
        o.frequency.value = f;
        const t = ctx!.currentTime + i * 0.32;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.12, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        o.connect(g).connect(ctx!.destination);
        o.start(t);
        o.stop(t + 0.3);
      });
    } catch {}
  };
  beep();
  const id = setInterval(beep, 2200);
  return () => {
    stopped = true;
    clearInterval(id);
    ctx?.close().catch(() => {});
  };
}

/**
 * Figma 3.3 "It rings": when a meeting you're in starts and the app is open, it rings.
 * Also the gentle nudge (5.5): once a day, a reminder for an item that is due.
 */
export function RingWatcher() {
  const z = useZora();
  const router = useRouter();
  const [ringing, setRinging] = React.useState<{ room: string; title: string; start: number; who: string; others: number } | null>(null);

  // The host just started a call I'm invited to: ring straight away, whatever the schedule says.
  React.useEffect(() => {
    const on = (e: Event) => {
      const n = (e as CustomEvent<{ title: string; href: string | null }>).detail;
      const room = n?.href?.replace("/room/", "");
      if (!room || window.location.pathname.startsWith("/room/")) return;
      const [who, title] = n.title.split(" is calling · ");
      if (getRingMode() === "notify") return void toast(n.title, { duration: 20000, action: { label: "Join", onClick: () => router.push(`/room/${room}`) } });
      setRinging({ room, title: title ?? n.title, start: Date.now(), who: who || "The host", others: 0 });
    };
    window.addEventListener("zora:calling", on);
    return () => window.removeEventListener("zora:calling", on);
  }, [router]);

  React.useEffect(() => {
    if (z.loading || !z.me) return;
    const check = () => {
      if (ringing || window.location.pathname.startsWith("/room/")) return;
      const now = Date.now();
      for (const m of z.meetings) {
        if (m.cancelled_at || m.ended_at) continue;
        const start = nextStart(m, now - 5 * 60000);
        if (start === null || now < start || now > start + 5 * 60000) continue;
        const invites = z.meeting_invites.filter((i) => i.room === m.room);
        const host = m.host_id === z.me!.id;
        const mine = invites.find((i) => i.email && i.email === z.me!.email);
        if (!host && !(mine && isIn(mine, start))) continue;
        try {
          if (Number(sessionStorage.getItem(`hf-snooze-${m.room}`) ?? 0) > now) continue;
        } catch {}
        const k = seenKey(m.room, start);
        try {
          if (localStorage.getItem(k)) continue;
        } catch {}
        const mode = getRingMode();
        if (mode === "notify") {
          try {
            localStorage.setItem(k, "1");
          } catch {}
          toast(`${m.title} is starting`, { duration: 20000, action: { label: "Join", onClick: () => router.push(`/room/${m.room}`) } });
          return;
        }
        const others = invites.filter((i) => i !== mine);
        setRinging({ room: m.room, title: m.title, start, who: host ? others[0]?.name ?? m.title : "The host", others: Math.max(0, others.length - (host ? 1 : 0)) });
        return;
      }
    };
    check();
    const id = setInterval(check, 15000);
    return () => clearInterval(id);
  }, [z.loading, z.me, z.meetings, z.meeting_invites, ringing, router]);

  // Sound or vibration while it rings.
  React.useEffect(() => {
    if (!ringing) return;
    const mode = getRingMode();
    if (mode === "vibrate") {
      const buzz = () => navigator.vibrate?.([400, 200, 400]);
      buzz();
      const id = setInterval(buzz, 2200);
      return () => clearInterval(id);
    }
    return startTone();
  }, [ringing]);

  const done = (join: boolean) => {
    if (!ringing) return;
    try {
      localStorage.setItem(seenKey(ringing.room, ringing.start), "1");
    } catch {}
    const room = ringing.room;
    setRinging(null);
    if (join) router.push(`/room/${room}`);
  };
  const later = () => {
    if (!ringing) return;
    // Ring again in a few minutes, as long as it is still inside the start window.
    try {
      sessionStorage.setItem(`hf-snooze-${ringing.room}`, String(Date.now() + 3 * 60000));
    } catch {}
    setRinging(null);
    toast("We’ll ring again in a few minutes");
  };

  // Gentle nudge: one reminder a day for the item that is due soonest.
  React.useEffect(() => {
    if (z.loading || !z.me) return;
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    try {
      if (localStorage.getItem("hf-nudged") === today) return;
    } catch {}
    const due = z.items.filter((i: Item) => !i.assignee_name && !i.done_at && i.due_on && i.due_on <= tomorrow).sort((a, b) => a.due_on!.localeCompare(b.due_on!))[0];
    if (!due) return;
    try {
      localStorage.setItem("hf-nudged", today);
    } catch {}
    const t = setTimeout(
      () =>
        toast(due.due_on! < today ? "Overdue" : due.due_on === today ? "Due today" : "Due tomorrow", {
          description: due.title,
          duration: 15000,
          action: { label: "Mark done", onClick: () => void toggleItem(due) },
          cancel: { label: "Tomorrow", onClick: () => void updateItem(due.id, { due_on: tomorrow }) },
        }),
      2500
    );
    return () => clearTimeout(t);
  }, [z.loading, z.me, z.items]);

  return (
    <AnimatePresence>
      {ringing && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} role="alertdialog" aria-label={`${ringing.title} is calling`} className="fixed inset-0 z-[80] flex flex-col items-center bg-[linear-gradient(180deg,#343740_0%,#1d1f24_55%,#0f1013_100%)] px-6 pt-[16vh] pb-[max(env(safe-area-inset-bottom),40px)] text-white">
          <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-[17px] text-white/55">Zora Audio</motion.p>
          <motion.h1 initial={{ opacity: 0, y: 12, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ delay: 0.18, duration: 0.5 }} className="mt-1.5 max-w-[340px] text-center text-[28px] leading-[34px] font-semibold tracking-[-0.4px]">
            {ringing.title}
            {ringing.who !== "The host" && ringing.who !== ringing.title ? ` · ${first(ringing.who)}` : ""}
          </motion.h1>
          {ringing.others > 0 && <p className="mt-1.5 text-[15px] text-white/55">and {ringing.others} {ringing.others === 1 ? "other" : "others"}</p>}
          <button onClick={later} className="mt-6 flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-[13px] text-white/75">
            <Clock className="size-3.5" /> Remind me in 5 min
          </button>
          <div className="mt-auto flex w-full max-w-[310px] items-start justify-between">
            {[
              { label: "Decline", on: () => done(false), bg: "bg-[#ff3b30]", icon: <Phone className="size-7 rotate-[135deg] fill-white" strokeWidth={0} /> },
              { label: "Accept", on: () => done(true), bg: "bg-[#34c759]", icon: <Phone className="size-7 fill-white" strokeWidth={0} />, pulse: true },
            ].map((b) => (
              <button key={b.label} onClick={b.on} className="flex w-[76px] flex-col items-center gap-2.5 text-[15px] text-white/85">
                <span className="relative grid size-[76px] place-items-center">
                  {b.pulse && <motion.span className="absolute inset-0 rounded-full bg-[#34c759]" animate={{ scale: [1, 1.35], opacity: [0.45, 0] }} transition={{ repeat: Infinity, duration: 1.6, ease: "easeOut" }} />}
                  <motion.span whileTap={{ scale: 0.9 }} className={`relative grid size-[76px] place-items-center rounded-full ${b.bg}`}>{b.icon}</motion.span>
                </span>
                {b.label}
              </button>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
