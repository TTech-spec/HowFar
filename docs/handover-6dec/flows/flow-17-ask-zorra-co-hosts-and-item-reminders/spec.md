# Flow 17 · Ask Zorra, co-hosts and item reminders

Zorra · three small things: asking about the meeting you are in, sharing the host’s tools, and being reminded of an item.
Every step is a draft: Joshua has not reviewed it yet. Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · Ask Zorra
Status: DRAFT, not reviewed by Joshua · View: Joshua

A screen, like Chat, opened from More in the room. It answers from this meeting’s transcript and topics and nothing else. Three questions are offered before you type; tapping one asks it. The field carries the promise: it is private.

### 2 · An answer
Status: DRAFT, not reviewed by Joshua · View: Joshua

Short, in plain sentences. “What did I miss?” means what was said before you joined, or while you were away; if you were there from the start, the last ten minutes. If the transcript holds no answer: “That hasn’t come up yet.”

### 3 · Making a co-host
Status: DRAFT, not reviewed by Joshua · View: Joshua

Before the meeting, tap a person in People. Their sheet has Make co-host above Remove. In the room, the same row is in the person’s sheet (Flow 4).

### 4 · A co-host
Status: DRAFT, not reviewed by Joshua · View: Joshua

The one word under their name. Their sheet then reads Remove co-host.

### 5 · Item reminders
Status: DRAFT, not reviewed by Joshua · View: Joshua

One switch, “Items due”, in Notifications (Flow 9). One notification at 9:00 on the day an item of yours is due. There is no control on the item.

## Rules for the developer

### Read first: these win

- **Where another rule on this page disagrees, this list wins.**
- **Every step on this page is a draft.** Joshua has not reviewed it yet. Build it, and expect small changes.
- **Ask Zorra is a screen, not a sheet**, because Chat became a screen (Flow 4).

- **“Agenda” is “Topics”.**

- **“Who’s coming” is “People”** on a meeting’s page (Flow 5).

### Ask Zorra

- **Private to each person.** Nobody else, the host included, can see that you asked or what.

- **Sources:** this meeting’s transcript and agenda. Not chat, until Flow 4 settles whether late joiners see earlier chat.

- **Answers only from what was said.** Nothing found: “That hasn’t come up yet.” Nothing about anything outside the meeting.

- **“What did I miss?”** means what was said before you joined (within the window), or while you were away if you dropped; if you were there from the start, the last 10 minutes.

- **Not kept.** The conversation ends with the meeting and is in no recap, transcript or search.

- **Transcript off:** no asking. The sheet says why.

- **Available to everyone in the room,** guests on the web included, within the window below.

### Ask Zorra, for the developer

- **Every sentence of an answer cites transcript segments** on the server; a sentence with no citation is dropped before sending.

- **A name is used only when the speaker is certain;** otherwise “Someone”.

- **One rolling summary per meeting** on the server, shared across askers; the questions themselves stay private.

- **One question in flight per person,** a server-side rate limit, and “Couldn’t answer. Try again.” after about 8 seconds.

### Co-hosts

- **Chosen by the host,** before the meeting from Who’s coming (Flow 5), or in the room (Flow 4). Same words in both places.

- **Only someone under Coming with a Zorra account.**

- **Powers are Flow 4’s:** let in, decline, mute, mute all, lower a hand, remove, record, transcript off, tick the agenda, stop a share. Host only: make or remove a co-host, End for everyone.

- **Nothing before the meeting** (proposal).

- **Host absent at start:** co-hosts already hold their tools. End for everyone follows Flow 4’s pass-on proposal (co-host first; among several, the one chosen first).

- **Series:** the role is kept on the person’s invitation to the series, from this date on. On a date they skip they are not co-host. Declining or being removed clears it. Removing the role tells nobody.

- **The co-host is told once:** “Joshua made you co-host of Brand review. You can let people in and run the meeting if Joshua isn’t there.” It falls under “Replies and changes” (Flow 9).

### Item reminders

- **One switch, “Items due”,** under Notifications. No control on the item.

- **One notification at 9:00 on the due day,** for your own open items with a due date; several are bundled.

- **Sent by the server** at 9:00 in the account’s most recently reported time zone, checking the item at send time: done, cleared, or date removed or changed means not sent. One send per account, collapsed across devices.

- **A due date set after 9:00 on the day** gets no reminder that day.

- **Late items** are not chased again; they sit under Late in Items (Flow 7).

- **In a browser on iPhone,** Flow 4’s push rule applies; where a notification can’t arrive, email stands in as Flow 9 says.

### Proposals awaiting Joshua

- **Ask Zorra’s window:** never before the start; invited people since the start; people let in after asking to join, from when they were let in; never more than the transcript will show them afterwards.

- **Flow 4’s “Transcript on” line** in the invite and join notice becomes a condition for shipping Ask Zorra, since it makes the transcript usable live by anyone in the room.

- **No private notes.**

- **Co-hosts change nothing before the meeting.**

- **A fifth Notifications row,** whether it starts on, and whether one switch is enough (per item, at most an on/off row). If accepted, Flow 9’s note changes from four things to five.

- **Still open from Flow 4:** no host and no co-host at start, and someone asks to join.

### To check outside design

- With a lawyer: whether a “Transcript on” notice is enough consent for recording and transcription in the places you launch.

- With a lawyer: what notice is owed for live transcription handled by an outside AI company.

- In the contract with that company: whether it keeps or trains on what it is sent. “Not kept” is only true if the contract says so.

### Not in this pass

- Private notes. Asking Zorra after the meeting, or across meetings.

- Zorra speaking, or answering in Chat for everyone.

- Reminding other people about their items. Desktop.
