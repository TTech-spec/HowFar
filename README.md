# HowFar

**Schedule, meet & get paid.** HowFar is a scheduling, meetings and payments platform for churches, coaches, HR teams and companies, built for low-data mobile networks and local payment methods.

This repository has the **UI design for mobile and desktop**, built as a working front-end prototype:

* **shadcn/ui** (Radix + Tailwind), with components owned in `components/ui`
* **Tailwind CSS v4** design tokens (light + dark)
* **Framer Motion** page transitions and micro-interactions
* **Lucide** icons
* **React Hook Form + Zod** for every form

```bash
npm install
npm run dev      # http://localhost:3000
```

| Start here | |
|---|---|
| `/` | Landing |
| `/dashboard` | Host app. Use the **workspace switcher** to preview the Church / Coach / HR / Company versions |
| `/room/live-demo` | Meeting room (lobby → stage) |
| `/book/tunde/coaching-session` | Invitee booking + local payment |
| `/give/grace-assembly` | Church giving page |
| `/design` | Living design system + index of all screens |

Full design write-up: **[docs/DESIGN.md](docs/DESIGN.md)**. Screenshots are in [`docs/screens`](docs/screens).

Every screen is designed at 375 px first and then expanded to desktop. Resize your browser (or use device mode in DevTools) to see each layout.
