"use client";
import * as React from "react";
import { Check, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Sheet } from "@/components/app/meeting-views";
import { cardCls } from "@/components/app/contact-card";
import { Switch } from "@/components/ui/switch";

export type Question = { id: string; text: string; kind: "short" | "long" | "choice"; required: boolean; options?: string[] };
export type Reminder = { id: string; when: string; email: boolean; phone: boolean; message: string };
export type TypeSettings = {
  duration: string; location: string; seats: string; allowGuests: boolean; approval: boolean;
  paid: boolean; price: string; refund: string;
  ownHours: boolean; notice: string; window: string; bufferBefore: string; bufferAfter: string; dailyLimit: string;
  questions: Question[]; reminders: Reminder[];
};
export const DEFAULT_REMINDER = "Hi {guest first name}, a reminder of your {booking type} with {your name} on {date} at {time}. Need to change it? {reschedule link}";
export const DEFAULT_SETTINGS: TypeSettings = {
  duration: "30 min", location: "Zora call", seats: "1", allowGuests: false, approval: false,
  paid: false, price: "", refund: "Up to 24 hours before",
  ownHours: false, notice: "4 hours", window: "60 days", bufferBefore: "None", bufferAfter: "None", dailyLimit: "No limit",
  questions: [], reminders: [{ id: "r1", when: "1 day before", email: true, phone: false, message: DEFAULT_REMINDER }],
};

const KEY = (id: string) => `zora:type-settings:${id}`;
/** Saved as it changes; there is no Save button. (On this device until the server work.) */
export function useTypeSettings(id: string): [TypeSettings, (p: Partial<TypeSettings>) => void] {
  const [s, setS] = React.useState<TypeSettings>(DEFAULT_SETTINGS);
  React.useEffect(() => { try { const v = localStorage.getItem(KEY(id)); if (v) setS({ ...DEFAULT_SETTINGS, ...JSON.parse(v) }); } catch {} }, [id]);
  const set = React.useCallback((p: Partial<TypeSettings>) => setS((old) => { const n = { ...old, ...p }; try { localStorage.setItem(KEY(id), JSON.stringify(n)); } catch {} return n; }), [id]);
  return [s, set];
}

const MENUS: Record<string, string[]> = {
  duration: ["15 min", "30 min", "45 min", "1 hour", "90 min", "2 hours"],
  location: ["Zora call", "Phone call", "In person"],
  seats: ["1", "2", "5", "10", "20"],
  refund: ["Up to 24 hours before", "Up to 48 hours before", "Up to 7 days before", "Any time before"],
  notice: ["None", "1 hour", "4 hours", "1 day", "2 days"],
  window: ["14 days", "30 days", "60 days", "90 days"],
  bufferBefore: ["None", "5 min", "10 min", "15 min", "30 min"],
  bufferAfter: ["None", "5 min", "10 min", "15 min", "30 min"],
  dailyLimit: ["No limit", "1", "2", "4", "6", "8"],
  when: ["1 hour before", "3 hours before", "1 day before", "2 days before", "1 week before"],
};

const rowCls = "flex min-h-[56px] w-full items-center gap-3 border-b border-[#eceaf2] px-4 text-left last:border-0";

/** Step 17: a row shows its value; tapping opens its choices in place, current one ticked. Custom lets you type. */
function MenuRow({ label, value, menu, onPick, disabled }: { label: string; value: string; menu: string[]; onPick: (v: string) => void; disabled?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [custom, setCustom] = React.useState<string | null>(null);
  return (
    <>
      <button disabled={disabled} onClick={() => setOpen(true)} className={`${rowCls} disabled:opacity-50`}>
        <span className="flex-1 text-[15px]">{label}</span>
        <span className="text-[15px] text-[#6f6b80]">{value}</span>
        <ChevronRight className="size-4 text-[#a29eb0]" />
      </button>
      <Sheet open={open} onClose={() => { setOpen(false); setCustom(null); }} title={label}>
        {custom === null ? (
          <>
            {menu.map((m) => (
              <button key={m} onClick={() => { onPick(m); setOpen(false); }} className="flex min-h-[52px] w-full items-center border-b border-[#eceaf2] text-left text-[15px]">
                <span className="flex-1">{m}</span>{m === value && <Check className="size-5 text-[#5b5cf0]" />}
              </button>
            ))}
            <button onClick={() => setCustom("")} className="flex min-h-[52px] w-full items-center text-left text-[15px] text-[#5b5cf0]">Custom</button>
          </>
        ) : (
          <>
            <input autoFocus value={custom} onChange={(e) => setCustom(e.target.value)} className="h-12 w-full rounded-[14px] border border-[#eceaf2] px-3 text-[15px]" placeholder={value} />
            <button disabled={!custom.trim()} onClick={() => { onPick(custom.trim()); setOpen(false); setCustom(null); }} className="mt-3 h-12 w-full rounded-full bg-[#5b5cf0] text-[15px] font-semibold text-white disabled:opacity-40">Done</button>
          </>
        )}
      </Sheet>
    </>
  );
}
function SwitchRow({ label, on, set, disabled, note }: { label: string; on: boolean; set: (v: boolean) => void; disabled?: boolean; note?: string }) {
  return (
    <div className="border-b border-[#eceaf2] px-4 py-3 last:border-0">
      <label className="flex items-center gap-3"><span className="flex-1 text-[15px]">{label}</span><Switch checked={on} disabled={disabled} onCheckedChange={set} /></label>
      {note && <p className="mt-1 text-[13px] text-[#6f6b80]">{note}</p>}
    </div>
  );
}

/** Steps 13–15. */
export function DetailsScreen({ s, set }: { s: TypeSettings; set: (p: Partial<TypeSettings>) => void }) {
  const many = Number(s.seats) > 1;
  return (
    <div className="flex flex-col gap-3">
      <div className={`${cardCls} overflow-hidden`}>
        <MenuRow label="Duration" value={s.duration} menu={MENUS.duration} onPick={(v) => set({ duration: v })} />
        <MenuRow label="Location" value={s.location} menu={MENUS.location} onPick={(v) => set({ location: v })} />
        <MenuRow label="Seats per time slot" value={s.seats} menu={MENUS.seats} onPick={(v) => set({ seats: v, ...(Number(v) > 1 ? { allowGuests: false } : {}) })} />
        <SwitchRow label="Allow guests" on={s.allowGuests && !many} disabled={many} set={(v) => set({ allowGuests: v })} note={many ? "Off while more than one guest can book a time." : "The person booking can bring others, at one price."} />
        <SwitchRow label="Require approval" on={s.approval} set={(v) => set({ approval: v })} note={s.approval ? "You have 48 hours to answer each request. Guests can cancel until you do." : undefined} />
      </div>
      <div className={`${cardCls} overflow-hidden`}>
        <SwitchRow label="Paid booking" on={s.paid} set={(v) => set({ paid: v })} />
        {s.paid && (
          <>
            <label className={rowCls}><span className="flex-1 text-[15px]">Amount</span><input inputMode="decimal" value={s.price} onChange={(e) => set({ price: e.target.value })} placeholder="0.00" className="w-28 bg-transparent text-right text-[15px] outline-none" /></label>
            <MenuRow label="Refund if cancelled" value={s.refund} menu={MENUS.refund} onPick={(v) => set({ refund: v })} />
          </>
        )}
      </div>
    </div>
  );
}

/** Step 16. */
export function AvailabilityScreen({ s, set }: { s: TypeSettings; set: (p: Partial<TypeSettings>) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className={`${cardCls} overflow-hidden`}>
        <a href="/availability" className={rowCls}><span className="flex-1"><span className="block text-[15px]">Hours</span><span className="block text-[13px] text-[#6f6b80]">{s.ownHours ? "Hours for this type" : "Your usual hours"}</span></span><span className="text-[15px] text-[#5b5cf0]">Edit</span></a>
      </div>
      <div className={`${cardCls} overflow-hidden`}>
        <MenuRow label="Minimum notice" value={s.notice} menu={MENUS.notice} onPick={(v) => set({ notice: v })} />
        <MenuRow label="Booking window" value={s.window} menu={MENUS.window} onPick={(v) => set({ window: v })} />
        <MenuRow label="Buffer before" value={s.bufferBefore} menu={MENUS.bufferBefore} onPick={(v) => set({ bufferBefore: v })} />
        <MenuRow label="Buffer after" value={s.bufferAfter} menu={MENUS.bufferAfter} onPick={(v) => set({ bufferAfter: v })} />
        <MenuRow label="Daily limit" value={s.dailyLimit} menu={MENUS.dailyLimit} onPick={(v) => set({ dailyLimit: v })} />
      </div>
      <p className="px-1 text-[13px] text-[#6f6b80]">Minimum notice is how soon before a time someone can still book it. The limit across all types is on the Booking tab.</p>
    </div>
  );
}

const KIND = { short: "Short text", long: "Long text", choice: "Multiple choice" } as const;
/** Steps 18–19. */
export function QuestionsScreen({ s, set }: { s: TypeSettings; set: (p: Partial<TypeSettings>) => void }) {
  const [edit, setEdit] = React.useState<Question | null>(null);
  const save = (q: Question) => set({ questions: s.questions.some((x) => x.id === q.id) ? s.questions.map((x) => (x.id === q.id ? q : x)) : [...s.questions, q] });
  return (
    <div className="flex flex-col gap-3">
      <div className={`${cardCls} overflow-hidden`}>
        {[["Name", "Required"], ["Email", "Required"], ["Phone number", "Can be skipped"]].map(([a, b]) => (
          <div key={a} className={rowCls}><span className="flex-1 text-[15px]">{a}</span><span className="text-[13px] text-[#a29eb0]">{b}</span></div>
        ))}
      </div>
      <div className={`${cardCls} overflow-hidden`}>
        {s.questions.map((q) => (
          <button key={q.id} onClick={() => setEdit(q)} className={rowCls}>
            <span className="min-w-0 flex-1"><span className="block truncate text-[15px]">{q.text || "Untitled question"}</span><span className="block text-[13px] text-[#6f6b80]">{KIND[q.kind]} · {q.required ? "Required" : "Optional"}</span></span>
            <ChevronRight className="size-4 text-[#a29eb0]" />
          </button>
        ))}
        <button onClick={() => setEdit({ id: Math.random().toString(36).slice(2), text: "", kind: "short", required: false })} className={`${rowCls} text-[#5b5cf0]`}><Plus className="size-4" /> Add a question</button>
      </div>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title="A question">
        {edit && (
          <div className="flex flex-col gap-3">
            <input autoFocus value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} placeholder="What do you want to ask?" className="h-12 rounded-[14px] border border-[#eceaf2] px-3 text-[15px]" />
            <div className="overflow-hidden rounded-[14px] border border-[#eceaf2]">
              {(Object.keys(KIND) as Question["kind"][]).map((k) => (
                <button key={k} onClick={() => setEdit({ ...edit, kind: k })} className="flex min-h-[48px] w-full items-center border-b border-[#eceaf2] px-3 text-left text-[15px] last:border-0"><span className="flex-1">{KIND[k]}</span>{edit.kind === k && <Check className="size-5 text-[#5b5cf0]" />}</button>
              ))}
            </div>
            {edit.kind === "choice" && (
              <textarea value={(edit.options ?? []).join("\n")} onChange={(e) => setEdit({ ...edit, options: e.target.value.split("\n") })} rows={3} placeholder="One choice per line" className="rounded-[14px] border border-[#eceaf2] p-3 text-[15px]" />
            )}
            <label className="flex items-center gap-3 px-1"><span className="flex-1 text-[15px]">Required</span><Switch checked={edit.required} onCheckedChange={(v) => setEdit({ ...edit, required: v })} /></label>
            <button disabled={!edit.text.trim()} onClick={() => { save(edit); setEdit(null); }} className="h-12 rounded-full bg-[#5b5cf0] text-[15px] font-semibold text-white disabled:opacity-40">Done</button>
            {s.questions.some((x) => x.id === edit.id) && (
              <button onClick={() => { set({ questions: s.questions.filter((x) => x.id !== edit.id) }); setEdit(null); }} className="flex h-11 items-center justify-center gap-2 text-[15px] text-[#e5484d]"><Trash2 className="size-4" /> Delete</button>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}

const PARTS = ["guest first name", "date", "time", "booking type", "your name", "location", "reschedule link"];
const SAMPLE: Record<string, string> = { "guest first name": "Kemi", date: "Mon 7 Dec", time: "11:00", "booking type": "Intro call", "your name": "you", location: "Zora call", "reschedule link": "zora.app/r/abc" };

/** Steps 20–22. Reminders go to the guest. */
export function RemindersScreen({ s, set }: { s: TypeSettings; set: (p: Partial<TypeSettings>) => void }) {
  const [openId, setOpenId] = React.useState<string | null>(null);
  const r = s.reminders.find((x) => x.id === openId);
  const upd = (p: Partial<Reminder>) => set({ reminders: s.reminders.map((x) => (x.id === openId ? { ...x, ...p } : x)) });
  const box = React.useRef<HTMLTextAreaElement>(null);
  const [typing, setTyping] = React.useState(false);
  const how = (x: Reminder) => [x.email && "email", x.phone && "phone"].filter(Boolean).join(" and ") || "off";
  if (r)
    return (
      <div className="flex flex-col gap-3">
        <button onClick={() => setOpenId(null)} className="self-start text-[15px] text-[#5b5cf0]">‹ Reminders</button>
        <div className={`${cardCls} overflow-hidden`}>
          <MenuRow label="When" value={r.when} menu={MENUS.when} onPick={(v) => upd({ when: v })} />
          <SwitchRow label="Email" on={r.email} set={(v) => upd({ email: v })} />
          <SwitchRow label="Phone" on={r.phone} set={(v) => upd({ phone: v })} note="WhatsApp and SMS, or SMS alone if the number has no WhatsApp." />
        </div>
        <div className={`${cardCls} p-4`}>
          <p className="mb-1 text-[13px] font-semibold text-[#6f6b80]">Message</p>
          <textarea ref={box} value={r.message} onFocus={() => setTyping(true)} onChange={(e) => upd({ message: e.target.value })} rows={4} className="w-full resize-none bg-transparent text-[15px] outline-none" />
          <p className="mt-2 text-[13px] text-[#6f6b80]">What one guest would get: {r.message.replace(/\{([^}]+)\}/g, (_, k) => SAMPLE[k] ?? k)}</p>
        </div>
        {typing && (
          <div className="sticky bottom-2 flex gap-2 overflow-x-auto rounded-[18px] bg-white/90 p-2 shadow scrollbar-none">
            {PARTS.map((p) => (
              <button key={p} onMouseDown={(e) => e.preventDefault()} onClick={() => {
                const el = box.current; const at = el?.selectionStart ?? r.message.length;
                const next = r.message.slice(0, at) + `{${p}}` + r.message.slice(at);
                upd({ message: next });
                requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + p.length + 2, at + p.length + 2); });
              }} className="h-9 shrink-0 rounded-full bg-[#eeeefe] px-3 text-[13px] text-[#4546d6]">{p}</button>
            ))}
            <button onClick={() => { box.current?.blur(); setTyping(false); }} className="h-9 shrink-0 rounded-full bg-[#5b5cf0] px-4 text-[13px] font-semibold text-white">Done</button>
          </div>
        )}
        <button onClick={() => { set({ reminders: s.reminders.filter((x) => x.id !== r.id) }); setOpenId(null); }} className="h-11 text-[15px] text-[#e5484d]">Delete reminder</button>
      </div>
    );
  return (
    <div className={`${cardCls} overflow-hidden`}>
      {s.reminders.map((x) => (
        <button key={x.id} onClick={() => setOpenId(x.id)} className={rowCls}>
          <span className="flex-1"><span className="block text-[15px]">{x.when}</span><span className="block text-[13px] text-[#6f6b80]">By {how(x)}</span></span>
          <ChevronRight className="size-4 text-[#a29eb0]" />
        </button>
      ))}
      <button onClick={() => { const id = Math.random().toString(36).slice(2); set({ reminders: [...s.reminders, { id, when: "1 hour before", email: true, phone: false, message: DEFAULT_REMINDER }] }); setOpenId(id); }} className={`${rowCls} text-[#5b5cf0]`}><Plus className="size-4" /> Add a reminder</button>
    </div>
  );
}

export const GROUPS = { details: "Details", availability: "Availability", questions: "Booking questions", reminders: "Reminders" } as const;
export type Group = keyof typeof GROUPS;
export function GroupScreen({ group, s, set }: { group: Group; s: TypeSettings; set: (p: Partial<TypeSettings>) => void }) {
  if (group === "details") return <DetailsScreen s={s} set={set} />;
  if (group === "availability") return <AvailabilityScreen s={s} set={set} />;
  if (group === "questions") return <QuestionsScreen s={s} set={set} />;
  return <RemindersScreen s={s} set={set} />;
}
export function summary(group: Group, s: TypeSettings) {
  if (group === "details") return `${s.duration} · ${s.location} · ${s.paid && s.price ? s.price : "Free"}`;
  if (group === "availability") return `${s.ownHours ? "Own hours" : "Your usual hours"} · ${s.notice} notice`;
  if (group === "questions") return s.questions.length ? `Name, email, phone + ${s.questions.length}` : "Name, email, phone";
  return s.reminders.length ? s.reminders.map((r) => r.when).join(", ") : "None";
}
