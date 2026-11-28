import { redirect } from "next/navigation";

/** Groups now live inside People (soft glass: People · Groups). */
export default function GroupsPage() {
  redirect("/people?tab=groups");
}
