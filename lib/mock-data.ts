// Demo data — shapes follow the spec's data model (§9) so screens map 1:1 to API responses.

export type BookingStatus = "pending_payment" | "pending_approval" | "confirmed" | "cancelled" | "completed" | "no_show";
export type AttendanceStatus = "present" | "late" | "absent" | "excused" | "unmarked";

export const eventTypes = [
  { id: "et1", slug: "discovery-call", title: "Discovery call", duration: 20, price: 0, location: "video", kind: "one-on-one", color: "bg-chart-1", bookings: 42, active: true },
  { id: "et2", slug: "coaching-session", title: "1:1 Coaching session", duration: 60, price: 2500000, location: "video", kind: "one-on-one", color: "bg-chart-2", bookings: 128, active: true },
  { id: "et3", slug: "six-session-package", title: "6-session growth package", duration: 60, price: 13500000, location: "video", kind: "package", color: "bg-chart-3", bookings: 17, active: true },
  { id: "et4", slug: "group-masterclass", title: "Group masterclass", duration: 90, price: 1000000, location: "video", kind: "group", capacity: 50, color: "bg-chart-5", bookings: 9, active: true },
  { id: "et5", slug: "in-person-strategy", title: "In-person strategy day", duration: 240, price: 15000000, location: "in-person", kind: "one-on-one", color: "bg-chart-4", bookings: 3, active: false },
] as const;

export const bookings: {
  id: string;
  name: string;
  email: string;
  event: string;
  start: string; // ISO
  status: BookingStatus;
  amount: number;
  method?: string;
  noShowRisk?: "low" | "medium" | "high";
}[] = [
  { id: "b1", name: "Amina Bello", email: "amina@mail.com", event: "1:1 Coaching session", start: "2026-11-02T14:00:00+01:00", status: "confirmed", amount: 2500000, method: "Bank transfer", noShowRisk: "low" },
  { id: "b2", name: "Chinedu Okafor", email: "chinedu@mail.com", event: "Discovery call", start: "2026-11-02T16:30:00+01:00", status: "confirmed", amount: 0, noShowRisk: "high" },
  { id: "b3", name: "Funke Adeyemi", email: "funke@mail.com", event: "6-session growth package", start: "2026-11-03T10:00:00+01:00", status: "pending_payment", amount: 13500000, method: "USSD" },
  { id: "b4", name: "Kwame Mensah", email: "kwame@mail.com", event: "Group masterclass", start: "2026-11-03T18:00:00+01:00", status: "confirmed", amount: 1000000, method: "MTN MoMo", noShowRisk: "medium" },
  { id: "b5", name: "Zainab Musa", email: "zainab@mail.com", event: "1:1 Coaching session", start: "2026-11-04T09:00:00+01:00", status: "pending_approval", amount: 2500000, method: "Card" },
  { id: "b6", name: "Emeka Nwosu", email: "emeka@mail.com", event: "1:1 Coaching session", start: "2026-10-30T11:00:00+01:00", status: "completed", amount: 2500000, method: "Card" },
  { id: "b7", name: "Halima Yusuf", email: "halima@mail.com", event: "Discovery call", start: "2026-10-29T15:00:00+01:00", status: "no_show", amount: 0 },
  { id: "b8", name: "Tobi Lawal", email: "tobi@mail.com", event: "1:1 Coaching session", start: "2026-10-28T13:00:00+01:00", status: "cancelled", amount: 2500000, method: "Card" },
];

export const people = [
  "Amina Bello", "Chinedu Okafor", "Funke Adeyemi", "Kwame Mensah", "Zainab Musa", "Emeka Nwosu", "Halima Yusuf",
  "Tobi Lawal", "Grace Eze", "Ifeanyi Obi", "Bisi Ogunleye", "Sade Johnson", "Musa Ibrahim", "Ada Nnamdi",
  "Yemi Alade", "Kunle Afolabi", "Ngozi Uche", "Seun Bakare", "Uche Okoro", "Femi Daniels",
];

export const roster: { id: string; name: string; status: AttendanceStatus; method?: "auto" | "manual" | "self" | "qr"; joined?: string; onList: boolean; streak?: number }[] = [
  { id: "r1", name: "Amina Bello", status: "present", method: "auto", joined: "6:58 PM", onList: true },
  { id: "r2", name: "Chinedu Okafor", status: "late", method: "auto", joined: "7:14 PM", onList: true },
  { id: "r3", name: "Funke Adeyemi", status: "present", method: "qr", joined: "6:55 PM", onList: true },
  { id: "r4", name: "Kwame Mensah", status: "unmarked", onList: true },
  { id: "r5", name: "Zainab Musa", status: "present", method: "self", joined: "7:01 PM", onList: true },
  { id: "r6", name: "Emeka Nwosu", status: "absent", method: "manual", onList: true, streak: 3 },
  { id: "r7", name: "Halima Yusuf", status: "excused", method: "manual", onList: true },
  { id: "r8", name: "Tobi Lawal", status: "unmarked", onList: true },
  { id: "r9", name: "Grace Eze", status: "present", method: "auto", joined: "6:59 PM", onList: true },
  { id: "r10", name: "Ifeanyi Obi", status: "absent", onList: true, streak: 2 },
  { id: "r11", name: "Bisi Ogunleye", status: "present", method: "auto", joined: "7:00 PM", onList: true },
  { id: "r12", name: "Chinedu O.", status: "present", method: "auto", joined: "7:05 PM", onList: false },
];

export const givingCategories = [
  { id: "tithe", name: "Tithe", total: 482000000, color: "bg-chart-1" },
  { id: "offering", name: "Offering", total: 214500000, color: "bg-chart-2" },
  { id: "building", name: "Building fund", total: 156000000, color: "bg-chart-3", goal: 500000000 },
  { id: "missions", name: "Missions", total: 61000000, color: "bg-chart-5" },
  { id: "seed", name: "Seed", total: 38000000, color: "bg-chart-4" },
];

export const transactions = [
  { id: "t1", who: "Anonymous", what: "Tithe", amount: 5000000, method: "USSD *737#", when: "2 min ago", status: "succeeded" },
  { id: "t2", who: "Bisi Ogunleye", what: "Building fund", amount: 2000000, method: "Bank transfer", when: "18 min ago", status: "succeeded" },
  { id: "t3", who: "Amina Bello", what: "1:1 Coaching session", amount: 2500000, method: "Card •• 4081", when: "1 hr ago", status: "succeeded" },
  { id: "t4", who: "Kwame Mensah", what: "Group masterclass", amount: 1000000, method: "MTN MoMo", when: "3 hr ago", status: "succeeded" },
  { id: "t5", who: "Funke Adeyemi", what: "6-session package", amount: 13500000, method: "USSD", when: "5 hr ago", status: "pending" },
  { id: "t6", who: "Tobi Lawal", what: "1:1 Coaching session", amount: 2500000, method: "Card •• 1120", when: "Yesterday", status: "refunded" },
  { id: "t7", who: "Ada Nnamdi", what: "Offering", amount: 300000, method: "Card •• 9932", when: "Yesterday", status: "failed" },
];

/** Weekly series for sparkline-style bar charts */
export const weekly = {
  attendance: [212, 236, 228, 251, 247, 263, 281, 274, 296, 312, 305, 331],
  revenue: [8.2, 9.1, 7.4, 10.8, 11.2, 9.9, 12.4, 13.1, 12.2, 14.6, 15.3, 16.8],
};

export const chat = [
  { id: "c1", who: "Grace Eze", text: "Good evening everyone 🙏", time: "7:01", role: "member" },
  { id: "c2", who: "Kunle Afolabi", text: "Audio is clear on my side. Data saver on 👌", time: "7:02", role: "member" },
  { id: "c3", who: "Pastor Grace", text: "Welcome! Please mark yourself present with the code on screen.", time: "7:03", role: "host", pinned: true },
  { id: "c4", who: "Sade Johnson", text: "Joining from Abuja 👋🏾", time: "7:04", role: "member" },
  { id: "c5", who: "Femi Daniels", text: "Amen!", time: "7:06", role: "member" },
];

export const questions = [
  { id: "q1", who: "Anonymous", text: "How do we join a cell group closest to Lekki?", votes: 24, status: "live" },
  { id: "q2", who: "Yemi Alade", text: "Will the recording be available for those on night shift?", votes: 17, status: "approved" },
  { id: "q3", who: "Musa Ibrahim", text: "Can we give in instalments towards the building pledge?", votes: 9, status: "approved" },
  { id: "q4", who: "Anonymous", text: "Is the youth retreat open to visitors?", votes: 3, status: "new" },
];

export const poll = {
  question: "Which midweek time works best for you?",
  options: [
    { label: "Tuesday 6 PM", votes: 112 },
    { label: "Wednesday 7 PM", votes: 168 },
    { label: "Thursday 6:30 PM", votes: 64 },
  ],
};

export const playlist = [
  { id: "m1", title: "Way Maker (instrumental)", artist: "Org library", duration: "4:12" },
  { id: "m2", title: "Still Waters", artist: "HowFar royalty-free", duration: "3:40" },
  { id: "m3", title: "Morning Light", artist: "HowFar royalty-free", duration: "5:05" },
  { id: "m4", title: "Lobby Calm", artist: "HowFar royalty-free", duration: "2:58" },
];
