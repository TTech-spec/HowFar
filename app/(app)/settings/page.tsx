"use client";
import { PageHeader } from "@/components/app/page-header";
import { ProfileCard } from "@/components/app/profile-card";

export default function SettingsPage() {
  return (
    <div>
      <PageHeader title="Settings" description="Your profile and booking link." />
      <ProfileCard />
    </div>
  );
}
