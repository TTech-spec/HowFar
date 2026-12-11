import { redirect } from "next/navigation";

/** One way in: sign-up and sign-in are the same email-and-code screens. */
export default function SignUpPage() {
  redirect("/start");
}
