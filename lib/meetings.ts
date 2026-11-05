"use client";
import * as React from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useSession, reportDbError } from "@/lib/data";

export type MeetingRow = { room: string; title: string; booking_id: string | null; started_at: string | null; ended_at: string | null; created_at: string };
export type AttendanceRow = { id: string; identity: string; display_name: string; joined_at: string; seconds_present: number; status: "present" | "late" | "absent" | "excused"; marked_manually: boolean };

/** The signed-in host's rooms, newest first. `live` is false in demo mode. */
export function useMeetings() {
  const { user, loading: sessionLoading } = useSession();
  const [rows, setRows] = React.useState<MeetingRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  React.useEffect(() => {
    if (sessionLoading) return;
    const supabase = getSupabase();
    if (!supabase || !user) return setLoading(false);
    supabase
      .from("meetings")
      .select("room, title, booking_id, started_at, ended_at, created_at")
      .eq("host_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (error) reportDbError("meetings", error);
        setRows((data as MeetingRow[]) ?? []);
        setLoading(false);
      });
  }, [user, sessionLoading]);
  return { rows, loading: loading || sessionLoading, live: !!user, userId: user?.id ?? null };
}

export async function startInstantMeeting(hostId: string, title: string) {
  const supabase = getSupabase();
  const room = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  if (supabase) {
    const { error } = await supabase.from("meetings").insert({ room, host_id: hostId, title });
    if (error) throw error;
  }
  return room;
}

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
