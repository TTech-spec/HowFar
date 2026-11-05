"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useBookings } from "@/lib/data";
import { useMeetings, startInstantMeeting } from "@/lib/meetings";
import { motion } from "framer-motion";
import { ChevronRight, FileText, Mic, Repeat, Users, Video, Radio } from "lucide-react";
import { useApp } from "@/components/providers";
import { verticals } from "@/lib/verticals";
import { stagger, fadeUp } from "@/lib/motion";
import { PageHeader } from "@/components/app/page-header";
import { NewActionSheet } from "@/components/app/new-action-sheet";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Up = { id: string; title: string; when: string; people: number; series?: string; live?: boolean; href?: string };
const demoUpcoming: Up[] = [
  { id: "m1", title: "Midweek Bible Study", when: "Today · 7:00 PM", people: 60, series: "Weekly · Tue", live: true },
  { id: "m2", title: "Sunday Service: Lekki Campus", when: "Sun 9 Nov · 9:00 AM", people: 320, series: "Weekly · Sun" },
  { id: "m3", title: "Lekki Cell Group", when: "Thu 6 Nov · 6:30 PM", people: 14, series: "Weekly · Thu" },
  { id: "m4", title: "Volunteer briefing: Media team", when: "Sat 8 Nov · 4:00 PM", people: 9 },
];
type Past = { id: string; title: string; when: string; attended: number; expected: number; summary: string; recording?: string; href?: string };
const demoPast: Past[] = [
  { id: "m9", title: "Sunday Service: Lekki Campus", when: "Sun 2 Nov", attended: 331, expected: 360, summary: "approved", recording: "1h 42m" },
  { id: "m8", title: "Midweek Bible Study", when: "Tue 28 Oct", attended: 54, expected: 60, summary: "draft", recording: "58m" },
  { id: "m7", title: "Lekki Cell Group", when: "Thu 30 Oct", attended: 11, expected: 14, summary: "none" },
];

export default function MeetingsPage() {
  const { vertical } = useApp();
  const t = verticals[vertical];
  const router = useRouter();
  const bookings = useBookings();
  const meetings = useMeetings();
  const live = meetings.live;
  const [starting, setStarting] = React.useState(false);
  const fmt = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

  const upcoming: Up[] = live
    ? bookings.rows
        .filter((b) => b.status !== "cancelled" && new Date(b.start).getTime() > Date.now() - 60 * 60 * 1000)
        .sort((a, b) => +new Date(a.start) - +new Date(b.start))
        .map((b) => {
          const start = new Date(b.start).getTime();
          return { id: b.id, title: `${b.event} · ${b.name}`, when: fmt(b.start), people: 2, live: Math.abs(start - Date.now()) < 15 * 60 * 1000, href: `/room/${b.id}` };
        })
    : demoUpcoming;
  const past: Past[] = live
    ? meetings.rows
        .filter((m) => m.ended_at || m.started_at)
        .map((m) => ({ id: m.room, title: m.title, when: fmt(m.started_at ?? m.created_at), attended: 0, expected: 0, summary: "none", href: `/attendance?room=${m.room}` }))
    : demoPast;

  async function instant() {
    if (!meetings.userId) return router.push("/room/live-demo");
    setStarting(true);
    try {
      const room = await startInstantMeeting(meetings.userId, `Instant ${t.meeting.toLowerCase()}`);
      router.push(`/room/${room}`);
    } catch (e) {
      toast.error("Couldn’t start the room", { description: (e as Error).message });
      setStarting(false);
    }
  }
  return (
    <div>
      <PageHeader
        title={t.meetings}
        description="Rooms work in the browser, on low data, with audio-only fallback."
        actions={
          <div className="flex gap-2">
            <NewActionSheet>
              <Button variant="outline">New</Button>
            </NewActionSheet>
            <Button onClick={instant} disabled={starting}>
              <Radio /> {starting ? "Starting…" : `Start instant ${t.meeting.toLowerCase()}`}
            </Button>
          </div>
        }
      />
      <Tabs defaultValue="upcoming">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="past">Past</TabsTrigger>
          <TabsTrigger value="series">Series</TabsTrigger>
        </TabsList>
        <TabsContent value="upcoming">
          {upcoming.length === 0 && <Card className="p-8 text-center text-sm text-muted-foreground">No upcoming bookings yet. Share your booking link, or start an instant room.</Card>}
          <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {upcoming.map((m) => (
              <motion.div key={m.id} variants={fadeUp}>
                <Card className="flex items-center gap-4 p-4">
                  <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${m.live ? "bg-destructive text-white" : "bg-secondary text-primary"}`}>
                    {m.live ? <Radio className="size-5" /> : <Video className="size-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{m.title}</span>
                      {m.live && <Badge variant="live">LIVE</Badge>}
                    </div>
                    <div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                      <span>{m.when}</span>
                      <span className="flex items-center gap-1">
                        <Users className="size-3" /> {m.people}
                      </span>
                      {m.series && (
                        <span className="flex items-center gap-1">
                          <Repeat className="size-3" /> {m.series}
                        </span>
                      )}
                    </div>
                  </div>
                  <Button size="sm" variant={m.live ? "default" : "outline"} asChild>
                    <Link href={m.href ?? "/room/live-demo"}>{m.live ? "Join" : "Open"}</Link>
                  </Button>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </TabsContent>
        <TabsContent value="past">
          {past.length === 0 && <Card className="p-8 text-center text-sm text-muted-foreground">Rooms you host show up here once someone joins.</Card>}
          <Card className="divide-y overflow-hidden">
            {past.map((m) => (
              <Link key={m.id} href={m.href ?? `/meetings/${m.id}`} className="flex items-center gap-4 p-4 transition-colors hover:bg-muted/40">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{m.title}</div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{m.when}</span>
                    {m.expected > 0 ? (
                      <span>
                        {m.attended}/{m.expected} attended
                      </span>
                    ) : (
                      <span>View attendance</span>
                    )}
                    {m.recording && (
                      <span className="flex items-center gap-1">
                        <Mic className="size-3" /> {m.recording}
                      </span>
                    )}
                  </div>
                </div>
                {m.summary === "approved" && (
                  <Badge variant="success">
                    <FileText /> Summary sent
                  </Badge>
                )}
                {m.summary === "draft" && (
                  <Badge variant="accent">
                    <FileText /> Draft to review
                  </Badge>
                )}
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            ))}
          </Card>
        </TabsContent>
        <TabsContent value="series">
          <Card className="p-8 text-center text-sm text-muted-foreground">Recurring series (RRULE) with a persistent room link. Attendance, chat, polls and Q&amp;A are saved per occurrence.</Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
