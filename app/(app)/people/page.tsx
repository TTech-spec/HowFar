"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/app/page-header";
import { PersonAvatar, SectionLabel, ZIcon } from "@/components/app/zora";
import { SearchField } from "@/components/app/flow";
import { Badge } from "@/components/ui/badge";
import { type Contact, answerContact, contactLine, ensureContact, fmtDay, isPast, useZora } from "@/lib/zora";

/** People: everyone you meet. Search, or type a new name, email or phone number to add them. */
export default function PeoplePage() {
  const z = useZora();
  const [q, setQ] = React.useState("");
  const list = z.contacts.filter((c) => !q || [c.name, c.email, c.phone].some((v) => v?.toLowerCase().includes(q.toLowerCase())));
  const [busy, setBusy] = React.useState<string | null>(null);
  const answer = (r: Contact, accept: boolean) => {
    setBusy(r.id);
    answerContact(r.id, accept)
      .then(() => toast.success(accept ? `You and ${(r.owner_name ?? "they").split(" ")[0]} are connected` : "Request declined", { description: accept ? "They’ve been told, and they’re in your People now." : undefined }))
      .catch((e) => toast.error((e as Error).message))
      .finally(() => setBusy(null));
  };
  const canAdd = q.trim().length > 1 && list.length === 0;

  const line = (c: Contact) => {
    const req = z.meet_requests.find((r) => r.status === "pending" && r.from_id !== z.me?.id && r.from_name === c.name);
    if (req) return { text: "Wants to meet you", req };
    const rooms = z.meeting_invites.filter((i) => i.contact_id === c.id).map((i) => i.room);
    const last = z.meetings.filter((m) => rooms.includes(m.room) && isPast(m)).sort((a, b) => Date.parse(b.scheduled_for ?? b.created_at) - Date.parse(a.scheduled_for ?? a.created_at))[0];
    if (last) return { text: `Met ${fmtDay(last.scheduled_for ?? last.created_at).split(" ")[0]} · ${last.title}` };
    if (c.status === "pending") return { text: "Asked. Waiting for them to accept" };
    if (c.status === "declined") return { text: "Declined your request" };
    return { text: contactLine(c) ?? "Not met yet" };
  };
  const reachable = list.filter((c) => c.email);
  const phoneOnly = list.filter((c) => !c.email);

  const row = (c: Contact) => {
    const l = line(c);
    return (
      <Link key={c.id} href={l.req ? `/requests/${l.req.id}` : `/people/${c.id}`} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
        <PersonAvatar name={c.name} size={40} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium">{c.name}</span>
          <span className="block truncate text-[13px] text-ink-muted">{l.text}</span>
        </span>
        {l.req ? <Badge variant="accent">Pick a time</Badge> : c.status === "pending" ? <Badge variant="secondary">Waiting</Badge> : c.status === "accepted" ? <Badge variant="success">Accepted</Badge> : c.status === "declined" ? <Badge variant="secondary">Declined</Badge> : null}
      </Link>
    );
  };

  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <PageHeader title="People" description={`${z.contacts.length} ${z.contacts.length === 1 ? "person" : "people"}`} />
      <SearchField value={q} onChange={setQ} placeholder="Name, @username, email or phone" onEnter={() => canAdd && ensureContact(q).then(() => setQ("")).catch((e) => toast.error((e as Error).message))} />
      {canAdd && (
        <button onClick={() => ensureContact(q).then(() => setQ("")).catch((e) => toast.error((e as Error).message))} className="mt-2 flex h-12 w-full items-center gap-2.5 rounded-full border border-dashed border-line-strong px-4 text-left text-[15px]">
          <ZIcon name="plus-sm" className="size-[18px]" /> Add “{q.trim()}”
        </button>
      )}
      {z.contact_requests.length > 0 && (
        <>
          <SectionLabel className="mt-5">Wants to add you</SectionLabel>
          <AnimatePresence initial={false}>
            {z.contact_requests.map((r) => (
              <motion.div key={r.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -24 }} className="mt-2 rounded-lg bg-accent-soft p-4">
                <div className="flex items-center gap-3">
                  <PersonAvatar name={r.owner_name ?? "Someone"} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-medium">{r.owner_name ?? "Someone"}</span>
                    <span className="block text-[13px] text-ink-muted">Added you on Zora</span>
                  </span>
                </div>
                <div className="mt-3 flex gap-2">
                  <Button className="flex-1" disabled={busy === r.id} onClick={() => answer(r, true)}>Accept</Button>
                  <Button className="flex-1" variant="surface" disabled={busy === r.id} onClick={() => answer(r, false)}>Not now</Button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </>
      )}
      {reachable.length > 0 && <><SectionLabel className="mt-5">Recent</SectionLabel><div>{reachable.map(row)}</div></>}
      {phoneOnly.length > 0 && <><SectionLabel className="mt-5">No email yet</SectionLabel><div>{phoneOnly.map(row)}</div></>}
      {!z.loading && z.contacts.length === 0 && <p className="py-6 text-sm text-ink-muted">No one yet. Type a name, email or phone number above to add your first person.</p>}
    </div>
  );
}
