# Flow 7 · Items

Zorra · things to do and open questions that come out of meetings, plus your own. Joshua’s view throughout.
Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · Items, by meeting
Status: Agreed by Joshua · View: Joshua

One list with a sort button in place of the Meeting / Due date pill. The default order is by due date: Overdue, Today, This week, Later, No date. Each item names its meeting on the second line. Every group folds, and the app remembers which were closed. Suggestions are one quiet row.

**Background.** Detail from before the last redraw. Where it disagrees with the lines above or the picture, ignore it.

**Stores / decides:** everything still open for you from your meetings, newest meeting first. A **to do** has a box you tick; an **open question** (something asked or left undecided) has a question mark. An open item has a line under it only when it has a due date. A late date is sunset.

**Decided:** two kinds. Your ticks are yours alone. Items never expire.

**Decided:** something you said you would do is yours at once, with no accepting. Only things nobody clearly took are suggested and wait for Add. Adding is the floating button, for now. The tab always opens on this view.

**Note:** the tick is the Recap’s square box. The switch between the two views is a small two-word control beside your photo (round two: words, because Home’s calendar icon means a calendar). A meeting’s heading opens that meeting’s Recap at Action items, where everyone’s items are already listed, so there is no separate “See all” screen. “Added by you” opens nothing.

**If Zorra files something to you by mistake,** Delete item takes it off your list. Handing it to someone else is not in this pass: it would mean one person changing another’s list.

Accessible names: By meeting, selected; By due date; You, Joshua Olalekan; 2 suggested, Choir planning, Review; Brand review, Thursday 26 November, open the meeting; Mark done, Send the pricing deck to Kemi, due Friday 4 December; Open question, Do we need a cheaper tier?; Add item.

### 2 · Sorting the list
Status: Agreed by Joshua · View: Joshua

Due date, Date added, Meeting, Item type. Item type lists to-dos first and open questions after them.

### 3 · Suggested, to accept
Status: Agreed by Joshua · View: Joshua

Tapping the suggestions row opens this screen. Each suggestion has Add, a cross to dismiss, and a time that plays the moment.

**Background.** Detail from before the last redraw. Where it disagrees with the lines above or the picture, ignore it.

**Stores / decides:** things from the meeting that nobody clearly took but that sound like yours, each with the words it came from. What you said you would do yourself never comes here; it is already on your list. Every row has its own Add and Dismiss, the same pair as on the Recap. After a tap the buttons become “Added” or “Dismissed”, and tapping that word reverses it while the sheet is open (see States).

**Note:** “Done” and “Skip both” are gone. The sheet closes by swiping down or tapping outside, and anything untouched keeps waiting, with no time limit. The dashed marker shows the kind and does nothing.

**One record per suggestion,** with three states per account: waiting, added, dismissed. The Items card and the Recap both read it, so a dismiss in one place is a dismiss in both.

Accessible names: From Choir planning; To do, Print the new hymn sheets, Add, Dismiss; Open question, Who leads the second service?, Add, Dismiss.

### 4 · Suggestions from several meetings
Status: Agreed by Joshua · View: Joshua

One card per meeting. On the list, the row names up to two meetings and switches to “from 3 meetings” at three or more.

### 5 · By due date
Status: Agreed by Joshua · View: Joshua

By due date is now the default order, shown here at its fullest: thirteen items, long names, two groups folded.

**Background.** Detail from before the last redraw. Where it disagrees with the lines above or the picture, ignore it.

**Stores / decides:** the same items, soonest first. Here the line under an item is its date and the meeting it came from, because the meeting is no longer the heading.

**Decided:** a due date is optional on any item, so people can sort by it.

**Groups:** Late, This week (today and the six days after), Later, No date. A group with nothing in it is not drawn; one with items always shows its heading. The tab does not remember this view: it opens on By meeting.

Accessible names: By due date, selected; Late; Mark done, Share the revised quote, Monday 30 November, Pricing follow-up; No date.

### 6 · Done items
Status: Agreed by Joshua · View: Joshua

Ticking an item moves it to a folded Done group at the bottom of the list. Unticking brings it back.

### 7 · Deleting from the list
Status: Agreed by Joshua · View: Joshua

Swiping an item left reveals a red bin. Nothing is deleted until it is tapped. Delete is also in the item’s three dots.

### 8 · An item
Status: Agreed by Joshua · View: Joshua

An item is a screen, not a sheet: the name, Due, where it came from with the words that were said, Steps, Notes, and Mark done.

**Background.** Detail from before the last redraw. Where it disagrees with the lines above or the picture, ignore it.

**Stores / decides:** tapping an item’s text opens it; tapping its box ticks it without opening. The sheet shows the words it came from, the meeting (opens its Recap) and the due date (opens the date picker from Flow 1, which gains “Remove date”). The pencil opens Edit (screen 6).

**Rows are drawn only when there is something to show:** an item you typed has no quote and no meeting row. A done item’s button reads “Reopen”.

Accessible names: Send the pricing deck to Kemi; Edit; From Brand review, Thursday 26 November; Due Friday 4 December, change; Mark done.

### 9 · An item at its fullest
Status: Agreed by Joshua · View: Joshua

A three-line name at title size, an overdue date, a reminder, a long quote, five steps and notes. Mark done stays fixed while the rest scrolls.

### 10 · Choosing a due date
Status: Agreed by Joshua · View: Joshua

Four quick choices above a month.

### 11 · A step’s options
Status: Agreed by Joshua · View: Joshua

Every step has three dots: Edit, Move, Delete.

### 12 · Adding a step
Status: Agreed by Joshua · View: Joshua

A new row appears in the list with the cursor in it; the keyboard’s button says Add, and adding one opens the next.

### 13 · Reordering steps
Status: Agreed by Joshua · View: Joshua

Move turns the steps into a list you drag. Done ends it.

### 14 · Add your own
Status: Agreed by Joshua · View: Joshua

A sheet: what it is, “Add a due date”, “Link to a meeting”, and Add. There is no To do / Open question choice.

### 15 · A due date
Status: Agreed by Joshua · View: Joshua

The sheet swaps to quick choices (Today, Tomorrow, In a week, No date) above a month.

### 16 · Linking to a meeting
Status: Agreed by Joshua · View: Joshua

The sheet swaps to your recent and coming meetings, with search. A linked item shows the meeting under its name, and stays private to you.

### 17 · With both set
Status: Agreed by Joshua · View: Joshua

Each row shows what was chosen, with a mark to clear it.

### 18 · Nothing on the list
Status: Agreed by Joshua · View: Joshua

One mark, one line, one link. The sort button is hidden.

## Rules for the developer

### Read first: these win

- **A sort button** on the list, including a way to separate open questions from to-dos.
- **Three dots on each step** for edit, reorder and delete.
- **Groups on the Items list fold** open and closed, Overdue included, and the app remembers which ones you closed.
- **Done items go to a folded “Done” group** at the bottom of the list, and unticking one brings it back.
- **Swiping an item left reveals Delete**, as a red bin with no word. It never deletes by itself, and Delete is the only swipe action for now.
- **The suggestions row counts meetings** (“from 3 meetings”) once there are three or more.
- **Add your own** is redrawn as steps 14 to 17. An item you add yourself can be linked to a meeting.

### Two records

- **Meeting item:** made from the transcript, shared and fixed: meeting, person, kind, wording, the sentence it came from.

- **My item:** one per account: an optional link to a meeting item, my wording, my kind, my due date, open / done / cleared, timestamps.

- **Other people’s rows** anywhere read meeting items only. They never show a date or a state and look the same whatever that person did.

- **Typed items** have no meeting item and are visible to nobody else.

### State is per account

- **Done, cleared, edits and deletes** are never sent to anyone.

- **Your items stay** if you leave or lose the meeting. The heading shows the meeting’s current name, as plain text if you can no longer open it.

- **Works offline;** the newest change to an item wins.

- **Collaborative state** can be revisited if people ask for it.

### Suggestions

- **One record each,** per account: waiting, added or dismissed. Items and the Recap both read it.

- **What you took on is an item at once.** A suggestion is not an item until added; waiting ones do not time out.

- **Deleting** an added item sets it to dismissed.

- **Your own block on the Recap:** waiting shows Add / Dismiss; added shows your item with your wording and tick; dismissed is not drawn. Everyone else sees the meeting’s items, unchanged.

- **Zorra sets a due date only when one was said on the call** (“by Friday”), worked out from the meeting’s day. You can change or remove it. Otherwise you add your own.

- **Filed to you by mistake:** Delete item. No reassigning in this pass.

### Dates and order

- **A due date is a calendar day,** no time, no time zone.

- **Late** = the phone’s date is after that day. Due today is not late.

- **This week** = today and the next six days. **Later** = beyond.

- **By meeting:** newest meeting first; inside one, the order spoken, to do before open question; “Added by you” last, newest first.

- **Ties and No date** follow the By meeting order.

### Small rules

- **The tab opens on By meeting,** every time.

- **No badge on the Items tab.** “My items” on Past counts accepted, open to dos from those meetings.

- **The tick box** toggles on tap in every state, with a 44 px target. **The “?”** always opens the item’s sheet.

- **Done and cleared** lists the last 30 days; anything older sits in a folded “Older” list beneath it. Nothing is deleted unless you delete it.

- **Add item** is hidden while a sheet is up and shrinks to a round plus on scroll, as on Home.

### Not in this pass

- Reminders.

- Linking a typed item to a meeting.

- Zorra asking “still open?” after the next meeting in a series.

- Adding an item for someone else.

- Desktop.
