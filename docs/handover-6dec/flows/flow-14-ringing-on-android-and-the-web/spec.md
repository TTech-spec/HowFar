# Flow 14 · Ringing on Android and the web

Zorra · what a meeting starting looks like on an Android phone and in a browser. The iPhone ring and the rest of joining are in Flow 3.
Every step is a draft: Joshua has not reviewed it yet. Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · Android, phone locked
Status: DRAFT, not reviewed by Joshua · View: Joshua

Zorra’s own ring, full screen: the host’s photo and name, and the meeting’s name. Join goes straight into the room without unlocking, sound only. On iPhone the ring is Apple’s call screen (Flow 3).

### 2 · Android, phone in use
Status: DRAFT, not reviewed by Joshua · View: Joshua

Drawn by Android, not by Zorra. Zorra supplies the meeting’s name and the host’s name and photo. The buttons, their words and their colours are Android’s. A car or a watch shows its own version.

### 3 · A browser page at start time
Status: DRAFT, not reviewed by Joshua · View: Joshua

A browser cannot ring. If the meeting’s page is open when it starts, it turns into this join screen by itself, the tab’s title changes to “Choir planning · now”, and a short chime plays where the browser allows it. With the page closed, the Join email is the only signal.

## Rules for the developer

### Read first: these win

- **Where another rule on this page disagrees, this list wins.**
- **Every step on this page is a draft.** Joshua has not reviewed it yet. Build it, and expect small changes.
- **The ring shows the host’s name large and the meeting’s name under it**, as in Flow 3. The earlier page had them the other way round.

- **There is no signed-in web app at launch.** “On the web” means a guest’s meeting page in a browser. The earlier notice across Zorra’s web pages is not built.

- **A guest in a browser always asks to join and waits**, even when invited by email (Flow 3).

- **“Off” is now “Notification only”** (Flow 9).

### Android ring

- **Locked:** Zorra’s full-screen ring. **In use, car, watch:** Android’s own call notification, with Android’s words and colours.

- **The caller is the meeting:** the call’s name is the meeting name and its picture is the host’s photo.

- **Shows:** meeting name and the host’s name.

- **Rings for 30 seconds.** Zorra plays the phone’s ringtone at ring volume itself (Android does not do this for an app’s own call).

- **Answer** works without unlocking, sound only.

- **Decline** stops the ring on every device on this account, including an open tab’s notice (Flow 9). It tells nobody.

- **Built as a real call** to the phone (a self-managed connection), so a headset or car can answer it.

### Permissions on Android

- **Notifications and microphone** are asked together at setup (Flow 10).

- **Full-screen notifications:** Android 14 and later. Zorra is declared as a calling app in the Play Console; the app checks canUseFullScreenIntent() on every launch and shows Flow 3’s “Turn on ringing” card only when it is false.

- **Build risk:** if Google Play does not accept Zorra as a calling app, the locked full-screen ring depends on each person turning it on through that card.

### Web

- **No ring.** Tab open: Flow 3’s “has started” notice at the top of any Zorra page except Home, for 30 seconds. On Home the Live card is the announcement. Tab closed: the start-time email.

- **The chime** plays only where the browser allows it; otherwise the notice is silent.

- **Audio starts inside the Join tap.** “Tap to hear” shows only when the browser is still holding sound back.

- **Microphone:** the browser’s own question on Join. Refused: Flow 3’s notice with Try again.

- **In the room, the tab title is the meeting name.** Closing the tab leaves; locking the phone may drop you, and Reconnecting shows on return.

### Every device

- **At start time** the server sends one high-priority push to every device that can ring, rechecking cancel and move at send time.

- **The start-time email** goes only to people with no device that can ring.

- **A pick-up, a decline, or the meeting ending or being cancelled** sends a stop to every device and clears any open tab’s notice.

- **Vibrate:** the same two Android screens with no sound. **Off:** neither; the silent “has started · Join” notification (Flow 9).

- **Never rings over a phone call.** If Android refuses the call, Zorra posts the silent “has started · Join” notification instead (check on device).

### Check on device

- The exact words Android puts on its call notification’s buttons.

- Whether Do Not Disturb silences the ring (it should).

- Whether Android always refuses Zorra’s ring during an ordinary phone call.

- Whether joining during a phone call puts that call on hold.

- Whether battery saving on particular makers’ phones delays the ring.

- Whether a locked phone drops a meeting held in a browser tab.

### Proposals awaiting Joshua

- **Ring style:** the phone-call convention, as drawn.

- **No browser notifications.** If yes: Flow 4’s “What a ring is” becomes “Native = a real ring. Web: no ring; the notice in an open tab, otherwise the email”; Flow 9’s “This phone can’t ring” loses its web sentence; Flow 4’s Ring again shows only for someone with a device that can ring.

- **A host never sees “Declined”.** Flow 4’s note would read “No answer” for a missed ring and a decline alike.

- **After a decline or a missed ring,** leave the silent “has started · Join” notification that Off gets, cleared when the meeting ends, on Android and iPhone. Without it a pocket tap on a locked phone leaves nothing behind.

### Not in this pass

- Replying with a message from the ring. “Remind me in five minutes.”

- Desktop.
