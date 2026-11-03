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

## Deploy to Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import `TTech-spec/HowFar`. Vercel detects Next.js; keep the default build settings.
2. Under **Environment Variables** add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see below). Without them the site still deploys and runs in demo mode.
3. Click **Deploy**. Every push to `main` redeploys.

## Connect Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor** → paste and run [`supabase/migrations/0001_profiles.sql`](supabase/migrations/0001_profiles.sql), then [`0002_scheduling.sql`](supabase/migrations/0002_scheduling.sql). They create profiles, event types, availability and bookings, with row-level security, a no-double-booking rule and the functions guests use to book.
3. **Project Settings → API**: copy the Project URL and the `anon` public key into `.env.local` (copy `.env.example`) and into Vercel.
4. **Authentication → URL Configuration**: set the Site URL to your Vercel domain and add `https://<your-domain>/auth/callback` (and `http://localhost:3000/auth/callback`) to Redirect URLs.
5. Optional: **Authentication → Providers** → turn on Google and Apple for the social sign-in buttons.

What is wired up: sign up → email confirmation → onboarding (saved to `profiles`); log in and sign out; Google/Apple sign-in; event types (create, pause); weekly availability (save); public booking page `/book/<your-link>` with real open slots; guests book without an account (paid bookings start as awaiting payment); bookings list with approve, decline, no-show and cancel; dashboard greeting and upcoming bookings. Host pages require login once Supabase is set. Meetings, attendance, giving and messages still use sample data, and no payment provider is connected yet.
