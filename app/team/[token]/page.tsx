"use client";
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Check, Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { fbApi } from "@/lib/firebase/api";
import { currentFbUser } from "@/lib/firebase/client";
import { loadTeams, switchWorkspace } from "@/lib/team";
import { Logo } from "@/components/logo";

type Info = { owner_name: string | null; owner_avatar: string | null; role: "host" | "helper"; status: string };

/** Team invite link: shows who invited you, then joins their team (log in first if needed). */
export default function TeamInvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [info, setInfo] = React.useState<Info | null | undefined>(undefined);
  const [signedIn, setSignedIn] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    if (isFirebaseConfigured) {
      void fbApi<{ info: Info | null }>(`/api/team?invite=${encodeURIComponent(token)}`).then((j) => setInfo(j.info)).catch(() => setInfo(null));
      void currentFbUser().then((u) => setSignedIn(!!u));
      return;
    }
    const supabase = getSupabase();
    if (!supabase || !/^[0-9a-f-]{36}$/.test(token)) return setInfo(null);
    supabase.rpc("team_invite_info", { p_token: token }).then(({ data }) => setInfo(((data as Info[]) ?? [])[0] ?? null));
    supabase.auth.getUser().then(({ data }) => setSignedIn(!!data.user));
  }, [token]);

  async function accept() {
    setBusy(true);
    const { data, error } = isFirebaseConfigured
      ? await fbApi<{ ownerId: string }>("/api/team", { action: "accept", token }).then((j) => ({ data: j.ownerId, error: null }), (e: Error) => ({ data: null, error: e }))
      : ((await getSupabase()?.rpc("accept_team_invite", { p_token: token })) ?? { data: null, error: null });
    if (error) {
      setBusy(false);
      return void toast.error("Couldn’t join the team", { description: error.message });
    }
    await loadTeams(true);
    switchWorkspace(data as string);
    toast.success(`You’re in ${info?.owner_name ?? "the"} team`);
    router.push("/dashboard");
  }

  // Signed out: remember the invite so the app brings them back here after they log in or sign up.
  React.useEffect(() => {
    if (info && !signedIn) {
      try {
        localStorage.setItem("hf-pending-team", token);
      } catch {}
    }
  }, [info, signedIn, token]);
  return (
    <div className="grid min-h-dvh place-items-center bg-background p-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm text-center">
        <div className="mb-8 flex justify-center"><Logo /></div>
        {info === undefined ? (
          <Loader2 className="mx-auto size-6 animate-spin text-muted-foreground" />
        ) : !info ? (
          <>
            <h1 className="text-2xl font-bold">This invite link isn’t valid</h1>
            <p className="mt-2 text-muted-foreground">Ask for a new link.</p>
          </>
        ) : (
          <>
            {info.owner_avatar ? (
              <img src={info.owner_avatar} alt="" className="mx-auto size-20 rounded-full object-cover" />
            ) : (
              <span className="mx-auto grid size-20 place-items-center rounded-full bg-accent text-[#1f1d2b]"><Users className="size-8" /></span>
            )}
            <h1 className="mt-4 text-2xl font-bold tracking-tight">Join {info.owner_name ?? "this"} team</h1>
            <p className="mt-2 text-muted-foreground">
              As a <b className="text-foreground">{info.role === "host" ? "Host" : "Helper"}</b>:{" "}
              {info.role === "host" ? "run meetings, manage bookings, event types and availability." : "help run meetings as co-host and see bookings and attendance."}
            </p>
            {signedIn ? (
              <button onClick={accept} disabled={busy} className="pressable mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-brand py-3.5 font-semibold text-white">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Join the team
              </button>
            ) : (
              <div className="mt-6 grid gap-2">
                <Link href="/start" className="pressable rounded-full bg-brand py-3.5 font-semibold text-white">Create a free account</Link>
                <Link href="/start" className="rounded-full border py-3 font-bold">I already have an account</Link>
              </div>
            )}
            <p className="mt-4 text-xs text-muted-foreground">You keep your own Zora account. You can leave the team any time in Settings.</p>
          </>
        )}
      </motion.div>
    </div>
  );
}
