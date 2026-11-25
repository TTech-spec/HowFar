"use client";
import * as React from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useApp } from "@/components/providers";
import { useSession } from "@/lib/data";
import { useMeetings, startInstantMeeting } from "@/lib/meetings";
import { verticals } from "@/lib/verticals";
import { ZIcon } from "@/components/app/zora";

const rowClass = "flex h-[76px] w-full items-center gap-4 rounded-lg bg-surface px-4 text-left transition-colors hover:bg-surface/70";

function Row({ icon, label, primary }: { icon: string; label: string; primary?: boolean }) {
  return (
    <>
      <span className={`grid size-12 shrink-0 place-items-center rounded-full ${primary ? "bg-brand text-white" : "bg-surface-sunk text-ink"}`}>
        <ZIcon name={icon} className="size-[22px]" />
      </span>
      <span className="font-display text-lg font-bold">{label}</span>
    </>
  );
}

/** The Meet sheet: every way to meet starts here. Bottom sheet on mobile, dialog on desktop. */
export function NewActionSheet({ children }: { children: React.ReactNode }) {
  const { vertical } = useApp();
  const t = verticals[vertical];
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const { profile } = useSession();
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
  function shareBookingLink() {
    setOpen(false);
    if (!profile?.username) return void router.push("/settings");
    navigator.clipboard.writeText(`${window.location.origin}/book/${profile.username}`).then(() => toast.success("Booking link copied"));
    router.push("/event-types");
  }
  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent showClose={false} className="mx-2 mb-2 w-auto gap-2 rounded-[34px] bg-background px-5 pt-3 pb-6 sm:mx-0 sm:mb-0 sm:w-full sm:max-w-[420px] sm:pt-6">
        <DialogTitle className="sr-only">Meet</DialogTitle>
        <motion.button initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04, type: "spring", stiffness: 420, damping: 30 }} whileTap={{ scale: 0.97 }} className={rowClass} onClick={() => go("/meet/new")}>
          <Row icon="video" label={`New ${t.meeting.toLowerCase()}`} primary />
        </motion.button>
        <motion.button initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.10, type: "spring", stiffness: 420, damping: 30 }} whileTap={{ scale: 0.97 }} className={rowClass} onClick={() => go("/meet/ask")}>
          <Row icon="person" label="Ask someone to meet" />
        </motion.button>
        <motion.button initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, type: "spring", stiffness: 420, damping: 30 }} whileTap={{ scale: 0.97 }} className={rowClass} onClick={instant}>
          <Row icon="link" label="Meet now with a link" />
        </motion.button>
        <motion.button initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22, type: "spring", stiffness: 420, damping: 30 }} whileTap={{ scale: 0.97 }} className={rowClass} onClick={shareBookingLink}>
          <Row icon="calendar" label="Share your booking link" />
        </motion.button>
      </DialogContent>
    </Dialog>
  );
}
