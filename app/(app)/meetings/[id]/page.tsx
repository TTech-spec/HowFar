import { redirect } from "next/navigation";

// Meeting details live on the attendance register for that room.
export default async function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/attendance?room=${encodeURIComponent(id)}`);
}
