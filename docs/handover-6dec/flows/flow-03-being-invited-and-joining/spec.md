# Flow 3 · Being invited and joining

Zorra · you are invited by Femi Adeyemi to the weekly Choir planning. Accept is one tap; joining is one pick-up. Dayo, who has no account, does the same from a browser.
Rebuilt 6 Dec 2026 in the calmer look. It replaces the version handed over on 27 Nov; what changed is listed under the steps. Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · An invite
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** the request screen: who invited you, what it is, when and how it repeats, and the topics. Accept covers the whole series and asks for no permissions.

### 2 · “Can’t make it”
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** on a repeating meeting, a sheet with two actions: skip this date, or decline the series. On a one-off it declines straight away.

### 3 · Accepted
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** no success screen. The invite becomes the meeting’s page (Flow 5), with “Accepted” shown once.

### 4 · Ringing not allowed yet
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** the “When it starts” row shows “Turn on” until the phone allows notifications and the microphone. Only this button raises the system prompts.

### 5 · It rings, on iPhone
Status: Agreed by Joshua · View: iPhone system screen

**New on this page (6 Dec):** the phone’s own call screen, not designed by Zorra. Zorra supplies the caller line, the meeting’s name and the host, and reports the call as audio.

### 6 · It rings, on Android
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** Zorra’s own ring screen: who is hosting, the meeting’s name, Decline and Join. Plain for v1.

### 7 · Picked up
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** picking up is joining. In a meeting of more than four you land muted, with “You’re muted” and Unmute above the call bar. Camera is always off.

### 8 · Missed the ring
Status: Agreed by Joshua · View: Joshua

**New on this page (6 Dec):** the meeting’s page while it is live: “Now”, who is here, and Join. One notification says it has started. The ring never repeats.

### 9 · Accepted, in a browser
Status: Agreed by Joshua · View: Dayo

**New on this page (6 Dec):** someone with no account accepts from the email. They get a calendar file, and a Join button by email at the start time.

### 10 · Joining from the link
Status: Agreed by Joshua · View: Dayo

**New on this page (6 Dec):** a browser page, no install and no account. Microphone and camera off. The button asks; it does not join.

### 11 · Waiting to be let in
Status: Agreed by Joshua · View: Dayo

**New on this page (6 Dec):** held until the host lets them in. Nothing from the microphone or camera is sent before then.

### 12 · A link, but not invited
Status: Agreed by Joshua · View: Someone with the link

**New on this page (6 Dec):** before the meeting, someone with the link who was not invited gives a name and an email and asks the host.

## Rules for the developer

### What changed since the version handed over on 27 Nov

- **If the host reschedules, people have to accept again.** The earlier rule that acceptance stands is replaced (Flow 5).

- **Ring mode is the “When it starts” row**: Ring, Vibrate, or Notification only. The row of three tabs is gone.

- **“Can’t make it”** is a sheet with two actions, not two choices and a button.

- **A phone can also ring** when someone you have met with adds you to a call that has just started (Flow 11).

- **“Small” is decided**: four people or fewer, counting the host.

- **The waiting-room question is decided**: a browser guest always waits, even one invited by email.

- **Every screen is redrawn** on the agreed request screen and meeting page. The earlier page is in this artifact’s version history.

### Invites and series

- An invite joins one person to one meeting series. Status is pending, accepted or declined. Invitees accept a meeting and never join a group.

- Accept is always a button press, never a page load, and covers the whole series. It triggers no permission prompt.

- Someone with no account can accept from the email page with no sign-up: no ring, a calendar file and the start-time email.

- Skip removes one date. It can be undone until that date starts. The host is told after a short delay, so a quick undo sends nothing.

- Decline covers the series and means no ring. The declined invite stays reachable and keeps Accept.

- Times are stored in the host’s time zone and shown in the viewer’s.

- A one-off meeting has no repeat line and no coming dates; “Can’t make it” declines it.

### Ringing

- At the start time, by the server clock, the server rings everyone who accepted, the host included, who has not skipped that date, is not on Notification only and is not already in the meeting.

- The room opens at the start time whether or not the host is in. Someone who picks up first sees “Waiting for Femi”.

- The phone’s own silent, Focus and Do Not Disturb settings always win.

- The ring is armed only on a device with the app, with notifications and the microphone allowed. “Turn on” in the “When it starts” row asks for both; nothing else does.

- All of a person’s devices ring; answering or declining on one stops the others.

- Caller line: “Choir planning · Femi”, title first so truncation keeps it; for a one-to-one, the person’s name alone.

- Rings for 30 seconds and never rings again. Declining the ring is logged as “didn’t pick up”, never as declining the meeting.

- On iPhone the ring is the phone’s own call screen. On Android Zorra draws its own (step 6). The web build cannot ring; it sends one notification.

### Joining and microphone

- Picking up is the join. Join on the meeting’s page enters exactly like a pick-up. People who accepted are never held in the waiting room.

- Microphone on in a meeting of four people or fewer, counting everyone invited and the host; muted in a larger one. Camera always off and never remembered.

- Landing muted shows “You’re muted” with Unmute until the person unmutes or dismisses it.

- If the microphone is not allowed, the person lands muted with “Microphone is off for Zorra” and a link to settings.

- While live, the meeting’s page shows “Now”, who is here, and Join.

### Links, guests and the waiting room

- The emailed link is personal and fills in the invited name, which can be edited.

- Anyone joining from a browser asks to join and waits for the host, invited or not.

- A link guest is tied to a browser on the first “Ask to join” press, never on first open, because mail scanners open links.

- Before the meeting, someone with the link who was not invited gives a name and an email and asks the host. Approval adds them as an invitee.

- Nothing from the microphone or camera is sent before the host lets them in. A refresh keeps their place.

- Refused: “Femi didn’t let you in”, with no retry in that session. No answer: the host is reminded at 2 minutes; at 10 minutes the guest sees “No answer yet” with Ask again.

### Not drawn yet

- The emails: the invite, and the Join button at the start time.

- Being refused, and no answer after ten minutes.

- “Microphone is off for Zorra”.

- The declined invite.
