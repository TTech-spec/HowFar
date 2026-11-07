import { NextResponse } from "next/server";
import { telegramLink } from "@/lib/server/telegram";
import { currentUser } from "@/lib/server/auth";

/** ?booking=<id> → link for the person who booked. ?me=1 → link for the signed-in host. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const booking = q.get("booking");
  if (booking) {
    if (!/^[0-9a-f-]{36}$/.test(booking)) return NextResponse.json({ url: null }, { status: 400 });
    return NextResponse.json({ url: telegramLink("b", booking) });
  }
  const { user } = await currentUser();
  if (!user) return NextResponse.json({ url: null }, { status: 401 });
  return NextResponse.json({ url: telegramLink("h", user.id) });
}
