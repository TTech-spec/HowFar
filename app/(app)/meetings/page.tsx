import { redirect } from "next/navigation";

// Meetings now lives on the home screen (Upcoming / Past), as in the Figma.
export default function MeetingsPage() {
  redirect("/dashboard");
}
