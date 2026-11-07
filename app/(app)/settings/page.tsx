"use client";
import { PageHeader } from "@/components/app/page-header";
import { ProfileCard } from "@/components/app/profile-card";
import { CallSettings } from "@/components/app/call-settings";
import { VoiceOfferSwitch } from "@/components/app/voice-assistant";
import { ReminderSettings } from "@/components/app/reminder-settings";

export default function SettingsPage() {
  return (
    <div>
      <PageHeader title="Settings" description="Your profile, booking link and how your calls look." />
      <ProfileCard />
      <ReminderSettings />
      <CallSettings />
      <div className="mt-6"><VoiceOfferSwitch /></div>
    </div>
  );
}
