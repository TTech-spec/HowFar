"use client";
import { toast } from "sonner";

/** Preview of HowFar's success / error / warning / info / loading messages. */
export default function ToastPreview() {
  const all = () => {
    toast.success("You’re booked!", { description: "Intro call with Ada, Thu 5 Nov at 2:00 PM." });
    toast.error("Couldn’t book this time", { description: "Someone just booked this time. Please pick another." });
    toast.warning("Your link is almost full", { description: "Only 2 slots left this week." });
    toast.info("Calls work on low data", { description: "Turn on Data saver in the call to use audio only." });
    toast.loading("Saving your profile…");
  };
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-6">
      <div className="flex flex-wrap justify-center gap-2">
        <button onClick={() => toast.success("Profile saved")} className="rounded-full bg-foreground px-4 py-2 text-sm font-bold text-background">Success</button>
        <button onClick={() => toast.error("Couldn’t save", { description: "That username is taken." })} className="rounded-full border-[1.5px] border-foreground px-4 py-2 text-sm font-bold">Error</button>
        <button onClick={() => toast("Link copied", { action: { label: "Undo", onClick: () => {} } })} className="rounded-full border-[1.5px] border-foreground px-4 py-2 text-sm font-bold">Plain</button>
        <button id="all" onClick={all} className="rounded-full bg-accent px-4 py-2 text-sm font-bold">Show all</button>
      </div>
    </main>
  );
}
