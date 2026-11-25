"use client";
import { PageHeader } from "@/components/app/page-header";
import { NotificationList, NotificationSettings, PushCard } from "@/components/app/notifications";
import { useNotifications } from "@/lib/notifications";

export default function NotificationsPage() {
  const n = useNotifications();
  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <PageHeader
        title="Notifications"
        description={n.unread ? `${n.unread} new` : "Nothing new"}
        actions={n.unread ? <button onClick={n.markAllRead} className="h-10 rounded-full bg-surface px-4 text-sm font-semibold">Mark all read</button> : undefined}
      />
      <PushCard userId={n.userId} />
      <NotificationList n={n} cards />
      <NotificationSettings n={n} />
    </div>
  );
}
