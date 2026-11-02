"use client";
import Link from "next/link";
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

const upcoming = [
  { id: "m1", title: "Midweek Bible Study", when: "Today · 7:00 PM", people: 60, series: "Weekly · Tue", live: true },
  { id: "m2", title: "Sunday Service: Lekki Campus", when: "Sun 9 Nov · 9:00 AM", people: 320, series: "Weekly · Sun" },
  { id: "m3", title: "Lekki Cell Group", when: "Thu 6 Nov · 6:30 PM", people: 14, series: "Weekly · Thu" },
  { id: "m4", title: "Volunteer briefing: Media team", when: "Sat 8 Nov · 4:00 PM", people: 9 },
];
const past = [
  { id: "m9", title: "Sunday Service: Lekki Campus", when: "Sun 2 Nov", attended: 331, expected: 360, summary: "approved", recording: "1h 42m" },
  { id: "m8", title: "Midweek Bible Study", when: "Tue 28 Oct", attended: 54, expected: 60, summary: "draft", recording: "58m" },
  { id: "m7", title: "Lekki Cell Group", when: "Thu 30 Oct", attended: 11, expected: 14, summary: "none" },
];

export default function MeetingsPage() {
  const { vertical } = useApp();
  const t = verticals[vertical];
  return (
    <div>
      <PageHeader
        title={t.meetings}
        description="Rooms work in the browser, on low data, with audio-only fallback."
        actions={
          <NewActionSheet>
            <Button>
              <Radio /> Start instant {t.meeting.toLowerCase()}
            </Button>
          </NewActionSheet>
        }
      />
      <Tabs defaultValue="upcoming">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="past">Past</TabsTrigger>
          <TabsTrigger value="series">Series</TabsTrigger>
        </TabsList>
        <TabsContent value="upcoming">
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
                    <Link href="/room/live-demo">{m.live ? "Join" : "Open"}</Link>
                  </Button>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </TabsContent>
        <TabsContent value="past">
          <Card className="divide-y overflow-hidden">
            {past.map((m) => (
              <Link key={m.id} href={`/meetings/${m.id}`} className="flex items-center gap-4 p-4 transition-colors hover:bg-muted/40">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{m.title}</div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{m.when}</span>
                    <span>
                      {m.attended}/{m.expected} attended
                    </span>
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
