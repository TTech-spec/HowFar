# Zorra · design handover

6 Dec 2026. From Joshua, for Timothy.

This folder is the whole design for version 1: 17 flows, each as a written spec and a page of pictures.

## How to use it

1. Read `CHANGELOG.md` first. Flows 1, 2 and 3 replace the versions handed over on 27 Nov. Flows 4 to 18 are new to you.
2. For a flow, read its `spec.md`. Open its `index.html` in a browser for the pictures. Step numbers match.
3. `design-rules.md` holds the rules that apply everywhere: wording, layout, what is never done.
4. `tokens.css` holds colours, type and spacing.

In Flows 4 to 18, each page opens its rules with “Read first: these win”. Some steps also carry a “Background” block with older detail; where it disagrees with the step or the picture, ignore it. There is no Flow 16: it was folded into Flows 8 and 9 before this handover.

## Agreed and draft

Every step says one of two things.

- **Agreed by Joshua**: reviewed and signed off. Build it as drawn.
- **DRAFT, not reviewed by Joshua**: drawn by Claude on Joshua’s rules, not yet looked at. Build it, and expect small changes. If a draft looks wrong, ask before spending long on it.

## The flows

| Flow | Name | Steps | Status | Open |
|---|---|---|---|---|
| 1 | Schedule a meeting | 11 | Agreed | [spec](flows/flow-01-schedule-a-meeting/spec.md) · [pictures](flows/flow-01-schedule-a-meeting/index.html) |
| 2 | Find a time | 16 | Agreed | [spec](flows/flow-02-find-a-time/spec.md) · [pictures](flows/flow-02-find-a-time/index.html) |
| 3 | Being invited and joining | 12 | Agreed | [spec](flows/flow-03-being-invited-and-joining/spec.md) · [pictures](flows/flow-03-being-invited-and-joining/index.html) |
| 4 | In the meeting | 15 | Agreed, with 2 draft steps | [spec](flows/flow-04-in-the-meeting/spec.md) · [pictures](flows/flow-04-in-the-meeting/index.html) |
| 5 | Changing a meeting | 14 | Agreed | [spec](flows/flow-05-changing-a-meeting/spec.md) · [pictures](flows/flow-05-changing-a-meeting/index.html) |
| 6 | People and groups | 13 | Agreed | [spec](flows/flow-06-people-and-groups/spec.md) · [pictures](flows/flow-06-people-and-groups/index.html) |
| 7 | Items | 18 | Agreed | [spec](flows/flow-07-items/spec.md) · [pictures](flows/flow-07-items/index.html) |
| 8 | Booking | 52 | Agreed | [spec](flows/flow-08-booking/spec.md) · [pictures](flows/flow-08-booking/index.html) |
| 9 | You | 9 | Draft | [spec](flows/flow-09-you/spec.md) · [pictures](flows/flow-09-you/index.html) |
| 10 | First time | 7 | Draft | [spec](flows/flow-10-first-time/spec.md) · [pictures](flows/flow-10-first-time/index.html) |
| 11 | Start a meeting now | 6 | Agreed | [spec](flows/flow-11-start-a-meeting-now/spec.md) · [pictures](flows/flow-11-start-a-meeting-now/index.html) |
| 12 | Rename and topics | 2 | Draft | [spec](flows/flow-12-rename-and-topics/spec.md) · [pictures](flows/flow-12-rename-and-topics/index.html) |
| 13 | Larger rooms, cameras and sharing | 7 | Draft | [spec](flows/flow-13-larger-rooms-cameras-and-sharing/spec.md) · [pictures](flows/flow-13-larger-rooms-cameras-and-sharing/index.html) |
| 14 | Ringing on Android and the web | 3 | Draft | [spec](flows/flow-14-ringing-on-android-and-the-web/spec.md) · [pictures](flows/flow-14-ringing-on-android-and-the-web/index.html) |
| 15 | Loose ends, Search and the minimised call | 15 | Agreed, with 8 draft steps | [spec](flows/flow-15-loose-ends-search-and-the-minimised-call/spec.md) · [pictures](flows/flow-15-loose-ends-search-and-the-minimised-call/index.html) |
| 17 | Ask Zorra, co-hosts and item reminders | 5 | Draft | [spec](flows/flow-17-ask-zorra-co-hosts-and-item-reminders/spec.md) · [pictures](flows/flow-17-ask-zorra-co-hosts-and-item-reminders/index.html) |
| 18 | Emails | 6 | Draft | [spec](flows/flow-18-emails/spec.md) · [pictures](flows/flow-18-emails/index.html) |

## Known gaps

- Component states in most flows are still pictures in the earlier look. The rules they show still stand unless a step says otherwise.
- Not drawn: dark mode, tablets and desktop, the room turned sideways, most error states.
- To settle with the payment provider: how a payment is held until the host accepts, and who carries the fee on a refund.
- To check on an Android device: the system call notification’s wording, Do Not Disturb, and Play’s calling-app approval.
