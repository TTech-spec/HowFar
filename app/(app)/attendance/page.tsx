"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCheck, Download, Search, Sparkles, UserPlus, History, AlertCircle, Link2 } from "lucide-react";
import { toast } from "sonner";
import { roster as seed, type AttendanceStatus } from "@/lib/mock-data";
import { useMeetings, loadAttendance, saveAttendanceStatus } from "@/lib/meetings";
import { cn, initials } from "@/lib/utils";
import { useApp } from "@/components/providers";
import { verticals } from "@/lib/verticals";
import { PageHeader } from "@/components/app/page-header";
import { attendanceStyles } from "@/components/app/status-badge";
import { FakeQR } from "@/components/app/qr";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const statuses: AttendanceStatus[] = ["present", "late", "absent", "excused"];
const short: Record<AttendanceStatus, string> = { present: "P", late: "L", absent: "A", excused: "E", unmarked: "" };

/**
 * One-tap register (§6.11). Goal: attendance takes seconds.
 * Mobile: big tap targets (P / L / A / E) per row, sticky counter.
 * Desktop: same rows plus a right rail with check-in code/QR and AI insights.
 */
export default function AttendancePage() {
  const { vertical } = useApp();
  const t = verticals[vertical];
  const [rows, setRows] = React.useState(seed);
  const [q, setQ] = React.useState("");
  const meetings = useMeetings();
  const [room, setRoom] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!meetings.live || meetings.loading) return;
    const fromUrl = new URLSearchParams(window.location.search).get("room");
    setRoom((cur) => cur ?? fromUrl ?? meetings.rows[0]?.room ?? null);
  }, [meetings.live, meetings.loading, meetings.rows]);
  React.useEffect(() => {
    if (!meetings.live) return;
    if (!room) return setRows([]);
    loadAttendance(room).then((list) =>
      setRows(
        list.map((a) => ({
          id: a.id,
          name: a.display_name,
          status: a.status,
          method: a.marked_manually ? ("manual" as const) : ("auto" as const),
          joined: new Date(a.joined_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12: true }),
          onList: true,
        }))
      )
    );
  }, [meetings.live, room]);
  const currentMeeting = meetings.rows.find((m) => m.room === room);

  const counts = statuses.reduce((acc, s) => ({ ...acc, [s]: rows.filter((r) => r.status === s).length }), {} as Record<AttendanceStatus, number>);
  const expected = rows.filter((r) => r.onList).length;
  const here = counts.present + counts.late;

  function mark(id: string, status: AttendanceStatus) {
    const prev = rows;
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status: r.status === status && !meetings.live ? "unmarked" : status, method: "manual" } : r)));
    if (meetings.live)
      saveAttendanceStatus(id, status as "present" | "late" | "absent" | "excused").catch((e) => {
        setRows(prev);
        toast.error("Couldn’t save", { description: (e as Error).message });
      });
  }

  return (
    <div>
      <PageHeader
        title="Attendance register"
        description={
          <span className="flex flex-wrap items-center gap-x-2">
            {meetings.live
              ? currentMeeting
                ? `${currentMeeting.title} · ${new Date(currentMeeting.started_at ?? currentMeeting.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`
                : "No meetings yet. People are marked automatically when they join your call."
              : `${vertical === "church" ? "Lekki Cell Group: Midweek" : `${t.meeting}: Q4 onboarding`} · Tue 4 Nov, 7:00 PM WAT`}
          </span>
        }
        actions={
          <>
            {meetings.live ? (
              meetings.rows.length > 0 && (
                <Select value={room ?? undefined} onValueChange={setRoom}>
                  <SelectTrigger className="h-8 w-52 text-xs">
                    <SelectValue placeholder="Pick a meeting" />
                  </SelectTrigger>
                  <SelectContent>
                    {meetings.rows.map((m) => (
                      <SelectItem key={m.room} value={m.room}>
                        {m.title} · {new Date(m.started_at ?? m.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )
            ) : (
              <Select defaultValue="today">
                <SelectTrigger className="h-8 w-44 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Tue 4 Nov (this one)</SelectItem>
                  <SelectItem value="prev">Tue 28 Oct</SelectItem>
                  <SelectItem value="prev2">Tue 21 Oct</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const csv = ["Name,Status,Joined,Method", ...rows.map((r) => [r.name, r.status, r.joined ?? "", r.method ?? ""].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(","))].join("\n");
                const a = document.createElement("a");
                a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
                a.download = "attendance.csv";
                a.click();
                URL.revokeObjectURL(a.href);
              }}
            >
              <Download /> Export
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          {/* Live counter */}
          <Card className="sticky top-16 z-10 p-4 lg:top-20">
            <div className="flex items-center gap-4">
              <div>
                <div className="text-xs text-muted-foreground">Present</div>
                <div className="text-2xl font-semibold tabular-nums">
                  <motion.span key={here} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="inline-block">
                    {here}
                  </motion.span>
                  <span className="text-base text-muted-foreground"> / {expected} expected</span>
                </div>
              </div>
              <div className="ml-auto hidden gap-3 sm:flex">
                {statuses.map((s) => (
                  <div key={s} className="flex items-center gap-1.5 text-xs">
                    <span className={cn("size-2 rounded-full", attendanceStyles[s].dot)} />
                    {attendanceStyles[s].label} <span className="font-semibold tabular-nums">{counts[s]}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-muted">
              {statuses.map((s) => (
                <motion.div key={s} className={attendanceStyles[s].dot} animate={{ width: `${(counts[s] / rows.length) * 100}%` }} transition={{ type: "spring", stiffness: 200, damping: 30 }} />
              ))}
            </div>
          </Card>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder={`Search ${t.attendees.toLowerCase()}`} className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Button
              variant="secondary"
              onClick={() => {
                setRows((rs) => rs.map((r) => (r.status === "unmarked" ? { ...r, status: "present", method: "manual" } : r)));
                toast.success("Marked everyone remaining as present");
              }}
            >
              <CheckCheck /> <span className="hidden sm:inline">Mark all present</span>
              <span className="sm:hidden">All</span>
            </Button>
          </div>

          <Card className="overflow-hidden">
            <ul className="divide-y">
              <AnimatePresence initial={false}>
                {rows
                  .filter((r) => r.name.toLowerCase().includes(q.toLowerCase()))
                  .map((r) => (
                    <motion.li key={r.id} layout className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
                      <Avatar className="size-9">
                        <AvatarFallback>{initials(r.name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">{r.name}</span>
                          {!r.onList && (
                            <Badge variant="warning" className="shrink-0">
                              Not on list
                            </Badge>
                          )}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {r.joined ? `Joined ${r.joined}` : r.status === "unmarked" ? "Not yet marked" : "Marked by Register Keeper"}
                          {r.method && ` · ${r.method}`}
                          {r.streak && <span className="text-destructive"> · missed {r.streak} in a row</span>}
                        </div>
                      </div>
                      {!r.onList ? (
                        <Button size="sm" variant="outline" className="shrink-0" onClick={() => toast.success("Matched to Chinedu Okafor", { description: "AI fuzzy match: 94% confidence" })}>
                          <Link2 /> <span className="hidden sm:inline">Match</span>
                        </Button>
                      ) : null}
                      <div className="flex shrink-0 gap-1" role="radiogroup" aria-label={`Attendance for ${r.name}`}>
                        {statuses.map((s) => {
                          const active = r.status === s;
                          return (
                            <motion.button
                              key={s}
                              whileTap={{ scale: 0.85 }}
                              role="radio"
                              aria-checked={active}
                              aria-label={attendanceStyles[s].label}
                              onClick={() => mark(r.id, s)}
                              className={cn(
                                "grid size-9 place-items-center rounded-lg border text-xs font-semibold text-muted-foreground transition-colors sm:size-10",
                                active ? attendanceStyles[s].chip : "bg-card hover:bg-muted"
                              )}
                            >
                              {short[s]}
                            </motion.button>
                          );
                        })}
                      </div>
                    </motion.li>
                  ))}
              </AnimatePresence>
            </ul>
            <button className="flex w-full items-center justify-center gap-2 border-t p-3 text-sm font-medium text-primary hover:bg-muted/50">
              <UserPlus className="size-4" /> Add walk-in
            </button>
          </Card>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <History className="size-3.5" /> Manual marks override auto-capture. Every edit is audit-logged.
          </p>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Self check-in</CardTitle>
              <CardDescription>Show this on screen or print it for in-person venues.</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center gap-4">
              <Dialog>
                <DialogTrigger asChild>
                  <button aria-label="Enlarge QR code" className="rounded-lg transition-transform hover:scale-105">
                    <FakeQR seed="checkin" className="size-28 border" />
                  </button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-sm">
                  <DialogHeader className="items-center text-center">
                    <DialogTitle>Scan to check in</DialogTitle>
                    <DialogDescription>Or enter code 4827 in the meeting</DialogDescription>
                  </DialogHeader>
                  <FakeQR seed="checkin" className="mx-auto size-64" />
                </DialogContent>
              </Dialog>
              <div>
                <div className="text-xs text-muted-foreground">Code</div>
                <div className="font-mono text-3xl font-bold tracking-[0.2em]">4827</div>
                <div className="text-xs text-muted-foreground">Expires in 14:52</div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-primary/25 bg-secondary/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="size-4 text-primary" /> Insights
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex gap-2">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                <p>
                  <b>Emeka</b> has missed 3 sessions in a row. A &ldquo;We missed you&rdquo; message is drafted for you to review.
                </p>
              </div>
              <div className="flex gap-2">
                <Link2 className="mt-0.5 size-4 shrink-0 text-primary" />
                <p>
                  Walk-in <b>&ldquo;Chinedu O.&rdquo;</b> probably matches <b>Chinedu Okafor</b>.
                </p>
              </div>
              <Button size="sm" variant="outline" className="w-full">
                Review drafts
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Methods running</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {[
                ["Auto-capture", "Present if they stay at least 50%, late if they join 10+ min after the start"],
                ["One-tap manual", "Register Keeper: Ada N."],
                ["Self check-in", "Code + QR"],
              ].map(([a, b]) => (
                <div key={a} className="flex items-start gap-2">
                  <span className="mt-1.5 size-1.5 rounded-full bg-success" />
                  <div>
                    <div className="font-medium">{a}</div>
                    <div className="text-xs text-muted-foreground">{b}</div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

    </div>
  );
}
