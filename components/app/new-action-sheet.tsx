"use client";
import * as React from "react";
import Link from "next/link";
import { CalendarPlus, Layers, Megaphone, Radio, Repeat, HandCoins } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useApp } from "@/components/providers";
import { verticals } from "@/lib/verticals";

/** The global "+ New" entry point: bottom sheet on mobile, dialog on desktop. */
export function NewActionSheet({ children }: { children: React.ReactNode }) {
  const { vertical } = useApp();
  const t = verticals[vertical];
  const [open, setOpen] = React.useState(false);
  const actions = [
    { href: "/room/live-demo", icon: Radio, title: `Start instant ${t.meeting.toLowerCase()}`, desc: "Audio-first room, share the link" },
    { href: "/event-types/new", icon: Layers, title: "New event type", desc: "A bookable page in under 5 minutes" },
    { href: "/bookings", icon: CalendarPlus, title: "Schedule for someone", desc: "Book on behalf of a client or member" },
    { href: "/event-types/new", icon: Repeat, title: "Recurring series", desc: "Cell groups, standups, cohorts" },
    { href: "/messages", icon: Megaphone, title: "Broadcast message", desc: "WhatsApp, SMS, email & push" },
    { href: "/give/grace-assembly", icon: HandCoins, title: "Share giving page", desc: "Link & QR for tithes and offerings" },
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
              onClick={() => setOpen(false)}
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
