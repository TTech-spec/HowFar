"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Link2, Ticket, X } from "lucide-react";
import { toast } from "sonner";
import { createEventType, useSession } from "@/lib/data";
import { cardCls } from "@/components/app/contact-card";
import { AvailabilityScreen, DetailsScreen, GROUPS, summary, useTypeSettings, type TypeSettings } from "@/components/app/booking-type-settings";

const COLOURS = ["#5b5cf0", "#e5484d", "#f08c00", "#2f9e44", "#1c7ed6", "#ae3ec9", "#0ca678", "#d6336c", "#495057"];
const mins = (v: string) => (/hour/.test(v) ? parseFloat(v) * 60 || 60 : parseInt(v) || 0);
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "meeting";

/** Flow 8 steps 26–29: creating a type, three steps with a progress bar. Closing midway keeps a draft. */
export default function NewBookingType() {
  const router = useRouter();
  const { profile } = useSession();
  const [step, setStep] = React.useState(0);
  const [name, setName] = React.useState("");
  const [colour, setColour] = React.useState(COLOURS[0]);
  const [desc, setDesc] = React.useState("");
  const [s, set] = useTypeSettings("draft");
  const [busy, setBusy] = React.useState(false);
  const [made, setMade] = React.useState<{ id?: string; slug: string } | null>(null);
  React.useEffect(() => { try { const d = JSON.parse(localStorage.getItem("zora:type-draft") || "{}"); if (d.name) { setName(d.name); setColour(d.colour); setDesc(d.desc ?? ""); } } catch {} }, []);
  React.useEffect(() => { try { localStorage.setItem("zora:type-draft", JSON.stringify({ name, colour, desc })); } catch {} }, [name, colour, desc]);

  async function create() {
    setBusy(true);
    const slug = slugify(name);
    try {
      const r = await createEventType({
        title: name.trim(), slug, description: desc || undefined, duration: mins(s.duration), location: s.location, kind: Number(s.seats) > 1 ? "group" : "one_on_one",
        capacity: Number(s.seats) > 1 ? Number(s.seats) : undefined, paid: s.paid, price: parseFloat(s.price) || 0, currency: "GBP", requiresApproval: s.approval,
        bufferBefore: mins(s.bufferBefore), bufferAfter: mins(s.bufferAfter), minNoticeHours: mins(s.notice) / 60, questions: s.questions, settings: s as unknown as Record<string, unknown>,
      });
      if (r.id) { localStorage.setItem(`zora:type-settings:${r.id}`, JSON.stringify(s)); localStorage.setItem(`zora:type-colour:${r.id}`, JSON.stringify(colour)); }
      localStorage.removeItem("zora:type-draft"); localStorage.removeItem("zora:type-settings:draft");
      setMade({ id: r.id, slug });
    } catch (e) { toast.error("Couldn’t create it", { description: (e as Error).message }); }
    setBusy(false);
  }

  const url = typeof window !== "undefined" ? `${window.location.origin}/book/${profile?.username ?? ""}/${made?.slug ?? ""}` : "";
  if (made)
    return (
      <div className="mx-auto w-full max-w-[430px] lg:mx-0">
        <Ticket className="size-8" style={{ color: colour }} />
        <h1 className="mt-3 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{name} is live</h1>
        <div className={`${cardCls} mt-4 flex items-center gap-3 p-4`}>
          <Link2 className="size-5 text-[#4546d6]" />
          <span className="min-w-0 flex-1 truncate text-[15px]">{url.replace(/^https?:\/\//, "")}</span>
          <button onClick={() => (navigator.share ? navigator.share({ url }).catch(() => {}) : navigator.clipboard.writeText(url).then(() => toast("Link copied")))} className="h-9 rounded-full bg-[#5b5cf0] px-4 text-[13px] font-semibold text-white">Share</button>
        </div>
        <div className={`${cardCls} mt-3 overflow-hidden`}>
          {(["questions", "reminders"] as const).map((g) => (
            <div key={g} className="border-b border-[#eceaf2] px-4 py-3 last:border-0"><span className="block text-[15px]">{GROUPS[g]}</span><span className="block text-[13px] text-[#6f6b80]">{summary(g, s as TypeSettings)}</span></div>
          ))}
        </div>
        <button onClick={() => router.push(made.id ? `/booking/types/${made.id}` : "/booking")} className="mt-6 h-[52px] w-full rounded-full bg-[#5b5cf0] text-[15px] font-semibold text-white">Done</button>
      </div>
    );

  return (
    <div className="mx-auto w-full max-w-[430px] pb-28 lg:mx-0">
      <div className="flex items-center gap-3">
        <Link href="/booking" aria-label="Close" className="glass grid size-11 place-items-center rounded-full"><X className="size-5" /></Link>
        <div className="flex flex-1 gap-1.5">{[0, 1, 2].map((i) => <span key={i} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-[#5b5cf0]" : "bg-[#e4e2ec]"}`} />)}</div>
        <span className="text-[13px] text-[#6f6b80]">{step + 1} of 3</span>
      </div>
      <h1 className="mt-5 mb-4 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{["New booking type", "Details", "Availability"][step]}</h1>
      {step === 0 && (
        <div className="flex flex-col gap-3">
          <div className={`${cardCls} p-4`}>
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, e.g. Intro call" className="w-full bg-transparent text-[17px] font-semibold outline-none" />
          </div>
          <div className={`${cardCls} grid grid-cols-9 gap-2 p-4`}>
            {COLOURS.map((k) => <button key={k} aria-label={k} onClick={() => setColour(k)} className="aspect-square rounded-full" style={{ background: k, boxShadow: k === colour ? "0 0 0 2px #fff, 0 0 0 4px #18162e" : undefined }} />)}
          </div>
          <div className={`${cardCls} p-4`}>
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} placeholder="Description (optional)" className="w-full resize-none bg-transparent text-[15px] outline-none" />
          </div>
        </div>
      )}
      {step === 1 && <DetailsScreen s={s} set={set} />}
      {step === 2 && <AvailabilityScreen s={s} set={set} />}
      <div className="fab-lift fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-[430px] gap-2 bg-[#f6f4fb]/95 px-4 pt-3 pb-6 backdrop-blur">
        {step > 0 && <button onClick={() => setStep(step - 1)} className="h-[52px] flex-1 rounded-full border border-[#dcd9e6] bg-white text-[15px]">Back</button>}
        <button disabled={!name.trim() || busy} onClick={() => (step < 2 ? setStep(step + 1) : create())} className="h-[52px] flex-[2] rounded-full bg-[#5b5cf0] text-[15px] font-semibold text-white disabled:opacity-40">
          {step < 2 ? "Continue" : busy ? "Creating…" : "Create type"}
        </button>
      </div>
    </div>
  );
}
