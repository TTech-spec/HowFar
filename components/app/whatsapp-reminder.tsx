"use client";
import * as React from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { fbBooking, useSession, type BookingRow } from "@/lib/data";
import { cn } from "@/lib/utils";

/** wa.me wants the number in international form without "+"; Nigerian 080… numbers become 23480… */
export function waNumber(phone: string) {
  let d = phone.replace(/[^\d]/g, "");
  if (d.startsWith("0") && d.length === 11) d = "234" + d.slice(1);
  return d;
}

export function reminderText(b: Pick<BookingRow, "id" | "name" | "event" | "start">, hostName: string) {
  const d = new Date(b.start);
  const today = d.toDateString() === new Date().toDateString();
  const tomorrow = d.toDateString() === new Date(Date.now() + 864e5).toDateString();
  const day = today ? "today" : tomorrow ? "tomorrow" : d.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "short" });
  const time = d.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" });
  return `Hi ${b.name.split(" ")[0]} 👋 a quick reminder: our ${b.event} is ${day} at ${time}.\n\nJoin here: ${location.origin}/room/${b.id}\n\nNeed to move it? Just reply here.${hostName ? `\n– ${hostName}` : ""}`;
}

/** Free WhatsApp reminder: opens the host's own WhatsApp with the message written. Shown for upcoming bookings with a phone number. */
export function WhatsAppReminder({ booking, compact }: { booking: BookingRow; compact?: boolean }) {
  const { profile } = useSession();
  const [sentAt, setSentAt] = React.useState(booking.whatsappSentAt ?? null);
  const upcoming = new Date(booking.start).getTime() > Date.now() - 15 * 60e3 && (booking.status === "confirmed" || booking.status === "pending_payment");
  if (!booking.phone || !upcoming) return null;
  const url = `https://wa.me/${waNumber(booking.phone)}?text=${encodeURIComponent(reminderText(booking, profile?.full_name ?? ""))}`;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      onClick={async () => {
        const now = new Date().toISOString();
        setSentAt(now);
        if (isFirebaseConfigured) return void fbBooking({ action: "whatsappSent", id: booking.id }).catch(() => {});
        const { error } = (await getSupabase()?.from("bookings").update({ whatsapp_sent_at: now }).eq("id", booking.id)) ?? {};
        if (error && !/whatsapp_sent_at/.test(error.message)) toast.error("Couldn’t mark it as sent", { description: error.message });
      }}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-bold transition-colors",
        compact ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-[13px]",
        sentAt ? "bg-muted text-muted-foreground" : "bg-[#a8b89a] text-[#1f1d2b] hover:bg-[#98aa89]"
      )}
      title={sentAt ? "Sent. Tap to send again" : "Send a reminder from your WhatsApp"}
    >
      {sentAt ? <Check className="size-3.5" strokeWidth={3} /> : <WaIcon />}
      {sentAt ? "WhatsApp sent" : "Send on WhatsApp"}
    </a>
  );
}

function WaIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden>
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}
