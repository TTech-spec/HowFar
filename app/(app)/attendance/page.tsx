"use client";
import * as React from "react";
import { toast } from "sonner";
import { useMeetings, loadAttendance, saveAttendanceStatus, type AttendanceRow } from "@/lib/meetings";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { PersonAvatar } from "@/components/app/zora";
import { Chip, SearchField } from "@/components/app/flow";
import { fmtDay, fmtTime } from "@/lib/zora";

type Status = AttendanceRow["status"];
const ORDER: Status[] = ["present", "late", "absent", "excused"];
const TAG: Record<Status, { text: string; cls: string; bar: string }> = {
  present: { text: "On time", cls: "bg-success-soft text-success", bar: "bg-brand" },
  late: { text: "Late", cls: "bg-accent-soft text-accent-text", bar: "bg-accent-tint" },
  absent: { text: "Missed", cls: "bg-surface-sunk text-ink-muted", bar: "bg-line" },
  excused: { text: "Excused", cls: "bg-surface-sunk text-ink-muted", bar: "bg-line-strong" },
};

/**
 * Who came: everyone who joined a call is listed automatically, as on the Figma "Who came" screen.
 * Tap a person's tag to correct it; your change is saved straight away.
 */
export default function AttendancePage() {
  const meetings = useMeetings();
  const [rows, setRows] = React.useState<AttendanceRow[]>([]);
  const [q, setQ] = React.useState("");
  const [room, setRoom] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!meetings.live || meetings.loading) return;
    const fromUrl = new URLSearchParams(window.location.search).get("room");
    setRoom((cur) => cur ?? fromUrl ?? meetings.rows[0]?.room ?? null);
  }, [meetings.live, meetings.loading, meetings.rows]);
  React.useEffect(() => {
    if (!meetings.live || !room) return setRows([]);
    loadAttendance(room).then(setRows);
  }, [meetings.live, room]);
  const current = meetings.rows.find((m) => m.room === room);
  const came = rows.filter((r) => r.status === "present" || r.status === "late").length;

  function cycle(r: AttendanceRow) {
    const next = ORDER[(ORDER.indexOf(r.status) + 1) % ORDER.length];
    const prev = rows;
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, status: next, marked_manually: true } : x)));
    saveAttendanceStatus(r.id, next).catch((e) => {
      setRows(prev);
      toast.error("Couldn’t save", { description: (e as Error).message });
    });
  }
  function exportCsv() {
    const csv = ["Name,Status,Joined", ...rows.map((r) => [r.display_name, TAG[r.status].text, new Date(r.joined_at).toLocaleString()].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "who-came.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  const shown = rows.filter((r) => r.display_name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <PageHeader title="Who came" description={current ? `${current.title} · ${fmtDay(current.started_at ?? current.created_at)}` : meetings.live ? "People are listed automatically when they join your call" : "Log in to see who came to your meetings"} />

      {meetings.rows.length > 1 && (
        <div className="-mx-6 flex gap-2 overflow-x-auto px-6 scrollbar-none">
          {meetings.rows.slice(0, 12).map((m) => (
            <Chip key={m.room} selected={m.room === room} onClick={() => setRoom(m.room)}>
              {m.title} · {fmtDay(m.started_at ?? m.created_at)}
            </Chip>
          ))}
        </div>
      )}

      <p className="mt-5">
        <span className="font-display text-[26px] font-bold tracking-[-0.9px] tabular-nums">{came} of {rows.length}</span> <span className="text-[15px] text-ink-muted">came{rows.some((r) => r.status === "late") ? ` · ${rows.filter((r) => r.status === "late").length} late` : ""}</span>
      </p>
      {rows.length > 0 && (
        <div className="mt-3 flex gap-1.5">
          {rows.map((r) => <span key={r.id} className={cn("h-1.5 flex-1 rounded-full", TAG[r.status].bar)} />)}
        </div>
      )}

      {rows.length > 6 && <div className="mt-4"><SearchField value={q} onChange={setQ} placeholder="Search by name" /></div>}

      <div className="mt-3">
        {shown.map((r) => (
          <div key={r.id} className="flex items-center gap-3 border-b border-line py-3">
            <PersonAvatar name={r.display_name} size={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-medium">{r.display_name}</p>
              <p className="truncate text-[13px] text-ink-muted">
                Joined {fmtTime(r.joined_at)}
                {r.seconds_present > 60 ? ` · stayed ${Math.round(r.seconds_present / 60)} min` : ""}
                {r.marked_manually ? " · changed by you" : ""}
              </p>
            </div>
            <button onClick={() => cycle(r)} aria-label={`${r.display_name}: ${TAG[r.status].text}. Tap to change`} className={cn("rounded-full px-2.5 py-1.5 text-xs leading-none font-semibold", TAG[r.status].cls)}>
              {TAG[r.status].text}
            </button>
          </div>
        ))}
      </div>
      {rows.length === 0 && <p className="py-6 text-sm text-ink-muted">{room ? "No one joined this one yet." : "No meetings yet. Once someone joins a call you host, they show up here."}</p>}

      {rows.length > 0 && (
        <>
          <p className="mt-4 text-[13px] text-ink-muted">Tap a tag to correct it. Your change is saved straight away.</p>
          <button onClick={exportCsv} className="mt-4 h-12 w-full rounded-full border border-line-strong text-[15px] text-ink-muted lg:w-auto lg:px-6">Download as a spreadsheet</button>
        </>
      )}
    </div>
  );
}
