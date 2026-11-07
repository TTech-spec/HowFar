import "server-only";

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

/** A calendar invite (.ics). Google, iPhone and Outlook calendars remind the person by themselves: 1 hour and 10 minutes before. */
export function bookingIcs(b: { id: string; title: string; start: string; end: string; hostName: string; hostEmail?: string | null; join: string; method?: "REQUEST" | "CANCEL" }) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HowFar//Bookings//EN",
    `METHOD:${b.method ?? "REQUEST"}`,
    "BEGIN:VEVENT",
    `UID:${b.id}@howfar.app`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(new Date(b.start))}`,
    `DTEND:${stamp(new Date(b.end))}`,
    `SUMMARY:${esc(`${b.title} with ${b.hostName}`)}`,
    `DESCRIPTION:${esc(`Join from any phone or computer: ${b.join}`)}`,
    `LOCATION:${esc(b.join)}`,
    `URL:${b.join}`,
    b.hostEmail ? `ORGANIZER;CN=${esc(b.hostName)}:mailto:${b.hostEmail}` : "",
    b.method === "CANCEL" ? "STATUS:CANCELLED" : "STATUS:CONFIRMED",
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Reminder", "TRIGGER:-PT1H", "END:VALARM",
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Starting soon", "TRIGGER:-PT10M", "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);
  return lines.join("\r\n");
}
