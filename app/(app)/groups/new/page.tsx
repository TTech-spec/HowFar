"use client";
import { useBack, useFinish } from "@/lib/nav";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PersonAvatar, SectionLabel, ZIcon } from "@/components/app/zora";
import { Done, FlowScreen, FlowTitle, Primary, Rings, SearchField, Secondary } from "@/components/app/flow";
import { type Group, contactLine, createGroup, ensureContact, useZora } from "@/lib/zora";

/** Flow 8: make a group. Name it, pick who's in it, then offer a weekly meeting. */
export default function NewGroup() {
  const router = useRouter();
  const leave = useBack("/groups");
  const finish = useFinish();
  const z = useZora();
  const [step, setStep] = React.useState(1);
  const [name, setName] = React.useState("");
  const [q, setQ] = React.useState("");
  const [ids, setIds] = React.useState<string[]>([]);
  // From People's Select: the chosen people are already ticked.
  React.useEffect(() => {
    const w = new URLSearchParams(window.location.search).get("with");
    if (w) setIds(w.split(",").filter(Boolean));
  }, []);
  const [made, setMade] = React.useState<Group | null>(null);
  const [saving, setSaving] = React.useState(false);
  const list = z.contacts.filter((c) => !q || [c.name, c.email, c.phone].some((v) => v?.toLowerCase().includes(q.toLowerCase())));
  const toggle = (id: string) => setIds((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const addNew = () => q.trim().length > 1 && ensureContact(q).then((c) => { setIds((x) => (x.includes(c.id) ? x : [...x, c.id])); setQ(""); }).catch((e) => toast.error((e as Error).message));

  async function make() {
    setSaving(true);
    try {
      setMade(await createGroup(name, ids));
      setStep(3);
    } catch (e) {
      toast.error((e as Error).message);
    }
    setSaving(false);
  }

  if (step === 3 && made)
    return (
      <FlowScreen close onBack={() => finish(`/groups/${made.id}`)}>
        <Done mark={<Rings><ZIcon name="tab-groups" className="size-9" /></Rings>} title={`${made.name} is ready`} sub={`${ids.length} ${ids.length === 1 ? "person" : "people"}. Only you see this list.`}>
          <div className="mt-8 w-full rounded-lg bg-surface p-4 text-left">
            <p className="font-display text-lg font-bold">Do you meet every week?</p>
            <p className="mt-1 text-sm leading-snug text-ink-muted">Set it up once and everyone is invited each week.</p>
            <Primary className="mt-4 w-full" size="lg" onClick={() => router.push(`/meet/new?group=${made.id}&weekly=1`)}>Set up a weekly meeting</Primary>
            <button className="mt-2 h-11 w-full text-sm text-ink-muted" onClick={() => finish(`/groups/${made.id}`)}>Not now</button>
          </div>
        </Done>
      </FlowScreen>
    );

  return (
    <FlowScreen close={step === 1} onBack={() => (step === 1 ? leave() : setStep(1))} step={step} steps={2} footer={step === 1 ? <Primary disabled={!name.trim()} onClick={() => setStep(2)}>Next</Primary> : <Primary disabled={saving || ids.length === 0} onClick={make}>{saving ? "Making…" : `Make the group · ${ids.length}`}</Primary>}>
      {step === 1 ? (
        <>
          <FlowTitle>Name your group</FlowTitle>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && name.trim() && setStep(2)} placeholder="Grace Chapel Choir" className="mt-8 w-full border-b-2 border-ink bg-transparent pb-2.5 font-display text-[28px] font-bold tracking-[-0.6px] outline-none placeholder:text-ink-faint/60" />
          <div className="mt-5 flex gap-3 rounded-lg bg-surface p-4 text-sm leading-snug text-ink-muted">
            <ZIcon name="tab-groups" className="size-5 shrink-0 text-brand" /> Only you see this list. People in it just get your invites.
          </div>
        </>
      ) : (
        <>
          <FlowTitle>Who’s in it?</FlowTitle>
          <div className="mt-5"><SearchField value={q} onChange={setQ} placeholder="Name, @username, email or phone" onEnter={addNew} /></div>
          {q.trim().length > 1 && list.length === 0 && (
            <button onClick={addNew} className="mt-2 flex h-12 w-full items-center gap-2.5 rounded-full border border-dashed border-line-strong px-4 text-left text-[15px]"><ZIcon name="plus-sm" className="size-[18px]" /> Add “{q.trim()}”</button>
          )}
          <SectionLabel className="mt-5">{ids.length ? `${ids.length} picked` : "Pick people"}</SectionLabel>
          <div>
            {list.map((c) => {
              const on = ids.includes(c.id);
              return (
                <button key={c.id} onClick={() => toggle(c.id)} aria-pressed={on} className="flex w-full items-center gap-3 border-b border-line py-3 text-left last:border-b-0">
                  <PersonAvatar name={c.name} size={40} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-base font-medium">{c.name}</span><span className="block truncate text-[13px] text-ink-muted">{contactLine(c) ?? "No details yet"}</span></span>
                  <span className={on ? "grid size-6 place-items-center rounded-full bg-brand text-white" : "size-6 rounded-full border-2 border-line-strong"}>{on && <ZIcon name="check" className="size-3.5" />}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-[13px] leading-snug text-ink-muted">People without the app still get your invites by link.</p>
          <Secondary className="hidden" />
        </>
      )}
    </FlowScreen>
  );
}
