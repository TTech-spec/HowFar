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
import { createBooking, loadBusy, loadPublicHost, slotsForDay, type PublicHost } from "@/lib/data";
import { cn, formatMoney } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioCard, RadioGroup } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { PublicFooter } from "@/components/public-header";

type Step = "slot" | "details" | "pay" | "done";

const detailsSchema = z.object({
  name: z.string().min(2, "Please enter your full name"),
  email: z.email("Enter a valid email address"),
  phone: z
    .string()
    .regex(/^\+?[0-9 ]{10,15}$/, "Enter a valid phone number, e.g. +234 803 123 4567")
    .optional()
    .or(z.literal("")),
  whatsapp: z.boolean(),
  focus: z.string().min(5, "Tell us a little about what you'd like to focus on"),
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

const methods = [
  { v: "card", label: "Card", desc: "Verve, Mastercard, Visa", icon: CreditCard },
  { v: "transfer", label: "Bank transfer", desc: "Pay into a one-time account", icon: Landmark },
  { v: "ussd", label: "USSD", desc: "No internet needed. Dial from any phone", icon: Hash },
  { v: "momo", label: "Mobile money", desc: "MTN MoMo, M-Pesa, Airtel", icon: Smartphone },
];

const stepIndex: Record<Step, number> = { slot: 0, details: 1, pay: 2, done: 3 };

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
  const [month, setMonth] = React.useState(now.getMonth());
  const [day, setDay] = React.useState<number | null>(null);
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
  const [bookingId, setBookingId] = React.useState<string | null>(null);
  const [method, setMethod] = React.useState("transfer");
  const [paying, setPaying] = React.useState(false);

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
      const res = await createBooking({ eventTypeId: event.id, start: new Date(time), name: v.name, email: v.email, phone: v.phone || undefined, answers: { focus: v.focus }, method: paymentMethod, live: host.live });
      setBookingId(res.id === "demo" ? "live-demo" : res.id);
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
    const title = `${event?.title ?? "Meeting"} with ${host?.name ?? "HowFar"}`;
    const details = `Join from any phone: ${join}`;
    const google = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${fmt(start)}/${fmt(end)}&details=${encodeURIComponent(details)}&location=${encodeURIComponent(join)}`;
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HowFar//EN", "BEGIN:VEVENT", `UID:${bookingId ?? start.getTime()}@howfar`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`, `SUMMARY:${title}`, `DESCRIPTION:${details}`, `LOCATION:${join}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    return { google, ics };
  }
  function downloadIcs() {
    const url = URL.createObjectURL(new Blob([calendarLinks().ics], { type: "text/calendar" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "howfar-booking.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const submitDetails = form.handleSubmit(async () => {
    if (paid) return setStep("pay");
    if (await book()) setStep("done");
  });

  const year = month < now.getMonth() ? now.getFullYear() + 1 : now.getFullYear();
  const first = new Date(year, month, 1).getDay();
  const daysIn = new Date(year, month + 1, 0).getDate();
  const today = month === now.getMonth() ? now.getDate() : 0;
  const slotsOn = (d: number) => (host && event ? slotsForDay(new Date(year, month, d), host.weekly, event.duration, busy, host.timezone) : []);
  const daySlots = day ? slotsOn(day) : [];
  const dateLabel = day ? new Date(year, month, day).toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" }) : "";

  const steps = paid ? ["Time", "Details", "Pay"] : ["Time", "Details"];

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
          <h1 className="text-3xl font-extrabold">This booking link doesn’t exist</h1>
          <p className="mt-2 text-muted-foreground">Check the link with the person who shared it.</p>
          <Link href="/" className="pressable mt-6 inline-block rounded-full bg-foreground px-6 py-3 font-bold text-background">
            Go to HowFar
          </Link>
        </div>
      </div>
    );

  return (
    <div className="min-h-dvh bg-gradient-to-b from-secondary/60 to-background">
      <div className="mx-auto max-w-5xl px-4 pt-4 sm:pt-10">
        <Card className="overflow-hidden lg:grid lg:min-h-[600px] lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Event summary: sidebar on desktop, compact header on mobile */}
          <aside className="border-b p-5 lg:border-r lg:border-b-0 lg:p-6">
            <Link href={`/book/${username}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-4" /> {host?.name ?? "Back"}
            </Link>
            <div className="flex items-center gap-3 lg:block">
              <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground lg:mb-4">{host.name[0]}</div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight lg:text-xl">{event.title}</h1>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground lg:mt-3 lg:flex-col">
                  <span className="flex items-center gap-1.5">
                    <Clock className="size-4" /> {event.duration} min
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Video className="size-4" /> HowFar video (works on low data)
                  </span>
                  {paid && <span className="font-semibold text-foreground">{formatMoney(event.price)}</span>}
                </div>
              </div>
            </div>
            <AnimatePresence>
              {time && step !== "slot" && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-4 rounded-xl bg-secondary p-3 text-sm">
                  <div className="font-medium">{dateLabel}</div>
                  <div className="text-muted-foreground">
                    {to12(time)} · {tz}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Stepper */}
            {step !== "done" && (
              <ol className="mt-5 flex gap-2 lg:mt-8 lg:flex-col lg:gap-3">
                {steps.map((s, i) => {
                  const cur = stepIndex[step];
                  return (
                    <li key={s} className="flex flex-1 items-center gap-2 text-xs font-medium lg:text-sm">
                      <span
                        className={cn(
                          "grid size-6 shrink-0 place-items-center rounded-full border text-[11px] transition-colors",
                          i < cur && "border-primary bg-primary text-primary-foreground",
                          i === cur && "border-primary text-primary"
                        )}
                      >
                        {i < cur ? <Check className="size-3.5" /> : i + 1}
                      </span>
                      <span className={cn(i > cur && "text-muted-foreground")}>{s}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </aside>

          <section className="relative p-5 lg:p-8">
            <AnimatePresence mode="wait">
              {step === "slot" && (
                <motion.div key="slot" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_200px]">
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="font-semibold">Pick a date</h2>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon-sm" onClick={() => setMonth((m) => (m === now.getMonth() ? m : (m + 11) % 12))} aria-label="Previous month">
                          <ChevronLeft />
                        </Button>
                        <span className="w-28 text-center text-sm font-medium">{new Date(year, month).toLocaleDateString("en-NG", { month: "long", year: "numeric" })}</span>
                        <Button variant="ghost" size="icon-sm" onClick={() => setMonth((m) => ((m - now.getMonth() + 12) % 12 >= 2 ? m : (m + 1) % 12))} aria-label="Next month">
                          <ChevronRight />
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
                      {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                        <span key={i} className="py-1">
                          {d}
                        </span>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {Array.from({ length: first }).map((_, i) => (
                        <span key={`e${i}`} />
                      ))}
                      {Array.from({ length: daysIn }, (_, i) => i + 1).map((d) => {
                        const dow = (first + d - 1) % 7;
                        const available = !(today && d < today) && slotsOn(d).length > 0 && dow >= 0;
                        const selected = d === day;
                        return (
                          <button
                            key={d}
                            disabled={!available}
                            onClick={() => {
                              setDay(d);
                              setTime(null);
                            }}
                            className={cn(
                              "relative grid aspect-square place-items-center rounded-xl text-sm font-medium tabular-nums transition-colors",
                              available ? "bg-secondary/70 text-primary hover:bg-secondary" : "text-muted-foreground/50",
                              selected && "bg-primary text-primary-foreground hover:bg-primary"
                            )}
                          >
                            {d}
                            {d === today && <span className="absolute bottom-1 size-1 rounded-full bg-current" />}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-4">
                      <Select value={tz} onValueChange={setTz}>
                        <SelectTrigger className="w-full sm:w-64">
                          <Globe className="size-4 text-muted-foreground" />
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from(new Set([tz, "Africa/Lagos", "Africa/Accra", "Africa/Nairobi", "Africa/Johannesburg", "Europe/London", "America/New_York"])).map((z) => (
                            <SelectItem key={z} value={z}>
                              {z}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="mt-1.5 text-xs text-muted-foreground">We detected your timezone automatically.</p>
                    </div>
                  </div>
                  <div>
                    <h2 className="mb-4 text-sm font-semibold">{day ? dateLabel : "Select a day"}</h2>
                    <div className="grid max-h-[380px] grid-cols-3 gap-2 overflow-y-auto pr-1 md:grid-cols-1">
                      {day && daySlots.length === 0 && <p className="col-span-full text-sm text-muted-foreground">No times left on this day.</p>}
                      {day &&
                        daySlots.map((slot) => slot.toISOString()).map((s, i) => (
                          <motion.div key={`${day}-${s}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} className="flex gap-1.5">
                            <button
                              onClick={() => setTime(s)}
                              className={cn(
                                "h-11 flex-1 rounded-lg border text-sm font-semibold tabular-nums transition-all",
                                time === s ? "border-primary bg-foreground text-background" : "border-primary/30 text-primary hover:border-primary"
                              )}
                            >
                              {to12(s)}
                            </button>
                            <AnimatePresence>
                              {time === s && (
                                <motion.div initial={{ width: 0, opacity: 0 }} animate={{ width: "auto", opacity: 1 }} exit={{ width: 0, opacity: 0 }} className="hidden overflow-hidden md:block">
                                  <Button className="h-11" onClick={() => setStep("details")}>
                                    Next
                                  </Button>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </motion.div>
                        ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {step === "details" && (
                <motion.div key="details" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} className="max-w-lg">
                  <h2 className="mb-1 text-lg font-semibold">Your details</h2>
                  <p className="mb-5 text-sm text-muted-foreground">No account needed. We&apos;ll send your confirmation and join link.</p>
                  <Form {...form}>
                    <form
                      id="details-form"
                      noValidate
                      className="grid gap-4"
                      onSubmit={submitDetails}
                    >
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Full name</FormLabel>
                            <FormControl>
                              <Input autoComplete="name" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                              <Input type="email" inputMode="email" autoComplete="email" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone (optional)</FormLabel>
                            <FormControl>
                              <Input type="tel" inputMode="tel" autoComplete="tel" placeholder="+234 803 123 4567" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="whatsapp"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-center gap-3 rounded-lg border p-3">
                            <FormControl>
                              <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                            </FormControl>
                            <div>
                              <FormLabel className="flex items-center gap-1.5">
                                <MessageCircle className="size-4 text-success" /> Send reminders on WhatsApp
                              </FormLabel>
                              <FormDescription>24 hours and 1 hour before, with your join link.</FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="focus"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>What would you like to focus on?</FormLabel>
                            <FormControl>
                              <Textarea {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </form>
                  </Form>
                </motion.div>
              )}

              {step === "pay" && (
                <motion.div key="pay" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} className="max-w-lg">
                  <h2 className="mb-1 text-lg font-semibold">Pay {formatMoney(event.price)}</h2>
                  <p className="mb-5 text-sm text-muted-foreground">Your slot is held for 15:00 minutes while you pay.</p>
                  <RadioGroup value={method} onValueChange={setMethod}>
                    {methods.map((m) => (
                      <RadioCard key={m.v} value={m.v} className="items-center">
                        <span className="grid size-10 place-items-center rounded-lg bg-muted">
                          <m.icon className="size-5" />
                        </span>
                        <span className="flex-1">
                          <span className="block text-sm font-medium">{m.label}</span>
                          <span className="block text-xs text-muted-foreground">{m.desc}</span>
                        </span>
                      </RadioCard>
                    ))}
                  </RadioGroup>
                  <AnimatePresence mode="wait">
                    {method === "transfer" && (
                      <motion.div key="t" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-xl border border-dashed bg-muted/40 p-4">
                        <div className="text-xs text-muted-foreground">Transfer exactly</div>
                        <div className="text-2xl font-semibold tabular-nums">{formatMoney(event.price)}</div>
                        <div className="mt-3 flex items-center justify-between rounded-lg bg-card p-3">
                          <div>
                            <div className="font-mono text-lg tracking-wider">9920 4417 83</div>
                            <div className="text-xs text-muted-foreground">Wema Bank · HowFar / {host.name}</div>
                          </div>
                          <Button size="icon-sm" variant="ghost" onClick={() => toast.success("Account number copied")} aria-label="Copy account number">
                            <Copy />
                          </Button>
                        </div>
                      </motion.div>
                    )}
                    {method === "ussd" && (
                      <motion.div key="u" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-xl border border-dashed bg-muted/40 p-4 text-center">
                        <div className="text-xs text-muted-foreground">Dial on the phone linked to your bank</div>
                        <div className="my-2 font-mono text-2xl font-bold tracking-wider">*737*000*8823#</div>
                        <Button variant="outline" size="sm" asChild>
                          <a href="tel:*737*000*8823%23">Tap to dial</a>
                        </Button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Lock className="size-3.5" /> Secured by Paystack. HowFar never stores your card.
                  </p>
                </motion.div>
              )}

              {step === "done" && (
                <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto flex max-w-md flex-col items-center py-6 text-center">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
                    className="grid size-16 place-items-center rounded-full bg-success text-success-foreground"
                  >
                    <Check className="size-8" strokeWidth={3} />
                  </motion.div>
                  <h2 className="mt-5 text-2xl font-semibold tracking-tight">You&apos;re booked!</h2>
                  <p className="mt-1 text-muted-foreground">
                    {event.title} with {host.name.split(" ")[0]}
                    <br />
                    {dateLabel} at {time && to12(time)} ({tz})
                  </p>
                  <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
                    <Button variant="outline" asChild>
                      <a href={calendarLinks().google} target="_blank" rel="noopener noreferrer">
                        <CalendarPlus /> Google Calendar
                      </a>
                    </Button>
                    <Button variant="outline" onClick={downloadIcs}>
                      <CalendarPlus /> Download .ics
                    </Button>
                  </div>
                  {bookingId && (
                    <Link href={`/room/${bookingId}`} className="pressable mt-3 w-full rounded-full bg-foreground py-3 text-center font-bold text-background">
                      Join the call at {time && to12(time)}
                    </Link>
                  )}
                  <p className="mt-6 text-sm text-muted-foreground">
                    Confirmation sent to your email{form.getValues("whatsapp") ? " and WhatsApp" : ""}.
                  </p>
                  <div className="mt-2 flex gap-4 text-sm">
                    <button className="text-primary hover:underline" onClick={() => setStep("slot")}>
                      Reschedule
                    </button>
                    <button className="text-muted-foreground hover:underline">Cancel</button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </Card>

        {/* Action bar: sticky at the bottom on mobile; aligned under the card on desktop */}
        {step !== "done" && (
          <div className="sticky bottom-0 z-10 -mx-4 mt-4 flex gap-2 border-t bg-background/90 px-4 py-3 pb-safe backdrop-blur md:static md:mx-0 md:justify-end md:border-0 md:bg-transparent md:p-0">
            {step !== "slot" && (
              <Button variant="outline" size="lg" onClick={() => setStep(step === "pay" ? "details" : "slot")}>
                Back
              </Button>
            )}
            {step === "slot" && (
              <Button size="lg" className="flex-1 md:hidden" disabled={!time} onClick={() => setStep("details")}>
                {time ? `Continue with ${to12(time)}` : "Pick a time"}
              </Button>
            )}
            {step === "details" && (
              <Button size="lg" className="flex-1 md:flex-none" onClick={submitDetails}>
                {paid ? "Continue to payment" : "Confirm booking"}
              </Button>
            )}
            {step === "pay" && (
              <Button
                size="lg"
                className="flex-1 md:flex-none"
                disabled={paying}
                onClick={async () => {
                  setPaying(true);
                  const ok = await book(method);
                  setPaying(false);
                  if (ok) setStep("done");
                }}
              >
                {paying ? (
                  <>
                    <Loader2 className="animate-spin" /> Confirming payment…
                  </>
                ) : method === "transfer" ? (
                  "I've sent the money"
                ) : (
                  `Pay ${formatMoney(event.price)}`
                )}
              </Button>
            )}
          </div>
        )}
        <PublicFooter />
      </div>
    </div>
  );
}
