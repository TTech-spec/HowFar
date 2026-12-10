"use client";
import * as React from "react";
import { useParams } from "next/navigation";
import { ChevronRight, Copy, Link2, MoreHorizontal, Pencil, Share2, Ticket } from "lucide-react";
import { toast } from "sonner";
import { useBack } from "@/lib/nav";
import { useEventTypes, useSession } from "@/lib/data";
import { formatMoney } from "@/lib/utils";
import { Sheet } from "@/components/app/meeting-views";
import { cardCls } from "@/components/app/contact-card";
import { Switch } from "@/components/ui/switch";
import { ZIcon } from "@/components/app/zora";

const COLOURS = ["#5b5cf0", "#e5484d", "#f08c00", "#2f9e44", "#1c7ed6", "#ae3ec9", "#0ca678", "#d6336c", "#495057"];

function useLocal<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = React.useState<T>(init);
  React.useEffect(() => { try { const s = localStorage.getItem(key); if (s) setV(JSON.parse(s)); } catch {} }, [key]);
  return [v, (n: T) => { setV(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch {} }];
}

/** Flow 8 step 12: a booking type's page. Changes save as they are made. */
export default function BookingTypePage() {
  const { id } = useParams<{ id: string }>();
  const back = useBack("/booking");
  const { rows, setActive } = useEventTypes();
  const { profile } = useSession();
  const t = rows.find((r) => r.id === id);
  const i = rows.findIndex((r) => r.id === id);
  const [shown, setShown] = useLocal(`zora:type-shown:${id}`, true);
  const [colour, setColour] = useLocal<string | null>(`zora:type-colour:${id}`, null);
  const [desc, setDesc] = useLocal<string | null>(`zora:type-desc:${id}`, null);
  const [share, setShare] = React.useState(false);
  const [menu, setMenu] = React.useState(false);
  const [nameOpen, setNameOpen] = React.useState(false);
  const [editDesc, setEditDesc] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [origin, setOrigin] = React.useState("");
  React.useEffect(() => setOrigin(window.location.origin), []);
  if (!t) return <p className="text-[15px] text-[#6f6b80]">Loading…</p>;

  const c = colour || t.color || COLOURS[i % COLOURS.length];
  const url = `${origin}/book/${profile?.username ?? ""}/${t.slug}`;
  const copy = () => navigator.clipboard.writeText(url).then(() => toast("Link copied", { duration: 2000 }));
  const description = desc ?? t.description ?? "";
  const q = t.questions?.length ?? 0;
  const groups = [
    { label: "Details", value: `${t.duration} min · ${t.location || "Zora call"} · ${t.price ? formatMoney(t.price) : "Free"}` },
    { label: "Availability", value: `Your usual hours${t.minNoticeHours ? ` · ${t.minNoticeHours}h notice` : ""}` },
    { label: "Booking questions", value: q ? `Name, email, phone + ${q}` : "Name, email, phone" },
    { label: "Reminders", value: "1 day before, by email" },
  ];
  const row = "flex min-h-[56px] items-center gap-3 border-b border-[#eceaf2] px-4 last:border-0";

  return (
    <div className="mx-auto w-full max-w-[430px] lg:mx-0 lg:max-w-2xl">
      <div className="flex items-center justify-between">
        <button onClick={back} aria-label="Back" className="glass grid size-11 place-items-center rounded-full"><ZIcon name="back" /></button>
        <button onClick={() => setMenu(true)} aria-label="More" className="glass grid size-11 place-items-center rounded-full"><MoreHorizontal className="size-5" /></button>
      </div>
      <div className="mt-5 flex items-start gap-2">
        <Ticket className="mt-1.5 size-6 shrink-0" style={{ color: c }} />
        <h1 className="text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{t.title}</h1>
      </div>

      <div className={`${cardCls} mt-4 overflow-hidden`}>
        <div className={row}>
          <Link2 className="size-5 text-[#4546d6]" />
          <button onClick={copy} className="min-w-0 flex-1 truncate text-left text-[15px]">{url.replace(/^https?:\/\//, "")}</button>
          <button onClick={() => setShare(true)} className="h-9 rounded-full bg-[#5b5cf0] px-4 text-[13px] font-semibold text-white">Share</button>
        </div>
        <label className={row}><span className="flex-1 text-[15px]">Accepting bookings</span><Switch checked={t.active} onCheckedChange={(v) => setActive(t.id, v).catch((e: Error) => toast.error(e.message))} /></label>
        <label className={row}><span className="flex-1 text-[15px]">Show on booking page</span><Switch checked={shown} onCheckedChange={setShown} /></label>
      </div>

      <div className={`${cardCls} relative mt-3 p-4 pr-12`}>
        <p className="line-clamp-3 text-[15px] text-[#1f1d2b]">{description || <span className="text-[#a29eb0]">Add a description</span>}</p>
        <button onClick={() => { setDraft(description); setEditDesc(true); }} aria-label="Edit description" className="absolute top-3 right-3 grid size-8 place-items-center rounded-full text-[#6f6b80]"><Pencil className="size-4" /></button>
      </div>

      <div className={`${cardCls} mt-3 overflow-hidden`}>
        {groups.map((g) => (
          <div key={g.label} className={`${row} py-2`}>
            <span className="flex-1"><span className="block text-[15px]">{g.label}</span><span className="block text-[13px] text-[#6f6b80]">{g.value}</span></span>
            <ChevronRight className="size-4 text-[#a29eb0]" />
          </div>
        ))}
      </div>

      <Sheet open={share} onClose={() => setShare(false)} title="Share">
        <button onClick={() => { copy(); setShare(false); }} className="flex min-h-[56px] w-full items-center gap-3 border-b border-[#eceaf2] text-[15px]"><Copy className="size-5 text-[#4546d6]" /> Copy link</button>
        <button onClick={() => navigator.share?.({ url }).catch(() => {})} className="flex min-h-[56px] w-full items-center gap-3 border-b border-[#eceaf2] text-[15px]"><Share2 className="size-5 text-[#4546d6]" /> Send another way</button>
        <a href={url} target="_blank" rel="noreferrer" className="flex min-h-[56px] items-center gap-3 text-[15px]"><Link2 className="size-5 text-[#4546d6]" /> See the page</a>
      </Sheet>

      <Sheet open={menu} onClose={() => setMenu(false)}>
        <button onClick={() => { setMenu(false); setNameOpen(true); }} className="flex min-h-[56px] w-full items-center border-b border-[#eceaf2] text-[15px]">Name and colour</button>
        <button onClick={() => { setMenu(false); toast("Duplicating comes with the server work"); }} className="flex min-h-[56px] w-full items-center border-b border-[#eceaf2] text-[15px]">Duplicate</button>
        <button onClick={() => { setMenu(false); toast("Deleting comes with the server work"); }} className="flex min-h-[56px] w-full items-center text-[15px] text-[#e5484d]">Delete</button>
      </Sheet>

      <Sheet open={nameOpen} onClose={() => setNameOpen(false)} title="Name and colour">
        <p className="text-[15px]">{t.title}</p>
        <div className="mt-4 grid grid-cols-9 gap-2">
          {COLOURS.map((k) => (
            <button key={k} aria-label={k} onClick={() => setColour(k)} className="aspect-square rounded-full" style={{ background: k, boxShadow: k === c ? "0 0 0 2px #fff, 0 0 0 4px #18162e" : undefined }} />
          ))}
        </div>
        <p className="mt-3 text-[13px] text-[#6f6b80]">The colour marks its bookings everywhere else.</p>
      </Sheet>

      <Sheet open={editDesc} onClose={() => setEditDesc(false)} title="Description">
        <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={5} className="w-full rounded-[14px] border border-[#eceaf2] p-3 text-[15px]" />
        <button onClick={() => { setDesc(draft); setEditDesc(false); }} className="mt-3 h-12 w-full rounded-full bg-[#5b5cf0] text-[15px] font-semibold text-white">Done</button>
      </Sheet>
    </div>
  );
}
