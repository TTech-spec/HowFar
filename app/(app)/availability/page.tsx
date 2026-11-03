"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarOff, Copy, Globe, Plus, RefreshCw, Trash2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAvailability } from "@/lib/data";

type Range = { from: string; to: string };
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const times = Array.from({ length: 30 }, (_, i) => {
  const h = 6 + Math.floor(i / 2);
  return `${String(h).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;
});

const initial: Record<string, Range[]> = {
  Monday: [{ from: "09:00", to: "12:00" }, { from: "14:00", to: "17:00" }],
  Tuesday: [{ from: "09:00", to: "17:00" }],
  Wednesday: [{ from: "09:00", to: "17:00" }],
  Thursday: [{ from: "09:00", to: "13:00" }],
  Friday: [{ from: "10:00", to: "16:00" }],
  Saturday: [],
  Sunday: [],
};

function TimeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-[92px] tabular-nums">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-60">
        {times.map((t) => (
          <SelectItem key={t} value={t}>
            {t}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default function AvailabilityPage() {
  const { weekly: hours, setWeekly: setHours, timezone, setTimezone, save, live } = useAvailability();
  const [saving, setSaving] = React.useState(false);

  const update = (day: string, fn: (r: Range[]) => Range[]) => setHours((h) => ({ ...h, [day]: fn(h[day] ?? []) }));

  return (
    <div>
      <PageHeader
        title="Availability"
        description="When people can book you. Slots are shown in each invitee's own timezone."
        actions={
          <Button
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                const r = await save();
                toast.success("Availability saved", { description: r.live ? "People can book these times now." : "Demo mode: log in to save for real." });
              } catch (e) {
                toast.error("Couldn’t save", { description: (e as Error).message });
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? "Saving…" : "Save changes"}
          </Button>
        }
      />

      <Tabs defaultValue="working" className="mb-4">
        <TabsList>
          <TabsTrigger value="working">Working hours</TabsTrigger>
          <TabsTrigger value="sunday">Sunday services</TabsTrigger>
          <TabsTrigger value="new">
            <Plus /> Schedule
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Weekly hours</CardTitle>
              <CardDescription>Add more than one range per day for breaks.</CardDescription>
            </div>
            <Select value={timezone} onValueChange={setTimezone}>
              <SelectTrigger className="sm:w-60">
                <Globe className="size-4 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["Africa/Lagos", "Africa/Accra", "Africa/Nairobi", "Africa/Johannesburg", "Europe/London"].map((z) => (
                  <SelectItem key={z} value={z}>
                    {z}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent className="divide-y p-0 sm:px-5 sm:pb-5">
            {days.map((day) => {
              const ranges = hours[day];
              const on = ranges.length > 0;
              return (
                <div key={day} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:px-0">
                  <label className="flex w-40 items-center gap-3 pt-1.5">
                    <Switch checked={on} onCheckedChange={(c) => update(day, () => (c ? [{ from: "09:00", to: "17:00" }] : []))} />
                    <span className="text-sm font-medium">{day}</span>
                  </label>
                  <div className="flex-1 space-y-2">
                    <AnimatePresence initial={false}>
                      {!on && (
                        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pt-2 text-sm text-muted-foreground">
                          Unavailable
                        </motion.p>
                      )}
                      {ranges.map((r, i) => (
                        <motion.div key={`${day}-${i}`} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-2">
                          <TimeSelect value={r.from} onChange={(val) => update(day, (rs) => rs.map((x, j) => (j === i ? { ...x, from: val } : x)))} />
                          <span className="text-muted-foreground">–</span>
                          <TimeSelect value={r.to} onChange={(val) => update(day, (rs) => rs.map((x, j) => (j === i ? { ...x, to: val } : x)))} />
                          <Button variant="ghost" size="icon-sm" aria-label="Remove range" onClick={() => update(day, (rs) => rs.filter((_, j) => j !== i))}>
                            <Trash2 />
                          </Button>
                          {i === 0 && (
                            <>
                              <Button variant="ghost" size="icon-sm" aria-label="Add range" onClick={() => update(day, (rs) => [...rs, { from: "18:00", to: "20:00" }])}>
                                <Plus />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="hidden sm:inline-flex"
                                aria-label="Copy to all days"
                                onClick={() => {
                                  setHours((h) => Object.fromEntries(Object.keys(h).map((d) => [d, h[d].length ? [...ranges] : []])));
                                  toast("Copied to all working days");
                                }}
                              >
                                <Copy />
                              </Button>
                            </>
                          )}
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Date overrides</CardTitle>
              <CardDescription>Holidays, travel, special services.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {[
                { d: "Fri, 25 Dec", note: "Unavailable: Christmas" },
                { d: "Thu, 1 Jan", note: "Unavailable: New Year" },
                { d: "Sat, 14 Nov", note: "10:00 to 13:00 only" },
              ].map((o) => (
                <div key={o.d} className="flex items-center gap-3 rounded-lg border p-3">
                  <CalendarOff className="size-4 text-muted-foreground" />
                  <div className="flex-1">
                    <div className="text-sm font-medium">{o.d}</div>
                    <div className="text-xs text-muted-foreground">{o.note}</div>
                  </div>
                  <Button variant="ghost" size="icon-sm" aria-label="Remove">
                    <Trash2 />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm" className="w-full">
                <Plus /> Add override
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Connected calendars</CardTitle>
              <CardDescription>We check these for conflicts and add confirmed bookings to them.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center gap-3 rounded-lg border p-3">
                <span className="grid size-8 place-items-center rounded-md bg-info/15 text-sm font-bold text-info">G</span>
                <div className="flex-1">
                  <div className="text-sm font-medium">Google Calendar</div>
                  <div className="text-xs text-muted-foreground">tunde@gmail.com</div>
                </div>
                <Badge variant="success">
                  <CheckCircle2 /> Synced
                </Badge>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-warning/50 bg-warning/5 p-3">
                <span className="grid size-8 place-items-center rounded-md bg-muted text-sm font-bold">M</span>
                <div className="flex-1">
                  <div className="text-sm font-medium">Outlook</div>
                  <div className="text-xs text-muted-foreground">Token expired. Sync paused.</div>
                </div>
                <Button size="sm" variant="outline">
                  <RefreshCw /> Reconnect
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
