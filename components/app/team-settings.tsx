"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Copy, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { fbApi } from "@/lib/firebase/api";
import { useSession } from "@/lib/data";
import { loadTeams, switchWorkspace, useWorkspace } from "@/lib/team";
import { PersonAvatar, SectionLabel, Segmented } from "@/components/app/zora";
import { localSetting } from "@/components/app/setting-row";

type Member = { id: string; member_id: string | null; invite_name: string | null; invite_email: string | null; role: "host" | "helper"; status: "invited" | "active"; token: string; profiles?: { full_name: string | null; avatar_url: string | null } | null };

const roleHint = { host: "Runs meetings, and manages people, bookings and availability", helper: "Co-hosts your meetings and can see what’s booked" };
const [readDemo, writeDemo] = localSetting<{ rows: Member[] }>("hf-demo-team", { rows: [] });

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
    if (!user) return setMembers(readDemo().rows);
    if (isFirebaseConfigured) return void setMembers(await fbApi<{ rows: Member[] }>("/api/team?list=members").then((j) => j.rows).catch(() => []));
    const { data, error } = (await getSupabase()?.from("team_members").select("*, profiles!team_members_member_id_fkey(full_name, avatar_url)").eq("owner_id", user.id).order("created_at")) ?? { data: null, error: null };
    if (error) setMissing(/team_members/.test(error.message));
    setMembers((data as Member[]) ?? []);
  }, [user]);
  React.useEffect(() => {
    load();
  }, [load]);
  const keep = (rows: Member[]) => (setMembers(rows), writeDemo({ rows }));

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() && !form.email.trim()) return void toast.error("Add their name or email");
    if (!user) {
      // Preview: kept in this browser so the screen can be tried.
      const token = Math.random().toString(36).slice(2, 12);
      keep([...members, { id: token, member_id: null, invite_name: form.name.trim() || null, invite_email: form.email.trim() || null, role: form.role, status: "invited", token }]);
      setLast({ link: `${location.origin}/team/${token}`, emailed: false });
      return setForm({ name: "", email: "", role: form.role });
    }
    setBusy(true);
    try {
      const j = await fbApi<{ link: string; emailed: boolean }>("/api/team/invite", form);
      setLast({ link: j.link, emailed: j.emailed });
      setForm({ name: "", email: "", role: form.role });
      load();
    } catch (err) {
      toast.error("Couldn’t create the invite", { description: (err as Error).message });
    }
    setBusy(false);
  }
  async function setRole(m: Member, role: "host" | "helper") {
    if (!user) return keep(members.map((x) => (x.id === m.id ? { ...x, role } : x)));
    setMembers((l) => l.map((x) => (x.id === m.id ? { ...x, role } : x)));
    const { error } = isFirebaseConfigured ? await fbApi("/api/team", { action: "setRole", id: m.id, role }).then(() => ({ error: null }), (e: Error) => ({ error: e })) : ((await getSupabase()?.from("team_members").update({ role }).eq("id", m.id)) ?? { error: null });
    if (error) toast.error("Couldn’t change the role", { description: error.message });
  }
  async function remove(m: Member) {
    if (!confirm(`Remove ${m.profiles?.full_name || m.invite_name || "this person"} from your team?`)) return;
    if (!user) return keep(members.filter((x) => x.id !== m.id));
    setMembers((l) => l.filter((x) => x.id !== m.id));
    const { error } = isFirebaseConfigured ? await fbApi("/api/team", { action: "remove", id: m.id }).then(() => ({ error: null }), (e: Error) => ({ error: e })) : ((await getSupabase()?.from("team_members").delete().eq("id", m.id)) ?? { error: null });
    if (error) toast.error("Couldn’t remove them", { description: error.message });
  }
  async function leave(ownerId: string, name: string | null) {
    if (!confirm(`Leave ${name ?? "this"} team?`)) return;
    const { error } = isFirebaseConfigured ? await fbApi("/api/team", { action: "leave", ownerId }).then(() => ({ error: null }), (e: Error) => ({ error: e })) : ((await getSupabase()?.from("team_members").delete().eq("owner_id", ownerId).eq("member_id", user!.id)) ?? { error: null });
    if (error) return void toast.error("Couldn’t leave", { description: error.message });
    if (ws.team?.owner_id === ownerId) switchWorkspace(null);
    await loadTeams(true);
    window.dispatchEvent(new Event("hf-workspace"));
    toast.success("You left the team");
  }
  const copy = (link: string) => navigator.clipboard.writeText(link).then(() => toast.success("Invite link copied"));
  const wa = (link: string) => `https://wa.me/?text=${encodeURIComponent(`Join my team on Zora: ${link}`)}`;

  const name = (m: Member) => m.profiles?.full_name || m.invite_name || m.invite_email || "Invited person";
  const roles = [{ value: "host" as const, label: "Host" }, { value: "helper" as const, label: "Helper" }];

  // Inside someone else's workspace: say so, and offer the way back.
  if (ws.team)
    return (
      <section>
        <p className="text-[15px] leading-snug text-ink-muted">You’re working in {ws.team.owner_name ?? "a team"}’s workspace as {ws.team.role === "host" ? "a host" : "a helper"}. Only the owner can invite people.</p>
        <button onClick={() => switchWorkspace(null)} className="mt-5 h-14 w-full rounded-full bg-brand text-base font-semibold text-white">Back to my own workspace</button>
        <button onClick={() => leave(ws.team!.owner_id, ws.team!.owner_name)} className="mt-3 h-14 w-full rounded-full text-base font-semibold text-danger">Leave this team</button>
      </section>
    );

  return (
    <section id="team">
      <h2 className="sr-only">Team</h2>
      <p className="text-[15px] leading-snug text-ink-muted">Let people run meetings and look after bookings with you. They keep their own accounts.</p>
      {missing && <p className="mt-4 rounded-lg bg-accent-soft p-4 text-sm text-accent-text">Run migration 0015 in Supabase to switch on teams.</p>}

      <SectionLabel className="mt-6">{members.length ? `On your team · ${members.length}` : "On your team"}</SectionLabel>
      <AnimatePresence initial={false}>
        {members.map((m) => (
          <motion.div key={m.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -12 }} className="border-b border-line py-3.5 last:border-b-0">
            <div className="flex items-center gap-3">
              {m.profiles?.avatar_url ? <img src={m.profiles.avatar_url} alt="" className="size-10 rounded-full object-cover" /> : <PersonAvatar name={name(m)} size={40} />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-medium">{name(m)}</p>
                <p className="truncate text-[13px] text-ink-muted">{m.status === "active" ? roleHint[m.role] : "Hasn’t accepted yet"}</p>
              </div>
              {m.status === "invited" && (
                <button onClick={() => copy(`${location.origin}/team/${m.token}`)} aria-label={`Copy invite link for ${name(m)}`} className="grid size-10 place-items-center rounded-full text-ink-muted hover:bg-surface">
                  <Copy className="size-[18px]" strokeWidth={1.75} />
                </button>
              )}
              <button onClick={() => remove(m)} aria-label={`Remove ${name(m)}`} className="grid size-10 place-items-center rounded-full text-danger hover:bg-surface">
                <Trash2 className="size-[18px]" strokeWidth={1.75} />
              </button>
            </div>
            <Segmented value={m.role} onChange={(r) => setRole(m, r)} options={roles} className="mt-3 ml-[52px]" />
          </motion.div>
        ))}
      </AnimatePresence>
      {members.length === 0 && !missing && <p className="py-3 text-[15px] text-ink-muted">No one yet. Invite the first person below.</p>}

      <SectionLabel className="mt-6">Invite someone</SectionLabel>
      <form onSubmit={invite} className="mt-1 space-y-3">
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} placeholder="Their name" aria-label="Their name" className="h-14 w-full rounded-lg bg-surface px-[18px] text-base outline-none placeholder:text-ink-faint focus:ring-2 focus:ring-brand/40" />
        <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} type="email" maxLength={200} placeholder="Email (optional)" aria-label="Their email (optional)" className="h-14 w-full rounded-lg bg-surface px-[18px] text-base outline-none placeholder:text-ink-faint focus:ring-2 focus:ring-brand/40" />
        <Segmented value={form.role} onChange={(r) => setForm({ ...form, role: r })} options={roles} />
        <p className="text-[13px] leading-snug text-ink-muted">{roleHint[form.role]}. Only you can invite people and delete the workspace.</p>
        <button type="submit" disabled={busy || missing} className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand text-base font-semibold text-white disabled:opacity-40">
          {busy && <Loader2 className="size-4 animate-spin" />} Create invite
        </button>
      </form>

      {last && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-lg bg-accent-soft p-[18px]">
          <p className="text-[15px] font-semibold text-accent-text">{last.emailed ? "Invite sent. You can also share the link." : "Share this invite link"}</p>
          <p className="mt-1 truncate text-[13px] text-ink-muted">{last.link}</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => copy(last.link)} className="h-10 rounded-full bg-brand px-4 text-sm font-semibold text-white">Copy link</button>
            <a href={wa(last.link)} target="_blank" rel="noreferrer" className="grid h-10 place-items-center rounded-full bg-surface px-4 text-sm font-semibold">Send on WhatsApp</a>
          </div>
        </motion.div>
      )}

      {ws.teams.length > 0 && (
        <>
          <SectionLabel className="mt-6">Teams you’re in</SectionLabel>
          {ws.teams.map((t) => (
            <div key={t.owner_id} className="flex items-center gap-3 border-b border-line py-3.5 last:border-b-0">
              <PersonAvatar name={t.owner_name ?? "Team"} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-medium">{t.owner_name}</span>
                <span className="block text-[13px] text-ink-muted capitalize">{t.role}</span>
              </span>
              <button onClick={() => switchWorkspace(t.owner_id)} className="h-10 rounded-full bg-accent-soft px-4 text-sm font-semibold text-accent-text">Open</button>
              <button onClick={() => leave(t.owner_id, t.owner_name)} className="h-10 px-2 text-sm font-semibold text-danger">Leave</button>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
