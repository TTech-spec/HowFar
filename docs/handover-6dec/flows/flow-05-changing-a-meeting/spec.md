# Flow 5 · Changing a meeting

Zorra · an upcoming meeting’s page and what a host or an invitee can change. Joshua hosts unless a screen is tagged otherwise.
Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · Your meeting
Status: Agreed by Joshua · View: Joshua, Host

One layout for every upcoming meeting, whoever is looking: who, the name, what it’s for, When, People, Topics, then “When it starts” and the link. The big button appears only when it’s time. Hosts get Edit beside Topics.

**Background.** Detail from before the last redraw. Where it disagrees with the lines above or the picture, ignore it.

**Stores / decides:** the page a host lands on when they tap a meeting they made that has not started. It is the “Review and send” card from Flow 1, now live: when, who, agenda. Each row opens the thing it shows, so the first row moves the time, the second opens Who’s coming and the third opens the agenda. Move the time, Share link or QR, Rename and Cancel sit under More (see States).

**Coming up** lists the three dates after the one in the card. Tapping a date opens this same page with that date in the first row. Back returns here. A date in Coming up shows a second line only when it differs from the series (someone skipping, a moved date).

**Decided (Flows 1 and 3):** only the host changes a meeting. Phones ring for people who accepted. Accepting a repeating meeting covers the series, and anyone can skip a single date.

**Proposal, awaiting Joshua:** this is the host page for every meeting. Flow 2’s “It’s a meeting” page (two people, People listed inline) is its two-person form. Open question: should that page change to this layout?

Accessible names: Back; More; You’re hosting; Thursday 3 December, 10:00 to 10:45, weekly on Thursdays, change the time; 4 coming, 1 no reply, who’s coming; Agenda, 3 topics, 45 minutes; Thursday 10 December, Femi is skipping.

### 2 · A meeting starting soon
Status: Agreed by Joshua · View: Joshua, Host

The same page twenty minutes before: Start now appears at the bottom. Everyone else sees Join.

### 3 · How you’re alerted
Status: Agreed by Joshua · View: Femi

“When it starts” opens Ring, Vibrate or Notification only. This replaces the ring-mode pill tabs.

### 4 · Who’s coming
Status: Agreed by Joshua · View: Joshua, Host

People is a screen grouped as Coming, No reply and Can’t make it, with each person’s email. The host can Add and Remind. Tapping a person opens their contact card (Flow 6).

**Background.** Detail from before the last redraw. Where it disagrees with the lines above or the picture, ignore it.

**Stores / decides:** everyone invited, grouped by their answer: Coming, No reply, Can’t come. A row carries a second line only for an exception (see States for each one). The same field as Flow 1 step 2 adds people. Tapping a person opens their actions, where Remove lives (see States).

**Adding always stages.** “Add Bisi”, or anyone typed into the field, goes into an Adding section first. “Send 1 invite” is the only thing that sends, and it only ever counts invites (see State · After adding).

**Decided:** only the host adds people; others can suggest. Contacts is Zorra’s own list. Someone with no account can accept as an RSVP, with no ring.

**Proposal, awaiting Joshua:** a suggestion shows as a card with Add and No thanks; No thanks clears it and the person who suggested is not told. “Remind” sends one extra nudge on top of the automatic reminders: one tap, a toast reading “Sending the reminder” with Undo, then the row reads “Reminded today” and the button goes. A removed person will be told, and their phone will not ring. Open question: should a removed person be told at all?

Accessible names: Back; Email, name, tag or phone, search field; Bisi Alade, suggested by Femi; No thanks; Add Bisi; Ada Okafor, coming, opens actions; Femi Adeyemi, coming, skipping Thursday 10 December; dayo@fieldnote.studio, invited 27 November, no reply; Remind dayo@fieldnote.studio.

### 5 · Reschedule
Status: Agreed by Joshua · View: Joshua, Host

For a host, tapping When on a one-off meeting opens the time sheet from Flow 1, titled “Reschedule”, with a note they can add. The button is grey until the time differs. Reschedule is also in the three dots.

### 6 · After rescheduling
Status: Agreed by Joshua · View: Joshua, Host

Back on the meeting with the new time. Everyone is asked again, so People reads “0 of 5 coming”. Undo is offered for about eight seconds, before anyone is told.

### 7 · A repeating meeting
Status: Agreed by Joshua · View: Joshua, Host

Tapping When on a repeating meeting opens the coming dates.

### 8 · Rescheduling a date
Status: Agreed by Joshua · View: Joshua, Host

Tapping a date opens the same sheet with two choices: this date, or this and every date after. “Cancel this date” is a red link under the button.

### 9 · What an invitee sees
Status: Agreed by Joshua · View: Femi

The invitee sees the same page with “Host” under the host’s name, no Edit, and the same alert and link rows. The three dots hold Can’t make it and Leave the series.

**Background.** Detail from before the last redraw. Where it disagrees with the lines above or the picture, ignore it.

**Stores / decides:** Femi’s meeting page from Flow 3 step 2, after the move, in the same order as before: the note is the only new thing, placed between the host line and Ring mode. It says the new time and carries Joshua’s message; it shows only when the host wrote one. The moved date’s row in Coming up reads “Moved from Thu 3 Dec” until that date has passed, so it still makes sense once the note is gone. Skip is the button he already knows. A date shows a second line only when it differs from the series. “Your default” shows beside Ring mode only when this meeting differs from it. The “Ringing is on for this phone” line under Ring mode is left out of this drawing for room; the agenda row scrolls below.

**Decided (Flow 3):** an invitee can skip one date or decline the series, and can undo a skip.

**Proposal, awaiting Joshua:** a date Femi had already skipped stays skipped if it moves; he is still told and can undo. If he skips the moved date, Joshua sees it on Who’s coming and gets one quiet notice, not a ring. Someone invited by email with no account gets the same note by email, with the new time, the time zone and the same Join link.

Accessible names: Accepted; Brand review; hosted by Joshua Olalekan, 6 people; Moved to Friday 4 December, 10:00; message from Joshua; Ring mode, Ring, selected; Friday 4 December, moved from Thursday 3 December; Skip Friday 4 December; Undo skip, Thursday 10 December.

### 10 · Skipping a date
Status: Agreed by Joshua · View: Femi

Tapping When on a repeating meeting opens the coming dates. Skip is one tap and can be undone; Leave this meeting is at the bottom.

### 11 · The three dots
Status: Agreed by Joshua · View: Joshua, Host

For a host: Rename, Copy link, Reschedule and Cancel meeting. Cancel is red.

### 12 · Cancel meeting
Status: Agreed by Joshua · View: Joshua, Host

The sheet asks once, names the meeting, takes a note, and offers “Keep it” beside the red button. A repeating meeting gets the same two choices as rescheduling. Afterwards the host is back on Meetings with “Cancelled” and Undo.

### 13 · “None of these work”
Status: Agreed by Joshua · View: Ada

For someone offered times (Flow 2). A sheet with a note, “Suggest a time”, and Send. “Decline the meeting” is a red link below.

### 14 · What the host gets back
Status: Agreed by Joshua · View: Joshua

The meeting’s page shows their time and their note. Tapping the time lets the host pick a start, which settles it.

## Rules for the developer

### Read first: these win

- **The three dots** hold the rare actions. Host: Rename, Cancel meeting. Invited: Can’t make it, Leave the series. Booked: Reschedule, Cancel booking.

- **When, for a host**, opens the time picker on a one-off meeting, and the coming dates on a repeating one, where tapping a date moves or cancels it.

- **The faces row** ends in a “+1” style bubble when there are more people than fit.

- **“Remind”** is the word for chasing someone who hasn’t replied.

- **Skipping a date** is two taps from the meeting page: When, then Skip.

- **Where another rule on this page disagrees, this list wins.**

- **The word is “Reschedule”**, not “Move”.

- **When the host reschedules, people have to accept again.** Earlier answers are cleared. Phones ring only for people who accept the new time. Moving one date of a series asks about that date only; moving the series asks about the series from that date. This replaces the earlier proposal that people who accepted stay accepted.

- **Undo** is offered for about eight seconds after a reschedule or a cancel, before anyone is told. A cancelled meeting cannot be brought back after that.

- **Buttons name the action only**: “Reschedule”, “Cancel meeting”. They do not say how many people are told.

- **Red** marks Cancel wherever it appears: in the menu, as a link, and on the confirm button.

- **“None of these work”**: people can suggest a time of their own. The full rules are in Flow 2.

- **Not drawn yet**: what an invitee sees when asked again after a reschedule, and when a meeting is cancelled.

### Who can change what

- **Host only:** move the time, change the length, cancel, add or remove people, rename, edit the agenda.

- **Invitees:** skip a date, decline the series, undo a skip, suggest someone.

- **The server checks** who is asking on every change; hiding a button is not the rule.

- **Nothing can be moved or cancelled once its start time has passed.** From then it is ended from the room (Flow 4).

### Moving

- **Every date in a series has a fixed ID,** the series plus its position, never the date shown. Skips, moves, cancels, counts and rings all hang off it. The prototype keeps one row per series, so this is new work.

- **One date:** an exception on that ID with its own start and length. The pattern is untouched.

- **This date and every one after:** the old pattern ends on the date before and a new one starts here. Same meeting, people, link and agenda. Later skips follow by position (proposal).

- **Either choice:** the new time must be after the date before and before the date after, checked on the server.

- **Acceptances carry over** (proposal). A skip on a moved date stays a skip.

- **A time in the past is refused.**

### Cancelling

- **One date:** a cancelled exception on that date’s ID; the series and everyone’s acceptance stay.

- **Every one after:** the series ends on the last date before. Past meetings, recaps and attendance stay.

- **Cancelled is final once the Undo has gone** (proposal).

- **The shared link** then reads “This meeting was cancelled.” With one date cancelled it reads “Thu 3 Dec is cancelled. The next is Thu 10 Dec.”; with one moved, “Moved to Fri 4 Dec, 10:00.”

- **The server lets nobody into** a cancelled meeting or date.

### People

- **Added:** gets the normal invite from Flow 3. For a repeating meeting, from the next date on.

- **Removed:** taken off every date still to come, told once (proposal), never rung. The removal is recorded, not deleted, so past Attendance stays true.

- **After removal** their invite and Join buttons stop working and their meeting page reads “You’re no longer invited.” The shared link treats them like anyone not invited (Flow 3, “Ask Joshua”) (proposal).

- **Suggested:** stored against the meeting with who suggested; only the host sees it; No thanks deletes it.

- **Remind:** once per person per meeting, checked by the server, only for someone with no reply. Per series or per date is Joshua’s call.

### Ringing

- **At start time the server works out who to ring** from the meeting as it stands then, once per date. A move or cancel needs no separate ring step.

- **An open app asks the server before it rings.** The prototype rings from the browser’s own copy today; change it.

- **Rung:** everyone who accepted, is not skipping that date and has ringing on, Ring or Vibrate (Flow 3 step 2), saved to the account so the server can count it; today it is kept on the phone. Others who are coming get Flow 3’s start-time notice or email.

- **“Rings 4 people”** counts only those people.

- **A change in the last 10 minutes** is allowed and replaces the “10 minutes” alert, not adds to it.

- **How a ring reaches a closed web app,** above all on iPhone: check on device.

### Telling people

- **A change is saved at the tap; its notices are held by the server for about 8 seconds** (the Undo window). Undo is a second request that puts things back and drops them. Inside the last 10 minutes before the start there is no hold. Changes to the same date still being held go out as one notice.

- **Everyone gets it in the app.** Push goes to every phone that allows it. Email goes to people with no account, to anyone with no phone signed up for push, and when a push is rejected.

- **A newer notice about the same date replaces the older one** and is worded from the meeting as it stands when sent.

- **Told:** move, length change, cancel, removed, added; the host, when someone skips a moved date. **Not told:** rename, agenda edits, someone else’s reminder, people who declined the series (proposal).

- **A button in an email** opens a page that asks once before acting, because mail scanners open links.

- **Notices never ring.** “Email bounced” needs a mail service that reports bounces: check.

### Time and clashes

- **Stored** as the local start time, the meeting’s time zone (fixed when it is made) and the repeat. Each date is worked out from those, so 10:00 stays 10:00 across clock changes.

- **Shown** to each person in their own zone; the weekday and time in a label such as “Thursdays, 10:00” are those of the next date in the viewer’s zone. An email to someone with no account names the zone, as Flow 2 does: “Lagos time (GMT+1)”.

- **A local time that is skipped or repeated** on a clock-change day: decide with the developer.

- **The clash check covers** meetings the host runs, meetings he accepted and is not skipping, and times he has offered, leaving out the meeting being moved.

- **It runs on the server** for the picked date; for every one after it checks the next 8 dates (proposal) and names the first clash.

- **A clash warns and never blocks.**

### Kept by the server

- **Every action** (move, cancel, add, remove, remind, skip, accept) **is one request.** The server checks it, saves it, logs it and makes the notices together. The app never writes the meeting itself; the prototype does today.

- **Every change is stored:** who, when, from what, to what. The “Moved” note and “Cancelled by” line read from that.

- **Each request says which version of the meeting the screen showed.** A host edit against an old version is refused with “This meeting changed. Look again.” A skip, undo or accept always goes through, against the meeting as it now stands.

- **Each tap carries its own key,** so “Try again” never makes the change or the notices twice.

- **The number on the button is counted again** when the change is saved; the toast shows the real number.

- **No connection:** “Sending…” then “Couldn’t send. Try again.” The sheet, choice and message stay. Nothing is queued silently.

### Requests (screen 8)

- **Each send is a round:** its times, when it went, her answer and message. Rounds are kept and shown in order.

- **Each offered time is a hold kept on the server:** held, released or taken. A refusal releases that round’s holds; a new send makes new ones.

- **Her link always shows the latest round.** A pick from an older round is refused and shows “Joshua sent new times”.

- **A pick is checked against Joshua’s day at that moment.** A time that has gone reads “No longer free” (Flow 2).

- **Picking makes the meeting and its ring on the server at once,** not when Joshua next opens the app.

- **Cancelled** with “Cancel request”, already drawn; its holds are released.

### Words

- **Move** = the start changes; never reschedule. **Change** = only the length.

- **Cancel** is the host’s; **Skip** and **Can’t make it** are the invitee’s.

- **Coming** = accepted. **Skipping** = accepted, but not that date. **No reply** = invited and silent. **Can’t come** = declined.

- **Told,** never notified, in anything the user reads.

### Not in this pass

- An invitee asking the host to move a meeting.

- Changing how a meeting repeats (weekly to every two weeks, or stopping the repeat without cancelling).

- Bringing back a cancelled date after the Undo has gone.

- Co-hosts changing a meeting before it starts.

- The agenda editor (Flow 1 step 4 is reused as it is).

- Booking links, and desktop.
