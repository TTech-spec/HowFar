"use client";
import { WhoRingsSetting } from "@/components/app/who-rings";
import { useBack } from "@/lib/nav";
import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { ZIcon } from "@/components/app/zora";
import { ProfileCard } from "@/components/app/profile-card";
import { CallSettings } from "@/components/app/call-settings";
import { VoiceOfferSwitch } from "@/components/app/voice-assistant";
import { ReminderSettings } from "@/components/app/reminder-settings";
import { DeleteAccount } from "@/components/app/delete-account";
import { TeamSettings } from "@/components/app/team-settings";
import { BlockedSettings, CalendarSettings, NotificationSettings, PayoutSettings, RecordingSettings } from "@/components/app/you-sections";

const SECTIONS: Record<string, { title: string; sub: string; body: React.ReactNode }> = {
  profile: { title: "Your profile", sub: "What people see when they book you", body: <ProfileCard /> },
  team: { title: "Team", sub: "People who help run your meetings", body: <TeamSettings /> },
  reminders: { title: "Reminders", sub: "What goes out before a meeting", body: <ReminderSettings /> },
  calls: { title: "Calls", sub: "How your calls look and start", body: <><CallSettings /><WhoRingsSetting /><div className="mt-5"><VoiceOfferSwitch /></div></> },
  account: { title: "Account", sub: "Leaving Zora", body: <DeleteAccount /> },
  notifications: { title: "Notifications", sub: "What Zora tells you outside the app", body: <NotificationSettings /> },
  recording: { title: "Recording", sub: "What each new meeting you host starts with", body: <RecordingSettings /> },
  calendars: { title: "Calendars", sub: "Clashes, and where your meetings go", body: <CalendarSettings /> },
  payouts: { title: "Payouts", sub: "Money from paid bookings", body: <PayoutSettings /> },
  blocked: { title: "Blocked", sub: "People who can’t reach you", body: <BlockedSettings /> },
};

/** One settings screen, opened from a row on You: back arrow, big title, then the controls. */
export default function SettingsSection() {
  const { section } = useParams<{ section: string }>();
  const back = useBack("/settings");
  const s = SECTIONS[section];
  // The calendar is its own screen now.
  const router = useRouter();
  React.useEffect(() => {
    if (section === "calendar") router.replace("/calendar");
  }, [section, router]);
  return (
    <div className="mx-auto max-w-2xl lg:mx-0">
      <button onClick={back} aria-label="Back" className="glass grid size-11 place-items-center rounded-full text-ink transition-transform active:scale-95">
        <ZIcon name="back" />
      </button>
      <p className="mt-4 text-sm text-ink-muted">{s?.sub ?? "Settings"}</p>
      <h1 className="mt-1 text-[26px] leading-[32px] font-bold tracking-[-0.6px]">{s?.title ?? "Not found"}</h1>
      <div className="settings-body mt-5">{s?.body}</div>
    </div>
  );
}
