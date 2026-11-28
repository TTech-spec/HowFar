"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { PersonAvatar, ZIcon } from "@/components/app/zora";
import { type Item, first, toggleItem } from "@/lib/zora";

export function dueLabel(item: Item) {
  if (item.done_at) return `Done ${new Date(item.done_at).toLocaleDateString(undefined, { weekday: "short" })}`;
  if (!item.due_on) return "No date";
  const days = Math.round((new Date(item.due_on + "T12:00").setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 0) return `${-days} ${days === -1 ? "day" : "days"} late`;
  return new Date(item.due_on + "T12:00").toLocaleDateString(undefined, { weekday: "short" });
}
export const isLate = (item: Item) => !item.done_at && !!item.due_on && item.due_on < new Date().toISOString().slice(0, 10);

/** One item: a tick circle when it's yours, the person's face when you're waiting on them. */
export function ItemRow({ item, compact, wide }: { item: Item; compact?: boolean; /** desktop list: title on one line, day and meeting on the right */ wide?: boolean }) {
  const mine = !item.assignee_name;
  const done = !!item.done_at;
  return (
    <div className="flex items-center gap-3.5 border-b border-line/70 py-3.5 last:border-b-0">
      {mine ? (
        <motion.button whileTap={{ scale: 0.85 }} onClick={(e) => (e.stopPropagation(), toggleItem(item))} aria-label={done ? "Mark not done" : "Mark done"} aria-pressed={done} className={cn("grid size-7 shrink-0 place-items-center rounded-full transition-colors", done ? "bg-brand text-white" : "border-2 border-line-strong bg-white/60")}>
          {done && (
            <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 520, damping: 20 }} className="grid">
              <ZIcon name="check" className="size-3.5" />
            </motion.span>
          )}
        </motion.button>
      ) : (
        <button onClick={() => toggleItem(item)} aria-label="Mark done" className="relative shrink-0">
          <PersonAvatar name={item.assignee_name!} size={28} className={done ? "opacity-40" : undefined} />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-[15px]", done && "text-ink-muted")}>{item.title}</p>
        {!compact && (
          <p className={cn("mt-0.5 truncate text-[13px]", wide && "lg:hidden", isLate(item) ? "text-attention-text" : "text-ink-muted")}>
            {!mine && `${first(item.assignee_name!)} · `}
            {item.given_by && "Given to you · "}
            {dueLabel(item)}
            {item.meeting_title && (
              <>
                {" · "}
                {item.room ? <Link href={`/meetings/${item.room}`} className="hover:underline">{item.meeting_title}</Link> : item.meeting_title}
              </>
            )}
          </p>
        )}
      </div>
      {wide && !compact && (
        <span className={cn("hidden shrink-0 text-[13px] lg:block", isLate(item) ? "text-attention-text" : "text-ink-muted")}>
          {done ? "Done" : dueLabel(item)}
          {item.meeting_title && ` · ${item.meeting_title}`}
        </span>
      )}
      {compact && <span className={cn("shrink-0 text-[13px]", isLate(item) ? "text-attention-text" : "text-ink-muted")}>{done ? "Done" : dueLabel(item)}</span>}
    </div>
  );
}
