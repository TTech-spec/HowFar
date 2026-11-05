import { BookOpen, Briefcase, Church, GraduationCap, Music, Sparkles, Users, type LucideIcon } from "lucide-react";

export type Vertical = "general" | "coach" | "corporate" | "hr" | "musician" | "education" | "church";

/** Onboarding "By industry" choice → workspace. Same list, same order, in the switcher. */
export const industryToVertical: Record<string, Vertical> = { coaches: "coach", corporate: "corporate", hr: "hr", musicians: "musician", education: "education", church: "church", other: "general" };
export const verticalToIndustry: Record<Vertical, string> = { coach: "coaches", corporate: "corporate", hr: "hr", musician: "musicians", education: "education", church: "church", general: "other" };
export const verticalOrder: Vertical[] = ["coach", "corporate", "hr", "musician", "education", "church", "general"];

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
  musician: {
    label: "Musicians",
    tagline: "Lessons, rehearsals and listening sessions",
    icon: Music,
    org: "My music",
    person: "You",
    meeting: "Session",
    meetings: "Sessions",
    attendee: "Student",
    attendees: "Students",
    money: "Earnings",
    reactions: ["🔥", "👏", "❤️", "🎶", "😂", "✋"],
  },
  education: {
    label: "Education",
    tagline: "Classes, lessons and parent meetings",
    icon: BookOpen,
    org: "My classes",
    person: "You",
    meeting: "Class",
    meetings: "Classes",
    attendee: "Student",
    attendees: "Students",
    money: "Payments",
    reactions: ["👍", "👏", "❤️", "💡", "🎉", "✋"],
  },
  church: {
    label: "Churches",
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
    label: "Coaches & consultants",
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
    label: "HR",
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
    label: "Corporates",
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
