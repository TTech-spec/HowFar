# Zora — App (soft glass): saved reference

Source: Figma file "Zora — App (soft glass)". Saved here so work can continue when Figma's read limit runs out.

## Saved so far

| Figma page | File | Status |
|---|---|---|
| Design system | `design-system.png` | Saved |
| Screens · Home, Search, People | `home-search-people.png` + 14 screens in `home-search-people/` | Saved |
| Screens · Past meeting | `past-meeting.png` + frames in `past-meeting/` | Saved |
| Screens · Flow 1 — Host creates a meeting | `flow1-host-creates-a-meeting.png` + frames | Saved |
| Screens · Flow 2 — Asking someone to meet | `flow2-asking-someone-to-meet.png` + frames | Saved |
| Screens · Flow 3 — Invitee accepts and joins | `flow3-invitee-accepts-and-joins.png` + frames | Saved |
| Archive · explorations | — | Not needed |

## Design system (read from `design-system.png`)

Three colours carry meaning. Periwinkle is action. The sunset gradient is attention, used only when
someone wants to meet you. Graphite is focus, for the one meeting to act on now. Everything else is
glass on a soft, glowing ground.

### Colour

| Token | Value | Use |
|---|---|---|
| bg | #F5F3FA | Page background (cool lilac-white) |
| surface | #FFFFFF | Cards, rows, inputs, sheet inner cards |
| surface-sunk | #ECEAF5 | Segmented track, off chips, secondary sheet buttons |
| line | #E7E4F0 | Dividers, progress steps not reached |
| line-strong | #D5D1E3 | Outlined buttons, dashed add-rows, sheet handles |
| glass | rgba(255,255,255,0.62) | Frosted card fill, with 18px backdrop blur + glass-edge |
| glass-edge | rgba(255,255,255,0.75) | 1px inner edge on glass cards |
| scrim | rgba(31,29,43,0.38) | Behind a sheet or dialog |
| ink | #1F1D2B | Primary text; dark buttons (Done) |
| ink-muted | #67637B | Secondary text |
| ink-faint | #8A8598 | Decoration only (chevrons, disabled icons) |
| on-color | #FFFFFF | Text on accent, ink, danger, photos |
| accent | #5B5CF0 | Periwinkle = action: primary buttons, active tab, selected |
| accent-text | #4546D6 | Periwinkle as text and icons on light |
| accent-soft | #E6E6FE | Active tab pill, quiet action buttons |
| accent-tint | rgba(91,92,240,0.12) | Toggle tracks, icon circles |
| attention-from | #FF9466 | Sunset gradient start (peach) |
| attention-to | #F2709E | Sunset gradient end (pink); linear-gradient(110deg, from, to) |
| attention-text | #C2456F | Attention as text on white |
| attention-on-dark | #FFA585 | Attention label/dot on the focus card |
| attention-soft | rgba(255,148,102,0.14) | Small attention tags |
| focus | rgba(24,22,46,0.88) | Graphite focus card: the one meeting to act on now |
| focus-ink-muted | rgba(255,255,255,0.65) | Secondary text on the focus card |
| danger | #E5484D | Leave, End for everyone, Cancel meeting |
| success | #36704F | Positive text |
| success-soft | #E3F0E8 | Positive tags |
| glow-lilac | rgba(196,190,255,0.5) | Background colour field, top left |
| glow-pink | rgba(246,196,222,0.45) | Background colour field, top right |
| glow-sky | rgba(200,228,255,0.55) | Background colour field, lower left |

### Type · Plus Jakarta Sans

stat 56/60 700 · title-xl 32/35 700 · title-lg 26/30 700 · title-md 22/27 700 · title-sm 18/24 700 ·
button 17/22 600 · body 16/22 400 · body-strong 16/22 500 · body-sm 15/21 400 · caption 14/19 400 ·
caption-strong 14/19 600 · meta 13/18 400 · label 13/18 600 · tag 12/16 600

### Radius, spacing, elevation

Radius: sm 14 · md 18 · lg 22 · xl 28 · sheet 34 · pill 999.
Spacing: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40.
Shadows: shadow-fab, shadow-card, shadow-focus, shadow-attention, shadow-pop; glass = glass fill + 18px blur.

### Components shown

- **Button:** pill. Primary (periwinkle), Tinted (accent-soft, quieter second action), White (on the focus card), White attention (on the sunset row).
- **New meeting button:** floating; extended at rest ("+ New meeting"), compact (icon only) while scrolling.
- **Chip:** selected = filled periwinkle; default = glass; optional count.
- **Segmented control:** white pill on an accent-tint track (Upcoming/Past, Recap/Transcript/Attendance).
- **Tab bar:** floating glass bar with four tabs — Meetings, Items, People, Search. Active tab has an accent-soft pill.
- **Avatar:** initials on a colour, per person.
- **Tag:** small label with an icon (e.g. "Weekly").
- **Items badge:** on a past meeting row, how many open items are yours.
