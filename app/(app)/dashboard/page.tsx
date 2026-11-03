"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CalendarCheck2,
  Clock,
  Copy,
  HandCoins,
  Headphones,
  HeartHandshake,
  MapPin,
  Package,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  Video,
  Wallet,
  AlertTriangle,
  Share2,
  Timer,
  Briefcase,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers";
import { verticals, type Vertical } from "@/lib/verticals";
import { weekly } from "@/lib/mock-data";
import { useBookings, useSession } from "@/lib/data";
import { formatMoney, initials } from "@/lib/utils";
import { stagger, fadeUp } from "@/lib/motion";
import { StatCard } from "@/components/app/stat-card";
import { MiniBars } from "@/components/app/mini-bars";
import { BookingStatusBadge } from "@/components/app/status-badge";
import { FakeQR } from "@/components/app/qr";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const statsByVertical: Record<Vertical, { label: string; value: string; delta: number; icon: React.ComponentType<{ className?: string }>; hint: string }[]> = {
  church: [
    { label: "Sunday attendance", value: "331", delta: 8, icon: Users, hint: "vs last week" },
    { label: "Giving this month", value: formatMoney(95150000), delta: 12, icon: HandCoins, hint: "vs Oct" },
    { label: "First-time visitors", value: "24", delta: 33, icon: UserPlus, hint: "this month" },
    { label: "Cell group attendance", value: "78%", delta: -3, icon: HeartHandshake, hint: "avg rate" },
  ],
  coach: [
    { label: "Revenue (Nov)", value: formatMoney(168000000), delta: 14, icon: Wallet, hint: "vs Oct" },
    { label: "Sessions booked", value: "46", delta: 9, icon: CalendarCheck2, hint: "next 30 days" },
    { label: "Active packages", value: "17", delta: 6, icon: Package, hint: "38 credits left" },
    { label: "Client retention", value: "82%", delta: 4, icon: UserCheck, hint: "90-day" },
  ],
  hr: [
    { label: "Interviews this week", value: "31", delta: 11, icon: CalendarCheck2, hint: "across 4 panels" },
    { label: "Time-to-schedule", value: "6.2h", delta: -28, icon: Timer, hint: "faster" },
    { label: "No-show rate", value: "4%", delta: -2, icon: AlertTriangle, hint: "vs 6% last mo" },
    { label: "Training completion", value: "91%", delta: 5, icon: UserCheck, hint: "Q4 mandatory" },
  ],
  corporate: [
    { label: "Demos booked", value: "58", delta: 18, icon: Briefcase, hint: "round-robin" },
    { label: "Meeting hours", value: "342h", delta: -6, icon: Clock, hint: "this week" },
    { label: "Utilisation", value: "71%", delta: 3, icon: Users, hint: "sales team" },
    { label: "No-shows", value: "3", delta: -40, icon: AlertTriangle, hint: "vs last week" },
  ],
};

const aiInsight: Record<Vertical, { title: string; body: string; cta: string }> = {
  church: {
    title: "Pastoral care alert",
    body: "6 members of Lekki cell group have missed 3 weeks in a row. I drafted a caring check-in message for their leader to review.",
    cta: "Review draft",
  },
  coach: {
    title: "Package credits expiring",
    body: "Funke has 3 credits expiring in 10 days, and Kwame has 2. I drafted a friendly nudge with your next open slots.",
    cta: "Review nudges",
  },
  hr: {
    title: "Panel suggestion",
    body: "Backend Engineer, stage 2: Tolu, Ifeanyi and Grace are all free Thursday 2 to 4 PM. I can propose this panel to 8 candidates.",
    cta: "Review panel",
  },
  corporate: {
    title: "High no-show risk",
    body: "2 demos tomorrow have a high no-show risk. I'll send an extra WhatsApp reminder 2 hours before, if you approve.",
    cta: "Approve reminders",
  },
};

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function DashboardPage() {
  const { vertical } = useApp();
  const t = verticals[vertical];
  const { profile, live } = useSession();
  const { rows: bookings } = useBookings();
  const firstName = live ? (profile?.full_name?.split(" ")[0] ?? "there") : t.person.split(" ").pop();
  const handle = live ? (profile?.username ?? "") : t.person.toLowerCase().split(" ").pop();
  const upcoming = bookings
    .filter((b) => ["confirmed", "pending_payment", "pending_approval"].includes(b.status) && (!live || Date.parse(b.start) > Date.now() - 3600000))
    .slice(0, 6);
  const chart = vertical === "coach" || vertical === "corporate" ? weekly.revenue : weekly.attendance;
  const insight = aiInsight[vertical];

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-6">
      <motion.div variants={fadeUp} className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">
          {new Date().toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {greeting()}, {firstName} 👋🏾
        </h1>
      </motion.div>

      {/* Next up: the most important thing on the screen */}
      <motion.div variants={fadeUp}>
        <Card className="relative overflow-hidden border-0 bg-primary text-primary-foreground">
          <div className="pointer-events-none absolute -top-16 -right-10 size-64 rounded-full bg-accent/25 blur-2xl" />
          <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="flex-1 space-y-2">
              <Badge className="bg-white/15 text-white">
                <span className="size-1.5 animate-pulse rounded-full bg-accent" /> Starts in 12 min
              </Badge>
              <h2 className="text-xl font-semibold sm:text-2xl">
                {vertical === "church" ? "Midweek Bible Study" : vertical === "hr" ? "Backend Engineer: Panel interview" : vertical === "corporate" ? "Q4 Town hall" : "1:1 Coaching with Amina Bello"}
              </h2>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-primary-foreground/80">
                <span className="flex items-center gap-1.5">
                  <Clock className="size-4" /> 2:00 to 3:00 PM WAT
                </span>
                <span className="flex items-center gap-1.5">
                  <Users className="size-4" /> {vertical === "church" ? "60 expected" : vertical === "corporate" ? "240 expected" : "2 people"}
                </span>
                <span className="flex items-center gap-1.5">
                  <Headphones className="size-4" /> Lobby music on
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button asChild size="lg" variant="accent" className="flex-1 sm:flex-none">
                <Link href="/room/live-demo">
                  <Video /> Start {t.meeting.toLowerCase()}
                </Link>
              </Button>
              <Button size="lg" variant="stage" aria-label="Copy invite link" onClick={() => toast.success("Join link copied")}>
                <Copy />
              </Button>
            </div>
          </div>
        </Card>
      </motion.div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {statsByVertical[vertical].map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <motion.div variants={fadeUp} className="lg:col-span-2">
          <Card className="h-full">
            <CardHeader className="flex-row items-start justify-between">
              <div>
                <CardTitle>{vertical === "coach" || vertical === "corporate" ? "Revenue, last 12 weeks" : "Attendance, last 12 weeks"}</CardTitle>
                <CardDescription>
                  {vertical === "church" ? "Attendance rose 12% this month, driven by the Lekki cell groups." : "Up 14% on last month, mostly from 6-session packages."}
                  <span className="ml-1 inline-flex items-center gap-1 text-primary">
                    <Sparkles className="size-3" /> AI summary
                  </span>
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <MiniBars data={chart} labels={chart.map((_, i) => `W${i + 1}`)} className="h-44 sm:h-52" />
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={fadeUp} className="space-y-4">
          <Card className="border-primary/25 bg-secondary/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground">
                  <Sparkles className="size-4" />
                </span>
                {insight.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{insight.body}</p>
              <div className="flex gap-2">
                <Button size="sm" asChild>
                  <Link href="/messages">{insight.cta}</Link>
                </Button>
                <Button size="sm" variant="ghost">
                  Dismiss
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">AI drafts. Nothing is sent until you approve it.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Your booking page</CardTitle>
              <CardDescription>howfar.app/{handle}</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center gap-4">
              <FakeQR seed={handle || vertical} className="size-24 border" />
              <div className="flex flex-1 flex-col gap-2">
                <Button size="sm" variant="outline" onClick={() => toast.success("Link copied")}>
                  <Copy /> Copy link
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/book/${live ? handle : "tunde"}`}>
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
              <CardDescription>Times shown in Africa/Lagos (WAT)</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/bookings">
                View all <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="px-2 sm:px-5">
            {upcoming.length === 0 && <p className="px-3 py-6 text-sm text-muted-foreground">No upcoming bookings yet. Share your link to get your first one.</p>}
            <ul className="divide-y">
              {upcoming.map((b) => {
                const d = new Date(b.start);
                return (
                  <li key={b.id} className="flex items-center gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-muted/50">
                    <div className="w-12 shrink-0 text-center">
                      <div className="text-[11px] font-medium text-muted-foreground uppercase">{d.toLocaleDateString("en-NG", { weekday: "short" })}</div>
                      <div className="text-lg font-semibold tabular-nums">{d.getDate()}</div>
                    </div>
                    <Avatar className="hidden sm:flex">
                      <AvatarFallback>{initials(b.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium">{b.name}</span>
                        {b.noShowRisk === "high" && (
                          <Badge variant="warning" className="hidden sm:inline-flex">
                            <Sparkles /> High no-show risk
                          </Badge>
                        )}
                      </div>
                      <div className="truncate text-sm text-muted-foreground">
                        {b.event} · {d.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" })}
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

      <motion.div variants={fadeUp} className="flex items-center gap-2 text-xs text-muted-foreground">
        <MapPin className="size-3.5" /> Use the workspace switcher to preview the Church, Coach, HR and Company dashboards.
      </motion.div>
    </motion.div>
  );
}
