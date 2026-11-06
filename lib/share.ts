"use client";
import { toast } from "sonner";

/** Share the meeting link: the phone's share sheet where there is one, else copy it. */
export async function shareLink(title = "Join my HowFar meeting") {
  const url = window.location.href.split("?")[0];
  if (navigator.share) {
    try {
      await navigator.share({ title, text: title, url });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  await navigator.clipboard?.writeText(url).catch(() => {});
  toast.success("Meeting link copied", { description: "Send it to anyone you want to join." });
}
