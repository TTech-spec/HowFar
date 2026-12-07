# Zorra design rules

Working record of what Joshua and Claude have settled while redrawing Zorra's screens in the calmer look. Last updated 6 Dec 2026, after study section 14 (a booking type).

The visual source is the artifact "Zorra · Breathable study". The agreed screens are collected in "Zorra · Approved designs". This doc is the written copy, so the thinking survives between chats. These are the reasons behind decisions, to be applied with judgement on each screen. They are not blanket rules to enforce mechanically; Joshua has said most design calls belong to the screen they were made on.

## What we are fixing

Joshua's review of the prototype (4 Dec): the app was gaudy. Things were massive and in your face, everything competed for attention, there was too little hierarchy in sizes, and subheadings were overused to explain things. "Good UI/UX should not have to overexplain itself." A first calm pass went too plain and lost Zorra's character, so the target is calm with character, not minimal.

## The five starting rules

1. One loud thing per screen: the title or the one action. Everything else steps down.
2. Three text sizes do the work: 26 for the title, 15 for content, 13 for supporting detail.
3. One glass card per group, with rows inside, instead of many stacked cards and banners.
4. Colour means "act here". Purple for the one action; warm only for something waiting on you.
5. No explaining. If a block needs a label to explain it, redesign or remove the block.

## Type

- 26/32 bold: the screen title, one per screen.
- 17/24 semibold: a sheet title, the one-line gist, the name on the dark card.
- 15/21 medium: a row's main line. Regular weight for long sentences.
- 13/18 muted: supporting detail and group labels.
- 12: tab bar and tile labels only.

## Colour

- Ink #1f1d2b, muted #6f6b80, faint #a29eb0.
- Purple #5b5cf0 (text #4546d6): the one action, what is selected, and what has something on it (a calendar day with meetings).
- Warm gradient #ff9466 to #f2709e: only for something waiting on you.
- Red #e5484d: leaving, removing, recording.
- Graphite #18162e: one card on Home, the next or live meeting.
- The glow background stays on every screen.
- A booking type's own colour marks its bookings wherever they appear (Meetings, Bookings, the share sheet), always alongside the ticket and the type's name, never colour alone.
- Faint grey reads as disabled. Never use it for something that is merely empty or less important (Joshua, on calendar days without meetings).

## Surfaces

- Glass card: white at 55%, radius 22, one per group. Rows split by a hairline, 14 above and below.
- Sheet: near-white, radius 32 at the top, a grab handle.
- Round glass button, 36 to 40: back, top-right actions, left and right arrows.
- Icon tile: 40 in rows, 52 in a grid, tinted purple; red while recording.
- Buttons: 50 high and full width for the main action; a 30 to 36 tinted pill for small ones.
- Sheets keep their character: every option row has a tinted icon tile and room to breathe. A bare list of words reads as corporate (Joshua, on the "When the meeting starts" sheet).
- Things in a sheet line up to the same edges (Joshua caught the More grid sitting narrower than the button and rows around it).

## Pieces

- Pill tabs switch what a screen shows. Never used to choose a setting. They switch the whole screen (Upcoming and Past; Recap, Transcript, Attendance), never one part of it (Joshua, on Free and Paid inside Details).
- No rows of pills for picking a value. Joshua has gone off them: they pile up, and their contrast against the glow is poor. A setting is a row showing its value; tapping it opens a short menu in place. A switch reveals the rows that depend on it (Paid booking shows Amount and Payment).
- Radio rows choose one of several; the last row can be the way out ("None of these work").
- Fold-open row: tap to open context in place, with "Play from" and "See in transcript".
- Meeting row: time on the left, name, who it's with, length on the right. The same row for Upcoming, Past and the calendar, grouped by day.
- Person row: avatar, name, email under it, a mic you can tap, three dots. A badge on the avatar for a raised hand, not words.
- Who-line: avatar, name, and one line saying their part ("Host", "wants to meet", "Booked a Brand consult"). Opens requests and meeting pages alike.
- Faces row: overlapping avatars and one plain count; the breakdown lives on the screen behind it.
- Live card: the graphite card with a slow ring of colour round its edge and three small bouncing bars beside "Live" and the running time; a mic mark and Return. It is the only thing on Home that moves.
- Call pill: docks above the tab bar on every screen except Home's list.
- Notice: one quiet card floating above the call bar.
- Ask Zorra: the gradient spark, icon C.
- Where an icon can say it, use the icon instead of words. But an icon nobody would read on first sight is not an answer either (the crossed-camera mark for "not recorded" was dropped).

## Behaviour

- Never a sheet on a sheet. A confirmation happens inside the same sheet, and closing it returns you to where you were.
- A list that can grow is a screen, not a sheet (People, Questions, Requests).
- Actions sit at the top of a long list, never under it (Invite, Export).
- Back goes one step back, not home.
- One layout per thing, whoever is looking. A meeting page is the same for host, invitee and booking; roles switch pieces on or off. A past meeting row is an upcoming meeting row.
- An arrow only when the row leads somewhere.
- A control does what it looks like it does. The arrow beside the month opens the month.
- One control, one job. Don't make a second tap on the same thing do something different.
- No small drag handles as the only way to do something. Too easy to miss.
- Show only what matters now. No Join button until it's time; no ring setting on a booking not yet approved; "Today" only once you've moved away from today.
- Things that need you (the live card, the requests strip) stay put across the views of a screen. People can scroll if they need room.
- Rare actions go behind the three dots, or become the quietest control. Anything done often stays on the page.
- Adding a new thing to a list is always a last row inside its card, with a small plus: "Add a step", "Add a type", "Add to a group", "Add people", "Add a question". Never "Add" as text on a group heading (Joshua, 5 Dec). The round plus at the bottom is only for the everyday thing on a main tab.
- Acting on a list as it stands (Select, Edit, Export, Mute all) sits at the right of the group heading. "See all" is not an action: it expands the list, so it is the last row of the list it expands (Joshua, 6 Dec).
- A shortcut names what it picks. "In a week" (seven days from today), not "Next week".
- A contact is identified by an email or an @tag. A phone number is an extra field on the contact, collected from the start (Joshua, 6 Dec).
- Long lists get a sort button and groups that fold; the app remembers what was folded.
- A hidden gesture (a swipe) is fine only when a visible route does the same thing, and it reveals an action instead of performing it.
- Bare rows can carry three dots; rows that already hold several things should not.
- A button is one line. An icon that reads by itself needs no word under it (the red bin).
- Name an option by what it sorts or sets ("Item type"), not by describing the result.
- Don't mark what's missing in a list. Open the thing and show only the parts that apply (a meeting that wasn't recorded).

## Words

- No label that explains a block.
- Nothing said twice. A button says Accept; the ticked row already shows the time.
- Clear beats simple. Don't assume easier English is better: a label must say what it sets without context ("How far ahead" failed; "Booking window" works). Where the field already has a standard term people know from tools like Calendly (Duration, Location, Minimum notice, Buffer, Daily limit, Require approval), use it (Joshua, 6 Dec; second time he has raised this).
- No gendered words. Never "he", "she", "his" or "her" for a person; use their name ("If Joshua declines"). It reads right for everyone and is simpler to build (Joshua, 6 Dec).
- On a form, mark required fields with an asterisk. Don't write "Optional" in or beside a field; it discourages people from filling it in. A long answer gets a taller box so it looks like one.
- Plain, not dumbed down. "They won't be notified", not "They aren't told".
- Show a note only when something is wrong (a clash), not when everything is fine.
- A setting is named by the question it answers ("When the meeting starts"), and its options need no second line.
- A second line must earn its place. An email under a name does. Repeating the group heading does not. Status spelled out under a title ("5 here · you're muted") does not.

## The check every screen gets before Joshua sees it

1. Where does the eye land first? If the answer is "several places", it isn't ready.
2. Could any label, subtitle or helper line go without losing meaning? Then it goes.
3. Is anything said twice, on the screen or between a heading and its rows?
4. Does it match its sister screens? Same thing, same layout, same place for the same action.
5. Draw the heaviest real case, not the tidy one: most people, longest text, every option on.
6. What does every tappable thing open? If it isn't drawn, list it under "not drawn yet".
7. Is each control the right kind, and does it do what it looks like? Tabs switch views, radios choose, switches turn on and off.
8. Sheet or screen? A short menu you dismiss is a sheet. Anything that grows or leads on is a screen.
9. Does it still feel like Zorra? Glow, glass, tinted tiles, one warm or graphite accent. Calm, not plain.
10. Does anything look disabled, missable or switched off that isn't?
11. Would a sixteen-year-old get it without reading twice?

## How we work

- "Design the ideal" is about not cutting for build effort. It is not a reason to keep a feature: each one still has to earn its place (one-time links didn't).
- Design the ideal version. Nothing is parked or cut because it would take long to build; if something proves impossible before launch, it gets tweaked then (Joshua, 5 Dec, on price, one-time links and WhatsApp reminders). Critics don't park ideas for build time either.
- When Joshua says he likes a screen, it only takes on the calmer look. Keep its layout and every function; don't regroup, rename or remove things he didn't raise. Claude over-redesigned the past meeting's Attendance and Transcript tabs and had to put them back (4 Dec).
- One screen at a time in the breathable study, driven by Joshua's prototype comments. Show a new iteration next to the old one, not edited in place.
- Only what is being worked on is visible in the study; parked proposals stay hidden.
- Flow pages get updated only after a screen is approved. The prototype is not the place for the redesign.
- Anything agreed in chat but not drawn goes in a list at the end of its study section: "agreed", "proposed, waiting on Joshua" and "not drawn yet".
- The Figma variables and components get updated in one pass once the look has held steady.

## Decided so far, by screen

- Home: calmer list with durations kept; graphite next card; slim warm requests strip.
- Home while live (approved): the live card as described under Pieces; no text line under the name.
- Past (approved): rows identical to Upcoming, grouped by day; no "came" counts; nothing marks a meeting as not recorded; Past never calls for attention, the Items tab gets a warm dot instead.
- Calendar (approved): a week by default with the day's meetings under it; days with meetings in purple, others black; selected day a filled purple circle, today a thin ring; tapping the month name opens the whole month and closes it again; left and right arrows plus swiping; the year appears beside the month once open and leads to the twelve-month jump; "Today" shows whenever you've moved away; no Upcoming and Past tabs in this view; the live card and requests strip stay on top in every view.
- Items (decided, section 9): one list with a sort button (Due date, Date added, Meeting, Item type); groups fold, Overdue included, and the app remembers which were closed; done items move to a folded "Done" group at the bottom and can be unticked; swiping an item left reveals a red bin (icon only, never deletes by itself, the only swipe action for now); suggestions are one quiet row with the Zorra spark, counting meetings once there are three or more; an item is its own screen with Due, Remind me, the quote from the meeting, Steps and Notes, and Mark done as the one button; each step has three dots for Edit, Move and Delete, and Move turns on dragging; adding a step happens inline; what you add yourself is always a to-do, questions only come from meetings and are called "questions"; items can't be given to someone else for now; long names stay at title size.
- People (section 10): A to Z by letter with emails; its own search as well as the global one; sort by Name, Last met, Next meeting; "Select" on the count line leads to "Add to a group" (sheet with New group first); the contact card has New meeting, an Items row at the top (opens the Items list filtered to meetings with that person), Upcoming and Past (three each, See all), and Groups with Add; three dots hold Remove from People and Block.
- Past meeting, Attendance and Transcript (section 11): same layout and functions as before, in the calmer look. The tab is "Attendance", not "People". Attendance keeps the count card with percentage and bar, the Missed / Late / Left early chips, the sort, each person's times and the bar showing when they were in the room (including drop-offs and rejoins); Export moves to the top. Transcript keeps Jump to a topic, Export, topic headings and the tint on your own lines.
- Recap: layout A. Tabs are Recap, Transcript, Attendance. Recording above the tabs; gist, Decided, Next steps, Left open, What was said; rows fold open; times jump to the moment.
- Requests: one layout for an invite and an ask to meet; "None of these work" as the last row; the button says Accept.
- Room: People is a screen; person options are a sheet with in-sheet confirm; Recording is a red switch; Layout stays; Music is tentative; call colours removed; Polls and Questions depend on the audience.
- Upcoming meeting (section 6, direction approved, details in review): one layout for hosted, invited and booked; time always shown; ring setting as "When the meeting starts" with Ring, Vibrate, Notification only; emails under names; hosts can always edit topics; everyone signs up with an email.
- Bookings and requests (section 13c, 5 Dec): requests of every kind live in one place. The warm strip on Meetings counts booking requests too, and the Requests screen lists them with meeting requests. A booking only enters the Bookings list once approved; no "Waiting on you" rows. The "booking waiting on you" strip shows on the Booking tab and stays at the top of the Bookings page. A booked meeting's row carries a bar in its type's colour beside the time and a ticket in that colour after the call's name, so booked and ordinary names line up (settled as A4, 6 Dec; never on the guest's name: the ticket describes the call, not the person). Long names wrap with the ticket attached to the last word. The booking strip opens a page of booking requests only; no sort or filter on Requests. How a request row is titled: if the time is set (an invite, a booking) the meeting's name leads; if you still have to pick a time (an ask to meet) the person leads, with what it's about on the second line. A booking's guest is usually a stranger, so the type says more than their name. A booking request row (settled as 4e, 6 Dec) has a square tile lightly tinted in the type's colour with the ticket in the full colour, plus the colour bar at the row's edge; people keep round initials. No solid colour tile, and not the purple tile with a colour dot, which means a type you offer.
- A meeting type (sections 14 and 14b, in review): one length per type, a second length is a second type; when you approve each booking, the money is held when they book and only taken when you accept, and declining gives it back; no one-time links on a booking type (dropped 6 Dec: too much interface for a rare need; to let someone pick any free time, share a booking type's link; New meeting's "Let them pick" is the narrower case where you offer a few times and they choose one); reminders go by email or phone.
- A booking type (section 14, agreed 6 Dec; the three-step create flow mirrors the page: name, colour and description, then Details, then Availability; a new type starts with one reminder, 1 day before, by email): the description gets its own card near the top; creating a type is a guided multi-step flow, not three fields; settings use the direct wording above; the page is summary rows, each saying what's set and opening a screen of its own (direction B, chosen 6 Dec); one long list and tabs were ruled out. After his review the groups are four: Details (duration, location, group size, allow guests, require approval, price), Availability (hours, minimum notice, booking window, buffers, daily limit), Booking questions, Reminders. Groups called "Booking" and "Limits" were dropped. Only what you flip from day to day sits at the top of the page with the link (Accepting bookings, Show on booking page); anything set once, like Require approval and Allow guests, goes in Details. A reminder's message is a template with parts that fill in per guest and booking (guest's name, booking type, your name, date, time), never fixed text. Guests give a phone number, not a WhatsApp number; a phone reminder goes to WhatsApp and SMS. The phone number can be skipped. Several people booking the same slot is allowed and is set as "Seats per time slot" ("Group size" didn't say what it meant). Location stays a setting until the team decides. Paid booking is a switch; "Show on booking page" means listed when on; the three dots hold Name and colour, Duplicate, Delete; leaving the create flow midway keeps a draft; the Insert bar for a reminder's fill-in parts is accepted but not loved; rows with menus are fine for now, not settled.
- Availability (section 15, agreed 6 Dec): one set of hours for the whole account, kept in You and also reached from the Booking tab's "Availability" card. It governs booking links, the times offered when someone asks to meet you, and the times suggested when you offer times; a booking type follows it unless given its own hours. Hours: each day is a row with its hours and an arrow (no switch in the list); the day's sheet has "Available", the hours in one panel, "Add hours", and "Copy to other days" as a full row. A time is set with a wheel that opens under the field, in 15-minute steps, everywhere in the app. Days off keeps its name and covers a day with different hours ("Unavailable all day" switch). Changing hours never moves a booked meeting. Daily limit across all types is a row on the Booking tab. The tab's labels are "Booking types" and "Availability".
- A row with a switch reads as "the switch is the only action". If a row opens something, give it an arrow and move the switch inside (Joshua, on Hours).
- The visitor's side of booking (section 16, agreed 6 Dec): your page, a date, a time, their details, payment, done; no account needed. Date and time are separate screens; the description is shown in full; a progress bar runs across the steps; each time shows its end; the time zone is a row of its own. All payment happens in Zorra (likely through Paystack); paying the host directly was removed everywhere. Cancellation terms are shown before paying; the vendor sets them per type from a short list Zorra provides, without "No refunds", and a decline or cancellation by the vendor always refunds in full. A request must be answered within 48 hours, or by a day before the slot if sooner; that is Zorra's rule, not a vendor setting, and after it the request ends and the money is returned. A visitor can cancel a request while it's waiting, and the vendor is told so under "Require approval" when it's on, along with the 48 hours they have to answer. "Made with Zorra" stays on the booking page; removing it and customising the page may become a paid feature. Phone first; desktop comes later with the rest of the app.
- Guests and seats (6 Dec): guests are people the booker brings into their one booking, at one price; seats are how many separate bookings a slot takes. A type with more than one seat can't allow guests. Seats left are never shown to visitors. A failed payment keeps the visitor's details and holds the time for ten minutes. The booking page opens on the first month with a free time, and a hidden type never appears among a vendor's other types.

## Still open

- Whether topics need minutes at all.
- On the upcoming meeting page: what the three dots hold, what When opens for a host, "Nudge" versus "Remind", skipping a date taking two taps.
- Whether More in the call is a list of rows or a grid.
- Rows with menus in place of pills: fine for now, not a settled pattern. Same for the Insert bar on a reminder's message.
- Whether Location stays a setting on a booking type (the team decides).
- New meeting as one flow (section 12, parked until booking is done); whether "Let them pick" should be renamed now that booking exists.
- Items: how long done items stay before they're cleared; choosing when "Remind me" fires.
- Booking, drafted and not reviewed: the visitor's side (paying, giving a phone number, waiting for approval, being told how to pay "directly").
- Not designed yet: first-time sign-up with email, You and settings (calendars, payouts, refunds), Search, ringing and joining from a link, the floating view when a call is minimised.

## For Figma, when the look has held steady

- Colour variables: ink, muted, faint, purple and purple text, the warm gradient, red, graphite, and the nine booking-type colours with their tint (16% on white) and text shade.
- Type styles: 26/32 bold, 22/28 bold (a page's name beside its mark), 17/24 semibold, 15/21 medium and regular, 13/18 muted, 12 for tab bar and tile labels.
- Components: glass card, sheet, round glass button, icon tile (40 and 52, tinted, red), main button, small pill button, switch, radio, tick box, pill tabs, five-tab bar, meeting row (plain and booked), person row, request row (person, meeting, booking), summary row, add row, menu row and its menu, warm strip, live card, call pill, link card, description card, fill-in part, toast.
- Not to be built as components yet: rows of pills for choosing a value (ruled out), the Insert bar (accepted, not loved).


## New meeting (agreed 6 Dec)
- The plus opens a sheet with four rows: Start a meeting now, Schedule a meeting, Find a time, Share your booking link. No lines under rows, except one under "Find a time" ("Offer times and let people choose") until the person has used it once.
- Start a meeting now opens a call with only you in it, named "New meeting". "Add people" and "Copy link" sit above the call bar while you are alone.
- Ringing from a call: you can ring someone who is on Zorra and has been in a meeting with you or accepted an invite from you. Everyone else gets a notification or an email with a Join button. Each person can set "Who can ring me" to People I've met with, or Nobody.
- Schedule a meeting and Find a time are one page (name, people, when, description, topics), not steps. They differ only in the When section and the button.
- Schedule: When is one row that opens a sheet with Date, Starts, Ends. Once set, the card shows Repeat and "Offer another time", which turns the page into Find a time. Button: "Send invites".
- Find a time: Duration first, then the offered times, then "Add a time". Below: Repeat and "Answer by". It opens with no times and three free slots listed as suggestions. Button: "Send times". It never turns back into Schedule on its own.
- A time can be a single slot or a stretch. The sheet says From and Until. One person picks a start inside a stretch; a group sees it split by the meeting's length (shortest step 30 minutes). Times the host is busy are left out.
- Changing Duration on Find a time stretches single times to the new length; any that now clash are flagged.
- "Share your booking link" opens "Create a booking type" when the person has no booking type yet. It does not need to say so.
- In the call's Add people list, anyone who can't be rung shows "Gets a link" in place of their email.
- For the developer: if two people take the same softly held time at the same moment, the first wins and the second is told the time has gone. No screen is designed for it yet; revisit if it happens in practice.
- Only a time is needed to send. A blank name becomes "Meeting with <people>". With nobody added the button reads "Create meeting" and the meeting page gives a link.
- Offered times are held softly: the host can still schedule over one; someone else's booking or request can take one, the host is told, and it drops out of the offer.
- One person: their pick settles it. A group: each person ticks every time that works and sees how many others can make each time, without names. Only the host sees who. The host confirms a time, and can do so before everyone has answered. When everyone has answered and exactly one time works for all, Zorra confirms it and tells the host.
- "None of these work" takes a note and, if they want, a time of their own. Declining is a separate, quiet link.
- "Answer by" defaults to the day before the earliest time, never earlier than tomorrow. One reminder the day before. With one person the request closes when it passes; with a group nothing closes and the host is told.
- Times are shown in the reader's own time zone, named when it differs from the sender's.
- Description can be typed or spoken. Topics are suggested from it, each with a plus to keep it. "Say it" for the whole meeting is kept for later.

## Rescheduling and cancelling (agreed 6 Dec)
- The word is "Reschedule", as on the booking screens. For a host, tapping When opens the time sheet (Date, Starts, Ends) titled "Reschedule", with a note they can add. On a repeating meeting, When opens the coming dates; tapping a date opens the same sheet with two choices: this date, or this and every date after.
- When the host reschedules, the people invited have to accept again. Earlier answers are cleared. Phones ring only for people who accept the new time. Moving one date of a series asks about that date only; moving the series asks about the series from that date.
- Undo is offered for about eight seconds after a reschedule or a cancel, before anyone is told. A cancelled meeting cannot be brought back after that.
- The three dots on a host's meeting hold Rename, Copy link, Reschedule and Cancel meeting.
- Red marks the critical, destructive action wherever it appears: "Cancel meeting" in a menu, "Cancel this date" and "Decline the meeting" as links, "Leave this meeting", the confirm button, and Decline on the ring. It is not used for anything else.
- Buttons name the action only ("Reschedule", "Cancel meeting"). They do not say who will be told.
- Rules are applied with judgement. A rule that fits one screen is not stretched to remove something sensible on another.
- The ring screen is plain for v1: who is ringing, the meeting's name, Decline and Join. Personality, imagery and custom graphics across the app are revisited after v1.

## Search (agreed 6 Dec)
- The fifth tab. One field. Before typing: recent searches, each removable.
- Results come in groups (Meetings, People, Items, What was said), each showing its best two or three with "See all" as its last row. There are no filter chips.
- The group with the best match comes first. The order is set when typing stops and does not shift after that.
- Matching words are bold. Booked meetings carry their ticket.
- "What was said" searches transcripts. It never shows more than two on the first results. Under "See all" it is grouped by meeting, newest first, three to a meeting, with "See all N in this meeting".
- Two filters sit under the heading on "See all" only: when it was said, and who said it. Each is a small button that opens its choices; a filter that is on is filled and names its choice.
- Tapping a transcript result opens that meeting's Transcript at the moment it was said. The line is outlined, and a bar at the bottom steps through the other matches in that meeting.
- Not searched: booking types and settings.

## Being invited and joining (agreed 6 Dec)
- The invite is the request screen, with how it repeats under the time. Accept covers the whole series and asks for no permissions; the invite then becomes the meeting's page.
- "Can't make it" on a repeating meeting is a sheet with two actions: skip this date, or decline the series (red). On a one-off it declines straight away.
- Ringing is the "When it starts" row (Ring, Vibrate, Notification only). Until the phone allows it, the row shows "Turn on". Nothing else asks for permission.
- On iPhone the ring is the phone's own call screen; Zorra supplies one line, the meeting's name and the host. On Android Zorra draws its own ring screen.
- Picking up is joining. Microphone on in a meeting of four people or fewer (counting the host), muted in a larger one; camera always off. Landing muted shows "You're muted" with Unmute.
- Missed, declined or silenced: the meeting's page shows "Now" and Join for as long as it runs, and one notification says it has started. The ring never repeats.
- Someone with no account can accept from the email, and gets a calendar file and a Join button by email at the start time.
- Anyone joining from a browser asks to join and waits for the host, whether they were invited by email or only have the link. Before the meeting, someone with the link who wasn't invited gives a name and an email and asks the host.

## Drafts for the handover (6 Dec, not reviewed by Joshua)
Joshua decided on 6 Dec that everything goes into the handover and gets fixed after it is built. These were drawn on the rules above and are tagged "Draft, not reviewed" on their flow pages.
- Larger rooms (Flow 13): six people to a page, dots under the tiles, a "is speaking" notice for someone on another page, video in the same tile, double tap to make one person large, "Let all in" beside "Mute all" when several people wait.
- Ringing on Android and the web (Flow 14): Zorra's own ring when an Android phone is locked, Android's own call notification when it is in use. There is no signed-in web app at launch; a guest's open page turns into the join screen at start time.
- Ask Zorra, co-hosts, item reminders (Flow 17): Ask Zorra is a screen like Chat, private, answering only from this meeting's transcript and topics; a co-host is made from a person's sheet; one "Items due" switch in Notifications.
- Emails (Flow 18): one plain template: the name, a headline, the time, one quiet line, one button. No boxes, icons or pictures; the description and people are not in the email. Joshua's note on the first pass: "These emails could be a lot cleaner."
- Rename and repeat (Flows 12 and 15): Rename is a sheet from the host's three dots; how a meeting repeats is a row in the Reschedule sheet; "Stop repeating" asks first and is red.
- The room (Flow 4): no minutes on topics anywhere, "Agenda" is "Topics", More is rows, Music is out of launch, the noise filter is always on.
- "New meeting" on a person's or group's page opens the New meeting sheet with them already added, without the booking-link row.
- Paid bookings (Flow 16) is retired: paying is in Flow 8, payouts in Flow 9.
