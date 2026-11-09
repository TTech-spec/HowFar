"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Copy, Loader2, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/data";
import { loadTeams, switchWorkspace, useWorkspace } from "@/lib/team";
import { cn } from "@/lib/utils";

type Member = { id: string; member_id: string | null; invite_name: string | null; invite_email: string | null; role: "host" | "helper"; status: "invited" | "active"; token: string; profiles?: { full_name: string | null; avatar_url: string | null } | null };

const roleHint = { host: "Runs meetings, manages bookings, event types and availability", helper: "Co-host in your meetings; sees bookings and attendance" };

/** Settings → Team: invite staff to your workspace as Host or Helper; leave teams you're part of. */
export function TeamSettings() {
  const { user } = useSession();
  const ws = useWorkspace(user);
  const [members, setMembers] = React.useState<Member[]>([]);
  const [form, setForm] = React.useState({ name: "", email: "", role: "host" as "host" | "helper" });
  const [busy, setBusy] = React.useState(false);
  const [last, setLast] = React.useState<{ link: string; emailed: boolean } | null>(null);
  const [missing, setMissing] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!user) return;
    const { data, error } = (await getSupabase()?.from("team_members").select("*, profiles!team_members_member_id_fkey(full_name, avatar_url)").eq("owner_id", user.id).order("created_at")) ?? { data: null, error: null };
    if (error) setMissing(/team_members/.test(error.message));
    setMembers((data as Member[]) ?? []);
  }, [user]);
  React.useEffect(() => {
    load();
  }, [load]);
  if (!user) return null;

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/team/invite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error?.message ?? "Something went wrong.");
      setLast({ link: j.link, emailed: j.emailed });
      setForm({ name: "", email: "", role: form.role });
      load();
    } catch (err) {
      toast.error("Couldn’t create the invite", { description: (err as Error).message });
    }
    setBusy(false);
  }
  async function setRole(m: Member, role: "host" | "helper") {
    setMembers((l) => l.map((x) => (x.id === m.id ? { ...x, role } : x)));
    const { error } = (await getSupabase()?.from("team_members").update({ role }).eq("id", m.id)) ?? {};
    if (error) toast.error("Couldn’t change the role", { description: error.message });
  }
  async function remove(m: Member) {
    if (!confirm(`Remove ${m.profiles?.full_name || m.invite_name || "this person"} from your team?`)) return;
    setMembers((l) => l.filter((x) => x.id !== m.id));
    const { error } = (await getSupabase()?.from("team_members").delete().eq("id", m.id)) ?? {};
    if (error) toast.error("Couldn’t remove them", { description: error.message });
  }
  async function leave(ownerId: string, name: string | null) {
    if (!confirm(`Leave ${name ?? "this"} team?`)) return;
    const { error } = (await getSupabase()?.from("team_members").delete().eq("owner_id", ownerId).eq("member_id", user!.id)) ?? {};
    if (error) return void toast.error("Couldn’t leave", { description: error.message });
    if (ws.team?.owner_id === ownerId) switchWorkspace(null);
    await loadTeams(true);
    window.dispatchEvent(new Event("hf-workspace"));
    toast.success("You left the team");
  }
  const copy = (link: string) => navigator.clipboard.writeText(link).then(() => toast.success("Invite link copied"));
  const wa = (link: string) => `https://wa.me/?text=${encodeURIComponent(`Join my team on HowFar: ${link}`)}`;

  if (ws.team) return null; // managing the team happens in your own workspace

  return (
    <section id="team" className="mt-6 scroll-mt-20 rounded-[1.5rem] border bg-card p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-accent text-[#1c1b17]"><Users className="size-5" /></span>
        <div>
          <h2 className="text-lg font-extrabold">Team</h2>
          <p className="text-sm text-muted-foreground">Let staff run meetings and look after bookings in your workspace. They keep their own accounts.</p>
        </div>
      </div>
      {missing && <p className="mt-3 rounded-xl bg-destructive/10 p-3 text-sm">Run migration 0015 in Supabase to switch on teams.</p>}

      <div className="mt-4 space-y-2">
        <AnimatePresence initial={false}>
          {members.map((m) => (
            <motion.div key={m.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -10 }} className="flex flex-wrap items-center gap-3 rounded-2xl bg-muted/50 p-3">
              {m.profiles?.avatar_url ? <img src={m.profiles.avatar_url} alt="" className="size-9 rounded-full object-cover" /> : <span className="grid size-9 place-items-center rounded-full bg-accent text-sm font-extrabold text-[#1c1b17]">{(m.profiles?.full_name || m.invite_name || m.invite_email || "?").slice(0, 1).toUpperCase()}</span>}
              <div className="min-w-0 flex-1 basis-[calc(100%-3.5rem)] sm:basis-0">
                <p className="truncate font-semibold">{m.profiles?.full_name || m.invite_name || m.invite_email || "Invited person"}</p>
                <p className="text-xs text-muted-foreground">{m.status === "active" ? roleHint[m.role] : "Invite not accepted yet"}</p>
              </div>
              <div className="ml-12 flex rounded-full bg-background p-0.5 text-xs font-extrabold sm:ml-0">
                {(["host", "helper"] as const).map((r) => (
                  <button key={r} onClick={() => setRole(m, r)} className={cn("rounded-full px-2.5 py-1 capitalize", m.role === r && "bg-foreground text-background")}>{r}</button>
                ))}
              </div>
              {m.status === "invited" && <button onClick={() => copy(`${location.origin}/team/${m.token}`)} aria-label="Copy invite link" className="ml-auto grid size-8 sm:ml-0 place-items-center rounded-full hover:bg-background"><Copy className="size-4" /></button>}
              <button onClick={() => remove(m)} aria-label="Remove" className="grid size-8 place-items-center rounded-full text-destructive hover:bg-background"><Trash2 className="size-4" /></button>
            </motion.div>
          ))}
        </AnimatePresence>
        {members.length === 0 && !missing && <p className="text-sm text-muted-foreground">No one yet. Invite your first team member below.</p>}
      </div>

      <form onSubmit={invite} className="mt-4 grid gap-2 rounded-2xl border p-3 sm:grid-cols-[1fr_1.3fr_auto_auto]">
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} placeholder="Name" aria-label="Their name" className="h-10 rounded-xl border bg-background px-3 text-sm outline-none focus:border-foreground" />
        <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} type="email" maxLength={200} placeholder="Email (optional)" aria-label="Their email (optional)" className="h-10 rounded-xl border bg-background px-3 text-sm outline-none focus:border-foreground" />
        <div className="flex h-10 rounded-full bg-muted p-1 text-xs font-extrabold">
          {(["host", "helper"] as const).map((r) => (
            <button type="button" key={r} onClick={() => setForm({ ...form, role: r })} title={roleHint[r]} className={cn("rounded-full px-3 capitalize", form.role === r && "bg-foreground text-background")}>{r}</button>
          ))}
        </div>
        <button type="submit" disabled={busy || missing} className="flex h-10 items-center justify-center gap-2 rounded-full bg-foreground px-4 text-sm font-extrabold text-background disabled:opacity-40">
          {busy && <Loader2 className="size-4 animate-spin" />} Invite
        </button>
      </form>
      <p className="mt-1.5 px-1 text-xs text-muted-foreground"><b>Host:</b> {roleHint.host.toLowerCase()}. <b>Helper:</b> {roleHint.helper.toLowerCase()}. Only you can invite people, see money and delete the workspace.</p>

      {last && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 rounded-2xl bg-accent/40 p-3 text-sm">
          <p className="font-bold">{last.emailed ? "Invite emailed. You can also share the link:" : "Share this invite link:"}</p>
          <p className="mt-1 truncate font-mono text-xs">{last.link}</p>
          <div className="mt-2 flex gap-2">
            <button onClick={() => copy(last.link)} className="rounded-full bg-foreground px-3 py-1.5 text-xs font-extrabold text-background">Copy link</button>
            <a href={wa(last.link)} target="_blank" rel="noreferrer" className="rounded-full bg-[#a8b89a] px-3 py-1.5 text-xs font-extrabold text-[#1c1b17]">Send on WhatsApp</a>
          </div>
        </motion.div>
      )}

      {ws.teams.length > 0 && (
        <div className="mt-5 border-t pt-4">
          <p className="text-xs font-extrabold tracking-[0.12em] text-muted-foreground uppercase">Teams you’re in</p>
          {ws.teams.map((t) => (
            <div key={t.owner_id} className="mt-2 flex items-center gap-3 text-sm">
              <span className="flex-1"><b>{t.owner_name}</b> · <span className="capitalize">{t.role}</span></span>
              <button onClick={() => switchWorkspace(t.owner_id)} className="rounded-full border-[1.5px] px-3 py-1 text-xs font-bold">Open</button>
              <button onClick={() => leave(t.owner_id, t.owner_name)} className="rounded-full px-2 py-1 text-xs font-bold text-destructive">Leave</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
