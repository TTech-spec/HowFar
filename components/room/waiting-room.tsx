"use client";
/** Host only: people asking to join appear at the top of the call with Admit / Reject. */
import * as React from "react";
import { PersonAvatar } from "@/components/app/zora";
import { AnimatePresence, motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { initials } from "@/lib/utils";

type Req = { id: string; name: string; created_at: string };

export function WaitingRequests({ room }: { room: string }) {
  const [reqs, setReqs] = React.useState<Req[]>([]);
  const seen = React.useRef(new Set<string>());
  const [open, setOpen] = React.useState(false);

  const load = React.useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase && !isFirebaseConfigured) return;
    const { data } = isFirebaseConfigured
      ? await fetch(`/api/room?room=${encodeURIComponent(room)}&requests=1`).then((r) => r.json()).then((j: { requests?: Req[] }) => ({ data: j.requests ?? [] })).catch(() => ({ data: [] as Req[] }))
      : await supabase!.from("join_requests").select("id, name, created_at").eq("room", room).eq("status", "waiting").order("created_at");
    const list = (data as Req[]) ?? [];
    for (const r of list)
      if (!seen.current.has(r.id)) {
        seen.current.add(r.id);
        // A soft chime so the host notices.
        try {
          const ctx = new AudioContext();
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.frequency.value = 880;
          g.gain.setValueAtTime(0.08, ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
          o.connect(g).connect(ctx.destination);
          o.start();
          o.stop(ctx.currentTime + 0.35);
        } catch {}
      }
    setReqs(list);
  }, [room]);

  React.useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    const supabase = getSupabase();
    let ch: ReturnType<NonNullable<typeof supabase>["channel"]> | null = null;
    try {
      ch = supabase?.channel(`requests-${room}`).on("postgres_changes", { event: "*", schema: "public", table: "join_requests", filter: `room=eq.${room}` }, () => load()).subscribe() ?? null;
    } catch {}
    return () => {
      clearInterval(t);
      if (ch) supabase?.removeChannel(ch);
    };
  }, [load, room]);

  async function decide(r: Req, status: "admitted" | "rejected") {
    setReqs((l) => l.filter((x) => x.id !== r.id));
    const { error } = isFirebaseConfigured
      ? await fetch("/api/room", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "decide", id: r.id, status }) })
          .then((x) => x.json())
          .then((j: { ok?: boolean; error?: string }) => ({ error: j.ok ? null : { message: j.error ?? "Try again." } }))
          .catch(() => ({ error: { message: "Check your connection." } }))
      : ((await getSupabase()?.from("join_requests").update({ status, decided_at: new Date().toISOString() }).eq("id", r.id)) ?? { error: null });
    if (error) {
      toast.error("Couldn’t update", { description: error.message });
      load();
    } else if (status === "admitted") toast.success(`${r.name} is joining`);
  }
  async function admitAll() {
    for (const r of reqs) await decide(r, "admitted");
  }

  if (!reqs.length) return null;
  // Flow 13 step 7: more than one waiting shows a count with See; See opens the list with Let all in.
  if (reqs.length > 1 && !open)
    return (
      <div className="pointer-events-none fixed inset-x-0 top-16 z-40 flex justify-center px-3">
        <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-[22px] bg-white p-3 pl-4 text-[#1f1d2b] shadow-[var(--shadow-pop)]">
          <span className="flex-1 text-[15px] font-semibold">{reqs.length} people are asking to join</span>
          <button onClick={() => setOpen(true)} className="h-11 rounded-full bg-[#5b5cf0] px-[18px] text-sm font-semibold text-white">See</button>
        </motion.div>
      </div>
    );
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-40 flex flex-col items-center gap-2 px-3">
      <AnimatePresence>
        {(open ? reqs : reqs.slice(0, 1)).map((r) => (
          <motion.div
            key={r.id}
            layout
            initial={{ opacity: 0, y: -16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-[22px] bg-white p-3 text-[#1f1d2b] shadow-[var(--shadow-pop)]"
          >
            <PersonAvatar name={r.name} size={40} />
            <span className="min-w-0 flex-1">
              <b className="block truncate text-[15px] font-semibold">{r.name.split(" ")[0]} wants to join</b>
              <span className="text-[13px] text-[#6f6b80]">Came from your link</span>
            </span>
            <button onClick={() => decide(r, "rejected")} aria-label={`Not now, ${r.name}`} className="h-10 px-2 text-sm text-[#67637b]">
              Not now
            </button>
            <button onClick={() => decide(r, "admitted")} className="h-11 rounded-full bg-[#5b5cf0] px-[18px] text-sm font-semibold text-white">
              Let in
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
      {open && reqs.length > 1 && (
        <div className="pointer-events-auto flex gap-2">
          <button onClick={() => setOpen(false)} className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#6f6b80]">Hide</button>
          <button onClick={admitAll} className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#5b5cf0]">Let all in</button>
        </div>
      )}
    </div>
  );
}
