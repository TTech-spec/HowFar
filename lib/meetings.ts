"use client";
import * as React from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useSession, reportDbError } from "@/lib/data";
import { useWorkspace } from "@/lib/team";

export type MeetingRow = { room: string; title: string; booking_id: string | null; started_at: string | null; ended_at: string | null; created_at: string; scheduled_for?: string | null };
export type AttendanceRow = { id: string; identity: string; display_name: string; joined_at: string; seconds_present: number; status: "present" | "late" | "absent" | "excused"; marked_manually: boolean };

/** The signed-in host's rooms, newest first. `live` is false in demo mode. */
export function useMeetings() {
  const { user, loading: sessionLoading0 } = useSession();
  const ws = useWorkspace(user);
  const sessionLoading = sessionLoading0 || !ws.ready;
  const owner = ws.ownerId ?? user?.id ?? null;
  const [rows, setRows] = React.useState<MeetingRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {
    if (sessionLoading) return;
    const supabase = getSupabase();
    if (!supabase || !user) return setLoading(false);
    supabase
      .from("meetings")
      .select("*")
      .eq("host_id", owner!)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (error) reportDbError("meetings", error);
        setRows((data as MeetingRow[]) ?? []);
        setLoading(false);
      });
  }, [user, owner, sessionLoading, tick]);
  const reload = React.useCallback(() => setTick((t) => t + 1), []);
  return { rows, loading: loading || sessionLoading, live: !!user, userId: owner, reload };
}

export async function startInstantMeeting(hostId: string, title: string, scheduledFor?: Date | null) {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Not connected to the database");
  const room = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const row: Record<string, unknown> = { room, host_id: hostId, title };
  if (scheduledFor) row.scheduled_for = scheduledFor.toISOString();
  const { error } = await supabase.from("meetings").insert(row);
  if (error) throw new Error(/scheduled_for/.test(error.message) ? "Run supabase/migrations/0006_meeting_links.sql in Supabase first." : error.message);
  return room;
}

export const meetingUrl = (room: string) => (typeof window !== "undefined" ? `${window.location.origin}/room/${room}` : `/room/${room}`);

export async function loadAttendance(room: string) {
  const supabase = getSupabase();
  if (!supabase) return [];
  const { data } = await supabase.from("attendance").select("id, identity, display_name, joined_at, seconds_present, status, marked_manually").eq("room", room).order("joined_at");
  return (data as AttendanceRow[]) ?? [];
}

export async function saveAttendanceStatus(id: string, status: AttendanceRow["status"]) {
  const supabase = getSupabase();
  if (!supabase) return;
  const { error } = await supabase.from("attendance").update({ status, marked_manually: true }).eq("id", id);
  if (error) throw error;
}
