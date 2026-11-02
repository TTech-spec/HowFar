"use client";
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  ListChecks,
  Mail,
  MessageCircleQuestion,
  Pencil,
  Play,
  Quote,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  ChartColumn,
} from "lucide-react";
import { toast } from "sonner";
import { poll, questions } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";

const actions = [
  { owner: "Bro. Kunle", task: "Share cell-group map for Lekki and Ajah", due: "Fri 7 Nov" },
  { owner: "Sis. Ada", task: "Upload sermon slides to the members' portal", due: "Wed 5 Nov" },
  { owner: "Pastor Grace", task: "Follow up with 24 first-time visitors", due: "Sat 8 Nov" },
];

const chapters = [
  { t: "00:00", label: "Welcome & lobby worship" },
  { t: "12:40", label: "Announcements: building fund" },
  { t: "21:15", label: "Teaching: Faith that works (James 2)" },
  { t: "58:02", label: "Q&A and prayer" },
];

export default function MeetingDetailPage() {
  const [approved, setApproved] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [summary, setSummary] = React.useState(
    "Pastor Grace taught from James 2:14–26 on faith that shows up in action. The congregation was encouraged to join a cell group close to home, and the building fund reached 31% of its ₦50m goal. Visitors were welcomed and invited to the newcomers' lunch."
  );
  const [done, setDone] = React.useState<number[]>([]);

  return (
    <div>
      <div className="mb-6 flex items-start gap-3">
        <Button variant="ghost" size="icon" asChild aria-label="Back">
          <Link href="/meetings">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Sunday Service: Lekki Campus</h1>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Clock className="size-4" /> Sun 2 Nov · 9:00 to 10:42 AM WAT
            </span>
            <span className="flex items-center gap-1.5">
              <Users className="size-4" /> 331 of 360 attended
            </span>
          </div>
        </div>
        <Button variant="outline" size="sm" className="hidden sm:inline-flex">
          <Download /> Report PDF
        </Button>
      </div>

      <Tabs defaultValue="summary">
        <TabsList>
          <TabsTrigger value="summary">
            <Sparkles /> Summary
          </TabsTrigger>
          <TabsTrigger value="recording">
            <Play /> Recording
          </TabsTrigger>
          <TabsTrigger value="engagement">
            <ChartColumn /> Polls &amp; Q&amp;A
          </TabsTrigger>
        </TabsList>

        <TabsContent value="summary">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-4">
              <Card className={cn("transition-colors", approved ? "border-success/40" : "border-accent/60")}>
                <CardHeader className="flex-row items-start justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <BookOpen className="size-5 text-primary" /> Teaching notes
                    </CardTitle>
                    <CardDescription>Church template · generated from the transcript</CardDescription>
                  </div>
                  <AnimatePresence mode="wait">
                    {approved ? (
                      <motion.div key="a" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                        <Badge variant="success">
                          <CheckCircle2 /> Approved
                        </Badge>
                      </motion.div>
                    ) : (
                      <motion.div key="d" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                        <Badge variant="accent">Draft</Badge>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </CardHeader>
                <CardContent className="space-y-5">
                  {editing ? (
                    <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} className="min-h-32" />
                  ) : (
                    <p className="leading-relaxed">{summary}</p>
                  )}

                  <div>
                    <h3 className="mb-2 text-sm font-semibold">Key points</h3>
                    <ul className="space-y-1.5 text-sm text-muted-foreground">
                      {["Faith without works is dead (James 2:17)", "Abraham and Rahab: faith proven in action", "Cell groups are where faith gets practical"].map((k) => (
                        <li key={k} className="flex gap-2">
                          <Check className="mt-0.5 size-4 shrink-0 text-primary" /> {k}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="mb-2 text-sm font-semibold">Scriptures referenced</h3>
                    <div className="flex flex-wrap gap-2">
                      {["James 2:14–26", "Hebrews 11:31", "Genesis 22:1–14", "Galatians 5:6"].map((s) => (
                        <Badge key={s} variant="secondary">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2 text-sm font-semibold">Discussion questions for cell groups</h3>
                    <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                      <li>Where is your faith being tested by action this week?</li>
                      <li>What is one practical way our cell can serve Lekki this month?</li>
                    </ol>
                  </div>

                  <div className="flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
                    <Quote className="mt-0.5 size-3.5 shrink-0" />
                    Every point links back to the transcript. Check anything that looks off before you approve.
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ListChecks className="size-5 text-primary" /> Action items
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {actions.map((a, i) => (
                    <label key={a.task} className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/40">
                      <Checkbox checked={done.includes(i)} onCheckedChange={(c) => setDone((d) => (c ? [...d, i] : d.filter((x) => x !== i)))} className="mt-0.5" />
                      <div className="flex-1">
                        <div className={cn("text-sm font-medium", done.includes(i) && "text-muted-foreground line-through")}>{a.task}</div>
                        <div className="text-xs text-muted-foreground">
                          {a.owner} · due {a.due}
                        </div>
                      </div>
                    </label>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Approval rail: sticky on desktop, bottom bar on mobile */}
            <div className="space-y-4">
              <Card className="lg:sticky lg:top-24">
                <CardHeader>
                  <CardTitle className="text-base">Review &amp; send</CardTitle>
                  <CardDescription>AI drafts it, you approve it. Nothing goes to members without your OK.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button variant="outline" className="w-full justify-start" onClick={() => setEditing((e) => !e)}>
                    <Pencil /> {editing ? "Done editing" : "Edit summary"}
                  </Button>
                  <Button
                    className="w-full justify-start"
                    variant={approved ? "secondary" : "default"}
                    onClick={() => {
                      setApproved(true);
                      setEditing(false);
                      toast.success("Summary approved");
                    }}
                  >
                    <CheckCircle2 /> {approved ? "Approved" : "Approve summary"}
                  </Button>
                  <Button className="w-full justify-start" variant="accent" disabled={!approved} onClick={() => toast.success("Recap drafted", { description: "Review the email before it goes to 331 attendees" })}>
                    <Mail /> Send recap to attendees
                  </Button>
                  <div className="mt-3 space-y-1.5 border-t pt-3 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="size-3.5 text-success" /> Consent banner shown · 331 acknowledged
                    </div>
                    <div className="flex items-center gap-1.5">
                      <FileText className="size-3.5" /> Transcript kept for 90 days (org policy)
                    </div>
                    <button className="flex items-center gap-1.5 text-destructive hover:underline">
                      <Trash2 className="size-3.5" /> Delete transcript
                    </button>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">AI usage</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Progress value={46} />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>276 of 600 transcription mins</span>
                    <span>Nov</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="recording">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <Card className="overflow-hidden">
              <div className="relative grid aspect-video place-items-center bg-stage">
                <button className="grid size-16 place-items-center rounded-full bg-white/15 text-white backdrop-blur transition-transform hover:scale-105" aria-label="Play recording">
                  <Play className="size-7 fill-current" />
                </button>
                <Badge className="absolute top-3 left-3 bg-black/50 text-white">Voice only · 38 MB</Badge>
              </div>
              <div className="p-4 text-xs text-muted-foreground">Recorded without the music track. The download link expires in 7 days.</div>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Chapters</CardTitle>
                <CardDescription>Jump to a section to save data.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1">
                {chapters.map((c) => (
                  <button key={c.t} className="flex w-full items-center gap-3 rounded-lg p-2 text-left text-sm hover:bg-muted">
                    <span className="font-mono text-xs text-primary">{c.t}</span> {c.label}
                  </button>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="engagement">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{poll.question}</CardTitle>
                <CardDescription>344 responses · closed</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {poll.options.map((o) => {
                  const pct = Math.round((o.votes / 344) * 100);
                  return (
                    <div key={o.label}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span>{o.label}</span>
                        <span className="font-medium tabular-nums">{pct}%</span>
                      </div>
                      <Progress value={pct} />
                    </div>
                  );
                })}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MessageCircleQuestion className="size-4" /> Questions
                </CardTitle>
                <CardDescription>1 unanswered. A follow-up email is drafted.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {questions.map((q) => (
                  <div key={q.id} className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                    <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-semibold tabular-nums">▲ {q.votes}</span>
                    <span className="flex-1">{q.text}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
