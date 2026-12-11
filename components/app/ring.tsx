"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { Phone } from "lucide-react";
import { type Item, first, isIn, nextStart, toggleItem, useZora } from "@/lib/zora";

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

/** A browser tab can't ring; only the installed app can. `?ring=1` forces it for previews. */
function canRing() {
  try {
    if (new URLSearchParams(window.location.search).get("ring") === "1") return true;
    return window.matchMedia("(display-mode: standalone)").matches || !!(navigator as Navigator & { standalone?: boolean }).standalone;
  } catch {
    return false;
  }
}

/** One short chime, where the browser allows sound. */
function chime() {
  try {
    const ctx = new AudioContext();
    if (ctx.state === "suspended") return void ctx.close();
    [880, 1175].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.1, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.55);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1200);
  } catch {}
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
  // Flow 14.3: in a browser, a "has started" notice instead of a ring, for 30 seconds.
  const [started, setStarted] = React.useState<{ room: string; title: string } | null>(null);
  const pathname = typeof window !== "undefined" ? window.location.pathname : "";
  React.useEffect(() => {
    if (!started) return;
    const before = document.title;
    document.title = `${started.title} · now`;
    chime();
    const id = setTimeout(() => setStarted(null), 30000);
    return () => {
      clearTimeout(id);
      document.title = before;
    };
  }, [started]);
  // Rings for 30 seconds, then leaves the silent "has started · Join" notice.
  React.useEffect(() => {
    if (!ringing) return;
    const r = ringing;
    const id = setTimeout(() => {
      try {
        localStorage.setItem(seenKey(r.room, r.start), "1");
      } catch {}
      setRinging(null);
      toast(`${r.title} has started`, { duration: 60000, action: { label: "Join", onClick: () => router.push(`/room/${r.room}`) } });
    }, 30000);
    return () => clearTimeout(id);
  }, [ringing, router]);

  // The host just started a call I'm invited to: ring straight away, whatever the schedule says.
  React.useEffect(() => {
    const on = (e: Event) => {
      const n = (e as CustomEvent<{ title: string; href: string | null }>).detail;
      const room = n?.href?.replace("/room/", "");
      if (!room || window.location.pathname.startsWith("/room/")) return;
      const [who, title] = n.title.split(" is calling · ");
      if (!canRing()) return void setStarted({ room, title: title ?? n.title });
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
        if (!canRing()) {
          try {
            localStorage.setItem(k, "1");
          } catch {}
          setStarted({ room: m.room, title: m.title });
          return;
        }
        if (mode === "notify") {
          try {
            localStorage.setItem(k, "1");
          } catch {}
          toast(`${m.title} is starting`, { duration: 20000, action: { label: "Join", onClick: () => router.push(`/room/${m.room}`) } });
          return;
        }
        const others = invites.filter((i) => i !== mine);
        setRinging({ room: m.room, title: m.title, start, who: host ? z.me!.name ?? "You" : "Your host", others: others.length });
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

  // Flow 17.5: one reminder at 9:00 on the day your own items are due; several are bundled. Late items aren't chased.
  React.useEffect(() => {
    if (z.loading || !z.me) return;
    let on = true;
    try {
      on = JSON.parse(localStorage.getItem("zora:notify") ?? "{}").items !== false;
    } catch {}
    if (!on) return;
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const nine = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9).getTime();
    const fire = () => {
      try {
        if (localStorage.getItem("hf-nudged") === today) return;
      } catch {}
      const due = z.items.filter((i: Item) => !i.assignee_name && !i.done_at && i.due_on === today);
      if (!due.length) return;
      try {
        localStorage.setItem("hf-nudged", today);
      } catch {}
      toast(due.length === 1 ? "Due today" : `${due.length} items due today`, {
        description: due.length === 1 ? due[0].title : due.map((i) => i.title).join(" · "),
        duration: 15000,
        ...(due.length === 1 ? { action: { label: "Mark done", onClick: () => void toggleItem(due[0]) } } : { action: { label: "Open", onClick: () => router.push("/items") } }),
      });
    };
    const wait = nine - Date.now();
    const t = setTimeout(fire, Math.max(2500, wait));
    return () => clearTimeout(t);
  }, [z.loading, z.me, z.items, router]);

  return (
    <>
    <AnimatePresence>
      {started && pathname !== "/dashboard" && (
        <motion.div initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -80, opacity: 0 }} role="status" className="fixed inset-x-3 top-[max(env(safe-area-inset-top),10px)] z-[70] mx-auto flex max-w-[420px] items-center gap-3 rounded-[22px] bg-[#1f1d2b] py-2.5 pr-2.5 pl-4 text-white shadow-[0_12px_30px_rgba(0,0,0,0.25)]">
          <span className="relative flex size-2.5 shrink-0"><span className="absolute inset-0 animate-ping rounded-full bg-[#34c759]" /><span className="relative size-2.5 rounded-full bg-[#34c759]" /></span>
          <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{started.title}</span><span className="block text-[13px] text-white/60">has started</span></span>
          <button onClick={() => setStarted(null)} className="px-2 text-[14px] text-white/60">Hide</button>
          <button onClick={() => { const r = started.room; setStarted(null); router.push(`/room/${r}`); }} className="pressable h-10 rounded-full bg-[#5b5cf0] px-5 text-[15px] font-bold">Join</button>
        </motion.div>
      )}
    </AnimatePresence>
    <AnimatePresence>
      {ringing && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} role="alertdialog" aria-label={`${ringing.title} is calling`} className="fixed inset-0 z-[80] flex flex-col items-center bg-[linear-gradient(180deg,#343740_0%,#1d1f24_55%,#0f1013_100%)] px-6 pt-[16vh] pb-[max(env(safe-area-inset-bottom),40px)] text-white">
          <motion.span initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="grid size-24 place-items-center rounded-full bg-[#5b5cf0] text-[34px] font-bold">
            {ringing.who.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
          </motion.span>
          <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="mt-6 max-w-[340px] text-center text-[32px] leading-[38px] font-semibold tracking-[-0.4px]">
            {ringing.who}
          </motion.h1>
          <p className="mt-1.5 max-w-[320px] text-center text-[18px] text-white/70">{ringing.title}</p>
          <p className="mt-1 text-[14px] text-white/45">Zora meeting{ringing.others > 0 ? ` · ${ringing.others + 1} people` : ""}</p>
          <div className="mt-auto flex w-full max-w-[310px] items-start justify-between">
            {[
              { label: "Decline", on: () => done(false), bg: "bg-[#ff3b30]", icon: <Phone className="size-7 rotate-[135deg] fill-white" strokeWidth={0} /> },
              { label: "Join", on: () => done(true), bg: "bg-[#34c759]", icon: <Phone className="size-7 fill-white" strokeWidth={0} />, pulse: true },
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
    </>
  );
}
