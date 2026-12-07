"use client";
import * as React from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useApp } from "@/components/providers";
import { useMeetings, startInstantMeeting } from "@/lib/meetings";
import { verticals } from "@/lib/verticals";
import { CalendarDays, Clock, Link2, Video } from "lucide-react";
import { useZora } from "@/lib/zora";

// Soft glass "New meeting" sheet (Flow 1, screen 1): three ways to meet.
function Row({ icon: Icon, label, sub, on, delay }: { icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; label: string; sub?: string; on: () => void; delay: number }) {
  return (
    <motion.button initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, type: "spring", stiffness: 420, damping: 32 }} whileTap={{ scale: 0.98 }} onClick={on} className={`flex min-h-[64px] w-full items-center gap-3.5 rounded-[18px] px-3 py-2.5 text-left`}>
      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-accent-tint text-accent-text"><Icon className="size-5" strokeWidth={1.75} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{label}</span>
        {sub && <span className="block text-[13px] text-ink-muted">{sub}</span>}
      </span>
    </motion.button>
  );
}

/** The Meet sheet: every way to meet starts here. Bottom sheet on mobile, dialog on desktop. */
export function NewActionSheet({ children }: { children: React.ReactNode }) {
  const { vertical } = useApp();
  const t = verticals[vertical];
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const { userId } = useMeetings();
  const z = useZora();
  const hasTypes = ((z as unknown as { event_types?: unknown[] }).event_types?.length ?? 1) > 0;
  const [usedFind, setUsedFind] = React.useState(true);
  React.useEffect(() => { try { setUsedFind(localStorage.getItem("zora:used-find") === "1"); } catch {} }, [open]);

  async function instant() {
    if (!userId) return void toast.error("Log in to start a meeting");
    try {
      const room = await startInstantMeeting(userId, `Instant ${t.meeting.toLowerCase()}`);
      setOpen(false);
      router.push(`/room/${room}`);
    } catch (err) {
      toast.error("Couldn’t start the room", { description: (err as Error).message });
    }
  }
  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent showClose={false} className="mx-0 mb-0 w-full gap-0 rounded-t-[34px] rounded-b-none border-0 bg-white px-4 pt-3 pb-[max(env(safe-area-inset-bottom),1.5rem)] sm:max-w-[430px] sm:rounded-[34px]">
        <DialogTitle className="sr-only">New {t.meeting.toLowerCase()}</DialogTitle>
        <Row delay={0.03} icon={Video} label={`Start a ${t.meeting.toLowerCase()} now`} on={instant} />
        <Row delay={0.07} icon={CalendarDays} label={`Schedule a ${t.meeting.toLowerCase()}`} on={() => go("/meet/new")} />
        <Row delay={0.11} icon={Clock} label="Find a time" sub={usedFind ? undefined : "Offer times and let people choose"} on={() => (localStorage.setItem("zora:used-find", "1"), go("/meet/ask"))} />
        <Row delay={0.15} icon={Link2} label="Share your booking link" on={() => go(hasTypes ? "/event-types" : "/event-types/new")} />
      </DialogContent>
    </Dialog>
  );
}
