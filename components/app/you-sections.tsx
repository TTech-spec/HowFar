"use client";
import * as React from "react";
import Link from "next/link";
import { CalendarDays, Landmark, Plus } from "lucide-react";
import { toast } from "sonner";
import { useZora } from "@/lib/zora";
import { Switch } from "@/components/ui/switch";
import { PersonAvatar } from "@/components/app/zora";
import { cardCls } from "@/components/app/contact-card";

const row = "flex min-h-[56px] w-full items-center gap-3 border-b border-[#eceaf2] px-4 text-left last:border-0";

/** A set of switches saved on this device as they change (until the server settings exist). */
export function useLocalFlags<T extends Record<string, boolean>>(key: string, init: T): [T, (k: keyof T, v: boolean) => void] {
  const [v, setV] = React.useState<T>(init);
  React.useEffect(() => { try { const s = localStorage.getItem(key); if (s) setV({ ...init, ...JSON.parse(s) }); } catch {} }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [v, (k, on) => setV((o) => { const n = { ...o, [k]: on }; try { localStorage.setItem(key, JSON.stringify(n)); } catch {} return n; })];
}

function SwitchRow({ label, sub, on, set }: { label: string; sub?: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className={`${row} py-3`}>
      <span className="flex-1"><span className="block text-[15px]">{label}</span>{sub && <span className="block text-[13px] text-[#6f6b80]">{sub}</span>}</span>
      <Switch checked={on} onCheckedChange={set} />
    </label>
  );
}

/** Flow 9 step 5: the five things Zora tells you about outside the app. */
export function NotificationSettings() {
  const [f, set] = useLocalFlags("zora:notify", { meet: true, replies: true, booked: true, recap: true, items: true });
  return (
    <>
      <div className={`${cardCls} overflow-hidden`}>
        <SwitchRow label="Someone wants to meet" sub="Invites, requests, reminders to reply" on={f.meet} set={(v) => set("meet", v)} />
        <SwitchRow label="Replies and changes" sub="Accepted, declined, moved, cancelled" on={f.replies} set={(v) => set("replies", v)} />
        <SwitchRow label="Someone books you" on={f.booked} set={(v) => set("booked", v)} />
        <SwitchRow label="Recap is ready" on={f.recap} set={(v) => set("recap", v)} />
        <SwitchRow label="Items due" sub="At 9:00 on the day one of yours is due" on={f.items} set={(v) => set("items", v)} />
      </div>
      <p className="mt-3 px-1 text-[13px] text-[#6f6b80]">Each switch covers the notification and the email that stands in for it. Turning one off never hides the thing in the app.</p>
    </>
  );
}

/** Flow 9 step 6: what each new meeting you host starts with. */
export function RecordingSettings() {
  const [f, set] = useLocalFlags("zora:recording", { transcript: true, recap: true, video: false });
  return (
    <>
      <div className={`${cardCls} overflow-hidden`}>
        <SwitchRow label="Transcript" on={f.transcript} set={(v) => set("transcript", v)} />
        <SwitchRow label="Recap" on={f.recap} set={(v) => set("recap", v)} />
        <SwitchRow label="Video recording" on={f.video} set={(v) => set("video", v)} />
      </div>
      <p className="mt-3 px-1 text-[13px] text-[#6f6b80]">Copied into each meeting when it’s made. Changing these doesn’t change meetings already made.</p>
    </>
  );
}

/** Flow 9 step 7: each calendar has two switches. */
export function CalendarSettings() {
  const [cals, setCals] = React.useState<{ id: string; name: string; clashes: boolean; add: boolean }[]>([]);
  React.useEffect(() => { try { setCals(JSON.parse(localStorage.getItem("zora:calendars") || "[]")); } catch {} }, []);
  const save = (n: typeof cals) => { setCals(n); try { localStorage.setItem("zora:calendars", JSON.stringify(n)); } catch {} };
  return (
    <>
      {cals.map((c) => (
        <div key={c.id} className={`${cardCls} mb-3 overflow-hidden`}>
          <div className={`${row} font-semibold`}><CalendarDays className="size-5 text-[#4546d6]" /><span className="flex-1 text-[15px]">{c.name}</span></div>
          <SwitchRow label="Check for clashes" on={c.clashes} set={(v) => save(cals.map((x) => (x.id === c.id ? { ...x, clashes: v } : x)))} />
          <SwitchRow label="Add my Zora meetings" on={c.add} set={(v) => save(cals.map((x) => (x.id === c.id ? { ...x, add: v } : x)))} />
        </div>
      ))}
      <div className={`${cardCls} overflow-hidden`}>
        <button onClick={() => toast("Connecting a calendar opens the provider’s sign-in once the server work is done.")} className={`${row} text-[#5b5cf0]`}><Plus className="size-4" /> Connect a calendar</button>
      </div>
    </>
  );
}

/** Flow 9 step 8: where money from paid bookings goes. Only the last four digits show. */
export function PayoutSettings() {
  return (
    <>
      <div className={`${cardCls} overflow-hidden`}>
        <div className={row}><Landmark className="size-5 text-[#4546d6]" /><span className="flex-1 text-[15px]">Bank account</span><span className="text-[13px] text-[#a29eb0]">None yet</span></div>
        <button onClick={() => toast("Adding a bank account comes with the payment provider.")} className={`${row} text-[#5b5cf0]`}><Plus className="size-4" /> Add a bank account</button>
      </div>
      <h2 className="mt-6 mb-2 text-[13px] font-semibold text-[#6f6b80]">Payouts</h2>
      <p className="px-1 text-[15px] text-[#6f6b80]">No payouts yet. Money from paid bookings shows here once it’s paid out. The schedule depends on the payment provider.</p>
    </>
  );
}

/** Flow 9 step 9: the people you blocked. */
export function BlockedSettings() {
  const z = useZora();
  const [ids, setIds] = React.useState<string[]>([]);
  React.useEffect(() => { try { setIds(Object.keys(localStorage).filter((k) => k.startsWith("zora:blocked:")).map((k) => k.slice(13))); } catch {} }, []);
  const people = ids.map((id) => ({ id, name: z.contacts.find((c) => c.id === id)?.name ?? "Someone" }));
  const unblock = (id: string, name: string) => {
    try { localStorage.removeItem(`zora:blocked:${id}`); } catch {}
    setIds((l) => l.filter((x) => x !== id));
    toast(`${name} can reach you again`, { action: { label: "Undo", onClick: () => { try { localStorage.setItem(`zora:blocked:${id}`, "1"); } catch {} setIds((l) => [...l, id]); } } });
  };
  if (!people.length) return <p className="text-[15px] text-[#6f6b80]">You haven’t blocked anyone. You can block someone from their page in People.</p>;
  return (
    <div className={`${cardCls} overflow-hidden`}>
      {people.map((p) => (
        <div key={p.id} className={row}>
          <PersonAvatar name={p.name} size={32} />
          <Link href={`/people/${p.id}`} className="flex-1 text-[15px]">{p.name}</Link>
          <button onClick={() => unblock(p.id, p.name)} className="h-9 rounded-full bg-[#eeeefe] px-3 text-[13px] font-semibold text-[#4546d6]">Unblock</button>
        </div>
      ))}
    </div>
  );
}
