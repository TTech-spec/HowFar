import { Briefcase, Church, GraduationCap, Sparkles, Users, type LucideIcon } from "lucide-react";

export type Vertical = "general" | "coach" | "corporate" | "hr" | "church";

/**
 * Terminology layer per vertical (spec §11 Localization):
 * Service/Giving, Interview/Candidate, Session/Client …
 * Every label in the app that changes per vertical reads from here.
 */
export const verticals: Record<
  Vertical,
  {
    label: string;
    tagline: string;
    icon: LucideIcon;
    org: string;
    person: string;
    meeting: string;
    meetings: string;
    attendee: string;
    attendees: string;
    money: string;
    reactions: string[];
  }
> = {
  general: {
    label: "General",
    tagline: "Bookings, calls and meetings for anyone",
    icon: Sparkles,
    org: "My workspace",
    person: "You",
    meeting: "Meeting",
    meetings: "Meetings",
    attendee: "Guest",
    attendees: "Guests",
    money: "Payments",
    reactions: ["👍", "👏", "❤️", "😂", "🎉", "✋"],
  },
  church: {
    label: "Church",
    tagline: "Services, cell groups, giving & counselling",
    icon: Church,
    org: "Grace Assembly",
    person: "Pastor Grace",
    meeting: "Service",
    meetings: "Services",
    attendee: "Member",
    attendees: "Members",
    money: "Giving",
    reactions: ["🙏", "🙌", "❤️", "🔥", "👏", "✋"],
  },
  coach: {
    label: "Coach",
    tagline: "Paid sessions, packages & client portal",
    icon: GraduationCap,
    org: "Tunde Coaching",
    person: "Tunde",
    meeting: "Session",
    meetings: "Sessions",
    attendee: "Client",
    attendees: "Clients",
    money: "Earnings",
    reactions: ["👍", "👏", "❤️", "💡", "😂", "✋"],
  },
  hr: {
    label: "HR / Recruiting",
    tagline: "Interviews, panels, scorecards & training",
    icon: Users,
    org: "Kora Bank — People",
    person: "Ngozi",
    meeting: "Interview",
    meetings: "Interviews",
    attendee: "Candidate",
    attendees: "Candidates",
    money: "Payments",
    reactions: ["👍", "👏", "❤️", "😮", "🎉", "✋"],
  },
  corporate: {
    label: "Company",
    tagline: "Demos, standups, town halls & training",
    icon: Briefcase,
    org: "Paylane Ltd",
    person: "David",
    meeting: "Meeting",
    meetings: "Meetings",
    attendee: "Attendee",
    attendees: "Attendees",
    money: "Payments",
    reactions: ["👍", "👏", "❤️", "🎉", "😂", "✋"],
  },
};
