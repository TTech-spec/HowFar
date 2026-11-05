"use client";
import * as React from "react";
import Link from "next/link";
import { Layers, Megaphone, Radio } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useApp } from "@/components/providers";
import { useMeetings, startInstantMeeting } from "@/lib/meetings";
import { verticals } from "@/lib/verticals";

/** The global "+ New" entry point: bottom sheet on mobile, dialog on desktop. */
export function NewActionSheet({ children }: { children: React.ReactNode }) {
  const { vertical } = useApp();
  const t = verticals[vertical];
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const { userId } = useMeetings();
  async function instant(e: React.MouseEvent) {
    e.preventDefault();
    if (!userId) return void toast.error("Log in to start a meeting");
    try {
      const room = await startInstantMeeting(userId, `Instant ${t.meeting.toLowerCase()}`);
      setOpen(false);
      router.push(`/room/${room}`);
    } catch (err) {
      toast.error("Couldn’t start the room", { description: (err as Error).message });
    }
  }
  const actions = [
    { href: "#instant", icon: Radio, title: `Start instant ${t.meeting.toLowerCase()}`, desc: "Audio-first room, share the link" },
    { href: "/event-types/new", icon: Layers, title: "New event type", desc: "A bookable page in under 5 minutes" },
    { href: "/messages", icon: Megaphone, title: "Broadcast message", desc: "WhatsApp, SMS and email" },
  ];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Create</DialogTitle>
          <DialogDescription>What would you like to set up?</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {actions.map((a) => (
            <Link
              key={a.title}
              href={a.href}
              onClick={(e) => (a.href === "#instant" ? instant(e) : setOpen(false))}
              className="flex items-start gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary/40 hover:bg-secondary/50"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                <a.icon className="size-5" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{a.title}</span>
                <span className="block text-xs text-muted-foreground">{a.desc}</span>
              </span>
            </Link>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
