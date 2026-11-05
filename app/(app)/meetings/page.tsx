"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useBookings } from "@/lib/data";
import { useMeetings, startInstantMeeting, meetingUrl } from "@/lib/meetings";
import { CreateLink } from "@/components/app/create-link";
import { motion } from "framer-motion";
import { ChevronRight, Copy, FileText, Link2, Mic, Video, Radio } from "lucide-react";
import { useApp } from "@/components/providers";
import { verticals } from "@/lib/verticals";
import { stagger, fadeUp } from "@/lib/motion";
import { PageHeader } from "@/components/app/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Up = { id: string; title: string; when: string; sort: number; people?: number; series?: string; live?: boolean; href?: string; link?: string };
type Past = { id: string; title: string; when: string; attended: number; expected: number; summary: string; recording?: string; href?: string };

export default function MeetingsPage() {
  const { vertical } = useApp();
  const t = verticals[vertical];
  const router = useRouter();
  const bookings = useBookings();
  const meetings = useMeetings();
  const live = meetings.live;
  const [starting, setStarting] = React.useState(false);
  const fmt = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

  const links: Up[] = meetings.rows
    .filter((m) => !m.booking_id && !m.ended_at && (!m.scheduled_for || Date.parse(m.scheduled_for) > Date.now() - 3 * 60 * 60 * 1000))
    .map((m) => ({ id: m.room, title: m.title, when: m.scheduled_for ? fmt(m.scheduled_for) : "Anytime", sort: m.scheduled_for ? Date.parse(m.scheduled_for) : Date.parse(m.created_at), live: !!m.started_at, href: `/room/${m.room}`, link: meetingUrl(m.room) }));
  const upcoming: Up[] = live
    ? [...bookings.rows
        .filter((b) => b.status !== "cancelled" && new Date(b.start).getTime() > Date.now() - 60 * 60 * 1000)
        .sort((a, b) => +new Date(a.start) - +new Date(b.start))
        .map((b) => {
          const start = new Date(b.start).getTime();
          return { id: b.id, title: `${b.event} · ${b.name}`, when: fmt(b.start), sort: start, people: 2, live: Math.abs(start - Date.now()) < 15 * 60 * 1000, href: `/room/${b.id}`, link: meetingUrl(b.id) };
        }), ...links].sort((a, b) => a.sort - b.sort)
    : [];
  const past: Past[] = live
    ? meetings.rows
        .filter((m) => m.ended_at || m.started_at)
        .map((m) => ({ id: m.room, title: m.title, when: fmt(m.started_at ?? m.created_at), attended: 0, expected: 0, summary: "none", href: `/attendance?room=${m.room}` }))
    : [];

  async function instant() {
    if (!meetings.userId) return void toast.error("Log in to start a meeting");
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
        description="Create a link, share it, meet."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={instant} disabled={starting}>
              <Radio /> {starting ? "Starting…" : "Start now"}
            </Button>
            <CreateLink hostId={meetings.userId} onCreated={meetings.reload}>
              <Button>
                <Link2 /> Create link
              </Button>
            </CreateLink>
          </div>
        }
      />
      <Tabs defaultValue="upcoming">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="past">Past</TabsTrigger>
        </TabsList>
        <TabsContent value="upcoming">
          {upcoming.length === 0 && <Card className="p-8 text-center text-sm text-muted-foreground">Nothing coming up. Create a link to invite people.</Card>}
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

                    </div>
                  </div>
                  {m.link && (
                    <Button size="icon-sm" variant="ghost" aria-label="Copy link" onClick={() => navigator.clipboard.writeText(m.link!).then(() => toast.success("Link copied"))}>
                      <Copy />
                    </Button>
                  )}
                  <Button size="sm" variant={m.live ? "default" : "outline"} asChild>
                    <Link href={m.href ?? "/meetings"}>Join</Link>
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
      </Tabs>
    </div>
  );
}
