"use client";
import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/data";
import { useZora } from "@/lib/zora";
import { PersonAvatar } from "@/components/app/zora";
import { NotificationBell } from "@/components/app/notifications";

/** Top right of every tab root on mobile: notifications, then your face, which opens You. */
export function HeaderAvatar({ className }: { className?: string }) {
  const { profile } = useSession();
  const z = useZora();
  const name = profile?.full_name || z.me?.name || "You";
  const [photo, setPhoto] = React.useState<string | null>(null);
  React.useEffect(() => setPhoto(profile?.avatar_url ?? null), [profile?.avatar_url]);
  React.useEffect(() => {
    const on = (e: Event) => setPhoto((e as CustomEvent<string>).detail);
    window.addEventListener("hf-avatar", on);
    return () => window.removeEventListener("hf-avatar", on);
  }, []);
  return (
    <div className={cn("flex shrink-0 items-center gap-2", className)}>
      <NotificationBell />
      <Link href="/settings" aria-label="You" className="rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40">
        <PersonAvatar name={name} src={photo} size={40} />
      </Link>
    </div>
  );
}
