# Flow 1 · Schedule a meeting

Zorra · a host sets up a meeting at a time they choose. Joshua’s view throughout.
Rebuilt 6 Dec 2026 from the agreed New meeting design. It replaces the version handed over on 27 Nov; what changed is listed under the steps. Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · The plus
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** the plus on Meetings opens a sheet with four rows: Start a meeting now, Schedule a meeting, Find a time, Share your booking link. No lines under the rows, except one under “Find a time” that shows only until the person has used it once. With no booking type yet, “Share your booking link” opens “Create a booking type”.

### 2 · A new meeting
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** “Schedule a meeting” opens one page: name, people, when, description and topics, in any order. The button is grey until a time is set.

### 3 · Add people
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** search by name, email or @tag. Ticking a group adds everyone in it. “From a meeting” adds the people who were in a past meeting. Done returns to the page.

### 4 · Set a time
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** tapping “Set a time” opens a sheet with Date, Starts and Ends.

### 5 · Picking the start
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** tapping a time opens the wheel under it, in the same sheet, in 15-minute steps.

### 6 · A clash
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** a note under the rows names what it clashes with. Done still works.

### 7 · A time you have offered
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** if the time is one the host has offered to someone in Find a time, the sheet says who and for what. Using it takes it out of that offer.

### 8 · Filled in
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** with a time set, the When card shows the time, Repeat, and “Offer another time”. Tapping that turns the page into Find a time (Flow 2). The button reads “Send invites”.

### 9 · Topics from the description
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** once there is a description, topics drawn from it are listed, each with a plus to keep it, and “Add all”. Nothing is added until the host chooses.

### 10 · Nobody added
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** people are not required. With nobody, the button reads “Create meeting” and the meeting’s page gives its link to share.

### 11 · After sending
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** the host lands on the meeting’s page (Flow 5), with “Invites sent”.

## Rules for the developer

### What changed since the version handed over on 27 Nov

- **One page replaces the step-by-step screens and the review screen.** The page is the review: everything is visible before you send.

- **The sheet has four rows** and new names (step 1).

- **Setting the time is a sheet** with Date, Starts and Ends. There is no separate duration field; the length is Ends minus Starts.

- **Repeat** is a row on the page, shown once a time is set.

- **“Offer another time”** on the page turns it into Find a time (Flow 2).

- **Topics are suggested from the description**; nothing is added until the host taps a plus.

- **The earlier page is in this artifact’s version history.** Rules on it that this page does not mention still stand: the meeting’s link and QR code, how a repeating meeting is accepted, and who may add people.

### The page

- **One page, any order**: name, people, when, description, topics. The button is fixed at the bottom.

- **Only a time is needed to send.** The button is grey until there is one.

- **No name**: the meeting is called “Meeting with Ada and Kemi”, or “New meeting” with nobody.

- **Nobody added**: the button reads “Create meeting”, and the meeting’s page gives its link to share.

- **Closing the page** with anything filled in asks whether to discard it.

### Time

- **The time wheel** moves in 15-minute steps, as everywhere in the app. Ends cannot be before Starts.

- **A clash** shows as a note in the sheet and does not stop the host.

- **A time the host has offered to someone** (Flow 2) can still be used. The sheet says so, and using it takes it out of that offer.

### Description and topics

- **The description** can be typed, or spoken by tapping the microphone.

- **Suggested topics** appear once there is a description, each with a plus to keep it, and “Add all”. “Add a topic” is always the last row.

- **Later, not in this pass**: describing the whole meeting aloud and having the page filled in.
