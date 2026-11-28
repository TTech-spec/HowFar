"use client";
import * as React from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useApp } from "@/components/providers";
import { useMeetings, startInstantMeeting } from "@/lib/meetings";
import { verticals } from "@/lib/verticals";
import { CalendarDays, ChevronRight, UserPlus, Video } from "lucide-react";

// Soft glass "New meeting" sheet (Flow 1, screen 1): three ways to meet.
function Row({ icon: Icon, label, sub, on, first: isFirst, delay }: { icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; label: string; sub: string; on: () => void; first?: boolean; delay: number }) {
  return (
    <motion.button initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, type: "spring", stiffness: 420, damping: 32 }} whileTap={{ scale: 0.98 }} onClick={on} className={`flex min-h-[64px] w-full items-center gap-3.5 rounded-[18px] px-3 py-2.5 text-left ${isFirst ? "bg-accent-tint" : ""}`}>
      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-accent-tint text-accent-text"><Icon className="size-5" strokeWidth={1.75} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-medium">{label}</span>
        <span className="block text-sm text-ink-muted">{sub}</span>
      </span>
      <ChevronRight className="size-[18px] text-ink-muted" />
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
        <span className="mx-auto mb-4 block h-[5px] w-10 rounded-full bg-line-strong" />
        <DialogTitle className="mb-3 px-2 text-lg font-bold">New {t.meeting.toLowerCase()}</DialogTitle>
        <Row first delay={0.03} icon={CalendarDays} label={`Schedule a ${t.meeting.toLowerCase()}`} sub="Invite people to a set time" on={() => go("/meet/new")} />
        <Row delay={0.08} icon={Video} label="Meet now" sub="Start a call and share its link" on={instant} />
        <Row delay={0.13} icon={UserPlus} label="Find a time" sub="They pick from times you offer" on={() => go("/meet/ask")} />
      </DialogContent>
    </Dialog>
  );
}
