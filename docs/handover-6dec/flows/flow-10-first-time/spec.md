# Flow 10 · First time

Zorra · from installing the app to your first screen. A new person’s view.
Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · Welcome
Status: DRAFT, not reviewed by Joshua · View: Joshua

Its own screen: rings with people on them, the name, and the line From “when?” to “done.” One button, Continue with email. The rings pulse outward, slowly.

### 2 · Email
Status: DRAFT, not reviewed by Joshua · View: Joshua

Email only. There is no separate sign-up and sign-in: an address Zorra knows signs you in, a new one starts an account. The app never says which before the code is entered.

### 3 · The code
Status: DRAFT, not reviewed by Joshua · View: Joshua

Six digits sent to the address. The screen moves on by itself when the sixth is right. “Send again” wakes up after 30 seconds.

### 4 · Your name
Status: DRAFT, not reviewed by Joshua · View: Joshua

Asked only for a new account. Nothing else is asked.

### 5 · Ringing
Status: DRAFT, not reviewed by Joshua · View: Joshua

The one screen in setup that explains itself. “Turn on ringing” raises the phone’s two questions: notifications, then the microphone.

### 6 · Your first ring
Status: DRAFT, not reviewed by Joshua · View: Joshua

Straight after ringing is turned on, Zorra rings the person once. Picking up drops them on Meetings. Declining does the same, quietly. Skipped if they chose “Not now”.

### 7 · Meetings, the first time
Status: DRAFT, not reviewed by Joshua · View: Joshua

Not empty: a “Start here” card with the four things you can do, Booking among them. It goes away once the person has a meeting. If the address had already been invited to things, they are listed above it.

## Rules for the developer

### Read first: these win

- **Where another rule on this page disagrees, this list wins.**

- **Email only at sign-up.** The field no longer takes a phone number; one can be added in Profile.

- **Welcome, Your first ring and the “Start here” card are new.**

- **These steps are drafts.** Joshua has not reviewed them yet.

### One way in

- **An address and a code.** No passwords. A known address signs in; a new one creates an account.

- **The app never says whether an address has an account** before the code is entered.

- **Codes:** 6 digits, 10 minutes, five tries. A new code replaces the old one. Sending is limited per address and per device on the server.

- **The code boxes** accept a pasted 6-digit code and the phone’s code autofill (iOS one-time code, Android SMS Retriever).

- **If phone stays:** local numbers use the phone’s region, and “Sent to” shows the number in full international form. No country picker.

### The account

- **Created when the code is right.** Left without a name (Back, or closing the app), it is discarded; opening the app again before a name is saved resumes at Your name.

- **A name.** No photo, no @tag at setup.

- **Never pre-filled** from what a host typed.

- **Ringing default: Ring.**

### Ringing

- **Asked once per phone,** after the name. Web never shows this step.

- **Microphone is asked with ringing;** camera the first time video is turned on. Microphone purpose text: “So you can talk when you pick up a meeting.”

- **Without permission** nothing reaches this phone at start time (iPhone: pending Joshua’s call, see Proposals). The person gets Flow 3’s start-time Join email and the meeting shows as live on Home.

- **“Turn on”** asks the phone’s question if this phone has never asked; otherwise it opens Zorra’s page in the phone’s settings (same as Flow 9).

### Phones

- **Signing in on a new phone** keeps the others signed in.

- **Every signed-in phone with ringing allowed rings;** picking up on one stops the rest.

- **Sign out** stops this phone ringing at once.

### Where setup ends

- **Home,** or the invited meeting’s page when the app opened from that invite’s link and the signed-in account owns the invite.

- **The invite card** shows only when the link carries that invite’s token.

- **Signing back in** uses the same two screens and goes from the code straight to Home, skipping the name.

- **No tour, no tips, no checklist.**

### Proposals awaiting Joshua

- **Claiming an address brings everything sent to it:** unanswered invites go to Home’s banner, accepted meetings ring from now on, guest bookings join the account. This would widen Flow 8’s rule on guest bookings.

- **Email only in this pass;** a phone is added later under You.

- **“Not now” is honoured everywhere,** including on iPhone, where Zorra could technically still ring.

### Not in this pass

- Continue with Google or Apple.

- Choosing an @tag or photo at setup.

- The Android full-screen ring (its own task).

- Organisations and team invites. Desktop.
