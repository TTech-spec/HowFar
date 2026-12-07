# Flow 12 · Rename and topics

Zorra · renaming a meeting and editing its topics. Joshua hosts.
Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · Rename
Status: DRAFT, not reviewed by Joshua · View: Joshua

Opened from the host’s three dots on the meeting’s page (Flow 5). The cursor is at the end of the name; Save wakes up once the name differs and is not empty. Only hosts rename, a rename tells nobody, and a repeating meeting has one name for every date.

### 2 · Topics
Status: DRAFT, not reviewed by Joshua · View: Joshua

A plain list you can reorder by dragging, with “Add a topic” as the last row. There are no minutes per topic.

## Rules for the developer

### Read first: these win

- **Where another rule on this page disagrees, this list wins.**

- **Minutes per topic are gone** everywhere: here, in New meeting and in the room. “Agenda” is called “Topics”.

- **Rename** is also in a host’s three dots on the meeting’s page (Flow 5).

- **Both steps are drafts.** Joshua has not reviewed them yet.

### Who and when

- **Hosts only,** from the meeting’s page, until the meeting starts.

- **Nobody is told** about a rename or an agenda edit (Flow 5).

- **Each save says which version it started from** (Flow 5). An old version is refused with “This meeting changed. Look again.”

- **After a date ends** its agenda is fixed and the recap uses it. The name belongs to the meeting, or the series, and always shows the current one, past dates included.

### Rename

- **One name per meeting,** and one per series. 1 to 60 characters, trimmed.

- **Shown everywhere at once:** Home, the ring screen, the room, Past, Items, Search.

- **Live meetings and Meet now** (proposal): a host-only Rename row in the room’s More opens the same sheet.

### Agenda

- **The screen is Flow 1 step 4** with Save. Nothing is kept until Save.

- **One agenda per series** (proposal). An edit changes this date and every later one. A topic added in the room stays with that date. Each date’s agenda is frozen into its recap when it ends; ticks stay per date (Flow 4).

- **Once a date is live,** its agenda belongs to the room (Flow 4: tick and add only).

- **The start counts as a change:** an agenda save made after the start is refused with “This meeting changed. Look again.”

- **Topic minutes are a guide.** Going over the meeting’s length warns in sunset and still saves.

- **Remake** rewrites the topics from the sentence and replaces what is on screen.

### Not in this pass

- Invitees suggesting topics.

- Attachments or links on a topic.
