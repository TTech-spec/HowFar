"use client";
import * as React from "react";
import Link from "next/link";
import { cn, initials } from "@/lib/utils";
import { useSession } from "@/lib/data";
import { useZora } from "@/lib/zora";
import { useNotifications } from "@/lib/notifications";
import { PersonAvatar } from "@/components/app/zora";

/** Top right of every tab root: your face, which opens You. A dot means there is something new. */
export function HeaderAvatar({ className }: { className?: string }) {
  const { profile } = useSession();
  const z = useZora();
  const n = useNotifications();
  const name = profile?.full_name || z.me?.name || "You";
  const [photo, setPhoto] = React.useState<string | null>(null);
  React.useEffect(() => setPhoto(profile?.avatar_url ?? null), [profile?.avatar_url]);
  React.useEffect(() => {
    const on = (e: Event) => setPhoto((e as CustomEvent<string>).detail);
    window.addEventListener("hf-avatar", on);
    return () => window.removeEventListener("hf-avatar", on);
  }, []);
  return (
    <Link href="/settings" aria-label={n.unread ? `You, ${n.unread} new notifications` : "You"} className={cn("relative shrink-0 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40", className)}>
      {/* Soft glass: you are a periwinkle disc; a photo replaces the initials. */}
      {photo ? <PersonAvatar name={name} src={photo} size={44} /> : <span className="grid size-11 place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-text">{initials(name)}</span>}
      {n.unread > 0 && <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-attention ring-2 ring-white" />}
    </Link>
  );
}
