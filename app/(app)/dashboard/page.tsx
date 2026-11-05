"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, CalendarCheck2, CalendarX2, Clock, Copy, Radio, Share2, Users, Video } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers";
import { verticals } from "@/lib/verticals";
import { useBookings, useSession } from "@/lib/data";
import { useMeetings, startInstantMeeting } from "@/lib/meetings";
import { formatMoney, initials } from "@/lib/utils";
import { stagger, fadeUp } from "@/lib/motion";
import { StatCard } from "@/components/app/stat-card";
import { MiniBars } from "@/components/app/mini-bars";
import { BookingStatusBadge } from "@/components/app/status-badge";
import { QRCode } from "@/components/app/qr";
import { InstallAppButton } from "@/components/install-app";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
const DAY = 86400000;
const active = ["confirmed", "pending_payment", "pending_approval"];

export default function DashboardPage() {
  const router = useRouter();
  const { vertical } = useApp();
  const t = verticals[vertical];
  const { profile } = useSession();
  const { rows: bookings, loading } = useBookings();
  const meetings = useMeetings();
  const [starting, setStarting] = React.useState(false);
  // Greeting, dates and "starts in" depend on the viewer's clock and timezone: render them in the browser only.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const firstName = profile?.full_name?.split(" ")[0] ?? "there";
  const handle = profile?.username ?? "";
  const link = typeof window !== "undefined" && handle ? `${window.location.origin}/book/${handle}` : "";
  const tz = profile?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  const now = Date.now();
  const upcoming = bookings.filter((b) => active.includes(b.status) && Date.parse(b.start) > now - 3600000).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const next = upcoming[0];
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const thisMonth = bookings.filter((b) => Date.parse(b.start) >= monthStart && b.status !== "cancelled");
  const cancelled = bookings.filter((b) => Date.parse(b.start) >= monthStart && (b.status === "cancelled" || b.status === "no_show")).length;
  const next30 = upcoming.filter((b) => Date.parse(b.start) < now + 30 * DAY).length;

  // Bookings per week: 6 weeks back and 6 weeks ahead (by meeting date).
  const weekStart = (() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - d.getDay());
    return d.getTime();
  })();
  const weekStarts = Array.from({ length: 12 }, (_, i) => weekStart + (i - 6) * 7 * DAY);
  const weeks = weekStarts.map((w) => bookings.filter((b) => b.status !== "cancelled" && Date.parse(b.start) >= w && Date.parse(b.start) < w + 7 * DAY).length);
  const weekLabels = weekStarts.map((w, i) => (i === 6 ? "This wk" : new Date(w).toLocaleDateString(undefined, { day: "numeric", month: "short" })));

  const stats = [
    { label: "Upcoming", value: String(next30), icon: CalendarCheck2, hint: "next 30 days" },
    { label: "Booked this month", value: String(thisMonth.length), icon: Users, hint: new Date().toLocaleDateString(undefined, { month: "long" }) },
    { label: `${t.meetings} hosted`, value: String(meetings.rows.filter((m) => m.started_at).length), icon: Video, hint: "all time" },
    { label: "Cancelled / no-show", value: String(cancelled), icon: CalendarX2, hint: "this month" },
  ];

  async function instant() {
    if (!meetings.userId) return;
    setStarting(true);
    try {
      router.push(`/room/${await startInstantMeeting(meetings.userId, `Instant ${t.meeting.toLowerCase()}`)}`);
    } catch (e) {
      toast.error("Couldn’t start the room", { description: (e as Error).message });
      setStarting(false);
    }
  }
  function copy(text: string, msg: string) {
    navigator.clipboard.writeText(text).then(() => toast.success(msg));
  }
  const mins = next ? Math.round((Date.parse(next.start) - now) / 60000) : 0;
  const startsIn = !next ? "" : mins <= 0 ? "Happening now" : mins < 60 ? `Starts in ${mins} min` : mins < 1440 ? `Starts in ${Math.round(mins / 60)}h` : new Date(next.start).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });

  if (!mounted) return <div className="min-h-[60vh]" aria-busy="true" />;

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={fadeUp} className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {greeting()}, {firstName} 👋🏾
        </h1>
      </motion.div>

      <motion.div variants={fadeUp}>
        <Card className="relative overflow-hidden border-0 bg-primary text-primary-foreground">
          <div className="pointer-events-none absolute -top-16 -right-10 size-64 rounded-full bg-accent/25 blur-2xl" />
          <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
            {next ? (
              <div className="flex-1 space-y-2">
                <Badge className="bg-white/15 text-white">
                  <span className="size-1.5 animate-pulse rounded-full bg-accent" /> {startsIn}
                </Badge>
                <h2 className="text-xl font-semibold sm:text-2xl">
                  {next.event} with {next.name}
                </h2>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-primary-foreground/80">
                  <span className="flex items-center gap-1.5">
                    <Clock className="size-4" /> {new Date(next.start).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12: true })}
                  </span>
                  <span className="flex items-center gap-1.5">{next.email}</span>
                </div>
              </div>
            ) : (
              <div className="flex-1 space-y-2">
                <h2 className="text-xl font-semibold sm:text-2xl">{loading ? "Loading…" : "Nothing booked yet"}</h2>
                <p className="text-sm text-primary-foreground/80">Share your booking link, or start a room right now.</p>
              </div>
            )}
            <div className="flex gap-2">
              {next ? (
                <>
                  <Button asChild size="lg" variant="accent" className="flex-1 sm:flex-none">
                    <Link href={`/room/${next.id}`}>
                      <Video /> Join
                    </Link>
                  </Button>
                  <Button size="lg" variant="stage" aria-label="Copy join link" onClick={() => copy(`${window.location.origin}/room/${next.id}`, "Join link copied")}>
                    <Copy />
                  </Button>
                </>
              ) : (
                <Button size="lg" variant="accent" onClick={instant} disabled={starting} className="flex-1 sm:flex-none">
                  <Radio /> {starting ? "Starting…" : `Start instant ${t.meeting.toLowerCase()}`}
                </Button>
              )}
            </div>
          </div>
        </Card>
      </motion.div>

      <InstallAppButton className="flex w-full items-center gap-3 rounded-2xl border-[1.5px] bg-card p-3 text-left transition-colors hover:bg-muted">
        <img src="/icons/icon-192.png" alt="" className="size-11 rounded-xl" />
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Install HowFar on your phone</span>
          <span className="block text-sm text-muted-foreground">Open it from your home screen like any app.</span>
        </span>
        <span className="rounded-full bg-foreground px-4 py-2 text-sm font-bold text-background">Install</span>
      </InstallAppButton>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <motion.div variants={fadeUp} className="lg:col-span-2">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Bookings by week</CardTitle>
              <CardDescription>{weeks.slice(6).reduce((a, b) => a + b, 0)} coming up in the next 6 weeks</CardDescription>
            </CardHeader>
            <CardContent>
              <MiniBars data={weeks} labels={weekLabels} className="h-44 sm:h-52" />
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={fadeUp}>
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Your booking page</CardTitle>
              <CardDescription>{link ? link.replace(/^https?:\/\//, "") : "Pick a username in Settings"}</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center gap-4">
              {link ? (
                <a href={link} target="_blank" rel="noreferrer" aria-label="Open booking page">
                  <QRCode value={link} label={`QR code for ${link}`} className="size-24 border" />
                </a>
              ) : (
                <div className="grid size-24 place-items-center rounded-lg border text-center text-[11px] text-muted-foreground">Set a username</div>
              )}
              <div className="flex flex-1 flex-col gap-2">
                <Button size="sm" variant="outline" disabled={!link} onClick={() => copy(link, "Link copied")}>
                  <Copy /> Copy link
                </Button>
                <Button size="sm" variant="outline" asChild disabled={!handle}>
                  <Link href={handle ? `/book/${handle}` : "/settings"}>
                    <Share2 /> Preview
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <motion.div variants={fadeUp}>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming {t.meetings.toLowerCase()}</CardTitle>
              <CardDescription>Times shown in {tz}</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/bookings">
                View all <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="px-2 sm:px-5">
            {!loading && upcoming.length === 0 && <p className="px-3 py-6 text-sm text-muted-foreground">No upcoming bookings yet. Share your link to get your first one.</p>}
            <ul className="divide-y">
              {upcoming.slice(0, 6).map((b) => {
                const d = new Date(b.start);
                return (
                  <li key={b.id} className="flex items-center gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-muted/50">
                    <div className="w-12 shrink-0 text-center">
                      <div className="text-[11px] font-medium text-muted-foreground uppercase">{d.toLocaleDateString(undefined, { weekday: "short" })}</div>
                      <div className="text-lg font-semibold tabular-nums">{d.getDate()}</div>
                    </div>
                    <Avatar className="hidden sm:flex">
                      <AvatarFallback>{initials(b.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{b.name}</div>
                      <div className="truncate text-sm text-muted-foreground">
                        {b.event} · {d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12: true })}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <BookingStatusBadge status={b.status} />
                      {b.amount > 0 && <span className="text-xs text-muted-foreground tabular-nums">{formatMoney(b.amount)}</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
