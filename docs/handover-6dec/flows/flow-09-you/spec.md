# Flow 9 · You

Zorra · everything about you and how Zorra behaves for you. Opened from your picture at the top right of every tab.
Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · You
Status: DRAFT, not reviewed by Joshua · View: Joshua

Three cards: what reaches you, your time and money, and recording. Your name at the top opens Profile. Sign out and Delete account are at the bottom.

### 2 · Profile
Status: DRAFT, not reviewed by Joshua · View: Joshua

Your photo, name and @tag, and the emails and phone numbers that are you. An invite sent to any of them lands in this account.

### 3 · When meetings start
Status: DRAFT, not reviewed by Joshua · View: Joshua

Your default: Ring, Vibrate, or Notification only. A meeting’s page can change it for that meeting.

### 4 · Who can ring me
Status: DRAFT, not reviewed by Joshua · View: Joshua

New on 6 Dec. Governs being rung into a call that has just started: People I’ve met with, or Nobody. Meetings you accepted still ring.

### 5 · Notifications
Status: DRAFT, not reviewed by Joshua · View: Joshua

The four things Zorra tells you about outside the app. Turning one off never hides the thing itself.

### 6 · Recording
Status: DRAFT, not reviewed by Joshua · View: Joshua

What each new meeting you host starts with. Transcript and recap are on unless turned off; video is off unless turned on.

### 7 · Calendars
Status: DRAFT, not reviewed by Joshua · View: Joshua

Each connected calendar has two switches: check it for clashes, and add your Zorra meetings to it. “Connect a calendar” opens the provider’s own sign-in.

### 8 · Payouts
Status: DRAFT, not reviewed by Joshua · View: Joshua

The bank account money from paid bookings goes to, the next payout and past ones. Only the last four digits of the account are shown. The schedule depends on the payment provider.

### 9 · Blocked
Status: DRAFT, not reviewed by Joshua · View: Joshua

The people you blocked. Unblock lets them reach you again.

## Rules for the developer

### Read first: these win

- **Where another rule on this page disagrees, this list wins.**

- **“Ringing” is now “When meetings start”**, with Ring, Vibrate and Notification only. “Off” is gone as a word; Notification only is the same behaviour.

- **New: Who can ring me, Calendars and Payouts.** Hours and Days off also open from here (Flow 8, steps 34 to 43).

- **“Booking” is no longer a row here.** Booking is its own tab.

- **These steps are drafts.** Joshua has not reviewed them yet.

### Where it lives

- **Your photo, top right on every tab,** opens You.

- **Every switch applies as it is made.** No Save, except in the small sheets that take typed text.

### Who you are

- **An account has a name, an optional photo, an optional @tag,** and one or more verified emails or phones. At least one must remain.

- **Verifying an address,** at sign-up or later, claims everything already tied to it.

- **Mail goes to the first verified email.** No chooser.

- **The @tag:** 3 to 30 characters, lower case, letters, digits and single hyphens not at either end; reserved words kept on the server. People entries bind to the account, never to the tag.

- **An old tag** keeps pointing here for 90 days (proposal, as Flow 8); held or released after that is Joshua’s call.

### Ringing and phones

- **One default per account;** a meeting’s own choice wins for that meeting.

- **Every signed-in phone that can ring rings;** the first pick-up or decline stops the rest.

- **“Can’t ring” is worked out per phone.**

- **Sign out** removes this phone’s ring and notifications at once and leaves any meeting it is in.

### Recording defaults

- **Copied when a meeting is created,** including by a booking or a picked time. A series copies them once.

- **Changing a default** does not change meetings already made. A handover keeps the meeting’s values.

- **Data saver** is remembered on the phone; its only switch is in a meeting’s More.

### Notifications and blocking

- **A switch covers the notification and the email that stands in for it.** Off never hides the thing in the app.

- **Someone wants to meet:** invites, requests, reminders to reply, a host’s Remind. **Replies and changes:** accepted, declined, a time picked, moved, length changed, cancelled, removed, a booker changing or cancelling. **Someone books you:** a new booking. **Recap is ready:** the recap.

- **The ring, and the start-time notice for anyone set to Off,** follow Ringing, not these switches.

- **A block** covers new invites, requests and bookings from their addresses and account. Meetings already accepted are untouched.

- **Unblock applies at once.** Undo restores the same block, on every address and the account.

### Deleting an account

- **Leaves any live meeting;** host tools pass on as usual.

- **Future meetings he hosts are cancelled,** one notice per person per series. Bookings are cancelled and bookers emailed. Booking kinds are deleted.

- **Proposal:** past meetings keep their recap, transcript and attendance for the other people.

- **For the developer:** phone codes need an SMS service.

### Not in this pass

- First-time setup (Flow 10). Help and About.

- Dark mode and appearance; language. Quiet hours for ringing.

- Merging two accounts. Plans, payments and organisations. Desktop.
