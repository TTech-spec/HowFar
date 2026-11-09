"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/data";

/** Settings → Delete my account. Typing DELETE is required; it can't be undone. */
export function DeleteAccount() {
  const { user } = useSession();
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  if (!user) return null;

  async function del() {
    setBusy(true);
    try {
      const res = await fetch("/api/account/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: typed.trim() }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error?.message ?? "Something went wrong. Try again.");
      await getSupabase()?.auth.signOut().catch(() => {});
      try {
        localStorage.clear();
      } catch {}
      window.location.href = "/?deleted=1";
    } catch (e) {
      toast.error("Couldn’t delete your account", { description: (e as Error).message });
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 rounded-[1.5rem] border border-destructive/30 bg-card p-5">
      <h2 className="text-lg font-extrabold">Delete my account</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Deletes your profile, photo, booking link, event types, availability, bookings, meetings and attendance for good. People who booked you won’t be able to join those calls.
      </p>
      <AnimatePresence initial={false} mode="wait">
        {!open ? (
          <motion.button key="b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(true)} className="mt-4 rounded-full border-[1.5px] border-destructive px-4 py-2 text-sm font-extrabold text-destructive">
            Delete my account…
          </motion.button>
        ) : (
          <motion.div key="c" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-2xl bg-destructive/10 p-4">
            <p className="flex items-start gap-2 text-sm font-bold">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" /> This can’t be undone. Type DELETE to confirm.
            </p>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Type DELETE to confirm" placeholder="DELETE" autoCapitalize="characters" className="mt-3 w-full rounded-xl border-[1.5px] bg-background px-3 py-2.5 text-[15px] outline-none focus:border-destructive" />
            <div className="mt-3 flex gap-2">
              <button onClick={() => (setOpen(false), setTyped(""))} className="flex-1 rounded-full bg-muted py-2.5 text-sm font-bold">Keep my account</button>
              <button onClick={del} disabled={typed.trim() !== "DELETE" || busy} className="flex flex-1 items-center justify-center gap-2 rounded-full bg-destructive py-2.5 text-sm font-extrabold text-white disabled:opacity-40">
                {busy && <Loader2 className="size-4 animate-spin" />} Delete forever
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
