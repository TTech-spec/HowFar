# Flow 15 · Loose ends, Search and the minimised call

Zorra · how a meeting repeats, Search, and leaving the room without leaving the meeting. Joshua’s view throughout.
Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · The room, with no minutes
Status: DRAFT, not reviewed by Joshua · View: Joshua

The strip under the title shows which topic the meeting is on, “1 of 3”, with no countdown.

### 2 · Changing how it repeats
Status: DRAFT, not reviewed by Joshua · View: Joshua

A Repeat row in the Reschedule sheet (Flow 5), under Ends, on a meeting that already repeats. It opens the same short list as Repeat in New meeting. A change always runs from the date you opened onwards, so the sheet switches to “This and every date after” by itself. People accept again.

### 3 · Stopping the repeat
Status: DRAFT, not reviewed by Joshua · View: Joshua

Choosing “Never” asks first. The date you are on stays; later dates are removed for everyone. The button is red because dates other people accepted go away.

### 4 · Search
Status: Agreed by Joshua · View: Joshua

The fifth tab. One field. Before typing, your recent searches, each removable.

### 5 · Results
Status: Agreed by Joshua · View: Joshua

Results come in groups (Meetings, People, Items, What was said), each showing its best two or three with “See all” as its last row. The matching words are bold. What was said never shows more than two here.

### 6 · See all
Status: Agreed by Joshua · View: Joshua

“See all” opens the whole group. What was said is grouped by meeting, newest first, three to a meeting. Two filters sit under the heading: when it was said, and who said it.

### 7 · With filters on
Status: Agreed by Joshua · View: Joshua

Each filter is a small button that opens its choices. A filter that is on is filled and names its choice.

### 8 · Tapping a result
Status: Agreed by Joshua · View: Joshua

Opens that meeting’s Transcript at the moment it was said. The line is outlined, and a bar at the bottom steps through the other matches in that meeting.

### 9 · Searching a name
Status: Agreed by Joshua · View: Joshua

The group with the best match comes first. The order is set when typing stops and does not shift after that.

### 10 · Nothing found
Status: Agreed by Joshua · View: Joshua

One mark and one line.

### 11 · The call, minimised
Status: DRAFT, not reviewed by Joshua · View: Joshua

The down arrow in the room takes you back to where you were. A dark bar sits above the tab bar on every screen: the meeting’s name, the time and who is speaking, your microphone, and Return.

### 12 · On a pushed screen
Status: DRAFT, not reviewed by Joshua · View: Joshua

The same bar at the bottom of a screen with no tab bar.

### 13 · With an add button
Status: DRAFT, not reviewed by Joshua · View: Joshua

The add button moves up so the bar never covers it.

### 14 · With video
Status: DRAFT, not reviewed by Joshua · View: Joshua

When someone’s camera or a shared screen is on, the bar becomes a small picture that can be dragged to any corner. Tapping it returns to the room.

### 15 · Outside the app
Status: DRAFT, not reviewed by Joshua · View: Joshua

The same small picture floats over other apps, using the phone’s picture-in-picture. With voices only it shows whoever is speaking.

## Rules for the developer

### Read first: these win

- **Where another rule on this page disagrees, this list wins.**

- **Search has no filter chips.** Each group’s “See all” does that job. Filters (when, and who) appear only on “See all”. Booking types and settings are not searched.

- **Minutes per topic are gone.** The two earlier steps about a topic’s minutes and order are replaced by Flow 12, step 2.

- **In the room**: More stays as rows; polls and questions show only in a meeting of more than six people unless the host turns them on; music is out of launch; the noise filter is always on, with no switch.

- **The minimised call (steps 11 to 15) and step 1 are drafts.** Joshua has not reviewed them yet.

- **Steps 2 and 3 (how a meeting repeats) are redrawn on Flow 5’s Reschedule sheet**, and are drafts. The earlier “Move” screen and its “Stop repeating · tell 5 people” button are gone.

### Topics

- **Tap a topic** to open its sheet: name, minutes in 5-minute steps (5 up to the meeting’s length), Remove topic.

- **Press, hold and drag** to reorder. Screen readers: Move up, Move down.

- **Applies wherever the agenda card appears before a meeting:** Flow 1 step 4, Flow 2’s agenda, Flow 12’s editor.

- **In the room** Flow 4’s rule stands, tick and add only; its “Add a topic” opens this sheet in its new-topic state.

- **Nothing is kept** until the screen’s own button.

- **Up to 12 topics;** a name is 1 to 60 characters.

### Repeat

- **Changed from Move the time** (Flow 5), by the same Repeat row as Flow 1. Hosts only.

- **Always from the open date onwards:** the old pattern ends on the date before and the new one starts here. Same meeting, people, link and agenda (Flow 5).

- **The confirm sheet** sits over the Move screen. When the repeat changed it has no “only this date / every one after” choice: a title, one line naming the new pattern, Flow 5’s message box, one button. Flow 5’s Undo toast follows.

- **Next is off** until something differs; Flow 5’s “before the next date” limit counts against the new pattern.

- **Skips and single moved dates** after the change survive only if their original date is also a date of the new pattern; otherwise they are dropped. Everyone is told once, by the change notice. A change of weekday only follows Flow 5.

- **Monthly** takes its place in the month from the picked date: First to Fourth, and Last when it is a fifth.

- **Doesn’t repeat:** this date stays, later dates are removed.

### Schedule from a Recap

- **Opens Flow 1 at Name and time,** filled in: same people, same name, the day that was said, the time of day and length the meeting had. Back returns to the Recap; people can be changed on Flow 1’s review screen.

- **If the said day has passed,** no day is picked and Next is off until one is.

- **A new meeting,** not another date of the old one.

### Search filters

- **Row:** All, Meetings, People, and a filter button for the full list.

- **One filter at a time.** Picking a row in the list applies it and closes the list. The button is filled when the chosen filter is not one of the three in the row.

- **No matches under a filter:** one muted line, “Nothing for “pricing” in Items”.

- **The choice lasts** until Search is cancelled.

### Proposals awaiting Joshua

- **A one-off turned into a series:** people who accepted stay accepted for the original date only. The later dates reach them as an ordinary invite to a repeating meeting, which one Accept covers.

- **Schedule on a Recap** shows for the host only.

- **Reordering** is press-and-hold alone. If people miss it on device, one quiet “Move up · Move down” line in the topic sheet.

- **The Repeat list’s five choices,** which Flow 1 never drew.

- **Search keeps All** as its first chip.

### Not in this pass

- Custom repeats (every third week, chosen weekdays, an end date).

- Splitting or merging topics. Notes under a topic.

- Search by date range or by person within results.
