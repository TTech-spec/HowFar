"use client";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Globe,
  Hash,
  Landmark,
  Loader2,
  Lock,
  Smartphone,
  Video,
  MessageCircle,
} from "lucide-react";
import { toast } from "sonner";
import { cancelBooking, createBooking, loadBusy, loadPublicHost, slotsForDay, type PublicHost } from "@/lib/data";
import { cn, formatMoney } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { PublicFooter } from "@/components/public-header";
import { PersonAvatar } from "@/components/app/zora";

type Step = "slot" | "details" | "done";

const detailsSchema = z.object({
  name: z.string().min(2, "Please enter your full name"),
  email: z.email("Enter a valid email address"),
  phone: z
    .string()
    .regex(/^\+?[0-9 ]{10,15}$/, "Enter a valid phone number, e.g. +234 803 123 4567")
    .optional()
    .or(z.literal("")),
  whatsapp: z.boolean(),
  focus: z.string().max(1000).optional(),
});
type Details = z.infer<typeof detailsSchema>;

let viewerTz = "Africa/Lagos";
/** Formats an ISO slot in the invitee's chosen timezone. */
function to12(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: viewerTz });
  } catch {
    return new Date(iso).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", hour12: true });
  }
}



export default function BookingFlowPage() {
  const { slug, username } = useParams<{ slug: string; username: string }>();
  const [host, setHost] = React.useState<PublicHost | null | undefined>(undefined);
  const [busy, setBusy] = React.useState<{ start: number; end: number }[]>([]);
  const now = React.useMemo(() => new Date(), []);
  React.useEffect(() => {
    loadPublicHost(username).then(async (h) => {
      setHost(h);
      if (h?.live) setBusy(await loadBusy(h.id, new Date(), new Date(Date.now() + 70 * 86400000)));
    });
  }, [username]);
  const event = host?.events.find((e) => e.slug === slug) ?? (host && !host.live ? host.events[1] ?? host.events[0] : undefined);
  const paid = (event?.price ?? 0) > 0;

  const [step, setStep] = React.useState<Step>("slot");
  const [time, setTime] = React.useState<string | null>(null);
  const [tz, setTz] = React.useState(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Lagos";
    } catch {
      return "Africa/Lagos";
    }
  });
  viewerTz = tz;
  const [saving, setSaving] = React.useState(false);
  // The host's own questions for this booking link.
  const [extra, setExtra] = React.useState<Record<string, string | boolean>>({});
  const [missing, setMissing] = React.useState<string | null>(null);
  const [bookingId, setBookingId] = React.useState<string | null>(null);

  const form = useForm<Details>({
    resolver: zodResolver(detailsSchema),
    defaultValues: { name: "", email: "", phone: "", whatsapp: true, focus: "" },
    mode: "onTouched",
  });

  // Called from the sticky action bar (outside the <form>), so it works even mid step-transition.
  async function book(paymentMethod?: string) {
    if (!event || !time || !host) return false;
    const v = form.getValues();
    setSaving(true);
    try {
      const res = await createBooking({ eventTypeId: event.id, start: new Date(time), name: v.name, email: v.email, phone: v.phone || undefined, answers: { whatsapp: v.whatsapp, ...(v.focus ? { note: v.focus } : {}), ...extra }, method: paymentMethod, live: host.live });
      setBookingId(res.id);
      if (res.live) fetch(`/api/bookings/${res.id}/notify`, { method: "POST" }).catch(() => {});
      return true;
    } catch (e) {
      toast.error("Couldn’t book this time", { description: (e as Error).message });
      return false;
    } finally {
      setSaving(false);
    }
  }
  function calendarLinks() {
    const start = time ? new Date(time) : new Date();
    const end = new Date(start.getTime() + (event?.duration ?? 30) * 60000);
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const join = typeof window !== "undefined" && bookingId ? `${window.location.origin}/room/${bookingId}` : "";
    const title = `${event?.title ?? "Meeting"} with ${host?.name ?? "Zora"}`;
    const details = `Join from any phone: ${join}`;
    const google = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${fmt(start)}/${fmt(end)}&details=${encodeURIComponent(details)}&location=${encodeURIComponent(join)}`;
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Zora//EN", "BEGIN:VEVENT", `UID:${bookingId ?? start.getTime()}@zora`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`, `SUMMARY:${title}`, `DESCRIPTION:${details}`, `LOCATION:${join}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    return { google, ics };
  }
  function downloadIcs() {
    const url = URL.createObjectURL(new Blob([calendarLinks().ics], { type: "text/calendar" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "zora-booking.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function cancel(reschedule: boolean) {
    if (!bookingId) return;
    if (!reschedule && !window.confirm("Cancel this booking?")) return;
    setSaving(true);
    try {
      await cancelBooking(bookingId, form.getValues("email"));
      setBusy((b) => b.filter((x) => x.start !== Date.parse(time ?? "")));
      setBookingId(null);
      setTime(null);
      if (reschedule) {
        setStep("slot");
        toast.success("Your old time is freed up. Pick a new one.");
      } else {
        setStep("slot");
        toast.success("Booking cancelled");
      }
    } catch (e) {
      toast.error("Couldn’t cancel", { description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }
  const submitDetails = form.handleSubmit(async () => {
    const unanswered = (event?.questions ?? []).find((q) => q.required && q.type !== "file" && (q.type === "checkbox" ? extra[q.label] !== true : !String(extra[q.label] ?? "").trim()));
    if (unanswered) return setMissing(unanswered.label);
    if (await book()) setStep("done");
  });

  const slotsFor = (d: Date) => (host && event ? slotsForDay(d, host.weekly, event.duration, busy, host.timezone, host.daysOff, event) : []);
  const today = React.useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const [weekOffset, setWeekOffset] = React.useState(0);
  const [date, setDate] = React.useState<Date | null>(null);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + weekOffset + i);
    return d;
  });
  // Open on the first day that has a free time.
  React.useEffect(() => {
    if (date || !host || !event) return;
    for (let i = 0; i < 60; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      if (slotsFor(d).length) {
        setDate(d);
        setWeekOffset(Math.floor(i / 7) * 7);
        return;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, event, busy]);
  const daySlots = date ? slotsFor(date) : [];
  const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: viewerTz });
  const dayShort = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: viewerTz }).replace(",", "");

  if (host === undefined)
    return (
      <div className="grid min-h-dvh place-items-center bg-background">
        <Loader2 className="size-8 animate-spin text-muted-foreground" aria-label="Loading" />
      </div>
    );
  if (!host || !event)
    return (
      <div className="grid min-h-dvh place-items-center bg-background px-6 text-center">
        <div>
          <h1 className="text-[32px] font-bold tracking-[-0.9px]">This booking link doesn’t exist</h1>
          <p className="mt-2 text-ink-muted">Check the link with the person who shared it.</p>
          <Button asChild variant="default" size="lg" className="mt-6">
            <Link href="/">Go to Zora</Link>
          </Button>
        </div>
      </div>
    );
  const hostFirst = host.name.split(" ")[0];
  const field = "h-14 rounded-md border border-line-strong bg-surface px-[18px] text-base";

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-6 pt-5 pb-6">
        <AnimatePresence mode="wait">
          {/* Booker 1: open the link, pick a time */}
          {step === "slot" && (
            <motion.div key="slot" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col">
              <Link href={`/book/${username}`} className="flex items-center gap-3.5">
                <PersonAvatar name={host.name} src={host.avatar} size={52} />
                <span className="min-w-0">
                  <span className="block truncate text-sm text-ink-muted">{host.name}</span>
                  <span className="block truncate font-display text-[24px] leading-tight font-bold tracking-[-0.5px]">{event.title}</span>
                </span>
              </Link>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-surface px-3.5 py-2 text-sm">{event.duration} min</span>
                <span className="rounded-full bg-surface px-3.5 py-2 text-sm">{paid ? formatMoney(event.price) : "Free"}</span>
                <span className="rounded-full bg-surface px-3.5 py-2 text-sm">{event.location === "video" ? "Video on Zora" : "In person"}</span>
              </div>
              {event.description && <p className="mt-3 text-sm leading-snug text-ink-muted">{event.description}</p>}

              <div className="mt-6 flex justify-between">
                {week.map((d) => {
                  const free = slotsFor(d).length > 0;
                  const sel = date?.getTime() === d.getTime();
                  return (
                    <button key={d.getTime()} disabled={!free} onClick={() => (setDate(d), setTime(null))} aria-pressed={sel} className={cn("flex h-[62px] w-11 flex-col items-center justify-center rounded-md", sel ? "bg-brand text-white" : free ? "text-ink" : "text-ink-faint/60")}>
                      <span className={cn("text-[11px] uppercase", sel ? "text-background/70" : "text-ink-muted", !free && !sel && "text-ink-faint/60")}>{d.toLocaleDateString("en-GB", { weekday: "narrow" })}</span>
                      <span className="text-lg leading-tight font-semibold tabular-nums">{d.getDate()}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-1 flex justify-between text-[13px] text-ink-muted">
                <button disabled={weekOffset === 0} onClick={() => setWeekOffset((o) => Math.max(0, o - 7))} className="py-1 disabled:opacity-0">Earlier</button>
                <span>{week[0].toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</span>
                <button disabled={weekOffset >= 56} onClick={() => setWeekOffset((o) => o + 7)} className="py-1 disabled:opacity-0">Later</button>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                {daySlots.map((sl) => {
                  const iso = sl.toISOString();
                  const on = time === iso;
                  return (
                    <button key={iso} onClick={() => setTime(iso)} aria-pressed={on} className={cn("h-12 rounded-sm border text-[15px] font-medium tabular-nums", on ? "border-brand bg-brand text-white" : "border-line-strong bg-surface")}>
                      {hhmm(iso)}
                    </button>
                  );
                })}
              </div>
              {date && daySlots.length === 0 && <p className="mt-2 text-sm text-ink-muted">No free times that day. Try another.</p>}
              {!date && <p className="mt-2 text-sm text-ink-muted">{hostFirst} has no free times in the next two months.</p>}
              <p className="mt-4 text-[13px] text-ink-muted">Times in your timezone ({tz.split("/").pop()?.replace(/_/g, " ")}). Only free times show.</p>

              <div className="sticky bottom-0 mt-auto bg-background pt-6 pb-1">
                <Button size="xl" className="w-full" disabled={!time} onClick={() => setStep("details")}>
                  {time ? `Next · ${new Date(time).toLocaleDateString("en-GB", { weekday: "short", timeZone: viewerTz })} ${hhmm(time)}` : "Pick a time"}
                </Button>
              </div>
            </motion.div>
          )}

          {/* Booker 2: details (and what it costs) */}
          {step === "details" && time && (
            <motion.div key="details" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col">
              <div className="flex h-[60px] items-center gap-3 rounded-lg bg-surface px-3.5">
                <PersonAvatar name={host.name} src={host.avatar} size={36} />
                <span className="flex-1 text-base font-medium">{dayShort(time)} · {hhmm(time)}</span>
                <button onClick={() => setStep("slot")} className="text-[15px] text-accent-text">Change</button>
              </div>
              <h1 className="mt-7 text-[28px] font-bold tracking-[-0.6px]">Your details</h1>
              <Form {...form}>
                <form id="details-form" noValidate className="mt-4 grid gap-4" onSubmit={submitDetails}>
                  <FormField control={form.control} name="name" render={({ field: f }) => (
                    <FormItem>
                      <FormLabel className="text-[13px] font-semibold text-ink-muted">Name</FormLabel>
                      <FormControl><Input autoComplete="name" className={field} {...f} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="email" render={({ field: f }) => (
                    <FormItem>
                      <FormLabel className="text-[13px] font-semibold text-ink-muted">Email</FormLabel>
                      <FormControl><Input type="email" inputMode="email" autoComplete="email" className={field} {...f} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="phone" render={({ field: f }) => (
                    <FormItem>
                      <FormLabel className="text-[13px] font-semibold text-ink-muted">Phone</FormLabel>
                      <FormControl><Input type="tel" inputMode="tel" autoComplete="tel" placeholder="+234 803 123 4567" className={field} {...f} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  {(event.questions ?? []).filter((q) => q.type !== "file").map((q) => (
                    <div key={q.label} className="space-y-2">
                      {q.type === "checkbox" ? (
                        <label className="flex min-h-14 items-center gap-3 rounded-lg bg-surface px-[18px] py-3">
                          <Checkbox checked={extra[q.label] === true} onCheckedChange={(c) => (setExtra((x) => ({ ...x, [q.label]: c === true })), setMissing(null))} />
                          <span className="flex-1 text-[15px]">{q.label}</span>
                        </label>
                      ) : (
                        <>
                          <label htmlFor={`q-${q.label}`} className="block text-[13px] font-semibold text-ink-muted">{q.label}{q.required ? "" : " (optional)"}</label>
                          <Input id={`q-${q.label}`} className={field} value={typeof extra[q.label] === "string" ? (extra[q.label] as string) : ""} onChange={(e) => (setExtra((x) => ({ ...x, [q.label]: e.target.value })), setMissing(null))} aria-invalid={missing === q.label} />
                        </>
                      )}
                      {missing === q.label && <p className="text-[13px] font-medium text-danger">Please answer this one.</p>}
                    </div>
                  ))}
                  <FormField control={form.control} name="focus" render={({ field: f }) => (
                    <FormItem>
                      <FormLabel className="text-[13px] font-semibold text-ink-muted">Anything {hostFirst} should know?</FormLabel>
                      <FormControl><Input placeholder="Optional" className={field} {...f} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="whatsapp" render={({ field: f }) => (
                    <FormItem className="flex h-14 flex-row items-center gap-3 rounded-lg bg-surface px-[18px]">
                      <FormControl><Checkbox checked={f.value} onCheckedChange={f.onChange} /></FormControl>
                      <FormLabel className="flex-1 text-[15px] font-normal">Remind me on WhatsApp</FormLabel>
                    </FormItem>
                  )} />
                </form>
              </Form>
              {paid && <p className="mt-4 text-[13px] leading-snug text-ink-muted">This costs {formatMoney(event.price)}. {hostFirst} will tell you how to pay.</p>}
              <div className="sticky bottom-0 mt-auto bg-background pt-6 pb-1">
                <Button size="xl" className="w-full" onClick={submitDetails} disabled={saving}>
                  {saving ? <Loader2 className="animate-spin" /> : null} {paid ? `Book · ${formatMoney(event.price)}` : "Book"}
                </Button>
              </div>
            </motion.div>
          )}

          {/* Booker 3: booked */}
          {step === "done" && time && (
            <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-1 flex-col">
              <div className="flex flex-col items-center pt-[8vh] text-center">
                <div className="relative grid size-[216px] place-items-center">
                  <span className="absolute inset-0 rounded-full border border-brand/15" />
                  <span className="absolute inset-[24px] rounded-full border border-brand/25" />
                  <span className="absolute inset-[48px] rounded-full border border-brand/40" />
                  <span className="relative grid size-[88px] place-items-center rounded-full bg-brand text-white"><Check className="size-9" strokeWidth={2.5} /></span>
                </div>
                <h1 className="mt-5 text-[28px] font-bold tracking-[-0.6px]">You’re booked</h1>
                <p className="mt-1 font-display text-lg font-bold text-accent-text">{dayShort(time)} · {hhmm(time)} · {event.duration} min</p>
                <p className="mt-2 max-w-[300px] text-[15px] leading-snug text-ink-muted">We’re emailing your confirmation to {form.getValues("email")}. You’ll get a reminder before it starts.</p>
                {paid && <p className="mt-3 max-w-[300px] rounded-lg bg-accent-soft px-4 py-3 text-sm text-accent-text">This costs {formatMoney(event.price)}. {hostFirst} will tell you how to pay.</p>}
              </div>
              <div className="mt-auto flex flex-col gap-2 pt-8">
                <Button size="lg" variant="secondary" className="w-full bg-surface/40" onClick={downloadIcs}>
                  <CalendarPlus /> Add to my calendar
                </Button>
                {bookingId && (
                  <Button asChild size="xl" variant="default" className="w-full">
                    <Link href={`/room/${bookingId}`}>Join at {hhmm(time)}</Link>
                  </Button>
                )}
                {bookingId && <TelegramButton bookingId={bookingId} />}
                <div className="flex justify-center gap-5 pt-1 text-sm">
                  <button className="font-medium text-accent-text" disabled={saving} onClick={() => cancel(true)}>Reschedule</button>
                  <button className="text-ink-muted" disabled={saving} onClick={() => cancel(false)}>Cancel booking</button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <PublicFooter />
      </div>
    </div>
  );
}

/** "Get reminders on Telegram": free, automatic. Only shows when the Zora bot is set up. */
function TelegramButton({ bookingId }: { bookingId: string }) {
  const [url, setUrl] = React.useState<string | null>(null);
  React.useEffect(() => {
    fetch(`/api/telegram/link?booking=${bookingId}`)
      .then((r) => r.json())
      .then((j) => setUrl(j.url ?? null))
      .catch(() => {});
  }, [bookingId]);
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="flex h-14 w-full items-center justify-center gap-2 rounded-full border border-line-strong text-[15px]">
      <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden><path d="M21.9 4.3 18.6 20c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.3-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L5.9 13.5 1 12c-1.1-.3-1.1-1.1.2-1.6L20.6 3c.9-.3 1.7.2 1.3 1.3Z"/></svg>
      Get reminders on Telegram
    </a>
  );
}
