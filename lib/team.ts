"use client";
import * as React from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { fbApi } from "@/lib/firebase/api";

/**
 * Teams: someone can work in another person's workspace (a church, a business) as Host or Helper.
 * The chosen workspace is remembered on this device; every data hook reads from that owner.
 */
export type TeamRole = "owner" | "host" | "helper";
export type Team = { owner_id: string; owner_name: string | null; owner_username: string | null; owner_avatar: string | null; role: "host" | "helper" };

const KEY = "hf-acting";
const EVT = "hf-workspace";
let teamsPromise: Promise<Team[]> | null = null;

export function loadTeams(force = false): Promise<Team[]> {
  if (force || !teamsPromise) {
    const supabase = getSupabase();
    teamsPromise = isFirebaseConfigured
      ? fbApi<{ rows: Team[] }>("/api/team?list=teams").then((j) => j.rows).catch(() => [])
      : supabase
      ? Promise.resolve(supabase.rpc("my_teams")).then(({ data, error }) => (error ? [] : ((data as Team[]) ?? [])))
      : Promise.resolve([]);
  }
  return teamsPromise;
}

function readActing(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function switchWorkspace(ownerId: string | null) {
  try {
    if (ownerId) localStorage.setItem(KEY, ownerId);
    else localStorage.removeItem(KEY);
  } catch {}
  window.dispatchEvent(new Event(EVT));
}

/** Whose workspace I'm in, and what I'm allowed to do there. */
export function useWorkspace(user: User | null) {
  const [teams, setTeams] = React.useState<Team[]>([]);
  const [acting, setActing] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    const on = () => setActing(readActing());
    on();
    window.addEventListener(EVT, on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener(EVT, on);
      window.removeEventListener("storage", on);
    };
  }, []);
  React.useEffect(() => {
    if (!user) return setReady(true);
    let alive = true;
    loadTeams().then((t) => {
      if (!alive) return;
      setTeams(t);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [user]);
  const team = acting ? teams.find((t) => t.owner_id === acting) ?? null : null;
  return {
    ready,
    teams,
    team,
    ownerId: team?.owner_id ?? user?.id ?? null,
    role: (team?.role ?? "owner") as TeamRole,
  };
}

/** Owner id for one-off writes outside React (e.g. creating an event type): the chosen team workspace, else me. */
export async function currentOwnerId(userId: string): Promise<string> {
  const acting = readActing();
  if (!acting || acting === userId) return userId;
  const t = (await loadTeams()).find((x) => x.owner_id === acting);
  return t ? t.owner_id : userId;
}
