# Flow 11 · Start a meeting now

Zorra · starting a call straight away, on your own or with people. Joshua’s view, except steps 5 and 6.
Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · The plus
Status: Agreed by Joshua · View: Joshua

The plus on Meetings opens a sheet with four rows: Start a meeting now, Schedule a meeting, Find a time, Share your booking link. No lines under the rows, except one under “Find a time” that shows only until the person has used it once. With no booking type yet, “Share your booking link” opens “Create a booking type”. “Meet now” is now “Start a meeting now”, with a filled tile.

### 2 · The call opens with just you
Status: Agreed by Joshua · View: Joshua, Host

One tap from the sheet. No name to give and nobody to choose. The meeting is called “New meeting” until it is renamed. While you are alone, “Add people” and “Copy link” sit above the call bar; they go away once someone joins, and both stay under People.

### 3 · Add people
Status: Agreed by Joshua · View: Joshua, Host

Choosing people now happens inside the call. Search by name, email or @tag and tick people. Anyone who can’t be rung shows “Gets a link” (or “Not on Zorra · gets a link”) in place of their email.

### 4 · After adding
Status: Agreed by Joshua · View: Joshua, Host

Adding someone rings them if they can be rung, and their tile shows “Ringing”. Everyone else gets a notification or an email with a Join button, and their tile shows “Invited”.

### 5 · The person rung
Status: Agreed by Joshua · View: Ada

Who is ringing, the meeting’s name, and Decline and Join. Join puts Ada straight into the call, microphone on, as in any small meeting.

### 6 · If Ada doesn’t pick up
Status: Agreed by Joshua · View: Ada

The call sits at the top of Meetings as a live card with Join for as long as it runs. Someone not on Zorra gets an email with a Join button that opens the call in a browser.

## Rules for the developer

### Read first: these win

- **Where another rule on this page disagrees, this list wins.**

- **It rings now.** The older rule that Meet now tells people without ringing is replaced. You can ring someone who is on Zorra and has been in a meeting with you or accepted an invite from you. Everyone else gets a notification or an email with a Join button.

- **Each person controls it.** In You, “Who can ring me” is People I’ve met with, or Nobody.

- **The name** is “New meeting” until a host renames it, not “[first name]’s meeting”.

- **People are added from inside the call**, not before it starts. A call can stay just you: for recording your own thoughts, or to copy the link and send it yourself.

- **The ring screen is plain for v1.** Personality and custom graphics are revisited after v1.

### What Meet now is

- **An ordinary meeting that starts now,** with no end time and no agenda. Everything in the room is Flow 4.

- **No end time:** the live card, live page, join page and minimised card show “Now” or “N min in”, never “until”.

- **Live from the tap on Start.** The starter is host, with the microphone on. First use asks for the microphone; a refusal shows Flow 3’s “microphone not allowed”.

- **Name:** “[first name]’s meeting”, stored once, until a host renames it (proposal). On the live card the title truncates to one line; Join keeps its size.

- **Recording** follows the host’s setting under You (Flow 9).

### Who is told, and how

- **People chosen are “told”,** a status beside invited, accepted and declined. They get dashed tiles and sit under Not here yet in People, as accepted people do, with the same six-or-fewer rule. Above six, no dashed tiles; the header count carries it.

- **No Ring again** on a told person’s row while Meet now does not ring.

- **A Meet now never counts as missed** in Attendance or in a group’s attendance line (Flow 6).

- **The notice follows Ringing** (Flow 9), not the four Notifications switches. On iPhone it is time-sensitive. It is withdrawn when the meeting ends where the phone allows; otherwise tapping it opens the ended page.

- **Tapping the notice** opens Flow 3’s live page (Live, title, “Now · Joshua, host”, Join, who is in), without the Coming up and agenda cards. Home’s Join goes straight into the room.

- **The card’s top line** reads “just started” for the first minute, then “N min in”.

- **Home with two live meetings:** one graphite card. Live beats upcoming; the one you are in wins and the other is a row with Join.

- **People not on Zorra** get the email with Join, carrying their own invite link as in Flow 3, which is their identity in the meeting (Flow 4).

### Taking it back, blocking, limits

- **A host can tap a not-here-yet tile or row;** Flow 4’s person sheet shows the name and Remove from meeting. For a told person, Remove withdraws their notification and Home card.

- **People you blocked** are left out of the picker. People who blocked you can be picked and look normal, and nothing reaches them.

- **Flow 6’s limit** on invites to people who have never accepted one from you applies to Meet now notices and emails.

### The link

- **One shareable link per meeting,** on the same zora.app/m/ path as every meeting. Opening it asks to join, unless you are signed in as someone already told; the host lets the others in.

- **Share** opens the system share sheet. On web without one, it copies and reads “Copied” for two seconds.

- **Shown in the room** until a second person is in, then under People.

- **After the meeting ends** the link shows “This meeting has ended”.

### Ending

- **Host alone in the room:** Leave ends the meeting in one tap. Once a second person has joined, Flow 4’s sheet applies.

- **A server timer on the room.** When only one person has been in for 10 minutes they get “Still waiting?” (in the room, or as a notification with Stay if minimised) and the meeting ends 2 minutes later. With nobody in, it ends at 10 minutes. Anyone joining resets it. Stay restarts it.

- **A meeting nobody else joined** is not shown in Past or Search. Its record is kept, ended, so old links still resolve; its transcript and any recording are deleted.

### Proposals awaiting Joshua

- **Notify, not ring.** If ringing: only people who have accepted a meeting from you before; told then behaves as accepted and Ring again returns.

- **No “Can’t join”** in this pass.

- **Joining while in another meeting** asks once (“Leave Brand review?”). This would be a Flow 4 rule for every meeting, not only Meet now.

- **Meet now from a large group** (Flow 6) is allowed.

### Not in this pass

- Turning a Meet now into a repeating meeting.

- Starting from the lock screen or a widget. Desktop.
