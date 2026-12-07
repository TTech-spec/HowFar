# Flow 2 · Find a time

Zorra · offering times and letting people choose. Joshua hosts; steps tagged Ada or Tunde are what the people asked see.
Rebuilt 6 Dec 2026 from the agreed New meeting design. It replaces “Asking someone to meet”, handed over on 27 Nov; what changed is listed under the steps. Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · The plus
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** the plus on Meetings opens a sheet with four rows: Start a meeting now, Schedule a meeting, Find a time, Share your booking link. No lines under the rows, except one under “Find a time” that shows only until the person has used it once. With no booking type yet, “Share your booking link” opens “Create a booking type”.

### 2 · Find a time
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** the same page as Schedule a meeting, with When set up to take several times. Duration comes first. Three free slots from the host’s calendar are listed; tapping a plus offers one.

### 3 · Adding a time
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** “Add a time” opens a sheet with Date, From and Until. It says From and Until, not Starts and Ends, because it is a window, not the meeting.

### 4 · Filled in, with a stretch
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** a stretch and a single time in the same list. Repeat and “Answer by” sit below. The button reads “Send times”.

### 5 · After sending
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** the host lands on the meeting’s page. When reads “Waiting for Ada”, with how many times were offered.

### 6 · The request
Status: Agreed by Joshua · View: Ada

**New on this page (6 Dec):** what the person asked sees: who, what it’s about, and the times. A single time is picked straight away; a stretch has an arrow. “Answer by” and the time zone sit under the list.

### 7 · Inside a stretch
Status: Agreed by Joshua · View: Ada

**New on this page (6 Dec):** tapping the stretch lists its start times. Times the host is busy are left out. Their pick settles it.

### 8 · “None of these work”
Status: Agreed by Joshua · View: Ada

**New on this page (6 Dec):** a sheet with a note, “Suggest a time”, and Send. “Decline the meeting” is a quiet link below.

### 9 · A note and a time
Status: Agreed by Joshua · View: Ada

**New on this page (6 Dec):** “Suggest a time” opens the same Date, From and Until sheet. The time can be removed again.

### 10 · What you get back
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** the meeting’s page shows their time and their note. Tapping the time lets the host pick a start, which settles it. “Offer another time” sends new times back.

### 11 · No answer in time
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** when “Answer by” passes with one person, the request closes and the times are released. “Offer new times” reopens it.

### 12 · In a group
Status: Agreed by Joshua · View: Tunde

**New on this page (6 Dec):** each person ticks every time that works, and sees how many others can make each one, without names.

### 13 · A stretch, in a group
Status: Agreed by Joshua · View: Tunde

**New on this page (6 Dec):** the stretch is split by the meeting’s length and grouped by day.

### 14 · Your meeting while it is open
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** the meeting’s page lists each time with how many can make it. The one most people can make is marked. “Answer by” sits beside the When heading.

### 15 · Tapping a time
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** who can, who can’t and who hasn’t answered, with “Confirm this time”.

### 16 · After you confirm
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** When becomes the one time and everyone gets an invite.

## Rules for the developer

### What changed since the version handed over on 27 Nov

- **The flow is called “Find a time”**, not “Asking someone to meet”, and starts from its own row in the sheet.

- **It can go to a group**, with voting (steps 12 to 16). Before, it was for one person.

- **A time can be a stretch**, such as “Mon 7 Dec, 13:00 – 17:00” (steps 3, 4, 7 and 13).

- **People can suggest a time of their own** (steps 8 to 10). This reverses the earlier rule that they could only say none work, or decline.

- **It uses the same page as Schedule a meeting** (Flow 1). Only the When section and the button differ.

- **Offered times are held softly**, not blocked.

- **The earlier page is in this artifact’s version history.** Rules on it that this page does not mention still stand.

### The page

- **When**: Duration first, then the offered times, then “Add a time”. Below: Repeat, and “Answer by” once there is a time.

- **It opens with no times.** Three free slots are listed under “Free in your calendar”: the next three that are free and inside the host’s hours, of the chosen duration, none today, on at least two days. They go away once the host adds a time of their own.

- **Single time or stretch**: if Until is one meeting-length after From, it is a single time. If later, it is a stretch.

- **Changing Duration** stretches single times to the new length. Any that now clash are flagged.

- **It never turns into Schedule on its own**, even with one time left.

- **Repeat**: the time that gets picked becomes the first meeting and the slot it repeats in.

- **Name, people, description and topics** are as in Flow 1. Only a time is needed to send.

### Holds

- **Offered times are held softly.** The host can still schedule over one (Flow 1, step 7).

- **Someone else’s booking or request can take one.** It goes ahead, the host is told, and that time drops out of the offer.

- **For the developer**: if two people take the same time at the same moment, the first wins and the second is told the time has gone. No screen is designed for it yet.

### Answering

- **One person**: their pick settles it. In a stretch they pick a start; times the host is busy are left out.

- **A group**: each person ticks every time that works. Beside each time they see how many others can make it, without names. Only the host sees who.

- **A stretch, for a group**, is split by the meeting’s length, back to back. The shortest step is 30 minutes.

- **“None of these work”** takes a note and, if they want, a time of their own. Declining is a separate link.

- **Times are shown in the reader’s own time zone**, named beside “Answer by” when it differs from the host’s.

- **Someone not on Zorra** gets an email and answers on a web page, laid out like the booking visitor’s side (Flow 8). Not drawn yet.

### Settling it

- **The host confirms a time**, and can do so before everyone has answered. Everyone then gets an invite to that time, including people who said they couldn’t.

- **Settling on its own**: when everyone has answered and exactly one time works for all, Zorra confirms it and tells the host.

- **A tie**: both are marked and the host chooses.

- **A time added after people have voted**: earlier ticks stay. People are asked about the new time only.

- **Removing a time** removes its ticks. Changing the duration clears all ticks, after a warning.

- **A time someone suggests, in a group**, appears in the host’s list marked with who suggested it. The host chooses whether to add it to the vote.

### “Answer by”

- **Default**: the day before the earliest time, never earlier than tomorrow.

- **One reminder** goes out the day before.

- **When it passes with one person**, the request closes, the times are released and the host is told. “Offer new times” reopens it.

- **With a group**, nothing closes. The host is told, and confirms from the answers so far or moves the date.

### Not drawn yet

- The People list while a vote is open, with “Remind”.

- The switch for settling on its own.

- The web page for someone not on Zorra.
