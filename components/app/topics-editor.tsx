"use client";
import * as React from "react";
import { Reorder, useDragControls } from "framer-motion";
import { ArrowLeft, GripVertical, Plus, X } from "lucide-react";

/* Flow 12 · Topics: a plain list, reordered by dragging, "Add a topic" last. Nothing is kept until Save. */

type Row = { id: string; title: string };
let seq = 0;
const row = (title: string): Row => ({ id: `t${++seq}`, title });

function TopicRow({ r, onChange, onRemove, autoFocus }: { r: Row; onChange: (t: string) => void; onRemove: () => void; autoFocus?: boolean }) {
  const drag = useDragControls();
  return (
    <Reorder.Item value={r} dragListener={false} dragControls={drag} className="flex min-h-[56px] items-center gap-3 border-b border-[#eceaf2] bg-white px-4">
      <button aria-label="Drag to reorder" onPointerDown={(e) => drag.start(e)} className="-ml-1 cursor-grab touch-none text-[#a29eb0]">
        <GripVertical className="size-5" />
      </button>
      <input autoFocus={autoFocus} value={r.title} onChange={(e) => onChange(e.target.value)} placeholder="Topic" aria-label="Topic" className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-[#a29eb0]" />
      <button aria-label="Remove topic" onClick={onRemove} className="text-[#a29eb0]">
        <X className="size-[18px]" />
      </button>
    </Reorder.Item>
  );
}

export function TopicsEditor({ title, initial, series, onBack, onSave }: { title: string; initial: string[]; series?: boolean; onBack: () => void; onSave: (titles: string[]) => void }) {
  const [rows, setRows] = React.useState<Row[]>(() => initial.map(row));
  const [fresh, setFresh] = React.useState<string | null>(null);
  const clean = rows.map((r) => r.title.trim()).filter(Boolean);
  const changed = JSON.stringify(clean) !== JSON.stringify(initial);
  return (
    <div className="mx-auto min-h-dvh w-full max-w-md pt-2 pb-10">
      <div className="flex h-12 items-center justify-between">
        <button onClick={onBack} aria-label="Back" className="pressable -ml-2 grid size-11 place-items-center rounded-full">
          <ArrowLeft className="size-6" />
        </button>
        <button disabled={!changed} onClick={() => onSave(clean)} className="px-2 text-[17px] font-semibold text-[#5b5cf0] disabled:text-[#a29eb0]">
          Save
        </button>
      </div>
      <p className="mt-2 text-sm text-[#6f6b80]">{title}</p>
      <h1 className="mt-0.5 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">Topics</h1>
      <div className="mt-5 overflow-hidden rounded-[22px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <Reorder.Group axis="y" values={rows} onReorder={setRows}>
          {rows.map((r) => (
            <TopicRow
              key={r.id}
              r={r}
              autoFocus={r.id === fresh}
              onChange={(t) => setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, title: t } : x)))}
              onRemove={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
            />
          ))}
        </Reorder.Group>
        <button
          onClick={() => {
            const n = row("");
            setFresh(n.id);
            setRows((rs) => [...rs, n]);
          }}
          className="flex min-h-[56px] w-full items-center gap-3 px-4 text-[17px] font-medium text-[#4546d6]"
        >
          <span className="grid size-7 place-items-center rounded-full bg-[#eeeefe]"><Plus className="size-4" /></span>
          Add a topic
        </button>
      </div>
      <p className="mt-3 px-1 text-[13px] text-[#a29eb0]">{series ? "Changes apply to this date and every later one. " : ""}Nobody is told.</p>
    </div>
  );
}
