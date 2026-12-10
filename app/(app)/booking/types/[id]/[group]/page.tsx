"use client";
import { useParams } from "next/navigation";
import { useBack } from "@/lib/nav";
import { useEventTypes } from "@/lib/data";
import { ZIcon } from "@/components/app/zora";
import { GROUPS, GroupScreen, useTypeSettings, type Group } from "@/components/app/booking-type-settings";

/** A booking type's group screen (Details, Availability, Booking questions, Reminders). Saves as you go. */
export default function TypeGroupPage() {
  const { id, group } = useParams<{ id: string; group: Group }>();
  const back = useBack(`/booking/types/${id}`);
  const { rows } = useEventTypes();
  const [s, set] = useTypeSettings(id);
  const t = rows.find((r) => r.id === id);
  return (
    <div className="mx-auto w-full max-w-[430px] pb-10 lg:mx-0 lg:max-w-2xl">
      <button onClick={back} aria-label="Back" className="glass grid size-11 place-items-center rounded-full"><ZIcon name="back" /></button>
      {t && <p className="mt-5 text-[13px] text-[#6f6b80]">{t.title}</p>}
      <h1 className="mb-4 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{GROUPS[group] ?? "Settings"}</h1>
      {GROUPS[group] && <GroupScreen group={group} s={s} set={set} />}
    </div>
  );
}
