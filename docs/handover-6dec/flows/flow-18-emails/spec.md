# Flow 18 · Emails

Zorra · what Zorra sends to an inbox. Shown as the reader sees them on a phone.
Every step is a draft: Joshua has not reviewed it yet. Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · You’re invited
Status: DRAFT, not reviewed by Joshua · View: Joshua

Sent to each invited address, from the host’s name. Accept opens the meeting’s page with the answer ready to give; “Can’t make it” opens the same page with that sheet open.

### 2 · It’s starting
Status: DRAFT, not reviewed by Joshua · View: Joshua

Sent at the start time, only to people who accepted and have no device that can ring. Join opens the join screen (Flow 3).

### 3 · Rescheduled
Status: DRAFT, not reviewed by Joshua · View: Joshua

The new time, with the old one in the quiet line under it, and the host’s note if there is one. People accept again (Flow 5).

### 4 · Cancelled
Status: DRAFT, not reviewed by Joshua · View: Joshua

The time it would have been, and the host’s note. No button.

### 5 · Find a time
Status: DRAFT, not reviewed by Joshua · View: Joshua

The meeting’s name, how long it is, and the date to answer by. Choose times opens the page to pick or vote (Flow 2).

### 6 · Booked
Status: DRAFT, not reviewed by Joshua · View: Joshua

To the visitor once a booking is confirmed: the time in their zone, what was paid, and the refund terms as the footer. Cancel is red.

## Rules for the developer

### The template

- **Every step on this page is a draft.** Joshua has not reviewed it yet. Build it, and expect small changes.

- One template: the name, a headline, the time, one quiet line, at most one button, links under it, one line of footer. No boxes, icons or pictures. The description and the list of people are not in the email.

- The subject carries the whole message.

- An email about a person’s action is sent as “Name via Zorra” with reply-to set to that person. An email about the clock is sent as Zorra.

- Times are in the reader’s time zone and name it. With no known zone, the host’s, named.

- A button never acts by being loaded. It opens the meeting’s page, where the answer is given by a press.

- Check the meeting at send time: cancelled or rescheduled since means the email is not sent, or is sent with the new facts.

- Plain-text version for every email, with the same facts and the link written out.

### Every email Zorra sends

- **You’re invited** · to each invited address · Accept · Can’t make it (step 1)
- **It’s starting** · to accepted people with no device that can ring · Join (step 2)
- **Rescheduled** · to everyone invited · Accept · Can’t make it. People accept again (step 3)
- **Cancelled** · to everyone invited · no button (step 4)
- **One date cancelled** · to everyone invited to a repeating meeting · no button; the series carries on
- **Find a time** · to each person asked · Choose times (step 5)
- **Reminder to answer** · to people who have not answered, once, a day before “Answer by” · Choose times
- **A time is set** · to everyone asked · Add to calendar
- **No time was found** · to the host and everyone asked · no button
- **Booking: request sent** · to the visitor · Cancel request
- **Booking: booked** · to the visitor · Add to calendar · Reschedule · Cancel (step 6)
- **Booking: declined, or not answered in time** · to the visitor · no button; says the money is returned
- **Booking: cancelled by the host** · to the visitor · no button; says the money is returned in full
- **Booking reminder** · to the visitor · the message the host wrote (Flow 8, step 22), in this template
- **Recap is ready** · to people who were in the meeting and have no app · Open recap
- **Your code** · to the address signing in · the six digits in the subject and the body, no button

### Not sent by email

- Anything to someone with the app and notifications on, except the invite, a reschedule and a cancellation, which always go to both.

- A new booking, to the host. That is a notification (Flow 9, Notifications).
