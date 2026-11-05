"use client";
import { CheckCheck } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { NotificationList, NotificationSettings, PushCard } from "@/components/app/notifications";
import { useNotifications } from "@/lib/notifications";

export default function NotificationsPage() {
  const n = useNotifications();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Notifications"
        actions={
          <button onClick={n.markAllRead} className="flex items-center gap-1.5 rounded-full border-[1.5px] px-3.5 py-2 text-sm font-bold">
            <CheckCheck className="size-4" /> Mark all read
          </button>
        }
      />
      <div className="-mx-3 space-y-3 sm:mx-0">
        <PushCard userId={n.userId} />
        <NotificationList n={n} cards />
        <NotificationSettings n={n} />
      </div>
    </div>
  );
}
