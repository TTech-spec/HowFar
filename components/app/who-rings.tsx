"use client";
import * as React from "react";
import { Check, PhoneIncoming } from "lucide-react";
import { Sheet } from "@/components/app/meeting-views";

/* Flow 11: each person controls who can ring them. Saved on this device until the server setting exists. */
const KEY = "zora:who-rings";
const OPTIONS = ["People I’ve met with", "Nobody"] as const;

export function WhoRingsSetting() {
  const [value, setValue] = React.useState<string>(OPTIONS[0]);
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    try {
      const v = localStorage.getItem(KEY);
      if (v && (OPTIONS as readonly string[]).includes(v)) setValue(v);
    } catch {}
  }, []);
  const pick = (v: string) => {
    setValue(v);
    setOpen(false);
    try { localStorage.setItem(KEY, v); } catch {}
  };
  return (
    <>
      <div className="glass mt-5 rounded-[22px] px-4">
        <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 py-[14px] text-left">
          <span className="grid size-10 place-items-center rounded-[14px] bg-accent-soft text-accent-text"><PhoneIncoming className="size-[18px]" /></span>
          <span className="flex-1 text-[15px] font-medium">Who can ring me</span>
          <span className="text-[13px] text-accent-text">{value}</span>
        </button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Who can ring me">
        <div className="mt-2 divide-y divide-line">
          {OPTIONS.map((o) => (
            <button key={o} type="button" onClick={() => pick(o)} className="flex w-full items-center gap-3 py-[14px] text-left text-[15px]">
              <span className="flex-1">{o}</span>
              {value === o && <Check className="size-[18px] text-brand" />}
            </button>
          ))}
        </div>
      </Sheet>
    </>
  );
}
