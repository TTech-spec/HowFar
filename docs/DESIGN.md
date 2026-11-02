# HowFar: UI design (mobile + desktop)

This is the UI design for **HowFar** (working name *MeetBook*), drawn from *Consolidated Product & Technical Specification v2.0* and its *AI integration* addendum.
The design is a working Next.js prototype, so every screen below can be opened, resized and clicked. It is not a static mock.

| | |
|---|---|
| **Components** | shadcn/ui (new-york style, built on Radix), copied into `components/ui` and re-themed |
| **Styling** | Tailwind CSS v4 with OKLCH design tokens in `app/globals.css` |
| **Motion** | Framer Motion, with presets in `lib/motion.ts` |
| **Icons** | Lucide |
| **Forms** | React Hook Form + Zod, through the shadcn `<Form>` wrapper in `components/ui/form.tsx` |
| **Framework** | Next.js 15 (App Router) + TypeScript, shippable as a PWA (spec §4) |

Run it with `npm install && npm run dev`, then open <http://localhost:3000>. The living style guide is at **`/design`**.

---

## 1. Design principles

1. **Mobile-first, low-data.** Amina (spec §2.5) books, pays and joins on a mid-range Android over 3G. Every screen is designed at 375 px first. The meeting room opens in **Data saver** mode, so voice always survives.
2. **Warm and trustworthy.** Money and faith live in this product. The palette is a deep "Lagos green" for trust and a marigold accent for warmth and celebration, on warm off-white neutrals rather than cold greys.
3. **One core, four verticals.** Church, Coach, HR and Company share 80% of the UI. Only the words and the dashboards change, through the terminology layer in `lib/verticals.ts` (spec §11). Use the **workspace switcher** in the sidebar to preview each vertical.
4. **Seconds, not minutes.** The headline tasks each have a target: a booking page in under 5 minutes, attendance in seconds, giving in 2 taps.
5. **AI drafts, humans decide.** Every AI surface shows a *Draft* state, an *Approve* action and a "nothing is sent without your OK" line (AI §1.3).

## 2. Brand & tokens

The **logo** is a speech bubble whose tail is a location pin. "How far?" is the Nigerian greeting, and here it also points to distance.

| Token | Use | Also means |
|---|---|---|
| `primary` (Lagos green) | Primary actions, links, focus ring, active nav | Trust, money |
| `accent` (Marigold) | Give button, AI highlights, "starts in" chips, drafts | Celebration |
| `success` | Confirmed, paid, **Present** | |
| `warning` | Awaiting payment, no-show risk, **Late** | |
| `destructive` | Failed, Leave, LIVE/REC, **Absent** | |
| `info` | Needs approval, polls, **Excused** | |
| `stage` / `stage-tile` | The meeting room is always dark, so faces and screens stand out | |

* **Type:** Geist Sans. Use `tabular-nums` for all money, counts and times. Inputs are 16 px on mobile to stop iOS from zooming.
* **Radius:** 14 px base (`--radius`). Cards use `xl`, sheets `2xl`, meeting tiles `3xl`.
* **Dark mode:** a full token set under `.dark`. Toggle it from the top bar or the user menu.
* **Money:** amounts are integers in the smallest unit (kobo) and formatted with `formatMoney()`, which matches spec §8.4.

## 3. Layout & breakpoints

| Breakpoint | Width | What changes |
|---|---|---|
| base | < 640 | Single column, bottom tab bar, dialogs become bottom sheets |
| `sm` | ≥ 640 | Dialogs become centred modals, and a hamburger opens the drawer |
| `md` | ≥ 768 | Tables replace card lists, and the booking calendar and slots sit side by side |
| `lg` | ≥ 1024 | **The 264 px sidebar appears**, the bottom bar hides, and two-column pages get sticky rails |
| `xl` | ≥ 1280 | 4-up stat grids and 3-up card grids |

### Mobile ↔ desktop pattern map

| Pattern | Mobile | Desktop |
|---|---|---|
| App navigation | Bottom tab bar (Home · Bookings · **＋** · Meetings · More) with a raised Create button and a "More" sheet | Sidebar with workspace switcher, Main + Manage groups, and a message-credit meter |
| Create | Raised ＋ in the tab bar opens a bottom sheet | "＋ New" button in the top bar opens a modal |
| Dialogs | Bottom sheet with a grab handle (`DialogContent` handles this itself) | Centred modal |
| Lists | Stacked cards with the primary action inline (e.g. Approve/Decline) | Data table with a row action menu |
| Forms | Single column, with a sticky save bar above the tab bar | Form + **sticky live preview** rail |
| Booking flow | Compact header → stepper → sticky full-width CTA ("Continue with 9:30 AM") | Summary rail · calendar · slot column in one card |
| Meeting panels | "More" opens a bottom sheet with chip tabs (Chat, Q&A, Polls, People, Music) | 360 px side panel with animated tabs, toggled from the right of the toolbar |
| Settings nav | Horizontally scrolling chips | Vertical anchor list |
| Ask HowFar (AI) | ✨ in the top bar opens a full-height panel | Floating pill bottom-right opens a 380 × 560 card |

## 4. Screens

Each route below is live in the prototype. The spec references show what each screen covers.

### Public / invitee (no account needed)
| Route | Screen | Notes |
|---|---|---|
| `/` | **Landing** | Hero with phone mock-up, floating proof cards (attendance, USSD tithe), vertical cards, feature grid |
| `/login` | **Sign in** | Google / Microsoft SSO and email + password (RHF + Zod); testimonial panel on desktop (§6.1) |
| `/onboarding` | **"What do you do?"** | 3 steps: vertical → workspace & link → preloaded starter kit (§14 *Onboarding by template*). Each step is validated with `form.trigger()` |
| `/book/tunde` | **Host booking page** | Profile, ratings, languages, event list |
| `/book/tunde/[slug]` | **Booking flow** | Date → slot (in the invitee's timezone) → details (RHF + Zod: name, email, phone, WhatsApp opt-in, intake answer) → **local payment** (card / bank transfer with a one-time account / USSD with tap-to-dial / mobile money) with a 15-minute slot hold → confirmation with .ics, reschedule and cancel (§6.5, §8.3) |
| `/give/grace-assembly` | **Giving page** | Categories, preset amounts in ₦, monthly toggle, method grid, anonymous option, pledge progress, in-person QR, thank-you state (§7.3) |
| `/room/[id]` | **Meeting room** | See below |

### Host / admin app
| Route | Screen | Notes |
|---|---|---|
| `/dashboard` | **Home** | "Next up" hero with Start/Copy link, 4 KPIs **per vertical** (§6.15), 12-week chart with an AI narrative, AI insight card (pastoral alert / credits expiring / panel suggestion / no-show risk), booking-page QR, upcoming list with no-show-risk flags |
| `/bookings` | **Bookings** | Tabs: Upcoming · Pending · Past · Cancelled with counts; search; approve/decline/no-show/refund; table ↔ cards |
| `/event-types` | **Event types** | Card grid with colour stripe, price, duration, location, active switch, plus "Create from template" |
| `/event-types/new` | **Event type builder** | The reference **RHF + Zod** form: auto-slug, duration chips, location and booking-kind radio cards, conditional capacity (group), free/paid with fee preview, buffers and notice, **dynamic intake questions** (`useFieldArray`), in-meeting defaults (chat, reactions, Q&A, polls, music, recording, attendance mode), live preview (§6.2) |
| `/availability` | **Availability** | Weekly hours with multiple ranges per day, copy to all, timezone, date overrides, calendar connections including a *token expired → Reconnect* state (§6.3, §6.4, edge case 4) |
| `/meetings` | **Meetings** | Upcoming (LIVE badge), Past (summary status), Series |
| `/meetings/[id]` | **Post-meeting** | **AI summary** (church template: teaching notes, key points, scriptures, discussion questions), action items, Review & send rail (Edit → Approve → Send recap), consent and retention info, AI usage meter; recording with chapters; poll and Q&A results (AI §2.1, §8) |
| `/attendance` | **Attendance register** | Sticky live counter "Present 7 / 11 expected" with a segmented bar; **one-tap P / L / A / E** chips (40 px targets); Mark all present; *Not on list* walk-ins with an AI fuzzy-match button; self check-in code + QR; insights rail (§6.11, AI §2.3) |
| `/giving` | **Giving / Earnings** | Vertical-aware KPIs, category breakdown or revenue chart, pledge progress, lapsed-giver nudge, transactions with method icons and statuses, payout account card (§7.3, §8) |
| `/messages` | **Broadcasts** | RHF + Zod composer: audience, channel toggles (WhatsApp / SMS / Email / Push), variables (`{{invitee_name}}`…), **Write with AI** (Formal / Warm Nigerian English / Pidgin), credit estimate, live **WhatsApp phone preview** (§6.13, AI §2.5) |
| `/settings` | **Settings** | Organisation, branding with live swatch preview and custom domain, roles & branches, privacy & safeguarding, AI consent, API keys & webhooks (§3, §12, §6.17) |

### Meeting room (`/room/[id]`)
* **Lobby (pre-join):** self-view with mic and camera toggles and a live mic meter, display name, network check, **Data saver** (on by default), "lobby music playing" badge, and no-account notice (§6.6).
* **Stage:** active speaker with a speaking pulse, live caption chip, aggregated reaction counts, **floating emoji reactions**, a filmstrip with raised-hand markers and self-view, and "+208" overflow. Video tiles fall back to initials in data-saver mode.
* **Top bar:** title, **REC** badge, timer and headcount, data-saver toggle, music mini-player popover.
* **Consent banner:** "being recorded and transcribed · music excluded" (§6.6, §12).
* **Toolbar:** mic, camera, reactions popover (vertical reaction set 🙏 🙌 ❤️ …), raise hand (shows queue position), share screen, **Give** (marigold, opens a giving sheet without leaving the room, §7.3), More (mobile), Leave.
* **Panels:** Chat (pinned message, slow mode, DMs off when minors are present), Q&A (now answering, upvotes, top/newest sort, moderation count, anonymous), Polls (live poll with animated results), People (raised hands in order with *Let speak*, roles, Present/Expected, mute all, lock room), Music (worship / lobby / ambient, transport, seek, **per-person volume**, auto-duck, *mute music for me*, queue, rights note) (§6.7–6.12).
* **Edge cases shown:** "Tap to enable sound" for iOS autoplay (#16), music and video drop first in data saver (#17), and voice-only recording (#18).

## 5. Motion

| Interaction | Motion |
|---|---|
| Page change | 220 ms fade + 8 px rise (`AppShell`) |
| Lists and cards | 50 ms stagger, `fadeUp` |
| Active nav / tabs | Shared-layout pill (`layoutId`) that slides between items |
| Sheets and panels | Spring (stiffness 380, damping 32–36) |
| Buttons | `whileTap` scale 0.9–0.98 |
| Reactions | Float up 320 px with wobble, 2.5 s, auto-cleaned |
| Success (booked, given) | Spring "pop" check or heart |
| Counters | Number slides in when the value changes |
| Charts | Bars grow from 0 with a stagger |

`<MotionConfig reducedMotion="user">` in `components/providers.tsx` respects *prefers-reduced-motion* everywhere.

## 6. Accessibility (WCAG 2.1 AA, spec §11)

* All icon-only buttons have `aria-label`, and toggles use `aria-pressed`.
* The attendance chips are a `radiogroup` with labelled radios, and tap targets are ≥ 40 px.
* Focus rings use `ring-[3px] ring-ring/40` everywhere. Radix provides focus trapping and Escape in dialogs, sheets, selects and menus.
* Form errors are wired through `aria-invalid` and `aria-describedby` by the shadcn `FormControl`.
* Colour is never the only signal. Statuses always carry text (Present, Late …) or a letter.
* Safe-area insets (`pb-safe`) keep content clear of the iPhone home indicator.

## 7. Code map

```
app/
  page.tsx                     landing
  login/, onboarding/          auth + "What do you do?"
  (app)/layout.tsx             AppShell (sidebar ↔ bottom tabs)
  (app)/dashboard|bookings|event-types|availability|meetings|attendance|giving|messages|settings
  book/[username]/[slug]       public booking flow
  give/[org]                   public giving
  room/[id]                    meeting room
  design/                      living style guide
components/
  ui/                          shadcn/ui primitives (button, card, dialog=responsive sheet, form, select, tabs, …)
  app/                         AppShell, AskHowFar, WriteWithAI, NewActionSheet, StatCard, MiniBars, status badges
  room/panels.tsx              Chat, Q&A, Poll, People, Music panels
lib/
  verticals.ts                 terminology layer + reaction sets per vertical
  mock-data.ts                 demo data shaped like the spec's data model (§9)
  motion.ts                    motion tokens
```

## 8. Handoff notes for engineering

* All data comes from `lib/mock-data.ts`, and the shapes mirror spec §9 (`Booking.status`, `AttendanceRecord.status/method`, `Payment.status` …). Swap in `/api/v1` calls with no UI changes.
* The room UI is SFU-agnostic. Tiles, toolbar and panels map onto LiveKit `useParticipants`, `useTracks` and data-channel events (`reaction.batch`, `poll.results`, `music.state` …, spec §10).
* The Zod schemas in the event-type builder, booking details, onboarding and broadcast composer are written to be shared with the API for server-side validation.
* AI surfaces are UI-only stubs: Ask HowFar, Write with AI, meeting summary and insights. Wire them through a provider abstraction (AI §4) and never auto-send.
