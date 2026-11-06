"use client";
/** Host only: people asking to join appear at the top of the call with Admit / Reject. */
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { initials } from "@/lib/utils";

type Req = { id: string; name: string; created_at: string };

export function WaitingRequests({ room }: { room: string }) {
  const [reqs, setReqs] = React.useState<Req[]>([]);
  const seen = React.useRef(new Set<string>());

  const load = React.useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await supabase.from("join_requests").select("id, name, created_at").eq("room", room).eq("status", "waiting").order("created_at");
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
    const { error } = (await getSupabase()?.from("join_requests").update({ status, decided_at: new Date().toISOString() }).eq("id", r.id)) ?? { error: null };
    if (error) {
      toast.error("Couldn’t update", { description: error.message });
      load();
    } else if (status === "admitted") toast.success(`${r.name} is joining`);
  }
  async function admitAll() {
    for (const r of reqs) await decide(r, "admitted");
  }

  if (!reqs.length) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-40 flex flex-col items-center gap-2 px-3">
      <AnimatePresence>
        {reqs.slice(0, 3).map((r) => (
          <motion.div
            key={r.id}
            layout
            initial={{ opacity: 0, y: -16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-[#fdf6e7] p-2.5 pl-3 text-[#1c1b17] shadow-xl"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#f7d21e] text-sm font-extrabold">{initials(r.name)}</span>
            <span className="min-w-0 flex-1 text-sm">
              <b className="block truncate">{r.name}</b>
              <span className="text-[#1c1b17]/60">wants to join</span>
            </span>
            <button onClick={() => decide(r, "rejected")} aria-label={`Reject ${r.name}`} className="grid size-10 place-items-center rounded-full bg-[#1c1b17]/8 hover:bg-[#1c1b17]/15">
              <X className="size-4" />
            </button>
            <button onClick={() => decide(r, "admitted")} className="flex h-10 items-center gap-1.5 rounded-full bg-[#1c1b17] px-4 text-sm font-extrabold text-[#fdf6e7]">
              <Check className="size-4" /> Admit
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
      {reqs.length > 1 && (
        <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={admitAll} className="pointer-events-auto rounded-full bg-[#f7d21e] px-4 py-2 text-xs font-extrabold text-[#1c1b17]">
          Admit all {reqs.length}
        </motion.button>
      )}
    </div>
  );
}
