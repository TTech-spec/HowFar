# Flow 13 · Larger rooms, cameras and sharing

Zorra · the meeting room with more than six people, with cameras on, and with a screen shared.
Every step is a draft: Joshua has not reviewed it yet. Mock date: Thu 3 Dec 2026.

Pictures: open `index.html` in this folder. Step numbers here match the page.

## Steps

### 1 · A larger room
Status: DRAFT, not reviewed by Joshua · View: Joshua

Flow 4’s room with more than six people here. Six to a page; swipe sideways for the next six. The dots under the tiles say which page you are on. The page you are looking at never rearranges by itself.

### 2 · Someone on another page speaks
Status: DRAFT, not reviewed by Joshua · View: Joshua

Their name shows above the bar. Tapping it turns to their page. It shows only after about three seconds of speech and stays at least four.

### 3 · Cameras on
Status: DRAFT, not reviewed by Joshua · View: Joshua

Video replaces the avatar in the same tile. The name, the muted mark and the outline for who is speaking are unchanged. There is no preview step: the camera button turns it on, and the first time the phone asks permission.

### 4 · One person, large
Status: DRAFT, not reviewed by Joshua · View: Joshua

Double tap any tile and that person takes the room, for you only. Everyone else becomes the row underneath, in the same order. The mark on their name, or a double tap on the picture, goes back. The corner button turns it sideways.

### 5 · Sharing your own screen
Status: DRAFT, not reviewed by Joshua · View: Joshua

More, then Share screen, then the phone’s own question. After that the room shows this, not your own screen inside itself. The meeting carries on behind whatever app you switch to.

### 6 · A share in a larger room
Status: DRAFT, not reviewed by Joshua · View: Joshua

The row of people keeps its tile size and scrolls sideways; the cut-off tile at the edge is the cue. If the person speaking is off the end, the notice from step 2 shows, and tapping it scrolls to them.

### 7 · Several people asking to join
Status: DRAFT, not reviewed by Joshua · View: Joshua

Each waiting person has Let in; “Let all in” sits where “Mute all” sits one card down. Tapping a waiting person opens their sheet, with how they came, Let in and Decline. In the room the notice reads “3 people are asking to join”.

## Rules for the developer

### Read first: these win

- **Where another rule on this page disagrees, this list wins.**
- **Every step on this page is a draft.** Joshua has not reviewed it yet. Build it, and expect small changes.
- **No minutes on the topic strip**, here or anywhere in the room.

- **People is a screen, not a sheet** (Flow 4, step 4). Step 7 is that screen with more than one person waiting.

- **The technical rules below still stand**: place numbers, which video is received, the speaking notice’s timings.

### Larger rooms

- **Six tiles to a page** for seven or more people here; swipe sideways.

- **Dots:** at most five. When more pages lie in a direction, the end dot on that side is smaller. The page number lives only in the accessible name.

- **Places:** each person gets a place number when first admitted (the host is first; Let all in admits in the order listed). Coming back keeps the number. The room is the people here, sorted by place number.

- **The page you are looking at is frozen.** A leaver’s tile goes and leaves a gap, and nobody arrives into it. Everything closes up when you change page.

- **Host not here:** page 1 starts with the next person, no placeholder. When the host arrives, page 1 closes up at once with the host first (proposal).

- **In paged rooms** tiles keep full-page size and fill from the top left. At six or fewer here, Flow 4’s room sizes apply.

- **Speaking elsewhere:** after 3 s of speech, held 4 s at least, last in Flow 4’s notice order (below Chat), swipe down to hide for that speaker. A new speaker changes the name in place. It goes 2 s after they stop or once they are on your screen. Driven by the server’s single dominant-speaker signal.

- **Hands** rise to the top of People (Flow 4). Mute all and landing muted are Flow 4’s.

### Cameras

- **Video replaces the avatar** in the same tile; name label, speaking outline and badges unchanged.

- **Turning your own camera on turns to the page with your tile.** In a strip, it scrolls the strip to your tile. It is your own action, so the page still never turns by itself.

- **Only the visible page is received,** at most six. Strip tiles are avatars, except your own, which shows your camera.

- **Receiving:** a tile shows the avatar until the first frame, no spinner. Video subscribes when a page settles; the previous page’s videos are kept 3 s. Grid tiles get the low quality layer; large and sideways views the high one. The server pauses a camera’s upload while nobody receives it.

- **Sound in large rooms:** the server forwards only the loudest few voices (a requirement when choosing the server).

- **Weak connection:** Flow 4’s notice as it is. Zorra turns your camera off and it stays off until you turn it on; returning from the background resumes it.

- **No preview step, no backgrounds or filters** in this pass.

### One person large

- **Double tap a tile,** in the grid or the strip, makes that person large for you only. The × on their name, or a double tap on the picture, returns.

- **Strip tiles behave as grid tiles:** a single tap opens Flow 4’s person sheet.

- **They leave:** back to the grid. **Their camera goes off:** their avatar stays large. **A share starts:** the share replaces the large view; during a share a double tap on a strip tile does nothing.

- **Screen readers:** each tile has the actions “Show large” and “Back to everyone”.

- **Web:** tiles and the stage set touch-action: manipulation so a double tap does not zoom the page.

### Sharing

- **The warning is read before the tap:** the Share screen row in More carries “Your whole screen, notifications too”.

- **One sharer:** Zorra takes the server’s one-sharer lock before the phone’s question. If refused, Flow 4’s “ask the current sharer” path. A broadcast started from the phone’s own controls with no meeting or no lock ends at once with a short error.

- **No frames for about 3 s** (lock, phone call): viewers see Flow 4’s “Share paused”. If the sharer drops, the share ends when Flow 4’s 30 s grace ends.

- **A host stopping a share** ends the sharer’s broadcast with “Joshua stopped your share”.

- **Fill follows the share’s shape,** re-read when the sharer rotates. A wide share turns sideways. A tall share fills the upright screen with header, agenda and strip hidden; a tap shows them and the bar.

- **Sideways column:** Microphone, Camera and a collapse button to return. No Leave. The grid itself does not rotate.

- **The strip** scrolls sideways past five people.

### Asking to join

- **One waiting:** Flow 4’s notice. **More than one:** a count with See.

- **Let all in** sends the people shown on screen. The server answers per person; the first answer wins and the other host’s row goes with no message.

- **Tapping a waiting row** opens Flow 4’s person sheet with how they came, Let in and Decline.

### Check on device

- Whether the iPhone’s broadcast picker can start from a menu row; its memory and frame limits.

- Android’s per-session consent, one-app option and whether notifications show in a share.

- Whether a mobile browser can fill the screen; if not, the corner button is hidden there.

- Whether a browser can open its own camera setting; the default is the wording with no button.

- Whether the iPhone’s call screen should show as video when your camera is on.

- Any delay on a host’s single tap caused by waiting for a double tap.

### Proposals awaiting Joshua

- **Pages of six at every size,** with a host spotlight (one person on stage for everyone) in the next pass. No stage that follows whoever is speaking.

- **When the host arrives,** page 1 closes up at once with the host first. It is the one time a page you are looking at rearranges.

- **Flow 4’s waiting row** becomes one button (Let in) with Decline on the person’s sheet, so it is the same for one person or several.

- **Flow 3’s web join card** loses its camera switch, so nobody joins with a camera on.

### Not in this pass

- The host spotlight; breakout rooms.

- Backgrounds, filters, picture-in-picture.

- “Anyone with the link can join.”

- How the room looks sideways in a browser. Desktop.
