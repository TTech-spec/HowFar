"use client";
import * as React from "react";
import { toast } from "sonner";
import { Check, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { PersonAvatar } from "@/components/app/zora";
import { Sheet } from "@/components/app/meeting-views";
import { type Contact, addInvitees, ensureContact, useZora } from "@/lib/zora";

/* Flow 11 step 3: choosing people happens inside the call. Adding rings them (or emails a Join link). */
export function AddPeopleSheet({ open, onClose, room, onAdded }: { open: boolean; onClose: () => void; room: string; onAdded: () => void }) {
  const z = useZora();
  const [q, setQ] = React.useState("");
  const [picked, setPicked] = React.useState<Contact[]>([]);
  const [busy, setBusy] = React.useState(false);
  const already = new Set(z.meeting_invites.filter((i) => i.room === room).map((i) => i.contact_id));
  const term = q.trim().toLowerCase().replace(/^@/, "");
  const people = z.contacts
    .filter((c) => !already.has(c.id) && (!term || [c.name, c.email, c.phone].some((v) => v?.toLowerCase().includes(term))))
    .sort((a, b) => a.name.localeCompare(b.name));
  const has = (c: Contact) => picked.some((x) => x.id === c.id);
  const typed = q.trim();
  const canType = !people.length && (/^\S+@\S+\.\S+$/.test(typed) || (typed.startsWith("@") && typed.length > 2));

  async function addTyped() {
    try {
      const c = await ensureContact(typed);
      setPicked((p) => (p.some((x) => x.id === c.id) ? p : [...p, c]));
      setQ("");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  async function done() {
    if (!picked.length) return onClose();
    setBusy(true);
    try {
      await addInvitees(room, picked.map((c) => ({ contact_id: c.id, name: c.name, email: c.email })));
      onAdded();
      setPicked([]);
      onClose();
    } catch (e) {
      toast.error("Couldn’t add them", { description: (e as Error).message });
    }
    setBusy(false);
  }

  return (
    <Sheet open={open} onClose={onClose} title="Add people">
      <div className="mt-3 flex items-center gap-2 rounded-full bg-[#f3f2f8] px-4">
        <Search className="size-4 text-ink-faint" />
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && canType && addTyped()} placeholder="Name, email or @tag" className="h-11 flex-1 bg-transparent text-[15px] text-ink outline-none" />
      </div>
      <div className="mt-2 max-h-[50vh] overflow-y-auto">
        {canType && (
          <button type="button" onClick={addTyped} className="flex w-full items-center gap-3 py-3 text-left text-[15px] text-accent-text">Add {typed}</button>
        )}
        {people.map((c) => (
          <button key={c.id} type="button" onClick={() => setPicked((p) => (has(c) ? p.filter((x) => x.id !== c.id) : [...p, c]))} className="flex w-full items-center gap-3 py-3 text-left">
            <PersonAvatar name={c.name} size={40} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium text-ink">{c.name}</span>
              <span className="block truncate text-[13px] text-ink-muted">{c.email || "Gets a link"}</span>
            </span>
            <span className={cn("grid size-[22px] place-items-center rounded-full border", has(c) ? "border-brand bg-brand text-white" : "border-line-strong")}>{has(c) && <Check className="size-3.5" />}</span>
          </button>
        ))}
      </div>
      <button type="button" disabled={busy} onClick={done} className="mt-3 h-[50px] w-full rounded-full bg-brand text-[15px] font-semibold text-white">
        {busy ? "Adding…" : picked.length ? `Add ${picked.length} ${picked.length === 1 ? "person" : "people"}` : "Done"}
      </button>
    </Sheet>
  );
}
