# HowFar

**Schedule, meet & get paid.** HowFar is a booking and video-meeting app for coaches, churches, HR teams and companies, built for phones and low-data networks in Nigeria and across Africa.

## What it does

- **Booking pages** – each host gets `howfar.app/book/<name>` with their photo, bio and services. People book open times without an account; the host’s own calendar (Google, Outlook, iPhone) blocks busy times.
- **Video calls in the browser** – no app needed. Waiting room, co-hosts, chat, Q&A, polls, raise hand, reactions, music, screen sharing (computers), data saver and an AI noise filter.
- **Reminders that cost nothing** – email with a calendar invite, Telegram, phone alerts, and one-tap WhatsApp.
- **AI help** – a voice assistant that talks and moves around the app, and a private in-call assistant only the user can see (live notes, suggested answers, interviewer mode, summaries).
- **Teams** – staff join a church or business workspace as Host or Helper.
- **Installs like an app** on Android and iPhone (PWA).

## Built with

Next.js 15 · React 19 · TypeScript · Tailwind CSS v4 · Supabase (database, login, storage) · LiveKit (calls) · Framer Motion.

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in the values you have
npm run dev                  # http://localhost:3000
```

Without any settings the app runs as a design demo.

**Setting it up for real** (Supabase, calls, email, reminders, AI, deployment): see **[docs/SETUP.md](docs/SETUP.md)**.
Design notes: [docs/DESIGN.md](docs/DESIGN.md).
